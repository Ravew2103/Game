// As tabelas de conteúdo: tudo o que uma aponta precisa existir na outra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, DEPTHS, MAX_DEPTH, LAMP_RADIUS, biomeOf } from '../src/data/biomes.js';
import { MONSTERS, SPAWNS, groupCount, the, The, a } from '../src/data/monsters.js';
import { ITEMS, BELT, EQUIPMENT, PRICES, lootTable, itemLabel } from '../src/data/items.js';
import { PERKS, RELICS, xpToNext } from '../src/data/perks.js';
import { BOTTLES, ENDINGS, INTRO, HELP, BOSS_LINES, randomName } from '../src/data/lore.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { RNG } from '../src/core/rng.js';

const text = (v) => typeof v === 'string' && v.trim().length > 0;
/** A fonte do jogo é um recorte latino: os caracteres do mapa ficam no ASCII que se imprime. */
const printable = (g) => typeof g === 'string' && g.length === 1 && g.charCodeAt(0) >= 32 && g.charCodeAt(0) <= 126;

test('a descida tem dez níveis, cada um num bioma conhecido e mais fundo que o anterior', () => {
  assert.equal(MAX_DEPTH, 10);
  assert.equal(DEPTHS.length, MAX_DEPTH + 1);
  assert.equal(DEPTHS[0], null);
  let last = 0;
  for (let d = 1; d <= MAX_DEPTH; d++) {
    const info = DEPTHS[d];
    assert.ok(BIOMES[info.biome], `bioma da descida ${d}`);
    assert.equal(biomeOf(d), BIOMES[info.biome]);
    assert.ok(info.fathoms > last, `braças da descida ${d}`);
    last = info.fathoms;
    if (info.boss) assert.ok(MONSTERS[info.boss] && MONSTERS[info.boss].boss, `chefe da descida ${d}`);
  }
  assert.equal(DEPTHS[MAX_DEPTH].boss, 'guarda');
  assert.ok(!DEPTHS[MAX_DEPTH].shop, 'não há Mascate na última luta');
});

