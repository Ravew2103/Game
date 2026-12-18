// Draws the map on a <canvas>, in pictures made of characters and lit by the lamp.
//
// Every square of the map is a small drawing, five characters wide and three tall
// (see art.js). The light is the whole idea: near you the flame is amber and warm;
// what you have left behind turns to cold blue ink, like a sea chart; what you have
// never seen is dark. Each region also has the colour of its own sky.
//
// There are two views. Up close ('follow') the map is drawn in pictures and keeps you
// in the middle. The pocket map ('fit') shows the whole stretch as blocks of colour.
import { T, TILES } from '../data/tiles.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { clamp, euclid, sign } from '../core/grid.js';
import { dangerCells } from '../game/ai.js';
import { hexToRgb, mix, scale, css, INK } from './palette.js';
import {
  KEEPER, LAMP_OUT, SNUFFER, CREATURES, UNKNOWN, ITEMS_ART, TERRAIN_ART, SHADE, terrainArt, lowLightPiece, flip,
} from './art.js';

const FONT_STACK = '"Courier Prime", "Courier New", Courier, monospace';
/** Up close, a square is never smaller than this (the pictures stop reading) nor larger than that. */
const CELL_MIN = 26;
const CELL_MAX = 42;

const rgbCache = new Map();
function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    c = hexToRgb(hex);
    rgbCache.set(hex, c);
  }
  return c;
}

const hash = (x, y) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

const RELIC = rgb('#f0cf6a');
const VIOLET = rgb('#9a8fd0');
const JUNK = rgb('#b98a68');
const STONE = rgb('#b9c9cf');

/** The main colour of a terrain square. */
function tileColor(biome, tile, x, y) {
  const c = biome.colors;
  switch (tile) {
    case T.WALL:
      return rgb(c.wall2 ? [c.wall, c.wall2, c.wall3][hash(x >> 2, y >> 1) % 3] : c.wall);
    case T.BEDROCK:
      return scale(rgb(c.wall), 0.55);
    case T.FLOOR:
      return rgb(c.floor);
    case T.DOOR:
    case T.DOOR_OPEN:
      return INK.door;
    case T.STAIRS:
      return INK.amber;
    case T.WATER:
      return INK.water;
    case T.TIDE:
      return INK.tide;
    case T.BARREL:
      return INK.barrel;
    case T.ANEMONE:
      return INK.anemone;
    case T.KELP:
      return INK.kelp;
    case T.CRUST:
      return INK.crust;
    case T.BEACON:
      return INK.beacon;
    case T.JUNK:
      return JUNK;
    case T.RUBBLE:
    default:
      return INK.lead;
  }
}

/**
 * A picture as runs of characters that share an ink: [{ r, c, text, k }].
 * Spaces draw nothing, so a run may carry them along; runs never start or end with one.
 */
function toRuns(rows, ink) {
  const runs = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const marks = ink ? ink[r] : null;
    let run = null;
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === ' ') {
        if (run) run.text += ' ';
        continue;
      }
      const m = marks ? marks[c] : undefined;
      const k = m && m !== ' ' && m !== '.' ? m : '';
      if (run && run.k === k) {
        run.text += ch;
      } else {
        if (run) run.text = run.text.trimEnd();
        run = { r, c, text: ch, k };
        runs.push(run);
      }
    }
    if (run) run.text = run.text.trimEnd();
  }
  return runs;
}

const spriteRuns = new WeakMap();
function runsOf(sprite) {
  let runs = spriteRuns.get(sprite);
  if (!runs) {
    runs = toRuns(sprite.rows, sprite.ink);
    spriteRuns.set(sprite, runs);
  }
  return runs;
}

const isOpenGround = (tile) => tile !== T.WALL && tile !== T.BEDROCK;

