// Grid geometry: directions, distances and lines.

/** Eight directions, clockwise from north. */
export const DIRS8 = [
  [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
];
export const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Distance in steps (a diagonal step counts as one). */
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
 * Bresenham line from (x0,y0) to (x1,y1).
 * Returns the points after the origin, including the destination.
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
 * A line that passes through the target and carries on the same way for up to `length` steps.
 * For bullets that keep going past what they were aimed at.
 */
export function lineThrough(x0, y0, x1, y1, length) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const span = Math.max(Math.abs(dx), Math.abs(dy));
  if (span === 0) return [];
  const k = Math.ceil(length / span);
  return line(x0, y0, x0 + dx * k, y0 + dy * k).slice(0, length);
}
