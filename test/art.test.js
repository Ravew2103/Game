// The pictures: every drawing the right size, in characters the typeface has, and one for
// everything the rules can put on screen. None of this needs a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { JUNK } from '../src/data/junk.js';
import { BIOMES, STRETCHES, LAST_STRETCH, LOW_LIGHT_SQUARES } from '../src/data/biomes.js';
import { TILES } from '../src/data/tiles.js';
import {
  KEEPER, SNUFFER, CREATURES, UNKNOWN, ITEMS_ART, JUNK_ART, TERRAIN_ART, SHADE, SPRITE_COLS, SPRITE_ROWS,
  terrainArt, lowLightPiece, flip,
} from '../src/ui/art.js';
import { composeHorizon, towerArt } from '../src/ui/horizon.js';
import { sceneText } from '../src/ui/scenes.js';

/** The map, the horizon and the scenes are set in one typeface: plain printable ASCII is what it surely has. */
const PRINTABLE = /^[\x20-\x7e]*$/;
const HEX = /^#[0-9a-f]{6}$/;
const STRETCH_LIST = Array.from({ length: LAST_STRETCH }, (_, i) => i + 1);

function checkRows(rows, name) {
  assert.equal(rows.length, SPRITE_ROWS, `${name}: ${rows.length} rows`);
  for (const row of rows) {
    assert.equal(row.length, SPRITE_COLS, `${name}: "${row}" is ${row.length} wide`);
    assert.match(row, PRINTABLE, `${name}: "${row}"`);
  }
}

function checkSprite(s, name) {
  assert.ok(s && Array.isArray(s.rows), `${name}: no picture`);
  checkRows(s.rows, name);
  assert.ok(s.rows.join('').trim().length > 0, `${name}: nothing drawn`);
  if (s.ink) {
    checkRows(s.ink, `${name} (ink)`);
    for (const row of s.ink) {
      for (const k of row) {
        if (k === ' ' || k === '.') continue;
        assert.ok(SHADE[k] !== undefined || (s.pal && s.pal[k]), `${name}: ink "${k}" is neither a shade nor in the palette`);
      }
    }
  }
  for (const [k, color] of Object.entries(s.pal || {})) assert.match(color, HEX, `${name}: palette ${k}`);
}

test('every picture is five characters by three, in printable ASCII, with inks it can name', () => {
  for (const [pose, s] of Object.entries(KEEPER)) checkSprite(s, `keeper.${pose}`);
  checkSprite(SNUFFER, 'snuffer');
  checkSprite(UNKNOWN, 'unknown');
  for (const [kind, s] of Object.entries(CREATURES)) checkSprite(s, `creature ${kind}`);
  for (const [kind, s] of Object.entries(ITEMS_ART)) checkSprite(s, `item ${kind}`);
  for (const [id, s] of Object.entries(JUNK_ART)) checkSprite(s, `wreckage ${id}`);
  for (const [id, s] of Object.entries(TERRAIN_ART)) checkSprite(s, `terrain ${id}`);
});

test('every creature, item and piece of wreckage has a picture of its own', () => {
  assert.deepEqual(Object.keys(MONSTERS).filter((kind) => !CREATURES[kind]), [], 'creatures without a picture');
  assert.deepEqual(Object.keys(CREATURES).filter((kind) => !MONSTERS[kind]), [], 'pictures of creatures that do not exist');
  assert.deepEqual(Object.keys(ITEMS).filter((kind) => !ITEMS_ART[kind]), [], 'items without a picture');
  assert.ok(ITEMS_ART.relic, 'relics lie on the ground too');
  assert.deepEqual(Object.keys(JUNK).filter((id) => !JUNK_ART[id]), [], 'wreckage without a picture');
  assert.deepEqual(Object.keys(JUNK_ART).filter((id) => !JUNK[id]), [], 'pictures of wreckage that does not exist');
  // Told apart at a glance: no two creatures share a drawing.
  const seen = new Map();
  for (const [kind, s] of Object.entries(CREATURES)) {
    const key = s.rows.join('\n');
    assert.ok(!seen.has(key), `${kind} looks exactly like ${seen.get(key)}`);
    seen.set(key, kind);
  }
});

test('the keeper carries the lamp and faces both ways', () => {
  for (const s of Object.values(KEEPER)) {
    assert.ok(s.ink.join('').includes('l'), 'the lamp has its own ink, so it can go out');
    const back = flip(s);
    checkSprite(back, 'keeper, turned');
    // Read from the other end, with the strokes that lean or curve one way made to go the other.
    const MIRROR = { '(': ')', ')': '(', '/': '\\', '\\': '/' };
    assert.equal(back.rows[1], [...s.rows[1]].reverse().map((ch) => MIRROR[ch] || ch).join(''));
    assert.equal(back.ink[1], [...s.ink[1]].reverse().join(''));
    assert.deepEqual(flip(back).rows, s.rows, 'turned twice, the same picture');
    assert.equal(flip(s), back, 'a turned picture is kept, not built again');
  }
  assert.notDeepEqual(KEEPER.gun.rows, KEEPER.blade.rows, 'gun and blade in hand look different');
});

