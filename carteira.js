// Gera a carteira de demonstração a partir dos códigos públicos dos municípios.
function criarCarteiraExemplo() {
  const linhas = ['municipio_ibge;empresa;produto;relacionamento;contato_30_dias;pediu_retorno;valor_reais;horario'];
  const horarios = ['09h', '12h', '16h'];
  for (const estado of Object.values(geo)) {
    for (const [codigo] of estado[5]) {
      const cidade = Number(codigo);
      const osasco = codigo === '3534401';
      const quantidade = osasco ? 16 : cidade % 5 === 0 ? 3 : cidade % 7 === 0 ? 1 : 0;
      for (let i = 0; i < quantidade; i++) {
        const investimento = i % 2 === 0;
        const exemplo = osasco && i === 0;
        const nome = exemplo ? 'Indústria Vereda' : 'Empresa exemplo ' + codigo + '-' + (i + 1);
        const valor = exemplo ? 92000 : 1000 * (15 + (cidade + 31 * i) % 195);
        const retorno = osasco ? exemplo : (cidade + i) % 4 === 0;
        linhas.push([codigo, nome, investimento ? 'Investimentos' : 'Crédito',
          exemplo || (cidade + i) % 4 === 0 ? 'Lead' : 'Cliente',
          exemplo || (cidade + i) % 3 !== 0 ? 'Sim' : 'Não',
          retorno ? 'Sim' : 'Não', valor, horarios[(cidade + i) % 3]].join(';'));
      }
    }
  }
  return linhas.join('\n');
}
const carteira = criarCarteiraExemplo();
