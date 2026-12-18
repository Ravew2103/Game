// The creatures' turn.
//
// States: 'sleep', 'wander', 'hunt', 'wait' (a boss biding its time), 'hidden' (buried),
// 'mimic' (disguised as a find), 'windup' (about to strike), 'fuse' (about to burst),
// 'idle' (the Peddler).
import { cheb, clamp, euclid, sign, DIRS8 } from '../core/grid.js';
import { hasLos } from '../core/fov.js';
import { distanceField, stepDown, stepUp } from '../core/path.js';
import { T, TILES } from '../data/tiles.js';
import { MONSTERS, the, The, a } from '../data/monsters.js';
import { BOSS_LINES } from '../data/lore.js';
import { damagePlayer, damageMonster, killMonster, explode, bossIntro } from './combat.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Half the width of the blunderbuss cone, in radians. */
const BLAST_HALF_ANGLE = 0.3;
/** How many squares the urchin rolls in one charge. */
const CHARGE_LENGTH = 7;

export function speedOf(game, m) {
  if (m.kind === 'snuffer' && game.flags.phase3) return 150;
  return MONSTERS[m.kind].speed;
}

// ---------------------------------------------------------------------------
// Movement

/** Will the ground of this square do for this creature? */
export function terrainOk(game, def, x, y) {
  const { map } = game;
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return false;
  const t = map.tiles[y * map.w + x];
  if (t === T.BEDROCK || t === T.BEACON) return false;
  if (def.phase) return true;
  if (t === T.DOOR && def.animal) return false;
  if (def.flying) return TILES[t].pass || t === T.CHASM;
  if (t === T.TIDE) return !!def.ghost || !!def.boss; // the tide does not touch the dead, or the one who called it
  return TILES[t].pass && t !== T.CRUST && t !== T.ANEMONE;
}

function canEnter(game, def, x, y) {
  if (!terrainOk(game, def, x, y)) return false;
  const p = game.player;
  if (x === p.x && y === p.y) return false;
  if (def.ghost && game.map.ward[y * game.map.w + x] > 0) return false;
  return !game.monsterAt(x, y);
}

function canStep(game, m, def, x, y, dx, dy) {
  if (!canEnter(game, def, x, y)) return false;
  if (dx !== 0 && dy !== 0 && !def.phase && !def.flying) {
    // Nobody squeezes diagonally between two obstacles.
    if (!TILES[game.tileAt(m.x + dx, m.y)].pass && !TILES[game.tileAt(m.x, m.y + dy)].pass) return false;
  }
  return true;
}

function moveTo(game, m, def, x, y) {
  const { map } = game;
  const i = y * map.w + x;
  if (map.tiles[i] === T.DOOR && !def.phase) {
    map.tiles[i] = T.DOOR_OPEN;
    game.terrainChanged();
    if (map.visible[i]) game.log('A door opens.', 'info');
    return;
  }
  m.x = x;
  m.y = y;
  if (!def.ghost && map.ward[i] > 0) map.ward[i] = 0;
}

function randomStep(game, m, def) {
  const start = game.rng.int(0, 7);
  for (let k = 0; k < 8; k++) {
    const [dx, dy] = DIRS8[(start + k) % 8];
    if (canStep(game, m, def, m.x + dx, m.y + dy, dx, dy)) {
      moveTo(game, m, def, m.x + dx, m.y + dy);
      return true;
    }
  }
  return false;
}

/** In a straight line, for whatever passes through walls. */
function straight(game, m, def, tx, ty) {
  const dx = sign(tx - m.x);
  const dy = sign(ty - m.y);
  for (const [sx, sy] of [[dx, dy], [dx, 0], [0, dy]]) {
    if ((sx || sy) && canStep(game, m, def, m.x + sx, m.y + sy, sx, sy)) {
      moveTo(game, m, def, m.x + sx, m.y + sy);
      return true;
    }
  }
  return false;
}

/** The map of distances to you that fits the way this creature gets about. */
function fieldFor(game, def) {
  if (def.flying) return game.flyField();
  return def.ghost || def.boss ? game.tideField() : game.walkField();
}

