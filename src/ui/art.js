// The game's pictures. Every map square is a small drawing: 5 characters wide, 3 tall.
//
// A sprite is { rows, ink, pal }:
//   rows  three strings of five characters (space = nothing drawn)
//   ink   optional, same shape: a letter per character choosing a colour;
//         '.' or a space or a missing ink means the sprite's main colour
//   pal   { letter: '#rrggbb' } for the letters that are fixed colours
// A letter found in SHADE is not a colour of its own: it dims or brightens the main colour.
// The renderer supplies the main colour and the light.
import { cellHash, junkAt } from '../data/junk.js';

export const SPRITE_COLS = 5;
export const SPRITE_ROWS = 3;

const STEEL = '#a9b8c4';
const AMBER = '#f2a93b';
const DIM = '#5f7480';
const BONE = '#e6f0ee';
const WICK = '#5d5687';

/** Ink letters that scale the main colour instead of replacing it. */
export const SHADE = { d: 0.5, m: 0.75, b: 1.25 };

function sprite(rows, ink = null, pal = {}) {
  return { rows, ink, pal };
}

/** Mirror a sprite left to right, so a figure can face the other way. */
const SWAP = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '[': ']', ']': '[', '{': '}', '}': '{', d: 'b', b: 'd', q: 'p', p: 'q' };
const flipped = new WeakMap();
export function flip(s) {
  let f = flipped.get(s);
  if (!f) {
    const turn = (row) => [...row].reverse().join('');
    f = {
      rows: s.rows.map((row) => [...row].reverse().map((ch) => SWAP[ch] || ch).join('')),
      ink: s.ink ? s.ink.map(turn) : null,
      pal: s.pal,
    };
    flipped.set(s, f);
  }
  return f;
}

// ---------------------------------------------------------------------------
// You, and the one you follow

export const KEEPER = {
  gun: sprite([' _n_ ', 'o(")=', ' / \\ '], ['     ', 'l   g', '     '], { l: AMBER, g: STEEL }),
  blade: sprite([' _n_ ', 'o(")/', ' / \\ '], ['     ', 'l   g', '     '], { l: AMBER, g: STEEL }),
  aim: sprite([' _n_ ', 'o(")=', ' / \\ '], ['     ', 'l   g', '     '], { l: AMBER, g: '#ffc56e' }),
};
/** The colour of the lamp when it is out. */
export const LAMP_OUT = DIM;

/** A hooded slicker the colour of a snuffed wick, and the long pole he puts lights out with. */
export const SNUFFER = sprite(['.^. ^', ')#( |', '/#\\ |'], ['    p', ' c  p', ' c  p'], { c: WICK, p: BONE });

// ---------------------------------------------------------------------------
// Creatures, by kind

export const CREATURES = {
  rat: sprite(['     ', '  _,,', '~(_">']),
  gull: sprite(['\\_ _/', '  v  ', '  .  '], ['     ', '     ', '  s  '], { s: DIM }),
  barnacle: sprite(['     ', ' /^\\ ', '/_o_\\']),
  wrecker: sprite([' ,-. ', ' (")/', ' / \\ '], ['     ', '    g', '     '], { g: STEEL }),
  gunhand: sprite([' ___ ', ' (")=', ' / \\ '], ['     ', '    g', '     '], { g: STEEL }),
  eel: sprite(['     ', ' ,-~>', "~'   "]),
  urchin: sprite([' \\|/ ', '-(@)-', ' /|\\ ']),
  drowned: sprite([' ,., ', '(..)~', ' ((  ']),
  puffer: sprite([' .^. ', '<(o)>', '  .  '], ['     ', '     ', '  s  '], { s: DIM }),
  widow: sprite([' .-. ', ' |"| ', ' )_( ']),
  jelly: sprite([' ,-. ', '(___)', ' )|( ']),
  bosun: sprite([' ,=, ', ' (")?', ' / \\ '], ['     ', '    g', '     '], { g: STEEL }),
  diver: sprite([' ,-. ', '[(O)]', ' d b ']),
  shoal: sprite(['><> ,', ' ><> ', "' ><>"]),
  siren: sprite([' ~o~ ', ' (Y) ', '  )~ ']),
  angler: sprite(['  *` ', '/vvv\\', '\\^^^/'], ['  al ', '     ', '     '], { l: DIM, a: AMBER }),
  shark: sprite([' |\\  ', ' | \\ ', '~~~~~'], ['     ', '     ', 'sssss'], { s: DIM }),
  thing: sprite(['.oOo.', '(O O)', "'vvv'"]),
  buoy: sprite(['  *  ', ' [=] ', ' /_\\ '], ['  a  ', '     ', '     '], { a: '#eaff9a' }),
  snarl: sprite([' ,~. ', '(@@@)', "~'~'~"]),
  captain: sprite([' /^\\ ', '{(")}', ' /_\\ ']),
  snuffer: SNUFFER,
  peddler: sprite([' _n_ ', '[(")]', 'o---o'], ['     ', '     ', 'w   w'], { w: STEEL }),
};

