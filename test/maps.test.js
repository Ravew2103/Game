// Generating the stretches and what is in them, over several seeds and all ten stretches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel, levelToText, faceEast, MAP_W, MAP_H } from '../src/game/mapgen.js';
import { populate } from '../src/game/populate.js';
import { distanceField } from '../src/core/path.js';
import { cheb } from '../src/core/grid.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { STRETCHES, LAST_STRETCH, LOW_LIGHT_SQUARES } from '../src/data/biomes.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS, BELT, lootTable } from '../src/data/items.js';
import { RELICS } from '../src/data/perks.js';
import { CALLS } from '../src/data/lore.js';

const SEEDS = Array.from({ length: 10 }, (_, i) => `map-${i}`);
const STRETCH_LIST = Array.from({ length: LAST_STRETCH }, (_, i) => i + 1);
const at = (level, [x, y]) => level.tiles[y * level.w + x];
const index = (level, [x, y]) => y * level.w + x;
const safe = (level, blocked = -1) => (i) => i !== blocked && TILES[level.tiles[i]].pass && !isHazard(level.tiles[i]);

/** Every stretch of every seed, generated once. */
const LEVELS = [];
for (const seed of SEEDS) {
  for (const stretch of STRETCH_LIST) {
    const level = generateLevel(seed, stretch);
    LEVELS.push({ seed, stretch, level, content: populate(level), label: `${seed}, stretch ${stretch}` });
  }
}

test('the same seed gives the same stretch, with the same creatures and finds', () => {
  for (const stretch of STRETCH_LIST) {
    const a = generateLevel('again', stretch);
    const b = generateLevel('again', stretch);
    assert.deepEqual(a.tiles, b.tiles, `stretch ${stretch}`);
    assert.deepEqual(a.start, b.start);
    assert.deepEqual(a.exit, b.exit);
    assert.deepEqual(a.trail, b.trail, `trail of stretch ${stretch}`);
    assert.deepEqual(populate(a), populate(b), `contents of stretch ${stretch}`);
  }
});

test('different seeds give different stretches (except the Low Light, which is always the same)', () => {
  for (const stretch of STRETCH_LIST) {
    const a = generateLevel('one', stretch);
    const b = generateLevel('another', stretch);
    if (stretch === LAST_STRETCH) assert.deepEqual(a.tiles, b.tiles);
    else assert.notDeepEqual(a.tiles, b.tiles, `stretch ${stretch}`);
  }
});

test('every stretch is the right size, closed at the edges and in the right region', () => {
  for (const { level, stretch, label } of LEVELS) {
    assert.equal(level.w, MAP_W);
    assert.equal(level.h, MAP_H);
    assert.equal(level.tiles.length, MAP_W * MAP_H);
    assert.equal(level.stretch, stretch);
    assert.equal(level.biome, STRETCHES[stretch].biome, label);
    for (let x = 0; x < MAP_W; x++) {
      assert.ok(!TILES[at(level, [x, 0])].pass && !TILES[at(level, [x, MAP_H - 1])].pass, `${label}: edge`);
    }
    for (let y = 0; y < MAP_H; y++) {
      assert.ok(!TILES[at(level, [0, y])].pass && !TILES[at(level, [MAP_W - 1, y])].pass, `${label}: edge`);
    }
    for (const t of level.tiles) assert.ok(TILES[t], `${label}: unknown ground ${t}`);
  }
});

test('the way in is safe and the way on can be reached without stepping on anything that hurts', () => {
  for (const { level, stretch, label } of LEVELS) {
    const start = at(level, level.start);
    assert.ok(TILES[start].pass && !isHazard(start), `${label}: way in`);
    const field = distanceField(level.w, level.h, [index(level, level.start)], safe(level));
    assert.deepEqual(field, level.reach, `${label}: reach map`);
    let reachable = 0;
    for (const d of field) if (d >= 0) reachable++;
    assert.ok(reachable >= (stretch === LAST_STRETCH ? 100 : 320), `${label}: only ${reachable} squares can be reached`);

    const waysOn = level.tiles.reduce((n, t) => n + (t === T.STAIRS ? 1 : 0), 0);
    if (stretch === LAST_STRETCH) {
      assert.equal(level.exit, null, 'the last stretch has no way on');
      assert.equal(waysOn, 0);
      assert.equal(at(level, level.center), T.BEACON, 'the door of the Low Light is in the middle');
    } else {
      assert.equal(waysOn, 1, `${label}: just the one way on`);
      assert.equal(at(level, level.exit), T.STAIRS, label);
      assert.ok(field[index(level, level.exit)] >= 15, `${label}: the way on is too near the way in`);
    }
    if (STRETCHES[stretch].boss) {
      assert.ok(level.bossAt, `${label}: place for the boss`);
      assert.ok(field[index(level, level.bossAt)] >= 0, `${label}: the boss can be reached`);
    }
  }
});

