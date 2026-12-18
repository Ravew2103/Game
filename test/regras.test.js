// As regras, uma a uma, em salas desenhadas à mão.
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
import { LAMP_RADIUS, OIL_MAX, BIOMES } from '../src/data/biomes.js';

const LEGEND = {
  '#': T.WALL, '.': T.FLOOR, '+': T.DOOR, '>': T.STAIRS, '~': T.WATER, ':': T.CHASM,
  0: T.BARREL, '^': T.ANEMONE, '"': T.KELP, _: T.CRUST,
};

/**
 * Uma descida de verdade com o mapa trocado por uma sala de teste.
 * '@' é você; as letras de `who` viram criaturas, p. ex. { r: 'rato', e: ['escafandrista', 'sleep'] }.
 */
function arena(rows, who = {}, seed = 'sala de teste') {
  const game = Game.create(seed);
  const h = rows.length;
  const w = rows[0].length;
  const tiles = new Uint8Array(w * h);
  const spawns = [];
  rows.forEach((row, y) => {
    assert.equal(row.length, w, 'sala torta');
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
        assert.ok(ch in LEGEND, `caractere desconhecido na sala: ${ch}`);
        tiles[y * w + x] = LEGEND[ch];
      }
    });
  });
  game.map = { w, h, tiles, explored: new Uint8Array(w * h), visible: new Uint8Array(w * h), ward: new Uint8Array(w * h) };
  game.exit = null;
  game.center = null;
  game.flags = {};
  game.fields = {};
  game.terrain++;
  game.monsters = [];
  game.items = [];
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
// Começo, fim e jogo salvo

test('a mesma semente começa a mesma descida', () => {
  const a = Game.create('mare-osso-417');
  const b = Game.create('mare-osso-417');
  const c = Game.create('mare-osso-418');
  assert.deepEqual(a.serialize(), b.serialize());
  assert.notDeepEqual(a.map.tiles, c.map.tiles);
});

test('quem desce começa na Costa Velha com revólver cheio, faca e lampião', () => {
  const g = Game.create('começo');
  const p = g.player;
  assert.equal(g.depth, 1);
  assert.equal(g.turn, 0);
  assert.equal(g.biome, BIOMES.costa);
  assert.deepEqual([p.hp, p.hpMax, p.level, p.xp], [30, 30, 1, 0]);
  assert.deepEqual(p.guns, [{ kind: 'revolver', loaded: ITEMS.revolver.cap }, null]);
  assert.equal(p.melee, 'faca');
  assert.ok(p.chumbo > 0 && p.sal > 0 && p.oil > 0 && p.foco >= 1);
  assert.ok(TILES[g.tileAt(p.x, p.y)].pass);
  assert.ok(g.isVisible(p.x, p.y));
  assert.ok(g.map.explored.reduce((n, v) => n + v, 0) > 20, 'já se vê alguma coisa');
  assert.ok(said(g, /Costa Velha, 3 braças/));
  assert.equal(g.over, null);
  assert.equal(g.summary().result, 'playing');
});

test('salvar e carregar devolve a mesma descida, e ela continua igual à original', async () => {
  const { botTurn } = await import('../tools/botplayer.mjs');
  for (const [seed, actions] of [['salvar-1', 300], ['salvar-2', 1500]]) {
    const game = Game.create(seed);
    const memo = {};
    for (let i = 0; i < actions; i++) botTurn(game, memo);
    assert.equal(game.over, null, `${seed}: o bot morreu antes de salvar; troque a semente do teste`);

    const saved = JSON.parse(JSON.stringify(game.serialize()));
    const copy = Game.load(saved);
    assert.deepEqual(copy.serialize(), saved, `${seed}: ida e volta`);

    const memoCopy = structuredClone(memo);
    for (let i = 0; i < 400; i++) {
      botTurn(game, memo);
      botTurn(copy, memoCopy);
    }
    const state = (g) => ({ ...g.serialize(), log: null });
    assert.deepEqual(state(copy), state(game), `${seed}: 400 ações depois de carregar`);
    assert.ok(game.turn > saved.turn, `${seed}: o jogo andou`);
  }
});

test('uma escolha pendente sobrevive ao jogo salvo', () => {
  const g = Game.create('pendente');
  g.gainXp(xpToNext(1));
  assert.equal(g.pending[0].type, 'levelup');
  const copy = Game.load(JSON.parse(JSON.stringify(g.serialize())));
  assert.deepEqual(copy.pending, g.pending);
  assert.equal(copy.wait(), false, 'não dá para agir antes de escolher');
  copy.choosePerk(1);
  assert.deepEqual(copy.player.perks, [g.pending[0].choices[1]]);
  assert.equal(copy.wait(), true);
});

