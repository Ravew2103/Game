// The chase: the man in the black slicker ahead of you and behind you, the miles to the
// Low Light, the wreckage of the world before, and the telephones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, SAVE_VERSION } from '../src/game/game.js';
import { generateLevel } from '../src/game/mapgen.js';
import { drawChase, setupStalker, stalkerAt, stalkerLeftBehind, stalkerView, SNUFF_TURNS, PACE } from '../src/game/stalker.js';
import { exploreStep, travelStep, markSeenHere } from '../src/game/auto.js';
import { canSeePlayer } from '../src/game/ai.js';
import { distanceField } from '../src/core/path.js';
import { cheb } from '../src/core/grid.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { BIOMES, STRETCHES, LAST_STRETCH, LAMP_RADIUS, OIL_PER_CAN, STALKED_STRETCHES, STALKED_COUNT, milesText } from '../src/data/biomes.js';
import { CALLS, CHASE } from '../src/data/lore.js';
import { JUNK, JUNK_BY_BIOME, JUNK_COUNT, junkAt } from '../src/data/junk.js';

const LEGEND = {
  '#': T.WALL, '.': T.FLOOR, '+': T.DOOR, '>': T.STAIRS, '~': T.WATER, ':': T.CHASM,
  0: T.BARREL, '^': T.ANEMONE, '"': T.KELP, _: T.CRUST, j: T.JUNK,
};

/**
 * A real crossing with its map swapped for a test room, an empty log, and nobody on your trail.
 * '@' is you (and the way in), '>' the way on; the letters in `who` become creatures.
 */
function arena(rows, who = {}, seed = 'chase room') {
  const game = Game.create(seed);
  const h = rows.length;
  const w = rows[0].length;
  const tiles = new Uint8Array(w * h);
  const spawns = [];
  game.exit = null;
  rows.forEach((row, y) => {
    assert.equal(row.length, w, 'crooked room');
    [...row].forEach((ch, x) => {
      if (ch === '@') {
        game.player.x = x;
        game.player.y = y;
        tiles[y * w + x] = T.FLOOR;
      } else if (who[ch]) {
        const [kind, state = 'hunt'] = [].concat(who[ch]);
        spawns.push({ kind, x, y, state });
        tiles[y * w + x] = T.FLOOR;
      } else {
        assert.ok(ch in LEGEND, `unknown character in the room: ${ch}`);
        tiles[y * w + x] = LEGEND[ch];
        if (ch === '>') game.exit = [x, y];
      }
    });
  });
  game.map = {
    w,
    h,
    tiles,
    explored: new Uint8Array(w * h),
    visible: new Uint8Array(w * h),
    ward: new Uint8Array(w * h),
    tracks: new Uint8Array(w * h),
  };
  game.center = null;
  game.flags = {};
  game.fields = {};
  game.terrain++;
  game.monsters = [];
  game.items = [];
  game.stalker = null;
  game.entry = [game.player.x, game.player.y];
  game.progress = 0;
  game.span = 0;
  for (const spawn of spawns) game.addMonster(spawn);
  game.computeFov();
  game.updateProgress();
  game.interrupt = false;
  game.messages.length = 0;
  return game;
}

/** He is ahead of you: standing at (x, y) with a can of oil at his feet, the way the game leaves him. */
function putAhead(game, x, y, extra = {}) {
  game.stalker = { mode: 'ahead', here: true, done: false, seen: false, x, y, wait: 1, steps: 10, first: 10, stuck: 0, ...extra };
  game.items.push({ kind: 'oil', x, y, qty: 1, gift: true });
  return game.stalker;
}

/** He has doubled back: still to come in (`timer` turns from now), or already standing at (x, y). */
function putBehind(game, { x = 0, y = 0, timer = 0 } = {}) {
  game.stalker = {
    mode: 'behind', here: timer === 0, done: false, seen: false, x, y, timer, beat: 0, stuck: 0, warned: false, waited: false,
  };
  return game.stalker;
}

/** How many lines of the log, from line `from` on, say this. */
const heard = (game, line, from = 0) => game.messages.slice(from).filter((m) => m.text.includes(line)).length;
const sightings = (game, from = 0) => CHASE.sighting.reduce((n, line) => n + heard(game, line, from), 0);
const tileOf = (game, x, y) => game.map.tiles[y * game.map.w + x];
const print = (game, x, y) => game.map.tracks[y * game.map.w + x];
const printCount = (game) => game.map.tracks.reduce((n, v) => n + (v ? 1 : 0), 0);
const xy = (w, i) => [i % w, (i / w) | 0];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Closes whatever window is waiting, the way a player in a hurry would. */
function settle(game) {
  while (game.pending.length) {
    if (game.pending[0].type === 'levelup') game.choosePerk(0);
    else game.dismiss();
  }
}

/** Walks you along `cells` (square indices, each next to the one before), opening doors on the way. */
function walk(game, cells) {
  const { map, player: p } = game;
  for (const cell of cells) {
    const [x, y] = xy(map.w, cell);
    for (let tries = 0; p.x !== x || p.y !== y; tries++) {
      assert.equal(cheb(p.x, p.y, x, y), 1, `(${x},${y}) is not next to (${p.x},${p.y})`);
      assert.ok(tries < 3, `stuck at (${p.x},${p.y}) on the way to (${x},${y})`);
      game.move(x - p.x, y - p.y);
      settle(game);
      assert.equal(game.over, null);
    }
  }
}

/** A stretch of a real crossing with nothing alive on it but you and, if he is there, him. */
function stretchOf(seed, stretch, opts) {
  const game = Game.create(seed);
  if (stretch > 1 || opts) game.enterLevel(stretch, opts);
  game.monsters = [];
  return game;
}

// ---------------------------------------------------------------------------
// Which stretches he doubles back on

test('the stretches where he doubles back are drawn from the seed, three to a crossing', () => {
  assert.deepEqual(drawChase('tide-bone-417'), drawChase('tide-bone-417'));
  const drawn = new Set();
  const draws = new Set();
  for (let k = 0; k < 300; k++) {
    const seed = `draw-${k}`;
    const { stalked, told } = drawChase(seed);
    assert.equal(stalked.length, STALKED_COUNT, seed);
    assert.equal(new Set(stalked).size, stalked.length, `${seed}: the same stretch twice`);
    for (const s of stalked) assert.ok(STALKED_STRETCHES.includes(s), `${seed}: stretch ${s}`);
    assert.deepEqual(stalked, [...stalked].sort((a, b) => a - b), `${seed}: in order`);
    assert.ok(!stalked.includes(1) && !stalked.includes(LAST_STRETCH), seed);
    assert.equal(told, false);
    for (const s of stalked) drawn.add(s);
    draws.add(stalked.join(','));
  }
  assert.deepEqual([...drawn].sort((a, b) => a - b), [...STALKED_STRETCHES].sort((a, b) => a - b), 'every stretch on the list comes up');
  assert.ok(draws.size > 10, `only ${draws.size} different draws in 300 crossings`);

  // The crossing keeps the draw it was dealt.
  for (const seed of ['chase-0', 'chase-1', 'chase-2']) {
    const g = Game.create(seed);
    assert.deepEqual(g.chase.stalked, drawChase(seed).stalked);
    for (const s of range(2, LAST_STRETCH)) {
      g.enterLevel(s);
      const behind = !!g.stalker && g.stalker.mode === 'behind';
      assert.equal(behind, g.chase.stalked.includes(s), `${seed}, stretch ${s}`);
    }
    assert.deepEqual(g.chase.stalked, drawChase(seed).stalked, 'and it does not change on the way');
  }
});

test('the rooms of these tests set him up the way the game does', () => {
  const real = Game.create('chase-0');
  const room = arena(['####', '#@.#', '####']);
  assert.deepEqual(Object.keys(putAhead(room, 2, 1)).sort(), Object.keys(real.stalker).sort());
  assert.deepEqual(room.items[0], real.items.find((it) => it.gift) && { ...real.items.find((it) => it.gift), x: 2, y: 1 });
  real.enterLevel(real.chase.stalked[0]);
  assert.deepEqual(Object.keys(putBehind(room, { timer: 5 })).sort(), Object.keys(real.stalker).sort());
  assert.deepEqual(Object.keys(room.map).sort(), Object.keys(real.map).sort());
});

// ---------------------------------------------------------------------------
// Ahead of you

test('where he is ahead, his prints lead from the way in to where he stands, with a can of oil at his feet', () => {
  let stretches = 0;
  let underYourFeet = 0;
  let howFar = 0;
  for (let k = 0; k < 12; k++) {
    const seed = `chase-${k}`;
    for (const stretch of [1, 2, 6]) {
      stretches++;
      const g = Game.create(seed);
      // What the log says on arrival: from the first line on the first stretch, from here on the others.
      const from = stretch > 1 ? g.messages.length : 0;
      if (stretch > 1) g.enterLevel(stretch);
      const label = `${seed}, stretch ${stretch}`;
      const { map } = g;
      const { trail } = generateLevel(seed, stretch);
      const s = g.stalker;
      assert.ok(!g.chase.stalked.includes(stretch), label);
      assert.deepEqual(
        { mode: s.mode, here: s.here, done: s.done, seen: s.seen, wait: s.wait, stuck: s.stuck },
        { mode: 'ahead', here: true, done: false, seen: false, wait: 1, stuck: 0 },
        label,
      );

      // He stands on the trail, on bare ground, somewhere past the first dozen squares and short of the way on.
      const stop = trail.indexOf(s.y * map.w + s.x);
      assert.equal(stop, s.steps, `${label}: he is not on the trail`);
      assert.equal(s.first, s.steps);
      assert.ok(stop >= Math.min(12, trail.length - 2) && stop <= trail.length - 2, `${label}: square ${stop} of ${trail.length}`);
      // Roughly half to two thirds of the way along: far enough that you do not see him from the way in.
      const along = stop / (trail.length - 1);
      assert.ok(along > 0.4 && along < 0.9, `${label}: he stands ${Math.round(along * 100)}% of the way along`);
      howFar += along;
      assert.equal(g.isVisible(s.x, s.y), false, `${label}: he is in sight from the way in`);
      assert.equal(tileOf(g, s.x, s.y), T.FLOOR, label);
      assert.equal(g.monsterAt(s.x, s.y), null, label);
      assert.equal(stalkerAt(g, s.x, s.y), true);
      assert.equal(stalkerAt(g, g.player.x, g.player.y), false);

      // What he left for you is under him, and it is the only thing on the stretch marked as his.
      const gifts = g.items.filter((it) => it.gift);
      assert.deepEqual(gifts, [{ kind: 'oil', x: s.x, y: s.y, qty: 1, gift: true }], label);

      // Prints: only on the trail, only between the way in and him, only where the ground takes a print.
      const onTrail = new Map(trail.map((cell, i) => [cell, i]));
      let prints = 0;
      for (let i = 0; i < map.tracks.length; i++) {
        if (!map.tracks[i]) continue;
        prints++;
        assert.ok(map.tracks[i] === 1 || map.tracks[i] === 2, `${label}: print ${map.tracks[i]}`);
        assert.ok(onTrail.has(i), `${label}: a print off the trail at (${xy(map.w, i)})`);
        assert.ok(onTrail.get(i) >= 1 && onTrail.get(i) < stop, `${label}: a print at square ${onTrail.get(i)} of the trail, and he stands at ${stop}`);
        assert.ok(map.tiles[i] === T.FLOOR || map.tiles[i] === T.RUBBLE, `${label}: a print on ${TILES[map.tiles[i]].name}`);
      }
      assert.ok(prints >= 4, `${label}: only ${prints} prints`);
      // They start right at the way in: the first four squares of the trail are printed, wherever the ground
      // takes a print (kelp and brine do not) ...
      for (const cell of trail.slice(1, 5)) {
        const takes = map.tiles[cell] === T.FLOOR || map.tiles[cell] === T.RUBBLE;
        assert.equal(map.tracks[cell] > 0, takes, `${label}: (${xy(map.w, cell)}), next to the way in, is ${TILES[map.tiles[cell]].name}`);
      }
      // ... so the first of them is never farther off than your lamp reaches.
      const nearest = trail.findIndex((cell, i) => i > 0 && map.tracks[cell] > 0);
      assert.ok(nearest >= 1 && nearest <= LAMP_RADIUS, `${label}: the first print is ${nearest} squares up the trail`);
      const [nx, ny] = xy(map.w, trail[nearest]);
      assert.ok(cheb(nx, ny, g.entry[0], g.entry[1]) <= LAMP_RADIUS, label);
      if (nearest === 1) underYourFeet++;
      // And the wind has taken some of the rest.
      assert.ok(prints < stop - 1 || stop < 8, `${label}: an unbroken line of ${prints} prints`);

      // The log says so: the first time in full, after that in passing.
      assert.equal(heard(g, stretch === 1 ? CHASE.tracks : CHASE.tracksAgain, from), 1, label);
      assert.equal(heard(g, stretch === 1 ? CHASE.tracksAgain : CHASE.tracks, from), 0, label);
      assert.equal(heard(g, CHASE.noTracks, from), 0, label);
      assert.equal(g.chase.told, true);
    }
  }
  // Nearly always the very first step you take is in his prints.
  assert.ok(underYourFeet >= stretches - 3, `his prints start at the way in on only ${underYourFeet} of ${stretches} stretches`);
  const mean = howFar / stretches;
  assert.ok(mean > 0.5 && mean < 0.75, `on average he stands ${Math.round(mean * 100)}% of the way along`);
});