export class Renderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.game = null;
    this.w = 300;
    this.h = 150;
    this.dpr = 1;
    this.cell = 30;
    this.cols = 20;
    this.rows = 12;
    this.ox = 0;
    this.oy = 0;
    this.padX = 0;
    this.padY = 0;
    /** The strip at the bottom covered by the log (narrow screens): the map keeps you clear of it. */
    this.insetBottom = 0;
    /** 'auto' and 'follow' stay close to you, in pictures; 'fit' is the pocket map of the whole stretch. */
    this.zoom = 'auto';
    this.mode = 'follow';
    this.anims = [];
    this.shakeUntil = 0;
    this.dimUntil = 0;
    /** What the interface wants picked out: aim, trajectory, blast area, the square under the pointer. */
    this.overlay = {};
    this.reduced = false;
    this.dirty = true;
    this.lastDraw = 0;
    /** Which way you face: 1 right, -1 left. It follows your last sideways step. */
    this.facing = 1;
    this.lastX = null;
    /** Terrain pictures already worked out for this stretch: one entry per square. */
    this.terrainKey = '';
    this.terrainRuns = [];
    this.terrainFlags = null;
  }

  setGame(game) {
    this.game = game;
    this.anims.length = 0;
    this.lastX = null;
    this.facing = 1;
    this.terrainKey = '';
    this.layout();
  }

  setZoom(zoom) {
    this.zoom = zoom;
    this.layout();
  }

  /** Switches between the pocket map and the close view. */
  toggleZoom() {
    this.setZoom(this.mode === 'fit' ? 'follow' : 'fit');
    return this.mode;
  }

  resize(width, height, insetBottom = 0) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.w = Math.max(50, Math.floor(width));
    this.h = Math.max(50, Math.floor(height));
    this.insetBottom = Math.max(0, Math.min(Math.floor(insetBottom), this.h - 50));
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.dpr = dpr;
    this.layout();
  }

  layout() {
    const mw = this.game ? this.game.map.w : 60;
    const mh = this.game ? this.game.map.h : 36;
    const usable = this.h - this.insetBottom;
    const fit = Math.floor(Math.min(this.w / mw, usable / mh));
    this.mode = this.zoom === 'fit' && fit >= 3 ? 'fit' : 'follow';
    if (this.mode === 'fit') {
      this.cell = fit;
      this.cols = mw;
      this.rows = mh;
    } else {
      // About 21 squares across or 16 down, whichever asks for the smaller square.
      this.cell = clamp(Math.floor(Math.min(this.w / 21, usable / 16)), CELL_MIN, CELL_MAX);
      this.cols = Math.ceil(this.w / this.cell);
      this.rows = Math.ceil(this.h / this.cell);
    }
    this.padX = Math.floor((this.w - this.cols * this.cell) / 2);
    this.padY = this.mode === 'fit' ? Math.floor((usable - this.rows * this.cell) / 2) : Math.min(0, Math.floor((this.h - this.rows * this.cell) / 2));
    /** Whole rows that show above the covered strip. */
    this.clearRows = Math.max(3, Math.floor((usable - Math.max(0, this.padY)) / this.cell));

    // The type for the pictures: five characters fill a square across, three lines fill it down.
    const { ctx } = this;
    const want = this.cell / 5;
    let px = this.cell / 3;
    ctx.font = `700 ${px}px ${FONT_STACK}`;
    const adv = ctx.measureText('MMMMMMMMMM').width / 10 || px * 0.6;
    px = (px * want) / adv;
    this.font = `700 ${px.toFixed(3)}px ${FONT_STACK}`;
    this.smallFont = `700 ${Math.max(6, this.cell * 0.3).toFixed(2)}px ${FONT_STACK}`;
    ctx.font = this.font;
    this.adv = want;
    this.pitch = this.cell / 3;
    const ascent = ctx.measureText('M').actualBoundingBoxAscent || px * 0.6;
    this.base = (this.pitch + ascent) / 2;
    this.dirty = true;
  }

  updateCamera() {
    const { map, player: p } = this.game;
    if (this.mode === 'fit') {
      this.ox = 0;
      this.oy = 0;
      return;
    }
    const { cols } = this;
    const rows = Math.min(this.rows, this.clearRows);
    this.ox = cols >= map.w ? -((cols - map.w) >> 1) : clamp(p.x - (cols >> 1), 0, map.w - cols);
    this.oy = rows >= map.h ? -((rows - map.h) >> 1) : clamp(p.y - (rows >> 1), 0, map.h - rows);
  }

  /** The map square under a point of the window, or null if it falls outside the stretch. */
  cellAt(clientX, clientY) {
    if (!this.game) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left - this.padX) / this.cell) + this.ox;
    const y = Math.floor((clientY - rect.top - this.padY) / this.cell) + this.oy;
    const { map } = this.game;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
    return [x, y];
  }

  /** Is an animation still running? */
  busy(now) {
    return this.anims.length > 0 || now < this.shakeUntil || now < this.dimUntil;
  }

  // -------------------------------------------------------------------------
  // Effects

  /** Turns what happened last turn (game.fx) into animations. */
  play(events, now = performance.now()) {
    if (!events.length) return;
    const quiet = this.reduced;
    const list = [];
    let at = 0;
    const flash = (cells, color, dur, strength) => list.push({ type: 'flash', cells, color, at, dur, strength });
    for (const e of events) {
      switch (e.type) {
        case 'muzzle':
          flash([[e.x, e.y]], INK.flame, 90, 0.9);
          break;
        case 'shot': {
          if (quiet) break;
          const dist = Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]);
          const dur = Math.min(190, 30 + dist * 15);
          list.push({ type: 'shot', from: e.from, to: e.to, at, dur, hostile: !!e.hostile, thrown: !!e.thrown });
          at += dur;
          break;
        }
        case 'hit':
          flash([[e.x, e.y]], INK.white, 150, 0.85);
          break;
        case 'hurt':
          flash([[e.x, e.y]], INK.rust, 260, 1);
          if (!quiet) this.shakeUntil = now + 170;
          break;
        case 'blast':
          list.push({ type: 'blast', cells: e.cells, at, dur: quiet ? 160 : 320 });
          if (!quiet) this.shakeUntil = now + 200;
          at += 60;
          break;
        case 'lunge':
          if (!quiet) list.push({ type: 'lunge', x: e.x, y: e.y, at, dur: 150 });
          at += 30;
          break;
        case 'ward': {
          const cells = [];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) cells.push([e.x + dx, e.y + dy]);
          flash(cells, INK.salt, 420, 0.7);
          break;
        }
        case 'snuff':
          // The lamp is put out: everything goes dark for a moment, then your eyes come back.
          flash([[e.x, e.y]], VIOLET, 500, 0.9);
          this.dimUntil = now + (quiet ? 250 : 700);
          break;
        default:
      }
    }
    // A long sequence (a whole fan, a siege) must not hold the game up.
    const squeeze = at > 380 ? 380 / at : 1;
    for (const a of list) {
      a.start = now + a.at * squeeze;
      a.end = a.start + a.dur;
    }
    this.anims.push(...list);
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // Pictures

  /** The terrain picture of a square, remembered until the ground or what you know of it changes. */
  terrainFor(i, x, y, tile) {
    const { game } = this;
    const { map } = game;
    let flags = 1;
    if (tile === T.WALL || tile === T.BEDROCK) {
      // A wall only shows a rim or a face toward ground you have actually seen.
      const n = i - map.w;
      const s = i + map.w;
      if (y > 0 && map.explored[n] && isOpenGround(map.tiles[n])) flags |= 2;
      if (y < map.h - 1 && map.explored[s] && isOpenGround(map.tiles[s])) flags |= 4;
    }
    flags |= tile << 3;
    if (this.terrainFlags[i] !== flags) {
      this.terrainFlags[i] = flags;
      const [rows, ink] = terrainArt(game.biomeId, TILES[tile].id, x, y, { n: !!(flags & 2), s: !!(flags & 4) });
      this.terrainRuns[i] = toRuns(rows, ink);
    }
    return this.terrainRuns[i];
  }

  /** Paints runs with their top-left corner at (px, py). `tone(color)` applies the light to a fixed colour. */
  paint(runs, px, py, main, pal, tone) {
    const { ctx, adv, pitch, base } = this;
    for (const run of runs) {
      let color = main;
      if (run.k) {
        if (SHADE[run.k] !== undefined) color = scale(main, SHADE[run.k]);
        else if (pal && pal[run.k]) color = tone(typeof pal[run.k] === 'string' ? rgb(pal[run.k]) : pal[run.k]);
      }
      ctx.fillStyle = css(color);
      ctx.fillText(run.text, px + run.c * adv, py + run.r * pitch + base);
    }
  }

  // -------------------------------------------------------------------------
  // The frame

  draw(now = performance.now()) {
    const { ctx, game } = this;
    this.dirty = false;
    this.lastDraw = now;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = css(INK.unknown);
    ctx.fillRect(0, 0, this.w, this.h);
    if (!game) return;
    this.updateCamera();

    const { map, player: p } = game;
    const { cell, cols, rows, ox, oy } = this;
    const blocks = this.mode === 'fit';
    const biome = game.biome;
    const sky = rgb(biome.colors.sky);
    const radius = game.visionRadius();
    const lit = game.lampLit();
    const flare = p.flare > 0;
    const flicker = lit && !this.reduced ? 1 + 0.03 * Math.sin(now / 83) * Math.sin(now / 31) : 1;
    const tideWave = this.reduced ? 0 : now / 320;
    // Just after the lamp is snuffed the whole picture sinks, and comes back slowly.
    const dim = now < this.dimUntil ? 0.25 + 0.75 * (1 - (this.dimUntil - now) / 700) ** 2 : 1;

    const key = `${game.seed}|${game.stretch}|${game.levelSerial || 0}|${map.w}x${map.h}`;
    if (this.terrainKey !== key) {
      this.terrainKey = key;
      this.terrainRuns = new Array(map.w * map.h);
      this.terrainFlags = new Int32Array(map.w * map.h);
      this.lastX = null;
    }
    if (this.lastX !== null && p.x !== this.lastX) this.facing = p.x > this.lastX ? 1 : -1;
    this.lastX = p.x;

    if (now < this.shakeUntil && !this.reduced) {
      ctx.translate(Math.round(Math.sin(now / 13) * 2), Math.round(Math.cos(now / 17) * 2));
    }

    // What stands on each square.
    const monAt = new Map();
    for (const m of game.monsters) {
      if (!m.dead) monAt.set(m.y * map.w + m.x, m);
    }
    const itemAt = new Map();
    for (const it of game.items) itemAt.set(it.y * map.w + it.x, it);
    const s = game.stalker;
    const stalkerAt = s && s.here ? s.y * map.w + s.x : -1;

    // The Low Light stands on five squares of the last stretch and takes the light as one thing.
    let tower = null;
    if (game.center && game.biomeId === 'basin') {
      const [tx, ty] = game.center;
      tower = { x: tx, y: ty, lit: false };
      for (let dy = -2; dy <= 0 && !tower.lit; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (lowLightPiece(dx, dy) && map.visible[(ty + dy) * map.w + tx + dx]) tower.lit = true;
        }
      }
    }

    // Animations that tint squares.
    const tint = new Map();
    const nudge = new Map();
    const shots = [];
    this.anims = this.anims.filter((a) => now < a.end);
    for (const a of this.anims) {
      if (now < a.start) continue;
      const t = (now - a.start) / a.dur;
      if (a.type === 'flash') {
        for (const [x, y] of a.cells) tint.set(y * map.w + x, { color: a.color, amount: a.strength * (1 - t) });
      } else if (a.type === 'blast') {
        const color = t < 0.25 ? INK.white : mix(INK.flame, INK.rust, clamp((t - 0.25) / 0.6, 0, 1));
        for (const [x, y] of a.cells) tint.set(y * map.w + x, { color, amount: 1 - t * t, burst: t < 0.6, solid: true });
      } else if (a.type === 'lunge') {
        const k = (t < 0.5 ? t : 1 - t) * 0.7;
        nudge.set(a.y * map.w + a.x, [sign(p.x - a.x) * k * cell, sign(p.y - a.y) * k * cell]);
      } else if (a.type === 'shot') {
        shots.push([a, t]);
      }
    }

    const danger = new Set();
    for (const [x, y] of dangerCells(game)) danger.add(y * map.w + x);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = this.font;
    const decor = []; // drawn on top afterwards: sleep marks, health bars

    for (let vy = 0; vy < rows; vy++) {
      const y = oy + vy;
      if (y < 0 || y >= map.h) continue;
      for (let vx = 0; vx < cols; vx++) {
        const x = ox + vx;
        if (x < 0 || x >= map.w) continue;
        const i = y * map.w + x;
        if (!map.explored[i]) continue;
        const px = this.padX + vx * cell;
        const py = this.padY + vy * cell;
        const tile = map.tiles[i];
        const piece = tower && (tile === T.BEDROCK || tile === T.BEACON) ? lowLightPiece(x - tower.x, y - tower.y) : null;
        const visible = piece ? tower.lit : map.visible[i] === 1;

        // --- what stands here ------------------------------------------------
        let base = piece ? STONE : tileColor(biome, tile, x, y);
        let figure = null; // a sprite drawn in place of the ground
        let figureColor = null;
        let pal = null;
        let m = monAt.get(i);
        const it = itemAt.get(i);
        if (it) {
          figure = it.kind === 'relic' ? ITEMS_ART.relic : ITEMS_ART[it.kind] || UNKNOWN;
          figureColor = it.kind === 'relic' ? RELIC : rgb(ITEMS[it.kind].color);
        }
        let sensed = false;
        if (m) {
          if (m.state === 'mimic' && !game.revealed(m)) {
            // The angler's lure: the very picture of a can of oil.
            figure = ITEMS_ART.oil;
            figureColor = rgb(ITEMS.oil.color);
            m = null;
          } else if (!game.revealed(m)) {
            m = null;
          } else if (!visible) {
            if (game.senses(m)) sensed = true;
            else m = null;
          }
        }
        if (m) {
          const art = CREATURES[m.kind] || UNKNOWN;
          figure = p.x < m.x ? flip(art) : art;
          figureColor = rgb(MONSTERS[m.kind].color);
        }
        const him = i === stalkerAt && visible;
        if (him) {
          const toward = s.mode === 'behind' ? p.x : game.exit ? game.exit[0] : s.x;
          figure = toward < s.x ? flip(SNUFFER) : SNUFFER;
          figureColor = VIOLET;
        }
        const here = x === p.x && y === p.y;
        if (here) {
          const art = p.hand < 0 ? KEEPER.blade : p.aim ? KEEPER.aim : KEEPER.gun;
          figure = this.facing < 0 ? flip(art) : art;
          figureColor = INK.salt;
          pal = lit ? art.pal : { ...art.pal, l: LAMP_OUT };
        } else if (figure) {
          pal = figure.pal;
        }
        const entity = !!figure;
        if (entity) base = figureColor;

        // --- the light -------------------------------------------------------
        let fg;
        let bg;
        let tone;
        if (visible) {
          const d = euclid(x, y, p.x, p.y);
          const fall = clamp(1 - d / (radius + 1), 0, 1);
          let light;
          let bright;
          if (lit) {
            light = mix(sky, INK.amber, Math.min(1, fall * 1.5));
            bright = (0.4 + 0.6 * fall ** 0.75) * flicker;
          } else {
            light = sky;
            bright = 0.62 + 0.38 * fall;
          }
          bright *= dim;
          if (tile === T.TIDE && !entity) bright *= 0.8 + 0.2 * Math.sin(tideWave + x * 0.9 + y * 0.6);
          const strong = Math.max(bright, 0.88 * dim);
          fg = entity ? scale(mix(base, light, 0.1), strong) : scale(mix(base, light, 0.42), bright);
          tone = (c) => scale(mix(c, light, 0.1), strong);
          bg = tile === T.CHASM ? INK.abyss : mix(INK.seabed, light, 0.13 * bright);
          if (piece) {
            // The tower stands on open seabed; only its door glows a little.
            if (tile === T.BEACON) bg = mix(bg, INK.beacon, 0.18);
          } else if (tile === T.WALL || tile === T.BEDROCK) bg = mix(bg, tileColor(biome, tile, x, y), 0.2 * bright);
          else if (tile === T.STAIRS) bg = mix(bg, INK.amber, 0.22);
          else if (tile === T.BEACON) bg = mix(bg, INK.beacon, 0.3);
          else if (tile === T.WATER || tile === T.TIDE || tile === T.KELP) bg = mix(bg, tileColor(biome, tile, x, y), 0.1 * bright);
          if (map.ward[i] > 0) bg = mix(bg, INK.salt, map.ward[i] > 3 ? 0.14 : 0.06);
          if (m && m.state === 'sleep') fg = scale(fg, 0.62);
          if (m && (m.state === 'windup' || m.state === 'fuse')) {
            fg = this.reduced || Math.floor(now / 130) % 2 ? INK.white : fg;
          }
          if (danger.has(i)) {
            const pulse = this.reduced ? 0.3 : 0.24 + 0.1 * Math.sin(now / 110);
            bg = mix(bg, INK.rust, pulse);
          }
        } else {
          // Memory: cold ink. With a flare in the air, a reddish glow.
          const ink = flare ? INK.flare : INK.cold;
          const k = flare ? 0.56 : 0.5;
          fg = sensed ? scale(mix(base, INK.lead, 0.35), 0.75) : scale(mix(base, ink, 0.72), entity ? k + 0.12 : k);
          tone = (c) => scale(mix(c, ink, 0.72), k + 0.12);
          bg = tile === T.CHASM ? INK.abyss : INK.seabed;
          if (!piece && (tile === T.WALL || tile === T.BEDROCK)) bg = mix(bg, INK.cold, 0.1);
          if (tile === T.STAIRS) {
            fg = scale(INK.amber, 0.8);
            bg = mix(bg, INK.amber, 0.12);
          }
        }

        // Where he walked, the ground keeps a faint stain: the trail reads from across the room.
        if (map.tracks[i] && (tile === T.FLOOR || tile === T.RUBBLE)) bg = mix(bg, VIOLET, visible ? 0.1 : 0.06);

        const fx = visible ? tint.get(i) : null;
        if (fx) {
          fg = mix(fg, fx.color, fx.amount);
          bg = mix(bg, fx.color, fx.amount * (fx.solid ? 0.75 : 0.4));
        }

        // --- ink -------------------------------------------------------------
        ctx.fillStyle = css(bg);
        ctx.fillRect(px, py, cell, cell);

        if (blocks) {
          // The pocket map: blocks of colour instead of pictures.
          if (here || m || him || entity || piece || tile === T.STAIRS || tile === T.BEACON) {
            ctx.fillStyle = css(here ? INK.white : fg);
            ctx.fillRect(px, py, cell, cell);
          } else if (tile === T.WALL || tile === T.BEDROCK || tile === T.DOOR) {
            ctx.fillStyle = css(scale(fg, 0.8));
            ctx.fillRect(px, py, cell, cell);
          } else if (tile === T.WATER || tile === T.TIDE || tile === T.ANEMONE || tile === T.CRUST || tile === T.BARREL || tile === T.JUNK) {
            ctx.fillStyle = css(scale(fg, 0.6));
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
          } else if (map.tracks[i] && cell >= 4) {
            const dot = Math.max(1, Math.round(cell / 4));
            ctx.fillStyle = css(visible ? scale(VIOLET, 0.8) : scale(mix(VIOLET, INK.cold, 0.5), 0.6));
            ctx.fillRect(px + ((cell - dot) >> 1), py + ((cell - dot) >> 1), dot, dot);
          }
          continue;
        }

        if (fx && fx.burst && !entity) {
          this.paint(runsOf(TERRAIN_ART.burst), px, py, mix(INK.white, fx.color, 0.4), null, tone);
        } else if (entity) {
          const off = m ? nudge.get(i) : null;
          this.paint(runsOf(figure), px + (off ? off[0] : 0), py + (off ? off[1] : 0), fg, pal, tone);
        } else if (piece) {
          this.paint(runsOf(piece), px, py, fg, piece.pal, tone);
        } else {
          this.paint(this.terrainFor(i, x, y, tile), px, py, fg, null, tone);
          const bare = tile === T.FLOOR || tile === T.RUBBLE;
          if (visible && map.ward[i] > 0 && tile !== T.STAIRS) {
            this.paint(runsOf(TERRAIN_ART.ward), px, py, tone(INK.salt), null, tone);
          } else if (bare && map.tracks[i]) {
            const prints = visible ? scale(VIOLET, 1.1 * dim) : scale(mix(VIOLET, INK.cold, 0.45), 0.7);
            this.paint(runsOf(map.tracks[i] === 1 ? TERRAIN_ART.track : TERRAIN_ART.trackB), px, py, prints, null, tone);
          }
        }
        if (m && visible) {
          const def = MONSTERS[m.kind];
          if (m.state === 'sleep') decor.push(['z', px, py]);
          if (!def.neutral && (m.hp < def.hp || def.boss)) decor.push(['hp', px, py, clamp(m.hp / def.hp, 0, 1)]);
        }
      }
    }

    // Marks on top of the creatures.
    if (!blocks && decor.length) {
      ctx.font = this.smallFont;
      const barH = Math.max(2, Math.round(cell * 0.08));
      for (const d of decor) {
        if (d[0] === 'z') {
          ctx.fillStyle = css(INK.salt);
          ctx.fillText('z', d[1] + cell * 0.8, d[2] + cell * 0.26);
        } else {
          ctx.fillStyle = css(INK.abyss);
          ctx.fillRect(d[1] + 2, d[2] + cell - barH, cell - 4, barH);
          ctx.fillStyle = css(INK.rust);
          ctx.fillRect(d[1] + 2, d[2] + cell - barH, Math.max(1, Math.round((cell - 4) * d[3])), barH);
        }
      }
      ctx.font = this.font;
    }

    this.drawOverlay(ctx, now);

    // Projectiles in flight: a short streak of fading squares.
    for (const [a, t] of shots) {
      const dx = a.to[0] - a.from[0];
      const dy = a.to[1] - a.from[1];
      const color = a.hostile ? INK.rust : a.thrown ? INK.barrel : INK.flame;
      const r = Math.max(1.5, cell * (a.thrown ? 0.11 : 0.07));
      for (let k = 0; k < 3; k++) {
        const u = t - k * 0.1;
        if (u < 0) break;
        const cx = a.from[0] + dx * u;
        const cy = a.from[1] + dy * u;
        if (!map.visible[Math.round(cy) * map.w + Math.round(cx)]) continue;
        ctx.fillStyle = css(scale(color, 1 - k * 0.33));
        const sx = this.padX + (cx - ox + 0.5) * cell;
        const sy = this.padY + (cy - oy + 0.5) * cell;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
    }
  }

  drawOverlay(ctx, now) {
    const { overlay, cell, ox, oy } = this;
    const at = (x, y) => [this.padX + (x - ox) * cell, this.padY + (y - oy) * cell];
    const good = overlay.pathOk !== false;
    const lineColor = good ? INK.flame : INK.rust;

    if (overlay.area) {
      ctx.fillStyle = `rgba(242, 120, 59, ${this.reduced ? 0.3 : 0.24 + 0.08 * Math.sin(now / 140)})`;
      for (const [x, y] of overlay.area) {
        const [px, py] = at(x, y);
        ctx.fillRect(px, py, cell, cell);
      }
    }
    if (overlay.path) {
      ctx.fillStyle = css(lineColor);
      const r = Math.max(1.5, cell * 0.07);
      for (const [x, y] of overlay.path) {
        if (overlay.cursor && x === overlay.cursor[0] && y === overlay.cursor[1]) continue;
        const [px, py] = at(x, y);
        ctx.fillRect(px + cell / 2 - r, py + cell / 2 - r, r * 2, r * 2);
      }
    }
    const bracket = (x, y, color, width) => {
      const [px, py] = at(x, y);
      const len = Math.max(3, Math.round(cell * 0.3));
      ctx.strokeStyle = css(color);
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + cell, py, -1, 1], [px, py + cell, 1, -1], [px + cell, py + cell, -1, -1]]) {
        ctx.moveTo(cx + sx * len, cy + sy * 0.5);
        ctx.lineTo(cx + sx * 0.5, cy + sy * 0.5);
        ctx.lineTo(cx + sx * 0.5, cy + sy * len);
      }
      ctx.stroke();
    };
    if (overlay.hover && !overlay.cursor) bracket(overlay.hover[0], overlay.hover[1], scale(INK.salt, 0.55), 1);
    if (overlay.cursor) bracket(overlay.cursor[0], overlay.cursor[1], lineColor, Math.max(1.5, cell * 0.06));
  }
}
