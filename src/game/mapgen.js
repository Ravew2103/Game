// Procedural generation of the stretches. Each one is a pure function of (seed, stretch).
import { RNG } from '../core/rng.js';
import { distanceField } from '../core/path.js';
import { euclid } from '../core/grid.js';
import { T, TILES, isHazard } from '../data/tiles.js';
import { STRETCHES, LOW_LIGHT_SQUARES } from '../data/biomes.js';
import { JUNK_COUNT } from '../data/junk.js';

export const MAP_W = 60;
export const MAP_H = 36;
const W = MAP_W;
const H = MAP_H;

const isBorder = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;

/** A square you can walk on safely: the game guarantees a path of these to the way on. */
function safeAt(tiles) {
  return (i) => TILES[tiles[i]].pass && !isHazard(tiles[i]);
}

// ---------------------------------------------------------------------------
// Building blocks

/** The classic cave cellular automaton. Returns 1 = rock, 0 = open. */
function cellular(rng, fill, iterations, tighten) {
  let grid = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      grid[y * W + x] = isBorder(x, y) || rng.chance(fill) ? 1 : 0;
    }
  }
  const count = (g, x, y, r) => {
    let n = 0;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || g[ny * W + nx]) n++;
      }
    }
    return n;
  };
  for (let it = 0; it < iterations; it++) {
    const next = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (isBorder(x, y)) {
          next[y * W + x] = 1;
          continue;
        }
        const near = count(grid, x, y, 1);
        // In the first rounds, openings that are too wide grow pillars.
        const lonely = it < tighten && count(grid, x, y, 2) <= 2;
        next[y * W + x] = near >= 5 || lonely ? 1 : 0;
      }
    }
    grid = next;
  }
  return grid;
}

/** Drunkard's walk: digs a crooked tunnel starting from any open square. */
function drunkard(grid, rng, steps) {
  let x = 0;
  let y = 0;
  for (let tries = 0; tries < 200; tries++) {
    x = rng.int(2, W - 3);
    y = rng.int(2, H - 3);
    if (!grid[y * W + x]) break;
  }
  for (let i = 0; i < steps; i++) {
    grid[y * W + x] = 0;
    const d = rng.int(0, 3);
    const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0);
    const ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
    if (nx > 1 && ny > 1 && nx < W - 2 && ny < H - 2) {
      x = nx;
      y = ny;
    }
  }
}

/** Keeps only the largest open region joined by its sides; returns its size. */
function keepLargest(grid) {
  const label = new Int32Array(W * H);
  const sizes = [0];
  const stack = [];
  for (let i = 0; i < W * H; i++) {
    if (grid[i] || label[i]) continue;
    const id = sizes.length;
    let size = 0;
    label[i] = id;
    stack.push(i);
    while (stack.length) {
      const cur = stack.pop();
      size++;
      const x = cur % W;
      const y = (cur / W) | 0;
      for (const n of [x > 0 ? cur - 1 : -1, x < W - 1 ? cur + 1 : -1, y > 0 ? cur - W : -1, y < H - 1 ? cur + W : -1]) {
        if (n >= 0 && !grid[n] && !label[n]) {
          label[n] = id;
          stack.push(n);
        }
      }
    }
    sizes.push(size);
  }
  let best = 0;
  for (let id = 1; id < sizes.length; id++) if (sizes[id] > sizes[best]) best = id;
  for (let i = 0; i < W * H; i++) if (!grid[i] && label[i] !== best) grid[i] = 1;
  return sizes[best];
}

function toTiles(grid) {
  const tiles = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      tiles[i] = isBorder(x, y) ? T.BEDROCK : grid[i] ? T.WALL : T.FLOOR;
    }
  }
  return tiles;
}