test('he never doubles back on the first stretch, and at the Low Light his prints go straight to the door', () => {
  for (let k = 0; k < 40; k++) {
    const g = Game.create(`first-${k}`);
    assert.equal(g.stalker.mode, 'ahead');
    assert.ok(!g.chase.stalked.includes(1));
    assert.equal(heard(g, CHASE.tracks), 1);
  }
  const g = Game.create('chase-0');
  const from = g.messages.length;
  g.enterLevel(LAST_STRETCH);
  assert.equal(g.stalker, null, 'out here he is nowhere: he is the one waiting at the door');
  assert.equal(stalkerView(g), null);
  const { trail, bossAt } = generateLevel('chase-0', LAST_STRETCH);
  const { map } = g;
  assert.deepEqual(xy(map.w, trail[0]), [g.player.x, g.player.y]);
  assert.deepEqual(xy(map.w, trail[trail.length - 1]), bossAt);
  const onTrail = new Set(trail);
  let prints = 0;
  for (let i = 0; i < map.tracks.length; i++) {
    if (!map.tracks[i]) continue;
    prints++;
    assert.ok(onTrail.has(i), `a print off the trail at (${xy(map.w, i)})`);
  }
  assert.ok(prints >= 4);
  assert.ok(!g.items.some((it) => it.gift), 'no gift at the last door');
  for (const line of [CHASE.tracks, CHASE.tracksAgain, CHASE.noTracks, CHASE.phone]) assert.equal(heard(g, line, from), 0, line);
});

test('if the square where he would stand is taken he stands a little farther on; with nowhere to stand he has gone on', () => {
  // A straight shore, twenty squares from the way in to the way on. Left to himself he stops at square 12, 13 or 14.
  const shore = (marks = {}) => {
    const row = [...'#@..................>#'];
    for (const [x, ch] of Object.entries(marks)) row[x] = ch;
    const game = arena(['#'.repeat(row.length), row.join(''), '#'.repeat(row.length)], { r: ['rat', 'sleep'] });
    const trail = range(1, 20).map((x) => 1 * game.map.w + x);
    return { game, trail, set: (level = { trail }) => setupStalker(game, level) };
  };
  const gone = { mode: 'ahead', here: false, done: true, seen: false, x: 0, y: 0, wait: 0, steps: 0, first: -1, stuck: 0 };
  const printed = (game) => range(1, 20).filter((x) => print(game, x, 1) > 0);

  const plain = shore();
  plain.set();
  let s = plain.game.stalker;
  assert.ok(s.here && s.steps >= 12 && s.steps <= 14, `he stands at square ${s.steps}`);
  assert.deepEqual([s.x, s.y, s.first], [1 + s.steps, 1, s.steps]);
  assert.deepEqual(plain.game.items, [{ kind: 'oil', x: s.x, y: 1, qty: 1, gift: true }]);
  assert.ok(printed(plain.game).length >= 4 && printed(plain.game).every((x) => x >= 2 && x < s.x), `prints at ${printed(plain.game)}`);

  // Kelp where he would stand (it takes no print either): the first bare ground after it.
  const kelp = shore({ 13: '"', 14: '"', 15: '"' });
  kelp.set();
  s = kelp.game.stalker;
  assert.deepEqual([s.here, s.x, s.steps], [true, 16, 15]);
  assert.deepEqual(printed(kelp.game).filter((x) => x >= 13 && x <= 15), [], 'no prints in the kelp');
  assert.deepEqual(kelp.game.itemsAt(16, 1).map((it) => it.gift), [true]);

  // A creature asleep on that square: one farther.
  const taken = shore({ 13: '"', 14: '"', 15: '"', 16: 'r' });
  taken.set();
  assert.deepEqual([taken.game.stalker.here, taken.game.stalker.x], [true, 17]);
  assert.equal(taken.game.monsterAt(16, 1).kind, 'rat');

  // You, dropped through the crust onto it: one farther.
  const fallen = shore({ 13: '"', 14: '"', 15: '"' });
  fallen.game.player.x = 16;
  fallen.set();
  assert.deepEqual([fallen.game.stalker.here, fallen.game.stalker.x], [true, 17]);

  // Nothing but kelp from there to the way on: he did not wait. His prints as far as they show, and no can of oil.
  const none = shore({ 13: '"', 14: '"', 15: '"', 16: '"', 17: '"', 18: '"', 19: '"' });
  none.set();
  assert.deepEqual(none.game.stalker, gone);
  assert.deepEqual(none.game.items, []);
  assert.ok(printed(none.game).length >= 4 && printed(none.game).every((x) => x >= 2 && x <= 12), `prints at ${printed(none.game)}`);
  assert.deepEqual(stalkerView(none.game), { side: 'ahead', gap: 1 });
  for (let i = 0; i < 5; i++) none.game.wait();
  assert.deepEqual(none.game.stalker, gone, 'and nothing more happens');

  // A way on a few steps from the way in: the same.
  const short = shore();
  short.set({ trail: short.trail.slice(0, 5) });
  assert.deepEqual(short.game.stalker, gone);
  assert.deepEqual(printed(short.game), [2, 3, 4]);
  assert.deepEqual(short.game.items, []);

  // No trail at all (a stretch nobody could cross): nothing breaks.
  const lost = shore();
  lost.set({});
  assert.deepEqual([lost.game.stalker, printCount(lost.game), lost.game.items.length], [gone, 0, 0]);

  // The same shore on a crossing where he doubles back here: whatever prints there were are gone.
  kelp.game.map.tracks.fill(1);
  kelp.game.chase.stalked = [kelp.game.stretch];
  kelp.set();
  assert.deepEqual([kelp.game.stalker.mode, kelp.game.stalker.here], ['behind', false]);
  assert.equal(printCount(kelp.game), 0);
});

test('the first sight of him is news, once; which line depends on the stretch', () => {
  for (const stretch of range(1, 6)) {
    const g = arena(['##########', '#@......>#', '##########']);
    g.stretch = stretch;
    const s = putAhead(g, 4, 1);
    assert.equal(g.interrupt, false);
    g.computeFov();
    assert.equal(s.seen, true, `stretch ${stretch}`);
    assert.equal(g.interrupt, true, 'the autopilot stops for him');
    assert.deepEqual(g.messages.map((m) => m.text), [CHASE.sighting[stretch % CHASE.sighting.length]]);
    assert.equal(g.messages[0].cls, 'lore');
    g.computeFov();
    assert.equal(g.messages.length, 1, 'seen once is seen');
    assert.equal(s.here, true, 'looking does not move him');
  }
  // Every one of the lines gets its turn.
  assert.ok(CHASE.sighting.length <= 6);

  // Out of sight, no news.
  const far = arena(['####################', '#@................>#', '####################']);
  const s = putAhead(far, 15, 1);
  far.computeFov();
  assert.equal(far.isVisible(15, 1), false);
  assert.deepEqual([s.seen, far.interrupt, far.messages.length], [false, false, 0]);
});

test('once you have seen him he walks on to the way on, leaving prints and his can of oil', () => {
  const g = arena(['##########', '#@..S...>#', '##########'].map((row) => row.replace('S', '.')));
  const { map, player: p } = g;
  const s = putAhead(g, 4, 1);
  g.computeFov();
  assert.equal(s.seen, true);
  assert.ok(g.describe(4, 1).includes(CHASE.lookAhead));
  assert.ok(g.describe(4, 1).includes('Can of lamp oil.'), g.describe(4, 1));
  const field = g.exitField();
  assert.equal(field[1 * map.w + 4], 4);

  // One turn standing, so that you are sure of what you saw.
  assert.equal(g.wait(), true);
  assert.deepEqual([s.x, s.y, s.here], [4, 1, true]);
  assert.equal(printCount(g), 0);

  // Then a square a turn, straight down the way on.
  for (const x of [5, 6, 7]) {
    g.wait();
    assert.deepEqual([s.x, s.y, s.here, s.done], [x, 1, true, false]);
    assert.equal(field[s.y * map.w + s.x], 8 - x, 'each step takes him nearer the way on');
    assert.ok(print(g, x - 1, 1) > 0, `a print where he stood, at (${x - 1},1)`);
    assert.equal(print(g, x, 1), 0, 'none yet where he stands');
  }
  assert.equal(heard(g, CHASE.walkedOn), 1, 'said once, at his first step');
  assert.equal(heard(g, CHASE.gone), 0);
  assert.equal(stalkerAt(g, 7, 1), true);

  g.wait();
  assert.deepEqual([s.x, s.y, s.here, s.done], [8, 1, false, true]);
  assert.equal(heard(g, CHASE.gone), 1);
  assert.equal(stalkerAt(g, 8, 1), false);
  assert.deepEqual(range(1, 8).map((x) => (print(g, x, 1) ? 1 : 0)), [0, 0, 0, 1, 1, 1, 1, 0]);
  assert.ok(g.describe(5, 1).includes(CHASE.lookTracks));
  assert.ok(!g.describe(2, 1).includes(CHASE.lookTracks));
  for (let i = 0; i < 5; i++) g.wait();
  assert.deepEqual([s.here, s.done, g.messages.length], [false, true, 3], 'and that is the last of him on this stretch');

  // What he left is still where he stood. It goes on the belt like any other can.
  assert.deepEqual(g.itemsAt(4, 1), [{ kind: 'oil', x: 4, y: 1, qty: 1, gift: true }]);
  const cans = p.belt.oil;
  walk(g, [1 * map.w + 2, 1 * map.w + 3]);
  assert.equal(heard(g, CHASE.gift), 0);
  walk(g, [1 * map.w + 4]);
  assert.equal(p.belt.oil, cans + 1);
  assert.equal(g.items.length, 0);
  assert.equal(heard(g, `You stow: can of lamp oil. ${CHASE.gift}`), 1);

  // An ordinary can says nothing about him.
  g.items.push({ kind: 'oil', x: 5, y: 1, qty: 1 });
  walk(g, [1 * map.w + 5]);
  assert.equal(p.belt.oil, cans + 2);
  assert.equal(heard(g, CHASE.gift), 1);
});

