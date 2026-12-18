// Shortcuts for building elements without a library.
import { hexToRgb, scale, css } from './palette.js';
import { SHADE } from './art.js';

/**
 * Creates an element. `attrs` takes ordinary attributes, `class`, `text` and listeners
 * (`onclick`, …). Null or false children are skipped.
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child);
  }
  return el;
}

export const $ = (id) => document.getElementById(id);

/** First letter in upper case. */
export const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * One of the map's pictures (see art.js) as a small block of text, for lists and windows.
 * It is decoration: whatever it stands beside names it in words.
 * @param {{rows: string[], ink: ?string[], pal: object}} sprite
 * @param {string} color the picture's main colour, as '#rrggbb'
 */
export function spriteEl(sprite, color, cls = '') {
  const pre = h('pre', { class: `sprite ${cls}`.trim(), 'aria-hidden': 'true', style: `color:${color}` });
  const main = hexToRgb(color);
  const colorOf = (k) => {
    if (SHADE[k] !== undefined) return css(scale(main, SHADE[k]));
    return sprite.pal && sprite.pal[k] ? sprite.pal[k] : null;
  };
  sprite.rows.forEach((row, r) => {
    const marks = sprite.ink ? sprite.ink[r] : null;
    let run = '';
    let key = '';
    const flush = () => {
      if (!run) return;
      const c = key ? colorOf(key) : null;
      pre.append(c ? h('span', { style: `color:${c}`, text: run }) : run);
      run = '';
    };
    for (let c = 0; c < row.length; c++) {
      const m = marks ? marks[c] : '';
      // A space takes the ink of the run it is in, so a picture is a handful of spans, not fifteen.
      const k = row[c] === ' ' ? key : m && m !== ' ' && m !== '.' ? m : '';
      if (k !== key) {
        flush();
        key = k;
      }
      run += row[c];
    }
    flush();
    if (r < sprite.rows.length - 1) pre.append('\n');
  });
  return pre;
}
