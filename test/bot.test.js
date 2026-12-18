// Descidas inteiras jogadas pelo bot: o jogo precisa ter começo, meio e fim sem travar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/game.js';
import { botTurn, playRun } from '../tools/botplayer.mjs';
import { T, TILES } from '../src/data/tiles.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { MAX_DEPTH, OIL_MAX } from '../src/data/biomes.js';

/** O que tem de valer em qualquer momento de qualquer descida. */
function checkState(game, label) {
  const { map, player: p } = game;
  const here = map.tiles[p.y * map.w + p.x];
  assert.ok(TILES[here].pass, `${label}: você está em ${TILES[here].name}`);
  assert.ok(p.hp <= p.hpMax && (p.hp > 0 || game.over), `${label}: vida ${p.hp}/${p.hpMax}`);
  assert.ok(p.foco >= 0 && p.foco <= p.focoMax, `${label}: foco ${p.foco}`);
  assert.ok(p.oil >= 0 && p.oil <= OIL_MAX, `${label}: óleo ${p.oil}`);
  assert.ok(p.chumbo >= 0 && p.sal >= 0, `${label}: chumbo ${p.chumbo}, sal ${p.sal}`);
  for (const [kind, n] of Object.entries(p.belt)) assert.ok(Number.isInteger(n) && n >= 0, `${label}: ${kind} ${n}`);
  for (const gun of p.guns) {
    if (gun) assert.ok(gun.loaded >= 0 && gun.loaded <= game.gunCap(gun.kind), `${label}: ${gun.kind} com ${gun.loaded} balas`);
  }
  assert.ok(p.hand === -1 || p.guns[p.hand], `${label}: mão ${p.hand} vazia`);
  assert.ok(ITEMS[p.melee].type === 'melee');
  assert.ok(game.depth >= 1 && game.depth <= MAX_DEPTH);

  const taken = new Set([p.y * map.w + p.x]);
  for (const m of game.monsters) {
    if (m.dead) continue;
    const def = MONSTERS[m.kind];
    const i = m.y * map.w + m.x;
    assert.ok(m.x >= 0 && m.y >= 0 && m.x < map.w && m.y < map.h, `${label}: ${m.kind} fora do mapa`);
    assert.ok(!taken.has(i), `${label}: ${m.kind} em casa ocupada (${m.x},${m.y})`);
    taken.add(i);
    const t = map.tiles[i];
    assert.ok(TILES[t].pass || def.phase || (def.flying && t === T.CHASM), `${label}: ${m.kind} em ${TILES[t].name}`);
    assert.ok(m.hp > 0 && m.hp <= def.hp, `${label}: ${m.kind} com vida ${m.hp}`);
  }
  for (const it of game.items) {
    assert.ok(it.kind === 'relic' || ITEMS[it.kind], `${label}: item ${it.kind}`);
    assert.ok(it.x >= 0 && it.y >= 0 && it.x < map.w && it.y < map.h, `${label}: ${it.kind} fora do mapa`);
  }
}

test('o bot termina toda descida: vence ou morre, nunca fica preso', { timeout: 180000 }, () => {
  // 'bot-70' é a semente em que o piloto ficava indo e voltando diante do Mascate.
  const seeds = [...Array.from({ length: 10 }, (_, i) => `bot-${i}`), 'bot-70'];
  const outcomes = { won: 0, dead: 0 };
  for (const seed of seeds) {
    const game = Game.create(seed);
    const { outcome } = playRun(game);
    assert.ok(outcome === 'won' || outcome === 'dead', `${seed}: ${outcome} na descida ${game.depth}, turno ${game.turn}`);
    outcomes[outcome]++;
    const summary = game.summary();
    assert.equal(summary.result, outcome);
    assert.equal(summary.seed, seed);
    assert.ok(summary.score > 0 && summary.turns === game.turn);
    if (outcome === 'dead') {
      assert.ok(typeof summary.cause === 'string' && summary.cause.length > 0, `${seed}: morte sem causa`);
      assert.equal(game.player.hp, 0);
    } else {
      assert.equal(game.depth, MAX_DEPTH);
      assert.equal(summary.ending, 'acender');
    }
    checkState(game, seed);
  }
  // O jogo é difícil, mas não impossível, nem um passeio.
  assert.ok(outcomes.dead >= 1, 'o bot não morreu nenhuma vez');
});

test('o estado do jogo continua coerente a cada ação de uma descida inteira', { timeout: 180000 }, () => {
  for (const seed of ['coerente-1', 'coerente-2', 'coerente-3']) {
    const game = Game.create(seed);
    const memo = {};
    let actions = 0;
    let lastTurn = 0;
    while (actions < 30000 && botTurn(game, memo)) {
      actions++;
      checkState(game, `${seed}, ação ${actions}, descida ${game.depth}`);
      assert.ok(game.turn >= lastTurn, `${seed}: o turno andou para trás`);
      lastTurn = game.turn;
    }
    assert.ok(game.over, `${seed}: parou sem terminar, na descida ${game.depth}`);
    assert.ok(actions > 200, `${seed}: descida curta demais para valer como teste`);
  }
});

test('com fôlego de sobra, dá para ir do primeiro nível ao farol e escolher um final', { timeout: 180000 }, () => {
  for (const seed of ['folego-1', 'folego-2', 'folego-3']) {
    const game = Game.create(seed);
    // Vida e munição que não acabam: o que se testa é o caminho, não a pontaria do bot.
    game.player.hp = game.player.hpMax = 100000;
    game.player.chumbo = 100000;
    const { outcome } = playRun(game, { maxActions: 60000 });
    assert.equal(outcome, 'won', `${seed}: ${outcome} na descida ${game.depth}, turno ${game.turn}`);
    assert.equal(game.depth, MAX_DEPTH);
    assert.equal(game.flags.capitaoDead, undefined, 'as marcas de um nível não passam para o seguinte');
    assert.equal(game.flags.guardaDead, true);
    assert.deepEqual(game.over, { type: 'won', ending: 'acender' });
    assert.equal(game.stats.maxDepth, MAX_DEPTH);
    assert.ok(game.stats.bottles.length >= 7, `${seed}: só ${game.stats.bottles.length} garrafas`);
    assert.ok(game.player.level >= 6, `${seed}: nível ${game.player.level}`);
    assert.ok(!game.map.tiles.includes(T.TIDE), 'a maré recua quando o Guarda-Marés cai');
  }
});
