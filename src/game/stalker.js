// The man in the black slicker, out on the crossing.
//
// On most stretches he is ahead of you: his tracks run from the way in toward the way on,
// he stands somewhere along them until you have seen him, and then he walks on, leaving a
// can of oil where he stood. On three stretches of every crossing he doubles back instead:
// no tracks, and after a while he comes in behind you and walks toward your flame. If he
// reaches you he snuffs the lamp, pours out the oil in it and takes a can from your belt.
// Out here nothing hurts him; salt makes him wait, and he does not follow past the way on.
//
// The two halves belong together: the cans he leaves when he is ahead are most of the oil
// a crossing needs, and what he takes when he is behind comes off the same account.
//
// He is not one of the creatures: they do not see him and he does not see them.
// At the Low Light itself he is, and that is another module's business.
import { RNG } from '../core/rng.js';
import { cheb } from '../core/grid.js';
import { stepDown } from '../core/path.js';
import { T, TILES } from '../data/tiles.js';
import { STALKED_STRETCHES, STALKED_COUNT, LAST_STRETCH } from '../data/biomes.js';
import { CHASE } from '../data/lore.js';

/** How long the lamp stays out after he reaches you. The oil that was in it is gone, and a can with it. */
export const SNUFF_TURNS = 20;
/** He takes one step for every `PACE` turns of yours when he is behind you. */
export const PACE = 2;

/** Which stretches he doubles back on: drawn once, from the seed, for the whole crossing. */
export function drawChase(seed) {
  const rng = new RNG(`${seed}|chase`);
  const stalked = rng.shuffle([...STALKED_STRETCHES]).slice(0, STALKED_COUNT).sort((a, b) => a - b);
  return { stalked, told: false };
}

function mark(map, cell, n) {
  const t = map.tiles[cell];
  if (t === T.FLOOR || t === T.RUBBLE) map.tracks[cell] = 1 + (n & 1);
}

/** Prints along part of a trail, in runs: the wind has taken the rest. */
function layTracks(map, trail, from, to, rng) {
  let i = from;
  while (i <= to) {
    const run = rng.int(4, 8);
    for (let k = 0; k < run && i <= to; k++, i++) mark(map, trail[i], i);
    i += rng.int(2, 5);
  }
}

/**
 * Sets him up for the stretch the game has just entered: lays his tracks in `game.map.tracks`
 * and fills in `game.stalker`. `level` is what the generator returned.
 */
export function setupStalker(game, level) {
  const { map, stretch } = game;
  const trail = level.trail || [];
  const rng = new RNG(`${game.seed}|stretch ${stretch}|chase`);
  map.tracks = new Uint8Array(map.w * map.h);
  game.stalker = null;

  if (stretch >= LAST_STRETCH) {
    // He is waiting at the door, and his tracks go straight to it.
    layTracks(map, trail, 1, trail.length - 1, rng);
    return;
  }
  if (game.chase.stalked.includes(stretch)) {
    game.stalker = { mode: 'behind', here: false, done: false, seen: false, x: 0, y: 0, timer: rng.int(40, 60), beat: 0, stuck: 0, warned: false, waited: false };
    return;
  }

  // Ahead of you. trail[0] is the way in, trail[n - 1] the way on.
  const n = trail.length;
  const gone = { mode: 'ahead', here: false, done: true, seen: false, x: 0, y: 0, wait: 0, steps: 0, first: -1, stuck: 0 };
  if (n < 6) {
    layTracks(map, trail, 1, n - 2, rng);
    game.stalker = gone;
    return;
  }
  const least = Math.min(12, n - 2);
  let stop = Math.max(least, Math.min(n - 2, Math.round(n * (0.5 + rng.float() * 0.2))));
  // Not on your own square either: a fall through the crust can land you anywhere along his trail.
  const you = game.player.y * map.w + game.player.x;
  const fits = (k) => trail[k] !== you && map.tiles[trail[k]] === T.FLOOR && !game.monsterAt(trail[k] % map.w, (trail[k] / map.w) | 0);
  while (stop < n - 2 && !fits(stop)) stop++;
  while (stop > least && !fits(stop)) stop--;
  if (!fits(stop)) {
    layTracks(map, trail, 1, n - 2, rng);
    game.stalker = gone;
    return;
  }
  layTracks(map, trail, 1, stop - 1, rng);
  const x = trail[stop] % map.w;
  const y = (trail[stop] / map.w) | 0;
  game.stalker = { mode: 'ahead', here: true, done: false, seen: false, x, y, wait: 1, steps: stop, first: stop, stuck: 0 };
  game.items.push({ kind: 'oil', x, y, qty: 1, gift: true });
}

