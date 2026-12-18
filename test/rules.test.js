// The rules, one at a time, in rooms drawn by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game, SAVE_VERSION } from '../src/game/game.js';
import { hitChance, damagePlayer, throwLanding, DYNAMITE } from '../src/game/combat.js';
import { dangerCells } from '../src/game/ai.js';
import { exploreStep, travelStep, hazardInTheWay, markSeenHere } from '../src/game/auto.js';
import { distanceField } from '../src/core/path.js';
import { hasLos } from '../src/core/fov.js';
import { cheb } from '../src/core/grid.js';
import { RNG } from '../src/core/rng.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { ITEMS, PRICES, AMMO_LOT } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { PERKS, HP_PER_LEVEL, xpToNext } from '../src/data/perks.js';
import { LAMP_RADIUS, OIL_MAX, BIOMES, LOW_LIGHT_SQUARES } from '../src/data/biomes.js';

const LEGEND = {
  '#': T.WALL, '.': T.FLOOR, '+': T.DOOR, '>': T.STAIRS, '~': T.WATER, ':': T.CHASM,
  0: T.BARREL, '^': T.ANEMONE, '"': T.KELP, _: T.CRUST,
};

/**
 * A real crossing with its map swapped for a test room.
 * '@' is you; the letters in `who` become creatures, e.g. { r: 'rat', e: ['diver', 'sleep'] }.
 * The man in the black slicker is left out of it: the chase has tests of its own.
 */
function arena(rows, who = {}, seed = 'test room') {
  const game = Game.create(seed);
  const h = rows.length;
  const w = rows[0].length;
  const tiles = new Uint8Array(w * h);
  const spawns = [];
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
  game.exit = null;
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
  game.interrupt = false;
  return game;
}

const said = (game, pattern) => game.messages.some((m) => pattern.test(m.text));
const tile = (game, x, y) => game.map.tiles[y * game.map.w + x];
const first = (game, kind) => game.monsters.find((m) => m.kind === kind);
const stand = (game, x, y) => TILES[game.tileAt(x, y)].pass && !TILES[game.tileAt(x, y)].solid;

// ---------------------------------------------------------------------------
// Setting out, the end, and saved games

test('the same seed starts the same crossing', () => {
  const a = Game.create('tide-bone-417');
  const b = Game.create('tide-bone-417');
  const c = Game.create('tide-bone-418');
  assert.deepEqual(a.serialize(), b.serialize());
  assert.notDeepEqual(a.map.tiles, c.map.tiles);
});

test('you set out on the Old Shore with a full revolver, a knife and a lamp', () => {
  const g = Game.create('setting out');
  const p = g.player;
  assert.equal(g.stretch, 1);
  assert.equal(g.turn, 0);
  assert.equal(g.biome, BIOMES.shore);
  assert.deepEqual([p.hp, p.hpMax, p.level, p.xp], [30, 30, 1, 0]);
  assert.deepEqual(p.guns, [{ kind: 'revolver', loaded: ITEMS.revolver.cap }, null]);
  assert.equal(p.melee, 'knife');
  assert.ok(p.lead > 0 && p.salt > 0 && p.oil > 0 && p.focus >= 1);
  assert.ok(TILES[g.tileAt(p.x, p.y)].pass);
  assert.ok(g.isVisible(p.x, p.y));
  assert.ok(g.map.explored.reduce((n, v) => n + v, 0) > 20, 'there is something to see already');
  assert.ok(said(g, /^The Old Shore: 90 miles to the Low Light\.$/));
  assert.equal(g.over, null);
  assert.equal(g.summary().result, 'playing');
  assert.deepEqual(g.stats, { kills: 0, shots: 0, hits: 0, damageTaken: 0, calls: [], farthest: 1, snuffed: 0 });
});

test('saving and loading gives the same crossing back, and it goes on the same as the original', async () => {
  const { botTurn } = await import('../tools/botplayer.mjs');
  // Three moments of a crossing. When this was written the man in the black slicker had come and gone in the
  // first, was waiting up ahead in the second and was on the bot's heels in the third.
  let withHim = 0;
  for (const [seed, actions] of [['save-1', 300], ['save-2', 1500], ['save-1', 1100]]) {
    const game = Game.create(seed);
    const memo = {};
    for (let i = 0; i < actions; i++) botTurn(game, memo);
    assert.equal(game.over, null, `${seed}: the bot died before saving; change the seed of this test`);
    if (game.stalker && game.stalker.here) withHim++;

    const saved = JSON.parse(JSON.stringify(game.serialize()));
    const copy = Game.load(saved);
    assert.deepEqual(copy.serialize(), saved, `${seed}: there and back`);

    const memoCopy = structuredClone(memo);
    for (let i = 0; i < 400; i++) {
      botTurn(game, memo);
      botTurn(copy, memoCopy);
    }
    const state = (g) => ({ ...g.serialize(), log: null });
    assert.deepEqual(state(copy), state(game), `${seed}: 400 actions after loading`);
    assert.ok(game.turn > saved.turn, `${seed}: the game moved on`);
  }
  assert.ok(withHim >= 1, 'none of these games was saved with him on the stretch; change the seeds of this test');
});

