// Geração procedural dos níveis. Cada nível é função pura de (semente, descida).
import { RNG } from '../core/rng.js';
import { distanceField } from '../core/path.js';
import { euclid } from '../core/grid.js';
import { T, TILES, isHazard } from '../data/tiles.js';
import { DEPTHS } from '../data/biomes.js';

export const MAP_W = 60;
export const MAP_H = 36;
const W = MAP_W;
const H = MAP_H;

const isBorder = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;

/** Casa transitável e segura: é por onde o jogo garante um caminho até a descida. */
function safeAt(tiles) {
  return (i) => TILES[tiles[i]].pass && !isHazard(tiles[i]);
}

// ---------------------------------------------------------------------------
// Blocos de construção

/** Autômato celular clássico de cavernas. Devolve 1 = rocha, 0 = vão. */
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
        // Nas primeiras rodadas, vãos grandes demais ganham pilares.
        const lonely = it < tighten && count(grid, x, y, 2) <= 2;
        next[y * W + x] = near >= 5 || lonely ? 1 : 0;
      }
    }
    grid = next;
  }
  return grid;
}

/** Andarilho bêbado: abre um túnel torto a partir de um vão qualquer. */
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

/** Mantém só a maior região de vãos ligada por lados; devolve o tamanho dela. */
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

/** Espalha manchas de um terreno sobre o chão livre. */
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
// Regiões

function genCoast(rng) {
  const grid = cellular(rng, 0.41, 5, 0);
  keepLargest(grid);
  const tiles = toTiles(grid);
  blobs(tiles, rng, T.KELP, rng.int(7, 11), [3, 9]);
  blobs(tiles, rng, T.WATER, rng.int(3, 5), [3, 8]);
  scatter(tiles, rng, T.RUBBLE, 0.012);
  return { tiles };
}

function genSalar(rng) {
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

  // Árvore geradora mínima pelos centros, mais alguns laços para dar rotas alternativas.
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

  // Portas: onde um corredor fura a parede de um cômodo, entre dois trechos de parede.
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

  // Barris de pólvora encostados nas paredes, longe das entradas.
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
  // Abismos: trechos de rocha viram vazio, e dá para ver (e atirar) por cima deles.
  const mask = cellular(rng, 0.5, 4, 0);
  for (let i = 0; i < W * H; i++) {
    if (tiles[i] === T.WALL && !mask[i]) tiles[i] = T.CHASM;
  }
  blobs(tiles, rng, T.WATER, rng.int(3, 5), [3, 7]);
  scatter(tiles, rng, T.RUBBLE, 0.01);
  return { tiles };
}

export const ARENA_RADIUS = 13;

function genDrain() {
  const tiles = new Uint8Array(W * H).fill(T.BEDROCK);
  const cx = W >> 1;
  const cy = H >> 1;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (euclid(x, y, cx, cy) <= ARENA_RADIUS + 0.5) tiles[y * W + x] = T.FLOOR;
    }
  }
  // Seis pilares em volta do centro dão cobertura contra o rifle.
  for (let k = 0; k < 6; k++) {
    const angle = (Math.PI / 3) * k + Math.PI / 6;
    const px = Math.round(cx + Math.cos(angle) * 7);
    const py = Math.round(cy + Math.sin(angle) * 7);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) tiles[(py + dy) * W + px + dx] = T.WALL;
  }
  tiles[cy * W + cx] = T.BEACON;
  return {
    tiles,
    start: [cx, cy + ARENA_RADIUS - 1],
    exit: null,
    bossAt: [cx, cy + 2],
    center: [cx, cy],
  };
}

/** Sala simples, usada só se todas as tentativas de um nível falharem. */
function genFallback() {
  const tiles = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) tiles[y * W + x] = isBorder(x, y) ? T.BEDROCK : T.FLOOR;
  }
  return { tiles, start: [3, H >> 1], exit: [W - 4, H >> 1] };
}

// ---------------------------------------------------------------------------
// Entrada, descida e validação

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
    // Descida fixa (sala do chefe): a entrada fica o mais longe possível dela.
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

const GENERATORS = {
  costa: (rng) => genCoast(rng),
  salar: (rng) => genSalar(rng),
  navios: (rng, boss) => genShips(rng, boss),
  recife: (rng) => genReef(rng),
  fossa: (rng) => genTrench(rng),
  ralo: () => genDrain(),
};

/**
 * Gera o nível de uma descida.
 * @returns {{w:number, h:number, tiles:Uint8Array, start:number[], exit:number[]|null,
 *   reach:Int16Array, biome:string, depth:number, rooms?:object[], bossAt?:number[],
 *   bossRoom?:object, center?:number[], rng:RNG}}
 */
export function generateLevel(seed, depth) {
  const info = DEPTHS[depth];
  for (let attempt = 0; attempt < 30; attempt++) {
    const rng = new RNG(`${seed}|descida ${depth}|tentativa ${attempt}`);
    const level = GENERATORS[info.biome](rng, info.boss === 'capitao');
    if (!placeEnds(level, rng)) continue;
    if (!validate(level, info.biome === 'ralo' ? 100 : 320)) continue;
    if (level.exit) level.tiles[level.exit[1] * W + level.exit[0]] = T.STAIRS;
    return { ...level, w: W, h: H, biome: info.biome, depth, rng };
  }
  const rng = new RNG(`${seed}|descida ${depth}|reserva`);
  const level = genFallback();
  validate(level, 1);
  level.tiles[level.exit[1] * W + level.exit[0]] = T.STAIRS;
  return { ...level, w: W, h: H, biome: info.biome, depth, rng };
}

/** Desenha o nível em texto, para testes e depuração. */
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