test('on a real stretch he goes all the way to the way on, a square a turn, opening the doors in his way', () => {
  let doorsOpened = 0;
  for (const [seed, stretch] of [['chase-0', 1], ['chase-1', 1], ['chase-0', 5], ['chase-2', 6], ['chase-3', 6], ['chase-5', 5]]) {
    const label = `${seed}, stretch ${stretch}`;
    const g = stretchOf(seed, stretch);
    const { map, player: p } = g;
    const { trail } = generateLevel(seed, stretch);
    const s = g.stalker;
    assert.deepEqual([s.mode, s.here, s.seen], ['ahead', true, false], label);
    const stood = [s.x, s.y];

    // You come up the trail to the square right behind him.
    [p.x, p.y] = xy(map.w, trail[s.steps - 1]);
    const from = g.messages.length;
    g.interrupt = false;
    g.computeFov();
    assert.equal(s.seen, true, label);
    assert.equal(g.interrupt, true, label);
    assert.equal(heard(g, CHASE.sighting[stretch % CHASE.sighting.length], from), 1, label);
    assert.equal(sightings(g, from), 1, label);

    const doors = () => map.tiles.reduce((n, t) => n + (t === T.DOOR ? 1 : 0), 0);
    const doorsBefore = doors();
    const far = g.exitField()[s.y * map.w + s.x];
    assert.equal(far, trail.length - 1 - s.steps, `${label}: the trail is the short way`);
    const path = [[s.x, s.y]];
    let turns = 0;
    let last = far;
    while (s.here) {
      g.wait();
      turns++;
      assert.ok(turns < 300, `${label}: he never gets there`);
      const now = g.exitField()[s.y * map.w + s.x];
      assert.ok(now === last || now === last - 1, `${label}: from ${last} squares off to ${now}`);
      if (now < last) path.push([s.x, s.y]);
      last = now;
    }
    const opened = doorsBefore - doors();
    doorsOpened += opened;
    assert.deepEqual([s.x, s.y], g.exit, `${label}: he went out by the way on`);
    assert.deepEqual([s.here, s.done], [false, true], label);
    assert.equal(turns, 1 + far + opened, `${label}: one turn standing, ${far} squares, ${opened} doors`);
    assert.equal(path.length, far + 1);
    // A print on every square he left that takes one.
    for (const [x, y] of path.slice(0, -1)) {
      const t = tileOf(g, x, y);
      if (t === T.FLOOR || t === T.RUBBLE) assert.ok(print(g, x, y) > 0, `${label}: no print at (${x},${y})`);
      else assert.equal(print(g, x, y), 0, `${label}: a print on ${TILES[t].name}`);
    }
    assert.equal(g.turn, turns);
    assert.equal(p.hp, p.hpMax, 'he does you no harm on the way');

    // The can is where he stood, one step from you.
    assert.equal(g.itemsAt(stood[0], stood[1]).filter((it) => it.gift).length, 1, label);
    const cans = p.belt.oil;
    walk(g, [stood[1] * map.w + stood[0]]);
    assert.equal(p.belt.oil, cans + 1, label);
    assert.equal(heard(g, CHASE.gift, from), 1, label);
    assert.ok(!g.items.some((it) => it.gift));
  }
  assert.ok(doorsOpened > 0, 'none of these stretches put a door in his way: pick one that does');
});

test('if you get past him without ever seeing him, he had already gone on: his prints lead onward', () => {
  // Two ways round to the way on. He waits on the lower one; you take the upper one.
  const g = arena([
    '###############',
    '#@............#',
    '#.###########.#',
    '#............>#',
    '###############',
  ]);
  const { map, player: p } = g;
  const s = putAhead(g, 7, 3);
  const field = g.exitField();
  const mine = () => field[p.y * map.w + p.x];
  const his = field[3 * map.w + 7];
  assert.deepEqual([mine(), his], [13, 6]);

  // He waits for as long as it takes.
  for (let i = 0; i < 30; i++) g.wait();
  assert.deepEqual([s.here, s.seen, s.x, s.y], [true, false, 7, 3]);
  assert.equal(printCount(g), 0);

  // Still farther from the way on than he is: he stays where he is.
  walk(g, range(2, 7).map((x) => 1 * map.w + x));
  assert.equal(mine(), his + 1);
  assert.deepEqual([s.here, s.done, s.seen], [true, false, false]);
  assert.equal(printCount(g), 0);

  // Level with him: he was never there.
  walk(g, [1 * map.w + 8]);
  assert.equal(mine(), his);
  assert.deepEqual([s.here, s.done, s.seen], [false, true, false]);
  assert.equal(stalkerAt(g, 7, 3), false);
  assert.equal(sightings(g), 0, 'you never saw him');
  assert.equal(g.messages.length, 0, 'and nothing is said about it');
  // His prints go on from where he stood to the way on: six, then the wind takes three.
  assert.deepEqual(range(1, 13).map((x) => (print(g, x, 3) ? 1 : 0)), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0]);
  assert.equal(printCount(g), 6);

  // The can stayed behind.
  assert.deepEqual(g.itemsAt(7, 3), [{ kind: 'oil', x: 7, y: 3, qty: 1, gift: true }]);
  const cans = p.belt.oil;
  walk(g, [...range(9, 12).map((x) => 1 * map.w + x), 2 * map.w + 13, 3 * map.w + 12, ...range(7, 11).reverse().map((x) => 3 * map.w + x)]);
  assert.equal(p.belt.oil, cans + 1);
  assert.equal(heard(g, CHASE.gift), 1);

  // On a long way the prints come in runs of six, with gaps of three.
  const long = arena(['########################', '#@....................>#', '########################']);
  const t = putAhead(long, 2, 1);
  long.player.x = 20;
  long.wait();
  assert.deepEqual([t.here, t.done, t.seen], [false, true, false]);
  assert.deepEqual(
    range(2, 21).map((x) => (print(long, x, 1) ? 1 : 0)),
    [1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1],
  );

  // The same on real ground: you are at the way on before you have laid eyes on him.
  for (const seed of ['chase-2', 'chase-4']) {
    const real = stretchOf(seed, 1);
    const r = real.stalker;
    const stood = [r.x, r.y];
    const before = Uint8Array.from(real.map.tracks);
    const exitField = real.exitField();
    const hisWay = exitField[r.y * real.map.w + r.x];
    [real.player.x, real.player.y] = real.exit;
    const from = real.messages.length;
    real.wait();
    assert.deepEqual([r.here, r.done, r.seen], [false, true, false], seed);
    assert.equal(sightings(real, from), 0, seed);
    assert.ok(print(real, stood[0], stood[1]) > 0, `${seed}: the new prints start where he stood`);
    let fresh = 0;
    for (let i = 0; i < before.length; i++) {
      if (before[i] || !real.map.tracks[i]) continue;
      fresh++;
      assert.ok(exitField[i] > 0 && exitField[i] <= hisWay, `${seed}: a new print at (${xy(real.map.w, i)}), which is not on his way on`);
    }
    assert.ok(fresh >= 4, `${seed}: only ${fresh} new prints`);
    assert.equal(real.itemsAt(stood[0], stood[1]).filter((it) => it.gift).length, 1, seed);
  }
});

// ---------------------------------------------------------------------------
// Behind you

test('where he has doubled back there are no prints, no can of oil, and the log says so', () => {
  for (const seed of ['chase-0', 'chase-1', 'chase-2', 'chase-3']) {
    const stalked = drawChase(seed).stalked;
    for (const stretch of range(2, LAST_STRETCH - 1)) {
      const g = Game.create(seed);
      const from = g.messages.length;
      g.enterLevel(stretch);
      const label = `${seed}, stretch ${stretch}`;
      const lines = g.messages.slice(from).map((m) => m.text);
      assert.equal(lines[0], `${g.biome.name}: ${milesText(STRETCHES[stretch].miles)}.`, label);
      if (!stalked.includes(stretch)) {
        assert.equal(g.stalker.mode, 'ahead', label);
        assert.ok(lines.includes(CHASE.tracksAgain) && !lines.includes(CHASE.noTracks), label);
        continue;
      }
      const s = g.stalker;
      assert.ok(Number.isInteger(s.timer) && s.timer >= 40 && s.timer <= 60, `${label}: he comes in after ${s.timer} turns`);
      assert.deepEqual(s, {
        mode: 'behind', here: false, done: false, seen: false, x: 0, y: 0, timer: s.timer, beat: 0, stuck: 0, warned: false, waited: false,
      }, label);
      assert.equal(printCount(g), 0, `${label}: prints`);
      assert.ok(!g.items.some((it) => it.gift), `${label}: a can of his`);
      assert.equal(lines.filter((line) => line === CHASE.noTracks).length, 1, label);
      assert.equal(g.messages.find((m) => m.text === CHASE.noTracks).cls, 'warn');
      assert.ok(!lines.includes(CHASE.tracks) && !lines.includes(CHASE.tracksAgain), label);
      assert.ok(lines.indexOf(CHASE.noTracks) > 0, 'after the name of the place');
      assert.equal(stalkerLeftBehind(g), false, 'he is not on the stretch yet');
      assert.equal(stalkerView(g), null);
      assert.deepEqual(g.entry, [g.player.x, g.player.y]);
    }
  }
});

