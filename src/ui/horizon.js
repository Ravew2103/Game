// The strip of horizon above the map: where you are going, drawn in characters.
//
// Far off stands the Low Light, dark, a little taller with every stretch you cross.
// Between you and it lies whatever the sea left behind when it went. You walk at the
// left with your lamp; the Snuffer is a figure ahead of you or, on a bad day, behind.
//
// `composeHorizon` is pure (no DOM): it returns the rows of characters and, for each
// character, a letter saying what it belongs to. `Horizon` paints that on a canvas.
import { KEEPER, SNUFFER } from './art.js';
import { hexToRgb, mix, scale, css, INK } from './palette.js';

const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

// What each ink letter means:
//   s star   t the Low Light   T its lantern   m the miles left   r far rises
//   p old-world remains   g ground   f footprints   k keeper   l keeper's lamp
//   x the Snuffer   w his pole

/** The Low Light, `h` rows tall, bottom-aligned. `O` marks the lantern. */
export function towerArt(h) {
  if (h <= 2) return ['O', '|'];
  if (h === 3) return [' O ', ' # ', ' # '];
  if (h === 4) return ['(O)', ' # ', ' # ', '/#\\'];
  if (h === 5) return [' _ ', '(O)', ' # ', ' # ', '/#\\'];
  if (h <= 8) {
    const rows = ['  _  ', ' (O) ', '_[=]_'];
    for (let i = 0; i < h - 4; i++) rows.push(i % 3 === 1 ? ' |:| ' : ' |#| ');
    rows.push('/###\\');
    return rows;
  }
  const rows = ['   _   ', '  (O)  ', ' _[=]_ '];
  for (let i = 0; i < h - 5; i++) rows.push(i % 2 === 1 ? '  |:|  ' : '  |#|  ');
  rows.push(' /###\\ ', '/#####\\');
  return rows;
}

/** At its foot the Low Light no longer fits in the sky: only the base shows, door and all. */
const FOOT = [
  '    |#######|    ',
  '    |###:###|    ',
  '    |#######|    ',
  '    |#######|    ',
  '    |###:###|    ',
  '    |#######|    ',
  '    |#######|    ',
  '    |###:###|    ',
  '   /#########\\   ',
  '  /####___####\\  ',
  ' /####|   |####\\ ',
  '/#####|   |#####\\',
];

/** What the old world left on the seabed, by region. Each is bottom-aligned on the ground. */
const REMAINS = {
  shore: [
    [' ,-. ', "'-|-'", '  |  '],
    [' ___ ', '|___|', '/| |\\'],
    ['|  |  |', '|--|--|', '|  |  |'],
    ['  |>   ', ' _|___ ', ' \\____/'],
    [' _____ ', '/_ICE_\\', '| [ ] |'],
    [' _ ', '(_)', ' | ', ' | '],
  ],
  flats: [
    ['  ____   ', ' /|__|\\_ ', "'-O---O-'"],
    ['.-----.', '| GAS |', "'--+--'", '   |   ', '   |   '],
    ['  /\\  ', ' _\\/_ ', ' /\\/\\ ', '/_\\/_\\'],
    ['.--.', '|55|', "'--'", ' || '],
    [' ________ ', '|[][][][]|', "'-O----O-'"],
    ['  _  ', ' [_] ', '  |  ', '  |  '],
  ],
  wrecks: [
    ['       |        ', '      /|\\       ', ' ____/_|_\\____  ', ' \\  o  o  o  /  ', '  \\_________/   '],
    [' _______ ', '|_______|', '|_______|'],
    [' ______', ' |  / |', ' | /  \'', ' |/    ', ' |     '],
    ['  o  ', ' -+- ', '(_|_)'],
    ['    __  ', ' __|  |_', ' \\_____/'],
  ],
  reef: [
    [' \\|/ ', '--Y--', '  |  '],
    [' ( ) (', '(  )  ', ' )(  )'],
    [' .--. ', '(~~~~)'],
    [' ,-. ,-. ,-.', '/   /   /   '],
    ['  ____   ', ' /|__|\\_ ', "'-O---O-'"],
    ['\\ | /', ' \\|/ ', '  |  '],
  ],
  trench: [
    ['    /|  ', '   / |  ', '  /  |  ', ' /___|__'],
    ['   _|_   ', ' _/___\\_ ', '/_______\\'],
    ['|\\    ', '| \\   ', '|  \\  ', '|___\\ '],
    ['  /\\  ', ' _\\/_ ', ' /\\/\\ ', '/_\\/_\\'],
  ],
  basin: [
    [' _ ', '(_)', ' | ', ' | '],
    [' _ ', '(_)', ' | ', ' | '],
    ['  _  ', ' [_] ', '  |  '],
  ],
};

