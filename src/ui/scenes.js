// Small pictures for the windows: where it starts, who calls, how it ends.
//
// Each scene is put together from pieces, like the horizon strip: a board of characters and,
// for every character, a letter saying which ink it takes. `sceneEl` turns that into a <pre>.
// The inks are classes in the stylesheet (.scene .k-a and so on):
//   s salt   t stone   a amber   f flame   v violet (him)   w a dark light   c cold sky
//   g ground   d lead   b brine
import { KEEPER, SNUFFER } from './art.js';
import { towerArt } from './horizon.js';
import { h } from './dom.js';

const W = 40;

const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

function board(rows, cols = W) {
  const text = Array.from({ length: rows }, () => new Array(cols).fill(' '));
  const ink = Array.from({ length: rows }, () => new Array(cols).fill(' '));
  const b = {
    rows,
    cols,
    text,
    ink,
    put(r, c, ch, k) {
      if (r < 0 || r >= rows || c < 0 || c >= cols || ch === ' ') return;
      text[r][c] = ch;
      ink[r][c] = k;
    },
    /** Stamps `art` with its bottom row on `bottom`, hiding what is behind it. `k` is an ink, or picks one per character. */
    stamp(art, left, bottom, k, solid = true) {
      const top = bottom - art.length + 1;
      art.forEach((line, i) => {
        [...line].forEach((ch, j) => {
          const r = top + i;
          const c = left + j;
          if (solid && r >= 0 && r < rows && c >= 0 && c < cols) text[r][c] = ' ';
          b.put(r, c, ch, typeof k === 'function' ? k(ch, i, j) : k);
        });
      });
    },
    /** One of the map's three-row figures, standing on `bottom`. */
    figure(sprite, left, bottom, main, inks = {}) {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 5; j++) {
          const r = bottom - 2 + i;
          const c = left + j;
          if (r >= 0 && r < rows && c >= 0 && c < cols) text[r][c] = ' ';
          const mark = sprite.ink && sprite.ink[i] ? sprite.ink[i][j] : ' ';
          b.put(r, c, sprite.rows[i][j], inks[mark] || main);
        }
      }
    },
    stars(seed, upTo, every = 37) {
      for (let r = 0; r < upTo; r++) {
        for (let c = 0; c < cols; c++) {
          const n = hash(c + seed, r * 31 + 7);
          if (n % every === 0) b.put(r, c, n % 5 === 0 ? '*' : n % 3 === 0 ? '+' : '.', 'c');
        }
      }
    },
    ground(seed, marks = ['.', ',']) {
      for (let c = 0; c < cols; c++) {
        const n = hash(c, seed);
        b.put(rows - 1, c, n % 7 === 0 ? marks[(n >>> 5) % marks.length] : '_', 'g');
      }
    },
    /** His footprints along the ground, between two columns. */
    prints(from, to) {
      for (let c = from; c <= to; c++) {
        if (c % 3 === 0) {
          text[rows - 1][c] = c % 6 === 0 ? ',' : '.';
          ink[rows - 1][c] = 'v';
        }
      }
    },
  };
  return b;
}

const keeper = (b, left, bottom, lit = true) => b.figure(KEEPER.gun, left, bottom, 's', { l: lit ? 'a' : 'd', g: 't' });
const snuffer = (b, left, bottom) => b.figure(SNUFFER, left, bottom, 'v', { c: 'w', p: 's' });

const HIGH_LIGHT = ['  _A_  ', '  |*|  ', ' _|=|_ ', '  | |  ', '  |=|  ', '  | |  ', ' /|_|\\ '];