test('he comes in by the way you came, after a while, and not under your eyes if he can help it', () => {
  const corridor = ['####################', '#@.................#', '####################'];

  // You walk off down the shore: once his time is up and you are out of sight of the way in, there he is.
  const g = arena(corridor);
  const s = putBehind(g, { timer: 12 });
  for (let k = 1; k <= 11; k++) {
    assert.equal(g.move(1, 0), true);
    assert.equal(s.here, false, `turn ${k}: too soon`);
  }
  assert.equal(g.messages.length, 0);
  g.interrupt = false;
  assert.equal(g.move(1, 0), true);
  assert.equal(g.isVisible(1, 1), false);
  assert.deepEqual([s.here, s.done, s.x, s.y], [true, false, 1, 1], 'he stands where you came in');
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[CHASE.behind, 'bad']]);
  assert.equal(g.interrupt, true);
  assert.equal(stalkerLeftBehind(g), true);
  assert.equal(stalkerAt(g, 1, 1), true);

  // You stay by the way in: he gives you forty turns more, and then comes in anyway, right beside you.
  const stay = arena(corridor);
  const t = putBehind(stay, { timer: 5 });
  for (let k = 1; k <= 5 + 39; k++) {
    stay.wait();
    assert.equal(t.here, false, `turn ${k}: you are watching the way in`);
  }
  stay.wait();
  assert.deepEqual([t.here, t.x, t.y], [true, 2, 1]);
  assert.equal(heard(stay, CHASE.behind), 1);

  // Seven squares off in the dark is far enough; six is not.
  const dark = arena(corridor);
  dark.stretch = 9;
  dark.player.lamp = 'off';
  dark.computeFov();
  assert.equal(dark.visionRadius(), BIOMES.trench.ambient);
  const u = putBehind(dark, { timer: 3 });
  for (let k = 1; k <= 6; k++) {
    dark.move(1, 0);
    assert.equal(dark.isVisible(1, 1), k <= dark.visionRadius());
    assert.equal(u.here, false, `${k} squares from the way in`);
  }
  dark.move(1, 0);
  assert.equal(cheb(dark.player.x, dark.player.y, 1, 1), 7);
  assert.deepEqual([u.here, u.x, u.y], [true, 1, 1]);

  // Near the way in but with a wall between: still too near.
  const nook = arena([
    '#########',
    '#@#.....#',
    '#.......#',
    '#########',
  ]);
  const v = putBehind(nook, { timer: 2 });
  walk(nook, [2 * nook.map.w + 2, 1 * nook.map.w + 3]);
  for (let k = 0; k < 20; k++) nook.wait();
  assert.equal(nook.isVisible(1, 1), false);
  assert.equal(v.here, false);

  // In sight of the way in from far off: he waits out the forty turns as well.
  const open = arena(corridor);
  const w = putBehind(open, { timer: 1 });
  walk(open, range(2, 8).map((x) => 1 * open.map.w + x));
  assert.equal(cheb(open.player.x, 1, 1, 1), 7);
  assert.equal(open.isVisible(1, 1), true);
  for (let k = 0; k < 20; k++) open.wait();
  assert.equal(w.here, false);

  // Shut in between two doors: he does not turn up standing in a doorway, but beyond it, and lets himself in.
  const cell = arena(['#######', '#.+@+.#', '#######']);
  const c = putBehind(cell, { timer: 1 });
  for (let k = 1; k <= 40; k++) {
    cell.wait();
    assert.equal(c.here, false, `turn ${k}`);
  }
  cell.wait();
  assert.deepEqual([c.here, c.x, c.y], [true, 1, 1]);
  assert.deepEqual([tileOf(cell, 2, 1), tileOf(cell, 4, 1)], [T.DOOR, T.DOOR]);
  for (let k = 0; k < 3 * PACE && c.here; k++) cell.wait();
  assert.equal(tileOf(cell, 2, 1), T.DOOR_OPEN);
  assert.deepEqual([c.here, c.x, cell.stats.snuffed], [false, 2, 1]);
});

test('on a real stretch he turns up at the way in when his time is up', () => {
  for (const [seed, stretch] of [['chase-0', 3], ['chase-1', 5], ['chase-2', 7], ['chase-0', 9]]) {
    const label = `${seed}, stretch ${stretch}`;
    // You are long gone from the way in: he steps onto the very square you came in by.
    const g = stretchOf(seed, stretch);
    const s = g.stalker;
    const { timer } = s;
    const [ex, ey] = g.entry;
    [g.player.x, g.player.y] = g.exit;
    g.computeFov();
    assert.ok(cheb(ex, ey, g.exit[0], g.exit[1]) > 8 && !g.isVisible(ex, ey), `${label}: pick a stretch with its ends farther apart`);
    const from = g.messages.length;
    for (let k = 1; k < timer; k++) {
      g.wait();
      assert.equal(s.here, false, `${label}, turn ${k} of ${timer}`);
    }
    assert.equal(heard(g, CHASE.behind, from), 0);
    g.interrupt = false;
    g.wait();
    assert.deepEqual([s.here, s.done, s.x, s.y], [true, false, ex, ey], label);
    assert.equal(heard(g, CHASE.behind, from), 1, label);
    assert.equal(g.interrupt, true, label);
    assert.equal(stalkerLeftBehind(g), true);

    // You never left the way in: he gives you the forty turns, then comes in next to you.
    const home = stretchOf(seed, stretch);
    const h = home.stalker;
    assert.equal(h.timer, timer, 'the same stretch, the same wait');
    for (let k = 1; k < timer + 40; k++) {
      home.wait();
      assert.equal(h.here, false, `${label}, turn ${k} of ${timer + 40}`);
    }
    home.wait();
    assert.equal(h.here, true, label);
    assert.ok(cheb(h.x, h.y, ex, ey) >= 1 && cheb(h.x, h.y, ex, ey) <= 2, `${label}: he came in at (${h.x},${h.y}), and the way in is (${ex},${ey})`);
    const ground = tileOf(home, h.x, h.y);
    assert.ok(TILES[ground].pass && ground !== T.DOOR, `${label}: he came in on ${TILES[ground].name}`);
    assert.equal(heard(home, CHASE.behind), 1, label);
  }
});

test('behind you he takes one step for every two turns of yours, and snuffs the lamp if he reaches you', () => {
  assert.equal(PACE, 2);
  const room = ['######################', '#..........@.........#', '######################'];
  const g = arena(room);
  const { player: p } = g;
  const s = putBehind(g, { x: 1, y: 1 });
  const oil = p.oil;
  p.aim = true;

  // Ten squares off: nine steps bring him next to you.
  for (let turn = 1; turn <= 9 * PACE; turn++) {
    g.wait();
    assert.deepEqual([s.x, s.y, s.here], [1 + Math.floor(turn / PACE), 1, true], `turn ${turn}`);
    assert.equal(g.stats.snuffed, 0);
  }
  assert.equal(cheb(s.x, s.y, p.x, p.y), 1);
  assert.deepEqual([p.doused, p.oil, p.aim], [0, oil, true], 'you get the one turn it takes him to raise the pole');
  // You saw him coming, and heard him: each said once, in that order.
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[CHASE.seen, 'bad'], [CHASE.near, 'bad']]);
  assert.ok(g.describe(s.x, s.y).includes(CHASE.lookBehind));
  assert.equal(stalkerView(g).side, 'behind');

  g.interrupt = false;
  g.wait();
  assert.deepEqual([s.here, s.done], [false, true], 'and he is gone');
  assert.equal(p.doused, SNUFF_TURNS);
  assert.equal(p.oil, 0, 'he pours out what was in the lamp');
  assert.equal(p.belt.oil, 0, 'and takes the one can you had');
  assert.equal(heard(g, CHASE.tookCan), 1);
  assert.equal(p.aim, false, 'no dead shot in the dark');
  assert.equal(g.stats.snuffed, 1);
  assert.equal(g.summary().snuffed, 1);
  assert.equal(heard(g, CHASE.caught), 1);
  assert.equal(g.messages[g.messages.length - 1].cls, 'bad');
  assert.equal(g.interrupt, true);
  assert.ok(g.fx.some((f) => f.type === 'snuff'), 'the screen is told');
  assert.equal(p.hp, p.hpMax, 'it does not hurt');
  assert.equal(stalkerAt(g, 10, 1), false);
  assert.equal(stalkerLeftBehind(g), false);

  // He does it once a stretch, and with no can left the lamp stays dry.
  for (let i = 0; i < 30; i++) g.wait();
  assert.deepEqual([g.stats.snuffed, s.here, heard(g, CHASE.caught), heard(g, CHASE.tookCan)], [1, false, 1, 1]);
  assert.deepEqual([p.oil, p.belt.oil], [0, 0]);
  assert.equal(heard(g, 'You pour a can of oil into the dry lamp.'), 0);

  // Step away in time and he does not get you: you walk twice as fast as he does.
  const quick = arena(room);
  const q = putBehind(quick, { x: 1, y: 1 });
  for (let turn = 1; turn <= 9 * PACE; turn++) quick.wait();
  assert.equal(cheb(q.x, q.y, quick.player.x, quick.player.y), 1);
  for (let step = 1; step <= 8; step++) {
    assert.equal(quick.move(1, 0), true);
    assert.equal(q.here, true);
    assert.equal(cheb(q.x, q.y, quick.player.x, quick.player.y), 1 + Math.ceil(step / PACE), `after ${step} steps`);
  }
  assert.deepEqual([quick.stats.snuffed, quick.player.doused, quick.player.oil], [0, 0, oil]);
  assert.equal(heard(quick, CHASE.caught), 0);
  // Stop, and he catches up.
  for (let i = 0; i < 12 && q.here; i++) quick.wait();
  assert.equal(quick.stats.snuffed, 1);
});

test('the snuffed lamp stays out for a while; the oil that was in it is gone, and one can with it', () => {
  const room = ['#########', '#.S@....#', '#########'].map((row) => row.replace('S', '.'));
  const g = arena(room);
  const { player: p } = g;
  g.stretch = 9;
  g.computeFov();
  assert.equal(g.lampLit(), true);
  p.oil = 50;
  p.belt.oil = 0;
  putBehind(g, { x: 2, y: 1 });
  g.wait();
  assert.equal(g.stats.snuffed, 1);
  assert.equal(p.oil, 0);
  assert.deepEqual([p.belt.oil, heard(g, CHASE.tookCan)], [0, 0], 'with no can to take, he says nothing of cans');
  assert.equal(p.doused, SNUFF_TURNS);
  assert.equal(g.lampLit(), false);
  assert.equal(g.visionRadius(), BIOMES.trench.ambient);
  // With no can on the belt the lamp stays dry, however long you wait.
  for (let turn = 0; turn < SNUFF_TURNS + 5; turn++) g.wait();
  assert.deepEqual([p.doused, p.oil, g.lampLit()], [0, 0, false]);
  assert.equal(heard(g, 'The flame comes back to the wick.'), 0);
  // A can found later lights it again.
  p.belt.oil = 1;
  g.wait();
  assert.deepEqual([p.oil, p.belt.oil, g.lampLit()], [OIL_PER_CAN - 1, 0, true]);

  // He takes one can, never two. The other fills the lamp at once, and the flame comes back
  // by itself when the time is up.
  const lit = arena(room);
  lit.stretch = 9;
  lit.computeFov();
  lit.player.belt.oil = 2;
  putBehind(lit, { x: 2, y: 1 });
  lit.wait();
  assert.equal(lit.player.oil, 0, 'a full lamp is emptied too');
  assert.deepEqual([lit.player.belt.oil, heard(lit, CHASE.tookCan)], [1, 1]);
  assert.equal(lit.lampLit(), false);
  for (let turn = 1; turn < SNUFF_TURNS; turn++) {
    lit.wait();
    assert.equal(lit.lampLit(), false, `turn ${turn} in the dark`);
    assert.equal(lit.player.doused, SNUFF_TURNS - turn);
    assert.deepEqual([lit.player.oil, lit.player.belt.oil], [OIL_PER_CAN, 0], 'a lamp that is out burns nothing');
  }
  assert.equal(heard(lit, 'You pour a can of oil into the dry lamp.'), 1);
  lit.wait();
  assert.equal(lit.lampLit(), true);
  assert.equal(lit.player.oil, OIL_PER_CAN - 1);
  assert.equal(heard(lit, 'The flame comes back to the wick.'), 1);

  // A longer dark already on you is not cut short.
  const longer = arena(room);
  longer.player.doused = SNUFF_TURNS + 9;
  putBehind(longer, { x: 2, y: 1 });
  longer.wait();
  assert.equal(longer.player.doused, SNUFF_TURNS + 8);
  assert.equal(longer.stats.snuffed, 1);
});

