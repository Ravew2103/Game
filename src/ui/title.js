// The title screen: the High Light's beam sweeps the name of the game and the road ahead.
//
// Left, the lighthouse you keep. Right, far off and dark, the one he is walking to.
// Between them the dry seabed, what the old world left on it, and the two of you.
import { hexToRgb, mix, scale, css } from './palette.js';
import { KEEPER, SNUFFER } from './art.js';
import { towerArt } from './horizon.js';

const FONT_STACK = '"Courier Prime", "Courier New", Courier, monospace';

// Letters five rows tall.
const LETTERS = {
  S: [' ####', '#    ', ' ### ', '    #', '#### '],
  A: [' ### ', '#   #', '#####', '#   #', '#   #'],
  L: ['#    ', '#    ', '#    ', '#    ', '#####'],
  T: ['#####', '  #  ', '  #  ', '  #  ', '  #  '],
  '&': [' ##   ', '#  #  ', ' ##   ', '#  # #', ' ## # '],
  E: ['#####', '#    ', '###  ', '#    ', '#####'],
  D: ['#### ', '#   #', '#   #', '#   #', '#### '],
  ' ': ['  ', '  ', '  ', '  ', '  '],
};

const COLORS = {
  salt: hexToRgb('#e6f0ee'),
  amp: hexToRgb('#f2a93b'),
  lead: hexToRgb('#a9b8c4'),
  tower: hexToRgb('#b4c8c8'),
  lamp: hexToRgb('#ffc56e'),
  ground: hexToRgb('#47808f'),
  star: hexToRgb('#5f93a6'),
  far: hexToRgb('#8d83c4'),
  him: hexToRgb('#9a8fd0'),
  pole: hexToRgb('#e6f0ee'),
  keeper: hexToRgb('#e6f0ee'),
  klamp: hexToRgb('#f2a93b'),
  junk: hexToRgb('#6f8f9a'),
  print: hexToRgb('#9a8fd0'),
};
const FLAME = hexToRgb('#ffc56e');
const NIGHT = hexToRgb('#071820');

/** How bright each kind of character is with no beam on it. */
const REST = {
  salt: 0.64, amp: 0.7, lead: 0.68, tower: 0.55, lamp: 1, ground: 0.55, star: 0.6,
  far: 0.6, him: 0.62, pole: 0.5, keeper: 0.82, klamp: 1, junk: 0.5, print: 0.42,
};
/** Kinds the still picture (reduced motion) leaves as they are, instead of lighting them up. */
const QUIET = new Set(['star', 'ground', 'junk', 'print', 'far', 'him', 'pole']);

/** The five rows of a text, with the kind of each character. `kindAt(k)` takes the letter's position. */
function banner(text, kindAt) {
  const rows = ['', '', '', '', ''];
  const kinds = [[], [], [], [], []];
  [...text].forEach((ch, k) => {
    const glyph = LETTERS[ch];
    for (let r = 0; r < 5; r++) {
      const piece = glyph[r] + (k < text.length - 1 ? ' ' : '');
      rows[r] += piece;
      for (let c = 0; c < piece.length; c++) kinds[r].push(kindAt(k));
    }
  });
  return { rows, kinds, width: rows[0].length };
}

function highLight(height) {
  const rows = ['  _A_  ', '  |¤|  ', ' _|=|_ '];
  for (let k = 3; k < height - 1; k++) rows.push(k % 2 ? '  | |  ' : '  |=|  ');
  rows.push(' /|_|\\ ');
  return rows;
}

const CAR = [' ___ ', '/|_|\\', "'O-O'"];
const PUMP = ['.--.', '|55|', "'--'", ' || '];