test('jogo salvo de outro formato ou corrompido é recusado', () => {
  const good = Game.create('formato').serialize();
  assert.equal(good.v, SAVE_VERSION);
  assert.throws(() => Game.load(null), /desconhecido/);
  assert.throws(() => Game.load({ ...good, v: SAVE_VERSION + 1 }), /desconhecido/);
  assert.throws(() => Game.load({ ...good, map: { ...good.map, tiles: good.map.tiles.slice(0, 40) } }), /corrompido/);
  assert.doesNotThrow(() => Game.load(good));
});

test('a morte é definitiva; a moeda do barqueiro paga uma volta', () => {
  const g = arena(['#####', '#@..#', '#####']);
  damagePlayer(g, 5, { cause: 'um teste', pierce: true });
  assert.equal(g.player.hp, 25);
  assert.equal(g.over, null);
  damagePlayer(g, 999, { cause: 'um teste' });
  assert.deepEqual(g.over, { type: 'dead', cause: 'um teste' });
  assert.equal(g.player.hp, 0);
  assert.equal(g.wait(), false);
  assert.equal(g.move(1, 0), false);
  assert.equal(g.summary().result, 'dead');
  assert.equal(g.summary().cause, 'um teste');

  const lucky = arena(['#####', '#@..#', '#####']);
  lucky.player.relics.push('moeda');
  damagePlayer(lucky, 999, { cause: 'um teste' });
  assert.equal(lucky.over, null);
  assert.equal(lucky.player.hp, 15);
  assert.ok(!lucky.player.relics.includes('moeda'));
  damagePlayer(lucky, 999, { cause: 'um teste' });
  assert.equal(lucky.over.type, 'dead');
});

// ---------------------------------------------------------------------------
// Andar

test('andar gasta um turno; parede e quina espremida não', () => {
  const g = arena([
    '######',
    '#@#..#',
    '##...#',
    '#....#',
    '######',
  ]);
  assert.equal(g.move(-1, 0), false, 'parede');
  assert.equal(g.move(1, 1), false, 'diagonal entre duas paredes');
  assert.equal(g.turn, 0);

  const open = arena(['#####', '#@..#', '#...#', '#####']);
  assert.equal(open.move(1, 1), true);
  assert.deepEqual([open.player.x, open.player.y, open.turn], [2, 2, 1]);
  assert.equal(open.wait(), true);
  assert.equal(open.turn, 2);
});

test('a porta abre no primeiro passo e deixa passar no segundo', () => {
  const g = arena(['#####', '#@+.#', '#####']);
  assert.equal(g.isVisible(3, 1), false, 'porta fechada tapa a visão');
  assert.equal(g.move(1, 0), true);
  assert.equal(tile(g, 2, 1), T.DOOR_OPEN);
  assert.deepEqual([g.player.x, g.turn], [1, 1]);
  assert.equal(g.isVisible(3, 1), true);
  assert.equal(g.move(1, 0), true);
  assert.equal(g.player.x, 2);
});

test('rolar leva duas casas, custa foco e pede espaço', () => {
  const g = arena(['######', '#@...#', '######']);
  assert.equal(g.roll(1, 0), true);
  assert.deepEqual([g.player.x, g.player.foco, g.turn], [3, 0, 1]);
  assert.equal(g.roll(-1, 0), false, 'sem foco');
  g.player.foco = 1;
  assert.equal(g.roll(0, 1), false, 'sem espaço');
  assert.deepEqual([g.player.foco, g.turn], [1, 1]);
});

test('anêmona queima, crosta de sal despenca para o nível de baixo', () => {
  const g = arena(['#####', '#@^_#', '#####']);
  assert.equal(g.move(1, 0), true);
  assert.equal(g.player.hp, 28);
  const before = g.player.hp;
  assert.equal(g.move(1, 0), true);
  assert.equal(g.depth, 2, 'caiu');
  assert.ok(g.player.hp < before && g.player.hp >= before - 6 && g.player.hp >= 1);
  assert.ok(said(g, /despenca/));
});

// ---------------------------------------------------------------------------
// Tiros e lâmina

test('cada tiro gasta uma bala e um turno; tambor vazio só faz clique', () => {
  const g = arena(['##########', '#@...e...#', '##########'], { e: ['escafandrista', 'sleep'] });
  const gun = g.activeGun();
  assert.equal(g.fireAt(5, 1), true);
  assert.deepEqual([gun.loaded, g.stats.shots, g.turn], [ITEMS.revolver.cap - 1, 1, 1]);
  gun.loaded = 0;
  assert.equal(g.fireAt(5, 1), false);
  assert.ok(said(g, /Clique/));
  assert.deepEqual([g.stats.shots, g.turn], [1, 1]);
  assert.equal(g.fireAt(1, 1), false, 'em si mesmo, não');
});