const SCENES = {
  /** The High Light behind you, him ahead, and far off the tower he is walking to. */
  intro() {
    const b = board(9);
    b.stars(11, 5);
    b.ground(3);
    b.stamp(HIGH_LIGHT, 1, 7, (ch) => (ch === '*' ? 'f' : 't'));
    keeper(b, 10, 7);
    snuffer(b, 23, 7);
    b.stamp(towerArt(3), 34, 7, 'w');
    b.prints(16, 21);
    b.prints(29, 33);
    return b;
  },

  /** A telephone that has no business ringing. */
  call() {
    const b = board(8);
    b.stars(23, 3);
    b.ground(5);
    b.stamp([' ___ ', '|   |', '|[#]|', '|:::|', '|___|', '  |  ', '  |  '], 17, 6, (ch) => (ch === '[' || ch === ']' || ch === '#' ? 's' : 't'));
    b.stamp(['(( ', ' (('], 11, 2, 'a', false);
    b.stamp([' ))', ')) '], 25, 2, 'a', false);
    b.stamp(['~~,', "  `o"], 22, 5, 's', false);
    return b;
  },

  /** The Peddler and his cart, lamp swinging. */
  peddler() {
    const b = board(8);
    b.stars(31, 2);
    b.ground(9);
    b.stamp(
      ['      *     ', '      |     ', ' _____|____ ', '|  o  []  o|', '|__________|', ' (O)    (O) '],
      18,
      6,
      (ch, i) => (ch === '*' ? 'f' : i === 3 && (ch === 'o' || ch === '[' || ch === ']') ? 'a' : i === 5 ? 'd' : 't'),
    );
    b.stamp([' _n_ ', ' (") ', ' /|\\ ', ' / \\ '], 9, 6, 's');
    return b;
  },

  /** Your lamp on the ground, out. He walks on. `stretch` says how near the tower you got. */
  dead({ stretch = 1 } = {}) {
    const b = board(8);
    b.stars(47, 4);
    b.ground(13);
    b.stamp(['        _  ', '_n_    (_)-'], 4, 6, 'd');
    const height = Math.max(2, Math.min(7, Math.round(2 + (5 * (Math.min(stretch, 9) - 1)) / 8)));
    const tower = towerArt(height);
    b.stamp(tower, 35 - (tower[0].length >> 1), 6, 'w');
    snuffer(b, 22, 6);
    b.prints(17, 20);
    b.prints(28, 31);
    return b;
  },

  /** The Low Light lit, and the sea coming home to it. */
  light() {
    const b = board(9);
    b.stars(59, 5, 53);
    for (let r = 7; r < 9; r++) {
      for (let c = 0; c < W; c++) if (hash(c, r * 13) % 4 !== 0) b.put(r, c, '~', 'b');
    }
    b.stamp(['  \\   |   /  ', '   \\  |  /   ', '--- ( O ) ---'], 13, 2, (ch) => (ch === 'O' ? 'f' : 'a'));
    b.stamp(['    _[=]_    ', '     |#|     ', '     |:|     ', '     |#|     ', '    /###\\    ', '   /#####\\   '], 13, 8, 's');
    return b;
  },

  /** The Low Light dark, and every star there is. */
  dark() {
    const b = board(9);
    b.stars(71, 8, 13);
    b.ground(17);
    b.stamp(['      _      ', '     (o)     ', '    _[=]_    ', '     |#|     ', '     |:|     ', '     |#|     ', '    /###\\    ', '   /#####\\   '], 20, 7, 'w');
    keeper(b, 6, 7, false);
    return b;
  },
};

/**
 * A scene as an element.
 * @param {'intro'|'call'|'peddler'|'dead'|'light'|'dark'} name
 * @param {object} [opts] what the scene wants to know (see each scene)
 */
export function sceneEl(name, opts) {
  const b = SCENES[name](opts);
  const pre = h('pre', { class: 'scene', 'aria-hidden': 'true' });
  for (let r = 0; r < b.rows; r++) {
    let run = '';
    let key = ' ';
    const flush = () => {
      if (!run) return;
      pre.append(key === ' ' ? run : h('span', { class: `k-${key}`, text: run }));
      run = '';
    };
    for (let c = 0; c < b.cols; c++) {
      const k = b.text[r][c] === ' ' ? key : b.ink[r][c];
      if (k !== key) {
        flush();
        key = k;
      }
      run += b.text[r][c];
    }
    flush();
    if (r < b.rows - 1) pre.append('\n');
  }
  return pre;
}

/** The scenes as plain rows of text, to check them without a browser. */
export function sceneText(name, opts) {
  return SCENES[name](opts).text.map((row) => row.join(''));
}