/** Low rises far off, so the skyline is not a ruled line. */
const DUNES = ["_.-'-._", '_.--._', ".-''-.", '_.-._'];

/** The odd mark on the ground line, by region. Most of it is plain. */
const GROUND = {
  shore: ['.', ','],
  flats: ['.', ':'],
  wrecks: ['.', '='],
  reef: [',', '*'],
  trench: ['.', ':'],
  basin: ['.'],
};

/**
 * @param {object} view
 * @param {string} view.biome region id
 * @param {number} view.stretch 1..10
 * @param {number} view.miles how far the Low Light still is (0 hides the figure)
 * @param {number} view.seed any integer: changes what lies along the way
 * @param {number} view.scroll how far the scenery has slid past
 * @param {boolean} view.lamp is your lamp lit
 * @param {null|{side:'ahead'|'behind', gap:number}} view.snuffer gap: 0 at your heels … 1 far
 * @param {number} cols
 * @param {number} rows
 * @returns {{ text: string[], ink: string[], keeper: number, tower: number }}
 */
export function composeHorizon(view, cols, rows) {
  cols = Math.max(20, cols | 0);
  rows = Math.max(4, rows | 0);
  const text = [];
  const ink = [];
  for (let r = 0; r < rows; r++) {
    text.push(new Array(cols).fill(' '));
    ink.push(new Array(cols).fill(' '));
  }
  const put = (r, c, ch, k) => {
    if (r < 0 || r >= rows || c < 0 || c >= cols || ch === ' ') return;
    text[r][c] = ch;
    ink[r][c] = k;
  };
  const stamp = (art, left, bottom, k, solid = false) => {
    const top = bottom - art.length + 1;
    for (let i = 0; i < art.length; i++) {
      const line = art[i];
      for (let j = 0; j < line.length; j++) {
        const r = top + i;
        const c = left + j;
        if (solid && r >= 0 && r < rows && c >= 0 && c < cols) {
          text[r][c] = ' ';
          ink[r][c] = ' ';
        }
        put(r, c, line[j], typeof k === 'function' ? k(line[j], i, j) : k);
      }
    }
  };

  const seed = (view.seed | 0) + view.stretch * 7919;
  const ground = rows - 1;
  const feet = rows - 2;

  // Stars: sparse, fixed for the stretch, never on the two lowest rows.
  for (let r = 0; r < rows - 3; r++) {
    for (let c = 0; c < cols; c++) {
      const h = hash(c + seed, r * 31 + 7);
      if (h % 41 === 0) put(r, c, h % 5 === 0 ? '*' : h % 3 === 0 ? '+' : '.', 's');
    }
  }

  // The Low Light: a speck on the first stretch, the whole height of the sky on the ninth,
  // and on the tenth too near to see the top of.
  const towerCol = Math.floor(cols * 0.8);
  const stretch = Math.max(1, Math.min(10, view.stretch | 0));
  const room = rows - 1;
  let tower;
  if (stretch >= 10) {
    tower = FOOT.slice(Math.max(0, FOOT.length - room));
  } else {
    tower = towerArt(Math.max(2, Math.round(2 + ((room - 2) * (stretch - 1)) / 8)));
  }
  const tw = tower[0].length;
  const towerLeft = towerCol - (tw >> 1);
  stamp(tower, towerLeft, feet, (ch) => (ch === 'O' ? 'T' : 't'));
  if (view.miles > 0) {
    // How far it still is, written small beside it.
    const label = `${view.miles} mi`;
    for (let j = 0; j < label.length; j++) put(feet - 1, towerLeft + tw + 2 + j, label[j], 'm');
  }

  // Low rises far off.
  for (let k = 0; k < Math.ceil(cols / 19) + 2; k++) {
    const h = hash(k + seed, 4242);
    if (h % 3 === 0) continue;
    const art = DUNES[(h >>> 4) % DUNES.length];
    const x = k * 19 + ((h >>> 8) % 9) - 6 - (Math.floor(view.scroll * 0.25) % 19);
    for (let j = 0; j < art.length; j++) {
      if (x + j >= 0 && x + j < cols && text[feet][x + j] === ' ') put(feet, x + j, art[j], 'r');
    }
  }

  // What the sea left behind, sliding past as you cover ground.
  const list = REMAINS[view.biome] || REMAINS.shore;
  const SLOT = 26;
  const period = Math.ceil((cols + 48) / SLOT) * SLOT;
  const slots = period / SLOT;
  const scroll = Math.floor(view.scroll);
  for (let k = 0; k < slots; k++) {
    const h = hash(k + seed, 911);
    if (h % 5 === 0) continue; // a gap
    const art = list[(h >>> 3) % list.length];
    const world = k * SLOT + ((h >>> 9) % (SLOT - 14));
    const x = ((((world - scroll) % period) + period) % period) - 24;
    const w = art[0].length;
    // Nothing stands in front of the Low Light, or on what is written beside it.
    if (x + w > towerLeft - 3 && x < towerLeft + tw + 10) continue;
    stamp(art, x, feet, 'p', true);
  }

  // The ground itself.
  const marks = GROUND[view.biome] || GROUND.shore;
  for (let c = 0; c < cols; c++) {
    const h = hash(c + scroll, seed);
    put(ground, c, h % 7 === 0 ? marks[(h >>> 5) % marks.length] : '_', 'g');
  }

  // You.
  const keeperCol = Math.max(8, Math.floor(cols * 0.22));
  const figure = (art, left, mainInk, inkOf) => {
    for (let i = 0; i < 3; i++) {
      for (let j = -1; j < 6; j++) {
        const r = feet - 2 + i;
        const c = left + j;
        if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
        // A figure hides what it stands in front of, with a little air around it.
        text[r][c] = ' ';
        ink[r][c] = ' ';
        if (j < 0 || j > 4) continue;
        const mark = art.ink && art.ink[i] ? art.ink[i][j] : ' ';
        put(r, c, art.rows[i][j], inkOf(mark) || mainInk);
      }
    }
  };
  figure(KEEPER.gun, keeperCol - 2, 'k', (m) => (m === 'l' ? 'l' : null));

  // Him.
  let snufferCol = -1;
  if (view.snuffer) {
    const gap = Math.max(0, Math.min(1, view.snuffer.gap));
    if (view.snuffer.side === 'behind') {
      snufferCol = Math.round(keeperCol - 7 - gap * (keeperCol - 9));
    } else {
      const far = towerLeft - 8;
      snufferCol = Math.round(keeperCol + 9 + gap * Math.max(0, far - keeperCol - 9));
    }
    if (snufferCol >= 2 && snufferCol < cols - 3) {
      figure(SNUFFER, snufferCol - 2, 'x', (m) => (m === 'p' ? 'w' : null));
      // His footprints, between the two of you.
      const from = Math.min(snufferCol, keeperCol) + 4;
      const to = Math.max(snufferCol, keeperCol) - 3;
      for (let c = from; c <= to; c++) {
        if ((c + scroll) % 3 === 0) {
          text[ground][c] = (c + scroll) % 6 === 0 ? ',' : '.';
          ink[ground][c] = 'f';
        }
      }
    }
  }

  return { text: text.map((row) => row.join('')), ink: ink.map((row) => row.join('')), keeper: keeperCol, tower: towerCol, snuffer: snufferCol };
}

