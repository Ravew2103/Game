# Reinos de Avelã

RPG de ação para jogar no navegador, em português, no espírito dos MMORPGs dos
anos 2000. Você cria um herói na Vila Avelã, distribui atributos, evolui de
classe, coleciona cartas de monstros, refina equipamentos e sobe até o Dragão
Algodão. É um jogo para uma pessoa só.

## Como rodar

Abra o `index.html` em um navegador atual. Não há nada para instalar nem etapa
de build. As fontes vêm do Google Fonts; sem internet, o jogo usa as do sistema.

## O que tem

- **29 classes** em três níveis: o Aprendiz evolui para uma de sete classes, e cada
  uma delas para outras três. São 218 habilidades, e não há pontos para todas.
  Várias classes têm regra própria: ajudantes, armadilhas, dado, dano guardado, custo em vida.
- **Poucos botões, muitas combinações**: a barra tem cinco habilidades. O resto da
  montagem decide o que elas fazem: uma aura sempre ligada, duas variações para cada
  ativa (a partir do nível 2), passivas que mudam regras e um golpe final por classe.
  Elementos e males reagem entre si. A tela de habilidades mostra o que combina.
- **Nove atributos**, com marcos de 5 em 5 e de 10 em 10. Com 30 pontos em um deles,
  você escolhe um dom entre dois; até três ficam ligados. A ficha explica cada número
  e mostra de onde ele vem.
- **Onze mapas**: a vila e dez áreas de caça, cada uma com um chefe. Do nível 6 ao 50
  sempre há pelo menos duas áreas para o nível do herói. Cada espécie vive em um
  território próprio, com placa e nível, e renasce nele. O botão
  Viajar teletransporta de graça para qualquer zona, menos no meio de uma luta.
- **40 monstros**, cada um com a própria carta, e 12 combos de cartas.
- **256 equipamentos** em oito partes do corpo: 70 itens únicos que mudam regras, doze
  conjuntos de três peças e várias linhas por faixa de nível, com quatro raridades,
  bônus sorteados, espaços para cartas e refino até +10. O álbum mostra quem solta cada um.
- **Combate com aviso e esquiva**: a marca vermelha no chão mostra onde o golpe vai
  cair. Cada chefe tem os próprios golpes, e várias espécies têm um truque.
- **19 missões** em sequência, mais quatro em cada área paralela, todas de caça. Depois
  delas, contratos sem fim.
- **Jornada longa**: maestria por espécie, um Alfa a cada 45 derrotas da mesma espécie
  e níveis de Lenda depois do 50. Um robô que não para leva de 4 a 5 horas e meia até o 50.
- **Mundo Desperto**: vencer o Dragão Algodão libera até 30 níveis de desafio, com
  todos os mapas mais fortes e uma regra extra em cada um. Fica na janela Viajar. Os
  itens de lá já vêm despertos, e a ferreira desperta os antigos.

## Controles

| Ação | Teclado | Mouse ou toque |
| --- | --- | --- |
| Andar | `WASD` ou setas | tocar no chão, ou segurar e arrastar |
| Atacar | `Tab` ou espaço escolhe o alvo | tocar no monstro |
| Habilidades | `1` a `5` | barra de baixo |
| Esquivar, sem tomar dano no caminho | `Shift` | botão Esquivar |
| Falar com quem está perto | `E` | tocar no morador |
| Poção de vida e de mana | `6` e `7` | barra de baixo |
| Sentar, para recuperar mais rápido | `X` | botão Sentar |
| Herói, habilidades, bolsa, mapa | `C`, `K`, `I`, `M` | menu de baixo |
| Fechar janela | `Esc` | botão Fechar |

O botão Auto caça sozinho monstros do nível do herói, bebe poção no aperto e usa as
habilidades da barra. Ele não enfrenta chefes.

## Salvamento

São três espaços de herói, salvos no navegador (`localStorage`). Limpar os dados
do navegador apaga o progresso. Quando o jogo roda publicado no Claude, ele também
salva na conta de quem joga; fora de lá, só no navegador. Se o mesmo herói estiver
aberto em duas abas, a mais antiga para de salvar.

## Arquivos

Os scripts são carregados nesta ordem pelo `index.html` e compartilham o mesmo
escopo, então a ordem importa.

| Arquivo | O que faz |
| --- | --- |
| `data.js` | classes, habilidades, itens, monstros, mapas e missões |
| `sinergia.js` | auras, variações, passivas novas, reações e golpes finais |
| `atributos.js` | atributos novos, marcos, dons e o texto da ficha |
| `oficios.js` | onze classes, ajudantes, armadilhas e regras próprias delas |
| `regioes.js` | as cinco áreas paralelas: monstros, terreno, territórios e missões |
| `tesouros.js` | linhas de itens, itens únicos, conjuntos e os efeitos deles |
| `art.js`, `sprites.js` | funções de desenho, ícones e quadros de animação |
| `weapons.js`, `hero.js`, `mobs.js` | desenho das armas, dos heróis e dos monstros |
| `fx.js` | efeitos visuais e sons |
| `world.js`, `decor.js` | terreno e cenário |
| `jornada.js` | maestria, Alfas, Lenda, itens despertos e placas dos territórios |
| `engine.js` | regras: combate, experiência, missões e evolução |
| `golpes.js` | avisos no chão, golpes dos chefes, truques dos monstros e esquiva |
| `render.js` | desenho da cena e câmera |
| `arteitens.js` | desenho dos itens, armas e efeitos novos |
| `icones.js` | o desenho de cada habilidade |
| `ui.js` | janelas, entrada, salvamento e laço principal |
| `fichas.js` | janelas de herói, bolsa, loja, álbum e derreter repetidos |

Para ajustar o equilíbrio ou criar conteúdo, comece pelo `data.js`. Um monstro
novo também precisa de um desenho em `mobs.js`, e um chefe novo, de um golpe em
`golpes.js`.

## Testes

```sh
npm test
```

Precisa do Node 20 ou mais novo, sem instalar pacotes. Os testes carregam os
arquivos do jogo com um navegador de mentira (`tools/carregar.js`) e conferem as
tabelas de `data.js`, as regras e o salvamento. Eles não conferem o desenho: isso
ainda se vê abrindo o jogo.

Para o equilíbrio, `node tools/simular.js` mede o dano de cada classe final e
`node tools/chefes.js . classe 5` põe um robô que esquiva contra os dez chefes.
`node tools/campanha.js classe 50` joga do nível 1 ao 50 e mostra o tempo, e
`node tools/campanha.js desperto classe` mede o Mundo Desperto.
