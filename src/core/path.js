// Distance maps by breadth-first search (8 directions, uniform cost).
// Movement rule: no slipping diagonally between two obstacles.

const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
/** Orthogonals first: the paths come out more natural. */
const ORDER = [0, 2, 4, 6, 1, 3, 5, 7];

/**
 * Distance in steps from every square to the nearest source; -1 = unreachable.
 * Sources get distance 0 even when they cannot be walked on.
 * @param {number[]} sources indices of the source squares
 * @param {(idx:number) => boolean} pass can the square be crossed?
 * @param {number} [limit] farthest distance worth computing
 * @param {(idx:number) => boolean} [open] does the square let you slip past it diagonally?
 *   Defaults to `pass`. A walker that avoids squares by choice, not because they are
 *   walls, says here what really is an obstacle.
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
 * Best step from (x, y) going down the distance map.
 * Only returns a step that really gets closer to the source.
 * @param {(nx:number, ny:number, dx:number, dy:number) => boolean} canStep
 * @param {{float:() => number}} [rng] when given, breaks ties at random
 * @returns {[number, number] | null} direction [dx, dy]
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
    if (d === bestD && best === null) continue; // same as the current square: no progress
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

/** The step that gets farthest from the source of the distance map (to flee or keep a distance). */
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