function approach(game, m, def) {
  const p = game.player;
  const { map } = game;
  if (def.phase) return straight(game, m, def, p.x, p.y);
  const field = fieldFor(game, def);
  const step = stepDown(field, map.w, map.h, m.x, m.y, (x, y, dx, dy) => canStep(game, m, def, x, y, dx, dy), game.rng);
  if (step) {
    moveTo(game, m, def, m.x + step[0], m.y + step[1]);
    return true;
  }
  // Another creature is in the way: sometimes it goes round by a square just as near.
  const here = field[m.y * map.w + m.x];
  if (here < 2 || !game.rng.chance(0.5)) return false;
  const start = game.rng.int(0, 7);
  for (let k = 0; k < 8; k++) {
    const [dx, dy] = DIRS8[(start + k) % 8];
    const x = m.x + dx;
    const y = m.y + dy;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
    if (field[y * map.w + x] === here && canStep(game, m, def, x, y, dx, dy)) {
      moveTo(game, m, def, x, y);
      return true;
    }
  }
  return false;
}

function retreat(game, m, def) {
  const { map } = game;
  const field = fieldFor(game, def);
  const step = stepUp(field, map.w, map.h, m.x, m.y, (x, y, dx, dy) => canStep(game, m, def, x, y, dx, dy));
  if (!step) return false;
  moveTo(game, m, def, m.x + step[0], m.y + step[1]);
  return true;
}

/** Goes to the last place it noticed you. */
function chase(game, m, def) {
  if (def.phase) {
    if (!straight(game, m, def, m.tx, m.ty)) m.lost += 4;
    return;
  }
  const { map } = game;
  const pass = (i) => terrainOk(game, def, i % map.w, (i / map.w) | 0);
  const field = distanceField(map.w, map.h, [m.ty * map.w + m.tx], pass, 60);
  const step = stepDown(field, map.w, map.h, m.x, m.y, (x, y, dx, dy) => canStep(game, m, def, x, y, dx, dy), game.rng);
  if (step) moveTo(game, m, def, m.x + step[0], m.y + step[1]);
  else m.lost += 4;
}

function wander(game, m, def) {
  if (def.stationary || game.rng.chance(0.4)) return;
  const { map } = game;
  if (m.wx === undefined || (m.x === m.wx && m.y === m.wy) || game.rng.chance(0.06)) {
    m.wx = clamp(m.x + game.rng.int(-8, 8), 1, map.w - 2);
    m.wy = clamp(m.y + game.rng.int(-6, 6), 1, map.h - 2);
  }
  const dx = sign(m.wx - m.x);
  const dy = sign(m.wy - m.y);
  if ((dx || dy) && canStep(game, m, def, m.x + dx, m.y + dy, dx, dy)) {
    moveTo(game, m, def, m.x + dx, m.y + dy);
  } else {
    delete m.wx;
    randomStep(game, m, def);
  }
}

// ---------------------------------------------------------------------------
// Noticing you

export function canSeePlayer(game, m) {
  const def = MONSTERS[m.kind];
  const p = game.player;
  let sight = def.sight;
  const ambient = game.ambient();
  if (game.lampLit()) {
    if (ambient <= 4) sight += 2; // a flame in the dark shows a long way off
  } else {
    sight = Math.min(sight, ambient + 2);
  }
  if (p.perks.includes('light_foot')) sight -= 2;
  if (cheb(m.x, m.y, p.x, p.y) > Math.max(1, sight)) return false;
  return hasLos(m.x, m.y, p.x, p.y, game.opaque);
}

function setHunting(game, m) {
  const p = game.player;
  m.state = 'hunt';
  m.tx = p.x;
  m.ty = p.y;
  m.lost = 0;
}

// ---------------------------------------------------------------------------
// Attacks

function monsterMelee(game, m, def, bonus = 0) {
  const p = game.player;
  game.fx.push({ type: 'lunge', x: m.x, y: m.y });
  if (!game.rng.chance(clamp(def.acc - game.dodge(), 5, 95) / 100)) {
    game.log(`${The(m.kind)} misses you.`, 'info');
    return;
  }
  damagePlayer(game, game.rng.roll(def.dmg) + bonus, {
    cause: a(m.kind),
    msg: (n) => `${The(m.kind)} ${def.verb} you (${n}).`,
  });
  if (game.over) return;
  if (def.paralyze && !p.paralyzed && !p.paraImmune) {
    p.paralyzed = def.paralyze;
    game.log('Your muscles lock.', 'bad');
  }
  if (def.drainOil && p.oil > 0 && !p.relics.includes('lighter')) {
    p.oil = Math.max(0, p.oil - def.drainOil);
    game.log(`${The(m.kind)} drinks the flame out of your lamp.`, 'bad');
  }
}