/** Is he standing on this square right now? */
export function stalkerAt(game, x, y) {
  const s = game.stalker;
  return !!s && s.here && s.x === x && s.y === y;
}

/** Called whenever your field of view changes: the first sight of him on a stretch is news. */
export function noticeStalker(game) {
  const s = game.stalker;
  if (!s || !s.here || s.seen || !game.isVisible(s.x, s.y)) return;
  s.seen = true;
  game.interrupt = true;
  if (s.mode === 'ahead') game.log(CHASE.sighting[game.stretch % CHASE.sighting.length], 'lore');
  else game.log(CHASE.seen, 'bad');
}

/** Can he take this step? He walks like anyone: no walls, no squeezing between two corners. */
function stepper(game, s, { avoidYou }) {
  const p = game.player;
  return (nx, ny, dx, dy) => {
    if (!TILES[game.tileAt(nx, ny)].pass) return false;
    if (dx !== 0 && dy !== 0 && !TILES[game.tileAt(s.x + dx, s.y)].pass && !TILES[game.tileAt(s.x, s.y + dy)].pass) return false;
    if (avoidYou && nx === p.x && ny === p.y) return false;
    return !game.monsterAt(nx, ny);
  };
}

function vanish(s) {
  s.here = false;
  s.done = true;
}

/** His prints from where he stands to the way on, for when he has gone on unseen. */
function trailOn(game, s, field) {
  const { map } = game;
  let x = s.x;
  let y = s.y;
  const free = (nx, ny, dx, dy) => TILES[game.tileAt(nx, ny)].pass
    && !(dx !== 0 && dy !== 0 && !TILES[game.tileAt(x + dx, y)].pass && !TILES[game.tileAt(x, y + dy)].pass);
  for (let k = 0; k < 400 && field[y * map.w + x] > 0; k++) {
    if (k % 9 < 6) mark(map, y * map.w + x, s.steps + k);
    const step = stepDown(field, map.w, map.h, x, y, free);
    if (!step) break;
    x += step[0];
    y += step[1];
  }
}

function walkAhead(game, s) {
  if (!s.here) return;
  if (!s.seen) {
    // He waits until you have seen him. But if you get past him without looking,
    // then he was never still there: he went on before you came.
    const { map, player: p } = game;
    const field = game.exitField();
    if (!field) return;
    const mine = field[p.y * map.w + p.x];
    const his = field[s.y * map.w + s.x];
    if (mine >= 0 && his >= 0 && mine <= his) {
      trailOn(game, s, field);
      vanish(s);
    }
    return;
  }
  if (s.wait > 0) {
    s.wait--;
    return;
  }
  const { map } = game;
  const field = game.exitField();
  if (!field || field[s.y * map.w + s.x] < 0) return vanish(s);
  const step = stepDown(field, map.w, map.h, s.x, s.y, stepper(game, s, { avoidYou: true }));
  if (!step) {
    // Something is in his way. He is patient, up to a point.
    if (++s.stuck > 8) vanish(s);
    return;
  }
  s.stuck = 0;
  const nx = s.x + step[0];
  const ny = s.y + step[1];
  const i = ny * map.w + nx;
  if (map.tiles[i] === T.DOOR) {
    map.tiles[i] = T.DOOR_OPEN;
    game.terrainChanged();
    return;
  }
  const from = s.y * map.w + s.x;
  const first = s.steps === s.first;
  mark(map, from, s.steps++);
  if (first && game.isVisible(s.x, s.y) && game.itemsAt(s.x, s.y).some((it) => it.gift)) game.log(CHASE.walkedOn, 'lore');
  s.x = nx;
  s.y = ny;
  if (field[i] === 0) {
    if (game.isVisible(nx, ny)) game.log(CHASE.gone, 'lore');
    vanish(s);
  }
}

function freeSpotNear(game, x, y) {
  const p = game.player;
  for (let r = 0; r <= 2; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (!TILES[game.tileAt(nx, ny)].pass || game.tileAt(nx, ny) === T.DOOR) continue;
        if ((nx === p.x && ny === p.y) || game.monsterAt(nx, ny)) continue;
        return [nx, ny];
      }
    }
  }
  return null;
}