test('a choice still to be made survives a saved game', () => {
  const g = Game.create('pending');
  g.gainXp(xpToNext(1));
  assert.equal(g.pending[0].type, 'levelup');
  const copy = Game.load(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(copy.pending, g.pending);
  assert.equal(copy.wait(), false, 'you cannot act before choosing');
  copy.choosePerk(1);
  assert.deepEqual(copy.player.perks, [g.pending[0].choices[1]]);
  assert.equal(copy.wait(), true);
});

test('a saved game in another format, or a damaged one, is refused', () => {
  const good = Game.create('format').serialize();
  assert.equal(good.v, SAVE_VERSION);
  assert.throws(() => Game.load(null), /Unknown saved game format/);
  assert.throws(() => Game.load({ ...good, v: SAVE_VERSION + 1 }), /Unknown saved game format/);
  assert.throws(() => Game.load({ ...good, v: SAVE_VERSION - 1 }), /Unknown saved game format/);
  assert.throws(() => Game.load({ ...good, map: { ...good.map, tiles: good.map.tiles.slice(0, 40) } }), /damaged/);
  assert.doesNotThrow(() => Game.load(good));
});

test("death is final; the ferryman's coin pays for one way back", () => {
  const g = arena(['#####', '#@..#', '#####']);
  damagePlayer(g, 5, { cause: 'a test', pierce: true });
  assert.equal(g.player.hp, 25);
  assert.equal(g.over, null);
  damagePlayer(g, 999, { cause: 'a test' });
  assert.deepEqual(g.over, { type: 'dead', cause: 'a test' });
  assert.equal(g.player.hp, 0);
  assert.equal(g.wait(), false);
  assert.equal(g.move(1, 0), false);
  assert.equal(g.summary().result, 'dead');
  assert.equal(g.summary().cause, 'a test');

  const lucky = arena(['#####', '#@..#', '#####']);
  lucky.player.relics.push('coin');
  damagePlayer(lucky, 999, { cause: 'a test' });
  assert.equal(lucky.over, null);
  assert.equal(lucky.player.hp, 15);
  assert.ok(!lucky.player.relics.includes('coin'));
  assert.ok(said(lucky, /ferryman's coin/));
  damagePlayer(lucky, 999, { cause: 'a test' });
  assert.equal(lucky.over.type, 'dead');
});

// ---------------------------------------------------------------------------
// Walking

test('walking spends a turn; a wall or a squeezed corner does not', () => {
  const g = arena([
    '######',
    '#@#..#',
    '##...#',
    '#....#',
    '######',
  ]);
  assert.equal(g.move(-1, 0), false, 'wall');
  assert.equal(g.move(1, 1), false, 'diagonal between two walls');
  assert.equal(g.turn, 0);

  const open = arena(['#####', '#@..#', '#...#', '#####']);
  assert.equal(open.move(1, 1), true);
  assert.deepEqual([open.player.x, open.player.y, open.turn], [2, 2, 1]);
  assert.equal(open.wait(), true);
  assert.equal(open.turn, 2);
});

test('a door opens on the first step and lets you through on the second', () => {
  const g = arena(['#####', '#@+.#', '#####']);
  assert.equal(g.isVisible(3, 1), false, 'a closed door blocks the view');
  assert.equal(g.move(1, 0), true);
  assert.equal(tile(g, 2, 1), T.DOOR_OPEN);
  assert.deepEqual([g.player.x, g.turn], [1, 1]);
  assert.equal(g.isVisible(3, 1), true);
  assert.equal(g.move(1, 0), true);
  assert.equal(g.player.x, 2);
});

test('a roll takes you two squares, costs focus and needs room', () => {
  const g = arena(['######', '#@...#', '######']);
  assert.equal(g.roll(1, 0), true);
  assert.deepEqual([g.player.x, g.player.focus, g.turn], [3, 0, 1]);
  assert.equal(g.roll(-1, 0), false, 'no focus');
  g.player.focus = 1;
  assert.equal(g.roll(0, 1), false, 'no room');
  assert.deepEqual([g.player.focus, g.turn], [1, 1]);
});

test('an anemone burns, and the salt crust drops you into the next stretch', () => {
  const g = arena(['#####', '#@^_#', '#####']);
  assert.equal(g.move(1, 0), true);
  assert.equal(g.player.hp, 28);
  assert.ok(said(g, /nettle anemones burn your legs \(2\)/));
  const before = g.player.hp;
  assert.equal(g.move(1, 0), true);
  assert.equal(g.stretch, 2, 'you fell');
  assert.ok(g.player.hp < before && g.player.hp >= before - 6 && g.player.hp >= 1);
  assert.ok(said(g, /salt crust gives way/));
  assert.ok(said(g, /drop into the hollow under the salt/));
});

// ---------------------------------------------------------------------------
// Shots and the blade

test('each shot spends a round and a turn; an empty cylinder only clicks', () => {
  const g = arena(['##########', '#@...e...#', '##########'], { e: ['diver', 'sleep'] });
  const gun = g.activeGun();
  assert.equal(g.fireAt(5, 1), true);
  assert.deepEqual([gun.loaded, g.stats.shots, g.turn], [ITEMS.revolver.cap - 1, 1, 1]);
  gun.loaded = 0;
  assert.equal(g.fireAt(5, 1), false);
  assert.ok(said(g, /^Click\./));
  assert.deepEqual([g.stats.shots, g.turn], [1, 1]);
  assert.equal(g.fireAt(1, 1), false, 'not at yourself');
});

test('a dead shot never misses, doubles the damage, ignores armour and spends focus', () => {
  for (const seed of ['dead-shot-1', 'dead-shot-2', 'dead-shot-3', 'dead-shot-4']) {
    const g = arena(['##########', '#@...e...#', '##########'], { e: ['diver', 'sleep'] }, seed);
    const target = first(g, 'diver');
    assert.equal(g.toggleAim(), true);
    assert.equal(g.player.aim, true);
    assert.equal(g.fireAt(target.x, target.y), true);
    const dealt = MONSTERS.diver.hp - target.hp;
    const [min, max] = ITEMS.revolver.dmg;
    assert.ok(MONSTERS.diver.armor > 0, 'the target has to be wearing something');
    assert.ok(dealt >= min * 2 && dealt <= max * 2, `${seed}: damage ${dealt}`);
    assert.deepEqual([g.player.focus, g.player.aim, g.stats.hits], [0, false, 1]);
    assert.equal(target.state, 'hunt', 'the shot wakes it');
    assert.ok(said(g, /^Dead shot: you hit the brass diver/));
    assert.equal(g.toggleAim(), false, 'with no focus you cannot line up another');
  }
});

test('aim gets worse with distance and better against a sleeper', () => {
  const g = arena(['###########', '#@........#', '###########']);
  const m = g.addMonster({ kind: 'wrecker', x: 3, y: 1, state: 'hunt' });
  const { acc, falloff } = ITEMS.revolver;
  const base = acc - MONSTERS.wrecker.def;
  assert.equal(hitChance(g, m, ITEMS.revolver), base);
  m.x = 7;
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff);
  m.state = 'sleep';
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20);
  g.player.drunk = 5;
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20 - 12);
  g.player.perks.push('steady_hand');
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20 - 12 + 10);
  // Never under 5% and never over 95%.
  const gull = g.addMonster({ kind: 'gull', x: 9, y: 1, state: 'hunt' });
  assert.equal(hitChance(g, gull, ITEMS.coachgun, 40), 5);
  m.x = 2;
  g.player.drunk = 0;
  assert.equal(hitChance(g, m, ITEMS.rifle, -50), 95);
});

