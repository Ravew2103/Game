// The panel: who is crossing, how far there is to go, and with what health, flame and lead.
import { ITEMS, BELT } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { STRETCHES, LAST_STRETCH, OIL_MAX, milesText } from '../data/biomes.js';
import { xpToNext } from '../data/perks.js';
import { CREATURES, ITEMS_ART, SNUFFER, UNKNOWN } from './art.js';
import { h, $, cap, spriteEl } from './dom.js';

const LOG_LINES = 5;
const SEEN_LIMIT = 6;
const VIOLET = '#9a8fd0';

function pips(el, total, on) {
  if (el.childElementCount !== total) {
    el.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
  }
  [...el.children].forEach((pip, k) => pip.classList.toggle('on', k < on));
}

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

export class Hud {
  /** @param {{onBelt: (kind: string) => void}} handlers */
  constructor({ onBelt }) {
    this.el = {
      name: $('hud-name'),
      level: $('hud-level'),
      xp: $('hud-xp'),
      place: $('hud-place'),
      miles: $('hud-miles'),
      road: $('hud-road'),
      hp: $('stat-hp'),
      focus: $('stat-focus'),
      gun: $('stat-gun'),
      lamp: $('stat-lamp'),
      salt: $('stat-salt'),
      badges: $('hud-badges'),
      belt: $('hud-belt'),
      seen: $('hud-seen').querySelector('ul'),
      look: $('look'),
      log: $('log-lines'),
    };
    this.lastMessage = null;
    this.seenKey = null;

    for (let s = 1; s <= LAST_STRETCH; s++) this.el.road.append(h('li', { text: String(STRETCHES[s].miles) }));

    this.beltButtons = BELT.map((kind, k) => {
      const def = ITEMS[kind];
      const button = h(
        'button',
        { type: 'button', title: `${cap(def.name)}. ${def.desc}`, onclick: () => onBelt(kind) },
        h('kbd', { text: String(k + 1) }),
        spriteEl(ITEMS_ART[kind] || UNKNOWN, def.color),
        h('span', { class: 'name', text: def.short }),
        h('span', { class: 'leader' }),
        h('span', { class: 'count' }),
      );
      this.el.belt.append(button);
      return button;
    });
  }

  update(game) {
    const p = game.player;
    const { el } = this;
    setText(el.name, p.name);
    setText(el.level, `level ${p.level}`);
    const need = xpToNext(p.level);
    el.xp.firstElementChild.style.width = `${Math.min(100, (p.xp / need) * 100)}%`;
    el.xp.setAttribute('aria-label', `Experience: ${p.xp} of ${need} to level ${p.level + 1}`);
    el.xp.title = `Experience: ${p.xp} of ${need}`;
    setText(el.place, game.biome.name);
    setText(el.miles, game.stretch >= LAST_STRETCH ? 'the end of the road' : milesText(game.miles));

    [...el.road.children].forEach((li, k) => {
      li.classList.toggle('past', k + 1 < game.stretch);
      li.classList.toggle('here', k + 1 === game.stretch);
    });
    el.road.setAttribute('aria-label', `The road: stretch ${game.stretch} of ${LAST_STRETCH}, ${milesText(game.miles)}`);

    // Health
    el.hp.querySelector('.bar i').style.width = `${Math.max(0, (p.hp / p.hpMax) * 100)}%`;
    setText(el.hp.querySelector('.num'), `${p.hp}/${p.hpMax}`);
    el.hp.classList.toggle('low', p.hp <= p.hpMax * 0.35);

    // Focus
    pips(el.focus.querySelector('.pips'), p.focusMax, p.focus);
    el.focus.setAttribute('aria-label', `Focus: ${p.focus} of ${p.focusMax}`);

    // What is in your hand
    const gunPips = el.gun.querySelector('.pips');
    if (p.hand >= 0) {
      const gun = p.guns[p.hand];
      const rounds = game.gunCap(gun.kind);
      setText(el.gun.querySelector('.label'), ITEMS[gun.kind].short);
      pips(gunPips, rounds, gun.loaded);
      setText(el.gun.querySelector('.num'), `+${p.lead}`);
      el.gun.setAttribute('aria-label', `${ITEMS[gun.kind].short}: ${gun.loaded} of ${rounds} rounds loaded, ${p.lead} more lead`);
    } else {
      const blade = ITEMS[p.melee];
      setText(el.gun.querySelector('.label'), blade.short);
      pips(gunPips, 0, 0);
      setText(el.gun.querySelector('.num'), `${blade.dmg[0] + game.meleeBonus()}–${blade.dmg[1] + game.meleeBonus()}`);
      el.gun.setAttribute('aria-label', `${blade.short} in hand`);
    }

    // The lamp
    const lit = game.lampLit();
    let lamp = 'lit';
    if (!lit) {
      if (p.oil <= 0) lamp = 'dry';
      else if (p.lamp === 'off') lamp = 'hooded';
      else if (p.doused > 0) lamp = 'snuffed';
      else lamp = 'resting';
    }
    el.lamp.querySelector('.bar i').style.width = `${Math.min(100, (p.oil / OIL_MAX) * 100)}%`;
    setText(el.lamp.querySelector('.num'), lamp);
    el.lamp.classList.toggle('out', !lit);
    el.lamp.setAttribute('aria-label', `Lamp ${lamp}: ${Math.round((p.oil / OIL_MAX) * 100)}% oil`);

    setText(el.salt.querySelector('.num'), String(p.salt));
    setText(el.salt.querySelector('.lvl'), `level ${p.level}`);

    // Passing states, and what else is to hand
    const badges = [];
    if (p.aim) badges.push(['dead shot ready']);
    if (p.paralyzed > 0) badges.push(['paralysed', 'bad']);
    if (p.rooted > 0) badges.push(['held fast', 'bad']);
    if (p.doused > 0) badges.push([`lamp snuffed (${p.doused})`, 'bad']);
    if (p.drunk > 0) badges.push([`drunk (${p.drunk})`]);
    if (p.flare > 0) badges.push([`flare (${p.flare})`]);
    if (game.map.ward[p.y * game.map.w + p.x] > 0) badges.push(['standing on salt']);
    const others = [];
    p.guns.forEach((gun, slot) => {
      if (gun && slot !== p.hand) others.push(`${ITEMS[gun.kind].short.toLowerCase()} ${gun.loaded}/${game.gunCap(gun.kind)}`);
    });
    if (others.length) badges.push([`also: ${others.join(', ')}`, 'dim']);
    const badgeKey = badges.map((b) => b.join('|')).join(';');
    if (el.badges.dataset.key !== badgeKey) {
      el.badges.dataset.key = badgeKey;
      el.badges.replaceChildren(...badges.map(([text, cls]) => h('span', { class: cls || null, text })));
    }

    // The belt
    this.beltButtons.forEach((button, k) => {
      const kind = BELT[k];
      const n = p.belt[kind];
      setText(button.querySelector('.count'), String(n));
      button.classList.toggle('empty', n === 0);
      button.setAttribute('aria-label', `${cap(ITEMS[kind].name)}: ${n}. Key ${k + 1}.`);
    });

    this.updateSeen(game);
    this.updateLog(game);
  }

