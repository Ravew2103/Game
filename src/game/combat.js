// Shots, blows, damage, blasts and noise.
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
// Noise

/** A bang at (x, y): whatever sleeps or wanders inside the radius comes to look. */
export function makeNoise(game, x, y, radius) {
  if (radius <= 0) return;
  for (const m of game.monsters) {
    if (m.dead) continue;
    const def = MONSTERS[m.kind];
    if (def.neutral) continue;
    const reach = m.kind === 'thing' ? radius * 1.6 : radius;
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
// Damage

/** Shakes a creature out of its stupor when something hits it. */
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
  if (m.kind === 'captain') game.log(BOSS_LINES.captainSee, 'lore');
  if (m.kind === 'snuffer') game.log(BOSS_LINES.snufferSee, 'lore');
  game.interrupt = true;
}

/**
 * @param {{by:'shot'|'melee'|'blast'|'self'|'env', focus?:boolean}} source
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
  if (def.ghost) return 'comes apart into brine';
  if (def.flying) return 'drops out of the air';
  if (def.animal) return 'dies';
  return 'goes down';
};

export function killMonster(game, m, source) {
  if (m.dead) return;
  m.dead = true;
  const p = game.player;
  const def = MONSTERS[m.kind];
  const byPlayer = source.by !== 'self' && source.by !== 'env';

  if (m.kind === 'captain') {
    game.log(BOSS_LINES.captainDeath, 'lore');
    game.flags.captainDead = true;
  } else if (m.kind === 'snuffer') {
    game.log(BOSS_LINES.snufferDeath, 'lore');
    game.flags.snufferDead = true;
    game.endTide();
  } else if (source.by !== 'self') {
    game.log(`${The(m.kind)} ${DEATH_VERB(def)}.`, byPlayer ? 'good' : 'info');
  }

  if (byPlayer) {
    game.stats.kills++;
    game.gainXp(def.xp);
    const earnsFocus = source.focus !== false || (source.by === 'melee' && p.perks.includes('butcher'));
    if (earnsFocus && p.focus < p.focusMax) p.focus++;
  }

  // Spoils: they land where the creature stood, if there is ground there.
  const tile = game.tileAt(m.x, m.y);
  const hasGround = TILES[tile].pass;
  if (def.drop && hasGround) {
    for (const [kind, [chance, min, max]] of Object.entries(def.drop)) {
      if (game.rng.chance(chance)) game.items.push({ kind, x: m.x, y: m.y, qty: game.rng.int(min, max) });
    }
  }
  if (m.kind === 'captain' && hasGround) {
    game.items.push({ kind: 'saber', x: m.x, y: m.y, qty: 1 });
    game.items.push({ kind: 'salt', x: m.x, y: m.y, qty: 30 });
    const pool = Object.keys(RELICS).filter((id) => !p.relics.includes(id));
    if (pool.length) game.items.push({ kind: 'relic', relic: game.rng.pick(pool), x: m.x, y: m.y, qty: 1 });
  }

  if (def.special === 'bomb') {
    game.log(`${The(m.kind)} bursts!`, 'warn');
    explode(game, m.x, m.y, 1, def.dmg, { byPlayer, cause: a(m.kind) });
  }
}

/**
 * Hurts you. `msg(damage)` builds the log line with the final damage in it.
 * @returns {number} damage dealt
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
    const coin = p.relics.indexOf('coin');
    if (coin >= 0) {
      p.relics.splice(coin, 1);
      p.hp = Math.ceil(p.hpMax / 2);
      game.log("The ferryman's coin goes hot and is gone from your pocket. You get up: the way back was already paid for.", 'lore');
    } else {
      p.hp = 0;
      game.over = { type: 'dead', cause: cause || 'the dry sea' };
      game.log('Your flame goes out.', 'bad');
    }
  }
  return dealt;
}

// ---------------------------------------------------------------------------
// Blasts (fuel drums set each other off)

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
      if (d > 0 && !hasLos(b.x, b.y, x, y, solid)) continue; // walls shelter what is behind them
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
      game.blasts.push({ ...BARREL_BLAST, x, y, byPlayer: b.byPlayer, cause: 'a fuel drum' });
    } else if ((tile === T.WALL && d <= 1.5) || tile === T.DOOR || tile === T.DOOR_OPEN || tile === T.JUNK) {
      map.tiles[i] = T.RUBBLE;
      game.terrainChanged();
    } else if (tile === T.KELP) {
      map.tiles[i] = T.FLOOR;
      game.terrainChanged();
    }
    map.ward[i] = 0;
    map.tracks[i] = 0;

    const m = game.monsterAt(x, y);
    if (m && !MONSTERS[m.kind].neutral) {
      damageMonster(game, m, game.rng.roll(b.dmg), { by: b.byPlayer ? 'blast' : 'env', focus: false });
    }
    if (p.x === x && p.y === y) {
      if (p.perks.includes('dynamiter')) {
        game.log('The blast goes past you like a hot wind.', 'info');
      } else {
        damagePlayer(game, game.rng.roll(b.dmg), {
          cause: b.cause || 'an explosion',
          msg: (n) => `The blast catches you (${n}).`,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Shots

function spendRound(game, gun) {
  if (game.player.perks.includes('light_trigger') && game.rng.chance(0.2)) return;
  gun.loaded--;
}

function countHostilesInView(game) {
  return game.visibleHostiles().length;
}

/** The chance (in %) that a shot of yours with `gunDef` hits the creature. */
export function hitChance(game, m, gunDef, penalty = 0) {
  const p = game.player;
  const def = MONSTERS[m.kind];
  const d = cheb(p.x, p.y, m.x, m.y);
  let chance = gunDef.acc - Math.max(0, d - 2) * gunDef.falloff - def.def - penalty;
  if (p.perks.includes('steady_hand')) chance += 10;
  if (p.drunk > 0) chance -= 12;
  if (gunDef.clumsy && d <= 1) chance -= gunDef.clumsy;
  if (m.state === 'sleep') chance += 20;
  return clamp(chance, 5, 95);
}

/**
 * One projectile against one creature.
 * @returns {{hit:boolean, crit:boolean}}
 */
function shootMonster(game, m, gunDef, { aimed = false, penalty = 0, earnFocus = true } = {}) {
  const p = game.player;
  const def = MONSTERS[m.kind];
  const chance = hitChance(game, m, gunDef, penalty);

  if (!aimed && !game.rng.chance(chance / 100)) {
    if (m.state === 'mimic') rouse(game, m);
    game.log(`You miss ${the(m.kind)}.`, 'info');
    return { hit: false, crit: false };
  }

  let dmg = game.rng.roll(gunDef.dmg);
  const crit = aimed || game.rng.chance(game.critChance() / 100);
  if (crit) dmg *= 2;
  if (p.perks.includes('mercy') && m.hp * 2 <= def.hp) dmg = Math.ceil(dmg * 1.5);
  if (p.perks.includes('duelist') && countHostilesInView(game) === 1) dmg = Math.ceil(dmg * 1.25);
  if (!crit) dmg = Math.max(1, dmg - def.armor);

  game.stats.hits++;
  const how = aimed ? 'Dead shot: you hit' : crit ? 'Dead centre! You hit' : 'You hit';
  game.log(`${how} ${the(m.kind)} (${dmg}).`, 'good');
  if (p.perks.includes('salt_wound')) m.bleed = 3;
  damageMonster(game, m, dmg, { by: 'shot', focus: earnFocus && !aimed });
  return { hit: true, crit };
}

/** Shoves the creature one square away from the shooter, if there is room. */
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
 * The path of a projectile of yours to (tx, ty) and beyond, for up to `range` squares.
 * There are two possible straight lines between two squares (from here to there, and from
 * there to here); the one that does not run into a wall before the target is used. It is the
 * same rule as the creatures' sight: if one of them can shoot at you, you can shoot at it.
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
  back.pop(); // your own square
  back.reverse();
  back.push([tx, ty]);
  if (back.length > range || !reaches(back)) return direct;
  const k = direct.findIndex(([x, y]) => x === tx && y === ty);
  return k >= 0 ? back.concat(direct.slice(k + 1)) : back;
}

