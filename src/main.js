// Ties everything together: screens, keyboard, mouse, touch, the autopilot and saving.
import { Game, SAVE_VERSION } from './game/game.js';
import { randomSeed } from './core/rng.js';
import { hasLos } from './core/fov.js';
import { cheb, clamp, euclid, sign } from './core/grid.js';
import { T, TILES } from './data/tiles.js';
import { ITEMS, EQUIPMENT, BELT } from './data/items.js';
import { MONSTERS } from './data/monsters.js';
import { BIOMES, STRETCHES, LAST_STRETCH, milesText } from './data/biomes.js';
import { DYNAMITE, throwLanding, hitChance } from './game/combat.js';
import { travelStep, exploreStep, hazardInTheWay, markSeenHere } from './game/auto.js';
import { stalkerView } from './game/stalker.js';
import { Renderer } from './ui/renderer.js';
import { Horizon } from './ui/horizon.js';
import { Hud } from './ui/hud.js';
import { TitleArt } from './ui/title.js';
import * as screens from './ui/screens.js';
import * as store from './ui/storage.js';
import { h, $, cap } from './ui/dom.js';

/** Time between the autopilot's steps, in ms. */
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
/** The number keys use the belt, in the order the panel lists it. */
const BELT_KEYS = Object.fromEntries(BELT.map((kind, k) => [`Digit${k + 1}`, kind]));

/** The action buttons. `only` keeps one to a kind of screen ('desk' or 'touch'); `tip` is the hint on hover. */
const ACTIONS = [
  { cmd: 'fire', key: 'f', label: 'Fire', tip: 'Aims at the nearest creature; again, fires.' },
  { cmd: 'reload', key: 'r', label: 'Reload', tip: 'Loads the cylinder. Takes a turn or more.' },
  { cmd: 'swap', key: 'x', label: 'Swap weapon', short: 'Swap', tip: 'Switches between your firearms and the blade.' },
  { cmd: 'aim', key: 't', label: 'Dead shot', short: 'Dead shot', tip: 'Your next shot cannot miss and hurts more. Costs 1 focus.' },
  { cmd: 'fan', key: 'v', label: 'Fan', tip: 'Empties the revolver into whoever is in sight. Costs 2 focus.' },
  { cmd: 'salt', key: 'p', label: 'Pour salt', short: 'Salt', tip: 'Pours a circle of salt around you: the dead will not cross it. Neither will he.' },
  { cmd: 'explore', key: 'Tab', label: 'Explore', tip: 'Walks by itself over what is left to see; after that, to the way on.' },
  { cmd: 'wait', key: '.', label: 'Wait', tip: 'Lets a turn go by.' },
  { cmd: 'belt', label: 'Belt', only: 'touch' },
  { cmd: 'more', label: 'More', only: 'touch' },
  { cmd: 'context', key: '↵', label: 'Press on', only: 'desk', tip: 'At the way on, presses on. Over gear, picks it up. Otherwise, walks to the way on if you have seen it.' },
  { cmd: 'lamp', key: 'o', label: 'Lamp', only: 'desk', tip: 'Hoods or unhoods the flame. In the dark you are seen less, and see less.' },
  { cmd: 'look', key: ';', label: 'Look', only: 'desk', tip: 'Moves a cursor and says what is on each square.' },
  { cmd: 'roll', key: 'Shift', label: 'Roll', only: 'desk', tip: 'Shift + direction: two squares at once. Costs 1 focus.' },
  { cmd: 'sheet', key: 'i', label: 'Gear', only: 'desk', third: true },
  { cmd: 'journal', key: 'm', label: 'Journal', only: 'desk', third: true },
  { cmd: 'help', key: '?', label: 'Help', only: 'desk', third: true },
];

const ui = {
  screen: 'title',
  game: null,
  /** 'play' | 'target' (aiming a shot or a throw) | 'look' | 'roll' */
  mode: 'play',
  target: null,
  auto: null,
  autoTimer: 0,
  pendingModal: null,
  overShown: false,
  stretchShown: 0,
  seedHash: 0,
  holdRepeat: false,
  press: null,
  pressTimer: 0,
  saveTimer: 0,
  prefs: {},
};

