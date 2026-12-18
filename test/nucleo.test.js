// O núcleo: sorteio, geometria da grade, campo de visão e mapas de distância.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG, randomSeed } from '../src/core/rng.js';
import { cheb, line, lineThrough } from '../src/core/grid.js';
import { computeFov, hasLos } from '../src/core/fov.js';
import { distanceField, stepDown, stepUp } from '../src/core/path.js';

/** Monta uma grade a partir de linhas de texto: '#' é obstáculo. */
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

test('sorteio: a mesma semente repete a mesma sequência', () => {
  const a = new RNG('mare-osso-417');
  const b = new RNG('mare-osso-417');
  const c = new RNG('mare-osso-418');
  const seqA = Array.from({ length: 50 }, () => a.float());
  const seqB = Array.from({ length: 50 }, () => b.float());
  const seqC = Array.from({ length: 50 }, () => c.float());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, seqC);
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

test('sorteio: o estado salvo continua de onde parou', () => {
  const a = new RNG('farol');
  for (let i = 0; i < 37; i++) a.float();
  const b = new RNG(a.state);
  assert.deepEqual(
    Array.from({ length: 20 }, () => a.int(0, 1000)),
    Array.from({ length: 20 }, () => b.int(0, 1000)),
  );
});

test('sorteio: inteiros dentro do intervalo, com as duas pontas', () => {
  const rng = new RNG('pontas');
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const n = rng.int(3, 7);
    assert.ok(Number.isInteger(n) && n >= 3 && n <= 7);
    seen.add(n);
  }
  assert.deepEqual([...seen].sort(), [3, 4, 5, 6, 7]);
  assert.equal(rng.roll([4, 4]), 4);
});

test('sorteio: embaralhar não perde nem repete nada', () => {
  const rng = new RNG('baralho');
  const cards = Array.from({ length: 40 }, (_, i) => i);
  const shuffled = rng.shuffle([...cards]);
  assert.notDeepEqual(shuffled, cards);
  assert.deepEqual([...shuffled].sort((x, y) => x - y), cards);
});

test('sorteio: peso zero nunca sai, e os pesos são respeitados', () => {
  const rng = new RNG('pesos');
  const table = [{ id: 'nunca', w: 0 }, { id: 'raro', w: 1 }, { id: 'comum', w: 9 }];
  const count = { nunca: 0, raro: 0, comum: 0 };
  for (let i = 0; i < 5000; i++) count[rng.weighted(table).id]++;
  assert.equal(count.nunca, 0);
  assert.ok(count.comum > count.raro * 5, `comum ${count.comum}, raro ${count.raro}`);
});

test('sorteio: a semente sorteada é fácil de ditar', () => {
  for (let i = 0; i < 50; i++) assert.match(randomSeed(), /^[a-z]+-[a-z]+-\d{3}$/);
});