function monsterShoot(game, m, def) {
  const p = game.player;
  const r = def.ranged;
  if (r.clip) {
    if (m.ammo === undefined) m.ammo = r.clip;
    m.ammo--;
    if (m.ammo <= 0) m.reload = r.reload;
  }
  if (r.cd) m.rcd = r.cd + 1;
  game.fx.push({ type: 'shot', from: [m.x, m.y], to: [p.x, p.y], hostile: true });
  const d = cheb(m.x, m.y, p.x, p.y);
  const chance = clamp(r.acc - game.dodge() - Math.max(0, d - 3) * 3, 5, 95);
  if (!game.rng.chance(chance / 100)) {
    game.log(`${The(m.kind)} ${r.verb} you and misses.`, 'info');
    return;
  }
  damagePlayer(game, game.rng.roll(r.dmg), {
    cause: a(m.kind),
    msg: (n) => `${The(m.kind)} ${r.verb} you (${n}).`,
  });
}

function summon(game, kind, count, x, y) {
  const def = MONSTERS[kind];
  const cells = [];
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) if (dx || dy) cells.push([x + dx, y + dy]);
  }
  game.rng.shuffle(cells);
  let placed = 0;
  for (const [cx, cy] of cells) {
    if (placed >= count) break;
    if (!canEnter(game, def, cx, cy)) continue;
    const m = game.addMonster({ kind, x: cx, y: cy, state: 'hunt' });
    setHunting(game, m);
    m.seen = true;
    game.fx.push({ type: 'hit', x: cx, y: cy });
    placed++;
  }
}

// ---------------------------------------------------------------------------
// Special moves

function useSpecial(game, m, def, d) {
  const p = game.player;
  switch (def.special) {
    case 'pull': {
      const pull = def.pull;
      if (m.cd > 0 || d < 2 || d > pull.range) return false;
      m.cd = pull.cd;
      if (p.relics.includes('anchor')) {
        game.log(`${The(m.kind)} tries to drag you, but the pocket anchor holds.`, 'info');
        return true;
      }
      game.log(`${The(m.kind)} ${pull.text}!`, 'bad');
      game.interrupt = true;
      const level = game.levelSerial;
      game.pullPlayer(m.x, m.y, pull.tiles);
      if (pull.root && !game.over && game.levelSerial === level) p.rooted = pull.root;
      return true;
    }
    case 'charge': {
      if (m.cd > 0 || d < 2 || d > 6) return false;
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return false;
      const sx = sign(dx);
      const sy = sign(dy);
      for (let k = 1; k < d; k++) {
        if (!canEnter(game, def, m.x + sx * k, m.y + sy * k)) return false;
      }
      m.state = 'windup';
      m.dir = [sx, sy];
      game.log(`${The(m.kind)} hunches down, ready to roll!`, 'warn');
      game.interrupt = true;
      return true;
    }
    case 'douse': {
      if (m.cd > 0 || !game.lampLit()) return false;
      m.cd = 12;
      if (p.relics.includes('lighter')) {
        game.log(`${The(m.kind)} winks, but the stubborn lighter holds the flame.`, 'info');
        return true;
      }
      p.doused = 5;
      game.log(`${The(m.kind)} winks. Your flame shrinks and goes out.`, 'bad');
      game.interrupt = true;
      return true;
    }
    case 'captain':
      return captain(game, m, def, d);
    case 'snuffer':
      return snuffer(game, m, def);
    default:
      return false;
  }
}

/** The urchin's charge: it rolls in a straight line until it hits something. */
function doCharge(game, m, def) {
  const p = game.player;
  const { map } = game;
  const [dx, dy] = m.dir;
  m.state = 'hunt';
  m.cd = 4;
  for (let k = 0; k < CHARGE_LENGTH; k++) {
    const nx = m.x + dx;
    const ny = m.y + dy;
    if (nx === p.x && ny === p.y) {
      damagePlayer(game, Math.ceil(game.rng.roll(def.dmg) * 1.5), {
        cause: a(m.kind),
        msg: (n) => `${The(m.kind)} runs you down (${n}).`,
      });
      if (!game.over) game.pushPlayer(dx, dy);
      return;
    }
    if (!canEnter(game, def, nx, ny)) {
      if (!game.monsterAt(nx, ny)) {
        m.stun = 2;
        if (map.visible[m.y * map.w + m.x]) game.log(`${The(m.kind)} smashes into something and lies stunned.`, 'good');
      }
      return;
    }
    m.x = nx;
    m.y = ny;
    map.ward[ny * map.w + nx] = 0;
  }
}

