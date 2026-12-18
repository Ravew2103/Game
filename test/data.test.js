// The content tables: whatever one of them points at has to exist in another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOMES, STRETCHES, LAST_STRETCH, LAMP_RADIUS, OIL_MAX, STALKED_STRETCHES, STALKED_COUNT, biomeOf, milesText,
} from '../src/data/biomes.js';
import { MONSTERS, SPAWNS, groupCount, the, The, a } from '../src/data/monsters.js';
import { ITEMS, BELT, EQUIPMENT, PRICES, AMMO_LOT, lootTable, itemLabel } from '../src/data/items.js';
import { PERKS, RELICS, HP_PER_LEVEL, xpToNext } from '../src/data/perks.js';
import { CALLS, CHASE, ENDINGS, INTRO, HELP, BOSS_LINES, randomName } from '../src/data/lore.js';
import { JUNK, JUNK_BY_BIOME, JUNK_COUNT, cellHash, junkAt } from '../src/data/junk.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { RNG } from '../src/core/rng.js';

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const HEX = /^#[0-9a-f]{6}$/;
/** Text dumps of a level are plain printable ASCII, one character a square. */
const printable = (g) => typeof g === 'string' && g.length === 1 && g.charCodeAt(0) >= 32 && g.charCodeAt(0) <= 126;
const STRETCH_LIST = Array.from({ length: LAST_STRETCH }, (_, i) => i + 1);

/** Every string anywhere inside a table, with the path that leads to it. */
function strings(value, path, out = []) {
  if (typeof value === 'string') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
  return out;
}

test('the crossing has ten stretches, each in a known region and nearer the Low Light than the last', () => {
  assert.equal(LAST_STRETCH, 10);
  assert.equal(STRETCHES.length, LAST_STRETCH + 1);
  assert.equal(STRETCHES[0], null);
  let last = Infinity;
  const order = [];
  for (const s of STRETCH_LIST) {
    const info = STRETCHES[s];
    assert.ok(BIOMES[info.biome], `region of stretch ${s}`);
    assert.equal(biomeOf(s), BIOMES[info.biome]);
    assert.ok(Number.isInteger(info.miles) && info.miles >= 0 && info.miles < last, `miles of stretch ${s}`);
    last = info.miles;
    if (info.boss) assert.ok(MONSTERS[info.boss] && MONSTERS[info.boss].boss, `boss of stretch ${s}`);
    if (order[order.length - 1] !== info.biome) order.push(info.biome);
  }
  assert.equal(STRETCHES[1].miles, 90, 'the opening says ninety miles');
  assert.match(INTRO.join(' '), /Ninety miles out/);
  assert.equal(STRETCHES[LAST_STRETCH].miles, 0, 'the last stretch is the Low Light itself');
  assert.equal(STRETCHES[LAST_STRETCH].boss, 'snuffer');
  assert.ok(!STRETCHES[LAST_STRETCH].shop, 'no Peddler at the last fight');
  // You never come back to a region you have left, and none is left out.
  assert.equal(new Set(order).size, order.length, `regions in order: ${order.join(', ')}`);
  assert.deepEqual([...order].sort(), Object.keys(BIOMES).sort());
});

test('miles read like a signpost', () => {
  assert.equal(milesText(70), '70 miles to the Low Light');
  assert.equal(milesText(1), '1 mile to the Low Light');
  assert.equal(milesText(0), 'at the foot of the Low Light');
  for (const s of STRETCH_LIST) assert.ok(text(milesText(STRETCHES[s].miles)));
});

test('every region has a name, an arrival line, light and colours', () => {
  for (const [id, b] of Object.entries(BIOMES)) {
    assert.ok(text(b.name) && text(b.intro), id);
    assert.ok(Number.isInteger(b.ambient) && b.ambient >= 1, `${id}: ambient light`);
    for (const key of ['wall', 'floor', 'sky']) assert.match(b.colors[key], HEX, `${id}: colour ${key}`);
    for (const [key, value] of Object.entries(b.colors)) assert.match(value, HEX, `${id}: colour ${key}`);
  }
  assert.equal(new Set(Object.values(BIOMES).map((b) => b.name)).size, Object.keys(BIOMES).length);
  // The lamp has to matter where it is dark, and burn no oil where there is light.
  assert.ok(BIOMES.shore.ambient + 1 >= LAMP_RADIUS);
  assert.ok(BIOMES.trench.ambient + 1 < LAMP_RADIUS);
  assert.ok(OIL_MAX > 0);
});