test('the crossing runs west to east: the way on is never west of the way in', () => {
  let ways = 0;
  for (const seed of Array.from({ length: 40 }, (_, i) => `east-${i}`)) {
    for (const stretch of STRETCH_LIST) {
      const level = generateLevel(seed, stretch);
      if (!level.exit) continue;
      ways++;
      assert.ok(level.exit[0] >= level.start[0], `${seed}, stretch ${stretch}: in at ${level.start}, on at ${level.exit}`);
    }
  }
  assert.equal(ways, 40 * (LAST_STRETCH - 1));
  // The Captain's cabin turns with its ship: he, his way on and his crew stay inside it.
  for (const { level, label } of LEVELS) {
    for (const r of level.rooms || []) {
      assert.ok(r.x >= 1 && r.y >= 1 && r.x + r.w <= MAP_W - 1 && r.y + r.h <= MAP_H - 1, `${label}: a room off the map`);
    }
    const r = level.bossRoom;
    if (!r) continue;
    const inside = ([x, y]) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    assert.ok(inside(level.bossAt) && inside(level.exit), `${label}: the cabin is somewhere else`);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) assert.notEqual(at(level, [x, y]), T.BEDROCK, `${label}: rock in the cabin`);
    }
  }
});

test('turning a stretch to face east turns everything on it, and leaves alone one that already does', () => {
  const draw = () => {
    const tiles = new Uint8Array(MAP_W * MAP_H);
    for (let i = 0; i < tiles.length; i++) tiles[i] = (i * 7 + ((i / MAP_W) | 0)) % 5 === 0 ? T.WALL : T.FLOOR;
    const room = { x: 8, y: 3, w: 9, h: 6 };
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) tiles[y * MAP_W + x] = T.WATER;
    }
    return { tiles, rooms: [room], bossRoom: room, start: [50, 5], exit: [10, 7], bossAt: [12, 6], center: [30, 12] };
  };
  const before = draw();
  const level = draw();
  faceEast(level);
  assert.deepEqual(level.start, [MAP_W - 51, 5]);
  assert.deepEqual(level.exit, [MAP_W - 11, 7]);
  assert.deepEqual(level.bossAt, [MAP_W - 13, 6]);
  assert.deepEqual(level.center, [MAP_W - 31, 12]);
  assert.equal(level.bossRoom, level.rooms[0]);
  assert.deepEqual(level.rooms[0], { x: MAP_W - 17, y: 3, w: 9, h: 6 });
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      assert.equal(level.tiles[y * MAP_W + x], before.tiles[y * MAP_W + MAP_W - 1 - x], `(${x},${y})`);
      const r = level.rooms[0];
      const inRoom = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
      assert.equal(level.tiles[y * MAP_W + x] === T.WATER, inRoom, `(${x},${y}): the room and its ground parted company`);
    }
  }
  // Turned once, it faces east: a second turn does nothing.
  const once = { ...level, tiles: level.tiles.slice(), start: [...level.start], exit: [...level.exit] };
  faceEast(level);
  assert.deepEqual(level.tiles, once.tiles);
  assert.deepEqual([level.start, level.exit], [once.start, once.exit]);
  // A way on due north of the way in is not west of it either.
  const north = draw();
  north.exit = [50, 2];
  faceEast(north);
  assert.deepEqual(north.tiles, before.tiles);
  assert.deepEqual(north.start, [50, 5]);
  // The last stretch has no way on, and is left as it is.
  const last = draw();
  last.exit = null;
  faceEast(last);
  assert.deepEqual(last.tiles, before.tiles);
});