/**
 * Works out a shot of the gun `gunDef` toward (tx, ty).
 * It spends neither rounds nor the turn: the caller sees to that.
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
      game.log('The bullet punches through the drum.', 'warn');
      map.tiles[y * map.w + x] = T.RUBBLE;
      game.terrainChanged();
      explode(game, x, y, BARREL_BLAST.radius, BARREL_BLAST.dmg, { byPlayer: true, cause: 'a fuel drum' });
      return;
    }
    if (TILES[tile].solid) break;
    end = [x, y];
    const m = game.monsterAt(x, y);
    if (!m || !game.hittable(m)) continue;
    if (MONSTERS[m.kind].neutral) {
      game.log('The Peddler steps aside and gives you a hard look.', 'warn');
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
    if (result.crit && !pierced && p.perks.includes('through_shot')) {
      pierced = true;
      continue;
    }
    break;
  }
  game.fx.push({ type: 'shot', from: [p.x, p.y], to: end });
}

/** Fires the gun in hand at (tx, ty). Returns true if it used up the turn. */
export function playerFire(game, tx, ty) {
  const p = game.player;
  if (p.hand < 0) p.hand = p.guns[0] ? 0 : 1;
  const gun = p.guns[p.hand];
  const def = ITEMS[gun.kind];
  if (tx === p.x && ty === p.y) return false;
  if (gun.loaded <= 0) {
    game.log(p.lead > 0 ? 'Click. The gun is empty: reload.' : 'Click. The gun is empty, and you are out of lead.', 'warn');
    return false;
  }
  if (cheb(p.x, p.y, tx, ty) > def.range) {
    game.log(`Too far: the ${def.short.toLowerCase()} reaches ${def.range} squares.`, 'warn');
    return false;
  }
  const aimed = p.aim && p.focus >= 1;
  if (aimed) p.focus--;
  p.aim = false;
  spendRound(game, gun);
  game.stats.shots++;
  game.fx.push({ type: 'muzzle', x: p.x, y: p.y });
  resolveShot(game, def, tx, ty, { aimed });
  makeNoise(game, p.x, p.y, def.noise);
  return true;
}