test('o tiro certeiro não erra, dobra o dano, ignora a couraça e gasta foco', () => {
  for (const seed of ['certeiro-1', 'certeiro-2', 'certeiro-3', 'certeiro-4']) {
    const g = arena(['##########', '#@...e...#', '##########'], { e: ['escafandrista', 'sleep'] }, seed);
    const target = first(g, 'escafandrista');
    assert.equal(g.toggleAim(), true);
    assert.equal(g.player.aim, true);
    assert.equal(g.fireAt(target.x, target.y), true);
    const dealt = MONSTERS.escafandrista.hp - target.hp;
    const [min, max] = ITEMS.revolver.dmg;
    assert.ok(dealt >= min * 2 && dealt <= max * 2, `${seed}: dano ${dealt}`);
    assert.deepEqual([g.player.foco, g.player.aim, g.stats.hits], [0, false, 1]);
    assert.equal(target.state, 'hunt', 'o tiro acorda');
    assert.equal(g.toggleAim(), false, 'sem foco não se prepara outro');
  }
});

test('a mira piora com a distância e melhora contra quem dorme', () => {
  const g = arena(['###########', '#@........#', '###########']);
  const m = g.addMonster({ kind: 'salteador', x: 3, y: 1, state: 'hunt' });
  const { acc, falloff } = ITEMS.revolver;
  const base = acc - MONSTERS.salteador.def;
  assert.equal(hitChance(g, m, ITEMS.revolver), base);
  m.x = 7;
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff);
  m.state = 'sleep';
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20);
  g.player.drunk = 5;
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20 - 12);
  g.player.perks.push('mao_firme');
  assert.equal(hitChance(g, m, ITEMS.revolver), base - 4 * falloff + 20 - 12 + 10);
  // Nunca abaixo de 5% nem acima de 95%.
  const gull = g.addMonster({ kind: 'gaivota', x: 9, y: 1, state: 'hunt' });
  assert.equal(hitChance(g, gull, ITEMS.garrucha, 40), 5);
  m.x = 2;
  g.player.drunk = 0;
  assert.equal(hitChance(g, m, ITEMS.rifle, -50), 95);
});

test('parede barra o tiro; fora do alcance, a arma nem dispara', () => {
  const g = arena([
    '#############',
    '#@..#.r.....#',
    '#...........#',
    '#############',
  ], { r: 'rato' });
  const rat = first(g, 'rato');
  assert.deepEqual(g.lineOfFire(rat.x, rat.y, 8).reason, 'wall');
  assert.equal(g.autoTarget(), null);
  rat.x = 3;
  rat.y = 2;
  assert.equal(g.lineOfFire(3, 2, 8).clear, true);
  assert.equal(g.autoTarget(), rat);
  assert.equal(g.lineOfFire(11, 2, 8).reason, 'range');
  assert.equal(g.fireAt(11, 2), false);
  assert.ok(said(g, /Longe demais/));
  assert.equal(g.turn, 0);
});

test('se a criatura pode ver você, a sua bala chega nela', () => {
  let checked = 0;
  for (const seed of ['tiro-1', 'tiro-2', 'tiro-3']) {
    for (const depth of [1, 3, 5, 7, 9]) {
      const g = Game.create(seed);
      g.enterLevel(depth);
      g.monsters = [];
      const { w, h } = g.map;
      const rng = new RNG(`${seed}|${depth}`);
      const range = ITEMS.revolver.range;
      for (let k = 0; k < 600; k++) {
        const [x0, y0] = [rng.int(1, w - 2), rng.int(1, h - 2)];
        const [x1, y1] = [x0 + rng.int(-range, range), y0 + rng.int(-range, range)];
        if (x1 < 1 || y1 < 1 || x1 >= w - 1 || y1 >= h - 1 || (x0 === x1 && y0 === y1)) continue;
        // Casas em que alguém pode estar de pé (porta fechada não conta: abre-se antes de entrar).
        if (!stand(g, x0, y0) || !stand(g, x1, y1)) continue;
        if (!hasLos(x1, y1, x0, y0, g.opaque)) continue;
        g.player.x = x0;
        g.player.y = y0;
        const shot = g.lineOfFire(x1, y1, range);
        assert.ok(shot.clear || shot.reason === 'barrel', `${seed}, descida ${depth}: (${x0},${y0}) → (${x1},${y1}): ${shot.reason}`);
        checked++;
      }
    }
  }
  assert.ok(checked > 1000, `poucos pares conferidos: ${checked}`);
});

test('bala em barril de pólvora: estouro em volta, e o barril vira entulho', () => {
  const g = arena([
    '#########',
    '#.......#',
    '#@...0r.#',
    '#.......#',
    '#########',
  ], { r: 'rato' });
  assert.equal(g.lineOfFire(6, 2, 8).reason, 'barrel');
  assert.equal(g.fireAt(6, 2), true);
  assert.equal(tile(g, 5, 2), T.RUBBLE);
  assert.equal(g.monsters.length, 0);
  assert.equal(g.stats.kills, 1);
  assert.equal(g.player.hp, 30, 'de longe, o estouro não alcança');
});

