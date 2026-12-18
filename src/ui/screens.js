// The game's windows: pages of the keeper's log that open over the map.
import { ITEMS, BELT } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { PERKS, RELICS, xpToNext } from '../data/perks.js';
import { INTRO, CALLS, ENDINGS, HELP } from '../data/lore.js';
import { LAST_STRETCH, milesText } from '../data/biomes.js';
import { KEEPER, SNUFFER, CREATURES, ITEMS_ART, JUNK_ART, TERRAIN_ART, UNKNOWN } from './art.js';
import { sceneEl } from './scenes.js';
import { h, $, cap, spriteEl } from './dom.js';

const stack = [];
let serial = 0;

export function modalOpen() {
  return stack.length > 0;
}

function focusables(sheet) {
  return [...sheet.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled);
}

/**
 * Opens a window.
 * @param {object} opts
 * @param {string} opts.title
 * @param {(Node|string)[]} [opts.body]
 * @param {{label:string, note?:string, key?:string, aside?:string, primary?:boolean, danger?:boolean,
 *          disabled?:boolean, keep?:boolean, pin?:boolean, run?:() => void}[]} [opts.actions]
 *        `keep` leaves the window open after `run`; `pin` holds the button at the foot of the window.
 * @param {boolean} [opts.dismissible] Esc and a click outside close it (default: yes)
 * @param {() => void} [opts.onClose] called when the window closes without an action
 */
export function openModal({ title, body = [], actions = [], dismissible = true, onClose, wide = false, row = false, className = '' }) {
  const id = `window-${++serial}`;
  const sheet = h('section', {
    class: `sheet ${wide ? 'sheet--wide' : ''} ${className}`.trim(),
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': id,
    tabindex: '-1',
  });
  const veil = h('div', { class: 'veil' }, sheet);
  const modal = {
    veil,
    sheet,
    dismissible,
    keys: new Map(),
    restore: document.activeElement,
    closed: false,
    /** Closes the window. `silent` does not tell whoever opened it. */
    close(silent = false) {
      if (modal.closed) return;
      modal.closed = true;
      const k = stack.indexOf(modal);
      if (k >= 0) stack.splice(k, 1);
      veil.remove();
      if (modal.restore && document.contains(modal.restore)) modal.restore.focus({ preventScroll: true });
      if (!silent && onClose) onClose();
    },
    /** Swaps the contents without closing (the Peddler does this after every sale). */
    render(next) {
      modal.keys.clear();
      const scroll = h('div', { class: 'sheet-scroll' });
      for (const node of next.body ?? body) scroll.append(typeof node === 'string' ? h('p', { text: node }) : node);
      const list = next.actions ?? actions;
      const inRow = next.row ?? row;
      // A few plain buttons (or the ones marked `pin`) stay at the bottom;
      // lists of choices scroll with the text.
      const allPinned = inRow || (list.length <= 2 && list.every((a) => !a.note));
      const foot = h('div', { class: `sheet-actions ${inRow ? 'sheet-actions--row' : ''}`.trim() });
      const inside = h('div', { class: 'sheet-actions' });
      for (const a of list) (allPinned || a.pin ? foot : inside).append(actionButton(modal, a));
      if (inside.childElementCount) scroll.append(inside);
      const top = modal.scroll ? modal.scroll.scrollTop : 0;
      sheet.replaceChildren(h('h2', { id, text: next.title ?? title }), scroll);
      if (foot.childElementCount) sheet.append(foot);
      modal.scroll = scroll;
      scroll.scrollTop = top;
    },
  };

  veil.addEventListener('pointerdown', (e) => {
    if (e.target === veil && dismissible) modal.close();
  });
  modal.render({});
  $('modals').append(veil);
  stack.push(modal);
  const first = sheet.querySelector('.btn--primary') || focusables(sheet)[0] || sheet;
  first.focus({ preventScroll: true });
  return modal;
}

function actionButton(modal, a) {
  const button = h(
    'button',
    {
      type: 'button',
      class: `btn ${a.primary ? 'btn--primary' : ''} ${a.danger ? 'btn--danger' : ''}`.trim(),
      'aria-disabled': a.disabled ? 'true' : null,
    },
    a.key ? h('kbd', { text: a.keyLabel || a.key }) : null,
    a.art || null,
    h('span', { class: 'btn-text' }, a.note ? [h('span', { class: 'btn-title', text: a.label }), h('span', { class: 'btn-note', text: a.note })] : a.label),
    a.aside ? h('span', { class: 'btn-aside', text: a.aside }) : null,
  );
  const run = () => {
    if (!a.keep) modal.close(true);
    if (a.run) a.run();
  };
  button.addEventListener('click', run);
  if (a.key) modal.keys.set(a.key.toLowerCase(), run);
  return button;
}