let renderer;
let horizon;
let hud;
let titleArt;
const actionButtons = new Map();
const coarse = matchMedia('(pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ---------------------------------------------------------------------------
// Screens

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

/** The crossing kept in this browser, if this version of the game can carry it on. */
function savedCrossing() {
  const save = store.loadSave();
  const usable = !!save && save.v === SAVE_VERSION && !!STRETCHES[save.stretch] && !!save.player;
  return { save, usable };
}

function renderTitleMenu() {
  const { save, usable } = savedCrossing();
  const items = [];
  if (usable) {
    items.push(menuButton({
      label: 'Continue the crossing',
      note: `${save.player.name}: ${BIOMES[STRETCHES[save.stretch].biome].name}, stretch ${save.stretch} of ${LAST_STRETCH}`,
      primary: true,
      run: continueGame,
    }));
  }
  items.push(menuButton({ label: 'New crossing', primary: !usable, run: () => askNewGame($('seed').value) }));
  items.push(menuButton({ label: 'How to play', run: () => screens.showHelp() }));
  items.push(menuButton({ label: 'Records', run: () => screens.showRecords(store.loadRecords()) }));
  $('title-menu').replaceChildren(...items);

  const best = store.loadRecords()[0];
  let note = 'Keyboard, mouse or touch. The map changes with every crossing, and death is final.';
  if (save && !usable) note = 'A crossing saved by an earlier version of the game is still kept here, but this version cannot continue it. Starting a new crossing replaces it.';
  else if (best) note = `Best in this browser: ${best.score} points, by ${best.name}.`;
  $('title-last').textContent = note;
}

/** Starting again erases the crossing under way: ask first. */
function askNewGame(seedText) {
  if (!savedCrossing().usable) {
    newGame(seedText);
    return;
  }
  screens.showConfirm({
    title: 'Start another crossing?',
    text: 'There is a crossing under way. Starting another erases it.',
    yes: 'Start another',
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
    $('title-last').textContent = 'The saved crossing could not be read and has been set aside.';
  }
}

/** A number from the seed's text: it decides what lies along the horizon. */
function hashText(text) {
  let n = 2166136261;
  for (let k = 0; k < text.length; k++) n = Math.imul(n ^ text.charCodeAt(k), 16777619);
  return n >>> 0;
}

function startGame(game) {
  screens.closeAll();
  cancelAuto();
  ui.game = game;
  ui.mode = 'play';
  ui.target = null;
  ui.pendingModal = null;
  ui.overShown = false;
  ui.stretchShown = 0;
  ui.seedHash = hashText(String(game.seed)) % 100000;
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
// After every action

function pulse(cls, ms) {
  const stage = $('stage');
  stage.classList.remove(cls);
  void stage.offsetWidth; // restarts the animation
  stage.classList.add(cls);
  setTimeout(() => stage.classList.remove(cls), ms);
}

function showBanner(place, far) {
  const el = $('banner');
  el.replaceChildren(h('em', { text: place }), h('small', { text: far }));
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function hint(text) {
  const el = $('mode-hint');
  el.textContent = text;
  el.hidden = !text;
}

/** Writes a remark from the interface into the log (without repeating the last line). */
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
    if (events.some((e) => e.type === 'advance')) pulse('advance', 600);
    if (events.some((e) => e.type === 'snuff')) pulse('snuffed', 900);
  }
  if (game.stretch !== ui.stretchShown) {
    ui.stretchShown = game.stretch;
    showBanner(game.biome.name, game.stretch >= LAST_STRETCH ? 'the end of the road' : milesText(game.miles));
  }
  markSeenHere(game);
  if (ui.mode === 'target') refreshTarget();
  else if (ui.mode === 'look') refreshLook();
  hud.update(game);
  updateHorizon();
  updateActions();
  renderer.dirty = true;
  syncPending();
  checkOver();
  saveSoon();
}

/** The strip above the map: how far the Low Light is, and where he is. */
function updateHorizon() {
  const { game } = ui;
  horizon.set({
    biome: game.biomeId,
    stretch: game.stretch,
    miles: game.miles,
    seed: ui.seedHash,
    scroll: Math.round((game.stretch - 1 + game.progress) * 60),
    lamp: game.lampLit(),
    snuffer: stalkerView(game),
    colors: game.biome.colors,
  });
}

/** Carries out something the player did, and brings the screen up to date. */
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

/** Opens the window for whatever the game is waiting on: a skill, a call, the Peddler, the ending. */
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
  } else if (head.type === 'call') {
    ui.pendingModal = screens.showCall(head.n, () => {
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
// The autopilot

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
    // Back and forth between two squares: the autopilot gives up rather than walk in circles.
    const trail = auto.trail || (auto.trail = []);
    trail.push(p.y * game.map.w + p.x);
    if (trail.length > 5) trail.shift();
    if (trail.length === 5 && trail[0] === trail[2] && trail[2] === trail[4] && trail[1] === trail[3]) {
      say('The autopilot cannot choose between two paths. Walk this part by hand.', 'warn');
      return stop();
    }
  }
  ui.autoTimer = setTimeout(tickAuto, AUTO_DELAY);
  return undefined;
}

function exitKnown(game) {
  return game.exit && game.map.explored[game.exit[1] * game.map.w + game.exit[0]] === 1;
}

const WADE = 'The autopilot will not step there: cross it by hand.';

/** What the log says when the autopilot has nowhere left to explore. */
const EXPLORED = {
  here: ['All explored, and the way on is right here: Enter presses on.'],
  exit: ['All explored here. Explore again to walk to the way on.'],
  hazard: [`What is left to see lies beyond ground that hurts. ${WADE}`, 'warn'],
  nothing: ['Nothing more to explore here.'],
};

/** Nothing left to explore: the way on is here, there is a path to it, ground that hurts bars the way, or that is all. */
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
    say('Creatures in sight: no exploring on autopilot.', 'warn');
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
  say('Nothing more to explore: heading for the way on.');
  startAuto({ type: 'travel', x: game.exit[0], y: game.exit[1] });
}

function travelTo(x, y) {
  const { game } = ui;
  const dir = travelStep(game, x, y);
  if (!dir) {
    say(hazardInTheWay(game, x, y) ? `The way there crosses ground that hurts. ${WADE}` : 'No known way there.', 'warn');
    return;
  }
  // With an enemy awake and in sight, one step at a time.
  if (awake(game).length) act(() => game.move(dir[0], dir[1]));
  else startAuto({ type: 'travel', x, y });
}

// ---------------------------------------------------------------------------
// Aiming, looking, rolling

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
    hint(coarse.matches ? 'Roll: tap which way.' : 'Roll: choose a direction. Esc cancels.');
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
      // Let the game say the "click" of an empty gun.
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

/** The squares the dynamite reaches when it lands on (x, y). */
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
    if (target.x === p.x && target.y === p.y) text = 'Choose a target';
    else if (!lof.clear) text = { range: 'Out of range', wall: 'No line of fire', monster: 'Another creature is in the way', barrel: 'A fuel drum is in the way' }[lof.reason];
    else if (seen) text = `${cap(MONSTERS[m.kind].name)}: ${p.aim && p.focus >= 1 ? 'dead shot, cannot miss' : `${hitChance(game, m, def)}% to hit`}`;
    else if (game.tileAt(target.x, target.y) === T.BARREL) text = 'Fuel drum';
    else text = 'Nothing there';
    hud.setLook(game.describe(target.x, target.y));
  } else {
    const [lx, ly] = throwLanding(game, target.x, target.y);
    overlay.cursor = [lx, ly];
    overlay.pathOk = !(lx === p.x && ly === p.y);
    overlay.area = overlay.pathOk ? blastArea(game, lx, ly) : null;
    text = overlay.pathOk ? 'Dynamite: everything in orange goes up' : 'Choose where to throw';
  }
  renderer.overlay = overlay;
  hint(`${text}. ${coarse.matches ? 'Tap again to confirm.' : 'Enter confirms, Tab changes target, Esc cancels.'}`);
  renderer.dirty = true;
}