test('recarregar põe duas balas por turno no revólver, enquanto houver chumbo', () => {
  const g = arena(['#####', '#@..#', '#####']);
  const gun = g.activeGun();
  const p = g.player;
  assert.equal(g.reload(), false, 'tambor cheio');
  assert.equal(g.turn, 0);
  gun.loaded = 1;
  p.chumbo = 3;
  assert.equal(g.reload(), true);
  assert.deepEqual([gun.loaded, p.chumbo, g.turn], [3, 1, 1]);
  assert.equal(g.reload(), true);
  assert.deepEqual([gun.loaded, p.chumbo, g.turn], [4, 0, 2]);
  assert.equal(g.reload(), false);
  assert.ok(said(g, /Acabou o chumbo/));
  assert.equal(g.turn, 2);
});

test('trocar de arma não gasta turno e passa por todas, até a lâmina', () => {
  const g = arena(['#####', '#@..#', '#####']);
  const p = g.player;
  assert.equal(g.swapWeapon(), true);
  assert.equal(p.hand, -1);
  assert.equal(g.swapWeapon(), true);
  assert.equal(p.hand, 0);
  g.items.push({ kind: 'garrucha', x: p.x, y: p.y, qty: 1, loaded: 2 });
  assert.equal(g.pickup(), true);
  assert.equal(p.guns[1].kind, 'garrucha');
  assert.equal(p.hand, 1, 'arma nova vem para a mão');
  const turn = g.turn;
  const order = [];
  for (let i = 0; i < 3; i++) {
    g.swapWeapon();
    order.push(p.hand);
  }
  assert.deepEqual(order, [-1, 0, 1]);
  assert.equal(g.turn, turn);
});

test('lâmina em quem dorme: dano triplo, sem chance de erro', () => {
  for (const seed of ['furtivo-1', 'furtivo-2', 'furtivo-3']) {
    const g = arena(['#####', '#@e.#', '#####'], { e: ['escafandrista', 'sleep'] }, seed);
    const target = first(g, 'escafandrista');
    assert.equal(g.move(1, 0), true);
    assert.equal(g.player.x, 1, 'atacar não desloca');
    const dealt = MONSTERS.escafandrista.hp - target.hp;
    const [min, max] = ITEMS.faca.dmg;
    assert.ok(dealt >= min * 3 && dealt <= max * 3, `${seed}: dano ${dealt}`);
    assert.ok(said(g, /Golpe furtivo/));
  }
});

test('dinamite: pede alvo, estoura em área e não se joga no próprio pé', () => {
  const g = arena([
    '###########',
    '#.........#',
    '#@....rr..#',
    '#.....rr..#',
    '#.........#',
    '###########',
  ], { r: 'rato' });
  assert.equal(g.useItem('dinamite'), 'target');
  assert.equal(g.turn, 0);
  assert.deepEqual(throwLanding(g, 7, 2), [6, 2], 'para na primeira criatura do caminho');
  assert.equal(g.useItem('dinamite', 7, 2), true);
  assert.equal(g.monsters.length, 0);
  assert.equal(g.stats.kills, 4);
  assert.equal(g.player.belt.dinamite, 0);
  assert.equal(g.player.hp, 30);
  assert.equal(g.useItem('dinamite', 7, 2), false, 'acabou');

  const cornered = arena(['###', '#@#', '###']);
  assert.deepEqual(throwLanding(cornered, 1, 0), [1, 1]);
  assert.equal(cornered.useItem('dinamite', 1, 0), false);
  assert.equal(cornered.player.belt.dinamite, 1);
  assert.ok(DYNAMITE.range >= 4 && DYNAMITE.radius >= 1);
});

test('os golpes anunciados marcam as casas que vão atingir', () => {
  const g = arena([
    '#######',
    '#.....#',
    '#@..b.#',
    '#.....#',
    '#######',
  ], { b: ['baiacu', 'fuse'] });
  const cells = dangerCells(g).map(([x, y]) => `${x},${y}`).sort();
  const expected = [];
  for (let y = 1; y <= 3; y++) for (let x = 3; x <= 5; x++) expected.push(`${x},${y}`);
  assert.deepEqual(cells, expected.sort());
  first(g, 'baiacu').state = 'hunt';
  assert.deepEqual(dangerCells(g), []);
});

// ---------------------------------------------------------------------------
// Sal