test('the stubborn lighter: he closes the cone over your flame, and it comes back', () => {
  const g = arena(['#########', '#..@....#', '#########']);
  const { player: p } = g;
  const s = putBehind(g, { x: 2, y: 1 });
  p.relics.push('lighter');
  p.aim = true;
  const oil = p.oil;
  // You turn round, and there he is.
  g.computeFov();
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[CHASE.seen, 'bad']]);
  g.interrupt = false;
  g.wait();
  assert.deepEqual([s.here, s.done], [false, true], 'he leaves all the same');
  assert.deepEqual([p.doused, p.oil, p.belt.oil, p.aim, g.stats.snuffed], [0, oil, 1, true, 0], 'and he takes nothing');
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[CHASE.seen, 'bad'], [CHASE.lighter, 'lore']]);
  assert.equal(heard(g, CHASE.lighter), 1);
  assert.equal(heard(g, CHASE.caught), 0);
  assert.ok(!g.fx.some((f) => f.type === 'snuff'));
  assert.equal(g.interrupt, true);
  assert.equal(g.lampLit(), false, 'on the shore the lamp was not lit to begin with');
  assert.ok(p.relics.includes('lighter'), 'and it is not used up');

  // Down in the trench, where the lamp is all you see by, it never goes dark.
  const deep = arena(['#########', '#..@....#', '#########']);
  deep.stretch = 9;
  deep.player.relics.push('lighter');
  deep.computeFov();
  assert.equal(deep.lampLit(), true);
  const radius = deep.visionRadius();
  const d = putBehind(deep, { x: 2, y: 1 });
  deep.wait();
  assert.deepEqual([d.here, d.done], [false, true]);
  assert.deepEqual([deep.lampLit(), deep.visionRadius(), deep.player.doused, deep.stats.snuffed], [true, radius, 0, 0]);
  assert.equal(deep.player.oil, oil - 1, 'one turn of burning, and nothing taken');
  assert.equal(heard(deep, CHASE.lighter), 1);
});

test('he will not step onto salt: he waits at its edge, and comes on when it has blown away', () => {
  const g = arena([
    '###############',
    '#.............#',
    '#.............#',
    '#......@......#',
    '#.............#',
    '#.............#',
    '###############',
  ]);
  const { map, player: p } = g;
  const s = putBehind(g, { x: 1, y: 3 });
  p.salt = 30;
  const ringed = () => map.ward[3 * map.w + 6] > 0;

  assert.equal(g.saltCircle(), true);
  while (cheb(s.x, s.y, p.x, p.y) > 2) {
    assert.ok(g.turn < 20, 'he never gets to the salt');
    g.wait();
    assert.ok(ringed(), 'this test needs the salt to outlast his walk: pour it later');
  }
  assert.deepEqual([s.x, s.y], [5, 3], 'he walked straight up to the edge of the circle');
  assert.equal(heard(g, CHASE.ward), 0, 'he has not tried it yet');

  // A fresh circle, and he stands there for as long as it lasts.
  assert.equal(g.saltCircle(), true);
  let waited = 0;
  for (;;) {
    g.wait();
    if (!ringed()) break;
    waited++;
    assert.deepEqual([s.x, s.y, s.here], [5, 3, true], `turn ${g.turn}: he crossed the salt`);
    assert.equal(g.stats.snuffed, 0);
    // He tries the salt on every step he would take, and that is one turn in every PACE.
    if (waited >= PACE) assert.equal(s.waited, true, `turn ${g.turn}: he has not tried the salt`);
  }
  assert.ok(waited >= 8, `the salt only held him for ${waited} turns`);
  assert.equal(heard(g, CHASE.ward), 1, 'said once, however long he stands there');
  assert.equal(g.messages.find((m) => m.text === CHASE.ward).cls, 'good');

  // The salt is gone: he steps in, and the next turn the pole comes down.
  for (let i = 0; i < 2 * PACE + 1 && s.here; i++) g.wait();
  assert.deepEqual([s.here, g.stats.snuffed, p.doused], [false, 1, SNUFF_TURNS]);

  // Salt poured when he is already beside you is too late.
  const late = arena(['#######', '#.....#', '#..@..#', '#.....#', '#######']);
  const t = putBehind(late, { x: 2, y: 2 });
  assert.equal(late.saltCircle(), true);
  assert.deepEqual([t.here, late.stats.snuffed], [false, 1]);
});

test('he walks like anyone else: round the walls, through the doors, and not over what he cannot cross', () => {
  // A door in his way costs him a step to open.
  const g = arena(['############', '#...+...@..#', '############']);
  const s = putBehind(g, { x: 1, y: 1 });
  const seen = [];
  for (let turn = 1; turn <= 5 * PACE; turn++) {
    g.wait();
    if (turn % PACE === 0) seen.push([s.x, tileOf(g, 4, 1)]);
  }
  assert.deepEqual(seen, [[2, T.DOOR], [3, T.DOOR], [3, T.DOOR_OPEN], [4, T.DOOR_OPEN], [5, T.DOOR_OPEN]]);

  // Round a wall, never through it or between two corners.
  const bend = arena([
    '#######',
    '#.#...#',
    '#.#.#.#',
    '#...#@#',
    '#######',
  ]);
  const b = putBehind(bend, { x: 1, y: 1 });
  const path = [];
  for (let i = 0; i < 40 && b.here; i++) {
    bend.wait();
    if (b.here && (!path.length || path[path.length - 1] !== `${b.x},${b.y}`)) path.push(`${b.x},${b.y}`);
    if (b.here) assert.ok(TILES[tileOf(bend, b.x, b.y)].pass, `he is standing in the wall at (${b.x},${b.y})`);
  }
  assert.deepEqual(path, ['1,1', '1,2', '2,3', '3,2', '4,1', '5,2']);
  assert.equal(bend.stats.snuffed, 1);

  // Ringed by anemones you are out of his reach. He gives it a while, then lets you go.
  const ring = arena([
    '###########',
    '#....^^^..#',
    '#....^@^..#',
    '#....^^^..#',
    '###########',
  ]);
  const r = putBehind(ring, { x: 1, y: 2 });
  for (let turn = 1; turn <= 20 * PACE; turn++) {
    ring.wait();
    assert.deepEqual([r.here, r.x, r.y], [true, 1, 2], `turn ${turn}: there is no ground he will walk on`);
  }
  assert.equal(heard(ring, CHASE.escaped), 0);
  for (let turn = 1; turn <= PACE; turn++) ring.wait();
  assert.deepEqual([r.here, r.done, ring.stats.snuffed], [false, true, 0]);
  assert.deepEqual(ring.messages.filter((m) => m.text === CHASE.escaped).map((m) => m.cls), ['good']);
  assert.equal(stalkerLeftBehind(ring), false);

  // The creatures do not see him and he does not see them, but he will not walk through one.
  // (The rat sleeps round the corner from you, where it cannot see you: nothing will wake it.)
  const crowd = arena([
    '#########',
    '#..r....#',
    '#######.#',
    '#######@#',
    '#########',
  ], { r: ['rat', 'sleep'] });
  const c = putBehind(crowd, { x: 1, y: 1 });
  assert.equal(canSeePlayer(crowd, crowd.monsters[0]), false);
  for (let turn = 1; turn <= 6 * PACE; turn++) crowd.wait();
  assert.deepEqual([c.x, c.y, c.here], [2, 1, true], 'the sleeping rat is in his way');
  assert.deepEqual([crowd.monsters[0].state, crowd.monsters[0].x], ['sleep', 3], 'and it sleeps on');
  assert.ok(c.stuck > 0 && c.stuck <= 6);
  // Once the way is clear he comes on as if nothing had been there.
  crowd.monsters = [];
  crowd.wait();
  crowd.wait();
  assert.deepEqual([c.x, c.y, c.stuck], [3, 1, 0]);
  for (let turn = 1; turn <= 5 * PACE && c.here; turn++) crowd.wait();
  assert.deepEqual([c.here, crowd.stats.snuffed], [false, 1]);
});

test('he does not step aside: walking into him costs no turn, and the autopilot goes round him', () => {
  const g = arena([
    '#######',
    '#.....#',
    '#@....#',
    '#.....#',
    '#######',
  ]);
  const { player: p } = g;
  const s = putAhead(g, 2, 2, { wait: 99 });
  g.computeFov();
  g.messages.length = 0;
  assert.equal(g.move(1, 0), false);
  assert.deepEqual([p.x, p.y, g.turn], [1, 2, 0]);
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[CHASE.bump, 'info']]);
  assert.deepEqual([s.x, s.y, s.here], [2, 2, true]);
  // Rolling does not go through him either.
  assert.equal(g.roll(1, 0), false);
  assert.deepEqual([p.x, p.focus, g.turn], [1, 1, 0]);
  assert.equal(heard(g, 'There is no room to roll.'), 1);

  // The autopilot takes the diagonal past him, and gets where it was going.
  const step = travelStep(g, 4, 2);
  assert.ok(step && step[0] === 1 && step[1] !== 0, `the autopilot wants to go ${step}`);
  for (let i = 0; i < 6; i++) {
    const dir = travelStep(g, 4, 2);
    if (!dir) break;
    assert.notDeepEqual([p.x + dir[0], p.y + dir[1]], [s.x, s.y]);
    assert.equal(g.move(dir[0], dir[1]), true);
  }
  assert.deepEqual([p.x, p.y, g.turn], [4, 2, 3]);
  assert.deepEqual([s.x, s.y, s.here], [2, 2, true]);
  assert.equal(heard(g, CHASE.bump), 1);
  // A find on the far side of him is fetched the same way.
  g.items.push({ kind: 'salt', x: 1, y: 2, qty: 3 });
  for (let i = 0; i < 6; i++) {
    const next = exploreStep(g);
    if (next.done) break;
    assert.equal(g.move(next.dir[0], next.dir[1]), true);
  }
  assert.deepEqual([p.x, p.y], [1, 2]);
  assert.equal(g.items.filter((it) => !it.gift).length, 0);

  // Nothing shoves or drags you through him either.
  const shove = arena(['########', '#@.....#', '########']);
  const h = putAhead(shove, 2, 1, { wait: 99 });
  shove.pushPlayer(1, 0);
  assert.deepEqual([shove.player.x, shove.player.y], [1, 1], 'shoved against him, you stay put');
  shove.pullPlayer(6, 1, 3);
  assert.deepEqual([shove.player.x, shove.player.y], [1, 1], 'dragged against him, you stay put');
  h.here = false;
  shove.pullPlayer(6, 1, 3);
  assert.deepEqual([shove.player.x, shove.player.y], [4, 1], 'with him gone the same pull takes you three squares');
  shove.pushPlayer(-1, 0);
  assert.deepEqual([shove.player.x, shove.player.y], [3, 1]);

  // In a corridor there is no way round him, and the autopilot says so instead of pushing.
  const tight = arena(['#########', '#@.....>#', '#########']);
  putAhead(tight, 3, 1, { wait: 99 });
  tight.computeFov();
  assert.equal(tight.isVisible(3, 1), true);
  assert.equal(travelStep(tight, 6, 1), null);
  assert.deepEqual(travelStep(tight, 2, 1), [1, 0], 'up to him, there is a way');

  // It only goes round what it can see: in the dark it finds out when it gets there.
  const dark = arena(['#########', '#@......#', '#########']);
  dark.stretch = 9;
  dark.player.lamp = 'off';
  dark.map.explored.fill(1);
  dark.computeFov();
  const d = putAhead(dark, 5, 1, { wait: 99 });
  assert.equal(dark.isVisible(5, 1), false);
  assert.deepEqual(travelStep(dark, 7, 1), [1, 0]);
  dark.move(1, 0);
  assert.equal(d.seen, false);
  dark.move(1, 0);
  assert.deepEqual([dark.player.x, d.seen, dark.isVisible(5, 1)], [3, true, true]);
  assert.equal(travelStep(dark, 7, 1), null);
  dark.move(1, 0);
  const turn = dark.turn;
  assert.equal(dark.move(1, 0), false);
  assert.deepEqual([dark.player.x, dark.turn], [4, turn]);
  assert.equal(heard(dark, CHASE.bump), 1);
});

