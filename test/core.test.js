// The core: the dice, grid geometry, field of view and distance maps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG, randomSeed } from '../src/core/rng.js';
import { cheb, line, lineThrough } from '../src/core/grid.js';
import { computeFov, hasLos } from '../src/core/fov.js';
import { distanceField, stepDown, stepUp } from '../src/core/path.js';

/** Builds a grid from rows of text: '#' is an obstacle. */
function grid(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const wall = (x, y) => x < 0 || y < 0 || x >= w || y >= h || rows[y][x] === '#';
  const find = (ch) => {
    for (let y = 0; y < h; y++) {
      const x = rows[y].indexOf(ch);
      if (x >= 0) return [x, y];
    }
    return null;
  };
  return { w, h, wall, find, pass: (i) => !wall(i % w, (i / w) | 0) };
}

test('dice: the same seed repeats the same sequence', () => {
  const a = new RNG('tide-bone-417');
  const b = new RNG('tide-bone-417');
  const c = new RNG('tide-bone-418');
  const seqA = Array.from({ length: 50 }, () => a.float());
  const seqB = Array.from({ length: 50 }, () => b.float());
  const seqC = Array.from({ length: 50 }, () => c.float());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test('dice: a saved state carries on from where it stopped', () => {
  const a = new RNG('lamp');
  for (let i = 0; i < 37; i++) a.float();
  const b = new RNG(a.state);
  assert.deepEqual(
    Array.from({ length: 20 }, () => a.int(0, 1000)),
    Array.from({ length: 20 }, () => b.int(0, 1000)),
  );
});

test('dice: integers stay inside the range, both ends included', () => {
  const rng = new RNG('ends');
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const n = rng.int(3, 7);
    assert.ok(Number.isInteger(n) && n >= 3 && n <= 7);
    seen.add(n);
  }
  assert.deepEqual([...seen].sort(), [3, 4, 5, 6, 7]);
  assert.equal(rng.roll([4, 4]), 4);
});

test('dice: a shuffle neither loses nor repeats anything', () => {
  const rng = new RNG('deck');
  const cards = Array.from({ length: 40 }, (_, i) => i);
  const shuffled = rng.shuffle([...cards]);
  assert.notDeepEqual(shuffled, cards);
  assert.deepEqual([...shuffled].sort((x, y) => x - y), cards);
});

test('dice: a weight of zero never comes up, and the weights are respected', () => {
  const rng = new RNG('weights');
  const table = [{ id: 'never', w: 0 }, { id: 'rare', w: 1 }, { id: 'common', w: 9 }];
  const count = { never: 0, rare: 0, common: 0 };
  for (let i = 0; i < 5000; i++) count[rng.weighted(table).id]++;
  assert.equal(count.never, 0);
  assert.ok(count.common > count.rare * 5, `common ${count.common}, rare ${count.rare}`);
});

test('dice: a drawn seed is easy to say aloud', () => {
  for (let i = 0; i < 50; i++) assert.match(randomSeed(), /^[a-z]+-[a-z]+-\d{3}$/);
});

test('grid: a line reaches its destination one step at a time', () => {
  const rng = new RNG('lines');
  for (let k = 0; k < 300; k++) {
    const [x0, y0, x1, y1] = [rng.int(0, 30), rng.int(0, 30), rng.int(0, 30), rng.int(0, 30)];
    const pts = line(x0, y0, x1, y1);
    assert.equal(pts.length, cheb(x0, y0, x1, y1));
    let [px, py] = [x0, y0];
    for (const [x, y] of pts) {
      assert.equal(cheb(px, py, x, y), 1);
      [px, py] = [x, y];
    }
    if (pts.length) assert.deepEqual(pts[pts.length - 1], [x1, y1]);
  }
});

test('grid: a line that carries on passes through the target and has the length asked for', () => {
  const pts = lineThrough(5, 5, 7, 6, 8);
  assert.equal(pts.length, 8);
  assert.ok(pts.some(([x, y]) => x === 7 && y === 6));
  assert.deepEqual(lineThrough(5, 5, 5, 5, 8), []);
  // A target farther than the reach: the line stops at the reach.
  assert.equal(lineThrough(0, 0, 20, 0, 6).length, 6);
});

test('sight: in an empty room you see a disc the size of the radius', () => {
  const w = 21;
  const h = 21;
  const out = new Uint8Array(w * h);
  computeFov(w, h, 10, 10, 5, () => false, out);
  assert.equal(out[10 * w + 10], 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d2 = (x - 10) ** 2 + (y - 10) ** 2;
      if (d2 <= 25) assert.equal(out[y * w + x], 1, `(${x},${y}) should be in sight`);
      if (d2 > 30.25) assert.equal(out[y * w + x], 0, `(${x},${y}) is too far away`);
    }
  }
});

test('sight: a wall hides what is behind it, but shows itself', () => {
  const g = grid([
    '.........',
    '.........',
    '....#....',
    '....@....',
    '.........',
  ]);
  const out = new Uint8Array(g.w * g.h);
  const [x, y] = g.find('@');
  computeFov(g.w, g.h, x, y, 8, g.wall, out);
  assert.equal(out[2 * g.w + 4], 1, 'the wall is seen');
  assert.equal(out[1 * g.w + 4], 0, 'what is behind it is not');
  assert.equal(out[0 * g.w + 4], 0);
  assert.equal(out[3 * g.w + 0], 1, 'the corridor beside you is');
});

test('sight: off the map nothing breaks and nothing is marked', () => {
  const out = new Uint8Array(25).fill(1);
  computeFov(5, 5, -3, 9, 4, () => false, out);
  assert.equal(out.reduce((s, v) => s + v, 0), 0);
});

