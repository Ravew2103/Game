// Whole crossings played by the bot: the game has to have a beginning, a middle and an end, and never hang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/game.js';
import { botTurn, playRun } from '../tools/botplayer.mjs';
import { T, TILES } from '../src/data/tiles.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { LAST_STRETCH, OIL_MAX, STALKED_COUNT, STALKED_STRETCHES } from '../src/data/biomes.js';
import { CHASE } from '../src/data/lore.js';

/** What has to hold at any moment of any crossing. */
function checkState(game, label) {
  const { map, player: p } = game;
  const here = map.tiles[p.y * map.w + p.x];
  assert.ok(TILES[here].pass, `${label}: you are standing in ${TILES[here].name}`);
  assert.ok(p.hp <= p.hpMax && (p.hp > 0 || game.over), `${label}: health ${p.hp}/${p.hpMax}`);
  assert.ok(p.focus >= 0 && p.focus <= p.focusMax, `${label}: focus ${p.focus}`);
  assert.ok(p.oil >= 0 && p.oil <= OIL_MAX, `${label}: oil ${p.oil}`);
  assert.ok(p.lead >= 0 && p.salt >= 0, `${label}: lead ${p.lead}, salt ${p.salt}`);
  assert.ok(p.doused >= 0, `${label}: doused ${p.doused}`);
  for (const [kind, n] of Object.entries(p.belt)) assert.ok(Number.isInteger(n) && n >= 0, `${label}: ${kind} ${n}`);
  for (const gun of p.guns) {
    if (gun) assert.ok(gun.loaded >= 0 && gun.loaded <= game.gunCap(gun.kind), `${label}: ${gun.kind} with ${gun.loaded} rounds`);
  }
  assert.ok(p.hand === -1 || p.guns[p.hand], `${label}: hand ${p.hand} is empty`);
  assert.ok(ITEMS[p.melee].type === 'melee');
  assert.ok(game.stretch >= 1 && game.stretch <= LAST_STRETCH);

  const taken = new Set([p.y * map.w + p.x]);
  for (const m of game.monsters) {
    if (m.dead) continue;
    const def = MONSTERS[m.kind];
    const i = m.y * map.w + m.x;
    assert.ok(m.x >= 0 && m.y >= 0 && m.x < map.w && m.y < map.h, `${label}: ${m.kind} off the map`);
    assert.ok(!taken.has(i), `${label}: ${m.kind} on a square that is taken (${m.x},${m.y})`);
    taken.add(i);
    const t = map.tiles[i];
    assert.ok(TILES[t].pass || def.phase || (def.flying && t === T.CHASM), `${label}: ${m.kind} in ${TILES[t].name}`);
    assert.ok(m.hp > 0 && m.hp <= def.hp, `${label}: ${m.kind} with health ${m.hp}`);
  }
  for (const it of game.items) {
    assert.ok(it.kind === 'relic' || ITEMS[it.kind], `${label}: item ${it.kind}`);
    assert.ok(it.x >= 0 && it.y >= 0 && it.x < map.w && it.y < map.h, `${label}: ${it.kind} off the map`);
  }

  // The distance left, and the man in the black slicker.
  assert.ok(game.progress >= 0 && game.progress <= 1, `${label}: progress ${game.progress}`);
  assert.ok(Number.isInteger(game.miles) && (game.stretch === LAST_STRETCH ? game.miles === 0 : game.miles >= 1), `${label}: ${game.miles} miles`);
  assert.equal(map.tracks.length, map.w * map.h, `${label}: the tracks do not cover the map`);
  const { stalked } = game.chase;
  assert.ok(stalked.length === STALKED_COUNT && stalked.every((n) => STALKED_STRETCHES.includes(n)), `${label}: stalked stretches ${stalked}`);
  const s = game.stalker;
  if (s) {
    assert.ok(game.stretch < LAST_STRETCH, `${label}: he is out on the last stretch`);
    assert.equal(s.mode, stalked.includes(game.stretch) ? 'behind' : 'ahead', `${label}: he is on the wrong side of you`);
    assert.ok(!(s.here && s.done), `${label}: he is here and gone at once`);
  }
  if (s && s.here) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x < map.w && s.y < map.h, `${label}: he is off the map`);
    const t = map.tiles[s.y * map.w + s.x];
    assert.ok(TILES[t].pass, `${label}: he is standing in ${TILES[t].name}`);
    assert.ok(s.x !== p.x || s.y !== p.y, `${label}: he is standing on your square`);
  }
  // He reaches you once on a stretch at most, and only on the stretches where he doubles back.
  const chances = stalked.filter((n) => n <= game.stretch).length;
  assert.ok(Number.isInteger(game.stats.snuffed) && game.stats.snuffed >= 0 && game.stats.snuffed <= chances, `${label}: snuffed ${game.stats.snuffed} times in ${chances} stalked stretches`);
}

