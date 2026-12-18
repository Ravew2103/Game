// Mapas de distância por busca em largura (8 direções, custo uniforme).
// Regra de movimento: não se passa na diagonal entre dois obstáculos.

const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
/** Ortogonais primeiro: os caminhos ficam mais naturais. */
const ORDER = [0, 2, 4, 6, 1, 3, 5, 7];

/**
 * Distância em passos de cada casa até a origem mais próxima; -1 = inalcançável.
 * As origens entram com distância 0 mesmo que não sejam transitáveis.
 * @param {number[]} sources índices das casas de origem
 * @param {(idx:number) => boolean} pass a casa pode ser atravessada?
 * @param {number} [limit] distância máxima a calcular
 * @param {(idx:number) => boolean} [open] a casa deixa passar na diagonal rente a ela?
 *   Por omissão vale o mesmo que `pass`. Quem evita casas por escolha, e não por serem
 *   parede, diz aqui o que é obstáculo de verdade.
 */
export function distanceField(w, h, sources, pass, limit = 32000, open = pass) {
  const dist = new Int16Array(w * h).fill(-1);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  for (const s of sources) {
    if (dist[s] === -1) {
      dist[s] = 0;
      queue[tail++] = s;
    }
  }
  while (head < tail) {
    const cur = queue[head++];
    const d = dist[cur];
    if (d >= limit) continue;
    const cx = cur % w;
    const cy = (cur / w) | 0;
    for (let i = 0; i < 8; i++) {
      const nx = cx + DX[i];
      const ny = cy + DY[i];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (dist[ni] !== -1 || !pass(ni)) continue;
      if (DX[i] !== 0 && DY[i] !== 0 && !open(cy * w + nx) && !open(ny * w + cx)) continue;
      dist[ni] = d + 1;
      queue[tail++] = ni;
    }
  }
  return dist;
}

/**
 * Melhor passo a partir de (x, y) descendo o mapa de distâncias.
 * Só devolve um passo que realmente aproxima da origem.
 * @param {(nx:number, ny:number, dx:number, dy:number) => boolean} canStep
 * @param {{float:() => number}} [rng] quando informado, desempata ao acaso
 * @returns {[number, number] | null} direção [dx, dy]
 */
export function stepDown(dist, w, h, x, y, canStep, rng) {
  const here = dist[y * w + x];
  let bestD = here < 0 ? 32767 : here;
  let best = null;
  let ties = 0;
  for (let i = 0; i < 8; i++) {
    const k = ORDER[i];
    const nx = x + DX[k];
    const ny = y + DY[k];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const d = dist[ny * w + nx];
    if (d < 0 || d > bestD) continue;
    if (d === bestD && best === null) continue; // igual à casa atual: não é avanço
    if (!canStep(nx, ny, DX[k], DY[k])) continue;
    if (d < bestD) {
      bestD = d;
      best = [DX[k], DY[k]];
      ties = 1;
    } else if (rng) {
      ties++;
      if (rng.float() < 1 / ties) best = [DX[k], DY[k]];
    }
  }
  return best;
}

/** Passo que mais afasta da origem do mapa de distâncias (fugir ou manter distância). */
export function stepUp(dist, w, h, x, y, canStep) {
  let best = null;
  let bestD = dist[y * w + x];
  for (let i = 0; i < 8; i++) {
    const k = ORDER[i];
    const nx = x + DX[k];
    const ny = y + DY[k];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const d = dist[ny * w + nx];
    if (d <= bestD) continue;
    if (!canStep(nx, ny, DX[k], DY[k])) continue;
    bestD = d;
    best = [DX[k], DY[k]];
  }
  return best;
}
