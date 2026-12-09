# Carteira Brasil

Painel de carteira PJ para consultar pedidos de crédito, valores declarados em investimentos fora do banco e contatos que pediram retorno. Clique em um estado no mapa para abrir os municípios. A lista ao lado acompanha o recorte escolhido.

[Abrir o mapa interativo](https://guiolimpioo.github.io/carteira-brasil/)

[Ver a apresentação em duas páginas](docs/Carteira-Brasil.pdf)

## Abrir

Baixe a pasta completa, extraia o ZIP e abra **index.html** no navegador. O mapa e os dados já estão na pasta. O projeto usa HTML, CSS e JavaScript e funciona offline.

## Um exemplo em Osasco

1. Digite **Osasco** na busca de cidade e pressione Enter.
2. Selecione **Investimentos**. Na parcial das **16h**, a lista mostra oito oportunidades.
3. Abra **Indústria Vereda**. A empresa pediu retorno e declarou R$ 92 mil em investimentos fora do banco.

Em **Mais filtros**, dá para escolher clientes ou leads, filtrar contatos com interação nos últimos 30 dias e acompanhar as parciais acumuladas das 9h, 12h e 16h. São três momentos de um dia simulado.

## Como ler o painel

O mapa soma os pedidos de crédito e os valores declarados para investimentos na seleção atual. As cores representam faixas em reais. Ao entrar em um estado, a legenda passa a usar faixas municipais. Cada linha da base representa uma oportunidade de uma empresa. A lista começa por quem pediu retorno. Depois, considera interação recente e valor da oportunidade.

## Trocar a carteira

Abra **Abrir uma carteira em CSV** e selecione **Modelo-Carteira.csv** para testar duas empresas. Use UTF-8, separe as colunas com ponto e vírgula e preserve o cabeçalho. O código do município segue o IBGE. Para os valores, use números sem separador de milhar, como `85000` ou `85000,50`. O modelo mostra os valores aceitos nas demais colunas.

O arquivo importado fica somente na aba aberta. Ao recarregar, a carteira de exemplo volta. Para atualizar a base inicial de toda a equipe, ajuste o gerador de exemplos em **carteira.js** e distribua a pasta atualizada. O painel é de consulta e não grava alterações em um cadastro compartilhado.

## Onde mexer

| Arquivo | Conteúdo |
| --- | --- |
| index.html | Tela, filtros e ficha de contato |
| estilo.css | Cores, mapa e disposição dos elementos no celular |
| painel.js | Navegação, totais, busca, importação e ordem dos contatos |
| carteira.js | Gerador da carteira fictícia |
| mapa.js | Contornos simplificados de estados e municípios, identificados por código IBGE |

Um editor de texto e um navegador com JavaScript são suficientes para editar e testar a pasta. Em um ambiente corporativo que permita páginas estáticas, a equipe pode consultar a mesma versão por um endereço interno. O acesso depende das permissões da organização.

## Dados

As 3.976 oportunidades são fictícias. O mapa usa uma malha com 27 unidades federativas e 5.570 municípios. Os nomes e contornos vieram das APIs de [Localidades](https://servicodados.ibge.gov.br/api/docs/localidades) e [Malhas](https://servicodados.ibge.gov.br/api/docs/malhas) do IBGE. A geometria está incluída em mapa.js para permitir a consulta offline.