test('the bot finishes every crossing: it wins or it dies, and is never left stuck', { timeout: 180000 }, () => {
  const seeds = Array.from({ length: 11 }, (_, i) => `bot-${i}`);
  const outcomes = { won: 0, dead: 0 };
  for (const seed of seeds) {
    const game = Game.create(seed);
    const { outcome } = playRun(game);
    assert.ok(outcome === 'won' || outcome === 'dead', `${seed}: ${outcome} on stretch ${game.stretch}, turn ${game.turn}`);
    outcomes[outcome]++;
    const summary = game.summary();
    assert.equal(summary.result, outcome);
    assert.equal(summary.seed, seed);
    assert.ok(summary.score > 0 && summary.turns === game.turn);
    assert.equal(summary.stretch, game.stretch);
    assert.equal(summary.snuffed, game.stats.snuffed);
    if (outcome === 'dead') {
      assert.ok(typeof summary.cause === 'string' && summary.cause.length > 0, `${seed}: a death with no cause`);
      assert.equal(game.player.hp, 0);
    } else {
      assert.equal(game.stretch, LAST_STRETCH);
      assert.equal(summary.ending, 'light');
      assert.equal(summary.miles, 0);
    }
    checkState(game, seed);
  }
  // The game is hard, but not impossible, and no stroll either.
  assert.ok(outcomes.dead >= 1, 'the bot did not die once');
});

test('the same seed plays out the same way twice', { timeout: 180000 }, () => {
  for (const seed of ['twice-1', 'twice-2']) {
    const [a, b] = [0, 1].map(() => playRun(Game.create(seed)));
    assert.equal(a.actions, b.actions, `${seed}: one crossing took ${a.actions} actions, the other ${b.actions}`);
    assert.deepEqual(a.game.summary(), b.game.summary());
    assert.deepEqual(a.game.serialize(), b.game.serialize());
  }
});

test('the state of the game stays coherent after every action of a whole crossing', { timeout: 180000 }, () => {
  for (const seed of ['coherent-1', 'coherent-2', 'coherent-3']) {
    const game = Game.create(seed);
    const memo = {};
    let actions = 0;
    let lastTurn = 0;
    let lastMiles = game.miles;
    while (actions < 30000 && botTurn(game, memo)) {
      actions++;
      const label = `${seed}, action ${actions}, stretch ${game.stretch}`;
      checkState(game, label);
      assert.ok(game.turn >= lastTurn, `${seed}: the turn went backwards`);
      lastTurn = game.turn;
      assert.ok(game.miles <= lastMiles, `${label}: the Low Light got farther away (${lastMiles} → ${game.miles} miles)`);
      lastMiles = game.miles;
    }
    assert.ok(game.over, `${seed}: it stopped without an ending, on stretch ${game.stretch}`);
    assert.ok(actions > 200, `${seed}: too short a crossing to count as a test`);
  }
});

test('with stamina to spare, the bot gets from the first stretch to the Low Light and chooses an ending', { timeout: 180000 }, () => {
  for (const seed of ['stamina-1', 'stamina-2', 'stamina-3']) {
    const game = Game.create(seed);
    // Health and lead that never run out: what is being tested is the way, not the bot's aim.
    game.player.hp = game.player.hpMax = 100000;
    game.player.lead = 100000;
    // He comes up behind on three stretches of every crossing. The bot never walks into him.
    let bumps = 0;
    const log = game.log.bind(game);
    game.log = (text, cls) => {
      if (text === CHASE.bump) bumps++;
      log(text, cls);
    };
    const { outcome } = playRun(game, { maxActions: 60000 });
    assert.equal(outcome, 'won', `${seed}: ${outcome} on stretch ${game.stretch}, turn ${game.turn}`);
    assert.equal(game.stretch, LAST_STRETCH);
    assert.equal(game.flags.captainDead, undefined, 'the marks of one stretch do not pass to the next');
    assert.equal(game.flags.snufferDead, true);
    assert.deepEqual(game.over, { type: 'won', ending: 'light' });
    assert.equal(game.stats.farthest, LAST_STRETCH);
    assert.equal(game.miles, 0);
    assert.equal(game.stalker, null, 'at the Low Light he is at the door, not behind you');
    assert.equal(bumps, 0, `${seed}: the bot walked into the man in the black slicker`);
    assert.ok(game.stats.calls.length >= 7, `${seed}: only ${game.stats.calls.length} telephones answered`);
    assert.ok(game.player.level >= 6, `${seed}: level ${game.player.level}`);
    assert.ok(!game.map.tiles.includes(T.TIDE), 'the tide goes back when the Snuffer falls');
  }
});

