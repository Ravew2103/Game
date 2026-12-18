// Geração dos níveis e do que há neles, em várias sementes e em todas as descidas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, levelToText, MAP_W, MAP_H } from '../src/game/mapgen.js';
import { populate } from '../src/game/populate.js';
import { distanceField } from '../src/core/path.js';
import { cheb } from '../src/core/grid.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { DEPTHS, MAX_DEPTH } from '../src/data/biomes.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS, BELT } from '../src/data/items.js';
import { RELICS } from '../src/data/perks.js';

const SEEDS = Array.from({ length: 10 }, (_, i) => `mapa-${i}`);
const DEPTH_LIST = Array.from({ length: MAX_DEPTH }, (_, i) => i + 1);
const at = (level, [x, y]) => level.tiles[y * level.w + x];
const index = (level, [x, y]) => y * level.w + x;
const safe = (level, blocked = -1) => (i) => i !== blocked && TILES[level.tiles[i]].pass && !isHazard(level.tiles[i]);

/** Todos os níveis de todas as sementes, gerados uma vez só. */
const LEVELS = [];
for (const seed of SEEDS) {
  for (const depth of DEPTH_LIST) {
    const level = generateLevel(seed, depth);
    LEVELS.push({ seed, depth, level, content: populate(level), label: `${seed}, descida ${depth}` });
  }
}

test('a mesma semente gera o mesmo nível, com as mesmas criaturas e achados', () => {
  for (const depth of DEPTH_LIST) {
    const a = generateLevel('repetir', depth);
    const b = generateLevel('repetir', depth);
    assert.deepEqual(a.tiles, b.tiles, `descida ${depth}`);
    assert.deepEqual(a.start, b.start);
    assert.deepEqual(a.exit, b.exit);
    assert.deepEqual(populate(a), populate(b), `conteúdo da descida ${depth}`);
  }
});

test('sementes diferentes dão níveis diferentes (menos o Ralo, que é sempre o mesmo)', () => {
  for (const depth of DEPTH_LIST) {
    const a = generateLevel('uma', depth);
    const b = generateLevel('outra', depth);
    if (depth === MAX_DEPTH) assert.deepEqual(a.tiles, b.tiles);
    else assert.notDeepEqual(a.tiles, b.tiles, `descida ${depth}`);
  }
});

test('todo nível tem o tamanho certo, borda fechada e o bioma da descida', () => {
  for (const { level, depth, label } of LEVELS) {
    assert.equal(level.w, MAP_W);
    assert.equal(level.h, MAP_H);
    assert.equal(level.tiles.length, MAP_W * MAP_H);
    assert.equal(level.depth, depth);
    assert.equal(level.biome, DEPTHS[depth].biome, label);
    for (let x = 0; x < MAP_W; x++) {
      assert.ok(!TILES[at(level, [x, 0])].pass && !TILES[at(level, [x, MAP_H - 1])].pass, `${label}: borda`);
    }
    for (let y = 0; y < MAP_H; y++) {
      assert.ok(!TILES[at(level, [0, y])].pass && !TILES[at(level, [MAP_W - 1, y])].pass, `${label}: borda`);
    }
    for (const t of level.tiles) assert.ok(TILES[t], `${label}: terreno desconhecido ${t}`);
  }
});

test('a entrada é segura e a descida se alcança sem pisar em nada que machuque', () => {
  for (const { level, depth, label } of LEVELS) {
    const start = at(level, level.start);
    assert.ok(TILES[start].pass && !isHazard(start), `${label}: entrada`);
    const field = distanceField(level.w, level.h, [index(level, level.start)], safe(level));
    assert.deepEqual(field, level.reach, `${label}: mapa de alcance`);
    let reachable = 0;
    for (const d of field) if (d >= 0) reachable++;
    assert.ok(reachable >= (depth === MAX_DEPTH ? 100 : 320), `${label}: só ${reachable} casas alcançáveis`);

    const stairs = level.tiles.reduce((n, t) => n + (t === T.STAIRS ? 1 : 0), 0);
    if (depth === MAX_DEPTH) {
      assert.equal(level.exit, null, 'o Ralo não tem descida');
      assert.equal(stairs, 0);
      assert.equal(at(level, level.center), T.BEACON, 'o Farol do Fundo fica no centro');
    } else {
      assert.equal(stairs, 1, `${label}: uma descida só`);
      assert.equal(at(level, level.exit), T.STAIRS, label);
      assert.ok(field[index(level, level.exit)] >= 15, `${label}: descida perto demais da entrada`);
    }
    if (DEPTHS[depth].boss) {
      assert.ok(level.bossAt, `${label}: lugar do chefe`);
      assert.ok(field[index(level, level.bossAt)] >= 0, `${label}: chefe alcançável`);
    }
  }
});

