// O painel: quem desce, a que profundidade, com que vida, chama e chumbo.
import { ITEMS, BELT } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { DEPTHS, MAX_DEPTH, OIL_MAX } from '../data/biomes.js';
import { xpToNext } from '../data/perks.js';
import { h, $, cap } from './dom.js';

const LOG_LINES = 5;
const SEEN_LIMIT = 7;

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
      fathoms: $('hud-fathoms'),
      sound: $('hud-sound'),
      hp: $('stat-hp'),
      foco: $('stat-foco'),
      gun: $('stat-gun'),
      lamp: $('stat-lamp'),
      sal: $('stat-sal'),
      badges: $('hud-badges'),
      belt: $('hud-belt'),
      seen: $('hud-seen').querySelector('ul'),
      look: $('look'),
      log: $('log-lines'),
    };
    this.lastMessage = null;

    for (let d = 1; d <= MAX_DEPTH; d++) this.el.sound.append(h('li', { text: String(DEPTHS[d].fathoms) }));

    this.beltButtons = BELT.map((kind, k) => {
      const def = ITEMS[kind];
      const button = h(
        'button',
        { type: 'button', title: `${cap(def.name)}. ${def.desc}`, onclick: () => onBelt(kind) },
        h('kbd', { text: String(k + 1) }),
        h('span', { class: 'glyph', style: `color:${def.color}`, text: def.glyph }),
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
    setText(el.level, `nível ${p.level}`);
    const need = xpToNext(p.level);
    el.xp.firstElementChild.style.width = `${Math.min(100, (p.xp / need) * 100)}%`;
    el.xp.setAttribute('aria-label', `Experiência: ${p.xp} de ${need} para o nível ${p.level + 1}`);
    el.xp.title = `Experiência: ${p.xp} de ${need}`;
    setText(el.place, game.biome.name);
    setText(el.fathoms, `${game.fathoms} braças`);

    [...el.sound.children].forEach((li, k) => {
      li.classList.toggle('past', k + 1 < game.depth);
      li.classList.toggle('here', k + 1 === game.depth);
    });
    el.sound.setAttribute('aria-label', `Sonda: descida ${game.depth} de ${MAX_DEPTH}, ${game.fathoms} braças`);

    // Vida
    el.hp.querySelector('.bar i').style.width = `${Math.max(0, (p.hp / p.hpMax) * 100)}%`;
    setText(el.hp.querySelector('.num'), `${p.hp}/${p.hpMax}`);
    el.hp.classList.toggle('low', p.hp <= p.hpMax * 0.35);

    // Foco
    pips(el.foco.querySelector('.pips'), p.focoMax, p.foco);
    el.foco.setAttribute('aria-label', `Foco: ${p.foco} de ${p.focoMax}`);

    // O que está em punho
    const gunPips = el.gun.querySelector('.pips');
    if (p.hand >= 0) {
      const gun = p.guns[p.hand];
      const cap_ = game.gunCap(gun.kind);
      setText(el.gun.querySelector('.label'), ITEMS[gun.kind].short);
      pips(gunPips, cap_, gun.loaded);
      setText(el.gun.querySelector('.num'), `+${p.chumbo}`);
      el.gun.setAttribute('aria-label', `${ITEMS[gun.kind].short}: ${gun.loaded} de ${cap_} balas, mais ${p.chumbo} de chumbo`);
    } else {
      const blade = ITEMS[p.melee];
      setText(el.gun.querySelector('.label'), blade.short);
      pips(gunPips, 0, 0);
      setText(el.gun.querySelector('.num'), `${blade.dmg[0] + game.meleeBonus()}–${blade.dmg[1] + game.meleeBonus()}`);
      el.gun.setAttribute('aria-label', `${blade.short} em punho`);
    }

    // Lampião
    const lit = game.lampLit();
    let lamp = 'aceso';
    if (!lit) {
      if (p.oil <= 0) lamp = 'seco';
      else if (p.lamp === 'off') lamp = 'abafado';
      else if (p.doused > 0) lamp = 'apagado';
      else lamp = 'poupando';
    }
    el.lamp.querySelector('.bar i').style.width = `${Math.min(100, (p.oil / OIL_MAX) * 100)}%`;
    setText(el.lamp.querySelector('.num'), lamp);
    el.lamp.classList.toggle('out', !lit);

    setText(el.sal.querySelector('.num'), String(p.sal));
    setText(el.sal.querySelector('.lvl'), `nível ${p.level}`);

    // Estados passageiros e o que mais está à mão
    const badges = [];
    if (p.aim) badges.push(['mira pronta']);
    if (p.paralyzed > 0) badges.push(['paralisado', 'bad']);
    if (p.rooted > 0) badges.push(['preso', 'bad']);
    if (p.doused > 0) badges.push([`chama apagada (${p.doused})`, 'bad']);
    if (p.drunk > 0) badges.push([`bêbado (${p.drunk})`]);
    if (p.flare > 0) badges.push([`sinalizador (${p.flare})`]);
    if (game.map.ward[p.y * game.map.w + p.x] > 0) badges.push(['sobre o sal']);
    const others = [];
    p.guns.forEach((gun, slot) => {
      if (gun && slot !== p.hand) others.push(`${ITEMS[gun.kind].short.toLowerCase()} ${gun.loaded}/${game.gunCap(gun.kind)}`);
    });
    if (others.length) badges.push([`também: ${others.join(', ')}`, 'dim']);
    const badgeKey = badges.map((b) => b.join('|')).join(';');
    if (el.badges.dataset.key !== badgeKey) {
      el.badges.dataset.key = badgeKey;
      el.badges.replaceChildren(...badges.map(([text, cls]) => h('span', { class: cls || null, text })));
    }

    // Cinto
    this.beltButtons.forEach((button, k) => {
      const kind = BELT[k];
      const n = p.belt[kind];
      setText(button.querySelector('.count'), String(n));
      button.classList.toggle('empty', n === 0);
      button.setAttribute('aria-label', `${cap(ITEMS[kind].name)}: ${n}. Tecla ${k + 1}.`);
    });

    this.updateSeen(game);
    this.updateLog(game);
  }

  updateSeen(game) {
    // Criaturas iguais no mesmo estado viram uma linha só, com a contagem.
    const groups = new Map();
    for (const m of game.visibleHostiles()) {
      const def = MONSTERS[m.kind];
      let note = '';
      if (m.state === 'sleep') note = 'dorme';
      else if (m.state === 'windup' || m.state === 'fuse') note = 'vai atacar!';
      else if (m.hp * 2 <= def.hp) note = 'muito ferido';
      else if (m.hp < def.hp) note = 'ferido';
      const key = `${m.kind}|${note}`;
      const group = groups.get(key);
      if (group) group.n++;
      else groups.set(key, { def, note, n: 1 });
    }
    const all = [...groups.values()];
    const rows = all.slice(0, SEEN_LIMIT).map(({ def, note, n }) =>
      h(
        'li',
        { class: note === 'vai atacar!' ? 'alarm' : null },
        h('b', { style: `color:${def.color}`, text: def.glyph }),
        h('span', { text: n > 1 ? `${def.name} × ${n}` : def.name }),
        note ? h('small', { text: note }) : null,
      ),
    );
    if (all.length > SEEN_LIMIT) rows.push(h('li', { class: 'none', text: `e mais ${all.length - SEEN_LIMIT}` }));
    if (!rows.length) rows.push(h('li', { class: 'none', text: 'nada por perto' }));
    this.el.seen.replaceChildren(...rows);
  }

  updateLog(game) {
    const { messages } = game;
    const box = this.el.log;
    let from = this.lastMessage ? messages.lastIndexOf(this.lastMessage) + 1 : -1;
    if (from <= 0 && this.lastMessage !== messages[messages.length - 1]) {
      // Diário novo (outra descida, jogo carregado): recomeça do fim.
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

  /** A linha de "olhar": descreve a casa apontada. */
  setLook(text) {
    setText(this.el.look, text || '');
  }
}