/** Fan: empties the cylinder into the nearest enemies. */
export function playerFan(game) {
  const p = game.player;
  if (p.hand < 0) p.hand = p.guns[0] ? 0 : 1;
  const gun = p.guns[p.hand];
  const def = ITEMS[gun.kind];
  if (!def.fan) {
    game.log('Only the revolver can be fanned.', 'warn');
    return false;
  }
  if (p.focus < 2) {
    game.log('A fan takes 2 focus.', 'warn');
    return false;
  }
  if (gun.loaded < 2) {
    game.log('A fan takes at least two rounds in the cylinder.', 'warn');
    return false;
  }
  if (!game.autoTarget()) {
    game.log('No target in the line of fire.', 'warn');
    return false;
  }
  p.focus -= 2;
  p.aim = false;
  game.log('You slap the hammer with the flat of your hand.', 'info');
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
// The blade

export function playerMelee(game, m) {
  const p = game.player;
  const weapon = ITEMS[p.melee];
  const def = MONSTERS[m.kind];
  const unaware = m.state === 'sleep';
  const chance = clamp(90 - def.def - (p.drunk > 0 ? 12 : 0), 5, 97);
  if (!unaware && !game.rng.chance(chance / 100)) {
    game.log(`You miss ${the(m.kind)}.`, 'info');
    rouse(game, m);
    return;
  }
  let dmg = game.rng.roll(weapon.dmg) + game.meleeBonus();
  const crit = !unaware && game.rng.chance((game.critChance() + weapon.crit) / 100);
  if (unaware) dmg *= 3;
  else if (crit) dmg *= 2;
  else dmg = Math.max(1, dmg - def.armor);
  if (p.perks.includes('duelist') && countHostilesInView(game) === 1) dmg = Math.ceil(dmg * 1.25);

  const how = unaware ? 'A blow from the dark! You drive the blade into' : crit ? 'A critical blow! You cut' : 'You cut';
  game.log(`${how} ${the(m.kind)} (${dmg}).`, 'good');
  if (def.spines) {
    damagePlayer(game, def.spines, {
      cause: a(m.kind),
      pierce: true,
      msg: (n) => `The spines go through your hand (${n}).`,
    });
  }
  damageMonster(game, m, dmg, { by: 'melee', focus: true });
}

// ---------------------------------------------------------------------------
// Dynamite

/** Where the dynamite lands when thrown toward (tx, ty). */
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
  if (x === p.x && y === p.y && !p.perks.includes('dynamiter')) {
    game.log('No room to throw: the dynamite would land at your feet.', 'warn');
    return false;
  }
  p.belt.dynamite--;
  game.log('You light the fuse and throw.', 'info');
  game.fx.push({ type: 'shot', from: [p.x, p.y], to: [x, y], thrown: true });
  if (game.tileAt(x, y) === T.BARREL) {
    game.map.tiles[y * game.map.w + x] = T.RUBBLE;
    game.terrainChanged();
    game.blasts.push({ ...BARREL_BLAST, x, y, byPlayer: true, cause: 'a fuel drum' });
  }
  explode(game, x, y, DYNAMITE.radius, DYNAMITE.dmg, {
    byPlayer: true,
    cause: 'your own dynamite',
  });
  return true;
}
