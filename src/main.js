// Liga tudo: telas, teclado, mouse, toque, piloto automático e gravação.
import { Game } from './game/game.js';
import { randomSeed } from './core/rng.js';
import { hasLos } from './core/fov.js';
import { cheb, clamp, euclid, sign } from './core/grid.js';
import { T, TILES } from './data/tiles.js';
import { ITEMS, EQUIPMENT } from './data/items.js';
import { MONSTERS } from './data/monsters.js';
import { BIOMES, DEPTHS } from './data/biomes.js';
import { DYNAMITE, throwLanding, hitChance } from './game/combat.js';
import { travelStep, exploreStep, hazardInTheWay, markSeenHere } from './game/auto.js';
import { Renderer } from './ui/renderer.js';
import { Hud } from './ui/hud.js';
import { TitleArt } from './ui/title.js';
import * as screens from './ui/screens.js';
import * as store from './ui/storage.js';
import { h, $, cap } from './ui/dom.js';

/** Intervalo entre os passos do piloto automático, em ms. */
const AUTO_DELAY = 26;
const SAVE_DELAY = 500;
const LONG_PRESS = 450;
const IDLE_FRAME = 90;

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  Home: [-1, -1], PageUp: [1, -1], End: [-1, 1], PageDown: [1, 1],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0], y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};
const NUMPAD = {
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
const BELT_KEYS = { Digit1: 'emplastro', Digit2: 'rum', Digit3: 'dinamite', Digit4: 'sinalizador', Digit5: 'oleo' };

/** Botões de ação. `only` restringe a um tipo de tela ('desk' ou 'touch'); `tip` é a dica ao passar o mouse. */
const ACTIONS = [
  { cmd: 'fire', key: 'f', label: 'Atirar', tip: 'Mira na criatura mais próxima; de novo, atira.' },
  { cmd: 'reload', key: 'r', label: 'Recarregar', short: 'Recarga', tip: 'Põe balas no tambor. Leva um turno ou mais.' },
  { cmd: 'swap', key: 'x', label: 'Trocar arma', short: 'Trocar', tip: 'Alterna entre as armas de fogo e a lâmina.' },
  { cmd: 'aim', key: 't', label: 'Certeiro', tip: 'Tiro certeiro: o próximo tiro não erra e fere mais. Custa 1 de foco.' },
  { cmd: 'fan', key: 'v', label: 'Leque', tip: 'Descarrega o revólver em quem estiver à vista. Custa 2 de foco.' },
  { cmd: 'salt', key: 'p', label: 'Riscar sal', short: 'Sal', tip: 'Risca um círculo de sal à sua volta: os mortos não cruzam.' },
  { cmd: 'explore', key: 'Tab', label: 'Explorar', tip: 'Anda sozinho pelo que falta ver; depois, leva à descida.' },
  { cmd: 'wait', key: '.', label: 'Esperar', tip: 'Passa um turno parado.' },
  { cmd: 'belt', label: 'Cinto', only: 'touch' },
  { cmd: 'more', label: 'Mais', only: 'touch' },
  { cmd: 'context', key: '↵', label: 'Descer', only: 'desk', tip: 'Sobre a descida, desce. Sobre um equipamento, pega. Senão, vai até a descida já vista.' },
  { cmd: 'lamp', key: 'o', label: 'Lampião', only: 'desk', tip: 'Abafa ou acende a chama. No escuro você é menos visto, e vê menos.' },
  { cmd: 'look', key: ';', label: 'Olhar', only: 'desk', tip: 'Move um cursor e descreve cada casa.' },
  { cmd: 'roll', key: 'Shift', label: 'Rolar', only: 'desk', tip: 'Shift + direção: duas casas de uma vez. Custa 1 de foco.' },
  { cmd: 'sheet', key: 'i', label: 'Ficha', only: 'desk', third: true },
  { cmd: 'diary', key: 'm', label: 'Diário', only: 'desk', third: true },
  { cmd: 'help', key: '?', label: 'Ajuda', only: 'desk', third: true },
];

const ui = {
  screen: 'title',
  game: null,
  /** 'play' | 'target' (mirando tiro ou arremesso) | 'look' | 'roll' */
  mode: 'play',
  target: null,
  auto: null,
  autoTimer: 0,
  pendingModal: null,
  overShown: false,
  depthShown: 0,
  holdRepeat: false,
  press: null,
  pressTimer: 0,
  saveTimer: 0,
  prefs: {},
};

let renderer;
let hud;
let titleArt;
const actionButtons = new Map();
const coarse = matchMedia('(pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------------------
// Telas

function show(screen) {
  ui.screen = screen;
  $('title').hidden = screen !== 'title';
  $('game').hidden = screen !== 'game';
  if (screen === 'title') {
    renderTitleMenu();
    titleArt.start();
  } else {
    titleArt.stop();
  }
}

function menuButton({ label, note, primary, run }) {
  return h(
    'button',
    { type: 'button', class: `btn ${primary ? 'btn--primary' : ''}`.trim(), onclick: run },
    h('span', { class: 'btn-text' }, note ? [h('span', { class: 'btn-title', text: label }), h('span', { class: 'btn-note', text: note })] : label),
  );
}

function renderTitleMenu() {
  const save = store.loadSave();
  const where = save && DEPTHS[save.depth] ? DEPTHS[save.depth] : null;
  const items = [];
  if (where && save.player) {
    items.push(menuButton({
      label: 'Continuar a descida',
      note: `${save.player.name}: ${BIOMES[where.biome].name}, ${where.fathoms} braças`,
      primary: true,
      run: continueGame,
    }));
  }
  items.push(menuButton({ label: 'Nova descida', primary: !where, run: () => askNewGame($('seed').value) }));
  items.push(menuButton({ label: 'Como jogar', run: () => screens.showHelp() }));
  items.push(menuButton({ label: 'Registros', run: () => screens.showRecords(store.loadRecords()) }));
  $('title-menu').replaceChildren(...items);

  const best = store.loadRecords()[0];
  $('title-last').textContent = best
    ? `Melhor marca neste navegador: ${best.score} pontos, com ${best.name}.`
    : 'Teclado, mouse ou toque. O mapa muda a cada descida, e a morte é definitiva.';
}

/** Começar de novo apaga a descida em curso: confirma antes. */
function askNewGame(seedText) {
  if (!store.loadSave()) {
    newGame(seedText);
    return;
  }
  screens.showConfirm({
    title: 'Começar outra descida?',
    text: 'Há uma descida em curso. Começar outra apaga a anterior.',
    yes: 'Começar outra',
    onYes: () => newGame(seedText),
  });
}

function newGame(seedText, { intro = true } = {}) {
  const seed = String(seedText || '').trim().slice(0, 40) || randomSeed();
  startGame(Game.create(seed));
  if (intro) screens.showIntro(ui.game.player.name, focusMap);
}

function continueGame() {
  try {
    startGame(Game.load(store.loadSave()));
  } catch {
    store.clearSave();
    renderTitleMenu();
    $('title-last').textContent = 'A descida guardada não pôde ser lida e foi descartada.';
  }
}

function startGame(game) {
  screens.closeAll();
  cancelAuto();
  ui.game = game;
  ui.mode = 'play';
  ui.target = null;
  ui.pendingModal = null;
  ui.overShown = false;
  ui.depthShown = 0;
  hud.lastMessage = null;
  renderer.overlay = {};
  renderer.setGame(game);
  show('game');
  resizeStage();
  afterAction();
  saveNow();
  focusMap();
}

function toTitle() {
  saveNow();
  cancelAuto();
  screens.closeAll();
  show('title');
}

function focusMap() {
  if (ui.screen === 'game') $('map').focus({ preventScroll: true });
}

// ---------------------------------------------------------------------------
// Depois de cada ação

function pulse(cls, ms) {
  const stage = $('stage');
  stage.classList.remove(cls);
  void stage.offsetWidth; // reinicia a animação
  stage.classList.add(cls);
  setTimeout(() => stage.classList.remove(cls), ms);
}

function showBanner(place, depth) {
  const el = $('banner');
  el.replaceChildren(h('em', { text: place }), h('small', { text: depth }));
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function hint(text) {
  const el = $('mode-hint');
  el.textContent = text;
  el.hidden = !text;
}

/** Escreve no diário uma observação da interface (sem repetir a última linha). */
function say(text, cls = 'info') {
  const { messages } = ui.game;
  const last = messages[messages.length - 1];
  if (!last || last.text !== text || last.turn !== ui.game.turn) ui.game.log(text, cls);
  afterAction();
}

function afterAction() {
  const { game } = ui;
  if (!game) return;
  if (game.fx.length) {
    const events = game.fx.splice(0);
    renderer.play(events);
    if (events.some((e) => e.type === 'hurt')) pulse('hurt', 320);
    if (events.some((e) => e.type === 'descend')) pulse('dive', 600);
  }
  if (game.depth !== ui.depthShown) {
    ui.depthShown = game.depth;
    showBanner(game.biome.name, `${game.fathoms} braças`);
  }
  markSeenHere(game);
  if (ui.mode === 'target') refreshTarget();
  else if (ui.mode === 'look') refreshLook();
  hud.update(game);
  updateActions();
  renderer.dirty = true;
  syncPending();
  checkOver();
  saveSoon();
}

/** Executa uma ação de quem joga e atualiza a tela. */
function act(fn) {
  const { game } = ui;
  if (!game || game.over) return false;
  cancelAuto();
  if (ui.mode !== 'play') setMode('play');
  game.interrupt = false;
  const result = fn();
  afterAction();
  return result;
}

/** Abre a janela do que o jogo está esperando: perícia, garrafa, loja, final. */
function syncPending() {
  const { game } = ui;
  if (ui.pendingModal || !game.pending.length || game.over) return;
  cancelAuto();
  if (ui.mode !== 'play') setMode('play');
  const head = game.pending[0];
  const done = () => {
    ui.pendingModal = null;
    afterAction();
    focusMap();
  };
  if (head.type === 'levelup') {
    ui.pendingModal = screens.showLevelUp(game, head.choices, (k) => {
      game.choosePerk(k);
      done();
    });
  } else if (head.type === 'bottle') {
    ui.pendingModal = screens.showBottle(head.n, () => {
      game.dismiss();
      done();
    });
  } else if (head.type === 'shop') {
    ui.pendingModal = screens.showShop(game, {
      onBuy: (k) => {
        game.buy(k);
        hud.update(game);
        saveSoon();
      },
      onClose: () => {
        game.dismiss();
        done();
      },
    });
  } else if (head.type === 'ending') {
    ui.pendingModal = screens.showEnding((id) => {
      game.chooseEnding(id);
      done();
    });
  }
}

function checkOver() {
  const { game } = ui;
  if (!game.over || ui.overShown) return;
  ui.overShown = true;
  cancelAuto();
  if (ui.mode !== 'play') setMode('play');
  store.clearSave();
  store.addRecord(game.summary());
  setTimeout(() => {
    if (ui.game !== game) return;
    screens.showGameOver(game, {
      onNew: () => newGame('', { intro: false }),
      onSame: () => newGame(game.seed, { intro: false }),
      onTitle: toTitle,
    });
  }, game.over.type === 'dead' ? 900 : 400);
}

function saveNow() {
  clearTimeout(ui.saveTimer);
  ui.saveTimer = 0;
  const { game } = ui;
  if (game && !game.over) store.storeSave(game.serialize());
}

function saveSoon() {
  if (ui.saveTimer) return;
  ui.saveTimer = setTimeout(saveNow, SAVE_DELAY);
}

// ---------------------------------------------------------------------------
// Piloto automático

function cancelAuto() {
  clearTimeout(ui.autoTimer);
  ui.autoTimer = 0;
  if (ui.auto) {
    ui.auto = null;
    updateActions();
  }
}

function startAuto(auto) {
  cancelAuto();
  ui.auto = auto;
  updateActions();
  tickAuto();
}

const awake = (game) => game.visibleHostiles().filter((m) => m.state !== 'sleep');

function tickAuto() {
  ui.autoTimer = 0;
  const { game, auto } = ui;
  if (!auto) return;
  const stop = () => {
    ui.auto = null;
    updateActions();
  };
  if (game.over || game.pending.length || screens.modalOpen()) return stop();

  let dir = null;
  if (auto.type === 'travel') {
    dir = travelStep(game, auto.x, auto.y);
  } else {
    const step = exploreStep(game);
    dir = step.done ? null : step.dir;
    if (!dir) say(...EXPLORED[whatIsLeft(game)]);
  }
  if (!dir) return stop();

  game.interrupt = false;
  const moved = game.move(dir[0], dir[1]);
  afterAction();
  const p = game.player;
  const arrived = auto.type === 'travel' && p.x === auto.x && p.y === auto.y;
  if (!moved || arrived || game.interrupt || game.over || game.pending.length || awake(game).length) return stop();
  if (auto.type === 'explore') {
    if (game.visibleHostiles().length) return stop();
    // Vaivém entre duas casas: o piloto desiste em vez de andar em círculos.
    const trail = auto.trail || (auto.trail = []);
    trail.push(p.y * game.map.w + p.x);
    if (trail.length > 5) trail.shift();
    if (trail.length === 5 && trail[0] === trail[2] && trail[2] === trail[4] && trail[1] === trail[3]) {
      say('O piloto automático ficou em dúvida entre dois caminhos. Siga à mão por aqui.', 'warn');
      return stop();
    }
  }
  ui.autoTimer = setTimeout(tickAuto, AUTO_DELAY);
  return undefined;
}

function exitKnown(game) {
  return game.exit && game.map.explored[game.exit[1] * game.map.w + game.exit[0]] === 1;
}

const WADE = 'O piloto automático não pisa ali: atravesse à mão.';

/** O que o diário diz quando a exploração automática não tem mais para onde ir. */
const EXPLORED = {
  here: ['Tudo explorado, e a descida é aqui: Enter desce.'],
  exit: ['Tudo explorado por aqui. Explorar de novo leva até a descida.'],
  hazard: [`Daqui, o que falta fica além de um trecho que machuca. ${WADE}`, 'warn'],
  nothing: ['Nada mais a explorar por aqui.'],
};

/** Sem mais nada a explorar: a descida é aqui, há caminho até ela, o que machuca fecha a passagem, ou acabou. */
function whatIsLeft(game) {
  const p = game.player;
  if (exitKnown(game)) {
    const [ex, ey] = game.exit;
    if (p.x === ex && p.y === ey) return 'here';
    if (travelStep(game, ex, ey)) return 'exit';
  }
  return hazardInTheWay(game) ? 'hazard' : 'nothing';
}

function explore() {
  const { game } = ui;
  if (ui.auto) {
    cancelAuto();
    return;
  }
  if (ui.mode !== 'play') setMode('play');
  if (game.visibleHostiles().length) {
    say('Há criaturas à vista: nada de explorar no automático.', 'warn');
    return;
  }
  if (!exploreStep(game).done) {
    startAuto({ type: 'explore' });
    return;
  }
  const left = whatIsLeft(game);
  if (left !== 'exit') {
    say(...EXPLORED[left]);
    return;
  }
  say('Nada mais a explorar: a caminho da descida.');
  startAuto({ type: 'travel', x: game.exit[0], y: game.exit[1] });
}

function travelTo(x, y) {
  const { game } = ui;
  const dir = travelStep(game, x, y);
  if (!dir) {
    say(hazardInTheWay(game, x, y) ? `O caminho até lá passa por onde machuca. ${WADE}` : 'Não há caminho conhecido até lá.', 'warn');
    return;
  }
  // Com inimigo acordado à vista, um passo por vez.
  if (awake(game).length) act(() => game.move(dir[0], dir[1]));
  else startAuto({ type: 'travel', x, y });
}

// ---------------------------------------------------------------------------
// Mira, olhar, rolar

function setMode(mode) {
  const { game } = ui;
  ui.mode = mode;
  if (mode !== 'target' && mode !== 'look') ui.target = null;
  if (mode === 'play') {
    renderer.overlay = {};
    hint('');
    hud.setLook('');
  } else if (mode === 'look') {
    ui.target = { kind: 'look', x: game.player.x, y: game.player.y };
    refreshLook();
  } else if (mode === 'roll') {
    renderer.overlay = {};
    hint(coarse.matches ? 'Rolar: toque para que lado.' : 'Rolar: escolha a direção. Esc desiste.');
  }
  updateActions();
  renderer.dirty = true;
}

function enterTarget(kind) {
  const { game } = ui;
  const p = game.player;
  cancelAuto();
  let spot = [p.x, p.y];
  if (kind === 'fire') {
    if (game.activeGun().loaded <= 0) {
      // Deixa o jogo dizer o "clique" da arma vazia.
      act(() => game.fireAt(p.x + 1, p.y));
      return;
    }
    const m = game.autoTarget() || game.visibleHostiles()[0];
    if (m) spot = [m.x, m.y];
  } else {
    const m = game.visibleHostiles()[0];
    if (m) spot = [m.x, m.y];
  }
  ui.mode = 'target';
  ui.target = { kind, x: spot[0], y: spot[1] };
  refreshTarget();
  updateActions();
}

/** As casas que a dinamite atinge ao cair em (x, y). */
function blastArea(game, x, y) {
  const { map } = game;
  const solid = (cx, cy) => TILES[map.tiles[cy * map.w + cx]].solid;
  const r = DYNAMITE.radius;
  const cells = [];
  for (let cy = y - r; cy <= y + r; cy++) {
    for (let cx = x - r; cx <= x + r; cx++) {
      if (cx < 1 || cy < 1 || cx >= map.w - 1 || cy >= map.h - 1) continue;
      const d = euclid(cx, cy, x, y);
      if (d > r + 0.5 || (d > 0 && !hasLos(x, y, cx, cy, solid))) continue;
      if (map.explored[cy * map.w + cx]) cells.push([cx, cy]);
    }
  }
  return cells;
}

function refreshTarget() {
  const { game, target } = ui;
  const p = game.player;
  const overlay = {};
  let text;
  if (target.kind === 'fire') {
    const def = ITEMS[game.activeGun().kind];
    const lof = game.lineOfFire(target.x, target.y, def.range);
    overlay.cursor = [target.x, target.y];
    overlay.path = lof.path;
    overlay.pathOk = lof.clear;
    const m = game.monsterAt(target.x, target.y);
    const seen = m && game.revealed(m) && game.isVisible(m.x, m.y) && !MONSTERS[m.kind].neutral;
    if (target.x === p.x && target.y === p.y) text = 'Escolha o alvo';
    else if (!lof.clear) text = { range: 'Fora de alcance', wall: 'Sem linha de tiro', monster: 'Há outra criatura na frente', barrel: 'Há um barril na frente' }[lof.reason];
    else if (seen) text = `${cap(MONSTERS[m.kind].name)}: ${p.aim && p.foco >= 1 ? 'tiro certeiro, não erra' : `${hitChance(game, m, def)}% de acerto`}`;
    else if (game.tileAt(target.x, target.y) === T.BARREL) text = 'Barril de pólvora';
    else text = 'Nada ali';
    hud.setLook(game.describe(target.x, target.y));
  } else {
    const [lx, ly] = throwLanding(game, target.x, target.y);
    overlay.cursor = [lx, ly];
    overlay.pathOk = !(lx === p.x && ly === p.y);
    overlay.area = overlay.pathOk ? blastArea(game, lx, ly) : null;
    text = overlay.pathOk ? 'Dinamite: tudo no laranja vai pelos ares' : 'Escolha onde arremessar';
  }
  renderer.overlay = overlay;
  hint(`${text}. ${coarse.matches ? 'Toque de novo para confirmar.' : 'Enter confirma, Tab troca de alvo, Esc desiste.'}`);
  renderer.dirty = true;
}

function refreshLook() {
  const { game, target } = ui;
  renderer.overlay = { cursor: [target.x, target.y] };
  hud.setLook(game.describe(target.x, target.y));
  hint(coarse.matches ? 'Olhar: toque numa casa.' : 'Olhar: mova o cursor. Esc sai.');
  renderer.dirty = true;
}

function moveCursor([dx, dy], steps = 1) {
  const { game, target } = ui;
  target.x = clamp(target.x + dx * steps, 0, game.map.w - 1);
  target.y = clamp(target.y + dy * steps, 0, game.map.h - 1);
  if (ui.mode === 'target') refreshTarget();
  else refreshLook();
}

function cycleTarget(step) {
  const { game, target } = ui;
  const list = game.visibleHostiles();
  if (!list.length) return;
  const k = list.findIndex((m) => m.x === target.x && m.y === target.y);
  const next = list[(k + step + list.length) % list.length];
  target.x = next.x;
  target.y = next.y;
  if (ui.mode === 'target') refreshTarget();
  else refreshLook();
}

function confirmTarget() {
  const { game, target } = ui;
  if (!target || ui.mode !== 'target') return;
  const { kind, x, y } = target;
  if (kind === 'fire') {
    if (x === game.player.x && y === game.player.y) return;
    act(() => game.fireAt(x, y));
  } else {
    act(() => game.useItem('dinamite', x, y));
  }
}

function shootAt(x, y) {
  const { game } = ui;
  const gun = game.activeGun();
  const def = ITEMS[gun.kind];
  if (gun.loaded > 0) {
    const lof = game.lineOfFire(x, y, def.range);
    if (!lof.clear && lof.reason === 'wall') return say('Sem linha de tiro.', 'warn');
    if (!lof.clear && lof.reason === 'range') return say(`Longe demais: ${def.short.toLowerCase()} alcança ${def.range} casas.`, 'warn');
  }
  return act(() => game.fireAt(x, y));
}

// ---------------------------------------------------------------------------
// Comandos

function useBelt(kind) {
  const { game } = ui;
  if (kind === 'dinamite' && game.player.belt.dinamite > 0) {
    enterTarget('throw');
    return;
  }
  act(() => game.useItem(kind) === true);
}

/** Enter, ou tocar em si: desce, pega, ou vai até a descida conhecida. */
function contextAction({ travel = true } = {}) {
  const { game } = ui;
  const p = game.player;
  if (game.tileAt(p.x, p.y) === T.STAIRS) {
    cancelAuto();
    game.descend();
    afterAction();
    return;
  }
  if (game.itemsAt(p.x, p.y).some((it) => EQUIPMENT.includes(it.kind))) {
    act(() => game.pickup());
    return;
  }
  if (!travel) {
    act(() => game.wait());
    return;
  }
  if (exitKnown(game)) travelTo(game.exit[0], game.exit[1]);
  else say('Ainda não se sabe onde fica a descida. Tab explora.', 'warn');
}

function setZoom(zoom) {
  renderer.setZoom(zoom);
  ui.prefs.zoom = zoom;
  store.storePrefs(ui.prefs);
}

const zoomLabel = () => (renderer.mode === 'fit' ? 'Aproximar o mapa' : 'Ver o nível inteiro');
const toggleZoom = () => setZoom(renderer.mode === 'fit' ? 'follow' : 'fit');

function confirmAbandon() {
  screens.showConfirm({
    title: 'Abandonar a descida?',
    text: 'A chama se apaga aqui e esta descida não volta. Ela ainda entra nos registros.',
    yes: 'Abandonar',
    onYes: () => {
      const { game } = ui;
      game.over = { type: 'dead', cause: 'desistência' };
      game.log('Você apaga o lampião com os dedos e senta para esperar.', 'bad');
      afterAction();
    },
  });
}

const commands = {
  fire() {
    if (ui.mode === 'target' && ui.target.kind === 'fire') confirmTarget();
    else enterTarget('fire');
  },
  reload: () => act(() => ui.game.reload()),
  fan: () => act(() => ui.game.fan()),
  salt: () => act(() => ui.game.saltCircle()),
  wait: () => act(() => ui.game.wait()),
  pickup: () => act(() => ui.game.pickup()),
  swap() {
    ui.game.swapWeapon();
    afterAction();
  },
  aim() {
    ui.game.toggleAim();
    afterAction();
  },
  lamp() {
    ui.game.toggleLamp();
    afterAction();
  },
  context: () => contextAction(),
  explore,
  look: () => setMode(ui.mode === 'look' ? 'play' : 'look'),
  roll: () => setMode(ui.mode === 'roll' ? 'play' : 'roll'),
  sheet: () => screens.showSheet(ui.game),
  diary: () => screens.showDiary(ui.game),
  help: () => screens.showHelp(),
  belt: () => screens.showBelt(ui.game, useBelt),
  more() {
    screens.showCommands('Mais', [
      { label: 'Descer ou pegar', note: 'Sobre a descida, desce. Sobre um equipamento, pega.', run: () => contextAction() },
      { label: 'Rolar', note: 'Duas casas de uma vez, por 1 de foco.', run: commands.roll },
      { label: 'Lampião', note: 'Abafa ou acende a chama.', run: commands.lamp },
      { label: 'Olhar', note: 'Descreve a casa que você tocar.', run: commands.look },
      { label: zoomLabel(), run: toggleZoom },
      { label: 'Ficha', run: commands.sheet },
      { label: 'Diário', run: commands.diary },
      { label: 'Como jogar', run: commands.help },
      { label: 'Menu', run: commands.menu },
    ]);
  },
  menu() {
    screens.showCommands('Menu', [
      { label: 'Voltar ao jogo', key: 'Escape', keyLabel: 'Esc', primary: true },
      { label: 'Ficha', key: 'i', run: commands.sheet },
      { label: 'Diário', key: 'm', run: commands.diary },
      { label: 'Como jogar', key: '?', run: commands.help },
      { label: zoomLabel(), run: toggleZoom },
      { label: 'Guardar e ir para o título', note: 'A descida fica guardada neste navegador.', run: toTitle },
      { label: 'Abandonar a descida', danger: true, run: confirmAbandon },
    ]);
  },
};

function run(cmd) {
  const { game } = ui;
  if (!game || game.over || screens.modalOpen()) return;
  commands[cmd]();
}

function buildActions() {
  const nav = $('actions');
  for (const a of ACTIONS) {
    const button = h(
      'button',
      {
        type: 'button',
        class: ['act', a.only ? `act--${a.only}` : '', a.third ? 'act--third' : ''].filter(Boolean).join(' '),
        title: a.tip || null,
        onclick: (e) => {
          run(a.cmd);
          e.currentTarget.blur();
          if (!screens.modalOpen()) focusMap();
        },
      },
      a.key ? h('kbd', { text: a.key }) : null,
      a.short ? [h('span', { class: 'long', text: a.label }), h('span', { class: 'short', text: a.short })] : h('span', { text: a.label }),
    );
    actionButtons.set(a.cmd, button);
    nav.append(button);
  }
}

function updateActions() {
  const { game } = ui;
  if (!game) return;
  const p = game.player;
  const gun = game.activeGun();
  const full = p.guns.every((g) => !g || g.loaded >= game.gunCap(g.kind));
  const set = (cmd, { off = false, armed = false } = {}) => {
    const button = actionButtons.get(cmd);
    button.classList.toggle('off', off);
    button.classList.toggle('armed', armed);
    button.setAttribute('aria-pressed', armed ? 'true' : 'false');
  };
  const firing = ui.mode === 'target' && ui.target.kind === 'fire';
  set('fire', { off: gun.loaded <= 0, armed: firing });
  set('reload', { off: full || p.chumbo <= 0 });
  set('swap');
  set('aim', { off: !p.aim && p.foco < 1, armed: p.aim });
  set('fan', { off: p.foco < 2 || !ITEMS[gun.kind].fan || gun.loaded < 2 });
  set('salt', { off: p.sal < game.saltCost() });
  set('explore', { armed: !!ui.auto && ui.auto.type === 'explore' });
  set('look', { armed: ui.mode === 'look' });
  set('roll', { off: p.foco < 1, armed: ui.mode === 'roll' });
  const relabel = (cmd, label) => {
    const span = actionButtons.get(cmd).querySelector('span');
    if (span.textContent !== label) span.textContent = label;
  };
  relabel('fire', firing ? 'Confirmar' : 'Atirar');

  // O botão de contexto diz o que o Enter fará agora.
  let context = 'Descer';
  let reach = true;
  if (game.tileAt(p.x, p.y) === T.STAIRS) context = 'Descer';
  else if (game.itemsAt(p.x, p.y).some((it) => EQUIPMENT.includes(it.kind))) context = 'Pegar';
  else if (exitKnown(game)) context = 'À descida';
  else reach = false;
  relabel('context', context);
  set('context', { off: !reach });
}

// ---------------------------------------------------------------------------
// Teclado

function onKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (screens.modalOpen()) {
    screens.handleKey(e);
    return;
  }
  const { game } = ui;
  if (ui.screen !== 'game' || !game || game.over) return;
  const el = e.target;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
  if (el instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;

  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const dir = NUMPAD[e.code] || DIRS[key];
  const done = () => e.preventDefault();

  if (ui.mode === 'target' || ui.mode === 'look') {
    if (dir) moveCursor(dir, e.shiftKey ? 4 : 1);
    else if (key === 'Tab') cycleTarget(e.shiftKey ? -1 : 1);
    else if (key === 'Escape') setMode('play');
    else if (key === 'Enter' || key === ' ' || key === 'f' || BELT_KEYS[e.code] === 'dinamite') {
      if (ui.mode === 'target') confirmTarget();
      else setMode('play');
    } else if (key === ';') setMode('play');
    else return;
    done();
    return;
  }

  if (ui.mode === 'roll') {
    if (dir) {
      act(() => game.roll(dir[0], dir[1]));
    } else if (key === 'Escape') setMode('play');
    else return;
    done();
    return;
  }

  if (dir) {
    done();
    // Segurar a tecla anda rápido, mas para assim que algo acontece.
    if (e.repeat && ui.holdRepeat) return;
    act(() => (e.shiftKey ? game.roll(dir[0], dir[1]) : game.move(dir[0], dir[1])));
    if (game.interrupt || game.pending.length) ui.holdRepeat = true;
    return;
  }
  if (BELT_KEYS[e.code]) {
    done();
    if (!e.repeat) useBelt(BELT_KEYS[e.code]);
    return;
  }

  const byKey = {
    f: 'fire', r: 'reload', x: 'swap', t: 'aim', v: 'fan', p: 'salt', g: 'pickup', ',': 'pickup',
    Enter: 'context', '>': 'context', '.': 'wait', ' ': 'wait', o: 'lamp', Tab: 'explore',
    i: 'sheet', m: 'diary', '?': 'help', F1: 'help', ';': 'look',
  };
  if (e.code === 'Numpad5') {
    done();
    commands.wait();
  } else if (key === 'Escape') {
    done();
    if (ui.auto) cancelAuto();
    else commands.menu();
  } else if (key === '+' || key === '=') {
    done();
    setZoom('follow');
  } else if (key === '-') {
    done();
    setZoom('fit');
  } else if (key === 'Tab' && e.shiftKey) {
    // Shift+Tab fica com o navegador: é a saída do mapa para quem navega pelo teclado.
  } else if (byKey[key]) {
    done();
    if (e.repeat && !['wait', 'reload'].includes(byKey[key])) return;
    if (e.repeat && ui.holdRepeat) return;
    commands[byKey[key]]();
    if (game.interrupt) ui.holdRepeat = true;
  }
}

function onKeyUp() {
  ui.holdRepeat = false;
}

// ---------------------------------------------------------------------------
// Mouse e toque

function lookAt([x, y]) {
  hud.setLook(ui.game.describe(x, y));
}

function handleTap(x, y) {
  const { game } = ui;
  if (!game || game.over || screens.modalOpen()) return;
  const p = game.player;
  cancelAuto();

  if (ui.mode === 'target') {
    const { target } = ui;
    const m = game.monsterAt(x, y);
    const hostile = m && game.revealed(m) && game.isVisible(x, y) && !MONSTERS[m.kind].neutral;
    const again = target.x === x && target.y === y;
    target.x = x;
    target.y = y;
    // Tiro: tocar num inimigo já dispara. O resto (e a dinamite) pede um segundo toque.
    if (again || (target.kind === 'fire' && hostile)) confirmTarget();
    else refreshTarget();
    return;
  }
  if (ui.mode === 'look') {
    ui.target.x = x;
    ui.target.y = y;
    refreshLook();
    return;
  }
  if (ui.mode === 'roll') {
    const dx = sign(x - p.x);
    const dy = sign(y - p.y);
    if (dx || dy) act(() => game.roll(dx, dy));
    else setMode('play');
    return;
  }

  if (x === p.x && y === p.y) {
    contextAction({ travel: false });
    return;
  }
  const d = cheb(p.x, p.y, x, y);
  const m = game.monsterAt(x, y);
  if (m && game.revealed(m) && game.isVisible(x, y)) {
    if (MONSTERS[m.kind].neutral || p.hand < 0) {
      // O Mascate, ou lâmina em punho: chega perto e esbarra.
      if (d <= 1) act(() => game.move(x - p.x, y - p.y));
      else travelTo(x, y);
    } else {
      shootAt(x, y);
    }
    return;
  }
  if (!game.map.explored[y * game.map.w + x]) {
    hud.setLook('Você ainda não viu este lugar.');
    return;
  }
  if (d <= 1) act(() => game.move(x - p.x, y - p.y));
  else travelTo(x, y);
}

function bindPointer() {
  const canvas = $('map');
  const clearPress = () => {
    clearTimeout(ui.pressTimer);
    ui.pressTimer = 0;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !ui.game) return;
    focusMap();
    const cell = renderer.cellAt(e.clientX, e.clientY);
    ui.press = cell ? { cell, x: e.clientX, y: e.clientY, id: e.pointerId, long: false } : null;
    clearPress();
    if (cell && e.pointerType !== 'mouse') {
      ui.pressTimer = setTimeout(() => {
        if (!ui.press) return;
        ui.press.long = true;
        renderer.overlay = { ...renderer.overlay, hover: cell };
        renderer.dirty = true;
        lookAt(cell);
      }, LONG_PRESS);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ui.game) return;
    if (ui.press && e.pointerId === ui.press.id && Math.hypot(e.clientX - ui.press.x, e.clientY - ui.press.y) > 14) {
      ui.press = null;
      clearPress();
    }
    if (e.pointerType !== 'mouse' || ui.mode === 'look') return;
    const cell = renderer.cellAt(e.clientX, e.clientY);
    const old = renderer.overlay.hover;
    if (cell && old && cell[0] === old[0] && cell[1] === old[1]) return;
    renderer.overlay = { ...renderer.overlay, hover: cell };
    renderer.dirty = true;
    if (ui.mode === 'play') hud.setLook(cell ? ui.game.describe(cell[0], cell[1]) : '');
  });
  canvas.addEventListener('pointerup', (e) => {
    clearPress();
    const press = ui.press;
    ui.press = null;
    if (!press || press.id !== e.pointerId) return;
    if (press.long) {
      renderer.overlay = { ...renderer.overlay, hover: null };
      renderer.dirty = true;
      return;
    }
    handleTap(press.cell[0], press.cell[1]);
  });
  canvas.addEventListener('pointercancel', () => {
    clearPress();
    ui.press = null;
  });
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse' || !renderer.overlay.hover) return;
    renderer.overlay = { ...renderer.overlay, hover: null };
    renderer.dirty = true;
    if (ui.mode === 'play') hud.setLook('');
  });
  // A roda do mouse aproxima ou mostra o nível inteiro.
  canvas.addEventListener('wheel', (e) => {
    if (!ui.game || e.ctrlKey || !e.deltaY) return;
    e.preventDefault();
    const want = e.deltaY < 0 ? 'follow' : 'fit';
    if (renderer.mode !== want) setZoom(want);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const cell = ui.game && renderer.cellAt(e.clientX, e.clientY);
    if (cell) lookAt(cell);
  });
}