test('the autopilot explores a whole stretch with him on it, and no step of it is refused', () => {
  const runs = [['chase-0', 1], ['chase-1', 2], ['chase-0', 3], ['chase-1', 5], ['chase-2', 7], ['chase-0', 8]];
  let caught = 0;
  let behind = 0;
  for (const [seed, stretch] of runs) {
    const label = `${seed}, stretch ${stretch}`;
    const g = stretchOf(seed, stretch);
    const { map, player: p } = g;
    const s = g.stalker;
    if (s.mode === 'behind') behind++;
    const safe = (i) => TILES[map.tiles[i]].pass && !isHazard(map.tiles[i]);
    const reach = distanceField(map.w, map.h, [p.y * map.w + p.x], safe);
    let steps = 0;
    for (;;) {
      assert.ok(++steps < 8000, `${label}: the autopilot never finishes`);
      const step = exploreStep(g);
      if (step.done) {
        // With him standing in the only way through, there is nothing to do but wait for him to move.
        if (!g.stalker.here) break;
        g.wait();
        continue;
      }
      assert.equal(g.move(step.dir[0], step.dir[1]), true, `${label}: step refused at (${p.x},${p.y})`);
      assert.ok(!isHazard(g.tileAt(p.x, p.y)), `${label}: stepped on something that hurts`);
      assert.equal(g.stretch, stretch);
      settle(g);
      markSeenHere(g);
    }
    for (let i = 0; i < reach.length; i++) {
      if (reach[i] >= 0) assert.equal(map.explored[i], 1, `${label}: (${xy(map.w, i)}) was never seen`);
    }
    assert.equal(g.over, null);
    assert.equal(p.hp, p.hpMax, `${label}: he does no harm`);
    assert.equal(heard(g, CHASE.bump), 0, label);
    assert.deepEqual([s.here, s.done], [false, true], `${label}: by the end he has come and gone`);
    if (s.mode === 'ahead') {
      assert.ok(!g.items.some((it) => it.gift), `${label}: the autopilot left his can lying there`);
      assert.equal(g.stats.snuffed, 0);
    } else {
      caught += g.stats.snuffed;
      assert.ok(g.stats.snuffed <= 1, label);
    }
  }
  assert.equal(behind, 4, 'four of these stretches are ones he doubles back on');
  assert.ok(caught >= 1, 'an autopilot that never looks behind it gets caught');
});

// ---------------------------------------------------------------------------
// Leaving him behind

test('take the way on with him at your back and you have lost him; the next stretch starts afresh', () => {
  // chase-0 doubles back on stretches 3, 8 and 9.
  const g = stretchOf('chase-0', 3);
  assert.deepEqual(g.chase.stalked, [3, 8, 9]);
  const bring = (game) => {
    [game.player.x, game.player.y] = game.exit;
    game.computeFov();
    game.stalker.timer = 1;
    game.wait();
    assert.equal(game.stalker.here, true);
    assert.equal(stalkerLeftBehind(game), true);
  };
  bring(g);
  let old = g.stalker;
  let from = g.messages.length;
  assert.equal(g.pressOn(), true);
  let lines = g.messages.slice(from).map((m) => m.text);
  assert.equal(g.stretch, 4);
  assert.equal(lines[0], g.placeLine());
  assert.equal(lines.filter((line) => line === CHASE.escaped).length, 1);
  assert.equal(g.messages.find((m) => m.text === CHASE.escaped).cls, 'good');
  assert.notEqual(g.stalker, old);
  assert.deepEqual([g.stalker.mode, g.stalker.here, g.stalker.seen, g.stalker.done], ['ahead', true, false, false]);
  assert.ok(printCount(g) > 0);
  assert.ok(lines.includes(CHASE.tracksAgain));
  assert.deepEqual(g.entry, [g.player.x, g.player.y]);
  assert.equal(stalkerLeftBehind(g), false);

  // From one stretch he doubles back on straight into another: he has to come round again.
  g.enterLevel(8);
  g.monsters = [];
  bring(g);
  old = g.stalker;
  from = g.messages.length;
  assert.equal(g.pressOn(), true);
  lines = g.messages.slice(from).map((m) => m.text);
  assert.equal(g.stretch, 9);
  assert.ok(lines.indexOf(CHASE.escaped) > 0 && lines.indexOf(CHASE.noTracks) > lines.indexOf(CHASE.escaped));
  assert.notEqual(g.stalker, old);
  assert.deepEqual([g.stalker.mode, g.stalker.here, g.stalker.done, g.stalker.beat], ['behind', false, false, 0]);
  assert.ok(g.stalker.timer >= 40);
  assert.equal(printCount(g), 0);

  // And at the Low Light there is nobody behind you any more.
  g.monsters = [];
  bring(g);
  from = g.messages.length;
  assert.equal(g.pressOn(), true);
  assert.equal(g.stretch, LAST_STRETCH);
  assert.equal(heard(g, CHASE.escaped, from), 1);
  assert.equal(g.stalker, null);

  // Dropping through the salt crust loses him just the same.
  const crust = stretchOf('chase-0', 3);
  bring(crust);
  from = crust.messages.length;
  crust.fall();
  assert.equal(crust.stretch, 4);
  assert.equal(heard(crust, CHASE.escaped, from), 1);
  assert.equal(heard(crust, CHASE.tracksAgain, from), 0, 'you did not come in by the way in: his tracks are somewhere else');

  // Nothing to say when he was not at your back: not yet come in, already been and gone, or ahead of you.
  const early = stretchOf('chase-0', 3);
  [early.player.x, early.player.y] = early.exit;
  from = early.messages.length;
  assert.equal(early.pressOn(), true);
  assert.equal(heard(early, CHASE.escaped, from), 0);

  const done = stretchOf('chase-0', 3);
  bring(done);
  done.stalker.here = false;
  done.stalker.done = true;
  from = done.messages.length;
  assert.equal(done.pressOn(), true);
  assert.equal(heard(done, CHASE.escaped, from), 0);

  const ahead = stretchOf('chase-0', 1);
  [ahead.player.x, ahead.player.y] = ahead.exit;
  assert.equal(ahead.pressOn(), true);
  assert.equal(heard(ahead, CHASE.escaped), 0);
  assert.equal(ahead.stretch, 2);
});

// ---------------------------------------------------------------------------
// Saved games

test('a saved game keeps the chase: where he is, his prints, the way in, and how far you have come', () => {
  const roundTrip = (game, label) => {
    const saved = JSON.parse(JSON.stringify(game.serialize()));
    assert.equal(saved.v, SAVE_VERSION);
    const copy = Game.load(saved);
    assert.deepEqual(copy.chase, game.chase, `${label}: the draw`);
    assert.deepEqual(copy.stalker, game.stalker, `${label}: him`);
    assert.deepEqual(copy.map.tracks, game.map.tracks, `${label}: prints`);
    assert.deepEqual(copy.entry, game.entry, `${label}: the way in`);
    assert.equal(copy.progress, game.progress, `${label}: progress`);
    assert.equal(copy.span, game.span, `${label}: span`);
    assert.equal(copy.miles, game.miles, `${label}: miles`);
    assert.equal(copy.placeLine(), game.placeLine());
    assert.deepEqual(copy.summary(), game.summary());
    assert.deepEqual(copy.serialize(), saved, `${label}: there and back`);
    return copy;
  };
  const same = (a, b, label) => assert.deepEqual({ ...a.serialize(), log: null }, { ...b.serialize(), log: null }, label);

  // Ahead of you, not yet seen: you are part of the way along his prints.
  const g = stretchOf('chase-1', 1);
  const { trail } = generateLevel('chase-1', 1);
  walk(g, trail.slice(1, 13));
  assert.deepEqual([g.stalker.mode, g.stalker.here], ['ahead', true]);
  assert.ok(printCount(g) > 0 && g.progress > 0 && g.progress < 1 && g.span === trail.length - 1);
  assert.ok(g.miles < STRETCHES[1].miles);
  const copy = roundTrip(g, 'ahead');
  // Both go on the same: up the trail until he is in sight, and after him as he walks on.
  const stop = g.stalker.steps;
  assert.ok(stop > 13, 'he stands farther up the trail than you have come');
  for (const game of [g, copy]) {
    walk(game, trail.slice(13, stop));
    for (let i = 0; i < 12; i++) game.wait();
  }
  assert.equal(g.stalker.seen, true);
  assert.ok(g.stalker.steps > stop || g.stalker.done, 'and he has walked on');
  same(copy, g, 'ahead, further on');
  roundTrip(g, 'ahead, seen and walking');

  // Behind you, come in and on his way.
  const b = stretchOf('chase-0', 3);
  [b.player.x, b.player.y] = b.exit;
  b.computeFov();
  b.stalker.timer = 2;
  roundTrip(b, 'behind, not yet come in');
  for (let i = 0; i < 9; i++) b.wait();
  assert.deepEqual([b.stalker.mode, b.stalker.here, b.stalker.beat], ['behind', true, 1]);
  assert.notDeepEqual([b.stalker.x, b.stalker.y], b.entry, 'he has started walking');
  const copyB = roundTrip(b, 'behind');
  for (const game of [b, copyB]) for (let i = 0; i < 25; i++) game.wait();
  same(copyB, b, 'behind, further on');
  assert.notDeepEqual([b.stalker.x, b.stalker.y], [copyB.entry[0], copyB.entry[1]]);

  // After he has caught you.
  const c = arena(['#########', '#..@....#', '#########']);
  putBehind(c, { x: 2, y: 1 });
  c.wait();
  assert.equal(c.stats.snuffed, 1);
  const copyC = roundTrip(c, 'snuffed');
  assert.deepEqual([copyC.player.doused, copyC.stats.snuffed, copyC.stalker.done], [SNUFF_TURNS, 1, true]);

  // A save from before the chase was written down still loads, with nobody on the stretch.
  const bare = JSON.parse(JSON.stringify(g.serialize()));
  for (const key of ['chase', 'stalker', 'entry', 'progress', 'span']) delete bare[key];
  delete bare.map.tracks;
  const plain = Game.load(bare);
  assert.equal(plain.stalker, null);
  assert.deepEqual(plain.chase, { stalked: [], told: true });
  assert.equal(printCount(plain), 0);
  assert.deepEqual(plain.entry, [plain.player.x, plain.player.y]);
  assert.equal(plain.wait(), true);
});