test('every kind of ground has a picture in every region, whatever lies around it', () => {
  for (const biome of Object.keys(BIOMES)) {
    for (const tile of TILES) {
      for (const [x, y] of [[0, 0], [1, 0], [7, 3], [58, 34], [13, 21]]) {
        for (const open of [{ n: false, s: false }, { n: true, s: false }, { n: false, s: true }, { n: true, s: true }]) {
          const name = `${biome}/${tile.id} at ${x},${y}`;
          const [rows, ink] = terrainArt(biome, tile.id, x, y, open);
          checkRows(rows, name);
          if (ink) checkRows(ink, `${name} (ink)`);
        }
      }
    }
  }
  // An unknown region falls back to the shore rather than failing.
  checkRows(terrainArt('nowhere', 'wall', 3, 3, { n: true, s: true })[0], 'unknown region');
});

test('walls are drawn, bare ground is mostly empty, and wreckage depends only on the place', () => {
  for (const biome of Object.keys(BIOMES)) {
    let ink = 0;
    let wall = 0;
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 10; y++) {
        ink += terrainArt(biome, 'floor', x, y, {})[0].join('').replace(/ /g, '').length;
        wall += terrainArt(biome, 'wall', x, y, { n: false, s: false })[0].join('').replace(/ /g, '').length;
      }
    }
    assert.ok(ink / 200 < 3, `${biome}: bare ground carries ${ink / 200} marks a square, too busy`);
    assert.ok(wall / 200 > 6, `${biome}: a wall carries ${wall / 200} marks a square, too faint`);
  }
  assert.deepEqual(terrainArt('flats', 'junk', 9, 4, {}), terrainArt('flats', 'junk', 9, 4, {}));
});

test('the Low Light stands on five squares, with its door in the middle of its foot', () => {
  const solid = [];
  for (let dy = -4; dy <= 2; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const piece = lowLightPiece(dx, dy);
      if (!piece) continue;
      checkSprite(piece, `Low Light ${dx},${dy}`);
      solid.push(`${dx},${dy}`);
    }
  }
  // The drawing covers exactly the squares the rules make solid: the door, and the masonry.
  assert.deepEqual(solid.sort(), ['0,0', ...LOW_LIGHT_SQUARES.map(([dx, dy]) => `${dx},${dy}`)].sort());
  const door = lowLightPiece(0, 0);
  assert.equal(door.rows[2][2], ' ', 'the doorway is open');
  assert.ok(lowLightPiece(0, -2).ink.join('').includes('v'), 'the lantern has its own colour');
  assert.equal(lowLightPiece(0, 0), lowLightPiece(0, 0), 'pieces are cut once');
  // Put back together, the pieces make one tower: the shaft sits on the foot, the lantern on the shaft.
  assert.equal(lowLightPiece(0, -1).rows[2][0], '|');
  assert.equal(lowLightPiece(-1, 0).rows[0][4], '/');
  assert.equal(lowLightPiece(1, 0).rows[0][0], '\\');
});

const view = (over = {}) => ({ biome: 'shore', stretch: 1, miles: 90, seed: 12345, scroll: 0, lamp: true, snuffer: null, colors: BIOMES.shore.colors, ...over });
const count = (rows, marks) => rows.join('').split('').filter((ch) => marks.includes(ch)).length;

test('the horizon is a strip of the size asked for, in printable ASCII', () => {
  for (const [cols, rows] of [[40, 5], [64, 6], [97, 8], [140, 11], [220, 11]]) {
    for (const stretch of STRETCH_LIST) {
      const info = STRETCHES[stretch];
      const h = composeHorizon(view({ biome: info.biome, stretch, miles: info.miles, scroll: stretch * 37 }), cols, rows);
      assert.equal(h.text.length, rows);
      assert.equal(h.ink.length, rows);
      for (let r = 0; r < rows; r++) {
        assert.equal(h.text[r].length, cols, `stretch ${stretch}, ${cols}x${rows}, row ${r}`);
        assert.equal(h.ink[r].length, cols);
        assert.match(h.text[r], PRINTABLE);
      }
      assert.ok(count(h.ink, 'k') >= 6, `stretch ${stretch}: you are on the road`);
      assert.ok(count(h.ink, 'tT') >= 2, `stretch ${stretch}: the Low Light is on the horizon`);
      assert.ok(h.keeper < h.tower, 'you walk toward it, left to right');
    }
  }
});

