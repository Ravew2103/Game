// Tiros, golpes, dano, explosões e barulho.
import { cheb, clamp, euclid, lineThrough, line, sign } from '../core/grid.js';
import { hasLos } from '../core/fov.js';
import { T, TILES } from '../data/tiles.js';
import { MONSTERS, the, The, a } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { RELICS } from '../data/perks.js';
import { BOSS_LINES } from '../data/lore.js';

const BARREL_BLAST = { radius: 1, dmg: [8, 12] };
export const DYNAMITE = { radius: 2, dmg: [10, 16], range: 6 };

// ---------------------------------------------------------------------------
// Barulho

/** Um estrondo em (x, y): quem dorme ou vaga dentro do raio vem conferir. */
export function makeNoise(game, x, y, radius) {
  if (radius <= 0) return;
  for (const m of game.monsters) {
    if (m.dead) continue;
    const def = MONSTERS[m.kind];
    if (def.neutral) continue;
    const reach = m.kind === 'coisa' ? radius * 1.6 : radius;
    if (euclid(m.x, m.y, x, y) > reach) continue;
    if (m.state === 'sleep' || m.state === 'wander') {
      m.state = 'hunt';
      m.tx = x;
      m.ty = y;
      m.lost = 0;
    } else if (m.state === 'hunt' && !m.sees) {
      m.tx = x;
      m.ty = y;
      m.lost = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Dano

/** Tira a criatura do torpor quando algo a atinge. */
function rouse(game, m) {
  if (['sleep', 'wander', 'wait', 'hidden', 'mimic'].includes(m.state)) {
    if (m.state === 'wait') bossIntro(game, m);
    m.state = 'hunt';
    m.seen = true;
  }
  m.tx = game.player.x;
  m.ty = game.player.y;
  m.lost = 0;
}

export function bossIntro(game, m) {
  if (m.kind === 'capitao') game.log(BOSS_LINES.capitaoSee, 'lore');
  if (m.kind === 'guarda') game.log(BOSS_LINES.guardaSee, 'lore');
  game.interrupt = true;
}

/**
 * @param {{by:'shot'|'melee'|'blast'|'self'|'env', foco?:boolean}} source
 */
export function damageMonster(game, m, dmg, source) {
  if (m.dead) return;
  m.hp -= dmg;
  game.fx.push({ type: 'hit', x: m.x, y: m.y });
  if (m.hp <= 0) {
    killMonster(game, m, source);
  } else {
    rouse(game, m);
  }
}

const DEATH_VERB = (def) => {
  if (def.ghost) return 'se desfaz em salmoura';
  if (def.flying) return 'despenca';
  if (def.animal) return 'morre';
  return 'cai';
};

export function killMonster(game, m, source) {
  if (m.dead) return;
  m.dead = true;
  const p = game.player;
  const def = MONSTERS[m.kind];
  const byPlayer = source.by !== 'self' && source.by !== 'env';

  if (m.kind === 'capitao') {
    game.log(BOSS_LINES.capitaoDeath, 'lore');
    game.flags.capitaoDead = true;
  } else if (m.kind === 'guarda') {
    game.log(BOSS_LINES.guardaDeath, 'lore');
    game.flags.guardaDead = true;
    game.endTide();
  } else if (source.by !== 'self') {
    game.log(`${The(m.kind)} ${DEATH_VERB(def)}.`, byPlayer ? 'good' : 'info');
  }

  if (byPlayer) {
    game.stats.kills++;
    game.gainXp(def.xp);
    const earnsFocus = source.foco !== false || (source.by === 'melee' && p.perks.includes('acougueiro'));
    if (earnsFocus && p.foco < p.focoMax) p.foco++;
  }

  // Espólio: cai onde a criatura estava, se houver chão.
  const tile = game.tileAt(m.x, m.y);
  const hasGround = TILES[tile].pass;
  if (def.drop && hasGround) {
    for (const [kind, [chance, min, max]] of Object.entries(def.drop)) {
      if (game.rng.chance(chance)) game.items.push({ kind, x: m.x, y: m.y, qty: game.rng.int(min, max) });
    }
  }
  if (m.kind === 'capitao' && hasGround) {
    game.items.push({ kind: 'sabre', x: m.x, y: m.y, qty: 1 });
    game.items.push({ kind: 'sal', x: m.x, y: m.y, qty: 30 });
    const pool = Object.keys(RELICS).filter((id) => !p.relics.includes(id));
    if (pool.length) game.items.push({ kind: 'relic', relic: game.rng.pick(pool), x: m.x, y: m.y, qty: 1 });
  }

  if (def.special === 'bomb') {
    game.log(`${The(m.kind)} estoura!`, 'warn');
    explode(game, m.x, m.y, 1, def.dmg, { byPlayer, cause: a(m.kind) });
  }
}

/**
 * Fere quem joga. `msg(dano)` monta a linha do diário já com o dano final.
 * @returns {number} dano aplicado
 */
export function damagePlayer(game, dmg, { cause, pierce = false, msg } = {}) {
  if (game.over) return 0;
  const p = game.player;
  const dealt = pierce ? dmg : Math.max(1, dmg - game.armorValue());
  p.hp -= dealt;
  game.stats.damageTaken += dealt;
  game.interrupt = true;
  game.fx.push({ type: 'hurt', x: p.x, y: p.y });
  if (msg) game.log(msg(dealt), 'bad');
  if (p.hp <= 0) {
    const coin = p.relics.indexOf('moeda');
    if (coin >= 0) {
      p.relics.splice(coin, 1);
      p.hp = Math.ceil(p.hpMax / 2);
      game.log('A moeda do barqueiro esquenta e some do seu bolso. Você levanta: a passagem de volta estava paga.', 'lore');
    } else {
      p.hp = 0;
      game.over = { type: 'dead', cause: cause || 'o mar seco' };
      game.log('Sua chama se apaga.', 'bad');
    }
  }
  return dealt;
}

// ---------------------------------------------------------------------------
// Explosões (com reação em cadeia entre barris)

export function explode(game, x, y, radius, dmg, opts = {}) {
  game.blasts.push({ x, y, radius, dmg, ...opts });
  if (game.blasting) return;
  game.blasting = true;
  while (game.blasts.length) blast(game, game.blasts.shift());
  game.blasting = false;
}

function blast(game, b) {
  const { map, player: p } = game;
  const solid = (x, y) => TILES[map.tiles[y * map.w + x]].solid;
  const cells = [];
  for (let y = b.y - b.radius; y <= b.y + b.radius; y++) {
    for (let x = b.x - b.radius; x <= b.x + b.radius; x++) {
      if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) continue;
      const d = euclid(x, y, b.x, b.y);
      if (d > b.radius + 0.5) continue;
      if (d > 0 && !hasLos(b.x, b.y, x, y, solid)) continue; // paredes protegem
      cells.push([x, y, d]);
    }
  }
  game.fx.push({ type: 'blast', cells: cells.map(([x, y]) => [x, y]) });
  makeNoise(game, b.x, b.y, 14);

  for (const [x, y, d] of cells) {
    const i = y * map.w + x;
    const tile = map.tiles[i];
    if (tile === T.BARREL) {
      map.tiles[i] = T.RUBBLE;
      game.terrainChanged();
      game.blasts.push({ ...BARREL_BLAST, x, y, byPlayer: b.byPlayer, cause: 'um barril de pólvora' });
    } else if ((tile === T.WALL && d <= 1.5) || tile === T.DOOR || tile === T.DOOR_OPEN) {
      map.tiles[i] = T.RUBBLE;
      game.terrainChanged();
    } else if (tile === T.KELP) {
      map.tiles[i] = T.FLOOR;
      game.terrainChanged();
    }
    map.ward[i] = 0;

    const m = game.monsterAt(x, y);
    if (m && !MONSTERS[m.kind].neutral) {
      damageMonster(game, m, game.rng.roll(b.dmg), { by: b.byPlayer ? 'blast' : 'env', foco: false });
    }
    if (p.x === x && p.y === y) {
      if (p.perks.includes('dinamiteiro')) {
        game.log('A explosão passa por você como vento quente.', 'info');
      } else {
        damagePlayer(game, game.rng.roll(b.dmg), {
          cause: b.cause || 'uma explosão',
          msg: (n) => `A explosão pega você (${n}).`,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Tiros

function spendRound(game, gun) {
  if (game.player.perks.includes('gatilho_leve') && game.rng.chance(0.2)) return;
  gun.loaded--;
}

function countHostilesInView(game) {
  return game.visibleHostiles().length;
}

/** Chance (em %) de um tiro seu com `gunDef` acertar a criatura. */
export function hitChance(game, m, gunDef, penalty = 0) {
  const p = game.player;
  const def = MONSTERS[m.kind];
  const d = cheb(p.x, p.y, m.x, m.y);
  let chance = gunDef.acc - Math.max(0, d - 2) * gunDef.falloff - def.def - penalty;
  if (p.perks.includes('mao_firme')) chance += 10;
  if (p.drunk > 0) chance -= 12;
  if (gunDef.clumsy && d <= 1) chance -= gunDef.clumsy;
  if (m.state === 'sleep') chance += 20;
  return clamp(chance, 5, 95);
}

/**
 * Um projétil contra uma criatura.
 * @returns {{hit:boolean, crit:boolean}}
 */
function shootMonster(game, m, gunDef, { aimed = false, penalty = 0, earnFocus = true } = {}) {
  const p = game.player;
  const def = MONSTERS[m.kind];
  const chance = hitChance(game, m, gunDef, penalty);

  if (!aimed && !game.rng.chance(chance / 100)) {
    if (m.state === 'mimic') rouse(game, m);
    game.log(`Você erra ${the(m.kind)}.`, 'info');
    return { hit: false, crit: false };
  }

  let dmg = game.rng.roll(gunDef.dmg);
  const crit = aimed || game.rng.chance(game.critChance() / 100);
  if (crit) dmg *= 2;
  if (p.perks.includes('misericordia') && m.hp * 2 <= def.hp) dmg = Math.ceil(dmg * 1.5);
  if (p.perks.includes('duelista') && countHostilesInView(game) === 1) dmg = Math.ceil(dmg * 1.25);
  if (!crit) dmg = Math.max(1, dmg - def.armor);

  game.stats.hits++;
  const how = aimed ? 'Tiro certeiro: você acerta' : crit ? 'Em cheio! Você acerta' : 'Você acerta';
  game.log(`${how} ${the(m.kind)} (${dmg}).`, 'good');
  if (p.perks.includes('sal_na_ferida')) m.bleed = 3;
  damageMonster(game, m, dmg, { by: 'shot', foco: earnFocus && !aimed });
  return { hit: true, crit };
}

/** Empurra a criatura uma casa para longe de quem atira, se houver espaço. */
function knockback(game, m) {
  const p = game.player;
  const def = MONSTERS[m.kind];
  if (m.dead || def.stationary || def.boss) return;
  const nx = m.x + sign(m.x - p.x);
  const ny = m.y + sign(m.y - p.y);
  if (!TILES[game.tileAt(nx, ny)].pass || game.monsterAt(nx, ny)) return;
  m.x = nx;
  m.y = ny;
}

/**
 * A trajetória de um projétil seu até (tx, ty) e além, por até `range` casas.
 * Há duas retas possíveis entre duas casas (a daqui para lá e a de lá para cá);
 * vale a que não esbarra em parede antes do alvo. É a mesma regra da visão das
 * criaturas: se uma delas pode atirar em você, você pode atirar nela.
 */
export function shotPath(game, tx, ty, range) {
  const p = game.player;
  const direct = lineThrough(p.x, p.y, tx, ty, range);
  const reaches = (path) => {
    for (const [x, y] of path) {
      if (x === tx && y === ty) return true;
      if (TILES[game.tileAt(x, y)].solid) return false;
    }
    return false;
  };
  if (reaches(direct)) return direct;
  const back = line(tx, ty, p.x, p.y);
  back.pop(); // a sua própria casa
  back.reverse();
  back.push([tx, ty]);
  if (back.length > range || !reaches(back)) return direct;
  const k = direct.findIndex(([x, y]) => x === tx && y === ty);
  return k >= 0 ? back.concat(direct.slice(k + 1)) : back;
}

/**
 * Resolve o disparo da arma `gunDef` na direção de (tx, ty).
 * Não gasta munição nem turno: quem chama cuida disso.
 */
export function resolveShot(game, gunDef, tx, ty, opts = {}) {
  const p = game.player;
  const { map } = game;
  const path = shotPath(game, tx, ty, gunDef.range);
  let end = [p.x, p.y];
  let aimed = !!opts.aimed;
  let pierced = false;

  for (const [x, y] of path) {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) break;
    const tile = map.tiles[y * map.w + x];
    if (tile === T.BARREL) {
      end = [x, y];
      game.fx.push({ type: 'shot', from: [p.x, p.y], to: end });
      game.log('A bala fura o barril.', 'warn');
      map.tiles[y * map.w + x] = T.RUBBLE;
      game.terrainChanged();
      explode(game, x, y, BARREL_BLAST.radius, BARREL_BLAST.dmg, { byPlayer: true, cause: 'um barril de pólvora' });
      return;
    }
    if (TILES[tile].solid) break;
    end = [x, y];
    const m = game.monsterAt(x, y);
    if (!m || !game.hittable(m)) continue;
    if (MONSTERS[m.kind].neutral) {
      game.log('O Mascate desvia e olha feio para você.', 'warn');
      break;
    }

    if (gunDef.spread) {
      game.fx.push({ type: 'shot', from: [p.x, p.y], to: end });
      const d = cheb(p.x, p.y, m.x, m.y);
      const neighbors = game.monsters.filter(
        (o) => o !== m && !o.dead && game.hittable(o) && !MONSTERS[o.kind].neutral && cheb(o.x, o.y, m.x, m.y) <= 1,
      );
      let landed = false;
      for (let k = 0; k < (d <= 2 ? 3 : 2) && !m.dead; k++) {
        landed = shootMonster(game, m, gunDef, { aimed, earnFocus: opts.earnFocus }).hit || landed;
        aimed = false;
      }
      for (const o of neighbors) {
        if (!o.dead) shootMonster(game, o, gunDef, { earnFocus: opts.earnFocus });
      }
      if (landed && d <= 2) knockback(game, m);
      return;
    }

    const result = shootMonster(game, m, gunDef, { aimed, penalty: opts.penalty, earnFocus: opts.earnFocus });
    aimed = false;
    if (gunDef.pierce) continue;
    if (result.crit && !pierced && p.perks.includes('trespassar')) {
      pierced = true;
      continue;
    }
    break;
  }
  game.fx.push({ type: 'shot', from: [p.x, p.y], to: end });
}

/** Atira com a arma em punho em (tx, ty). Devolve true se gastou o turno. */
export function playerFire(game, tx, ty) {
  const p = game.player;
  if (p.hand < 0) p.hand = p.guns[0] ? 0 : 1;
  const gun = p.guns[p.hand];
  const def = ITEMS[gun.kind];
  if (tx === p.x && ty === p.y) return false;
  if (gun.loaded <= 0) {
    game.log(p.chumbo > 0 ? 'Clique. A arma está vazia: recarregue.' : 'Clique. A arma está vazia, e o chumbo acabou.', 'warn');
    return false;
  }
  if (cheb(p.x, p.y, tx, ty) > def.range) {
    game.log(`Longe demais: ${def.short.toLowerCase()} alcança ${def.range} casas.`, 'warn');
    return false;
  }
  const aimed = p.aim && p.foco >= 1;
  if (aimed) p.foco--;
  p.aim = false;
  spendRound(game, gun);
  game.stats.shots++;
  game.fx.push({ type: 'muzzle', x: p.x, y: p.y });
  resolveShot(game, def, tx, ty, { aimed });
  makeNoise(game, p.x, p.y, def.noise);
  return true;
}

/** Leque: descarrega o tambor nos inimigos mais próximos. */
export function playerFan(game) {
  const p = game.player;
  if (p.hand < 0) p.hand = p.guns[0] ? 0 : 1;
  const gun = p.guns[p.hand];
  const def = ITEMS[gun.kind];
  if (!def.fan) {
    game.log('Só dá para fazer o leque com o revólver.', 'warn');
    return false;
  }
  if (p.foco < 2) {
    game.log('O leque pede 2 de foco.', 'warn');
    return false;
  }
  if (gun.loaded < 2) {
    game.log('O leque pede pelo menos duas balas no tambor.', 'warn');
    return false;
  }
  if (!game.autoTarget()) {
    game.log('Nenhum alvo na linha de tiro.', 'warn');
    return false;
  }
  p.foco -= 2;
  p.aim = false;
  game.log('Você bate o cão com a palma da mão.', 'info');
  game.fx.push({ type: 'muzzle', x: p.x, y: p.y });
  while (gun.loaded > 0 && !game.over) {
    const target = game.autoTarget();
    if (!target) break;
    spendRound(game, gun);
    game.stats.shots++;
    resolveShot(game, def, target.x, target.y, { penalty: 15, earnFocus: false });
  }
  makeNoise(game, p.x, p.y, def.noise + 2);
  return true;
}

// ---------------------------------------------------------------------------
// Lâmina

export function playerMelee(game, m) {
  const p = game.player;
  const weapon = ITEMS[p.melee];
  const def = MONSTERS[m.kind];
  const unaware = m.state === 'sleep';
  const chance = clamp(90 - def.def - (p.drunk > 0 ? 12 : 0), 5, 97);
  if (!unaware && !game.rng.chance(chance / 100)) {
    game.log(`Você erra ${the(m.kind)}.`, 'info');
    rouse(game, m);
    return;
  }
  let dmg = game.rng.roll(weapon.dmg) + game.meleeBonus();
  const crit = !unaware && game.rng.chance((game.critChance() + weapon.crit) / 100);
  if (unaware) dmg *= 3;
  else if (crit) dmg *= 2;
  else dmg = Math.max(1, dmg - def.armor);
  if (p.perks.includes('duelista') && countHostilesInView(game) === 1) dmg = Math.ceil(dmg * 1.25);

  const how = unaware ? 'Golpe furtivo! Você crava a lâmina em' : crit ? 'Golpe crítico! Você corta' : 'Você corta';
  game.log(`${how} ${the(m.kind)} (${dmg}).`, 'good');
  if (def.spines) {
    damagePlayer(game, def.spines, {
      cause: a(m.kind),
      pierce: true,
      msg: (n) => `Os espinhos furam a sua mão (${n}).`,
    });
  }
  damageMonster(game, m, dmg, { by: 'melee', foco: true });
}

// ---------------------------------------------------------------------------
// Dinamite

/** Onde a dinamite cai quando arremessada na direção de (tx, ty). */
export function throwLanding(game, tx, ty) {
  const p = game.player;
  let land = [p.x, p.y];
  for (const [x, y] of line(p.x, p.y, tx, ty)) {
    if (cheb(p.x, p.y, x, y) > DYNAMITE.range) break;
    const tile = game.tileAt(x, y);
    if (TILES[tile].solid) break;
    land = [x, y];
    if (tile === T.BARREL || game.monsterAt(x, y)) break;
  }
  return land;
}

export function throwDynamite(game, tx, ty) {
  const p = game.player;
  const [x, y] = throwLanding(game, tx, ty);
  if (x === p.x && y === p.y && !p.perks.includes('dinamiteiro')) {
    game.log('Sem espaço para arremessar: a dinamite cairia no seu pé.', 'warn');
    return false;
  }
  p.belt.dinamite--;
  game.log('Você acende o pavio e arremessa.', 'info');
  game.fx.push({ type: 'shot', from: [p.x, p.y], to: [x, y], glyph: '/' });
  if (game.tileAt(x, y) === T.BARREL) {
    game.map.tiles[y * game.map.w + x] = T.RUBBLE;
    game.terrainChanged();
    game.blasts.push({ ...BARREL_BLAST, x, y, byPlayer: true, cause: 'um barril de pólvora' });
  }
  explode(game, x, y, DYNAMITE.radius, DYNAMITE.dmg, {
    byPlayer: true,
    cause: 'a própria dinamite',
  });
  return true;
}
