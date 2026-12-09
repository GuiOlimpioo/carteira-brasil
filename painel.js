const $ = id => document.getElementById(id);
const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0
});
const short = v => v >= 1e6 ? 'R$ ' + (v / 1e6).toLocaleString('pt-BR', {
  maximumFractionDigits: 1
}) + ' mi' : brl.format(v);
const regions = Object.entries(geo).sort((a, b) => a[1][0].localeCompare(b[1][0], 'pt-BR'));

const lookup = new Map();
const ufPorCidade = new Map();
for (const [uf, estado] of regions) {
  $('uf').add(new Option(estado[0] + ' · ' + uf, uf));
  for (const cidade of estado[5]) {
    lookup.set(cidade[0], cidade);
    ufPorCidade.set(cidade[0], uf);
  }
}
const cabecalho = 'municipio_ibge;empresa;produto;relacionamento;contato_30_dias;pediu_retorno;valor_reais;horario';
function lerCamposCSV(texto) {
  const registros = [];
  let linha = [], campo = '', entreAspas = false;
  const entrada = texto.trim().replace(/\r\n?/g, '\n');
  for (let i = 0; i < entrada.length; i++) {
    const caractere = entrada[i];
    if (caractere === '"') {
      if (entreAspas && entrada[i + 1] === '"') { campo += '"'; i++; }
      else entreAspas = !entreAspas;
    } else if (!entreAspas && (caractere === ';' || caractere === '\n')) {
      linha.push(campo.trim());
      campo = '';
      if (caractere === '\n') {
        if (linha.some(Boolean)) registros.push(linha);
        linha = [];
      }
    } else campo += caractere;
  }
  if (entreAspas) throw Error('Verifique as aspas do arquivo CSV.');
  linha.push(campo.trim());
  if (linha.some(Boolean)) registros.push(linha);
  return registros;
}
function lerCarteira(texto) {
  const linhas = lerCamposCSV(texto);
  if (linhas.shift()?.join(';') !== cabecalho || !linhas.length)
    throw Error('Use o cabeçalho do modelo e inclua pelo menos uma empresa.');
    return linhas.map((campos, i) => {
      const [city, name, product, rel, interacao, retorno, valor, hora] = campos;
      const period = ['09h', '12h', '16h'].indexOf(hora);
      if (campos.length !== 8 || !lookup.has(city) || !name || !['Crédito', 'Investimentos'].includes(product) ||
        !['Lead', 'Cliente'].includes(rel) || ![interacao, retorno].every(x => ['Sim', 'Não'].includes(x)) ||
        !/^\d+(?:[.,]\d{1,2})?$/.test(valor) || !Number.isFinite(Number(valor.replace(',', '.'))) || period < 0)
        throw Error('Confira a linha ' + (i + 2) + ' e siga o formato do modelo.');
      return {
        city,
        name,
        product,
        rel,
        uf: ufPorCidade.get(city),
        key: String(i),
        engaged: interacao === 'Sim',
        call: retorno === 'Sim',
        value: Number(valor.replace(',', '.')),
        period
      };
    });
}
let rows = lerCarteira(carteira);
const colors = ['#e8eef0', '#b6ded0', '#70ba9f', '#318a78', '#176653'];

function faixas(uf) {
  return uf ? [100000, 500000, 1000000] : [5000000, 15000000, 30000000];
}

function band(valor, limites) {
  if (!valor) return 0;
  const faixa = limites.findIndex(limite => valor <= limite);
  return faixa < 0 ? 4 : faixa + 1;
}
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
let limit = 5,
  model = {},
  zoom = 1,
  center, baseBox, timer, drag, suppress = false;

function syncCities() {
  const g = geo[$('uf').value];
  $('city').replaceChildren(new Option(g ? 'Todos os municípios' : 'Escolha um estado', ''));
  $('city').disabled = !g;
  if (g)
    for (const c of [...g[5]].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))) $('city').add(new Option(c[1], c[0]));
}

function setRegion(uf, city = '') {
  $('buscaEmpresa').value = '';
  $('buscaCidade').value = '';
  $('uf').value = uf;
  syncCities();
  $('city').value = city;
  limit = 5;
  render(true)
}

