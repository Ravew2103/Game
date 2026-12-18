// The interface's colours, and sums with colours (everything as [r, g, b], 0 to 255).

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mixes `a` with `b`: t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export function scale(a, k) {
  return [a[0] * k, a[1] * k, a[2] * k];
}

const cssCache = new Map();

/** `[r, g, b]` as CSS text. Colours repeat a great deal from frame to frame: keep the ones already built. */
export function css(c) {
  const r = c[0] < 0 ? 0 : c[0] > 255 ? 255 : c[0] | 0;
  const g = c[1] < 0 ? 0 : c[1] > 255 ? 255 : c[1] | 0;
  const b = c[2] < 0 ? 0 : c[2] > 255 ? 255 : c[2] | 0;
  const key = (r << 16) | (g << 8) | b;
  let text = cssCache.get(key);
  if (!text) {
    if (cssCache.size > 6000) cssCache.clear();
    text = `rgb(${r},${g},${b})`;
    cssCache.set(key, text);
  }
  return text;
}

/** The base colours of the game screen. The same ones are in styles/main.css, as variables. */
export const INK = {
  unknown: hexToRgb('#071820'), // what you have not seen yet
  seabed: hexToRgb('#0c2530'), // the ground of what you have seen
  abyss: hexToRgb('#030b10'), // a chasm
  cold: hexToRgb('#4a7d96'), // the blue ink of memory
  amber: hexToRgb('#f2a93b'), // the flame
  flame: hexToRgb('#ffc56e'),
  salt: hexToRgb('#e6f0ee'),
  rust: hexToRgb('#d9573a'),
  lead: hexToRgb('#8a9aa3'),
  flare: hexToRgb('#ff8f5a'),
  door: hexToRgb('#b98d5a'),
  water: hexToRgb('#5fa8c4'),
  tide: hexToRgb('#c5eef8'),
  barrel: hexToRgb('#d0603f'),
  anemone: hexToRgb('#e07aa5'),
  kelp: hexToRgb('#7fa66a'),
  crust: hexToRgb('#d6e2e2'),
  beacon: hexToRgb('#ffd27a'),
  white: [255, 255, 255],
  black: [0, 0, 0],
};