/** A key pressed while a window is open. Returns true if the key was used. */
export function handleKey(e) {
  const modal = stack[stack.length - 1];
  if (!modal) return false;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (modal.dismissible) modal.close();
    return true;
  }
  if (e.key === 'Tab') {
    // Focus does not leave the window.
    const items = focusables(modal.sheet);
    if (!items.length) {
      e.preventDefault();
      return true;
    }
    const k = items.indexOf(document.activeElement);
    const next = e.shiftKey ? (k <= 0 ? items.length - 1 : k - 1) : k === items.length - 1 ? 0 : k + 1;
    e.preventDefault();
    items[next].focus();
    return true;
  }
  if (e.target instanceof HTMLInputElement) return true;
  const paging = { PageDown: 0.85, PageUp: -0.85, End: 1e6, Home: -1e6 }[e.key];
  if (paging && !document.activeElement?.classList.contains('diary')) {
    e.preventDefault();
    modal.scroll.scrollBy({ top: paging * modal.scroll.clientHeight });
    return true;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // Inside a text that scrolls by itself, the arrows scroll that text.
    if (document.activeElement && document.activeElement.classList.contains('diary')) return true;
    const down = e.key === 'ArrowDown';
    const items = focusables(modal.sheet).filter((el) => el instanceof HTMLButtonElement);
    e.preventDefault();
    if (items.length >= 2) {
      // The arrows go from button to button.
      const k = items.indexOf(document.activeElement);
      const next = down ? (k + 1) % items.length : k <= 0 ? items.length - 1 : k - 1;
      items[next].focus();
    } else {
      // A single button (close): the arrows scroll the page.
      modal.scroll.scrollBy({ top: down ? 64 : -64 });
    }
    return true;
  }
  const run = modal.keys.get(e.key.toLowerCase());
  if (run && !e.repeat) {
    // Enter and space on a focused button already press that button.
    const onButton = document.activeElement instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ');
    if (!onButton) {
      e.preventDefault();
      run();
    }
  }
  return true;
}

export function closeAll() {
  while (stack.length) stack[stack.length - 1].close(true);
}

// ---------------------------------------------------------------------------
// The game's windows

export function showIntro(name, onDone) {
  return openModal({
    title: 'The High Light',
    body: [
      sceneEl('intro'),
      h('div', { class: 'prose' }, INTRO.map((text) => h('p', { text }))),
      h('p', { class: 'signature', text: `From the log of ${name}` }),
    ],
    actions: [{ label: 'Set out', key: 'Enter', keyLabel: '↵', primary: true, run: onDone }],
    onClose: onDone,
  });
}

export function showLevelUp(game, choices, onPick) {
  return openModal({
    title: `Level ${game.player.level}`,
    body: [h('p', { class: 'lead-in', text: 'The dry sea teaches. Choose a skill.' })],
    actions: choices.map((id, k) => ({
      label: PERKS[id].name,
      note: PERKS[id].desc,
      key: String(k + 1),
      run: () => onPick(k),
    })),
    dismissible: false,
  });
}

export function showCall(n, onClose) {
  const call = CALLS[n];
  return openModal({
    title: call.title,
    body: [
      sceneEl('call'),
      h('p', { class: 'lead-in', text: 'A telephone, ringing where no line has run for a hundred years. You lift the receiver.' }),
      h('div', { class: 'prose' }, h('p', { text: call.text })),
      h('p', { class: 'signature', text: call.sign }),
    ],
    actions: [{ label: 'Hang up', key: 'Enter', keyLabel: '↵', primary: true, run: onClose }],
    onClose,
  });
}

