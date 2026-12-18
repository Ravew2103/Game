// Piloto automático: viajar até uma casa e explorar sozinho.
// Só usa o que você já viu, evita o que machuca e nunca ataca.
import { distanceField, stepDown } from '../core/path.js';
import { TILES, isHazard } from '../data/tiles.js';
import { MONSTERS } from '../data/monsters.js';

/** Casas conhecidas por onde o piloto aceita passar. */
function knownSafe(game) {
  const { tiles, explored } = game.map;
  return (i) => explored[i] === 1 && TILES[tiles[i]].pass && !isHazard(tiles[i]);
}

/**
 * Casas ocupadas por criaturas que você está vendo: o piloto dá a volta.
 * Quem não sai do lugar nem ataca (o Mascate) fica na memória depois de visto;
 * sem isso, o caminho mudaria conforme ele entra e sai da vista.
 */
function occupied(game) {
  const { map } = game;
  const set = new Set();
  for (const m of game.monsters) {
    const i = m.y * map.w + m.x;
    if (!game.revealed(m)) continue;
    const def = MONSTERS[m.kind];
    if (map.visible[i] || (m.seen && def.neutral && def.stationary)) set.add(i);
  }
  return set;
}

/** Um passo na direção de `target` (índice da casa), ou null se não houver caminho. */
function stepTo(game, target) {
  const { map, player: p } = game;
  const here = p.y * map.w + p.x;
  if (here === target) return null;
  const safe = knownSafe(game);
  const taken = occupied(game);
  const field = distanceField(map.w, map.h, [target], (i) => i === here || (safe(i) && !taken.has(i)));
  if (field[here] < 0) return null;
  return stepDown(field, map.w, map.h, p.x, p.y, (x, y, dx, dy) => {
    const i = y * map.w + x;
    if (!game.walkable(x, y, dx, dy) || taken.has(i)) return false;
    return i === target || !isHazard(map.tiles[i]);
  });
}

/**
 * Próximo passo de uma viagem até (tx, ty).
 * @returns {[number, number] | null} direção, ou null se chegou ou não há caminho
 */
export function travelStep(game, tx, ty) {
  return stepTo(game, ty * game.map.w + tx);
}

/** A casa tem algum vizinho que você ainda não viu? */
function isFrontier(map, i) {
  const x = i % map.w;
  const y = (i / map.w) | 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      if (!map.explored[ny * map.w + nx]) return true;
    }
  }
  return false;
}

/**
 * Próximo passo da exploração: vai ao achado ou ao trecho desconhecido mais próximo.
 * @returns {{dir:[number, number]} | {done:true}}
 */
export function exploreStep(game) {
  const { map, player: p } = game;
  const here = p.y * map.w + p.x;
  const safe = knownSafe(game);
  const taken = occupied(game);
  const field = distanceField(map.w, map.h, [here], (i) => safe(i) && !taken.has(i));

  let best = -1;
  let bestScore = Infinity;
  const consider = (i, score) => {
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  };

  // Achados à vista valem um pequeno desvio.
  for (const it of game.items) {
    const i = it.y * map.w + it.x;
    if (!map.explored[i] || field[i] <= 0 || it.skip) continue;
    consider(i, field[i] - 3);
  }
  // As iscas do peixe-lanterna enganam o piloto tanto quanto enganam você.
  for (const m of game.monsters) {
    const i = m.y * map.w + m.x;
    if (m.state !== 'mimic' || game.revealed(m) || !map.explored[i]) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = i + dy * map.w + dx;
        if (field[n] > 0) consider(n, field[n] - 2);
      }
    }
  }
  for (let i = 0; i < field.length; i++) {
    if (field[i] > 0 && field[i] < bestScore && isFrontier(map, i)) consider(i, field[i]);
  }

  if (best < 0) return { done: true };
  const dir = stepTo(game, best);
  return dir ? { dir } : { done: true };
}

/** Marca os equipamentos sob os seus pés como já vistos, para o piloto não voltar a eles. */
export function markSeenHere(game) {
  const { player: p } = game;
  for (const it of game.itemsAt(p.x, p.y)) it.skip = true;
}