/** A fixed draw: the scene is always the same. */
function lcg(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** The whole scene as a grid of cells {ch, kind}. Wide: the name on one line; narrow: on two. */
function buildScene(wide) {
  const top = wide ? banner('SALT & LEAD', (k) => (k < 4 ? 'salt' : k === 5 ? 'amp' : 'lead')) : banner('SALT &', (k) => (k < 4 ? 'salt' : 'amp'));
  const bottom = wide ? null : banner('LEAD', () => 'lead');
  const logoWidth = Math.max(top.width, bottom ? bottom.width : 0);
  const towerX = 1;
  const logoX = towerX + 9;
  const cols = logoX + logoWidth + 2;
  const logoY = 2;
  const logoRows = wide ? 5 : 11;
  // Under the name: an empty row, then four rows for whoever is out on the seabed.
  const groundY = logoY + logoRows + 5;
  const feet = groundY - 1;
  const towerHeight = groundY - 1;
  const rows = groundY + 2;
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ch: ' ', kind: null })));
  const clear = (x, y) => {
    if (grid[y] && grid[y][x]) grid[y][x] = { ch: ' ', kind: null };
  };
  const put = (x, y, ch, kind) => {
    if (ch !== ' ' && y >= 0 && y < rows && x >= 0 && x < cols) grid[y][x] = { ch, kind };
  };
  /** Stamps `art` standing on the row `base`, hiding what is behind it. */
  const stand = (art, x0, base, kindOf) => {
    const y0 = base - art.length + 1;
    art.forEach((row, r) => [...row].forEach((ch, c) => {
      clear(x0 + c, y0 + r);
      put(x0 + c, y0 + r, ch, typeof kindOf === 'function' ? kindOf(ch, r, c) : kindOf);
    }));
  };
  const figure = (sprite, x0, main, inks) => stand(sprite.rows, x0, feet, (ch, r, c) => inks[sprite.ink && sprite.ink[r] ? sprite.ink[r][c] : ' '] || main);

  const rand = lcg(7);
  for (let y = 0; y < groundY - 1; y++) {
    for (let x = 0; x < cols; x++) if (rand() < 0.022) put(x, y, rand() < 0.5 ? '.' : "'", 'star');
  }

  const stamp = (b, x0, y0) => {
    // Clear the stars behind the letters, so the name stays crisp.
    for (let r = -1; r <= 5; r++) for (let c = -1; c <= b.width; c++) clear(x0 + c, y0 + r);
    b.rows.forEach((row, r) => [...row].forEach((ch, c) => put(x0 + c, y0 + r, ch, b.kinds[r][c])));
  };
  stamp(top, logoX, logoY);
  if (bottom) stamp(bottom, logoX, logoY + 6);

  stand(highLight(towerHeight), towerX, feet, (ch) => (ch === '¤' ? 'lamp' : 'tower'));

  // The road: you at the foot of your own light, him well ahead, and the Low Light at the far end.
  const keeperX = logoX;
  const farX = cols - 7;
  const himX = Math.round(keeperX + (farX - keeperX) * (wide ? 0.66 : 0.58));
  for (let y = groundY - 4; y < groundY; y++) for (let x = keeperX - 1; x < cols; x++) clear(x, y);
  if (wide) {
    stand(CAR, keeperX + 13, feet, 'junk');
    stand(PUMP, keeperX + 26, feet, 'junk');
  }
  figure(KEEPER.gun, keeperX, 'keeper', { l: 'klamp' });
  figure(SNUFFER, himX, 'him', { p: 'pole' });
  stand(towerArt(4), farX, feet, 'far');

  for (let x = 0; x < cols; x++) {
    const r = rand();
    put(x, groundY, r < 0.72 ? '_' : r < 0.84 ? '.' : r < 0.93 ? ',' : '~', 'ground');
    if (rand() < 0.16) put(x, groundY + 1, rand() < 0.5 ? '.' : rand() < 0.5 ? ',' : '`', 'ground');
  }
  // His footprints, from you to him and on toward the tower.
  for (let x = keeperX + 6; x < farX - 1; x++) {
    if (x >= himX - 1 && x <= himX + 5) continue;
    if (x % 3 === 0) put(x, groundY, x % 6 === 0 ? ',' : '.', 'print');
  }

  // The beam does not pass through its own tower or the ground.
  const lampY = 2;
  const shaded = (x, y) => y > groundY || (y > lampY && x <= towerX + 5);
  // The outline of the tower below the lantern: gallery, shaft and foot. [column, row, width, height]
  const silhouette = [
    [towerX + 1, lampY + 1, 5, 1],
    [towerX + 2, lampY + 2, 3, groundY - lampY - 3],
    [towerX + 1, groundY - 1, 5, 1],
  ];
  // The lowest cell of the name on the tower's side: the beam has to come down that far.
  const corner = [logoX, logoY + logoRows - 1];
  return { grid, cols, rows, lamp: [towerX + 3, lampY], shaded, groundY, silhouette, corner };
}