function captain(game, m, def, d) {
  const p = game.player;
  const f = game.flags;
  if (!f.captainBell && m.hp * 2 <= def.hp) {
    f.captainBell = true;
    game.log(BOSS_LINES.captainBell, 'lore');
    summon(game, 'drowned', 2, m.x, m.y);
    game.interrupt = true;
    return true;
  }
  if (m.cd === 0 && d >= 2 && d <= 5) {
    m.state = 'windup';
    m.aim = [p.x, p.y];
    game.log('The Dry Captain levels his blunderbuss at you!', 'warn');
    game.interrupt = true;
    return true;
  }
  return false;
}

/**
 * The squares the blunderbuss is about to sweep: a narrow cone from the Captain,
 * the way he aimed. One step to the right side takes you out of it.
 */
function blastCells(game, m) {
  const { map } = game;
  const solid = (x, y) => TILES[map.tiles[y * map.w + x]].solid;
  const angle = Math.atan2(m.aim[1] - m.y, m.aim[0] - m.x);
  const cells = [];
  for (let y = m.y - 5; y <= m.y + 5; y++) {
    for (let x = m.x - 5; x <= m.x + 5; x++) {
      if ((x === m.x && y === m.y) || x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) continue;
      if (euclid(x, y, m.x, m.y) > 5.5 || solid(x, y)) continue;
      let diff = Math.abs(Math.atan2(y - m.y, x - m.x) - angle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff > BLAST_HALF_ANGLE || !hasLos(m.x, m.y, x, y, solid)) continue;
      cells.push([x, y]);
    }
  }
  return cells;
}

/** The path the urchin is about to roll along. */
function chargeCells(game, m, def) {
  const p = game.player;
  const [dx, dy] = m.dir;
  const cells = [];
  for (let k = 1; k <= CHARGE_LENGTH; k++) {
    const x = m.x + dx * k;
    const y = m.y + dy * k;
    if (x === p.x && y === p.y) {
      cells.push([x, y]);
      break;
    }
    if (!canEnter(game, def, x, y)) break;
    cells.push([x, y]);
  }
  return cells;
}

/**
 * The squares that blows announced in plain sight will hit next turn:
 * the urchin's charge, the puffer's burst, the Captain's blunderbuss.
 * @returns {[number, number][]}
 */
export function dangerCells(game) {
  const { map } = game;
  const cells = [];
  for (const m of game.monsters) {
    if (m.dead || !map.visible[m.y * map.w + m.x]) continue;
    const def = MONSTERS[m.kind];
    if (m.state === 'fuse') {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!TILES[game.tileAt(m.x + dx, m.y + dy)].solid) cells.push([m.x + dx, m.y + dy]);
        }
      }
    } else if (m.state === 'windup') {
      cells.push(...(def.special === 'charge' ? chargeCells(game, m, def) : blastCells(game, m)));
    }
  }
  return cells;
}

/** The blunderbuss goes off. */
function doBlast(game, m) {
  const p = game.player;
  const { map } = game;
  const cells = blastCells(game, m);
  m.state = 'hunt';
  m.cd = 5;
  game.fx.push({ type: 'blast', cells });
  game.log('The blunderbuss spits iron and fire.', 'warn');
  for (const [x, y] of cells) {
    const i = y * map.w + x;
    if (map.tiles[i] === T.BARREL) {
      map.tiles[i] = T.RUBBLE;
      game.terrainChanged();
      explode(game, x, y, 1, [8, 12], { byPlayer: false, cause: 'a fuel drum' });
    }
    const other = game.monsterAt(x, y);
    if (other && other !== m && !MONSTERS[other.kind].neutral) {
      damageMonster(game, other, game.rng.int(9, 14), { by: 'env' });
    }
    if (p.x === x && p.y === y) {
      damagePlayer(game, game.rng.int(9, 14), {
        cause: a(m.kind),
        msg: (n) => `The blast catches you square (${n}).`,
      });
    }
  }
}