test('o círculo de sal custa sal, dura alguns turnos e os mortos não cruzam', () => {
  const room = ['#########', '#.......#', '#.......#', '#...@.x.#', '#.......#', '#.......#', '#########'];
  const g = arena(room, { x: 'afogado' });
  const p = g.player;
  const cost = g.saltCost();
  assert.equal(g.saltCircle(), true);
  assert.equal(p.sal, 10 - cost);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) assert.ok(g.map.ward[(p.y + dy) * g.map.w + p.x + dx] > 0);
  }
  assert.equal(g.map.ward[1 * g.map.w + 1], 0);
  const ghost = first(g, 'afogado');
  for (let i = 0; i < 9; i++) {
    g.wait();
    assert.ok(cheb(ghost.x, ghost.y, p.x, p.y) >= 2, `turno ${g.turn}: o afogado cruzou o sal`);
  }
  assert.equal(p.hp, 30);
  for (let i = 0; i < 4; i++) g.wait();
  assert.equal(g.map.ward.reduce((n, v) => n + v, 0), 0, 'o sal se desfaz');

  // Quem está vivo não liga para o sal.
  const alive = arena(room, { x: 'salteador' });
  alive.saltCircle();
  for (let i = 0; i < 4; i++) alive.wait();
  const thug = first(alive, 'salteador');
  assert.equal(cheb(thug.x, thug.y, alive.player.x, alive.player.y), 1);

  const broke = arena(room.map((row) => row.replace('x', '.')));
  broke.player.sal = cost - 1;
  assert.equal(broke.saltCircle(), false);
  assert.equal(broke.turn, 0);
});

// ---------------------------------------------------------------------------
// Lampião

test('o lampião acende sozinho no escuro e só então gasta óleo', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  const oil = p.oil;
  assert.equal(g.lampLit(), false, 'na costa há luz de sobra');
  g.wait();
  assert.equal(p.oil, oil);

  g.depth = 9;
  assert.equal(g.lampLit(), true);
  assert.equal(g.visionRadius(), LAMP_RADIUS);
  g.wait();
  assert.equal(p.oil, oil - 1);

  assert.equal(g.toggleLamp(), true);
  assert.equal(p.lamp, 'off');
  assert.equal(g.visionRadius(), BIOMES.fossa.ambient);
  const turn = g.turn;
  g.wait();
  assert.equal(p.oil, oil - 1, 'apagado não gasta');
  g.toggleLamp();
  assert.equal(g.turn, turn + 1, 'mexer no lampião não gasta turno');
  assert.equal(g.lampLit(), true);
});

test('lata de óleo no cinto reabastece o lampião que seca', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  g.depth = 9;
  p.oil = 1;
  p.belt.oleo = 1;
  g.wait();
  assert.deepEqual([p.oil, p.belt.oleo], [200, 0]);
  assert.equal(g.lampLit(), true);
  assert.ok(said(g, /engasga/));
});

test('lampião seco volta a acender quando aparece uma lata', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;
  g.depth = 9;
  p.oil = 1;
  p.belt.oleo = 0;
  g.wait();
  assert.equal(p.oil, 0);
  assert.equal(g.lampLit(), false);
  assert.equal(g.visionRadius(), BIOMES.fossa.ambient);
  assert.ok(said(g, /O lampião apaga/));

  // Achar uma lata basta: não é preciso lembrar de usá-la.
  g.items.push({ kind: 'oleo', x: 2, y: 1, qty: 1 });
  g.move(1, 0);
  assert.equal(p.belt.oleo, 0);
  assert.equal(p.oil, 199);
  assert.equal(g.lampLit(), true);
  assert.equal(g.visionRadius(), LAMP_RADIUS);

  // Apagado de propósito, o lampião fica como está; ao reacender, usa a lata.
  p.oil = 0;
  p.belt.oleo = 1;
  p.lamp = 'off';
  g.wait();
  assert.deepEqual([p.oil, p.belt.oleo], [0, 1]);
  g.toggleLamp();
  assert.deepEqual([p.oil, p.belt.oleo], [200, 0]);
  assert.equal(g.lampLit(), true);
});

// ---------------------------------------------------------------------------
// Cinto

test('emplastro, rum, óleo e sinalizador fazem o que prometem', () => {
  const g = arena(['#########', '#@......#', '#########']);
  const p = g.player;

  assert.equal(g.useItem('emplastro'), false, 'sem ferida, não gasta');
  assert.deepEqual([p.belt.emplastro, g.turn], [2, 0]);
  p.hp = 10;
  assert.equal(g.useItem('emplastro'), true);
  assert.deepEqual([p.hp, p.belt.emplastro, g.turn], [22, 1, 1]);
  p.hp = 25;
  g.useItem('emplastro');
  assert.equal(p.hp, 30, 'não passa do máximo');

  assert.equal(g.useItem('rum'), false, 'não tem rum');
  p.belt.rum = 1;
  p.hp = 20;
  p.foco = 1;
  assert.equal(g.useItem('rum'), true);
  assert.deepEqual([p.hp, p.foco, p.belt.rum], [26, 2, 0]);
  assert.ok(p.drunk > 20);

  p.oil = OIL_MAX - 10;
  assert.equal(g.useItem('oleo'), false, 'lampião cheio');
  assert.equal(p.belt.oleo, 1);
  p.oil = 100;
  assert.equal(g.useItem('oleo'), true);
  assert.deepEqual([p.oil, p.belt.oleo], [300, 0]);

  // Um quarto fechado ao lado: só o sinalizador mostra o que há lá dentro.
  const dark = arena(['#########', '#@..#...#', '#########']);
  dark.player.belt.sinalizador = 1;
  assert.equal(dark.map.explored[1 * dark.map.w + 6], 0);
  assert.equal(dark.useItem('sinalizador'), true);
  assert.ok(!dark.map.explored.includes(0), 'o nível inteiro aparece');
  assert.ok(dark.player.flare > 0);
  assert.equal(dark.player.belt.sinalizador, 0);
});