/** Spreads patches of one terrain over bare ground. */
function blobs(tiles, rng, type, count, sizeRange) {
  for (let b = 0; b < count; b++) {
    let seed = -1;
    for (let tries = 0; tries < 60 && seed < 0; tries++) {
      const i = rng.int(W + 1, W * H - W - 2);
      if (tiles[i] === T.FLOOR) seed = i;
    }
    if (seed < 0) continue;
    const cells = [seed];
    tiles[seed] = type;
    const size = rng.roll(sizeRange);
    for (let tries = 0; cells.length < size && tries < size * 8; tries++) {
      const from = rng.pick(cells);
      const next = from + rng.pick([1, -1, W, -W]);
      if (tiles[next] === T.FLOOR) {
        tiles[next] = type;
        cells.push(next);
      }
    }
  }
}

function scatter(tiles, rng, type, density) {
  for (let i = 0; i < W * H; i++) {
    if (tiles[i] === T.FLOOR && rng.chance(density)) tiles[i] = type;
  }
}

// ---------------------------------------------------------------------------
// Regions

function genShore(rng) {
  const grid = cellular(rng, 0.41, 5, 0);
  keepLargest(grid);
  const tiles = toTiles(grid);
  blobs(tiles, rng, T.KELP, rng.int(7, 11), [3, 9]);
  blobs(tiles, rng, T.WATER, rng.int(3, 5), [3, 8]);
  scatter(tiles, rng, T.RUBBLE, 0.012);
  return { tiles };
}

function genFlats(rng) {
  const grid = cellular(rng, 0.33, 4, 0);
  keepLargest(grid);
  const tiles = toTiles(grid);
  blobs(tiles, rng, T.WALL, rng.int(14, 20), [1, 5]);
  blobs(tiles, rng, T.CRUST, rng.int(6, 9), [2, 5]);
  blobs(tiles, rng, T.WATER, rng.int(2, 4), [3, 7]);
  return { tiles };
}

function genShips(rng, boss) {
  const tiles = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) tiles[y * W + x] = isBorder(x, y) ? T.BEDROCK : T.WALL;
  }
  const rooms = [];
  const apart = (r) =>
    rooms.every((o) => r.x + r.w + 1 < o.x || o.x + o.w + 1 < r.x || r.y + r.h + 1 < o.y || o.y + o.h + 1 < r.y);
  if (boss) rooms.push({ x: W - 17, y: rng.int(4, H - 14), w: 13, h: 9, boss: true });
  for (let tries = 0; tries < 500 && rooms.length < 14; tries++) {
    const w = rng.int(4, 10);
    const h = rng.int(3, 7);
    const r = { x: rng.int(2, W - w - 3), y: rng.int(2, H - h - 3), w, h };
    if (apart(r)) rooms.push(r);
  }
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) tiles[y * W + x] = T.FLOOR;
    }
  }

  const center = (r) => [r.x + (r.w >> 1), r.y + (r.h >> 1)];
  const carve = (x, y) => {
    if (tiles[y * W + x] === T.WALL) tiles[y * W + x] = T.FLOOR;
  };
  const corridor = (a, b) => {
    const [ax, ay] = center(a);
    const [bx, by] = center(b);
    const horizontalFirst = rng.chance(0.5);
    const cornerX = horizontalFirst ? bx : ax;
    const cornerY = horizontalFirst ? ay : by;
    for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) carve(x, cornerY);
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) carve(cornerX, y);
  };

  // A minimum spanning tree over the room centres, plus a few loops for other ways round.
  const linked = [rooms[0]];
  const rest = rooms.slice(1);
  while (rest.length) {
    let best = null;
    for (const a of linked) {
      for (const b of rest) {
        const [ax, ay] = center(a);
        const [bx, by] = center(b);
        const d = Math.abs(ax - bx) + Math.abs(ay - by);
        if (!best || d < best.d) best = { a, b, d };
      }
    }
    corridor(best.a, best.b);
    linked.push(best.b);
    rest.splice(rest.indexOf(best.b), 1);
  }
  for (let i = 0; i < 3; i++) {
    const a = rng.pick(rooms);
    const b = rng.pick(rooms);
    if (a !== b && !a.boss && !b.boss) corridor(a, b);
  }

  // Doors: where a corridor breaks through a room's wall, between two pieces of wall.
  const isWall = (x, y) => tiles[y * W + x] === T.WALL || tiles[y * W + x] === T.BEDROCK;
  const ring = [];
  for (const r of rooms) {
    for (let x = r.x; x < r.x + r.w; x++) {
      ring.push([x, r.y - 1, true], [x, r.y + r.h, true]);
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      ring.push([r.x - 1, y, false], [r.x + r.w, y, false]);
    }
  }
  const openings = new Set();
  for (const [x, y, horizontal] of ring) {
    if (tiles[y * W + x] !== T.FLOOR) continue;
    openings.add(y * W + x);
    const framed = horizontal ? isWall(x - 1, y) && isWall(x + 1, y) : isWall(x, y - 1) && isWall(x, y + 1);
    if (framed && rng.chance(0.7)) tiles[y * W + x] = T.DOOR;
  }

  // Fuel drums against the walls, away from the ways in.
  const nearOpening = (i) => [i - 1, i + 1, i - W, i + W].some((n) => openings.has(n));
  for (const r of rooms) {
    if (!r.boss && !rng.chance(0.55)) continue;
    const n = r.boss ? 4 : rng.int(1, 3);
    for (let k = 0, tries = 0; k < n && tries < 30; tries++) {
      const onSide = rng.chance(0.5);
      const x = onSide ? rng.pick([r.x, r.x + r.w - 1]) : rng.int(r.x, r.x + r.w - 1);
      const y = onSide ? rng.int(r.y, r.y + r.h - 1) : rng.pick([r.y, r.y + r.h - 1]);
      const i = y * W + x;
      if (tiles[i] !== T.FLOOR || nearOpening(i)) continue;
      tiles[i] = T.BARREL;
      k++;
    }
  }
  scatter(tiles, rng, T.RUBBLE, 0.01);

  const level = { tiles, rooms };
  if (boss) {
    const r = rooms[0];
    const [cx, cy] = center(r);
    level.bossAt = [cx, cy];
    level.exit = [r.x + r.w - 2, cy];
    level.bossRoom = r;
  }
  return level;
}