test('creatures have a full sheet', () => {
  const specials = ['burrow', 'charge', 'bomb', 'mimic', 'pull', 'douse', 'captain', 'snuffer'];
  for (const [kind, def] of Object.entries(MONSTERS)) {
    assert.ok(text(def.name) && text(def.desc), kind);
    assert.match(def.color, HEX, `${kind}: colour`);
    assert.ok(def.hp > 0, `${kind}: health`);
    assert.ok(Array.isArray(def.dmg) && def.dmg[0] <= def.dmg[1], `${kind}: damage`);
    for (const field of ['speed', 'acc', 'def', 'armor', 'sight', 'xp']) {
      assert.ok(Number.isFinite(def[field]) && def[field] >= 0, `${kind}: ${field}`);
    }
    // `verb` completes "The bilge rat ___ you"; whoever never attacks has none.
    if (def.neutral) assert.equal(def.verb, '', `${kind}: the Peddler hits nobody`);
    else assert.ok(text(def.verb) && def.verb === def.verb.trim(), `${kind}: verb`);
    assert.ok(def.asleep >= 0 && def.asleep <= 1, `${kind}: chance of starting asleep`);
    if (def.ranged) {
      assert.ok(def.ranged.range > 1 && def.ranged.dmg[0] <= def.ranged.dmg[1] && text(def.ranged.verb), `${kind}: ranged attack`);
    }
    if (def.group) assert.ok(def.group[0] >= 1 && def.group[0] <= def.group[1], `${kind}: pack`);
    if (def.special) assert.ok(specials.includes(def.special), `${kind}: special ${def.special}`);
    if (def.special === 'pull') {
      const { range, tiles, cd, text: line } = def.pull;
      assert.ok(range >= 2 && tiles >= 1 && cd >= 1 && text(line), `${kind}: pull`);
    }
    for (const [item, [chance, min, max]] of Object.entries(def.drop || {})) {
      assert.ok(ITEMS[item], `${kind}: drops ${item}, which does not exist`);
      assert.ok(chance > 0 && chance <= 1 && min >= 1 && min <= max, `${kind}: drop of ${item}`);
    }
  }
  assert.equal(new Set(Object.values(MONSTERS).map((def) => def.name)).size, Object.keys(MONSTERS).length, 'two creatures share a name');
});

test('creatures take the right article', () => {
  assert.equal(the('rat'), 'the bilge rat');
  assert.equal(The('gull'), 'The carrion gull');
  assert.equal(a('gull'), 'a carrion gull');
  assert.equal(a('angler'), 'an angler');
  assert.equal(a('captain'), 'the Dry Captain', 'there is only one of each boss');
  assert.equal(a('captain'), the('captain'));
  assert.equal(a('peddler'), 'the Peddler');
  for (const [kind, def] of Object.entries(MONSTERS)) {
    assert.equal(the(kind), `the ${def.name}`);
    assert.equal(The(kind), `The ${def.name}`);
    if (def.boss || def.neutral) assert.equal(a(kind), the(kind), kind);
    else assert.equal(a(kind), `${/^[aeiou]/i.test(def.name) ? 'an' : 'a'} ${def.name}`, kind);
  }
});

test('whoever turns up on a stretch exists, and nobody is left out', () => {
  const used = new Set();
  for (const s of STRETCH_LIST) {
    assert.ok(Array.isArray(SPAWNS[s]), `table of stretch ${s}`);
    for (const [kind, weight] of SPAWNS[s]) {
      assert.ok(MONSTERS[kind], `${kind} (stretch ${s})`);
      assert.ok(!MONSTERS[kind].boss && !MONSTERS[kind].neutral, `${kind} is not drawn by lot`);
      assert.ok(weight > 0);
      used.add(kind);
    }
    if (s < LAST_STRETCH) assert.ok(SPAWNS[s].length > 0, `stretch ${s} is empty`);
    assert.ok(groupCount(s) >= 5);
  }
  // Bosses come with their stretch, and the Peddler with the stretches that have a stall.
  for (const s of STRETCH_LIST) if (STRETCHES[s].boss) used.add(STRETCHES[s].boss);
  assert.ok(STRETCH_LIST.some((s) => STRETCHES[s].shop));
  used.add('peddler');
  assert.deepEqual(Object.keys(MONSTERS).filter((k) => !used.has(k)), [], 'a creature that never turns up');
});

