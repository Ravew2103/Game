# Sal & Chumbo

Um roguelike em ASCII de faroeste sombrio, jogado no navegador.

O mar foi embora numa noite só. Três gerações depois, você é o que restou da
Ordem do Farol: carrega a última chama da costa e um revólver de seis balas.
Mil braças abaixo da praia fica o Ralo, o lugar por onde a água desceu. São dez
níveis até lá, e só se desce.

O jogo nasceu da vontade de fazer um roguelike com o clima de *A Torre Negra*:
o pistoleiro solitário, o mundo que seguiu adiante, a peregrinação até um lugar
mítico. O universo, os personagens e os textos são próprios; nada dos livros é
usado aqui.

## Como rodar

O jogo é feito de arquivos estáticos em JavaScript puro: não tem dependências
nem etapa de build. Só precisa ser servido por HTTP, porque usa módulos ES.

```sh
npm start        # servidor local em http://localhost:8080
PORT=3000 npm start
```

Serve também qualquer servidor de arquivos estáticos apontado para a raiz do
repositório. O Node (20 ou mais novo) só é necessário para o servidor local,
os testes e o bot.

## O jogo

- **Dez descidas** em seis regiões: Costa Velha, Salar, Cemitério de Navios,
  Recife Morto, Fossa e Ralo. Os mapas são gerados a cada partida a partir de
  uma semente; a mesma semente repete a mesma descida. Para escolher a sua,
  preencha o campo "Semente" na tela de título.
- **Chumbo.** O revólver tem seis câmaras e recarregar custa turnos. Todas as
  armas de fogo usam o mesmo chumbo. Tiro faz barulho e acorda o que estiver
  por perto; a lâmina é silenciosa, e golpear quem dorme causa dano triplo.
- **Foco.** Matar dá foco, que paga o tiro certeiro (não erra e fere em
  dobro), o leque (descarrega o tambor em quem estiver à vista) e o rolamento.
- **Sal.** É o dinheiro do mar seco, aceito pelo Mascate. Também risca um
  círculo que os mortos não cruzam.
- **Chama.** Quanto mais fundo, mais escuro. O lampião gasta óleo; apagado,
  você enxerga menos e é menos visto.
- **Dois chefes, dois finais**, nove garrafas com mensagens de quem desceu
  antes, perícias a cada nível de experiência e relíquias pelo caminho.
- **Morte definitiva.** A descida em andamento fica salva no navegador; quem
  morre começa outra.

## Controles

| Ação | Teclado |
| --- | --- |
| Andar | setas, teclado numérico, `h j k l y u b n` ou `w a s d q e z c` |
| Rolar duas casas (1 de foco) | `Shift` + direção |
| Atirar | `f` mira no inimigo mais próximo; `Tab` troca de alvo; `f` ou `Enter` dispara |
| Recarregar | `r` |
| Trocar de arma (ou sacar a lâmina) | `x` |
| Tiro certeiro (1 de foco) | `t` |
| Leque (2 de foco) | `v` |
| Riscar um círculo de sal | `p` |
| Cinto: emplastro, rum, dinamite, sinalizador, óleo | `1` a `5` |
| Pegar equipamento | `g` |
| Descer, pegar ou ir até a descida | `Enter` |
| Esperar um turno | `.` ou espaço |
| Abafar ou acender o lampião | `o` |
| Explorar sozinho (para ao ver criaturas e não pisa no que machuca) | `Tab` |
| Olhar em volta | `;` |
| Ficha, diário, ajuda | `i`, `m`, `?` |
| Ver de perto ou o nível inteiro | `+` e `-`, ou a roda do mouse |
| Cancelar ou abrir o menu | `Esc` |

**Mouse:** clique numa casa para ir até ela, num inimigo para atirar (ou
golpear, com a lâmina em punho) e em você mesmo para descer, pegar ou esperar.
Passe o ponteiro, ou clique com o botão direito, para saber o que há numa casa.

**Toque:** os mesmos gestos, com toque longo para examinar. A barra de baixo
traz as ações principais; "Cinto" e "Mais" abrem as demais.

## Estrutura

```
index.html          a página
styles/main.css     o visual
assets/fonts/       Courier Prime (recorte latino)
src/core/           sorteio com semente, grade, campo de visão, caminhos
src/data/           biomas, criaturas, itens, perícias, textos
src/game/           regras: turnos, combate, criaturas, mapas, piloto automático
src/ui/             desenho do mapa, painel, telas, título, armazenamento
src/main.js         liga tudo: teclado, mouse, toque e jogo salvo
tools/              servidor local e o bot que joga sozinho
test/               testes automatizados
```

`src/core`, `src/data` e `src/game` não dependem do navegador: são as mesmas
regras que o bot e os testes executam no Node.

## Testes e ferramentas

```sh
npm test                    # núcleo, tabelas, mapas, regras e descidas inteiras
npm run bot -- 200          # o bot joga 200 descidas e resume como terminaram
npm run bot -- 1 mare-osso-417  # uma semente só, com o fim do diário
node tools/balance.mjs 100  # como o bot chega a cada descida e onde morre
```

O bot joga razoavelmente, não bem: serve para garantir que toda descida tem
começo, meio e fim, e para medir a curva de dificuldade.

## Fonte

O jogo usa a Courier Prime (The Courier Prime Project Authors), sob a SIL Open
Font License 1.1. A licença acompanha os arquivos em `assets/fonts/OFL.txt`.