test('the Low Light stands in the middle of the last stretch, door to the south, with the Snuffer before it', () => {
  for (const seed of SEEDS) {
    const level = generateLevel(seed, LAST_STRETCH);
    const [cx, cy] = level.center;
    assert.deepEqual([cx, cy], [MAP_W >> 1, MAP_H >> 1]);
    assert.equal(at(level, [cx, cy]), T.BEACON);
    assert.equal(level.tiles.reduce((n, t) => n + (t === T.BEACON ? 1 : 0), 0), 1, 'one door');
    assert.deepEqual(LOW_LIGHT_SQUARES, [[-1, 0], [1, 0], [0, -1], [0, -2]]);
    for (const [dx, dy] of LOW_LIGHT_SQUARES) assert.equal(at(level, [cx + dx, cy + dy]), T.BEDROCK, `${dx},${dy}`);
    // Open ground all round it, so nothing can be cornered against the tower and the door can be walked up to.
    for (let dy = -3; dy <= 1; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const part = (dx === 0 && dy === 0) || LOW_LIGHT_SQUARES.some(([x, y]) => x === dx && y === dy);
        if (!part) assert.equal(at(level, [cx + dx, cy + dy]), T.FLOOR, `${dx},${dy}`);
      }
    }
    assert.deepEqual(level.bossAt, [cx, cy + 2]);
    assert.equal(at(level, level.bossAt), T.FLOOR);
    assert.ok(level.start[0] === cx && level.start[1] > cy + 6, 'you come in from the south, facing the door');
    assert.ok(level.reach[(cy + 1) * level.w + cx] > 0);
    // The far side of the tower is open too: it does not wall anything off.
    assert.ok(level.reach[(cy - 3) * level.w + cx] > 0);
  }
});

test('oil is scarce on the ground: no stretch owes you a can', () => {
  for (const stretch of STRETCH_LIST) {
    const table = lootTable(stretch);
    const total = table.reduce((n, [, weight]) => n + weight, 0);
    const oil = table.find(([kind]) => kind === 'oil');
    assert.ok(oil, `stretch ${stretch}: oil can still turn up`);
    assert.equal(oil[1], stretch >= 4 ? 3 : 1);
    assert.ok(oil[1] / total < 0.1, `stretch ${stretch}: ${oil[1]} in ${total}`);
  }
  // Over many stretches in the dark, most have no can lying about.
  let stretches = 0;
  let withOil = 0;
  let cans = 0;
  for (const { content, stretch } of LEVELS) {
    if (stretch < 5 || stretch === LAST_STRETCH) continue;
    stretches++;
    const n = content.items.filter((it) => it.kind === 'oil').length;
    cans += n;
    if (n) withOil++;
  }
  assert.equal(stretches, SEEDS.length * 5);
  assert.ok(withOil < stretches * 0.6, `${withOil} of ${stretches} dark stretches have oil lying about`);
  assert.ok(cans > 0, 'none at all would be a different game');
});

test('creatures and finds start on ground you can reach, one to a square', () => {
  for (const { level, content, stretch, label } of LEVELS) {
    const taken = new Set([index(level, level.start)]);
    if (level.exit) taken.add(index(level, level.exit));
    for (const thing of [...content.monsters, ...content.items]) {
      const i = index(level, [thing.x, thing.y]);
      assert.equal(level.tiles[i], T.FLOOR, `${label}: ${thing.kind} off the bare ground`);
      assert.ok(level.reach[i] >= 0, `${label}: ${thing.kind} cannot be reached`);
      assert.ok(!taken.has(i), `${label}: ${thing.kind} on a taken square`);
      taken.add(i);
    }
    for (const m of content.monsters) {
      assert.ok(MONSTERS[m.kind], `${label}: creature ${m.kind}`);
      assert.ok(['sleep', 'wander', 'hidden', 'mimic', 'wait', 'idle'].includes(m.state), `${label}: state ${m.state}`);
    }
    if (stretch < LAST_STRETCH) assert.ok(content.monsters.length >= 5, `${label}: an empty stretch`);
  }
});

test('the bosses are where they should be, and nowhere else', () => {
  for (const { level, content, stretch, label } of LEVELS) {
    const bosses = content.monsters.filter((m) => MONSTERS[m.kind].boss);
    const expected = STRETCHES[stretch].boss;
    assert.equal(bosses.length, expected ? 1 : 0, label);
    if (!expected) continue;
    assert.equal(bosses[0].kind, expected);
    assert.deepEqual([bosses[0].x, bosses[0].y], level.bossAt, label);
    assert.equal(bosses[0].state, 'wait');
    if (expected === 'captain') {
      const r = level.bossRoom;
      const crew = content.monsters.filter(
        (m) => m.state === 'sleep' && m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h,
      );
      assert.ok(crew.length >= 2, `${label}: the Captain has a crew`);
    }
  }
});