function genReef(rng) {
  const grid = cellular(rng, 0.455, 4, 2);
  for (let i = 0; i < 5; i++) drunkard(grid, rng, rng.int(60, 120));
  keepLargest(grid);
  const tiles = toTiles(grid);
  blobs(tiles, rng, T.ANEMONE, rng.int(8, 12), [2, 6]);
  blobs(tiles, rng, T.KELP, rng.int(5, 8), [3, 8]);
  blobs(tiles, rng, T.WATER, rng.int(2, 4), [3, 6]);
  return { tiles };
}

function genTrench(rng) {
  const grid = cellular(rng, 0.47, 5, 3);
  for (let i = 0; i < 6; i++) drunkard(grid, rng, rng.int(80, 160));
  keepLargest(grid);
  const tiles = toTiles(grid);
  // Chasms: some of the rock becomes empty air, and you can see (and shoot) across it.
  const mask = cellular(rng, 0.5, 4, 0);
  for (let i = 0; i < W * H; i++) {
    if (tiles[i] === T.WALL && !mask[i]) tiles[i] = T.CHASM;
  }
  blobs(tiles, rng, T.WATER, rng.int(3, 5), [3, 7]);
  scatter(tiles, rng, T.RUBBLE, 0.01);
  return { tiles };
}

export const ARENA_RADIUS = 13;

function genBasin() {
  const tiles = new Uint8Array(W * H).fill(T.BEDROCK);
  const cx = W >> 1;
  const cy = H >> 1;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (euclid(x, y, cx, cy) <= ARENA_RADIUS + 0.5) tiles[y * W + x] = T.FLOOR;
    }
  }
  // Six pillars around the middle give cover from his revolver.
  for (let k = 0; k < 6; k++) {
    const angle = (Math.PI / 3) * k + Math.PI / 6;
    const px = Math.round(cx + Math.cos(angle) * 7);
    const py = Math.round(cy + Math.sin(angle) * 7);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) tiles[(py + dy) * W + px + dx] = T.WALL;
  }
  // The Low Light itself: its door, and the masonry around and above it.
  tiles[cy * W + cx] = T.BEACON;
  for (const [dx, dy] of LOW_LIGHT_SQUARES) tiles[(cy + dy) * W + cx + dx] = T.BEDROCK;
  return {
    tiles,
    start: [cx, cy + ARENA_RADIUS - 1],
    exit: null,
    bossAt: [cx, cy + 2],
    center: [cx, cy],
  };
}