test('items have a full sheet and the belt matches the keys', () => {
  const types = ['ammo', 'salt', 'use', 'pearl', 'call', 'gun', 'melee', 'armor'];
  for (const [kind, def] of Object.entries(ITEMS)) {
    assert.ok(text(def.name) && text(def.desc), kind);
    assert.match(def.color, HEX, `${kind}: colour`);
    assert.ok(types.includes(def.type), `${kind}: type ${def.type}`);
  }
  assert.equal(BELT.length, 5);
  BELT.forEach((kind, i) => {
    assert.equal(ITEMS[kind].type, 'use', kind);
    assert.equal(ITEMS[kind].slot, i + 1, `${kind}: key`);
    assert.ok(text(ITEMS[kind].short), `${kind}: short name`);
  });
  assert.deepEqual(Object.keys(ITEMS).filter((k) => ITEMS[k].type === 'use').sort(), [...BELT].sort());
  assert.ok(EQUIPMENT.length > 0);
  for (const kind of EQUIPMENT) {
    const def = ITEMS[kind];
    assert.ok(text(def.short), `${kind}: short name`);
    assert.ok(def.price > 0 && Number.isInteger(def.minStretch), `${kind}: price and first stretch`);
    if (def.type === 'gun') {
      assert.ok(def.cap >= 1 && def.reload >= 1 && def.range >= 2 && def.noise > 0, `${kind}: firearm`);
      assert.ok(def.dmg[0] <= def.dmg[1] && def.acc > 0 && def.falloff >= 0, `${kind}: aim and damage`);
    } else if (def.type === 'melee') {
      assert.ok(def.dmg[0] <= def.dmg[1] && def.crit >= 0, `${kind}: damage`);
    } else {
      assert.equal(def.type, 'armor');
      assert.ok(def.armor >= 1 && Number.isFinite(def.dodge), `${kind}: protection`);
    }
  }
  assert.ok(ITEMS.revolver.fan, 'the fan belongs to the revolver');
  // What you set out with is never found lying around; everything else turns up before the end.
  for (const kind of EQUIPMENT) {
    if (kind === 'revolver' || kind === 'knife') assert.ok(ITEMS[kind].minStretch > LAST_STRETCH, kind);
    else assert.ok(ITEMS[kind].minStretch >= 1 && ITEMS[kind].minStretch < LAST_STRETCH, kind);
  }
});

test('finds are called by their right names', () => {
  assert.equal(itemLabel('lead', 7), '7 rounds of lead');
  assert.equal(itemLabel('lead', 1), '1 round of lead');
  assert.equal(itemLabel('salt', 5), '5 salt');
  assert.equal(itemLabel('oil'), 'can of lamp oil');
  assert.equal(itemLabel('oil', 1), 'can of lamp oil');
  assert.equal(itemLabel('poultice', 2), 'kelp poultice (2)');
  assert.equal(itemLabel('no such thing'), 'no such thing');
  for (const kind of Object.keys(ITEMS)) assert.ok(text(itemLabel(kind)) && text(itemLabel(kind, 3)), kind);
});

test('what lies on the ground and what the Peddler sells exist', () => {
  const special = new Set(['equip', 'relic']);
  for (const s of STRETCH_LIST.slice(0, -1)) {
    for (const [category, weight] of lootTable(s)) {
      assert.ok(special.has(category) || ITEMS[category], `${category} (stretch ${s})`);
      assert.ok(weight >= 0);
    }
    assert.ok(lootTable(s).some(([, weight]) => weight > 0));
    assert.ok(EQUIPMENT.some((k) => ITEMS[k].minStretch <= Math.max(2, s)), `no gear to be had on stretch ${s}`);
  }
  for (const [kind, price] of Object.entries(PRICES)) {
    assert.ok(kind === 'relic' || kind === 'mend' || ITEMS[kind], kind);
    assert.ok(price > 0);
  }
  for (const kind of ['lead', 'poultice', 'oil', 'dynamite', 'rum', 'flare', 'pearl', 'relic', 'mend']) {
    assert.ok(PRICES[kind] > 0, `the stall sells ${kind}, and it has no price`);
  }
  assert.ok(Number.isInteger(AMMO_LOT) && AMMO_LOT > 0);
});