test('a saved game from the first version is refused', () => {
  const good = JSON.parse(JSON.stringify(Game.create('old save').serialize()));
  assert.equal(good.v, 2);
  const refused = (err) => err instanceof Error && /Unknown saved game format/.test(err.message);
  assert.throws(() => Game.load({ ...good, v: 1 }), refused);
  // What a version 1 save looked like: a depth, fathoms on the log, bottles in the stats.
  const old = {
    v: 1,
    seed: 'mare-osso-417',
    rng: [1, 2, 3, 4],
    turn: 120,
    depth: 3,
    nextId: 40,
    map: { w: good.map.w, h: good.map.h, tiles: good.map.tiles, explored: good.map.explored, ward: [] },
    exit: good.exit,
    center: null,
    player: { ...good.player, foco: 1, focoMax: 3, chumbo: 18, sal: 10 },
    monsters: [],
    items: [],
    shop: null,
    flags: {},
    stats: { kills: 0, shots: 0, hits: 0, damageTaken: 0, bottles: [], maxDepth: 3 },
    pending: [],
    log: [],
    over: null,
  };
  assert.throws(() => Game.load(old), refused);
  assert.throws(() => Game.load({ ...good, v: undefined }), refused);
  assert.throws(() => Game.load({ ...good, v: '2' }), refused);
  assert.throws(() => Game.load({}), refused);
  assert.doesNotThrow(() => Game.load(good));
});

// ---------------------------------------------------------------------------
// Miles

test('the miles to the Low Light count down as you cover the stretch, and never back up', () => {
  const seed = 'chase-3';
  for (const stretch of range(1, LAST_STRETCH - 1)) {
    const label = `stretch ${stretch}`;
    const g = stretchOf(seed, stretch);
    g.stalker = null;
    // Whoever holds the way on is not what this test is about (the rules tests see to the Dry Captain).
    if (STRETCHES[stretch].boss) g.flags[`${STRETCHES[stretch].boss}Dead`] = true;
    const { trail } = generateLevel(seed, stretch);
    const here = STRETCHES[stretch].miles;
    const next = Math.max(1, STRETCHES[stretch + 1].miles);
    assert.equal(g.miles, here, `${label}: on arrival`);
    assert.deepEqual([g.progress, g.span], [0, trail.length - 1], label);
    assert.equal(g.placeLine(), `${BIOMES[STRETCHES[stretch].biome].name}: ${here} miles to the Low Light.`);
    assert.equal(g.messages.filter((m) => m.cls === 'place').pop().text, g.placeLine());
    assert.equal(g.summary().miles, here);
    assert.equal(g.summary().stretch, stretch);

    // Standing about covers no ground.
    for (let i = 0; i < 5; i++) g.wait();
    assert.equal(g.miles, here);

    let last = g.miles;
    const seen = new Set([last]);
    for (const cell of trail.slice(1)) {
      walk(g, [cell]);
      assert.ok(g.miles <= last, `${label}: from ${last} miles to ${g.miles}`);
      assert.ok(g.miles >= next);
      last = g.miles;
      seen.add(last);
    }
    assert.deepEqual([g.player.x, g.player.y], g.exit);
    assert.equal(g.progress, 1);
    assert.equal(g.miles, next, `${label}: at the way on`);
    assert.ok(seen.size >= 4, `${label}: the count went down in ${seen.size} steps`);
    assert.equal(g.placeLine(), `${g.biome.name}: ${milesText(next)}.`);

    // Walking back the way you came gives none of it back.
    walk(g, trail.slice(-12, -1).reverse());
    assert.equal(g.miles, next, `${label}: walking back`);
    assert.equal(g.progress, 1);

    // The next stretch starts from its own figure.
    walk(g, trail.slice(-11));
    assert.equal(g.pressOn(), true, `${label}: the way on is shut`);
    assert.equal(g.stretch, stretch + 1);
    assert.equal(g.miles, STRETCHES[stretch + 1].miles, `${label}: the stretch after`);
  }
  assert.equal(Game.create(seed).placeLine(), 'The Old Shore: 90 miles to the Low Light.');
  assert.equal(stretchOf(seed, 9).placeLine(), 'The Trench: 6 miles to the Low Light.');
});

test('walking away from the way on does not add miles; a fall counts from where you land', () => {
  const g = arena([
    '####################',
    '#.........@.......>#',
    '####################',
  ]);
  assert.deepEqual([g.span, g.progress, g.miles], [8, 0, 90]);
  walk(g, range(1, 9).reverse().map((x) => 1 * g.map.w + x));
  assert.deepEqual([g.span, g.progress, g.miles], [8, 0, 90], 'the wrong way');
  walk(g, range(2, 14).map((x) => 1 * g.map.w + x));
  assert.equal(g.progress, 0.5);
  assert.equal(g.miles, Math.round(90 - (90 - 81) * 0.5));
  walk(g, [1 * g.map.w + 13]);
  assert.equal(g.progress, 0.5);
  walk(g, range(14, 18).map((x) => 1 * g.map.w + x));
  assert.deepEqual([g.progress, g.miles], [1, 81]);

  for (const stretch of [2, 4, 7]) {
    const fallen = stretchOf('chase-3', stretch, { fall: true });
    const start = generateLevel('chase-3', stretch).start;
    assert.notDeepEqual([fallen.player.x, fallen.player.y], start, 'you come out somewhere else');
    assert.deepEqual(fallen.entry, [fallen.player.x, fallen.player.y]);
    assert.equal(fallen.miles, STRETCHES[stretch].miles);
    assert.equal(fallen.progress, 0);
    assert.equal(fallen.span, fallen.exitField()[fallen.player.y * fallen.map.w + fallen.player.x]);
  }
});

test('at the Low Light there are no miles left', () => {
  const g = stretchOf('chase-3', LAST_STRETCH);
  assert.equal(g.miles, 0);
  assert.equal(g.placeLine(), 'The Low Light.');
  assert.equal(g.messages.filter((m) => m.cls === 'place').pop().text, 'The Low Light.');
  assert.deepEqual([g.summary().miles, g.summary().stretch, g.summary().place], [0, LAST_STRETCH, 'The Low Light']);
  const { trail } = generateLevel('chase-3', LAST_STRETCH);
  walk(g, trail.slice(1, 8));
  assert.equal(g.miles, 0);
  assert.equal(milesText(g.miles), 'at the foot of the Low Light');
});

// ---------------------------------------------------------------------------
// Wreckage

test('wreckage lies on open ground, never two pieces together, and never in the way', () => {
  const total = {};
  for (let k = 0; k < 6; k++) {
    const seed = `junk-${k}`;
    for (const stretch of range(1, LAST_STRETCH)) {
      const label = `${seed}, stretch ${stretch}`;
      const level = generateLevel(seed, stretch);
      const { w, h, tiles, trail, biome } = level;
      const junk = [];
      for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.JUNK) junk.push(i);
      total[biome] = (total[biome] || 0) + junk.length;
      assert.ok(junk.length <= JUNK_COUNT[biome][1], `${label}: ${junk.length} pieces`);

      for (const i of junk) {
        const [x, y] = xy(w, i);
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (!dx && !dy) continue;
            const t = tiles[(y + dy) * w + x + dx];
            assert.notEqual(t, T.JUNK, `${label}: two pieces within two squares at (${x},${y})`);
            if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
              assert.ok(TILES[t].pass, `${label}: (${x},${y}) has ${TILES[t].name} beside it`);
              assert.equal(t, T.FLOOR, `${label}: (${x},${y}) is not on open ground`);
              assert.ok(level.reach[(y + dy) * w + x + dx] >= 0, `${label}: nobody can get to (${x},${y})`);
            }
          }
        }
        for (const end of [level.start, level.exit, level.bossAt]) {
          if (end) assert.ok(cheb(x, y, end[0], end[1]) > 2, `${label}: wreckage at (${x},${y}), on top of (${end})`);
        }
        const r = level.bossRoom;
        if (r) assert.ok(!(x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), `${label}: wreckage on the Captain's deck`);
      }

      // The trail: from the way in to the way on, a square at a time, over safe ground.
      const end = level.exit || level.bossAt;
      assert.ok(level.reach[end[1] * w + end[0]] >= 0, `${label}: the way on cannot be reached`);
      assert.deepEqual(xy(w, trail[0]), level.start, `${label}: the trail starts at the way in`);
      assert.deepEqual(xy(w, trail[trail.length - 1]), end, `${label}: the trail ends at the way on`);
      assert.equal(trail.length, level.reach[end[1] * w + end[0]] + 1, `${label}: the trail is the short way`);
      assert.equal(new Set(trail).size, trail.length);
      for (let n = 0; n < trail.length; n++) {
        const t = tiles[trail[n]];
        assert.ok(TILES[t].pass && !isHazard(t), `${label}: the trail crosses ${TILES[t].name}`);
        assert.equal(level.reach[trail[n]], n);
        if (n === 0) continue;
        const [x0, y0] = xy(w, trail[n - 1]);
        const [x1, y1] = xy(w, trail[n]);
        assert.equal(cheb(x0, y0, x1, y1), 1, `${label}: the trail jumps at square ${n}`);
        if (x0 !== x1 && y0 !== y1) {
          assert.ok(TILES[tiles[y0 * w + x1]].pass || TILES[tiles[y1 * w + x0]].pass, `${label}: the trail squeezes between two corners at square ${n}`);
        }
      }
      assert.equal(h * w, tiles.length);
    }
  }
  assert.equal(total.basin, 0, 'the ground around the Low Light is bare');
  for (const biome of ['shore', 'flats', 'wrecks', 'reef', 'trench']) {
    assert.ok(total[biome] >= 6, `only ${total[biome]} pieces of wreckage in all the stretches of the ${biome}`);
  }
});