/** Shown for a kind with no picture of its own, so a missing drawing is visible, not a crash. */
export const UNKNOWN = sprite([' ___ ', ' |?| ', ' |_| ']);

// ---------------------------------------------------------------------------
// Things on the ground, by item kind

export const ITEMS_ART = {
  lead: sprite(['     ', ' ___ ', '[|||]']),
  salt: sprite(['     ', '  .  ', ' .:. ']),
  poultice: sprite(['     ', ' ,-, ', '(_+_)']),
  rum: sprite(['  _  ', ' )_( ', ' |_| ']),
  dynamite: sprite(['   * ', '  /  ', '[==] '], ['   a ', '  s  ', '     '], { a: AMBER, s: DIM }),
  flare: sprite([' \\|/ ', '  !  ', '  |  '], ['     ', '     ', '  s  '], { s: DIM }),
  oil: sprite(['  _  ', ' /o\\ ', ' |_| ']),
  pearl: sprite(['     ', ' (*) ', '     ']),
  phone: sprite(['.---.', '|[#]|', "'-|-'"]),
  revolver: sprite(['     ', ',==--', '|/   ']),
  coachgun: sprite(['     ', '====-', "`-'  "]),
  harpoon: sprite(['     ', '>---+', '    |']),
  rifle: sprite(['     ', '==--,', "   `'"]),
  knife: sprite(['   / ', '  /  ', " '   "]),
  machete: sprite(['   / ', '  /  ', ' +   ']),
  hook: sprite([' ,-. ', " | ' ", ' +   ']),
  saber: sprite(['    /', '   / ', ' -+  ']),
  oilskin: sprite([' ._. ', '/|_|\\', ' | | ']),
  rayskin: sprite([' ._. ', '/|:|\\', ' |_| ']),
  breastplate: sprite([' .-. ', '/(O)\\', ' |_| ']),
  relic: sprite([' \\|/ ', '-<&>-', ' /|\\ ']),
};

// ---------------------------------------------------------------------------
// What the old world left behind (scenery you walk around), by id from data/junk.js

export const JUNK_ART = {
  parasol: sprite([' ,-. ', "'-|-'", '  |  ']),
  rowboat: sprite(['     ', '\\___/', '     ']),
  meter: sprite(['  _  ', ' (o) ', '  |  ']),
  sign: sprite([' /^\\ ', ' \\!/ ', '  |  ']),
  cart: sprite(['     ', '\\###/', ' o-o ']),
  car: sprite([' ___ ', '/|_|\\', "'O-O'"]),
  pump: sprite([' ,-. ', ' |$|~', ' |_| ']),
  mast: sprite([' \\|/ ', '  |  ', ' /|\\ ']),
  tire: sprite(['     ', ' (O) ', '     ']),
  crate: sprite(['.---.', '|XXX|', "'---'"]),
  vending: sprite(['.---.', '|:::|', '|_o_|']),
  tv: sprite(['.---.', '|[]o|', "'-^-'"]),
  spool: sprite([' ___ ', '(_@_)', '     ']),
};

// ---------------------------------------------------------------------------
// Terrain

const BLANK = '     ';
const put = (row, col, ch) => row.slice(0, col) + ch + row.slice(col + 1);

/** Bare ground: a few specks, different in every square. */
function ground(specks, x, y) {
  const h = cellHash(x, y);
  const rows = [BLANK, BLANK, BLANK];
  const n = h % 3; // 0, 1 or 2 specks
  for (let k = 0; k < n; k++) {
    const g = (h >>> (4 + k * 7)) & 0x7f;
    const r = g % 3;
    const c = (g >> 2) % 5;
    rows[r] = put(rows[r], c, specks[(h >>> (20 + k * 3)) % specks.length]);
  }
  return rows;
}

const SPECKS = {
  shore: ['.', '.', ',', '`', "'"],
  flats: ['.', ':', "'", '.', '-'],
  wrecks: ['.', ',', '-', '.', '='],
  reef: ['.', ',', '`', '.', '*'],
  trench: ['.', '.', ',', ':'],
  basin: ['.', '.', ':'],
};

/**
 * How each region's walls are drawn. `body` rows repeat down the wall and slide sideways from
 * row to row, so the mass reads as one material; `rim` tops a wall that has open ground to
 * its north, `face` is the side you see when the open ground is to its south.
 */
const WALLS = {
  shore: { body: ['.:.:.:.:.:', ':.:.:.:.:.'], rim: '_', face: '|' },
  flats: { body: ['^.^.^.^.^.', '.^.^.^.^.^'], rim: '^', face: '|' },
  wrecks: { body: ['==========', '=====o===='], rim: '=', face: '|' },
  reef: { body: ['%&%%&%&%%&', '&%%&%%&%&%'], rim: '~', face: ')' },
  trench: { body: ['##########', '# ## # ## '], rim: '_', face: '|' },
  basin: { body: ['__|____|__', '|____|____'], rim: '_', face: '|' },
};