test('sight: line of sight holds the same in both directions', () => {
  const rng = new RNG('symmetry');
  const w = 24;
  const h = 16;
  const walls = new Uint8Array(w * h);
  for (let i = 0; i < walls.length; i++) walls[i] = rng.chance(0.18) ? 1 : 0;
  const opaque = (x, y) => walls[y * w + x] === 1;
  let seen = 0;
  for (let k = 0; k < 1500; k++) {
    const [x0, y0, x1, y1] = [rng.int(0, w - 1), rng.int(0, h - 1), rng.int(0, w - 1), rng.int(0, h - 1)];
    const there = hasLos(x0, y0, x1, y1, opaque);
    assert.equal(there, hasLos(x1, y1, x0, y0, opaque));
    if (there) seen++;
  }
  assert.ok(seen > 100 && seen < 1400, `lopsided sample: ${seen}`);
});

test('paths: distances go around a wall', () => {
  const g = grid([
    '.......',
    '.###...',
    '.#A#...',
    '.#.#...',
    '.#.....',
    '....B..',
  ]);
  const [ax, ay] = g.find('A');
  const [bx, by] = g.find('B');
  const dist = distanceField(g.w, g.h, [ay * g.w + ax], g.pass);
  assert.equal(dist[ay * g.w + ax], 0);
  assert.equal(dist[3 * g.w + 2], 1);
  assert.equal(dist[4 * g.w + 2], 2);
  assert.equal(dist[4 * g.w + 3], 2, 'a corner is cut diagonally when one of its sides is free');
  assert.equal(dist[by * g.w + bx], 3);
  assert.equal(dist[1 * g.w + 1], -1, 'a wall cannot be reached');
  // The top left corner is only reached by going round underneath.
  assert.equal(dist[0], 8);
});

test('paths: no slipping diagonally between two obstacles', () => {
  const g = grid([
    'A#.',
    '#..',
    '...',
  ]);
  const dist = distanceField(g.w, g.h, [0], g.pass);
  assert.equal(dist[1 * g.w + 1], -1);
  assert.equal(dist[2 * g.w + 2], -1);
  // With one of the sides free, the diagonal is allowed.
  const open = grid([
    'A..',
    '#..',
    '...',
  ]);
  assert.equal(distanceField(open.w, open.h, [0], open.pass)[1 * open.w + 1], 1);
});

test('paths: a square avoided by choice does not close the diagonal; a wall does', () => {
  // '^' is ground you would rather not step on: it stays off the path, but it is no wall corner.
  const rows = [
    'A^.',
    '^..',
    '..#',
  ];
  const g = grid(rows);
  const avoid = (i) => g.pass(i) && rows[(i / g.w) | 0][i % g.w] !== '^';
  const strict = distanceField(g.w, g.h, [0], avoid);
  assert.equal(strict[1 * g.w + 1], -1, 'unless told what a wall is, the avoided square counts as an obstacle');
  const dist = distanceField(g.w, g.h, [0], avoid, undefined, g.pass);
  assert.equal(dist[1 * g.w + 1], 1, 'the diagonal past the avoided squares is allowed');
  assert.equal(dist[1], -1, 'and they are still not stepped on');
  assert.equal(dist[1 * g.w + 0], -1);
  assert.equal(dist[2 * g.w + 0], 2);
  // Between two walls nothing changes.
  const walls = grid([
    'A#.',
    '#..',
    '...',
  ]);
  assert.equal(distanceField(walls.w, walls.h, [0], walls.pass, undefined, walls.pass)[1 * walls.w + 1], -1);
});

test('paths: the step limit cuts the search short', () => {
  const g = grid(['..........']);
  const dist = distanceField(g.w, g.h, [0], g.pass, 4);
  assert.equal(dist[4], 4);
  assert.equal(dist[5], -1);
});

test('paths: going down the distance map leads to the source by the shortest way', () => {
  const rng = new RNG('maze');
  const w = 30;
  const h = 20;
  const walls = new Uint8Array(w * h);
  for (let i = 0; i < walls.length; i++) walls[i] = rng.chance(0.25) ? 1 : 0;
  walls[0] = 0;
  const pass = (i) => walls[i] === 0;
  const dist = distanceField(w, h, [0], pass);
  // The same rule as for anything that walks: no diagonal squeezed between two obstacles.
  const canStep = (x, y, dx, dy) => pass(y * w + x) && !(dx && dy && !pass((y - dy) * w + x) && !pass(y * w + x - dx));
  let walked = 0;
  for (let i = 0; i < w * h; i++) {
    if (dist[i] <= 0) continue;
    let [x, y] = [i % w, (i / w) | 0];
    for (let steps = dist[i]; steps > 0; steps--) {
      const dir = stepDown(dist, w, h, x, y, canStep, rng);
      assert.ok(dir, `no step from (${x},${y})`);
      x += dir[0];
      y += dir[1];
      assert.equal(dist[y * w + x], steps - 1);
    }
    assert.equal(y * w + x, 0);
    walked++;
  }
  assert.ok(walked > 100, `the maze is too closed: ${walked}`);
});

test('paths: at the source there is nowhere to go down to; going up moves away', () => {
  const g = grid([
    '.....',
    '.....',
    '.....',
  ]);
  const dist = distanceField(g.w, g.h, [1 * g.w + 0], g.pass);
  const any = () => true;
  assert.equal(stepDown(dist, g.w, g.h, 0, 1, any), null);
  const up = stepUp(dist, g.w, g.h, 1, 1, any);
  assert.ok(up);
  assert.ok(dist[(1 + up[1]) * g.w + 1 + up[0]] > dist[1 * g.w + 1]);
  assert.equal(stepUp(dist, g.w, g.h, 4, 1, any), null, 'already as far away as it gets');
});