test('cada bioma tem nome, texto de chegada, luz e cores', () => {
  for (const [id, b] of Object.entries(BIOMES)) {
    assert.ok(text(b.name) && text(b.intro), id);
    assert.ok(Number.isInteger(b.ambient) && b.ambient >= 1, `${id}: luz ambiente`);
    assert.ok(b.floorGlyphs.length > 0 && b.floorGlyphs.every(printable), `${id}: chão`);
    for (const key of ['wall', 'floor', 'sky']) assert.match(b.colors[key], /^#[0-9a-f]{6}$/, `${id}: cor ${key}`);
  }
  // O lampião precisa fazer diferença onde é escuro e não gastar óleo onde há luz.
  assert.ok(BIOMES.costa.ambient + 1 >= LAMP_RADIUS);
  assert.ok(BIOMES.fossa.ambient + 1 < LAMP_RADIUS);
});

test('as criaturas têm ficha completa', () => {
  for (const [kind, def] of Object.entries(MONSTERS)) {
    assert.ok(text(def.name) && text(def.desc), kind);
    assert.ok(def.art === 'o' || def.art === 'a', `${kind}: artigo`);
    assert.ok(printable(def.glyph) && def.glyph !== ' ', `${kind}: caractere`);
    assert.match(def.color, /^#[0-9a-f]{6}$/, `${kind}: cor`);
    assert.ok(def.hp > 0, `${kind}: vida`);
    assert.ok(Array.isArray(def.dmg) && def.dmg[0] <= def.dmg[1], `${kind}: dano`);
    for (const field of ['speed', 'acc', 'def', 'armor', 'sight', 'xp']) {
      assert.ok(Number.isFinite(def[field]) && def[field] >= 0, `${kind}: ${field}`);
    }
    if (def.ranged) {
      assert.ok(def.ranged.range > 1 && def.ranged.dmg[0] <= def.ranged.dmg[1] && text(def.ranged.verb), `${kind}: ataque à distância`);
    }
    if (def.group) assert.ok(def.group[0] >= 1 && def.group[0] <= def.group[1], `${kind}: bando`);
  }
  assert.equal(the('rato'), 'o rato-de-porão');
  assert.equal(The('gaivota'), 'A gaivota-carniceira');
  assert.equal(a('gaivota'), 'uma gaivota-carniceira');
  assert.equal(a('capitao'), the('capitao'), 'chefe leva artigo definido');
});

test('quem aparece em cada descida existe, e ninguém fica de fora', () => {
  const used = new Set(['capitao', 'guarda', 'mascate']);
  for (let d = 1; d <= MAX_DEPTH; d++) {
    assert.ok(Array.isArray(SPAWNS[d]), `tabela da descida ${d}`);
    for (const [kind, weight] of SPAWNS[d]) {
      assert.ok(MONSTERS[kind], `${kind} (descida ${d})`);
      assert.ok(!MONSTERS[kind].boss && !MONSTERS[kind].neutral, `${kind} não entra por sorteio`);
      assert.ok(weight > 0);
      used.add(kind);
    }
    assert.ok(groupCount(d) >= 5);
  }
  assert.deepEqual(Object.keys(MONSTERS).filter((k) => !used.has(k)), [], 'criatura que nunca aparece');
});

test('os itens têm ficha completa e o cinto bate com as teclas', () => {
  for (const [kind, def] of Object.entries(ITEMS)) {
    assert.ok(text(def.name) && text(def.desc), kind);
    assert.ok(printable(def.glyph) && def.glyph !== ' ', `${kind}: caractere`);
    assert.match(def.color, /^#[0-9a-f]{6}$/, `${kind}: cor`);
  }
  assert.equal(BELT.length, 5);
  BELT.forEach((kind, i) => {
    assert.equal(ITEMS[kind].type, 'use', kind);
    assert.equal(ITEMS[kind].slot, i + 1, `${kind}: tecla`);
    assert.ok(text(ITEMS[kind].short), `${kind}: nome curto`);
  });
  for (const kind of EQUIPMENT) {
    const def = ITEMS[kind];
    assert.ok(text(def.short), `${kind}: nome curto`);
    assert.ok(def.price > 0 && Number.isInteger(def.minDepth), `${kind}: preço e descida mínima`);
    if (def.type === 'gun') {
      assert.ok(def.cap >= 1 && def.reload >= 1 && def.range >= 2 && def.noise > 0, `${kind}: arma de fogo`);
      assert.ok(def.dmg[0] <= def.dmg[1] && def.acc > 0 && def.falloff >= 0, `${kind}: mira e dano`);
    } else if (def.type === 'melee') {
      assert.ok(def.dmg[0] <= def.dmg[1], `${kind}: dano`);
    } else {
      assert.ok(def.armor >= 1, `${kind}: proteção`);
    }
  }
  assert.ok(ITEMS.revolver.fan, 'o leque é do revólver');
  assert.equal(itemLabel('chumbo', 7), '7 de chumbo');
  assert.equal(itemLabel('oleo'), 'lata de óleo');
});

test('o que cai no chão e o que o Mascate vende existem', () => {
  const special = new Set(['equip', 'relic']);
  for (let d = 1; d < MAX_DEPTH; d++) {
    for (const [category, weight] of lootTable(d)) {
      assert.ok(special.has(category) || ITEMS[category], `${category} (descida ${d})`);
      assert.ok(weight >= 0);
    }
    assert.ok(EQUIPMENT.some((k) => ITEMS[k].minDepth <= Math.max(2, d)), `equipamento disponível na descida ${d}`);
  }
  for (const [kind, price] of Object.entries(PRICES)) {
    assert.ok(kind === 'relic' || kind === 'cura' || ITEMS[kind], kind);
    assert.ok(price > 0);
  }
});

test('perícias e relíquias têm nome e explicação; a experiência pede cada vez mais', () => {
  for (const [id, def] of [...Object.entries(PERKS), ...Object.entries(RELICS)]) {
    assert.ok(text(def.name) && text(def.desc), id);
  }
  assert.ok(Object.keys(PERKS).length >= 12);
  for (let level = 1; level < 30; level++) assert.ok(xpToNext(level + 1) > xpToNext(level));
});

test('as garrafas, os finais e a ajuda estão escritos', () => {
  assert.equal(BOTTLES.length, MAX_DEPTH - 1, 'uma garrafa por nível com descida');
  for (const b of BOTTLES) assert.ok(text(b.title) && text(b.text) && text(b.sign));
  assert.equal(new Set(BOTTLES.map((b) => b.title)).size, BOTTLES.length);
  assert.ok(text(ENDINGS.prompt));
  assert.deepEqual(ENDINGS.options.map((o) => o.id), ['acender', 'apagar']);
  for (const { id, label, hint } of ENDINGS.options) {
    assert.ok(text(label) && text(hint));
    assert.ok(text(ENDINGS[id].title) && ENDINGS[id].text.length >= 2 && ENDINGS[id].text.every(text), id);
  }
  assert.ok(INTRO.length >= 2 && INTRO.every(text));
  assert.ok(HELP.length >= 3);
  for (const section of HELP) assert.ok(text(section.title) && section.lines.length > 0 && section.lines.every(text));
  for (const line of Object.values(BOSS_LINES)) assert.ok(text(line));
  const rng = new RNG('nomes');
  for (let i = 0; i < 20; i++) assert.match(randomName(rng), /^\S+ \S+/);
});

test('os terrenos são coerentes', () => {
  assert.equal(TILES.length, Object.keys(T).length);
  for (const [name, id] of Object.entries(T)) {
    const def = TILES[id];
    assert.ok(def && text(def.name), name);
    assert.ok(printable(def.glyph), `${name}: caractere`);
    if (isHazard(id)) assert.ok(def.pass, `${name}: perigo só existe onde se pisa`);
  }
  assert.ok(!TILES[T.WALL].pass && !TILES[T.WALL].clear && TILES[T.WALL].solid);
  assert.ok(TILES[T.FLOOR].pass && TILES[T.FLOOR].clear && !TILES[T.FLOOR].solid);
  assert.ok(TILES[T.KELP].pass && !TILES[T.KELP].clear && !TILES[T.KELP].solid, 'a alga esconde, mas não para bala');
  assert.ok(!TILES[T.CHASM].pass && TILES[T.CHASM].clear, 'o abismo se vê, não se pisa');
  assert.ok(!TILES[T.BARREL].pass && !TILES[T.BARREL].solid, 'o barril barra o passo, não a bala');
});