/** The Snuffer at the door of the Low Light: three phases, each worse than the last. */
function snuffer(game, m, def) {
  const p = game.player;
  const f = game.flags;
  if (!f.phase2 && m.hp * 3 <= def.hp * 2) {
    f.phase2 = true;
    m.scd = 12;
    m.dcd = 4;
    game.log(BOSS_LINES.snufferPhase2, 'lore');
    summon(game, 'drowned', 3, m.x, m.y);
    game.interrupt = true;
    return true;
  }
  if (!f.phase3 && m.hp * 3 <= def.hp) {
    f.phase3 = true;
    game.log(BOSS_LINES.snufferPhase3, 'lore');
    game.startTide();
    game.interrupt = true;
    return true;
  }
  if (!f.phase2) return false;
  if (m.dcd > 0) {
    m.dcd--;
  } else if (game.lampLit() && !p.relics.includes('lighter')) {
    m.dcd = 14;
    p.doused = 5;
    game.log('"Out." The Snuffer lowers the cone, and your flame is gone.', 'bad');
    return true;
  }
  if (m.scd > 0) {
    m.scd--;
  } else if (game.monsters.filter((o) => !o.dead && o.kind === 'drowned').length < 4) {
    m.scd = 12;
    game.log('The Snuffer strikes the ground, and more of the drowned climb out of it.', 'warn');
    summon(game, 'drowned', 2, m.x, m.y);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// The turn

function hunt(game, m, def, d) {
  const p = game.player;
  const r = def.ranged;
  if (m.reload > 0) {
    m.reload--;
    if (!m.reload) m.ammo = r.clip;
    return;
  }
  if (m.sees) {
    m.tx = p.x;
    m.ty = p.y;
    m.lost = 0;
  } else {
    m.lost = (m.lost || 0) + 1;
    if (def.stationary) {
      if (m.lost > 6) m.state = 'wander';
    } else if ((m.x === m.tx && m.y === m.ty) || m.lost > 16) {
      m.state = 'wander';
    } else {
      chase(game, m, def);
    }
    return;
  }

  if (def.special && useSpecial(game, m, def, d)) return;

  if (d <= 1) {
    if (def.special === 'bomb') {
      m.state = 'fuse';
      game.log(`${The(m.kind)} swells, about to burst!`, 'warn');
      game.interrupt = true;
      return;
    }
    monsterMelee(game, m, def);
    return;
  }
  if (r && d <= r.range && !m.rcd) {
    monsterShoot(game, m, def);
    return;
  }
  if (def.stationary) return;
  if (def.keepDist && d < def.keepDist && game.rng.chance(0.75) && retreat(game, m, def)) return;
  if (def.keepDist && r && d <= r.range) return; // in position, waiting on its weapon
  if (def.keepDist && def.pull && d <= def.pull.range) return; // in position, getting its breath back
  if (def.erratic && game.rng.chance(def.erratic)) {
    randomStep(game, m, def);
    return;
  }
  approach(game, m, def);
}

export function monsterAct(game, m) {
  const def = MONSTERS[m.kind];
  if (def.neutral || m.dead) return;
  if (m.stun > 0) {
    m.stun--;
    return;
  }
  if (m.cd > 0) m.cd--;
  if (m.rcd > 0) m.rcd--;

  const p = game.player;
  const { map } = game;
  const visible = map.visible[m.y * map.w + m.x] === 1;

  // One of the dead standing on salt: it burns, and backs off.
  if (def.ghost && map.ward[m.y * map.w + m.x] > 0) {
    if (visible) game.log(`The salt hisses under ${the(m.kind)}.`, 'good');
    damageMonster(game, m, 3, { by: 'salt', focus: false });
    if (!m.dead) retreat(game, m, def);
    return;
  }

  const d = cheb(m.x, m.y, p.x, p.y);
  m.sees = canSeePlayer(game, m);

  switch (m.state) {
    case 'sleep': {
      if (!m.sees) return;
      let chance = d <= 1 ? 0.45 : d <= 3 ? 0.18 : 0.05;
      if (!game.lampLit()) chance *= 0.6;
      if (game.rng.chance(chance)) {
        setHunting(game, m);
        if (visible) {
          game.log(`${The(m.kind)} wakes.`, 'warn');
          game.interrupt = true;
        }
      }
      return;
    }
    case 'wait':
      if (m.sees) {
        bossIntro(game, m);
        setHunting(game, m);
      }
      return;
    case 'hidden':
      if (d <= 2 && m.sees) {
        setHunting(game, m);
        m.seen = true;
        game.log(`${cap(a(m.kind))} bursts out of the ground!`, 'bad');
        game.interrupt = true;
        if (d <= 1) monsterMelee(game, m, def);
      }
      return;
    case 'mimic':
      if (d <= 1) {
        setHunting(game, m);
        m.seen = true;
        game.log('The find opens its mouth: it is an angler!', 'bad');
        game.interrupt = true;
        monsterMelee(game, m, def, 4);
      }
      return;
    case 'fuse':
      killMonster(game, m, { by: 'self' });
      return;
    case 'windup':
      if (def.special === 'charge') doCharge(game, m, def);
      else doBlast(game, m);
      return;
    case 'wander':
      if (m.sees) {
        setHunting(game, m);
        if (visible) game.interrupt = true;
      } else {
        wander(game, m, def);
      }
      return;
    case 'hunt':
      hunt(game, m, def, d);
      return;
    default:
  }
}
