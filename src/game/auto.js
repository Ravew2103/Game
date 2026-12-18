// The autopilot: travelling to a square, and exploring by itself.
// It only uses what you have already seen, keeps off what hurts, and never attacks.
import { distanceField, stepDown } from '../core/path.js';
import { TILES, isHazard } from '../data/tiles.js';
import { MONSTERS } from '../data/monsters.js';

/** Known squares the autopilot is willing to cross. */
function knownSafe(game) {
  const { tiles, explored } = game.map;
  return (i) => explored[i] === 1 && TILES[tiles[i]].pass && !isHazard(tiles[i]);
}

/**
 * Known squares that can be stepped on, whether they hurt or not. The autopilot does not enter the
 * ones that hurt, but it does slip past them diagonally: in this game only a wall closes a corner.
 */
function knownOpen(game) {
  const { tiles, explored } = game.map;
  return (i) => explored[i] === 1 && TILES[tiles[i]].pass;
}

/**
 * Squares taken by creatures you can see: the autopilot goes around them.
 * Whatever neither moves nor attacks (the Peddler) is remembered once seen;
 * otherwise the route would change as he came in and out of view. The man in the
 * black slicker is gone around too, while you can see him.
 */
function occupied(game) {
  const { map } = game;
  const set = new Set();
  for (const m of game.monsters) {
    const i = m.y * map.w + m.x;
    if (!game.revealed(m)) continue;
    const def = MONSTERS[m.kind];
    if (map.visible[i] || (m.seen && def.neutral && def.stationary)) set.add(i);
  }
  const s = game.stalker;
  if (s && s.here && map.visible[s.y * map.w + s.x]) set.add(s.y * map.w + s.x);
  return set;
}

/** One step toward `target` (a square's index), or null if there is no way. */
function stepTo(game, target) {
  const { map, player: p } = game;
  const here = p.y * map.w + p.x;
  if (here === target) return null;
  const safe = knownSafe(game);
  const taken = occupied(game);
  const pass = (i) => i === here || (safe(i) && !taken.has(i));
  const field = distanceField(map.w, map.h, [target], pass, undefined, knownOpen(game));
  if (field[here] < 0) return null;
  return stepDown(field, map.w, map.h, p.x, p.y, (x, y, dx, dy) => {
    const i = y * map.w + x;
    if (!game.walkable(x, y, dx, dy) || taken.has(i)) return false;
    return i === target || !isHazard(map.tiles[i]);
  });
}

/**
 * The next step of a journey to (tx, ty).
 * @returns {[number, number] | null} direction, or null if you have arrived or there is no way
 */
export function travelStep(game, tx, ty) {
  return stepTo(game, ty * game.map.w + tx);
}

/** Does the square have a neighbour you have not seen yet? */
function isFrontier(map, i) {
  const x = i % map.w;
  const y = (i / map.w) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      if (!map.explored[ny * map.w + nx]) return true;
    }
  }
  return false;
}

/**
 * The next step of exploring: go to the nearest find, or the nearest ground not yet seen.
 * @returns {{dir:[number, number]} | {done:true}}
 */
export function exploreStep(game) {
  const { map, player: p } = game;
  const here = p.y * map.w + p.x;
  const safe = knownSafe(game);
  const taken = occupied(game);
  const field = distanceField(map.w, map.h, [here], (i) => safe(i) && !taken.has(i), undefined, knownOpen(game));

  let best = -1;
  let bestScore = Infinity;
  const consider = (i, score) => {
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  };

  // A find in sight is worth a small detour.
  for (const it of game.items) {
    const i = it.y * map.w + it.x;
    if (!map.explored[i] || field[i] <= 0 || it.skip) continue;
    consider(i, field[i] - 3);
  }
  // The angler's lures fool the autopilot as well as they fool you.
  for (const m of game.monsters) {
    const i = m.y * map.w + m.x;
    if (m.state !== 'mimic' || game.revealed(m) || !map.explored[i]) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = i + dy * map.w + dx;
        if (field[n] > 0) consider(n, field[n] - 2);
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    if (field[i] > 0 && field[i] < bestScore && isFrontier(map, i)) consider(i, field[i]);
  }

  if (best < 0) return { done: true };
  const dir = stepTo(game, best);
  return dir ? { dir } : { done: true };
}

/**
 * The autopilot has stopped with nowhere to go. Would there be a way over ground that hurts?
 * With a destination (tx, ty): a known way there exists, but only across anemone, crust or tide.
 * Without one: the way on, a find or unseen ground lies on the far side of something like that.
 * The autopilot does not wade across of its own accord; that is for whoever is playing to decide.
 */
export function hazardInTheWay(game, tx, ty) {
  const { map, player: p } = game;
  const here = p.y * map.w + p.x;
  const safe = knownSafe(game);
  const open = knownOpen(game);
  const taken = occupied(game);
  const wading = distanceField(map.w, map.h, [here], (i) => open(i) && !taken.has(i), undefined, open);
  if (tx !== undefined) {
    const target = ty * map.w + tx;
    return target !== here && wading[target] > 0 && stepTo(game, target) === null;
  }
  const dry = distanceField(map.w, map.h, [here], (i) => safe(i) && !taken.has(i), undefined, open);
  const wanted = new Set();
  if (game.exit) wanted.add(game.exit[1] * map.w + game.exit[0]);
  for (const it of game.items) if (!it.skip) wanted.add(it.y * map.w + it.x);
  for (let i = 0; i < wading.length; i++) {
    if (wading[i] > 0 && dry[i] < 0 && safe(i) && (wanted.has(i) || isFrontier(map, i))) return true;
  }
  return false;
}

/** Marks the gear under your feet as seen, so the autopilot does not come back for it. */
export function markSeenHere(game) {
  const { player: p } = game;
  for (const it of game.itemsAt(p.x, p.y)) it.skip = true;
}