function svgBox() {
  const [x, y, w, h] = baseBox;
  const W = w / zoom,
    H = h / zoom;
  center[0] = Math.max(x + W / 2, Math.min(x + w - W / 2, center[0]));
  center[1] = Math.max(y + H / 2, Math.min(y + h - H / 2, center[1]));
  $('map').setAttribute('viewBox', [center[0] - W / 2, center[1] - H / 2, W, H].join(' '));
  $('map').style.touchAction = zoom > 1 ? 'none' : 'manipulation';
  $('minus').disabled = zoom <= 1;
  $('plus').disabled = zoom >= 5
}

function reframe() {
  const {
    uf,
    city
  } = model;
  const bb = city ? lookup.get(city)[5] : uf ? geo[uf][4] : [0, 0, 720, 750];
  let [x, y, w, h] = bb;
  let pad = Math.max(w, h) * .1;
  baseBox = [x - pad, y - pad, w + 2 * pad, h + 2 * pad];
  center = [x + w / 2, y + h / 2];
  zoom = 1;
  svgBox()
}

function render(reset = false) {
  const uf = $('uf').value,
    city = $('city').value,
    prod = $('prod').value,
    rel = $('rel').value,
    eng = $('eng').value;
  const items = rows.filter(r => r.period <= $('time').selectedIndex && (!prod || r.product === prod) && (!rel || r.rel === rel) && (eng === '' || Number(r.engaged) === Number(eng)));
  const stateRows = uf ? items.filter(r => r.uf === uf) : items,
    local = city ? stateRows.filter(r => r.city === city) : stateRows;
  const totals = new Map();
  for (const r of stateRows) {
    const k = uf ? r.city : r.uf;
    totals.set(k, (totals.get(k) || 0) + r.value)
  }
  const faixasAtuais = faixas(uf);
  model = {
    uf,
    city,
    totals,
    queue: local.sort((a, b) => Number(b.call) - Number(a.call) || Number(b.engaged) - Number(a.engaged) || b.value - a.value || a.key.localeCompare(b.key))
  };
  const metrics = [
    ['Crédito solicitado', short(local.reduce((v, r) => v + (r.product === 'Crédito' ? r.value : 0), 0))],
    ['Investimentos fora do banco', short(local.reduce((v, r) => v + (r.product === 'Investimentos' ? r.value : 0), 0))],
    ['Clientes com interação em 30 dias', local.filter(r => r.engaged && r.rel === 'Cliente').length],
    ['Leads', local.filter(r => r.rel === 'Lead').length]
  ];
  $('kpis').innerHTML = metrics.map(([l, v]) => '<article><small>' + l + '</small><b>' + v + '</b></article>').join('');
  let paths = '',
    labels = '';
  const displaced = {
    DF: [493, 387],
    SE: [705, 309],
    AL: [718, 279],
    PE: [728, 251],
    PB: [721, 225],
    RN: [714, 199],
    ES: [660, 489]
  };
  const areas = uf ? geo[uf][5].map(c => [c[0], c[1], c[2], c[3], c[4]]) : regions.map(([k, g]) => [k, g[0], g[1], g[2], g[3]]);
  for (const [k, name, path, x, y] of areas) {
    const v = totals.get(k) || 0;
    paths += '<path class="area" data-key="' + k + '" role="button" ' + (!uf ? 'tabindex="0" ' : '') + 'aria-label="' + esc(name) + '" fill="' + colors[band(v, faixasAtuais)] + '" d="' + path + '"><title>' + esc(name) + ' · ' + brl.format(v) + '</title></path>';
    if (!uf) {
      const pos = displaced[k] || [x, y];
      if (displaced[k]) labels += '<path pointer-events="none" d="M' + x + ',' + y + ' L' + pos.join(',') + '" stroke="#719297" fill="none"/>';
      labels += '<text class="tag" data-key="' + k + '" style="pointer-events:auto;cursor:pointer" text-anchor="middle" dominant-baseline="middle" x="' + pos[0] + '" y="' + pos[1] + '" font-size="17">' + k + '</text>'
    }
  }
  if (city) {
    const c = lookup.get(city);
    labels += '<path pointer-events="none" d="' + c[2] + '" fill="none" stroke="#153c63" stroke-width="2" vector-effect="non-scaling-stroke"/>'
  }
  $('map').innerHTML = paths + labels;
  $('crumb').textContent = ['Brasil', uf && geo[uf][0], city && lookup.get(city)[1]].filter(Boolean).join('  /  ');
  $('hint').textContent = uf ? 'Selecione um município no mapa ou na lista acima.' : 'Selecione um estado para explorar os municípios.';
  $('back').disabled = !uf;
  $('back').textContent = city ? 'Voltar ao estado' : 'Voltar ao Brasil';
  const legendas = uf ? ['Sem valor', 'Até 100 mil', 'Até 500 mil', 'Até 1 mi', 'Acima de 1 mi'] : ['Sem valor', 'Até 5 mi', 'Até 15 mi', 'Até 30 mi', 'Acima de 30 mi'];
  $('legend').innerHTML = '<strong>Valor em R$</strong>' + legendas.map((t, i) => '<span><i style="background:' + colors[i] + '"></i>' + t + '</span>').join('');
  $('summary').textContent = local.length.toLocaleString('pt-BR') + ' oportunidades · parcial das ' + $('time').value;
  if (reset || !baseBox) reframe();
  else svgBox();
  displayRows()
}