/** A plain room, used only if every attempt at a stretch fails. */
function genFallback() {
  const tiles = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) tiles[y * W + x] = isBorder(x, y) ? T.BEDROCK : T.FLOOR;
  }
  return { tiles, start: [3, H >> 1], exit: [W - 4, H >> 1] };
}

// ---------------------------------------------------------------------------
// The way in, the way on, and checking that one leads to the other

function farthest(field, tiles) {
  let best = -1;
  let bestD = -1;
  for (let i = 0; i < field.length; i++) {
    if (tiles[i] === T.FLOOR && field[i] > bestD) {
      bestD = field[i];
      best = i;
    }
  }
  return best;
}

function placeEnds(level, rng) {
  const { tiles } = level;
  const safe = safeAt(tiles);
  const toXY = (i) => [i % W, (i / W) | 0];
  if (level.start !== undefined && level.exit !== undefined) return true;

  if (level.exit) {
    // A fixed way on (the boss's room): you come in as far from it as possible.
    const field = distanceField(W, H, [level.exit[1] * W + level.exit[0]], safe);
    const start = farthest(field, tiles);
    if (start < 0) return false;
    level.start = toXY(start);
    return true;
  }

  const floors = [];
  for (let i = 0; i < W * H; i++) if (tiles[i] === T.FLOOR) floors.push(i);
  if (floors.length < 200) return false;
  const start = farthest(distanceField(W, H, [rng.pick(floors)], safe), tiles);
  if (start < 0) return false;
  const field = distanceField(W, H, [start], safe);
  let max = 0;
  for (const i of floors) if (field[i] > max) max = field[i];
  const candidates = floors.filter((i) => field[i] >= max * 0.8);
  level.start = toXY(start);
  level.exit = toXY(rng.pick(candidates));
  return true;
}

/**
 * The crossing runs west to east, the way the road is drawn on the horizon. A stretch whose
 * way on came out west of its way in is turned over, left to right, with everything on it.
 */
export function faceEast(level) {
  const { tiles, start, exit } = level;
  if (!start || !exit || exit[0] >= start[0]) return;
  for (let y = 0; y < H; y++) tiles.subarray(y * W, (y + 1) * W).reverse();
  for (const point of [start, exit, level.bossAt, level.center]) if (point) point[0] = W - 1 - point[0];
  // `bossRoom` is one of the rooms, so it turns with them.
  for (const room of level.rooms || []) room.x = W - room.x - room.w;
}

function validate(level, minReach) {
  const { tiles, start, exit } = level;
  const field = distanceField(W, H, [start[1] * W + start[0]], safeAt(tiles));
  let reach = 0;
  for (let i = 0; i < field.length; i++) if (field[i] >= 0) reach++;
  if (reach < minReach) return false;
  if (exit && field[exit[1] * W + exit[0]] < 0) return false;
  if (level.bossAt && field[level.bossAt[1] * W + level.bossAt[0]] < 0) return false;
  level.reach = field;
  return true;
}

// ---------------------------------------------------------------------------
// What the old world left behind, and the path a walker ahead of you would have taken

/**
 * Strews wreckage over open ground. A piece only ever lands on bare ground with bare ground
 * all around it, and never near another piece, so it can be walked around on every side and
 * cannot cut anything off. Returns how many were placed.
 */