test('skills and relics have a name and an explanation; experience asks for more each time', () => {
  for (const [id, def] of [...Object.entries(PERKS), ...Object.entries(RELICS)]) {
    assert.ok(text(def.name) && text(def.desc), id);
  }
  assert.ok(Object.keys(PERKS).length >= 12);
  assert.equal(new Set(Object.values(PERKS).map((p) => p.name)).size, Object.keys(PERKS).length);
  assert.equal(new Set(Object.values(RELICS).map((r) => r.name)).size, Object.keys(RELICS).length);
  assert.ok(HP_PER_LEVEL > 0);
  for (let level = 1; level < 30; level++) assert.ok(xpToNext(level + 1) > xpToNext(level));
});

test('the calls, the endings and the help are written', () => {
  assert.equal(CALLS.length, LAST_STRETCH - 1, 'one telephone for every stretch that has a way on');
  for (const c of CALLS) assert.ok(text(c.title) && text(c.text) && text(c.sign));
  assert.equal(new Set(CALLS.map((c) => c.title)).size, CALLS.length);
  assert.ok(text(ENDINGS.prompt));
  assert.deepEqual(ENDINGS.options.map((o) => o.id), ['light', 'dark']);
  for (const { id, label, hint } of ENDINGS.options) {
    assert.ok(text(label) && text(hint));
    assert.ok(text(ENDINGS[id].title) && ENDINGS[id].text.length >= 2 && ENDINGS[id].text.every(text), id);
  }
  assert.ok(INTRO.length >= 2 && INTRO.every(text));
  assert.ok(HELP.length >= 3);
  for (const section of HELP) assert.ok(text(section.title) && section.lines.length > 0 && section.lines.every(text));
  for (const line of Object.values(BOSS_LINES)) assert.ok(text(line));
  for (const key of ['captainSee', 'captainBell', 'captainDeath', 'snufferSee', 'snufferPhase2', 'snufferPhase3', 'snufferDeath']) {
    assert.ok(text(BOSS_LINES[key]), key);
  }
  const rng = new RNG('names');
  for (let i = 0; i < 20; i++) assert.match(randomName(rng), /^\S+ \S+/);
});

test('the lines of the chase are written, and no two are the same', () => {
  const keys = [
    'tracks', 'phone', 'tracksAgain', 'walkedOn', 'gone', 'gift', 'lookAhead', 'lookBehind', 'lookTracks',
    'noTracks', 'behind', 'seen', 'near', 'ward', 'bump', 'caught', 'tookCan', 'lighter', 'escaped',
  ];
  for (const key of keys) assert.ok(text(CHASE[key]), key);
  assert.ok(Array.isArray(CHASE.sighting) && CHASE.sighting.length >= 1 && CHASE.sighting.every(text));
  assert.deepEqual(Object.keys(CHASE).sort(), [...keys, 'sighting'].sort());
  // The log tells them apart by what they say.
  const lines = [...keys.map((key) => CHASE[key]), ...CHASE.sighting];
  assert.equal(new Set(lines).size, lines.length);
});

test('he only doubles back on real stretches, with no boss on them', () => {
  assert.ok(Array.isArray(STALKED_STRETCHES) && STALKED_STRETCHES.length > 0);
  assert.equal(new Set(STALKED_STRETCHES).size, STALKED_STRETCHES.length, 'a stretch is listed twice');
  for (const s of STALKED_STRETCHES) {
    assert.ok(Number.isInteger(s) && s > 1 && s < LAST_STRETCH, `stretch ${s}: you set out behind him, and he waits at the end`);
    assert.ok(!STRETCHES[s].boss, `stretch ${s} has a boss`);
  }
  assert.ok(Number.isInteger(STALKED_COUNT) && STALKED_COUNT >= 1 && STALKED_COUNT <= STALKED_STRETCHES.length);
  assert.ok(STALKED_COUNT < LAST_STRETCH - 1, 'on most stretches he is ahead of you');
});