function displayRows() {
  const termo = normalizar($('buscaEmpresa').value);
  $('reset').hidden = !termo && !model.uf && !$('prod').value && !$('rel').value && !$('eng').value && $('time').selectedIndex === 2;
  const q = model.queue.filter(r => !termo || normalizar(r.name).includes(termo));
  $('summary').textContent = (termo ? q.length + ' de ' + model.queue.length : model.queue.length.toLocaleString('pt-BR')) + ' oportunidades · parcial das ' + $('time').value;
  $('list').replaceChildren();
  for (const r of q.slice(0, limit)) {
    const b = document.createElement('button');
    b.className = 'contact';
    b.innerHTML = '<span class="amount">' + short(r.value) + '</span><b>' + esc(r.name) + '</b><small>' + esc(lookup.get(r.city)[1]) + ' · ' + r.uf + ' · ' + r.product + '</small><span class="signal">' + (r.call ? 'Pediu retorno' : r.engaged ? 'Interação recente' : 'Sem contato recente') + '</span>';
    b.onclick = () => {
      $('name').textContent = r.name;
      $('desc').textContent = r.rel + ' PJ · ' + lookup.get(r.city)[1] + ' / ' + r.uf;
      $('amount').textContent = (r.product === 'Crédito' ? 'Crédito solicitado: ' : 'Valor declarado fora do banco: ') + brl.format(r.value);
      $('next').textContent = (r.call ? 'Solicitou retorno. ' : '') + (r.product === 'Crédito' ? 'Perguntar para que a empresa precisa do crédito e em quanto tempo pretende pagar.' : 'Confirmar quanto a empresa pensa em trazer e quando pode precisar do dinheiro.');
      $('detail').showModal()
    };
    $('list').append(b)
  }
  if (!q.length) $('list').textContent = termo ? 'Nenhuma empresa com esse nome na seleção.' : 'Nenhum contato nesta seleção.';
  $('more').hidden = limit >= q.length
}
$('more').onclick = () => {
  limit += 10;
  displayRows()
};
$('close').onclick = () => $('detail').close();
$('uf').onchange = () => setRegion($('uf').value);
$('city').onchange = () => {
  limit = 5;
  render(true)
};
for (const id of ['prod', 'rel', 'eng', 'time']) $(id).onchange = () => {
  stop();
  limit = 5;
  render()
};
$('back').onclick = () => setRegion(model.city ? model.uf : '');
const svg = $('map');