/**
 * A wall square. `open` says which neighbours are open ground: { n, s }.
 * Returns [rows, ink]: the body is drawn a little dim, the rim and the face at full strength.
 */
function wall(style, x, y, open) {
  const rows = [];
  const ink = [];
  for (let r = 0; r < 3; r++) {
    const line = style.body[(y * 3 + r) % style.body.length];
    const shift = ((y * 3 + r) * 3 + x * 5) % line.length;
    let row = '';
    for (let c = 0; c < 5; c++) row += line[(shift + c) % line.length];
    rows.push(row);
    ink.push('mmmmm');
  }
  if (open.n) {
    rows[0] = style.rim.repeat(5);
    ink[0] = '.....';
  }
  if (open.s) {
    rows[2] = style.face.repeat(5);
    ink[2] = '.....';
  }
  return [rows, ink];
}

export const TERRAIN_ART = {
  door: sprite(['+---+', '| o |', '+---+']),
  doorOpen: sprite(['+   +', '|    ', '+   +']),
  exit: sprite(['.___.', '|-->|', '  |  ']),
  barrel: sprite(['.===.', '|~~~|', "'==='"]),
  anemone: sprite([' ) ( ', '( | )', ' \\|/ ']),
  kelp: sprite([') ( )', ' ( ) ', ') ( )']),
  crust: sprite([' _ _ ', '_ ~ _', ' - _ ']),
  water: sprite(['~ ~ ~', ' ~ ~ ', '~ ~ ~']),
  tide: sprite(['~~ ~~', '~ ~~ ', ' ~~ ~']),
  rubble: sprite(['  .  ', ' o , ', '. : o']),
  towerDoor: sprite(['|###|', '|[ ]|', '|[_]|']),
  ward: sprite(['. : .', ':   :', '. : .']),
  track: sprite([' ,   ', "   ' ", ' ,  .']),
  trackB: sprite(["   ' ", ' ,   ', ".  ' "]),
  burst: sprite([' \\|/ ', '--*--', ' /|\\ ']),
};

/**
 * The Low Light as it stands on the map of the last stretch: an upside-down T of five squares,
 * with the door in the middle of its foot. One drawing, cut into squares.
 */
const LOW_LIGHT_ROWS = [
  '       _       ',
  '     _(O)_     ',
  '     [===]     ',
  '     |#:#|     ',
  '     |###|     ',
  '     |#:#|     ',
  '   _/#####\\_   ',
  '  /###/ \\###\\  ',
  ' /####| |####\\ ',
];
const LOW_LIGHT_INK = { '#': 'm', ':': 'd', O: 'v' };
/** The lantern has never been lit: it shows in the colour of the man who puts lights out. */
export const LOW_LIGHT_PAL = { v: '#9a8fd0' };
const lowLightPieces = new Map();

/**
 * The piece of the Low Light for a square, or null if the tower does not stand on it.
 * `dx` and `dy` count from the door: dx -1..1, dy -2..0 (the door itself is 0, 0).
 */
export function lowLightPiece(dx, dy) {
  const solid = dy === 0 ? Math.abs(dx) <= 1 : dx === 0 && dy >= -2 && dy < 0;
  if (!solid) return null;
  const key = (dy + 2) * 3 + dx + 1;
  let piece = lowLightPieces.get(key);
  if (!piece) {
    const rows = [0, 1, 2].map((r) => LOW_LIGHT_ROWS[(dy + 2) * SPRITE_ROWS + r].substr((dx + 1) * SPRITE_COLS, SPRITE_COLS));
    piece = sprite(rows, rows.map((row) => [...row].map((ch) => LOW_LIGHT_INK[ch] || ' ').join('')), LOW_LIGHT_PAL);
    lowLightPieces.set(key, piece);
  }
  return piece;
}

const FEATURES = {
  door: 'door', doorOpen: 'doorOpen', stairs: 'exit', barrel: 'barrel', anemone: 'anemone', kelp: 'kelp',
  crust: 'crust', water: 'water', tide: 'tide', rubble: 'rubble', beacon: 'towerDoor',
};

/**
 * The picture for a terrain square: [rows, ink].
 * @param {string} biome region id
 * @param {string} id tile id (TILES[tile].id)
 * @param {{n:boolean, s:boolean}} open which neighbours are open ground (walls only)
 */
export function terrainArt(biome, id, x, y, open) {
  if (id === 'floor') return [ground(SPECKS[biome] || SPECKS.shore, x, y), null];
  if (id === 'wall' || id === 'bedrock') return wall(WALLS[biome] || WALLS.shore, x, y, open);
  if (id === 'junk') return [(JUNK_ART[junkAt(biome, x, y)] || UNKNOWN).rows, null];
  if (FEATURES[id]) return [TERRAIN_ART[FEATURES[id]].rows, null];
  return [[BLANK, BLANK, BLANK], null];
}