test('you walk round wreckage, see over it, shoot over it, and can blow it up', () => {
  const g = arena([
    '#########',
    '#.......#',
    '#@.j..r.#',
    '#.......#',
    '#########',
  ], { r: ['rat', 'sleep'] });
  const { player: p } = g;
  // The rat is there to be shot at: knocked silly, so that it stays where it is whatever the dice say.
  g.monsters[0].stun = 99;
  const name = JUNK[junkAt('shore', 3, 2)];
  assert.ok(JUNK_BY_BIOME.shore.map((id) => JUNK[id]).includes(name));
  assert.equal(g.biomeId, 'shore');

  // Sight passes over it.
  for (const x of [3, 4, 5, 6, 7]) assert.equal(g.isVisible(x, 2), true, `(${x},2)`);
  assert.equal(g.describe(3, 2), `${cap(name)}.`);
  assert.match(g.describe(3, 2), /^A[n]? [a-z]/);

  // Your feet do not.
  walk(g, [2 * g.map.w + 2]);
  assert.equal(g.move(1, 0), false);
  assert.deepEqual([p.x, p.y, g.turn], [2, 2, 1]);
  assert.deepEqual(g.messages.map((m) => m.text), [`${cap(name)}. You will have to go around.`]);
  assert.equal(g.roll(1, 0), false, 'nor does a roll');
  assert.deepEqual([p.x, p.focus], [2, 1]);
  assert.equal(travelStep(g, 3, 2), null, 'and the autopilot knows it is no place to go');
  const round = travelStep(g, 4, 2);
  assert.ok(round && round[1] !== 0, `the autopilot goes ${round}`);

  // A bullet does.
  const shot = g.lineOfFire(6, 2, 8);
  assert.equal(shot.clear, true);
  assert.ok(shot.path.some(([x, y]) => x === 3 && y === 2), 'the line of fire crosses the wreckage');
  assert.equal(g.autoTarget(), g.monsters[0]);
  assert.equal(g.toggleAim(), true);
  assert.equal(g.fireAt(6, 2), true);
  assert.equal(g.monsters.length, 0, 'the rat behind it is dead');
  assert.equal(g.stats.kills, 1);
  assert.equal(tileOf(g, 3, 2), T.JUNK, 'and the wreckage is none the worse');

  // Dynamite sails over it too, and what it lands on is rubble afterwards.
  const b = arena([
    '###########',
    '#.........#',
    '#@.j...j..#',
    '#.........#',
    '###########',
  ]);
  b.map.tracks[2 * b.map.w + 6] = 1;
  b.map.tracks[1 * b.map.w + 1] = 2;
  assert.equal(b.useItem('dynamite', 7, 2), true);
  assert.equal(tileOf(b, 7, 2), T.RUBBLE);
  assert.equal(tileOf(b, 3, 2), T.JUNK, 'out of the blast, the other piece stands');
  assert.equal(b.describe(7, 2), 'Rubble.');
  assert.equal(print(b, 6, 2), 0, 'a blast leaves no prints standing');
  assert.equal(print(b, 1, 1), 2, 'but only where it reaches');
  assert.ok(b.describe(1, 1).includes(CHASE.lookTracks));
  walk(b, [1 * b.map.w + 2, 1 * b.map.w + 3, 1 * b.map.w + 4, 2 * b.map.w + 5, 2 * b.map.w + 6, 2 * b.map.w + 7]);
  assert.deepEqual([b.player.x, b.player.y], [7, 2], 'and now you can walk there');

  // Creatures go round it like you do.
  const c = arena([
    '#######',
    '#.....#',
    '#@.j.r#',
    '#.....#',
    '#######',
  ], { r: 'rat' });
  const rat = c.monsters[0];
  for (let i = 0; i < 4 && cheb(rat.x, rat.y, c.player.x, c.player.y) > 1; i++) {
    c.wait();
    assert.notDeepEqual([rat.x, rat.y], [3, 2], 'the rat is standing on the wreckage');
  }
  assert.equal(cheb(rat.x, rat.y, c.player.x, c.player.y), 1, 'it got round');
});

test('every piece of wreckage on a real stretch has a name, and is one of its region', () => {
  for (const [seed, stretch] of [['junk-0', 1], ['junk-1', 3], ['junk-2', 5], ['junk-3', 7], ['junk-4', 9]]) {
    const g = stretchOf(seed, stretch);
    g.map.explored.fill(1);
    const names = JUNK_BY_BIOME[g.biomeId].map((id) => `${cap(JUNK[id])}.`);
    let pieces = 0;
    for (let i = 0; i < g.map.tiles.length; i++) {
      if (g.map.tiles[i] !== T.JUNK) continue;
      pieces++;
      const [x, y] = xy(g.map.w, i);
      assert.ok(names.includes(g.describe(x, y)), `${seed}, stretch ${stretch}: "${g.describe(x, y)}" at (${x},${y})`);
      assert.equal(g.describe(x, y), `${cap(JUNK[junkAt(g.biomeId, x, y)])}.`);
    }
    assert.ok(pieces > 0, `${seed}, stretch ${stretch}: no wreckage to look at`);
  }
});

// ---------------------------------------------------------------------------
// Telephones

test('a ringing telephone: you pick up, the call is noted, and the game waits until you hang up', () => {
  const g = arena(['######', '#@...#', '######']);
  const { player: p } = g;
  g.items.push({ kind: 'phone', x: 2, y: 1, qty: 1, n: 3 });
  g.interrupt = false;
  assert.equal(g.move(1, 0), true);
  assert.deepEqual(g.stats.calls, [3]);
  assert.deepEqual(g.pending, [{ type: 'call', n: 3 }]);
  assert.equal(p.xp, 4 + g.stretch * 2, 'listening is worth something');
  assert.equal(g.items.length, 0);
  assert.equal(g.interrupt, true);
  assert.deepEqual(g.messages.map((m) => [m.text, m.cls]), [[`A telephone, ringing. You pick up: "${CALLS[3].title}".`, 'lore']]);
  assert.equal(g.summary().calls, 1);

  // Nothing else happens until you put the receiver down.
  const turn = g.turn;
  assert.equal(g.wait(), false);
  assert.equal(g.move(1, 0), false);
  assert.equal(g.pressOn(), false);
  assert.deepEqual([p.x, g.turn], [2, turn]);
  g.dismiss();
  assert.deepEqual(g.pending, []);
  assert.equal(g.wait(), true);

  // The same call twice is still one call; another one is another.
  g.items.push({ kind: 'phone', x: 3, y: 1, qty: 1, n: 3 }, { kind: 'phone', x: 4, y: 1, qty: 1, n: 0 });
  g.move(1, 0);
  assert.deepEqual(g.stats.calls, [3]);
  assert.deepEqual(g.pending, [{ type: 'call', n: 3 }]);
  g.dismiss();
  g.move(1, 0);
  assert.deepEqual(g.stats.calls, [3, 0]);
  g.dismiss();
  assert.equal(g.summary().calls, 2);
  assert.equal(p.xp, 3 * (4 + g.stretch * 2));

  // A call that brings a new level: first the call, then the choice of a skill.
  const keen = arena(['######', '#@...#', '######']);
  keen.player.xp = 29;
  keen.items.push({ kind: 'phone', x: 2, y: 1, qty: 1, n: 1 });
  keen.move(1, 0);
  assert.deepEqual(keen.pending.map((w) => w.type), ['call', 'levelup']);
  keen.dismiss();
  keen.dismiss();
  assert.deepEqual(keen.pending.map((w) => w.type), ['levelup'], 'hanging up does not choose a skill for you');
  keen.choosePerk(0);
  assert.equal(keen.wait(), true);
});

test('every stretch but the last has its telephone, and the log says it is ringing', () => {
  const g = Game.create('chase-4');
  for (const stretch of range(1, LAST_STRETCH)) {
    const from = g.messages.length > 150 ? (g.messages.length = 0) : g.messages.length;
    if (stretch > 1) g.enterLevel(stretch);
    const phones = g.items.filter((it) => it.kind === 'phone');
    if (stretch === LAST_STRETCH) {
      assert.equal(phones.length, 0);
      assert.equal(heard(g, CHASE.phone, from), 0);
      continue;
    }
    assert.deepEqual(phones.map((it) => it.n), [stretch - 1], `stretch ${stretch}`);
    assert.equal(heard(g, CHASE.phone, stretch === 1 ? 0 : from), 1, `stretch ${stretch}`);

    // Walk over and pick up.
    g.monsters = [];
    g.stalker = null;
    const [phone] = phones;
    const xp = g.player.xp;
    const level = g.player.level;
    for (let steps = 0; g.items.includes(phone); steps++) {
      assert.ok(steps < 400, `stretch ${stretch}: the telephone cannot be reached`);
      const dir = travelStep(g, phone.x, phone.y);
      if (dir) {
        g.move(dir[0], dir[1]);
      } else {
        // Not seen yet: look around first.
        const next = exploreStep(g);
        assert.ok(next.dir, `stretch ${stretch}: no way to the telephone`);
        g.move(next.dir[0], next.dir[1]);
        markSeenHere(g);
      }
      if (g.items.includes(phone)) settle(g);
    }
    assert.deepEqual(g.pending[0], { type: 'call', n: stretch - 1 });
    assert.ok(g.player.level > level || g.player.xp >= xp + 4 + stretch * 2, `stretch ${stretch}: experience`);
    settle(g);
  }
  assert.deepEqual(g.stats.calls, range(0, LAST_STRETCH - 2));
  assert.equal(g.summary().calls, CALLS.length, 'every call there is');
});

// ---------------------------------------------------------------------------
// What the horizon is told

test('the horizon knows where he is: ahead and how far, behind and how near, or nowhere at all', () => {
  const g = arena(['####################', '#@................>#', '####################']);
  assert.deepEqual(stalkerView(g), { side: 'ahead', gap: 1 }, 'on a stretch where he has gone ahead, he is far ahead');
  const s = putAhead(g, 4, 1);
  const near = stalkerView(g);
  s.x = 12;
  const far = stalkerView(g);
  assert.deepEqual([near.side, far.side], ['ahead', 'ahead']);
  assert.ok(near.gap > 0 && near.gap < far.gap && far.gap < 1, `gaps ${near.gap} and ${far.gap}`);
  s.here = false;
  s.done = true;
  assert.deepEqual(stalkerView(g), { side: 'ahead', gap: 1 });

  const b = arena(['####################', '#.................@#', '####################']);
  b.chase.stalked = [b.stretch];
  assert.equal(stalkerView(b), null, 'he has doubled back and is not in sight: nothing on the horizon');
  const t = putBehind(b, { timer: 9 });
  assert.equal(stalkerView(b), null);
  t.here = true;
  t.x = 1;
  t.y = 1;
  const off = stalkerView(b);
  t.x = 10;
  const close = stalkerView(b);
  t.x = 17;
  const upon = stalkerView(b);
  assert.deepEqual([off.side, close.side, upon.side], ['behind', 'behind', 'behind']);
  assert.ok(off.gap > close.gap && close.gap > upon.gap, `gaps ${off.gap}, ${close.gap}, ${upon.gap}`);
  assert.equal(upon.gap, 0, 'at your heels');
  assert.ok(off.gap <= 1);
  t.here = false;
  t.done = true;
  assert.equal(stalkerView(b), null);

  b.stretch = LAST_STRETCH;
  assert.equal(stalkerView(b), null, 'at the Low Light he is in front of you, in the flesh');
});