const FONT_STACK = '"Courier Prime", "Courier New", Courier, monospace';
const VIOLET = hexToRgb('#9a8fd0');
const WICK = hexToRgb('#5d5687');

export class Horizon {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = 300;
    this.h = 100;
    this.dpr = 1;
    this.cols = 60;
    this.rows = 8;
    this.reduced = false;
    this.view = null;
    this.colors = null;
    this.dirty = true;
  }

  resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.w = Math.max(50, Math.floor(width));
    this.h = Math.max(20, Math.floor(height));
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    // Rows of about 13 px on a roomy screen and 11 px on a narrow one; never fewer than five rows.
    this.rows = Math.max(5, Math.min(11, Math.floor(this.h / (this.h < 96 ? 11 : 13))));
    this.pitch = this.h / this.rows;
    const px = Math.max(7, Math.floor(this.pitch * 0.98));
    this.font = `700 ${px}px ${FONT_STACK}`;
    this.ctx.font = this.font;
    this.adv = this.ctx.measureText('MMMMMMMMMM').width / 10 || px * 0.6;
    this.cols = Math.max(20, Math.ceil(this.w / this.adv));
    const ascent = this.ctx.measureText('M').actualBoundingBoxAscent || px * 0.6;
    this.base = (this.pitch + ascent) / 2;
    this.dirty = true;
  }

  /** `view` as in composeHorizon, plus `colors: { sky, wall, floor }` as hex. */
  set(view) {
    this.view = view;
    this.dirty = true;
  }

  draw(now = performance.now()) {
    const { ctx, view } = this;
    this.dirty = false;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = css(INK.unknown);
    ctx.fillRect(0, 0, this.w, this.h);
    if (!view) return;
    const scene = composeHorizon(view, this.cols, this.rows);
    const sky = hexToRgb(view.colors.sky);
    const wall = hexToRgb(view.colors.wall);
    const floor = hexToRgb(view.colors.floor);
    const flicker = view.lamp && !this.reduced ? 1 + 0.05 * Math.sin(now / 83) * Math.sin(now / 31) : 1;

    // A wash of sky, darker at the top, so the Low Light has something to stand against.
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, css(INK.unknown));
    g.addColorStop(1, css(mix(INK.unknown, sky, 0.16)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);

    const base = {
      s: scale(mix(sky, INK.cold, 0.5), 0.55),
      t: scale(mix(VIOLET, sky, 0.25), 0.85),
      T: WICK,
      m: scale(mix(VIOLET, INK.salt, 0.3), 0.7),
      r: scale(mix(wall, INK.cold, 0.6), 0.42),
      p: scale(mix(wall, INK.cold, 0.35), 0.7),
      g: scale(mix(floor, INK.cold, 0.3), 0.75),
      f: scale(VIOLET, 0.8),
      k: INK.salt,
      l: view.lamp ? scale(INK.amber, flicker) : INK.lead,
      x: VIOLET,
      w: INK.salt,
    };
    const reach = 16; // columns the lamp warms
    ctx.font = this.font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const feet = this.rows - 2;
    for (let r = 0; r < this.rows; r++) {
      const row = scene.text[r];
      const marks = scene.ink[r];
      const y = r * this.pitch + this.base;
      let c = 0;
      while (c < this.cols) {
        if (row[c] === ' ') {
          c++;
          continue;
        }
        const k = marks[c];
        let color = base[k] || INK.lead;
        if (view.lamp && (k === 'p' || k === 'g' || k === 'r' || k === 'f')) {
          // The lamp warms what is near you. Columns are narrower than rows are tall.
          const d = Math.hypot((c - scene.keeper) * 0.6, (r - feet + 1) * 1.0) / (reach * 0.6);
          const fall = Math.max(0, 1 - d);
          if (fall > 0) color = mix(color, scale(INK.amber, 0.95 * flicker), fall * 0.75);
        }
        ctx.fillStyle = css(color);
        ctx.fillText(row[c], c * this.adv, y);
        c++;
      }
    }
  }
}
