// Geometria da grade: direções, distâncias e linhas.

/** Oito direções, em sentido horário a partir do norte. */
export const DIRS8 = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
];
export const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Distância em passos (um passo diagonal vale um). */
export function cheb(x0, y0, x1, y1) {
  return Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
}

export function euclid(x0, y0, x1, y1) {
  return Math.hypot(x1 - x0, y1 - y0);
}

export function sign(n) {
  return n > 0 ? 1 : n < 0 ? -1 : 0;
}

export function clamp(n, min, max) {
  return n < min ? min : n > max ? max : n;
}

/**
 * Linha de Bresenham de (x0,y0) até (x1,y1).
 * Devolve os pontos depois da origem, incluindo o destino.
 */
export function line(x0, y0, x1, y1) {
  const pts = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  while (x !== x1 || y !== y1) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Linha que passa pelo alvo e continua na mesma direção até `length` passos.
 * Serve para balas que seguem adiante depois do alvo.
 */
export function lineThrough(x0, y0, x1, y1, length) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const span = Math.max(Math.abs(dx), Math.abs(dy));
  if (span === 0) return [];
  const k = Math.ceil(length / span);
  return line(x0, y0, x0 + dx * k, y0 + dy * k).slice(0, length);
}
