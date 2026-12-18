// Povoa um nível recém-gerado com criaturas e achados.
// Usa o gerador aleatório do próprio nível: mesma semente, mesmo conteúdo.
import { cheb } from '../core/grid.js';
import { distanceField } from '../core/path.js';
import { T, TILES, isHazard } from '../data/tiles.js';
import { MONSTERS, SPAWNS, groupCount } from '../data/monsters.js';
import { ITEMS, EQUIPMENT, lootTable } from '../data/items.js';
import { RELICS } from '../data/perks.js';
import { DEPTHS, MAX_DEPTH } from '../data/biomes.js';

/**
 * @returns {{monsters: {kind:string, x:number, y:number, state:string}[],
 *            items: {kind:string, x:number, y:number, qty:number}[]}}
 */
export function populate(level) {
  const { w, h, tiles, reach, rng, depth } = level;
  const info = DEPTHS[depth];
  const at = (i) => [i % w, (i / w) | 0];
  const used = new Set([level.start[1] * w + level.start[0]]);
  if (level.exit) used.add(level.exit[1] * w + level.exit[0]);

  const spots = [];
  for (let i = 0; i < w * h; i++) if (tiles[i] === T.FLOOR && reach[i] >= 0) spots.push(i);
  rng.shuffle(spots);

  const take = (ok) => {
    for (const i of spots) {
      if (used.has(i) || (ok && !ok(i))) continue;
      used.add(i);
      return i;
    }
    return -1;
  };
  const takeNear = (origin, radius) => {
    const [ox, oy] = at(origin);
    return take((i) => cheb(i % w, (i / w) | 0, ox, oy) <= radius);
  };
  const inRoom = (r, i) => {
    const [x, y] = at(i);
    return r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  };

  // --- Criaturas -----------------------------------------------------------
  const monsters = [];
  const add = (kind, i, state) => {
    const [x, y] = at(i);
    monsters.push({ kind, x, y, state });
  };
  const firstState = (def) => {
    if (def.special === 'burrow') return 'hidden';
    if (def.special === 'mimic') return 'mimic';
    return rng.chance(def.asleep) ? 'sleep' : 'wander';
  };
  const clings = (i) => [i - 1, i + 1, i - w, i + w].some((n) => tiles[n] === T.WALL || tiles[n] === T.BEDROCK);

  const table = SPAWNS[depth];
  const groups = table.length ? groupCount(depth) - (info.boss ? 2 : 0) : 0;
  for (let g = 0; g < groups; g++) {
    const [kind] = rng.weighted(table, (e) => e[1]);
    const def = MONSTERS[kind];
    const anchor = take(
      (i) => reach[i] >= 10 && (kind !== 'craca' || clings(i)) && !inRoom(level.bossRoom, i),
    );
    if (anchor < 0) continue;
    const state = firstState(def);
    add(kind, anchor, state);
    const extra = def.group ? rng.roll(def.group) - 1 : 0;
    for (let k = 0; k < extra; k++) {
      const i = takeNear(anchor, 2);
      if (i >= 0) add(kind, i, state);
    }
  }

  if (level.bossAt) {
    const bi = level.bossAt[1] * w + level.bossAt[0];
    used.add(bi);
    add(info.boss, bi, 'wait');
    if (info.boss === 'capitao') {
      for (const kind of ['afogado', 'pistoleiro']) {
        const i = take((s) => inRoom(level.bossRoom, s) && cheb(s % w, (s / w) | 0, level.bossAt[0], level.bossAt[1]) >= 2);
        if (i >= 0) add(kind, i, 'sleep');
      }
    }
  }

  // O Mascate fica perto da entrada, num ponto em que não tranque o caminho.
  if (info.shop) {
    const roomy = (i) => {
      let free = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (TILES[tiles[i + dy * w + dx]].pass) free++;
      }
      return free >= 8;
    };
    // Ele não sai do lugar: não pode tapar a passagem segura para canto nenhum do nível.
    let reachable = 0;
    for (let n = 0; n < reach.length; n++) if (reach[n] >= 0) reachable++;
    const keepsPath = (i) => {
      const pass = (n) => n !== i && TILES[tiles[n]].pass && !isHazard(tiles[n]);
      const field = distanceField(w, h, [level.start[1] * w + level.start[0]], pass);
      let still = 0;
      for (let n = 0; n < field.length; n++) if (field[n] >= 0) still++;
      return still >= reachable - 1;
    };
    let i = take((s) => reach[s] >= 4 && reach[s] <= 14 && roomy(s) && keepsPath(s));
    if (i < 0) i = take((s) => roomy(s) && keepsPath(s));
    if (i >= 0) add('mascate', i, 'idle');
  }

  // --- Achados -------------------------------------------------------------
  const items = [];
  const drop = (kind, qty = 1, extra = {}) => {
    const i = take();
    if (i < 0) return;
    const [x, y] = at(i);
    const item = { kind, x, y, qty, ...extra };
    if (ITEMS[kind] && ITEMS[kind].type === 'gun') item.loaded = ITEMS[kind].cap;
    items.push(item);
  };

  if (depth === MAX_DEPTH) {
    // Suprimentos espalhados pela arena para a última luta.
    for (let k = 0; k < 3; k++) drop('chumbo', 8);
    drop('emplastro');
    drop('emplastro');
    drop('oleo');
    return { monsters, items };
  }

  drop('garrafa', 1, { n: depth - 1 });
  drop('chumbo', rng.int(5, 8));
  if (depth >= 4) drop('oleo');
  if (depth === 3) drop(rng.pick(['garrucha', 'arpao']));

  const loot = lootTable(depth);
  const count = 7 + rng.int(0, 3);
  for (let k = 0; k < count; k++) {
    const [category] = rng.weighted(loot, (e) => e[1]);
    if (category === 'chumbo') {
      drop('chumbo', rng.int(4, 7));
    } else if (category === 'sal') {
      drop('sal', rng.int(4, 9) + depth);
    } else if (category === 'equip') {
      const pool = EQUIPMENT.filter((id) => ITEMS[id].minDepth <= depth);
      if (pool.length) drop(rng.pick(pool));
    } else if (category === 'relic') {
      drop('relic', 1, { relic: rng.pick(Object.keys(RELICS)) });
    } else {
      drop(category);
    }
  }
  return { monsters, items };
}