test('o que se pisa em cima vai para o bolso; equipamento espera a sua decisão', () => {
  const g = arena(['######', '#@...#', '######']);
  const p = g.player;
  g.items.push({ kind: 'chumbo', x: 2, y: 1, qty: 5 }, { kind: 'sal', x: 2, y: 1, qty: 7 }, { kind: 'perola', x: 2, y: 1, qty: 1 });
  g.items.push({ kind: 'facao', x: 3, y: 1, qty: 1 });
  g.move(1, 0);
  assert.deepEqual([p.chumbo, p.sal, p.hpMax, p.hp], [23, 17, 34, 34]);
  assert.equal(g.items.length, 1);
  g.move(1, 0);
  assert.equal(p.melee, 'faca', 'ainda não pegou');
  assert.ok(said(g, /facão de bordo/));
  assert.equal(g.pickup(), true);
  assert.equal(p.melee, 'facao');
  assert.deepEqual(g.itemsAt(3, 1).map((it) => it.kind), ['faca'], 'a arma antiga fica no chão');
  g.move(-1, 0);
  assert.equal(g.pickup(), false, 'nada aqui');
});

// ---------------------------------------------------------------------------
// Experiência

test('subir de nível dá vida e uma perícia à escolha, e o jogo espera a escolha', () => {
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
  assert.equal(g.pending.length, 1, 'escolha inválida não fecha a janela');
  g.choosePerk(2);
  assert.deepEqual(p.perks, [choices[2]]);
  assert.equal(g.pending.length, 0);
  assert.equal(g.wait(), true);
});

test('as perícias de efeito imediato valem na hora, e nenhuma se repete', () => {
  const pick = (id) => {
    const g = arena(['#####', '#@..#', '#####']);
    g.pending.push({ type: 'levelup', choices: [id] });
    g.choosePerk(0);
    return g;
  };
  assert.equal(pick('couro').player.hpMax, 36);
  const cold = pick('sangue_frio').player;
  assert.deepEqual([cold.focoMax, cold.foco], [4, 4]);
  assert.equal(pick('dinamiteiro').player.belt.dinamite, 2);
  assert.equal(pick('faroleiro').lampRadius(), LAMP_RADIUS + 2);
  assert.equal(pick('salgador').saltCost(), 3);

  const g = arena(['#####', '#@..#', '#####']);
  const all = Object.keys(PERKS);
  for (let level = 1; level <= all.length; level++) {
    g.gainXp(xpToNext(g.player.level));
    g.choosePerk(0);
  }
  assert.equal(new Set(g.player.perks).size, all.length);
  g.gainXp(xpToNext(g.player.level));
  assert.equal(g.pending.length, 0, 'sem perícia sobrando, sobe de nível sem perguntar');
});

// ---------------------------------------------------------------------------
// O Mascate

test('o Mascate vende por sal, não aceita fiado e guarda o estoque', () => {
  const g = arena(['#####', '#@M.#', '#####'], { M: ['mascate', 'idle'] });
  const p = g.player;
  assert.equal(g.move(1, 0), false, 'conversar não gasta turno');
  assert.equal(g.pending[0].type, 'shop');
  const { stock } = g.shop;
  assert.deepEqual(stock.slice(0, 4).map((o) => o.kind), ['chumbo', 'chumbo', 'emplastro', 'oleo']);
  assert.ok(stock.some((o) => o.kind === 'cura') && stock.some((o) => o.kind === 'relic'));
  for (const offer of stock) assert.ok(offer.price > 0 && g.offerLabel(offer) && g.offerDesc(offer));

  const size = stock.length;
  p.sal = PRICES.chumbo;
  assert.equal(g.buy(0), true);
  assert.deepEqual([p.sal, p.chumbo, stock.length], [0, 18 + AMMO_LOT, size - 1]);
  assert.equal(g.buy(0), false);
  assert.ok(said(g, /Falta sal/));

  p.sal = 999;
  const cure = () => stock.findIndex((o) => o.kind === 'cura');
  assert.equal(g.buy(cure()), false, 'inteiro, não precisa de remendo');
  p.hp = 3;
  assert.equal(g.buy(cure()), true);
  assert.equal(p.hp, p.hpMax);
  const relic = stock.find((o) => o.kind === 'relic');
  assert.equal(g.buy(stock.indexOf(relic)), true);
  assert.deepEqual(p.relics, [relic.relic]);
  assert.equal(g.buy(99), false);

  g.dismiss();
  assert.equal(g.pending.length, 0);
  const left = stock.length;
  g.move(1, 0);
  assert.equal(g.shop.stock.length, left, 'o que foi vendido não volta');
  assert.equal(first(g, 'mascate').hp, MONSTERS.mascate.hp);
});