export class TitleArt {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.running = false;
    this.reduced = false;
    this.started = 0;
    this.glow = new Float32Array(0);
    this.frame = this.frame.bind(this);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
  }

  resize() {
    const parent = this.canvas.parentElement;
    let width = Math.min(parent.clientWidth - 32, 992);
    if (width <= 0) return;
    const wide = width >= 640;
    if (!this.scene || this.wide !== wide) {
      this.wide = wide;
      this.scene = buildScene(wide);
      this.glow = new Float32Array(this.scene.cols * this.scene.rows);
    }
    const { cols, rows } = this.scene;
    const measure = () => {
      this.cw = width / cols;
      this.fontPx = Math.max(6, Math.floor(this.cw / 0.6));
      this.ch = Math.round(this.fontPx * 1.08);
      return rows * this.ch;
    };
    let height = measure();
    // On a short screen (a phone on its side) the picture shrinks so the menu fits.
    const room = Math.max(110, parent.clientHeight * 0.4);
    if (height > room) {
      width = Math.round(width * (room / height));
      height = measure();
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.dpr = dpr;
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.draw(performance.now());
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.started = performance.now();
    this.last = this.started;
    this.resize();
    requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
  }

  frame(now) {
    if (!this.running) return;
    if (!document.hidden && (!this.reduced || now - this.last > 500)) this.draw(now);
    requestAnimationFrame(this.frame);
  }

  draw(now) {
    if (!this.scene || !this.width) return;
    const { ctx, scene, cw, ch } = this;
    const { grid, cols, rows, lamp, shaded, groundY, silhouette, corner } = scene;
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000);
    this.last = now;

    // The beam turns about the lantern. Still (reduced motion), it points at the name.
    const period = 8;
    const elapsed = (now - this.started) / 1000;
    const angle = this.reduced ? 0.2 : -0.5 + (elapsed / period) * Math.PI * 2;
    const half = 0.16;
    const lx = (lamp[0] + 0.5) * cw;
    const ly = (lamp[1] + 0.5) * ch;
    const decay = Math.exp(-dt / 2.6);
    const flame = `${FLAME[0]}, ${FLAME[1]}, ${FLAME[2]}`;
    // Once past the last letter the beam goes out: a lantern does not light its own feet.
    const turn = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const steep = Math.atan2((corner[1] + 0.5) * ch - ly, (corner[0] + 0.5) * cw - lx);
    const whole = Math.PI / 2 - steep - 0.06;
    const gone = Math.max(0.1, whole - 0.25);
    const lift = Math.min(1, Math.max(0, (Math.abs(turn - Math.PI / 2) - gone) / Math.max(0.05, whole - gone)));
    const sweep = lift * lift * (3 - 2 * lift);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = css(NIGHT);
    ctx.fillRect(0, 0, this.width, this.height);

    // Light in the air: three wedges laid over each other give a soft edge; nothing passes the ground.
    // The wedge runs past the frame, but the light is spent before it reaches the edge.
    const reach = Math.max(60, this.width - lx);
    const far = this.width * 2;
    const haze = ctx.createRadialGradient(lx, ly, 0, lx, ly, reach);
    haze.addColorStop(0, `rgba(${flame}, 0.34)`);
    haze.addColorStop(0.35, `rgba(${flame}, 0.13)`);
    haze.addColorStop(0.8, `rgba(${flame}, 0.045)`);
    haze.addColorStop(1, `rgba(${flame}, 0)`);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, (groundY + 0.8) * ch);
    ctx.clip();
    ctx.fillStyle = haze;
    for (const k of [1, 0.62, 0.3]) {
      ctx.globalAlpha = 0.4 * sweep;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + Math.cos(angle - half * k) * far, ly + Math.sin(angle - half * k) * far);
      ctx.lineTo(lx + Math.cos(angle + half * k) * far, ly + Math.sin(angle + half * k) * far);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Near the tower the frame ends just above and to the left: there the night closes in a gradient.
    const night = `${NIGHT[0]}, ${NIGHT[1]}, ${NIGHT[2]}`;
    const fade = (x0, y0, x1, y1, x, y, w, h) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(${night}, 1)`);
      g.addColorStop(1, `rgba(${night}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    };
    fade(0, 0, 0, ch * 1.8, 0, 0, this.width, ch * 1.8);
    fade(0, 0, cw * 3, 0, 0, 0, cw * 3, this.height);
    // The tower hides what would pass through it.
    ctx.fillStyle = css(NIGHT);
    for (const [x, y, w, h] of silhouette) ctx.fillRect(x * cw, y * ch, w * cw, h * ch);
    // The flame, always lit.
    const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, ch * 2.4);
    halo.addColorStop(0, `rgba(${flame}, 0.3)`);
    halo.addColorStop(1, `rgba(${flame}, 0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(lx - ch * 2.4, ly - ch * 2.4, ch * 4.8, ch * 4.8);

    ctx.font = `700 ${this.fontPx}px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const baseline = Math.round(ch * 0.74);

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = grid[y][x];
        if (cell.ch === ' ') continue;
        const cx = (x + 0.5) * cw;
        const cy = (y + 0.5) * ch;
        // How much of the beam falls on this character now; it keeps the glow and loses it slowly.
        let beam = 0;
        const dx = cx - lx;
        const dy = cy - ly;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && !shaded(x, y)) {
          let diff = Math.abs(Math.atan2(dy, dx) - turn) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < half) beam = sweep * (1 - diff / half) * (0.5 + 0.5 / (1 + dist / (this.width * 0.45)));
        }
        const i = y * cols + x;
        const glow = this.reduced ? beam : Math.max(this.glow[i] * decay, beam);
        this.glow[i] = glow;

        const base = COLORS[cell.kind];
        const rest = REST[cell.kind];
        const lit = this.reduced && !QUIET.has(cell.kind) ? Math.max(glow, 0.75) : glow;
        const color = scale(mix(base, FLAME, lit * 0.3), rest + (1 - rest) * Math.min(1, lit * 1.25));
        ctx.fillStyle = css(color);
        ctx.fillText(cell.ch, cx, y * ch + baseline);
      }
    }
  }
}