export function showShop(game, { onBuy, onClose }) {
  let notice = '';
  const build = () => {
    const p = game.player;
    const offers = game.shop.stock.map((offer, k) => ({
      label: cap(game.offerLabel(offer)),
      note: game.offerDesc(offer),
      aside: `${offer.price} salt`,
      key: 'abcdefghijklmnop'[k],
      disabled: offer.price > p.salt,
      keep: true,
      run: () => {
        const before = game.messages.length;
        onBuy(k);
        const last = game.messages[game.messages.length - 1];
        notice = game.messages.length > before && last ? last.text : notice;
        modal.render(build());
        // Focus goes back to the same place in the list (or to the last offer left).
        const buttons = modal.sheet.querySelectorAll('.btn');
        buttons[Math.min(k, buttons.length - 1)]?.focus({ preventScroll: true });
      },
    }));
    return {
      body: [
        sceneEl('peddler'),
        h('p', { class: 'lead-in', text: '"Salt in the hand, friend. Credit is for the drowned."' }),
        h('p', { class: 'purse' }, h('span', { text: 'Your salt' }), h('b', { text: String(p.salt) })),
        h('p', { class: 'notice', role: 'status', text: notice }),
      ],
      actions: [...offers, { label: 'Move on', key: 'Escape', keyLabel: 'Esc', primary: !offers.length, pin: true, run: onClose }],
    };
  };
  const modal = openModal({ title: 'The Peddler', ...build(), onClose });
  return modal;
}

export function showEnding(onChoose) {
  return openModal({
    title: 'The Low Light',
    body: [h('div', { class: 'prose' }, h('p', { text: ENDINGS.prompt }))],
    actions: ENDINGS.options.map((o, k) => ({ label: o.label, note: o.hint, key: String(k + 1), run: () => onChoose(o.id) })),
    dismissible: false,
  });
}

export function showConfirm({ title, text, yes, no = 'Back', onYes }) {
  return openModal({
    title,
    body: [text],
    actions: [
      { label: yes, danger: true, run: onYes },
      { label: no, key: 'Escape', keyLabel: 'Esc', primary: true },
    ],
  });
}

function facts(pairs) {
  return h('dl', { class: 'facts' }, pairs.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: String(v) })]));
}

function listing(rows, empty) {
  if (!rows.length) return h('ul', { class: 'listing' }, h('li', { class: 'none', text: empty }));
  return h('ul', { class: 'listing' }, rows.map(([name, desc]) => h('li', {}, h('b', { text: name }), desc ? h('span', { text: desc }) : null)));
}

const where = (game) => (game.stretch >= LAST_STRETCH ? 'the end of the road' : milesText(game.miles));