function select(e) {
  if (suppress) return;
  const k = e.target.closest('[data-key]')?.dataset.key;
  if (k) {
    if (model.uf) setRegion(model.uf, k);
    else setRegion(k)
  }
}
svg.onclick = select;
svg.onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    select(e)
  }
};
svg.onpointerover = e => {
  const k = e.target.closest('[data-key]')?.dataset.key;
  if (k) $('hint').textContent = (model.uf ? lookup.get(k)[1] : geo[k][0]) + ' · ' + brl.format(model.totals.get(k) || 0)
};

function scale(f) {
  zoom = Math.max(1, Math.min(5, zoom * f));
  svgBox();

}
$('plus').onclick = () => scale(1.6);
$('minus').onclick = () => scale(1 / 1.6);
$('fit').onclick = reframe;
svg.onpointerdown = e => {
  if (zoom <= 1) return;
  drag = [e.clientX, e.clientY, ...center];
  suppress = false
};
svg.onpointermove = e => {
  if (!drag) return;
  const dx = e.clientX - drag[0],
    dy = e.clientY - drag[1];
  if (Math.abs(dx) + Math.abs(dy) > 5) {
    suppress = true;
    svg.setPointerCapture(e.pointerId);
    const s = svg.getScreenCTM().a;
    center = [drag[2] - dx / s, drag[3] - dy / s];
    svgBox()
  }
};

function release() {
  drag = null;
  setTimeout(() => suppress = false, 0)
}
svg.onpointerup = release;
svg.onpointercancel = release;

function stop() {
  clearInterval(timer);
  timer = null;
  $('play').textContent = 'Ver evolução do dia'
}
$('play').onclick = () => {
  if (timer) {
    stop();
    return
  }
  $('time').selectedIndex = 0;
  render();
  $('play').textContent = 'Pausar';
  timer = setInterval(() => {
    $('time').selectedIndex++;
    render();
    if ($('time').selectedIndex === 2) stop()
  }, 2300)
};
$('reset').onclick = () => {
  stop();
  for (const id of ['prod', 'eng', 'rel']) $(id).value = '';
  $('time').selectedIndex = 2;
  setRegion('');
};

$('modelo').onclick = () => {
  const exemplo = [cabecalho, '3534401;Comercial Ipê;Crédito;Cliente;Sim;Sim;85000;09h', '3534401;Oficina Nativa;Investimentos;Lead;Sim;Não;62000;12h'].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', exemplo], {
    type: 'text/csv;charset=utf-8'
  }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Modelo-Carteira.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('arquivo').onchange = async e => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  try {
    const nova = lerCarteira(await arquivo.text());
    rows = nova;
    $('fonte').textContent = 'Carteira importada';
    $('reset').onclick();
    $('aviso').textContent = nova.length + ' registros carregados.';
  } catch (erro) {
    $('aviso').textContent = erro.message;
  }
  e.target.value = '';
};

function normalizar(texto) {
  return texto.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
const cidadesBusca = [...lookup.values()].map(c => ({
  id: c[0],
  uf: ufPorCidade.get(c[0]),
  rotulo: c[1] + ' / ' + ufPorCidade.get(c[0]),
  nome: normalizar(c[1])
}));

function buscarCidade(confirmar) {
  const campo = $('buscaCidade'),
    termo = normalizar(campo.value);
  if (!termo) {
    $('sugestoes').replaceChildren();
    return;
  }
  const exata = cidadesBusca.find(c => normalizar(c.rotulo) === termo);
  const opcoes = cidadesBusca.filter(c => c.nome.startsWith(termo));
  const escolhido = exata || (confirmar && opcoes.length === 1 ? opcoes[0] : null);
  if (escolhido) {
    campo.value = '';
    $('sugestoes').replaceChildren();
    setRegion(escolhido.uf, escolhido.id);
    return;
  }
  $('sugestoes').replaceChildren(...opcoes.slice(0, 18).map(c => new Option(c.rotulo, c.rotulo)));
}
$('buscaCidade').oninput = () => buscarCidade(false);
$('buscaCidade').onkeydown = e => {
  if (e.key === 'Enter') buscarCidade(true)
};
$('buscaEmpresa').oninput = () => {
  limit = 5;
  displayRows()
};
syncCities();
render(true);