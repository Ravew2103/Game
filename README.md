# Reinos de Avelã

RPG de ação para jogar no navegador, em português, no espírito dos MMORPGs dos
anos 2000. Você cria um herói na Vila Avelã, distribui atributos, evolui de
classe, coleciona cartas de monstros, refina equipamentos e sobe até o Dragão
Algodão. É um jogo para uma pessoa só.

## Como rodar

Abra o `index.html` em um navegador atual. Não há nada para instalar nem etapa
de build. As fontes vêm do Google Fonts; sem internet, o jogo usa as do sistema.

## O que tem

- **16 classes** em três níveis: o Aprendiz evolui para uma de cinco classes, e
  cada uma delas para outras duas. São 63 habilidades.
- **Seis atributos**, com bônus extras ao alcançar marcos de 5 em 5 ou de 10 em 10.
- **Seis mapas**: a vila e cinco áreas de caça, cada uma com um chefe.
- **20 monstros**, cada um com a própria carta, e seis combos de cartas.
- **Equipamentos** em seis partes do corpo, com espaços para cartas e refino até +10.
- **16 missões** em sequência.

## Controles

| Ação | Teclado | Mouse ou toque |
| --- | --- | --- |
| Andar | `WASD` ou setas | tocar no chão, ou segurar e arrastar |
| Atacar | `Tab` ou espaço escolhe o alvo | tocar no monstro |
| Habilidades | `1` a `5` | barra de baixo |
| Poção de vida e de mana | `6` e `7` | barra de baixo |
| Sentar, para recuperar mais rápido | `X` | botão Sentar |
| Herói, habilidades, bolsa, mapa | `C`, `K`, `I`, `M` | menu de baixo |
| Fechar janela | `Esc` | botão Fechar |

O botão Auto faz o herói procurar o próximo monstro sozinho.

## Salvamento

São três espaços de herói, salvos no navegador (`localStorage`). Limpar os dados
do navegador apaga o progresso. Quando o jogo roda publicado no Claude, ele também
salva na conta de quem joga; fora de lá, só no navegador.

## Arquivos

Os scripts são carregados nesta ordem pelo `index.html` e compartilham o mesmo
escopo, então a ordem importa.

| Arquivo | O que faz |
| --- | --- |
| `data.js` | classes, habilidades, itens, monstros, mapas e missões |
| `art.js`, `sprites.js` | funções de desenho, ícones e quadros de animação |
| `weapons.js`, `hero.js`, `mobs.js` | desenho das armas, dos heróis e dos monstros |
| `fx.js` | efeitos visuais e sons |
| `world.js`, `decor.js` | terreno e cenário |
| `engine.js` | regras: combate, experiência, missões e evolução |
| `render.js` | desenho da cena e câmera |
| `ui.js` | janelas, entrada, salvamento e laço principal |

Para ajustar o equilíbrio ou criar conteúdo, comece pelo `data.js`. Um monstro
novo também precisa de um desenho em `mobs.js`.

## Testes

```sh
npm test
```

Precisa do Node 20 ou mais novo, sem instalar pacotes. Os testes carregam os
arquivos do jogo com um navegador de mentira (`tools/carregar.js`) e conferem as
tabelas de `data.js`, as regras e o salvamento. Eles não conferem o desenho: isso
ainda se vê abrindo o jogo.