  updateSeen(game) {
    // Creatures of a kind in the same state share a line, with a count.
    const groups = new Map();
    for (const m of game.visibleHostiles()) {
      const def = MONSTERS[m.kind];
      let note = '';
      if (m.state === 'sleep') note = 'asleep';
      else if (m.state === 'windup' || m.state === 'fuse') note = 'about to strike!';
      else if (m.hp * 2 <= def.hp) note = 'badly hurt';
      else if (m.hp < def.hp) note = 'hurt';
      const key = `${m.kind}|${note}`;
      const group = groups.get(key);
      if (group) group.n++;
      else groups.set(key, { kind: m.kind, def, note, n: 1 });
    }
    const all = [...groups.values()];
    const s = game.stalker;
    const him = s && s.here && game.isVisible(s.x, s.y) ? (s.mode === 'behind' ? 'behind you' : 'ahead') : '';

    // Building the little pictures is not free: only when what is in sight changes.
    const key = `${him};${all.map((g) => `${g.kind}|${g.note}|${g.n}`).join(';')}`;
    if (key === this.seenKey) return;
    this.seenKey = key;

    const rows = [];
    if (him) {
      rows.push(h('li', { class: 'him' }, spriteEl(SNUFFER, VIOLET), h('span', { text: 'the man in the black slicker' }), h('small', { text: him })));
    }
    for (const { kind, def, note, n } of all.slice(0, SEEN_LIMIT)) {
      rows.push(
        h(
          'li',
          { class: note === 'about to strike!' ? 'alarm' : null },
          spriteEl(CREATURES[kind] || UNKNOWN, def.color),
          h('span', { text: n > 1 ? `${def.name} × ${n}` : def.name }),
          note ? h('small', { text: note }) : null,
        ),
      );
    }
    if (all.length > SEEN_LIMIT) rows.push(h('li', { class: 'none', text: `and ${all.length - SEEN_LIMIT} more` }));
    if (!rows.length) rows.push(h('li', { class: 'none', text: 'nothing near' }));
    this.el.seen.replaceChildren(...rows);
  }

  updateLog(game) {
    const { messages } = game;
    const box = this.el.log;
    let from = this.lastMessage ? messages.lastIndexOf(this.lastMessage) + 1 : -1;
    if (from <= 0 && this.lastMessage !== messages[messages.length - 1]) {
      // A new log (another crossing, a loaded game): start again from the end.
      box.replaceChildren();
      from = Math.max(0, messages.length - LOG_LINES);
    }
    if (from < 0) from = messages.length;
    for (let k = from; k < messages.length; k++) {
      const m = messages[k];
      box.append(h('p', { class: `msg msg--${m.cls}`, text: m.text, 'data-turn': String(m.turn) }));
    }
    while (box.childElementCount > LOG_LINES + 1) box.firstElementChild.remove();
    this.lastMessage = messages[messages.length - 1] || null;
    for (const line of box.children) {
      line.classList.toggle('msg--old', Number(line.dataset.turn) < game.turn - 1);
    }
  }

  /** The "look" line: says what is on the square pointed at. */
  setLook(text) {
    setText(this.el.look, text || '');
  }
}