test('the Peddler turns up on the right stretches and never plugs the safe way to anywhere', () => {
  const shops = STRETCH_LIST.filter((s) => STRETCHES[s].shop);
  assert.deepEqual(shops, [2, 4, 6, 8, 9]);
  for (const { content, stretch, label } of LEVELS) {
    const n = content.monsters.filter((m) => m.kind === 'peddler').length;
    assert.equal(n, STRETCHES[stretch].shop ? 1 : 0, label);
  }
  // It is a rare case (about 20 stretches in 8,000) that once trapped the autopilot. The first five
  // seeds are ones where the first roomy square near the way in would have cut the stretch in two:
  // on stretch 8 for the first four (hundreds of squares lost), on stretches 4 and 8 for the fifth.
  const seeds = [
    'sweep-245', 'sweep-281', 'peddler-271', 'map-245', 'sweep-367',
    ...Array.from({ length: 30 }, (_, s) => `peddler-${s}`),
  ];
  for (const seed of seeds) {
    for (const stretch of shops) {
      const level = generateLevel(seed, stretch);
      const peddler = populate(level).monsters.find((m) => m.kind === 'peddler');
      assert.ok(peddler, `${seed}, stretch ${stretch}: no Peddler`);
      const spot = index(level, [peddler.x, peddler.y]);
      const field = distanceField(level.w, level.h, [index(level, level.start)], safe(level, spot));
      for (let i = 0; i < field.length; i++) {
        if (i !== spot && level.reach[i] >= 0) {
          assert.ok(field[i] >= 0, `${seed}, stretch ${stretch}: the Peddler cuts off (${i % level.w},${(i / level.w) | 0})`);
        }
      }
      assert.ok(cheb(peddler.x, peddler.y, level.start[0], level.start[1]) >= 1);
    }
  }
});

test('the finds of each stretch make sense', () => {
  for (const { content, stretch, label } of LEVELS) {
    for (const it of content.items) {
      assert.ok(it.kind === 'relic' || ITEMS[it.kind], `${label}: item ${it.kind}`);
      assert.ok(it.qty >= 1, `${label}: how many of ${it.kind}`);
      if (it.kind === 'relic') {
        assert.ok(RELICS[it.relic], `${label}: relic ${it.relic}`);
        continue;
      }
      if (ITEMS[it.kind].type === 'gun') assert.equal(it.loaded, ITEMS[it.kind].cap, `${label}: ${it.kind} comes loaded`);
      if (ITEMS[it.kind].minStretch !== undefined) assert.ok(ITEMS[it.kind].minStretch <= stretch, `${label}: ${it.kind} too early`);
    }
    const phones = content.items.filter((it) => it.kind === 'phone');
    if (stretch === LAST_STRETCH) {
      assert.equal(phones.length, 0);
      assert.ok(content.items.filter((it) => it.kind === 'lead').length >= 3, 'lead for the last fight');
      assert.ok(content.items.every((it) => it.kind === 'lead' || BELT.includes(it.kind)));
    } else {
      assert.equal(phones.length, 1, `${label}: one telephone to a stretch`);
      assert.equal(phones[0].n, stretch - 1);
      assert.ok(CALLS[phones[0].n], `${label}: a call with nothing to say`);
      assert.ok(content.items.some((it) => it.kind === 'lead'), `${label}: lead guaranteed`);
    }
    // Nothing lying on the ground has been marked as his: that is the game's doing, not the generator's.
    assert.ok(content.items.every((it) => !it.gift), label);
  }
});

test('a stretch drawn as text has one line to a row and one way in', () => {
  const { level } = LEVELS[0];
  const rows = levelToText(level).split('\n');
  assert.equal(rows.length, MAP_H);
  assert.ok(rows.every((row) => row.length === MAP_W));
  assert.equal(rows.join('').split('@').length - 1, 1);
  assert.equal(rows.join('').split('>').length - 1, 1, 'and one way on');
});