test('the Low Light grows as the miles run out, and says how far it is', () => {
  let last = 0;
  for (const stretch of STRETCH_LIST) {
    const info = STRETCHES[stretch];
    const h = composeHorizon(view({ biome: info.biome, stretch, miles: info.miles }), 120, 11);
    const size = count(h.ink, 'tT');
    assert.ok(size >= last, `stretch ${stretch}: the tower shrank (${last} -> ${size})`);
    last = size;
    const all = h.text.join('\n');
    if (info.miles > 0) assert.ok(all.includes(`${info.miles} mi`), `stretch ${stretch}: no "${info.miles} mi"`);
    else assert.ok(!/\d mi/.test(all), 'at its foot there are no miles left to write');
    if (stretch < LAST_STRETCH) assert.equal(count(h.ink, 'T'), 1, `stretch ${stretch}: one lantern`);
  }
  for (let rows = 2; rows <= 14; rows++) {
    const art = towerArt(rows);
    assert.equal(art.length, Math.max(2, rows));
    assert.ok(art.every((row) => row.length === art[0].length), `tower of ${rows}: ragged rows`);
    assert.ok(art.join('').includes('O'), `tower of ${rows}: no lantern`);
  }
});

test('the man in the black slicker shows ahead of you or behind you, nearer as the gap closes', () => {
  const none = composeHorizon(view({ stretch: 4, biome: 'flats', miles: 58 }), 120, 8);
  assert.equal(none.snuffer, -1);
  assert.equal(count(none.ink, 'xw'), 0, 'not on the road: not in the picture');

  const far = composeHorizon(view({ stretch: 3, biome: 'flats', miles: 70, snuffer: { side: 'ahead', gap: 1 } }), 120, 8);
  const near = composeHorizon(view({ stretch: 3, biome: 'flats', miles: 70, snuffer: { side: 'ahead', gap: 0.1 } }), 120, 8);
  assert.ok(count(far.ink, 'x') > 0 && count(near.ink, 'x') > 0);
  assert.ok(far.snuffer > far.keeper && far.snuffer < far.tower, 'ahead: between you and the Low Light');
  assert.ok(near.snuffer > near.keeper && near.snuffer < far.snuffer, 'a smaller lead puts him nearer');

  const back = composeHorizon(view({ stretch: 4, biome: 'flats', miles: 58, snuffer: { side: 'behind', gap: 1 } }), 120, 8);
  const heels = composeHorizon(view({ stretch: 4, biome: 'flats', miles: 58, snuffer: { side: 'behind', gap: 0 } }), 120, 8);
  assert.ok(back.snuffer >= 0 && back.snuffer < back.keeper, 'behind: to your left');
  assert.ok(heels.snuffer < heels.keeper && heels.snuffer > back.snuffer, 'closing in');
  assert.ok(count(heels.ink, 'x') > 0);
  // His footprints lie between the two of you.
  assert.ok(count(far.ink, 'f') > 0);
});

test('the same view draws the same strip; walking on slides the wreckage but not the tower', () => {
  const a = composeHorizon(view({ stretch: 5, biome: 'wrecks', miles: 46, scroll: 240 }), 110, 8);
  const b = composeHorizon(view({ stretch: 5, biome: 'wrecks', miles: 46, scroll: 240 }), 110, 8);
  assert.deepEqual(a, b);
  const c = composeHorizon(view({ stretch: 5, biome: 'wrecks', miles: 46, scroll: 253 }), 110, 8);
  assert.notDeepEqual(a.text, c.text, 'the ground moved');
  assert.equal(a.tower, c.tower);
  assert.equal(a.keeper, c.keeper);
  const towerOf = (h) => h.ink.map((row, r) => [...row].map((k, col) => (k === 't' || k === 'T' ? h.text[r][col] : ' ')).join(''));
  assert.deepEqual(towerOf(a), towerOf(c), 'the Low Light stays where it is');
  // A region with no list of its own still draws.
  assert.equal(composeHorizon(view({ biome: 'nowhere' }), 60, 6).text.length, 6);
  // Too small a strip is brought up to the least that holds the picture.
  const tiny = composeHorizon(view(), 5, 1);
  assert.ok(tiny.text.length >= 4 && tiny.text[0].length >= 20);
});

test('the scenes at the head of the windows are whole pictures', () => {
  const scenes = [['intro'], ['call'], ['peddler'], ['light'], ['dark'], ...STRETCH_LIST.map((stretch) => ['dead', { stretch }])];
  for (const [name, opts] of scenes) {
    const rows = sceneText(name, opts);
    const label = opts ? `${name} ${JSON.stringify(opts)}` : name;
    assert.ok(rows.length >= 5 && rows.length <= 12, `${label}: ${rows.length} rows`);
    for (const row of rows) {
      assert.equal(row.length, rows[0].length, `${label}: ragged rows`);
      assert.ok(row.length <= 40, `${label}: ${row.length} columns do not fit a phone`);
      assert.match(row, PRINTABLE, label);
    }
    assert.ok(rows.join('').replace(/ /g, '').length > 30, `${label}: nearly empty`);
  }
  assert.notDeepEqual(sceneText('light'), sceneText('dark'), 'the two endings do not look alike');
  assert.deepEqual(sceneText('dead', { stretch: 3 }), sceneText('dead', { stretch: 3 }));
});