test('a wall stops the shot; out of range, the gun does not even fire', () => {
  const g = arena([
    '#############',
    '#@..#.r.....#',
    '#...........#',
    '#############',
  ], { r: 'rat' });
  const rat = first(g, 'rat');
  assert.deepEqual(g.lineOfFire(rat.x, rat.y, 8).reason, 'wall');
  assert.equal(g.autoTarget(), null);
  rat.x = 3;
  rat.y = 2;
  assert.equal(g.lineOfFire(3, 2, 8).clear, true);
  assert.equal(g.autoTarget(), rat);
  assert.equal(g.lineOfFire(11, 2, 8).reason, 'range');
  assert.equal(g.fireAt(11, 2), false);
  assert.ok(said(g, /^Too far: the revolver reaches 8 squares\.$/));
  assert.equal(g.turn, 0);
});

test('if a creature can see you, your bullet can reach it', () => {
  let checked = 0;
  for (const seed of ['shot-1', 'shot-2', 'shot-3']) {
    for (const stretch of [1, 3, 5, 7, 9]) {
      const g = Game.create(seed);
      g.enterLevel(stretch);
      g.monsters = [];
      const { w, h } = g.map;
      const rng = new RNG(`${seed}|${stretch}`);
      const range = ITEMS.revolver.range;
      for (let k = 0; k < 600; k++) {
        const [x0, y0] = [rng.int(1, w - 2), rng.int(1, h - 2)];
        const [x1, y1] = [x0 + rng.int(-range, range), y0 + rng.int(-range, range)];
        if (x1 < 1 || y1 < 1 || x1 >= w - 1 || y1 >= h - 1 || (x0 === x1 && y0 === y1)) continue;
        // Squares somebody can be standing on (a closed door does not count: it is opened before it is entered).
        if (!stand(g, x0, y0) || !stand(g, x1, y1)) continue;
        if (!hasLos(x1, y1, x0, y0, g.opaque)) continue;
        g.player.x = x0;
        g.player.y = y0;
        const shot = g.lineOfFire(x1, y1, range);
        assert.ok(shot.clear || shot.reason === 'barrel', `${seed}, stretch ${stretch}: (${x0},${y0}) → (${x1},${y1}): ${shot.reason}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 1000, `too few pairs checked: ${checked}`);
});

test('a bullet in a fuel drum: a blast all round, and the drum turns to rubble', () => {
  const g = arena([
    '#########',
    '#.......#',
    '#@...0r.#',
    '#.......#',
    '#########',
  ], { r: 'rat' });
  assert.equal(g.lineOfFire(6, 2, 8).reason, 'barrel');
  assert.equal(g.fireAt(6, 2), true);
  assert.equal(tile(g, 5, 2), T.RUBBLE);
  assert.equal(g.monsters.length, 0);
  assert.equal(g.stats.kills, 1);
  assert.equal(g.player.hp, 30, 'from a distance, the blast does not reach you');
  assert.ok(said(g, /bullet punches through the drum/));

  // You do not walk into one, either.
  const near = arena(['#####', '#@0.#', '#####']);
  assert.equal(near.move(1, 0), false);
  assert.ok(said(near, /^A fuel drum\./));
  assert.deepEqual([near.player.x, near.turn], [1, 0]);
});

test('reloading puts two rounds a turn in the revolver, as long as there is lead', () => {
  const g = arena(['#####', '#@..#', '#####']);
  const gun = g.activeGun();
  const p = g.player;
  assert.equal(g.reload(), false, 'full cylinder');
  assert.equal(g.turn, 0);
  gun.loaded = 1;
  p.lead = 3;
  assert.equal(g.reload(), true);
  assert.deepEqual([gun.loaded, p.lead, g.turn], [3, 1, 1]);
  assert.equal(g.reload(), true);
  assert.deepEqual([gun.loaded, p.lead, g.turn], [4, 0, 2]);
  assert.equal(g.reload(), false);
  assert.ok(said(g, /^You are out of lead\.$/));
  assert.equal(g.turn, 2);
});

test('switching weapons costs no turn and goes round all of them, blade included', () => {
  const g = arena(['#####', '#@..#', '#####']);
  const p = g.player;
  assert.equal(g.swapWeapon(), true);
  assert.equal(p.hand, -1);
  assert.equal(g.swapWeapon(), true);
  assert.equal(p.hand, 0);
  g.items.push({ kind: 'coachgun', x: p.x, y: p.y, qty: 1, loaded: 2 });
  assert.equal(g.pickup(), true);
  assert.equal(p.guns[1].kind, 'coachgun');
  assert.equal(p.hand, 1, 'a new gun comes to hand');
  const turn = g.turn;
  const order = [];
  for (let i = 0; i < 3; i++) {
    g.swapWeapon();
    order.push(p.hand);
  }
  assert.deepEqual(order, [-1, 0, 1]);
  assert.equal(g.turn, turn);
});

test('the blade in a sleeper: triple damage, and it cannot miss', () => {
  for (const seed of ['quiet-1', 'quiet-2', 'quiet-3']) {
    const g = arena(['#####', '#@e.#', '#####'], { e: ['diver', 'sleep'] }, seed);
    const target = first(g, 'diver');
    assert.equal(g.move(1, 0), true);
    assert.equal(g.player.x, 1, 'attacking does not move you');
    const dealt = MONSTERS.diver.hp - target.hp;
    const [min, max] = ITEMS.knife.dmg;
    assert.ok(dealt >= min * 3 && dealt <= max * 3, `${seed}: damage ${dealt}`);
    assert.ok(said(g, /^A blow from the dark!/));
  }
});

test('dynamite: asks for a target, blasts an area and is not thrown at your own feet', () => {
  const g = arena([
    '###########',
    '#.........#',
    '#@....rr..#',
    '#.....rr..#',
    '#.........#',
    '###########',
  ], { r: 'rat' });
  assert.equal(g.useItem('dynamite'), 'target');
  assert.equal(g.turn, 0);
  assert.deepEqual(throwLanding(g, 7, 2), [6, 2], 'it stops at the first creature in its way');
  assert.equal(g.useItem('dynamite', 7, 2), true);
  assert.equal(g.monsters.length, 0);
  assert.equal(g.stats.kills, 4);
  assert.equal(g.player.belt.dynamite, 0);
  assert.equal(g.player.hp, 30);
  assert.equal(g.useItem('dynamite', 7, 2), false, 'none left');

  const cornered = arena(['###', '#@#', '###']);
  assert.deepEqual(throwLanding(cornered, 1, 0), [1, 1]);
  assert.equal(cornered.useItem('dynamite', 1, 0), false);
  assert.equal(cornered.player.belt.dynamite, 1);
  assert.ok(DYNAMITE.range >= 4 && DYNAMITE.radius >= 1);
});

test('blows announced in plain sight mark the squares they are going to hit', () => {
  const g = arena([
    '#######',
    '#.....#',
    '#@..b.#',
    '#.....#',
    '#######',
  ], { b: ['puffer', 'fuse'] });
  const cells = dangerCells(g).map(([x, y]) => `${x},${y}`).sort();
  const expected = [];
  for (let y = 1; y <= 3; y++) for (let x = 3; x <= 5; x++) expected.push(`${x},${y}`);
  assert.deepEqual(cells, expected.sort());
  first(g, 'puffer').state = 'hunt';
  assert.deepEqual(dangerCells(g), []);
});

// ---------------------------------------------------------------------------
// Salt

test('a salt circle costs salt, lasts a few turns, and the dead do not cross it', () => {
  const room = ['#########', '#.......#', '#.......#', '#...@.x.#', '#.......#', '#.......#', '#########'];
  const g = arena(room, { x: 'drowned' });
  const p = g.player;
  const cost = g.saltCost();
  assert.equal(g.saltCircle(), true);
  assert.equal(p.salt, 10 - cost);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) assert.ok(g.map.ward[(p.y + dy) * g.map.w + p.x + dx] > 0);
  }
  assert.equal(g.map.ward[1 * g.map.w + 1], 0);
  const ghost = first(g, 'drowned');
  for (let i = 0; i < 9; i++) {
    g.wait();
    assert.ok(cheb(ghost.x, ghost.y, p.x, p.y) >= 2, `turn ${g.turn}: the drowned one crossed the salt`);
  }
  assert.equal(p.hp, 30);
  for (let i = 0; i < 4; i++) g.wait();
  assert.equal(g.map.ward.reduce((n, v) => n + v, 0), 0, 'the salt blows away');

  // The living do not care about salt.
  const alive = arena(room, { x: 'wrecker' });
  alive.saltCircle();
  for (let i = 0; i < 4; i++) alive.wait();
  const thug = first(alive, 'wrecker');
  assert.equal(cheb(thug.x, thug.y, alive.player.x, alive.player.y), 1);

  const broke = arena(room.map((row) => row.replace('x', '.')));
  broke.player.salt = cost - 1;
  assert.equal(broke.saltCircle(), false);
  assert.equal(broke.turn, 0);
});

// ---------------------------------------------------------------------------
// The lamp

test('the lamp lights itself in the dark, and only then burns oil', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  const oil = p.oil;
  assert.equal(g.lampLit(), false, 'on the shore there is light to spare');
  g.wait();
  assert.equal(p.oil, oil);

  g.stretch = 9;
  assert.equal(g.lampLit(), true);
  assert.equal(g.visionRadius(), LAMP_RADIUS);
  g.wait();
  assert.equal(p.oil, oil - 1);

  assert.equal(g.toggleLamp(), true);
  assert.equal(p.lamp, 'off');
  assert.equal(g.visionRadius(), BIOMES.trench.ambient);
  const turn = g.turn;
  g.wait();
  assert.equal(p.oil, oil - 1, 'hooded, it burns nothing');
  g.toggleLamp();
  assert.equal(g.turn, turn + 1, 'working the lamp does not spend a turn');
  assert.equal(g.lampLit(), true);
});

test('a can of oil on the belt refills the lamp when it runs dry', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  g.stretch = 9;
  p.oil = 1;
  p.belt.oil = 1;
  g.wait();
  assert.deepEqual([p.oil, p.belt.oil], [200, 0]);
  assert.equal(g.lampLit(), true);
  assert.ok(said(g, /^The lamp gutters\./));
});

test('a dry lamp lights again as soon as a can turns up', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  g.stretch = 9;
  p.oil = 1;
  p.belt.oil = 0;
  g.wait();
  assert.equal(p.oil, 0);
  assert.equal(g.lampLit(), false);
  assert.equal(g.visionRadius(), BIOMES.trench.ambient);
  assert.ok(said(g, /^The lamp goes out\./));

  // Finding a can is enough: you do not have to remember to use it.
  g.items.push({ kind: 'oil', x: 2, y: 1, qty: 1 });
  g.move(1, 0);
  assert.equal(p.belt.oil, 0);
  assert.equal(p.oil, 199);
  assert.equal(g.lampLit(), true);
  assert.equal(g.visionRadius(), LAMP_RADIUS);

  // Hooded on purpose, the lamp stays as it is; turned up again, it takes the can.
  p.oil = 0;
  p.belt.oil = 1;
  p.lamp = 'off';
  g.wait();
  assert.deepEqual([p.oil, p.belt.oil], [0, 1]);
  g.toggleLamp();
  assert.deepEqual([p.oil, p.belt.oil], [200, 0]);
  assert.equal(g.lampLit(), true);
});

// ---------------------------------------------------------------------------
// The belt

test('poultice, rum, oil and flare do what they promise', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;

  assert.equal(g.useItem('poultice'), false, 'with no wound, none is spent');
  assert.deepEqual([p.belt.poultice, g.turn], [2, 0]);
  p.hp = 10;
  assert.equal(g.useItem('poultice'), true);
  assert.deepEqual([p.hp, p.belt.poultice, g.turn], [22, 1, 1]);
  p.hp = 25;
  g.useItem('poultice');
  assert.equal(p.hp, 30, 'never over the maximum');

  assert.equal(g.useItem('rum'), false, 'there is no rum');
  assert.ok(said(g, /^You have no bilge rum\.$/));
  p.belt.rum = 1;
  p.hp = 20;
  p.focus = 1;
  assert.equal(g.useItem('rum'), true);
  assert.deepEqual([p.hp, p.focus, p.belt.rum], [26, 2, 0]);
  assert.ok(p.drunk > 20);

  p.oil = OIL_MAX - 10;
  assert.equal(g.useItem('oil'), false, 'the lamp is full');
  assert.equal(p.belt.oil, 1);
  p.oil = 100;
  assert.equal(g.useItem('oil'), true);
  assert.deepEqual([p.oil, p.belt.oil], [300, 0]);

  // A closed room next door: only the flare shows what is in it.
  const dark = arena(['#########', '#@..#...#', '#########']);
  dark.player.belt.flare = 1;
  assert.equal(dark.map.explored[1 * dark.map.w + 6], 0);
  assert.equal(dark.useItem('flare'), true);
  assert.ok(!dark.map.explored.includes(0), 'the whole stretch shows');
  assert.ok(dark.player.flare > 0);
  assert.equal(dark.player.belt.flare, 0);
});

test('what you step on goes in your pocket; gear waits for you to decide', () => {
  const g = arena(['######', '#@...#', '######']);
  const p = g.player;
  g.items.push({ kind: 'lead', x: 2, y: 1, qty: 5 }, { kind: 'salt', x: 2, y: 1, qty: 7 }, { kind: 'pearl', x: 2, y: 1, qty: 1 });
  g.items.push({ kind: 'machete', x: 3, y: 1, qty: 1 });
  g.move(1, 0);
  assert.deepEqual([p.lead, p.salt, p.hpMax, p.hp], [23, 17, 34, 34]);
  assert.equal(g.items.length, 1);
  g.move(1, 0);
  assert.equal(p.melee, 'knife', 'not picked up yet');
  assert.ok(said(g, /^On the ground: deck machete/));
  assert.equal(g.pickup(), true);
  assert.equal(p.melee, 'machete');
  assert.deepEqual(g.itemsAt(3, 1).map((it) => it.kind), ['knife'], 'the old blade stays on the ground');
  g.move(-1, 0);
  assert.equal(g.pickup(), false, 'nothing here');
});

// ---------------------------------------------------------------------------
// Experience

test('a new level gives health and a skill of your choice, and the game waits for the choice', () => {
  const g = arena(['#####', '#@..#', '#####']);
  const p = g.player;
  g.gainXp(xpToNext(1) - 1);
  assert.equal(p.level, 1);
  g.gainXp(1);
  assert.deepEqual([p.level, p.xp, p.hpMax], [2, 0, 30 + HP_PER_LEVEL]);
  const { choices } = g.pending[0];
  assert.equal(new Set(choices).size, 3);
  for (const id of choices) assert.ok(PERKS[id], id);
  assert.equal(g.wait(), false);
  assert.equal(g.swapWeapon(), false);
  g.choosePerk(7);
  assert.equal(g.pending.length, 1, 'a choice that is not on offer does not close the window');
  g.choosePerk(2);
  assert.deepEqual(p.perks, [choices[2]]);
  assert.equal(g.pending.length, 0);
  assert.equal(g.wait(), true);
});

test('skills that act at once do so on the spot, and none comes up twice', () => {
  const pick = (id) => {
    const g = arena(['#####', '#@..#', '#####']);
    g.pending.push({ type: 'levelup', choices: [id] });
    g.choosePerk(0);
    return g;
  };
  assert.equal(pick('tanned_hide').player.hpMax, 36);
  const cold = pick('cold_blood').player;
  assert.deepEqual([cold.focusMax, cold.focus], [4, 4]);
  assert.equal(pick('dynamiter').player.belt.dynamite, 2);
  assert.equal(pick('keeper_eye').lampRadius(), LAMP_RADIUS + 2);
  assert.equal(pick('salter').saltCost(), 3);

  const g = arena(['#####', '#@..#', '#####']);
  const all = Object.keys(PERKS);
  for (let level = 1; level <= all.length; level++) {
    g.gainXp(xpToNext(g.player.level));
    g.choosePerk(0);
  }
  assert.equal(new Set(g.player.perks).size, all.length);
  g.gainXp(xpToNext(g.player.level));
  assert.equal(g.pending.length, 0, 'with no skill left, the level comes without a question');
});

// ---------------------------------------------------------------------------
// The Peddler

test('the Peddler sells for salt, gives no credit and keeps count of his stock', () => {
  const g = arena(['#####', '#@M.#', '#####'], { M: ['peddler', 'idle'] });
  const p = g.player;
  assert.equal(g.move(1, 0), false, 'talking does not spend a turn');
  assert.equal(g.pending[0].type, 'shop');
  const { stock } = g.shop;
  assert.deepEqual(stock.slice(0, 4).map((o) => o.kind), ['lead', 'lead', 'poultice', 'oil']);
  assert.ok(stock.some((o) => o.kind === 'mend') && stock.some((o) => o.kind === 'relic'));
  for (const offer of stock) assert.ok(offer.price > 0 && g.offerLabel(offer) && g.offerDesc(offer));

  const size = stock.length;
  p.salt = PRICES.lead;
  assert.equal(g.buy(0), true);
  assert.deepEqual([p.salt, p.lead, stock.length], [0, 18 + AMMO_LOT, size - 1]);
  assert.equal(g.buy(0), false);
  assert.ok(said(g, /^Not enough salt: it costs \d+ and you have 0\.$/));

  p.salt = 999;
  const mend = () => stock.findIndex((o) => o.kind === 'mend');
  assert.equal(g.buy(mend()), false, 'in one piece, you need no mending');
  p.hp = 3;
  assert.equal(g.buy(mend()), true);
  assert.equal(p.hp, p.hpMax);
  const relic = stock.find((o) => o.kind === 'relic');
  assert.equal(g.buy(stock.indexOf(relic)), true);
  assert.deepEqual(p.relics, [relic.relic]);
  assert.equal(g.buy(99), false);

  g.dismiss();
  assert.equal(g.pending.length, 0);
  const left = stock.length;
  g.move(1, 0);
  assert.equal(g.shop.stock.length, left, 'what was sold does not come back');
  assert.equal(first(g, 'peddler').hp, MONSTERS.peddler.hp);
});

// ---------------------------------------------------------------------------
// Pressing on, and the end

test('you only press on from the way on, and the Captain lets nobody go ashore', () => {
  const g = Game.create('press on');
  assert.equal(g.pressOn(), false);
  assert.ok(said(g, /^There is no way on here\.$/));
  [g.player.x, g.player.y] = g.exit;
  const turn = g.turn;
  assert.equal(g.pressOn(), true);
  assert.deepEqual([g.stretch, g.turn, g.stats.farthest], [2, turn, 2]);
  assert.ok(said(g, /^The Old Shore: 81 miles to the Low Light\.$/));
  assert.equal(g.monsters.filter((m) => m.kind === 'peddler').length, 1);
  assert.ok(said(g, /the Peddler is near/));

  g.enterLevel(6);
  [g.player.x, g.player.y] = g.exit;
  assert.equal(g.pressOn(), false);
  assert.ok(said(g, /^The Dry Captain lets nobody go ashore\.$/));
  g.flags.captainDead = true;
  assert.equal(g.pressOn(), true);
  assert.equal(g.stretch, 7);
  assert.equal(g.biome, BIOMES.reef);
});

test('at the Low Light the door only answers once the Snuffer is down, and the choice ends the crossing', () => {
  for (const ending of ['light', 'dark']) {
    const g = Game.create(`ending-${ending}`);
    g.enterLevel(10);
    assert.equal(g.exit, null);
    const [cx, cy] = g.center;
    assert.equal(g.tileAt(cx, cy), T.BEACON);
    assert.ok(g.monsters.some((m) => m.kind === 'snuffer'));
    g.monsters = [];
    g.player.x = cx;
    g.player.y = cy + 1;
    assert.equal(g.move(0, -1), false);
    assert.ok(said(g, /^The Snuffer stands between you and the door\.$/));
    assert.equal(g.pending.length, 0);

    g.flags.snufferDead = true;
    assert.equal(g.move(0, -1), false);
    assert.deepEqual(g.pending, [{ type: 'ending' }]);
    g.chooseEnding(ending);
    assert.deepEqual(g.over, { type: 'won', ending });
    const summary = g.summary();
    assert.equal(summary.result, 'won');
    assert.equal(summary.ending, ending);
    assert.ok(summary.score >= 2500);
    assert.equal(g.wait(), false);
  }
});

test('the Low Light is five squares of the map: you know where it stands, and its door opens only from the front', () => {
  const g = Game.create('the tower');
  g.enterLevel(10);
  const { map, player: p } = g;
  const [cx, cy] = g.center;
  const masonry = LOW_LIGHT_SQUARES.map(([dx, dy]) => [cx + dx, cy + dy]);
  assert.deepEqual(masonry, [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy - 2]]);

  // It is known from the moment you arrive, long before the lamp reaches it.
  assert.ok(cheb(p.x, p.y, cx, cy) > g.visionRadius());
  assert.equal(map.visible[cy * map.w + cx], 0);
  assert.equal(map.explored[cy * map.w + cx], 1);
  for (const [x, y] of masonry) {
    assert.equal(g.tileAt(x, y), T.BEDROCK);
    assert.equal(map.explored[y * map.w + x], 1);
    assert.equal(g.lowLightAt(x, y), true);
    assert.equal(g.describe(x, y), 'The Low Light. Nobody has ever seen it lit.');
  }
  assert.equal(g.lowLightAt(cx, cy), false, 'the door is the door');
  assert.equal(g.lowLightAt(cx, cy + 1), false);
  assert.equal(g.lowLightAt(0, 0), false, 'the rim of the basin is only rock');
  assert.equal(g.describe(0, 0), 'You have not seen this place yet.');
  // Nothing else of the basin is given away.
  let known = 0;
  for (let i = 0; i < map.explored.length; i++) if (map.explored[i] && !map.visible[i]) known++;
  assert.equal(known, 5);

  // Nobody walks through it, and the squares round the front of the door are open ground.
  for (const [x, y] of [[cx, cy + 1], [cx - 1, cy + 1], [cx + 1, cy + 1], [cx - 1, cy - 1], [cx + 1, cy - 1]]) {
    assert.equal(g.tileAt(x, y), T.FLOOR);
  }
  g.monsters = [];
  g.stalker = null;
  g.flags.snufferDead = true;
  p.x = cx - 2;
  p.y = cy;
  assert.equal(g.move(1, 0), false, 'masonry');
  assert.deepEqual([p.x, p.y], [cx - 2, cy]);

  // From behind, round the corner of the masonry, the door does not answer.
  for (const [x, y, dx, dy] of [[cx + 1, cy - 1, -1, 1], [cx - 1, cy - 1, 1, 1]]) {
    p.x = x;
    p.y = y;
    const turn = g.turn;
    assert.equal(g.move(dx, dy), false);
    assert.deepEqual([p.x, p.y, g.turn, g.pending.length], [x, y, turn, 0]);
    assert.ok(said(g, /^Bare masonry on this side\./));
  }
  // From the front, straight or slantwise, it does.
  for (const [x, dx] of [[cx, 0], [cx - 1, 1], [cx + 1, -1]]) {
    p.x = x;
    p.y = cy + 1;
    g.pending.length = 0;
    assert.equal(g.move(dx, -1), false);
    assert.deepEqual(g.pending, [{ type: 'ending' }], `from ${dx} to the side`);
  }

  // On the other stretches there is no tower to know about.
  const early = Game.create('the tower');
  assert.equal(early.center, null);
  assert.equal(early.lowLightAt(0, 0), false);
});

// ---------------------------------------------------------------------------
// The autopilot

test('exploring on autopilot sees the whole stretch without stepping on anything that hurts', () => {
  for (const [seed, stretch] of [['explore-1', 1], ['explore-2', 3], ['explore-3', 5], ['explore-4', 7]]) {
    const g = Game.create(seed);
    g.enterLevel(stretch);
    g.monsters = [];
    g.stalker = null;
    const { map, player: p } = g;
    const safe = (i) => TILES[map.tiles[i]].pass && !isHazard(map.tiles[i]);
    const reach = distanceField(map.w, map.h, [p.y * map.w + p.x], safe);
    let steps = 0;
    for (;;) {
      const step = exploreStep(g);
      if (step.done) break;
      assert.equal(g.move(step.dir[0], step.dir[1]), true, `${seed}: step refused`);
      assert.ok(!isHazard(g.tileAt(p.x, p.y)), `${seed}: stepped on something that hurts`);
      assert.equal(g.stretch, stretch);
      while (g.pending.length) {
        if (g.pending[0].type === 'levelup') g.choosePerk(0);
        else g.dismiss();
      }
      markSeenHere(g);
      assert.ok(++steps < 6000, `${seed}: the autopilot never finishes`);
    }
    for (let i = 0; i < reach.length; i++) {
      if (reach[i] >= 0) assert.equal(map.explored[i], 1, `${seed}: (${i % map.w},${(i / map.w) | 0}) was never seen`);
    }
    assert.ok(travelStep(g, g.exit[0], g.exit[1]) || (p.x === g.exit[0] && p.y === g.exit[1]), `${seed}: no way to the way on`);
    assert.equal(g.over, null);
  }
});

test('the autopilot remembers where the Peddler is, even out of sight', () => {
  const g = arena(['##############################', '#@...........M...............#', '##############################'], { M: ['peddler', 'idle'] });
  const p = g.player;
  assert.equal(g.isVisible(13, 1), false, 'too far to see');
  assert.ok(exploreStep(g).dir, 'before it knows about the Peddler, the corridor looks free');
  // Close enough to see him, and back again.
  p.x = 8;
  g.computeFov();
  assert.equal(first(g, 'peddler').seen, true);
  p.x = 1;
  g.computeFov();
  assert.equal(g.isVisible(13, 1), false);
  assert.equal(g.map.explored[1 * g.map.w + 16], 1);
  // The rest of the corridor is behind him: there is no way, and the autopilot does not pace up and down.
  assert.deepEqual(exploreStep(g), { done: true });
  assert.equal(travelStep(g, 16, 1), null);
  assert.deepEqual(travelStep(g, 13, 1), [1, 0], 'as far as him, there is a way');
});

test('hemmed in by anemones, the autopilot leaves by the free diagonal without stepping on one', () => {
  // A siren can drag you into a corner like this: only the lower diagonal is free.
  const g = arena([
    '##########',
    '#...^^^..#',
    '#...^@#..#',
    '#....^#..#',
    '#........#',
    '##########',
  ]);
  const p = g.player;
  assert.equal(g.walkable(4, 3, -1, 1), true, 'the game lets you pass between two anemones');
  assert.deepEqual(travelStep(g, 1, 4), [-1, 1]);
  assert.equal(hazardInTheWay(g, 1, 4), false);
  // The whole room is already in view; the find on the far side gives the autopilot a reason to leave.
  g.items.push({ kind: 'salt', x: 1, y: 1, qty: 3 });
  assert.deepEqual(exploreStep(g), { dir: [-1, 1] });
  const hp = p.hp;
  for (let steps = 0; steps < 20; steps++) {
    const step = exploreStep(g);
    if (step.done) break;
    assert.equal(g.move(step.dir[0], step.dir[1]), true);
    assert.ok(!isHazard(g.tileAt(p.x, p.y)), `stepped on (${p.x},${p.y})`);
  }
  assert.equal(p.hp, hp);
  assert.equal(g.items.length, 0, 'it got to the find');
});

test('with no dry way out the autopilot does not wade through what hurts: it says so, and the decision is yours', () => {
  const rows = [
    '############',
    '#...^^^....#',
    '#...^@^....#',
    '#...^^^....#',
    '#..........#',
    '############',
  ];
  const g = arena(rows);
  const p = g.player;
  g.items.push({ kind: 'salt', x: 9, y: 4, qty: 3 });
  assert.deepEqual(exploreStep(g), { done: true });
  assert.equal(travelStep(g, 9, 4), null);
  assert.equal(hazardInTheWay(g), true, 'the find is on the far side of the anemones');
  assert.equal(hazardInTheWay(g, 9, 4), true);
  assert.equal(hazardInTheWay(g, 0, 0), false, 'a wall is nowhere to go');
  // Asking to go to the anemone next to you is your decision, and the autopilot obeys.
  assert.deepEqual(travelStep(g, 6, 2), [1, 0]);
  assert.equal(hazardInTheWay(g, 6, 2), false);
  const hp = p.hp;
  assert.equal(g.move(1, 0), true);
  assert.equal(p.hp, hp - 2);
  // With one foot out of the ring, the autopilot walks by itself again, and on dry ground.
  const step = exploreStep(g);
  assert.ok(step.dir);
  assert.equal(g.move(step.dir[0], step.dir[1]), true);
  assert.ok(!isHazard(g.tileAt(p.x, p.y)));
  assert.equal(hazardInTheWay(g), false);

  // The whole room seen, nothing to fetch: there is no warning to give, anemones or not.
  const quiet = arena(rows);
  assert.deepEqual(exploreStep(quiet), { done: true });
  assert.equal(hazardInTheWay(quiet), false);
  // A creature standing in the corridor is not "something that hurts": that is a different warning.
  const blocked = arena(['##########', '#@..e....#', '##########'], { e: ['diver', 'sleep'] });
  blocked.items.push({ kind: 'salt', x: 8, y: 1, qty: 3 });
  assert.equal(travelStep(blocked, 8, 1), null);
  assert.equal(hazardInTheWay(blocked, 8, 1), false);
  assert.equal(hazardInTheWay(blocked), false);
});

test('hemmed in by what hurts, the bot wades through the shortest stretch of it instead of standing still', async () => {
  const { botTurn } = await import('../tools/botplayer.mjs');
  const g = arena([
    '############',
    '#...^^^....#',
    '#...^@^^^..#',
    '#...^^^....#',
    '#..........#',
    '############',
  ]);
  g.items.push({ kind: 'salt', x: 9, y: 4, qty: 3 });
  const memo = {};
  for (let i = 0; i < 30 && g.items.length; i++) assert.equal(botTurn(g, memo), true, `it stopped at action ${i}`);
  assert.equal(g.items.length, 0, 'the bot went and fetched the find');
  const burns = g.messages.filter((m) => /nettle anemones burn/.test(m.text)).length;
  assert.equal(burns, 1, 'going down you step on one anemone only; going right it would be three');
  assert.equal(g.over, null);
});