test('every region has its wreckage, and the same place always holds the same piece', () => {
  const regions = Object.keys(BIOMES).sort();
  assert.deepEqual(Object.keys(JUNK_BY_BIOME).sort(), regions);
  assert.deepEqual(Object.keys(JUNK_COUNT).sort(), regions);
  const used = new Set();
  for (const region of regions) {
    assert.ok(JUNK_BY_BIOME[region].length > 0, region);
    for (const id of JUNK_BY_BIOME[region]) {
      assert.ok(JUNK[id], `${region}: ${id} is not a piece of wreckage`);
      used.add(id);
    }
    const [least, most] = JUNK_COUNT[region];
    assert.ok(Number.isInteger(least) && Number.isInteger(most) && least >= 0 && least <= most, `${region}: how many`);
  }
  assert.deepEqual(JUNK_COUNT.basin, [0, 0], 'the ground around the Low Light is bare');
  assert.deepEqual(Object.keys(JUNK).filter((id) => !used.has(id)), [], 'a piece that never turns up');
  // The game writes "A parking meter. You will have to go around."
  for (const [id, name] of Object.entries(JUNK)) assert.match(name, /^an? [a-z].*[a-z]$/, id);

  for (const region of regions) {
    const seen = new Set();
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 60; x++) {
        const id = junkAt(region, x, y);
        assert.ok(JUNK_BY_BIOME[region].includes(id), `${region} (${x},${y}): ${id}`);
        assert.equal(junkAt(region, x, y), id);
        seen.add(id);
      }
    }
    assert.deepEqual([...seen].sort(), [...new Set(JUNK_BY_BIOME[region])].sort(), `${region}: every piece turns up somewhere`);
  }
  assert.ok(JUNK[junkAt('no such region', 3, 4)], 'an unknown region still gets a piece');
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [59, 35], [17, 23]]) {
    const hash = cellHash(x, y);
    assert.ok(Number.isInteger(hash) && hash >= 0 && hash <= 0xffffffff, `hash of (${x},${y})`);
    assert.equal(cellHash(x, y), hash);
  }
  assert.notEqual(cellHash(1, 0), cellHash(0, 1));
});

test('the ground is consistent', () => {
  assert.equal(TILES.length, Object.keys(T).length);
  assert.deepEqual(Object.values(T).sort((x, y) => x - y), TILES.map((_, i) => i));
  for (const [name, id] of Object.entries(T)) {
    const def = TILES[id];
    assert.ok(def && text(def.name), name);
    assert.ok(printable(def.glyph), `${name}: character`);
    if (isHazard(id)) assert.ok(def.pass, `${name}: only ground you can step on can hurt`);
  }
  assert.ok(!TILES[T.WALL].pass && !TILES[T.WALL].clear && TILES[T.WALL].solid);
  assert.ok(TILES[T.FLOOR].pass && TILES[T.FLOOR].clear && !TILES[T.FLOOR].solid);
  assert.ok(TILES[T.KELP].pass && !TILES[T.KELP].clear && !TILES[T.KELP].solid, 'kelp hides, but stops no bullet');
  assert.ok(!TILES[T.CHASM].pass && TILES[T.CHASM].clear, 'a chasm is seen across, not stepped on');
  assert.ok(!TILES[T.BARREL].pass && !TILES[T.BARREL].solid, 'a drum stops your step, not the bullet');
  assert.ok(!TILES[T.JUNK].pass && TILES[T.JUNK].clear && !TILES[T.JUNK].solid, 'wreckage is walked around, and seen and shot over');
  assert.ok(!isHazard(T.JUNK) && !isHazard(T.FLOOR) && !isHazard(T.STAIRS));
});

test('nothing in the tables is still written in the old language', () => {
  const tables = {
    BIOMES, MONSTERS, ITEMS, PERKS, RELICS, CALLS, CHASE, ENDINGS, INTRO, HELP, BOSS_LINES, JUNK, TILES,
  };
  const all = strings(tables, 'data');
  assert.ok(all.length > 300, `only ${all.length} strings found`);
  for (const [path, value] of all) {
    assert.ok(!/[\u00c0-\u024f]/.test(value), `${path}: "${value}"`);
  }
  // Ids are plain lower-case words: they are keys in saved games.
  for (const table of [BIOMES, MONSTERS, ITEMS, PERKS, RELICS, JUNK]) {
    for (const id of Object.keys(table)) assert.match(id, /^[a-z][a-z_]*$/, id);
  }
  const rng = new RNG('names again');
  for (let i = 0; i < 200; i++) assert.match(randomName(rng), /^[\x20-\x7e]+$/);
});