/**
 * A stalked stretch the bot knows by heart, with nothing else about: the bot is `steps` along
 * its way, and he has just walked in where it came in.
 */
function pressedGame(seed, steps) {
  const game = Game.create(seed);
  game.chase.stalked = [3, 4, 5];
  game.enterLevel(3);
  game.monsters = [];
  game.map.explored.fill(1);
  const { map, player: p } = game;
  const [sx, sy] = game.entry;
  const fromEntry = game.walkField();
  const toExit = game.exitField();
  let spot = -1;
  for (let i = 0; i < fromEntry.length; i++) {
    if (fromEntry[i] === steps && map.tiles[i] === T.FLOOR && (spot < 0 || toExit[i] < toExit[spot])) spot = i;
  }
  assert.ok(spot >= 0, `${seed}: nowhere to stand ${steps} steps in`);
  p.x = spot % map.w;
  p.y = (spot / map.w) | 0;
  Object.assign(game.stalker, { here: true, x: sx, y: sy });
  game.computeFov();
  return { game, far: toExit[spot] };
}

/** Lets the bot play until it is off the stretch. Returns how many actions it took and where it left from. */
function leaveStretch(game, limit, memo = {}) {
  const stretch = game.stretch;
  let actions = 0;
  let last = null;
  while (game.stretch === stretch && actions < limit) {
    last = [game.player.x, game.player.y];
    if (!botTurn(game, memo)) break;
    actions++;
    checkState(game, `${game.seed}, action ${actions}`);
  }
  return { actions, last };
}

test('with the man in the black slicker close behind, the bot leaves everything and takes the way on', () => {
  for (const seed of ['pressed-1', 'pressed-2', 'pressed-3', 'pressed-4']) {
    const { game, far } = pressedGame(seed, 8);
    assert.ok(far > 20, `${seed}: the way on is too near to tell anything (${far} steps)`);
    assert.ok(game.items.length >= 5, `${seed}: nothing lying about to tempt the bot`);
    const exit = [...game.exit];
    const { actions, last } = leaveStretch(game, 2000);
    assert.equal(game.stretch, 4, `${seed}: the bot did not get away (action ${actions}, turn ${game.turn})`);
    assert.deepEqual(last, exit, `${seed}: the bot left the stretch some other way than by the way on`);
    // Straight there: one action a step, one to go through, and a few to spare for what is under its feet.
    assert.ok(actions <= far + 4, `${seed}: ${actions} actions for ${far} steps`);
    assert.equal(game.stats.shots, 0, `${seed}: the bot shot at him`);
    assert.equal(game.stats.snuffed, 0, `${seed}: he caught a bot that had the legs of him`);
  }
});

test('on the same stretch with nobody behind, or told to ignore him, the bot takes its time', () => {
  // The other half of the test above: it is him, and nothing else, that makes the bot hurry.
  for (const seed of ['pressed-1', 'pressed-2', 'pressed-3', 'pressed-4']) {
    const alone = pressedGame(seed, 8);
    Object.assign(alone.game.stalker, { here: false, done: true });
    const calm = leaveStretch(alone.game, 4000);
    assert.equal(alone.game.stretch, 4, `${seed}: the bot did not find the way on (action ${calm.actions})`);
    assert.ok(calm.actions > alone.far + 30, `${seed}: ${calm.actions} actions for ${alone.far} steps, with all the finds on the way`);

    const { game, far } = pressedGame(seed, 8);
    const deaf = leaveStretch(game, 4000, { ignoreChase: true });
    assert.equal(game.stretch, 4, `${seed}: the bot that ignores him did not find the way on (action ${deaf.actions})`);
    assert.ok(deaf.actions > far + 30, `${seed}: ${deaf.actions} actions for ${far} steps: it ran from him after all`);
    assert.equal(game.stats.shots, 0, `${seed}: the bot shot at him`);
  }
});