function strewJunk(level, rng, biome) {
  const { tiles, start, exit, bossRoom } = level;
  const [least, most] = JUNK_COUNT[biome] || [0, 0];
  const want = rng.int(least, most);
  if (want <= 0) return 0;
  const near = (p, x, y, r) => p && Math.abs(p[0] - x) <= r && Math.abs(p[1] - y) <= r;
  const open = [];
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      let bare = true;
      for (let dy = -1; dy <= 1 && bare; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (tiles[(y + dy) * W + x + dx] !== T.FLOOR) {
            bare = false;
            break;
          }
        }
      }
      if (!bare) continue;
      if (near(start, x, y, 2) || near(exit, x, y, 2) || near(level.bossAt, x, y, 2)) continue;
      if (bossRoom && x >= bossRoom.x && x < bossRoom.x + bossRoom.w && y >= bossRoom.y && y < bossRoom.y + bossRoom.h) continue;
      open.push(y * W + x);
    }
  }
  rng.shuffle(open);
  const placed = [];
  for (const i of open) {
    if (placed.length >= want) break;
    const x = i % W;
    const y = (i / W) | 0;
    // Two clear squares between any two pieces.
    if (placed.some((p) => Math.abs((p % W) - x) <= 2 && Math.abs(((p / W) | 0) - y) <= 2)) continue;
    tiles[i] = T.JUNK;
    placed.push(i);
  }
  return placed.length;
}

const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

/**
 * The safe path from the way in to `target`, as a list of square indices in walking order.
 * Empty if there is none. It follows `level.reach`, the distance map `validate` leaves behind.
 */
function trailTo(level, target) {
  const { tiles, reach } = level;
  if (!target) return [];
  const safe = safeAt(tiles);
  let i = target[1] * W + target[0];
  if (reach[i] < 0) return [];
  const path = [i];
  while (reach[i] > 0) {
    const x = i % W;
    const y = (i / W) | 0;
    let next = -1;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (reach[ni] !== reach[i] - 1) continue;
      if (dx !== 0 && dy !== 0 && !safe(y * W + nx) && !safe(ny * W + x)) continue;
      next = ni;
      break;
    }
    if (next < 0) return [];
    path.push(next);
    i = next;
  }
  return path.reverse();
}

const GENERATORS = {
  shore: (rng) => genShore(rng),
  flats: (rng) => genFlats(rng),
  wrecks: (rng, boss) => genShips(rng, boss),
  reef: (rng) => genReef(rng),
  trench: (rng) => genTrench(rng),
  basin: () => genBasin(),
};

function finish(level, seed, stretch, info, rng) {
  if (level.exit) level.tiles[level.exit[1] * W + level.exit[0]] = T.STAIRS;
  level.trail = trailTo(level, level.exit || level.bossAt);
  return { ...level, w: W, h: H, biome: info.biome, stretch, rng };
}

/**
 * Generates one stretch of the crossing.
 * @returns {{w:number, h:number, tiles:Uint8Array, start:number[], exit:number[]|null,
 *   reach:Int16Array, trail:number[], biome:string, stretch:number, rooms?:object[],
 *   bossAt?:number[], bossRoom?:object, center?:number[], rng:RNG}}
 */
export function generateLevel(seed, stretch) {
  const info = STRETCHES[stretch];
  for (let attempt = 0; attempt < 30; attempt++) {
    const rng = new RNG(`${seed}|stretch ${stretch}|attempt ${attempt}`);
    const level = GENERATORS[info.biome](rng, info.boss === 'captain');
    if (!placeEnds(level, rng)) continue;
    faceEast(level);
    const minReach = info.biome === 'basin' ? 100 : 320;
    if (!validate(level, minReach)) continue;
    // The wreckage has its own dice, so adding it never changes the lie of the land.
    strewJunk(level, new RNG(`${seed}|stretch ${stretch}|junk ${attempt}`), info.biome);
    if (!validate(level, minReach)) continue;
    return finish(level, seed, stretch, info, rng);
  }
  const rng = new RNG(`${seed}|stretch ${stretch}|fallback`);
  const level = genFallback();
  validate(level, 1);
  return finish(level, seed, stretch, info, rng);
}

/** Draws a stretch as text, for tests and debugging. */
export function levelToText(level) {
  const rows = [];
  for (let y = 0; y < level.h; y++) {
    let row = '';
    for (let x = 0; x < level.w; x++) {
      if (level.start[0] === x && level.start[1] === y) row += '@';
      else if (level.tiles[y * level.w + x] === T.CHASM) row += ':';
      else row += TILES[level.tiles[y * level.w + x]].glyph;
    }
    rows.push(row);
  }
  return rows.join('\n');
}