/** Everything you carry and know how to do. */
export function showSheet(game) {
  const p = game.player;
  const weapons = [];
  p.guns.forEach((gun, slot) => {
    if (!gun) return;
    const def = ITEMS[gun.kind];
    weapons.push([
      `${cap(def.name)}${slot === p.hand ? ' (in hand)' : ''}`,
      `${gun.loaded}/${game.gunCap(gun.kind)} rounds, damage ${def.dmg[0]}–${def.dmg[1]}, range ${def.range}. ${def.desc}`,
    ]);
  });
  const blade = ITEMS[p.melee];
  const bonus = game.meleeBonus();
  weapons.push([`${cap(blade.name)}${p.hand < 0 ? ' (in hand)' : ''}`, `Damage ${blade.dmg[0] + bonus}–${blade.dmg[1] + bonus}. ${blade.desc}`]);
  if (p.armor) weapons.push([cap(ITEMS[p.armor].name), ITEMS[p.armor].desc]);

  return openModal({
    title: p.name,
    wide: true,
    body: [
      facts([
        ['Place', `${game.biome.name}, ${where(game)} (stretch ${game.stretch} of ${LAST_STRETCH})`],
        ['Level', `${p.level} (${p.xp}/${xpToNext(p.level)} experience)`],
        ['Health', `${p.hp}/${p.hpMax}`],
        ['Protection', `stops ${game.armorValue()} from every blow; ${game.dodge()}% dodge`],
        ['Lead', p.lead],
        ['Salt', p.salt],
      ]),
      h('h3', { text: 'Weapons and protection' }),
      listing(weapons),
      h('h3', { text: 'Belt' }),
      listing(BELT.map((kind, k) => [`${k + 1}. ${cap(ITEMS[kind].name)} × ${p.belt[kind]}`, ITEMS[kind].desc])),
      h('h3', { text: 'Relics' }),
      listing(p.relics.map((id) => [cap(RELICS[id].name), RELICS[id].desc]), 'None yet.'),
      h('h3', { text: 'Skills' }),
      listing(p.perks.map((id) => [PERKS[id].name, PERKS[id].desc]), 'None yet: they come with experience.'),
      h('h3', { text: 'This crossing' }),
      facts([
        ['Seed', game.seed],
        ['Turns', game.turn],
        ['Creatures killed', game.stats.kills],
        ['Calls answered', `${game.stats.calls.length} of ${CALLS.length}`],
        ['Lamp snuffed', times(game.stats.snuffed || 0)],
      ]),
    ],
    actions: [{ label: 'Close', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

const KEYS = [
  ['arrows, number pad', 'walk; walking into an enemy strikes with the blade'],
  ['w a s d + q e z c', 'walk, with diagonals (or h j k l + y u b n)'],
  ['Shift + direction', 'roll two squares (1 focus)'],
  ['f', 'aim; f or Enter again fires; Tab changes target'],
  ['r', 'reload'],
  ['x', 'swap weapon: firearms and the blade'],
  ['t', 'dead shot: the next shot cannot miss (1 focus)'],
  ['v', 'fan: empty the revolver (2 focus)'],
  ['p', 'pour a circle of salt'],
  ['1 to 5', 'use the belt: poultice, rum, dynamite, flare, oil'],
  ['g or ,', 'pick up the gear at your feet'],
  ['Enter or >', 'press on (at the way on), or pick up'],
  ['. or space', 'wait a turn'],
  ['Tab', 'explore by yourself; when done, walk to the way on'],
  ['o', 'hood or unhood the lamp'],
  [';', 'look: says what is on the square pointed at'],
  ['i  m  ?', 'gear, journal, this help'],
  ['+ and -', 'the close view, or the pocket map of the whole stretch'],
  ['Esc', 'cancel; menu'],
];

const VIOLET = '#9a8fd0';

/** The pictures worth knowing before you meet them. Creatures introduce themselves in "In sight". */
const GUIDE = [
  [KEEPER.gun, '#e6f0ee', 'you'],
  [SNUFFER, VIOLET, 'the man in the black slicker'],
  [TERRAIN_ART.track, VIOLET, 'his tracks'],
  [TERRAIN_ART.exit, '#f2a93b', 'the way on'],
  [CREATURES.peddler, MONSTERS.peddler.color, 'the Peddler'],
  [TERRAIN_ART.door, '#b98d5a', 'door'],
  [JUNK_ART.car, '#b98a68', 'wreckage (walk around it)'],
  [TERRAIN_ART.barrel, '#d0603f', 'fuel drum (blows up)'],
  [TERRAIN_ART.kelp, '#7fa66a', 'tall kelp (hides you)'],
  [TERRAIN_ART.anemone, '#e07aa5', 'nettle anemone (burns)'],
  [TERRAIN_ART.crust, '#d6e2e2', 'thin crust (gives way)'],
  [TERRAIN_ART.water, '#5fa8c4', 'brine; the tide'],
  [TERRAIN_ART.ward, '#e6f0ee', 'a circle of salt'],
  ...['lead', 'salt', 'poultice', 'oil', 'rum', 'dynamite', 'flare', 'phone', 'pearl'].map((kind) => [ITEMS_ART[kind], ITEMS[kind].color, ITEMS[kind].name]),
  [ITEMS_ART.relic, '#f0cf6a', 'a relic'],
];

export function showHelp() {
  return openModal({
    title: 'How to play',
    wide: true,
    body: [
      ...HELP.flatMap((section) => [h('h3', { text: section.title }), ...section.lines.map((text) => h('p', { text }))]),
      h('h3', { text: 'Mouse and touch' }),
      h('p', { text: 'Tap a square to walk there; an enemy, to shoot it (or strike it, with the blade in hand and the enemy next to you); yourself, to wait, pick up or press on. Hold a finger down, or hover the mouse, to look. Squares in red show where an announced blow will land: get off them.' }),
      h('h3', { text: 'Keys' }),
      h('dl', { class: 'keys' }, KEYS.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })])),
      h('h3', { text: 'Field guide' }),
      h('ul', { class: 'guide' }, GUIDE.map(([sprite, color, text]) => h('li', {}, spriteEl(sprite, color), h('span', { text })))),
    ],
    actions: [{ label: 'Close', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

export function showJournal(game) {
  const lines = h('div', { class: 'diary', tabindex: '0' }, game.messages.map((m) => h('p', { class: `msg msg--${m.cls}` }, h('span', { class: 'turn', text: String(m.turn) }), m.text)));
  const calls = [...game.stats.calls].sort((a, b) => a - b).filter((n) => CALLS[n]);
  const modal = openModal({
    title: 'Journal',
    wide: true,
    body: [
      lines,
      h('h3', { text: 'Calls answered' }),
      calls.length
        ? h('div', { class: 'chips' }, calls.map((n) => h('button', { type: 'button', class: 'btn', onclick: () => showCall(n, () => {}) }, h('span', { class: 'btn-text', text: CALLS[n].title }))))
        : h('p', { class: 'lead-in', text: 'None yet. A telephone rings somewhere on every stretch.' }),
    ],
    actions: [{ label: 'Close', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
  lines.scrollTop = lines.scrollHeight;
  return modal;
}

export function showBelt(game, onUse) {
  const p = game.player;
  return openModal({
    title: 'Belt',
    actions: [
      ...BELT.map((kind, k) => ({
        label: `${cap(ITEMS[kind].name)} × ${p.belt[kind]}`,
        note: ITEMS[kind].desc,
        art: spriteEl(ITEMS_ART[kind] || UNKNOWN, ITEMS[kind].color),
        key: String(k + 1),
        disabled: p.belt[kind] === 0,
        run: () => onUse(kind),
      })),
      { label: 'Close', key: 'Escape', keyLabel: 'Esc', pin: true },
    ],
  });
}

/** A list of commands (the "More" button on touch screens, and the Esc menu). */
export function showCommands(title, commands) {
  return openModal({
    title,
    actions: commands.map((c) => ({ label: c.label, note: c.note, key: c.key, keyLabel: c.keyLabel, danger: c.danger, primary: c.primary, run: c.run })),
  });
}

/** How a finished crossing ended, in a few words. Entries kept by the game's first version read as they were written. */
function recordEnd(r) {
  if (r.result === 'won') {
    const ending = ENDINGS[r.ending];
    return ending && ending.title ? `reached the Low Light: ${ending.title.toLowerCase()}` : 'reached the end';
  }
  return [r.place, r.cause].filter(Boolean).join(', ') || 'lost';
}

export function showRecords(records) {
  const rows = records.map((r, k) =>
    h(
      'tr',
      { class: r.result === 'won' ? 'won' : null },
      h('td', { class: 'num', text: String(k + 1) }),
      h('td', { text: r.name || '?' }),
      h('td', { text: recordEnd(r) }),
      h('td', { class: 'num', text: String(r.stretch ?? r.depth ?? '') }),
      h('td', { class: 'num', text: String(r.score ?? 0) }),
    ),
  );
  return openModal({
    title: 'Records',
    wide: true,
    body: [
      records.length
        ? h('table', { class: 'records' }, h('thead', {}, h('tr', {}, h('th', { class: 'num', text: '#' }), h('th', { text: 'Who' }), h('th', { text: 'How it ended' }), h('th', { class: 'num', text: 'Stretch' }), h('th', { class: 'num', text: 'Score' }))), h('tbody', {}, rows))
        : h('p', { class: 'lead-in', text: 'Nobody has made the crossing in this browser yet. Finished crossings are written down here.' }),
    ],
    actions: [{ label: 'Close', key: 'Escape', keyLabel: 'Esc', primary: true }],
  });
}

const times = (n) => (n === 0 ? 'never' : n === 1 ? 'once' : `${n} times`);

export function showGameOver(game, { onNew, onSame, onTitle }) {
  const s = game.summary();
  const won = s.result === 'won';
  const ending = won ? ENDINGS[s.ending] : null;
  const accuracy = s.shots ? `${s.hits} of ${s.shots} (${Math.round((s.hits / s.shots) * 100)}%)` : 'none fired';
  const reached = s.stretch >= LAST_STRETCH
    ? 'the foot of the Low Light'
    : `${s.place.replace(/^The /, 'the ')}, ${s.miles} ${s.miles === 1 ? 'mile' : 'miles'} short of the Low Light`;
  const head = won
    ? h('div', { class: 'epitaph' }, sceneEl(s.ending === 'dark' ? 'dark' : 'light'), h('div', { class: 'prose' }, ending.text.map((text) => h('p', { text }))))
    : h(
        'div',
        { class: 'epitaph dead' },
        sceneEl('dead', { stretch: s.stretch }),
        h('p', { text: `${s.name} got as far as ${reached}. Cause: ${s.cause}.` }),
      );
  return openModal({
    title: won ? ending.title : 'The flame went out',
    body: [
      head,
      facts([
        ['Score', s.score],
        ['Stretch', `${s.stretch} of ${LAST_STRETCH}`],
        ['Level', s.level],
        ['Turns', s.turns],
        ['Creatures killed', s.kills],
        ['Shots on target', accuracy],
        ['Calls answered', `${s.calls} of ${CALLS.length}`],
        ['Lamp snuffed', times(s.snuffed)],
        ['Seed', s.seed],
      ]),
    ],
    actions: [
      { label: 'New crossing', key: 'Enter', keyLabel: '↵', primary: true, run: onNew },
      { label: 'Same seed', run: onSame },
      { label: 'Title screen', run: onTitle },
    ],
    row: true,
    dismissible: false,
  });
}