function refreshLook() {
  const { game, target } = ui;
  renderer.overlay = { cursor: [target.x, target.y] };
  hud.setLook(game.describe(target.x, target.y));
  hint(coarse.matches ? 'Look: tap a square.' : 'Look: move the cursor. Esc leaves.');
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
    act(() => game.useItem('dynamite', x, y));
  }
}

function shootAt(x, y) {
  const { game } = ui;
  const gun = game.activeGun();
  const def = ITEMS[gun.kind];
  if (gun.loaded > 0) {
    const lof = game.lineOfFire(x, y, def.range);
    if (!lof.clear && lof.reason === 'wall') return say('No line of fire.', 'warn');
    if (!lof.clear && lof.reason === 'range') return say(`Too far: the ${def.short.toLowerCase()} reaches ${def.range} squares.`, 'warn');
  }
  return act(() => game.fireAt(x, y));
}

// ---------------------------------------------------------------------------
// Commands

function useBelt(kind) {
  const { game } = ui;
  if (kind === 'dynamite' && game.player.belt.dynamite > 0) {
    enterTarget('throw');
    return;
  }
  act(() => game.useItem(kind) === true);
}

/** Enter, or a tap on yourself: press on, pick up, or walk to the way on if you know it. */
function contextAction({ travel = true } = {}) {
  const { game } = ui;
  const p = game.player;
  if (game.tileAt(p.x, p.y) === T.STAIRS) {
    cancelAuto();
    game.pressOn();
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
  else say('You have not found the way on yet. Tab explores.', 'warn');
}

function setZoom(zoom) {
  renderer.setZoom(zoom);
  ui.prefs.zoom = zoom;
  store.storePrefs(ui.prefs);
}

const zoomLabel = () => (renderer.mode === 'fit' ? 'Back to the close view' : 'Pocket map of the whole stretch');
const toggleZoom = () => setZoom(renderer.mode === 'fit' ? 'follow' : 'fit');

function confirmAbandon() {
  screens.showConfirm({
    title: 'Give up the crossing?',
    text: 'The flame goes out here and this crossing does not come back. It still goes into the records.',
    yes: 'Give up',
    onYes: () => {
      const { game } = ui;
      game.over = { type: 'dead', cause: 'giving up' };
      game.log('You pinch out the lamp and sit down to wait.', 'bad');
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
  journal: () => screens.showJournal(ui.game),
  help: () => screens.showHelp(),
  belt: () => screens.showBelt(ui.game, useBelt),
  more() {
    screens.showCommands('More', [
      { label: 'Press on or pick up', note: 'At the way on, presses on. Over gear, picks it up.', run: () => contextAction() },
      { label: 'Roll', note: 'Two squares at once, for 1 focus.', run: commands.roll },
      { label: 'Lamp', note: 'Hoods or unhoods the flame.', run: commands.lamp },
      { label: 'Look', note: 'Says what is on the square you tap.', run: commands.look },
      { label: zoomLabel(), run: toggleZoom },
      { label: 'Gear', run: commands.sheet },
      { label: 'Journal', run: commands.journal },
      { label: 'How to play', run: commands.help },
      { label: 'Menu', run: commands.menu },
    ]);
  },
  menu() {
    screens.showCommands('Menu', [
      { label: 'Back to the game', key: 'Escape', keyLabel: 'Esc', primary: true },
      { label: 'Gear', key: 'i', run: commands.sheet },
      { label: 'Journal', key: 'm', run: commands.journal },
      { label: 'How to play', key: '?', run: commands.help },
      { label: zoomLabel(), run: toggleZoom },
      { label: 'Save and go to the title', note: 'The crossing is kept in this browser.', run: toTitle },
      { label: 'Give up the crossing', danger: true, run: confirmAbandon },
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
  set('reload', { off: full || p.lead <= 0 });
  set('swap');
  set('aim', { off: !p.aim && p.focus < 1, armed: p.aim });
  set('fan', { off: p.focus < 2 || !ITEMS[gun.kind].fan || gun.loaded < 2 });
  set('salt', { off: p.salt < game.saltCost() });
  set('explore', { armed: !!ui.auto && ui.auto.type === 'explore' });
  set('look', { armed: ui.mode === 'look' });
  set('roll', { off: p.focus < 1, armed: ui.mode === 'roll' });
  const relabel = (cmd, label) => {
    const span = actionButtons.get(cmd).querySelector('span');
    if (span.textContent !== label) span.textContent = label;
  };
  relabel('fire', firing ? 'Confirm' : 'Fire');

  // The context button says what Enter will do right now.
  let context = 'Press on';
  let reach = true;
  if (game.tileAt(p.x, p.y) === T.STAIRS) context = 'Press on';
  else if (game.itemsAt(p.x, p.y).some((it) => EQUIPMENT.includes(it.kind))) context = 'Pick up';
  else if (exitKnown(game)) context = 'To the way on';
  else reach = false;
  relabel('context', context);
  set('context', { off: !reach });
}

// ---------------------------------------------------------------------------
// Keyboard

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
    else if (key === 'Enter' || key === ' ' || key === 'f' || BELT_KEYS[e.code] === 'dynamite') {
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
    // Holding a key walks fast, but stops as soon as something happens.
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
    i: 'sheet', m: 'journal', '?': 'help', F1: 'help', ';': 'look',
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
    // Shift+Tab is left to the browser: it is the way out of the map for keyboard users.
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
// Mouse and touch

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
    // A shot: tapping an enemy fires at once. Everything else (and dynamite) asks for a second tap.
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
      // The Peddler, or the blade in hand: walk up and bump.
      if (d <= 1) act(() => game.move(x - p.x, y - p.y));
      else travelTo(x, y);
    } else {
      shootAt(x, y);
    }
    return;
  }
  if (!game.map.explored[y * game.map.w + x]) {
    hud.setLook('You have not seen this place yet.');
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
  // The mouse wheel switches between the close view and the pocket map.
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
// Frame by frame

function resizeStage() {
  const stage = $('stage');
  if (stage.clientWidth <= 0 || stage.clientHeight <= 0) return;
  // On narrow screens the log lies over the foot of the map: the camera leaves that strip out.
  const area = stage.getBoundingClientRect();
  const lines = $('log-lines').getBoundingClientRect();
  const covered = lines.top < area.bottom && lines.bottom > area.top ? area.bottom - lines.top : 0;
  renderer.resize(stage.clientWidth, stage.clientHeight, covered);
  const sky = $('skyline');
  if (sky.clientWidth > 0 && sky.clientHeight > 0) horizon.resize(sky.clientWidth, sky.clientHeight);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (ui.screen !== 'game' || document.hidden) return;
  // Standing still, the map still breathes: the flame wavers, the tide rises, danger blinks.
  const idle = !renderer.reduced && now - renderer.lastDraw > IDLE_FRAME;
  if (renderer.dirty || renderer.busy(now) || idle) {
    renderer.draw(now);
    if (horizon.dirty || idle) horizon.draw(now);
  } else if (horizon.dirty) {
    horizon.draw(now);
  }
}

// ---------------------------------------------------------------------------
// Starting up

function start(hot = {}) {
  $('boot-note').remove();
  renderer = new Renderer($('map'));
  horizon = new Horizon($('horizon'));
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
    horizon.reduced = reducedMotion.matches;
    titleArt.reduced = reducedMotion.matches;
    renderer.dirty = true;
    horizon.dirty = true;
  };
  motion();
  reducedMotion.addEventListener('change', motion);

  buildActions();
  bindPointer();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  new ResizeObserver(resizeStage).observe($('stage'));
  new ResizeObserver(resizeStage).observe($('skyline'));
  $('seed-form').addEventListener('submit', (e) => {
    e.preventDefault();
    askNewGame($('seed').value);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
  window.addEventListener('pagehide', saveNow);

  // The pictures are made of type: lay everything out again once the font arrives.
  if (document.fonts) {
    document.fonts.load('700 20px "Courier Prime"').catch(() => {});
    document.fonts.ready.then(() => {
      renderer.layout();
      resizeStage();
      titleArt.resize();
    });
  }

  // A new version of the page reloads everything: the crossing under way picks up where it was.
  let resumed = false;
  if (hot && hot.save) {
    try {
      startGame(Game.load(hot.save));
      resumed = true;
    } catch {
      resumed = false;
    }
  }
  if (!resumed) {
    show('title');
    // A seed typed on the title and not yet used comes back too.
    if (hot && typeof hot.seed === 'string') $('seed').value = hot.seed.slice(0, 40);
  }
  requestAnimationFrame(frame);
}

window.claude?.hot?.snapshot?.(() => ({
  save: ui.game && !ui.game.over && ui.screen === 'game' ? ui.game.serialize() : null,
  seed: $('seed') ? $('seed').value : '',
}));

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