function snuff(game, s) {
  const p = game.player;
  vanish(s);
  game.interrupt = true;
  if (game.has('lighter')) {
    game.log(CHASE.lighter, 'lore');
    return;
  }
  p.doused = Math.max(p.doused, SNUFF_TURNS);
  // He tips the lamp out and helps himself to a can, so that letting him catch you is never free.
  // Another can from the belt fills the lamp again, but the wick stays wet for a while.
  p.oil = 0;
  p.aim = false;
  game.stats.snuffed = (game.stats.snuffed || 0) + 1;
  game.fx.push({ type: 'snuff', x: p.x, y: p.y });
  game.log(CHASE.caught, 'bad');
  if (p.belt.oil > 0) {
    p.belt.oil--;
    game.log(CHASE.tookCan, 'bad');
  }
}

function comeBehind(game, s) {
  const { map, player: p } = game;
  if (!s.here) {
    if (--s.timer > 0) return;
    const [ex, ey] = game.entry;
    // He does not walk in under your eyes if he can help it.
    const watched = game.isVisible(ex, ey) || cheb(p.x, p.y, ex, ey) <= 6;
    if (watched && s.timer > -40) return;
    const spot = freeSpotNear(game, ex, ey);
    if (!spot) return;
    [s.x, s.y] = spot;
    s.here = true;
    game.interrupt = true;
    game.log(CHASE.behind, 'bad');
    return;
  }
  // Within reach of the pole. You get the one turn it takes him to raise it.
  if (cheb(p.x, p.y, s.x, s.y) <= 1) return snuff(game, s);
  s.beat = (s.beat + 1) % PACE;
  if (s.beat !== 0) return;

  const field = game.walkField();
  const step = stepDown(field, map.w, map.h, s.x, s.y, stepper(game, s, { avoidYou: true }));
  if (!step) {
    // No ground he will walk on leads to you. He gives it a while, then lets you go.
    if (++s.stuck > 20) {
      vanish(s);
      game.log(CHASE.escaped, 'good');
    }
    return;
  }
  const nx = s.x + step[0];
  const ny = s.y + step[1];
  const i = ny * map.w + nx;
  if (map.ward[i] > 0) {
    if (!s.waited && game.isVisible(s.x, s.y)) game.log(CHASE.ward, 'good');
    s.waited = true;
    return;
  }
  s.waited = false;
  s.stuck = 0;
  if (map.tiles[i] === T.DOOR) {
    map.tiles[i] = T.DOOR_OPEN;
    game.terrainChanged();
    return;
  }
  s.x = nx;
  s.y = ny;
  if (!s.warned && field[i] >= 0 && field[i] <= 6) {
    s.warned = true;
    game.interrupt = true;
    game.log(CHASE.near, 'bad');
  }
}

/** His move, once for every turn of yours. */
export function stalkerTurn(game) {
  const s = game.stalker;
  if (!s || s.done) return;
  if (s.mode === 'ahead') walkAhead(game, s);
  else comeBehind(game, s);
}

/** Leaving a stretch with him at your back: worth a line. */
export function stalkerLeftBehind(game) {
  const s = game.stalker;
  return !!s && s.mode === 'behind' && s.here && !s.done;
}

/**
 * Where he is relative to you, for the picture of the horizon:
 * null (nowhere to be seen) or { side: 'ahead' | 'behind', gap } with gap from 0 (at your heels) to 1 (far).
 */
export function stalkerView(game) {
  if (game.stretch >= LAST_STRETCH) return null;
  const s = game.stalker;
  const { map, player: p } = game;
  if (!s) return game.chase.stalked.includes(game.stretch) ? null : { side: 'ahead', gap: 1 };
  if (s.mode === 'ahead') {
    if (!s.here) return { side: 'ahead', gap: 1 };
    const field = game.exitField();
    const mine = field ? field[p.y * map.w + p.x] : -1;
    const his = field ? field[s.y * map.w + s.x] : -1;
    const lead = mine >= 0 && his >= 0 ? mine - his : 30;
    return { side: 'ahead', gap: Math.max(0.1, Math.min(0.9, lead / 45)) };
  }
  if (!s.here) return null;
  const d = game.walkField()[s.y * map.w + s.x];
  return { side: 'behind', gap: Math.max(0, Math.min(1, ((d < 0 ? 40 : d) - 1) / 40)) };
}

/** What a look at him tells you. */
export function describeStalker(game) {
  return game.stalker && game.stalker.mode === 'behind' ? CHASE.lookBehind : CHASE.lookAhead;
}