// ---------------------------------------------------------------------------
// Quadro a quadro

function resizeStage() {
  const stage = $('stage');
  if (stage.clientWidth <= 0 || stage.clientHeight <= 0) return;
  // Em telas estreitas o diário fica por cima do pé do mapa: a câmera desconta essa faixa.
  const area = stage.getBoundingClientRect();
  const lines = $('log-lines').getBoundingClientRect();
  const covered = lines.top < area.bottom && lines.bottom > area.top ? area.bottom - lines.top : 0;
  renderer.resize(stage.clientWidth, stage.clientHeight, covered);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (ui.screen !== 'game' || document.hidden) return;
  // Parado, o mapa ainda respira: a chama treme, a maré sobe, o perigo pisca.
  const idle = !renderer.reduced && now - renderer.lastDraw > IDLE_FRAME;
  if (renderer.dirty || renderer.busy(now) || idle) renderer.draw(now);
}

// ---------------------------------------------------------------------------
// Partida

function start(hot = {}) {
  $('boot-note').remove();
  renderer = new Renderer($('map'));
  hud = new Hud({
    onBelt: (kind) => {
      if (ui.game && !ui.game.over && !screens.modalOpen()) useBelt(kind);
      focusMap();
    },
  });
  titleArt = new TitleArt($('title-art'));
  ui.prefs = store.loadPrefs();
  if (['fit', 'follow'].includes(ui.prefs.zoom)) renderer.zoom = ui.prefs.zoom;

  const motion = () => {
    renderer.reduced = reducedMotion.matches;
    titleArt.reduced = reducedMotion.matches;
    renderer.dirty = true;
  };
  motion();
  reducedMotion.addEventListener('change', motion);

  buildActions();
  bindPointer();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  new ResizeObserver(resizeStage).observe($('stage'));
  $('seed-form').addEventListener('submit', (e) => {
    e.preventDefault();
    askNewGame($('seed').value);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
  window.addEventListener('pagehide', saveNow);

  // Os caracteres do mapa dependem da fonte: redesenha quando ela chegar.
  if (document.fonts) {
    document.fonts.load('700 20px "Courier Prime"').catch(() => {});
    document.fonts.ready.then(() => {
      renderer.layout();
      titleArt.resize();
    });
  }

  // Uma versão nova da página recarrega tudo: a descida em curso volta de onde estava.
  let resumed = false;
  if (hot && hot.save) {
    try {
      startGame(Game.load(hot.save));
      resumed = true;
    } catch {
      resumed = false;
    }
  }
  if (!resumed) show('title');
  requestAnimationFrame(frame);
}

window.claude?.hot?.snapshot?.(() => ({
  save: ui.game && !ui.game.over && ui.screen === 'game' ? ui.game.serialize() : null,
}));

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