// ---------------------------------------------------------------------------
// Descer e terminar

test('só se desce pela descida, e o Capitão não deixa ninguém desembarcar', () => {
  const g = Game.create('descer');
  assert.equal(g.descend(), false);
  assert.ok(said(g, /Não há descida aqui/));
  [g.player.x, g.player.y] = g.exit;
  const turn = g.turn;
  assert.equal(g.descend(), true);
  assert.deepEqual([g.depth, g.turn, g.stats.maxDepth], [2, turn, 2]);
  assert.ok(said(g, /Costa Velha, 8 braças/));
  assert.equal(g.monsters.filter((m) => m.kind === 'mascate').length, 1);

  g.enterLevel(6);
  [g.player.x, g.player.y] = g.exit;
  assert.equal(g.descend(), false);
  assert.ok(said(g, /Capitão Seco não deixa/));
  g.flags.capitaoDead = true;
  assert.equal(g.descend(), true);
  assert.equal(g.depth, 7);
  assert.equal(g.biome, BIOMES.recife);
});

test('no Ralo, o farol só responde depois do Guarda-Marés, e a escolha encerra a descida', () => {
  for (const ending of ['acender', 'apagar']) {
    const g = Game.create(`final-${ending}`);
    g.enterLevel(10);
    assert.equal(g.exit, null);
    const [cx, cy] = g.center;
    assert.equal(g.tileAt(cx, cy), T.BEACON);
    assert.ok(g.monsters.some((m) => m.kind === 'guarda'));
    g.monsters = [];
    g.player.x = cx;
    g.player.y = cy + 1;
    assert.equal(g.move(0, -1), false);
    assert.ok(said(g, /Guarda-Marés está entre você e o farol/));
    assert.equal(g.pending.length, 0);

    g.flags.guardaDead = true;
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

// ---------------------------------------------------------------------------
// Piloto automático

test('explorar no automático vê o nível inteiro sem pisar em nada que machuque', () => {
  for (const [seed, depth] of [['explorar-1', 1], ['explorar-2', 3], ['explorar-3', 5], ['explorar-4', 7]]) {
    const g = Game.create(seed);
    g.enterLevel(depth);
    g.monsters = [];
    const { map, player: p } = g;
    const safe = (i) => TILES[map.tiles[i]].pass && !isHazard(map.tiles[i]);
    const reach = distanceField(map.w, map.h, [p.y * map.w + p.x], safe);
    let steps = 0;
    for (;;) {
      const step = exploreStep(g);
      if (step.done) break;
      assert.equal(g.move(step.dir[0], step.dir[1]), true, `${seed}: passo recusado`);
      assert.ok(!isHazard(g.tileAt(p.x, p.y)), `${seed}: pisou em perigo`);
      assert.equal(g.depth, depth);
      while (g.pending.length) {
        if (g.pending[0].type === 'levelup') g.choosePerk(0);
        else g.dismiss();
      }
      markSeenHere(g);
      assert.ok(++steps < 6000, `${seed}: o piloto não termina`);
    }
    for (let i = 0; i < reach.length; i++) {
      if (reach[i] >= 0) assert.equal(map.explored[i], 1, `${seed}: (${i % map.w},${(i / map.w) | 0}) ficou por ver`);
    }
    assert.ok(travelStep(g, g.exit[0], g.exit[1]) || (p.x === g.exit[0] && p.y === g.exit[1]), `${seed}: sem caminho até a descida`);
    assert.equal(g.over, null);
  }
});

test('o piloto lembra onde o Mascate está, mesmo sem vê-lo', () => {
  const g = arena(['##############################', '#@...........M...............#', '##############################'], { M: ['mascate', 'idle'] });
  const p = g.player;
  assert.equal(g.isVisible(13, 1), false, 'longe demais para ver');
  assert.ok(exploreStep(g).dir, 'ainda sem conhecer o Mascate, o corredor parece livre');
  // Chega perto o bastante para vê-lo e volta.
  p.x = 8;
  g.computeFov();
  assert.equal(first(g, 'mascate').seen, true);
  p.x = 1;
  g.computeFov();
  assert.equal(g.isVisible(13, 1), false);
  assert.equal(g.map.explored[1 * g.map.w + 16], 1);
  // O resto do corredor fica atrás dele: não há por onde ir, e o piloto não fica indo e voltando.
  assert.deepEqual(exploreStep(g), { done: true });
  assert.equal(travelStep(g, 16, 1), null);
  assert.deepEqual(travelStep(g, 13, 1), [1, 0], 'até ele, dá para ir');
});

test('cercado de anêmonas, o piloto sai pela diagonal livre sem pisar em nenhuma', () => {
  // Uma sereia pode arrastar você para um canto assim: só a diagonal de baixo está livre.
  const g = arena([
    '##########',
    '#...^^^..#',
    '#...^@#..#',
    '#....^#..#',
    '#........#',
    '##########',
  ]);
  const p = g.player;
  assert.equal(g.walkable(4, 3, -1, 1), true, 'o jogo deixa passar entre duas anêmonas');
  assert.deepEqual(travelStep(g, 1, 4), [-1, 1]);
  assert.equal(hazardInTheWay(g, 1, 4), false);
  // A sala já está toda à vista; o achado do outro lado dá ao piloto um motivo para sair.
  g.items.push({ kind: 'sal', x: 1, y: 1, qty: 3 });
  assert.deepEqual(exploreStep(g), { dir: [-1, 1] });
  const hp = p.hp;
  for (let steps = 0; steps < 20; steps++) {
    const step = exploreStep(g);
    if (step.done) break;
    assert.equal(g.move(step.dir[0], step.dir[1]), true);
    assert.ok(!isHazard(g.tileAt(p.x, p.y)), `pisou em (${p.x},${p.y})`);
  }
  assert.equal(p.hp, hp);
  assert.equal(g.items.length, 0, 'chegou ao achado');
});

test('sem saída seca, o piloto não atravessa o que machuca: ele avisa, e a decisão é sua', () => {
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
  g.items.push({ kind: 'sal', x: 9, y: 4, qty: 3 });
  assert.deepEqual(exploreStep(g), { done: true });
  assert.equal(travelStep(g, 9, 4), null);
  assert.equal(hazardInTheWay(g), true, 'o achado fica depois das anêmonas');
  assert.equal(hazardInTheWay(g, 9, 4), true);
  assert.equal(hazardInTheWay(g, 0, 0), false, 'parede não é destino');
  // Pedir para ir até a anêmona ao lado é uma decisão sua, e o piloto obedece.
  assert.deepEqual(travelStep(g, 6, 2), [1, 0]);
  assert.equal(hazardInTheWay(g, 6, 2), false);
  const hp = p.hp;
  assert.equal(g.move(1, 0), true);
  assert.equal(p.hp, hp - 2);
  // Com um pé fora do cerco, o piloto volta a andar sozinho, e por chão seco.
  const step = exploreStep(g);
  assert.ok(step.dir);
  assert.equal(g.move(step.dir[0], step.dir[1]), true);
  assert.ok(!isHazard(g.tileAt(p.x, p.y)));
  assert.equal(hazardInTheWay(g), false);

  // Sala toda vista, nada a buscar: não há aviso a dar, com ou sem anêmonas em volta.
  const quiet = arena(rows);
  assert.deepEqual(exploreStep(quiet), { done: true });
  assert.equal(hazardInTheWay(quiet), false);
  // Uma criatura parada no corredor não é "algo que machuca": o aviso é outro.
  const blocked = arena(['##########', '#@..e....#', '##########'], { e: ['escafandrista', 'sleep'] });
  blocked.items.push({ kind: 'sal', x: 8, y: 1, qty: 3 });
  assert.equal(travelStep(blocked, 8, 1), null);
  assert.equal(hazardInTheWay(blocked, 8, 1), false);
  assert.equal(hazardInTheWay(blocked), false);
});

test('cercado pelo que machuca, o bot atravessa pelo trecho mais curto em vez de ficar parado', async () => {
  const { botTurn } = await import('../tools/botplayer.mjs');
  const g = arena([
    '############',
    '#...^^^....#',
    '#...^@^^^..#',
    '#...^^^....#',
    '#..........#',
    '############',
  ]);
  g.items.push({ kind: 'sal', x: 9, y: 4, qty: 3 });
  const memo = {};
  for (let i = 0; i < 30 && g.items.length; i++) assert.equal(botTurn(g, memo), true, `parou na ação ${i}`);
  assert.equal(g.items.length, 0, 'o bot foi buscar o achado');
  const burns = g.messages.filter((m) => /anêmonas-urtiga/.test(m.text)).length;
  assert.equal(burns, 1, 'por baixo se pisa em uma anêmona só; pela direita seriam três');
  assert.equal(g.over, null);
});