test('grade: a linha chega ao destino, um passo por vez', () => {
  const rng = new RNG('linhas');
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

test('grade: a linha que segue adiante passa pelo alvo e tem o comprimento pedido', () => {
  const pts = lineThrough(5, 5, 7, 6, 8);
  assert.equal(pts.length, 8);
  assert.ok(pts.some(([x, y]) => x === 7 && y === 6));
  assert.deepEqual(lineThrough(5, 5, 5, 5, 8), []);
  // Um alvo mais distante que o alcance: a linha para no alcance.
  assert.equal(lineThrough(0, 0, 20, 0, 6).length, 6);
});

test('visão: numa sala vazia vê-se um disco do tamanho do raio', () => {
  const w = 21;
  const h = 21;
  const out = new Uint8Array(w * h);
  computeFov(w, h, 10, 10, 5, () => false, out);
  assert.equal(out[10 * w + 10], 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d2 = (x - 10) ** 2 + (y - 10) ** 2;
      if (d2 <= 25) assert.equal(out[y * w + x], 1, `(${x},${y}) devia estar à vista`);
      if (d2 > 30.25) assert.equal(out[y * w + x], 0, `(${x},${y}) está longe demais`);
    }
  }
});

test('visão: parede esconde o que está atrás dela, mas ela mesma aparece', () => {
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
  assert.equal(out[2 * g.w + 4], 1, 'a parede é vista');
  assert.equal(out[1 * g.w + 4], 0, 'atrás da parede, não');
  assert.equal(out[0 * g.w + 4], 0);
  assert.equal(out[3 * g.w + 0], 1, 'o corredor ao lado, sim');
});

test('visão: fora do mapa não quebra nem marca nada', () => {
  const out = new Uint8Array(25).fill(1);
  computeFov(5, 5, -3, 9, 4, () => false, out);
  assert.equal(out.reduce((s, v) => s + v, 0), 0);
});

test('visão: a linha de visão vale igual nos dois sentidos', () => {
  const rng = new RNG('simetria');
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
  assert.ok(seen > 100 && seen < 1400, `amostra desequilibrada: ${seen}`);
});

test('caminhos: as distâncias contornam a parede', () => {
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
  assert.equal(dist[4 * g.w + 3], 2, 'a quina se corta na diagonal quando um dos lados está livre');
  assert.equal(dist[by * g.w + bx], 3);
  assert.equal(dist[1 * g.w + 1], -1, 'parede é inalcançável');
  // O canto de cima à esquerda só se alcança dando a volta por baixo.
  assert.equal(dist[0], 8);
});

test('caminhos: não se passa na diagonal entre dois obstáculos', () => {
  const g = grid([
    'A#.',
    '#..',
    '...',
  ]);
  const dist = distanceField(g.w, g.h, [0], g.pass);
  assert.equal(dist[1 * g.w + 1], -1);
  assert.equal(dist[2 * g.w + 2], -1);
  // Com um dos lados livre, a diagonal vale.
  const open = grid([
    'A..',
    '#..',
    '...',
  ]);
  assert.equal(distanceField(open.w, open.h, [0], open.pass)[1 * open.w + 1], 1);
});

test('caminhos: casa evitada por escolha não fecha a diagonal; parede fecha', () => {
  // '^' é chão onde não se quer pisar: fica fora do caminho, mas não é quina de parede.
  const rows = [
    'A^.',
    '^..',
    '..#',
  ];
  const g = grid(rows);
  const avoid = (i) => g.pass(i) && rows[(i / g.w) | 0][i % g.w] !== '^';
  const strict = distanceField(g.w, g.h, [0], avoid);
  assert.equal(strict[1 * g.w + 1], -1, 'sem dizer o que é parede, a casa evitada vale como obstáculo');
  const dist = distanceField(g.w, g.h, [0], avoid, undefined, g.pass);
  assert.equal(dist[1 * g.w + 1], 1, 'a diagonal rente às casas evitadas vale');
  assert.equal(dist[1], -1, 'e nelas continua sem pisar');
  assert.equal(dist[1 * g.w + 0], -1);
  assert.equal(dist[2 * g.w + 0], 2);
  // Entre duas paredes, nada muda.
  const walls = grid([
    'A#.',
    '#..',
    '...',
  ]);
  assert.equal(distanceField(walls.w, walls.h, [0], walls.pass, undefined, walls.pass)[1 * walls.w + 1], -1);
});

test('caminhos: o limite de passos corta a busca', () => {
  const g = grid(['..........']);
  const dist = distanceField(g.w, g.h, [0], g.pass, 4);
  assert.equal(dist[4], 4);
  assert.equal(dist[5], -1);
});

test('caminhos: descer o mapa de distâncias leva à origem pelo caminho mais curto', () => {
  const rng = new RNG('labirinto');
  const w = 30;
  const h = 20;
  const walls = new Uint8Array(w * h);
  for (let i = 0; i < walls.length; i++) walls[i] = rng.chance(0.25) ? 1 : 0;
  walls[0] = 0;
  const pass = (i) => walls[i] === 0;
  const dist = distanceField(w, h, [0], pass);
  // A mesma regra de quem anda: nada de diagonal espremida entre dois obstáculos.
  const canStep = (x, y, dx, dy) => pass(y * w + x) && !(dx && dy && !pass((y - dy) * w + x) && !pass(y * w + x - dx));
  let walked = 0;
  for (let i = 0; i < w * h; i++) {
    if (dist[i] <= 0) continue;
    let [x, y] = [i % w, (i / w) | 0];
    for (let steps = dist[i]; steps > 0; steps--) {
      const dir = stepDown(dist, w, h, x, y, canStep, rng);
      assert.ok(dir, `sem passo a partir de (${x},${y})`);
      x += dir[0];
      y += dir[1];
      assert.equal(dist[y * w + x], steps - 1);
    }
    assert.equal(y * w + x, 0);
    walked++;
  }
  assert.ok(walked > 100, `labirinto fechado demais: ${walked}`);
});

test('caminhos: na origem não há para onde descer; subir afasta', () => {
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
  assert.equal(stepUp(dist, g.w, g.h, 4, 1, any), null, 'já está o mais longe possível');
});
