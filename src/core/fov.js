// Campo de visão por shadowcasting recursivo (oito octantes) e linha de visão.
import { line } from './grid.js';

const MULT = [
  [1, 0, 0, -1, -1, 0, 0, 1],
  [0, 1, -1, 0, 0, -1, 1, 0],
  [0, 1, 1, 0, 0, -1, -1, 0],
  [1, 0, 0, 1, -1, 0, 0, -1],
];

/**
 * Marca em `out` (Uint8Array w*h) as casas visíveis a partir de (ox, oy).
 * @param {(x:number, y:number) => boolean} opaque casa bloqueia a visão?
 */
export function computeFov(w, h, ox, oy, radius, opaque, out) {
  out.fill(0);
  if (ox < 0 || oy < 0 || ox >= w || oy >= h) return out;
  out[oy * w + ox] = 1;
  const limit = (radius + 0.5) * (radius + 0.5);

  const cast = (row, start, end, xx, xy, yx, yy) => {
    if (start < end) return;
    let newStart = 0;
    for (let j = row; j <= radius; j++) {
      let blocked = false;
      for (let dx = -j, dy = -j; dx <= 0; dx++) {
        const x = ox + dx * xx + dy * xy;
        const y = oy + dx * yx + dy * yy;
        const lSlope = (dx - 0.5) / (dy + 0.5);
        const rSlope = (dx + 0.5) / (dy - 0.5);
        if (start < rSlope) continue;
        if (end > lSlope) break;
        const inside = x >= 0 && y >= 0 && x < w && y < h;
        if (inside && dx * dx + dy * dy <= limit) out[y * w + x] = 1;
        const wall = !inside || opaque(x, y);
        if (blocked) {
          if (wall) {
            newStart = rSlope;
          } else {
            blocked = false;
            start = newStart;
          }
        } else if (wall && j < radius) {
          blocked = true;
          cast(j + 1, start, lSlope, xx, xy, yx, yy);
          newStart = rSlope;
        }
      }
      if (blocked) break;
    }
  };

  for (let oct = 0; oct < 8; oct++) {
    cast(1, 1.0, 0.0, MULT[0][oct], MULT[1][oct], MULT[2][oct], MULT[3][oct]);
  }
  return out;
}

function clearPath(x0, y0, x1, y1, opaque) {
  const pts = line(x0, y0, x1, y1);
  for (let i = 0; i < pts.length - 1; i++) {
    if (opaque(pts[i][0], pts[i][1])) return false;
  }
  return true;
}

/** Linha de visão simétrica: vale se a linha estiver livre em qualquer um dos sentidos. */
export function hasLos(x0, y0, x1, y1, opaque) {
  return clearPath(x0, y0, x1, y1, opaque) || clearPath(x1, y1, x0, y0, opaque);
}