test('criaturas e achados nascem em chão alcançável, cada um na sua casa', () => {
  for (const { level, content, depth, label } of LEVELS) {
    const taken = new Set([index(level, level.start)]);
    if (level.exit) taken.add(index(level, level.exit));
    for (const thing of [...content.monsters, ...content.items]) {
      const i = index(level, [thing.x, thing.y]);
      assert.equal(level.tiles[i], T.FLOOR, `${label}: ${thing.kind} fora do chão`);
      assert.ok(level.reach[i] >= 0, `${label}: ${thing.kind} inalcançável`);
      assert.ok(!taken.has(i), `${label}: ${thing.kind} em casa ocupada`);
      taken.add(i);
    }
    for (const m of content.monsters) {
      assert.ok(MONSTERS[m.kind], `${label}: criatura ${m.kind}`);
      assert.ok(['sleep', 'wander', 'hidden', 'mimic', 'wait', 'idle'].includes(m.state), `${label}: estado ${m.state}`);
    }
    if (depth < MAX_DEPTH) assert.ok(content.monsters.length >= 5, `${label}: nível vazio`);
  }
});

test('os chefes estão onde devem, e só lá', () => {
  for (const { level, content, depth, label } of LEVELS) {
    const bosses = content.monsters.filter((m) => MONSTERS[m.kind].boss);
    const expected = DEPTHS[depth].boss;
    assert.equal(bosses.length, expected ? 1 : 0, label);
    if (!expected) continue;
    assert.equal(bosses[0].kind, expected);
    assert.deepEqual([bosses[0].x, bosses[0].y], level.bossAt, label);
    assert.equal(bosses[0].state, 'wait');
    if (expected === 'capitao') {
      const r = level.bossRoom;
      const crew = content.monsters.filter(
        (m) => m.state === 'sleep' && m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h,
      );
      assert.ok(crew.length >= 2, `${label}: o Capitão tem tripulação`);
    }
  }
});

test('o Mascate aparece nas descidas certas e nunca tapa a passagem segura para lugar nenhum', () => {
  const shops = DEPTH_LIST.filter((d) => DEPTHS[d].shop);
  assert.deepEqual(shops, [2, 4, 6, 8, 9]);
  for (const { content, depth, label } of LEVELS) {
    const n = content.monsters.filter((m) => m.kind === 'mascate').length;
    assert.equal(n, DEPTHS[depth].shop ? 1 : 0, label);
  }
  // É um caso raro (3 em 1.500 níveis antes da correção) que já prendeu o piloto automático.
  // As três primeiras sementes são as que o tinham na descida 8.
  const seeds = ['bot-70', 'varre-90', 'varre-251', ...Array.from({ length: 30 }, (_, s) => `mascate-${s}`)];
  for (const seed of seeds) {
    for (const depth of shops) {
      const level = generateLevel(seed, depth);
      const mascate = populate(level).monsters.find((m) => m.kind === 'mascate');
      assert.ok(mascate, `${seed}, descida ${depth}: sem Mascate`);
      const spot = index(level, [mascate.x, mascate.y]);
      const field = distanceField(level.w, level.h, [index(level, level.start)], safe(level, spot));
      for (let i = 0; i < field.length; i++) {
        if (i !== spot && level.reach[i] >= 0) {
          assert.ok(field[i] >= 0, `${seed}, descida ${depth}: o Mascate isola (${i % level.w},${(i / level.w) | 0})`);
        }
      }
      assert.ok(cheb(mascate.x, mascate.y, level.start[0], level.start[1]) >= 1);
    }
  }
});

test('os achados de cada nível fazem sentido', () => {
  for (const { content, depth, label } of LEVELS) {
    for (const it of content.items) {
      assert.ok(it.kind === 'relic' || ITEMS[it.kind], `${label}: item ${it.kind}`);
      assert.ok(it.qty >= 1, `${label}: quantidade de ${it.kind}`);
      if (it.kind === 'relic') assert.ok(RELICS[it.relic], `${label}: relíquia ${it.relic}`);
      else if (ITEMS[it.kind].type === 'gun') assert.equal(it.loaded, ITEMS[it.kind].cap, `${label}: ${it.kind} vem carregada`);
      else if (ITEMS[it.kind].minDepth !== undefined) assert.ok(ITEMS[it.kind].minDepth <= depth, `${label}: ${it.kind} cedo demais`);
    }
    const bottles = content.items.filter((it) => it.kind === 'garrafa');
    if (depth === MAX_DEPTH) {
      assert.equal(bottles.length, 0);
      assert.ok(content.items.filter((it) => it.kind === 'chumbo').length >= 3, 'munição para a última luta');
      assert.ok(content.items.every((it) => it.kind === 'chumbo' || BELT.includes(it.kind)));
    } else {
      assert.equal(bottles.length, 1, `${label}: uma garrafa por nível`);
      assert.equal(bottles[0].n, depth - 1);
      assert.ok(content.items.some((it) => it.kind === 'chumbo'), `${label}: chumbo garantido`);
      if (depth >= 4) assert.ok(content.items.some((it) => it.kind === 'oleo'), `${label}: óleo garantido`);
    }
  }
});

test('o nível em texto tem uma linha por fileira e uma entrada só', () => {
  const { level } = LEVELS[0];
  const rows = levelToText(level).split('\n');
  assert.equal(rows.length, MAP_H);
  assert.ok(rows.every((row) => row.length === MAP_W));
  assert.equal(rows.join('').split('@').length - 1, 1);
});
