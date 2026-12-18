// Desenha o mapa num <canvas>: uma grade de caracteres, iluminada pelo lampião.
//
// A luz é a ideia toda: perto de você, a chama é âmbar e quente; o que ficou
// para trás vira tinta azul fria, como numa carta náutica; o que você nunca
// viu é escuro. Cada lugar tem ainda a cor do seu "céu".
import { T } from '../data/tiles.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { clamp, euclid, sign } from '../core/grid.js';
import { dangerCells } from '../game/ai.js';
import { hexToRgb, mix, scale, css, INK } from './palette.js';

const FONT_STACK = '"Courier Prime", "Courier New", Courier, monospace';
/** Abaixo deste tamanho de casa não dá para ler letras: o mapa vira blocos de cor. */
const BLOCK_BELOW = 9;
/** A partir deste tamanho de casa, o nível inteiro cabe na tela sem apertar a vista. */
const FIT_FROM = 20;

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

const RELIC_LOOK = { glyph: '&', color: rgb('#f0cf6a') };
const BEACON_GLYPH = '¤';
const WARD_GLYPH = '·';

function tileLook(biome, tile, x, y) {
  const c = biome.colors;
  switch (tile) {
    case T.WALL: {
      let hex = c.wall;
      if (c.wall2) hex = [c.wall, c.wall2, c.wall3][hash(x >> 2, y >> 1) % 3];
      return ['#', rgb(hex)];
    }
    case T.BEDROCK:
      return ['#', scale(rgb(c.wall), 0.55)];
    case T.FLOOR:
      return [biome.floorGlyphs[hash(x, y) % biome.floorGlyphs.length], rgb(c.floor)];
    case T.DOOR:
      return ['+', INK.door];
    case T.DOOR_OPEN:
      return ["'", INK.door];
    case T.STAIRS:
      return ['>', INK.amber];
    case T.WATER:
      return ['~', INK.water];
    case T.TIDE:
      return ['~', INK.tide];
    case T.CHASM:
      return [' ', INK.abyss];
    case T.BARREL:
      return ['0', INK.barrel];
    case T.ANEMONE:
      return ['^', INK.anemone];
    case T.KELP:
      return ['"', INK.kelp];
    case T.CRUST:
      return ['_', INK.crust];
    case T.BEACON:
      return [BEACON_GLYPH, INK.beacon];
    case T.RUBBLE:
      return [';', INK.lead];
    default:
      return ['?', INK.lead];
  }
}

function itemLook(it) {
  if (it.kind === 'relic') return RELIC_LOOK;
  const def = ITEMS[it.kind];
  return { glyph: def.glyph, color: rgb(def.color) };
}

export class Renderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.game = null;
    this.w = 300;
    this.h = 150;
    this.cell = 16;
    this.cols = 60;
    this.rows = 36;
    this.ox = 0;
    this.oy = 0;
    this.padX = 0;
    this.padY = 0;
    /** Faixa de baixo coberta pelo diário (telas estreitas): o mapa não põe você atrás dela. */
    this.insetBottom = 0;
    /** 'auto' escolhe sozinho; 'fit' mostra o nível inteiro; 'follow' acompanha você de perto. */
    this.zoom = 'auto';
    this.mode = 'fit';
    this.anims = [];
    this.shakeUntil = 0;
    /** O que a interface quer destacar: mira, trajetória, área de explosão, casa sob o ponteiro. */
    this.overlay = {};
    this.reduced = false;
    this.dirty = true;
    this.lastDraw = 0;
  }

  setGame(game) {
    this.game = game;
    this.anims.length = 0;
    this.layout();
  }

  setZoom(zoom) {
    this.zoom = zoom;
    this.layout();
  }

  /** Alterna entre ver o nível inteiro e acompanhar de perto. */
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
    // De perto: umas 19 casas no lado menor da tela, sem passar de 24 px por casa.
    const near = clamp(Math.floor(Math.min(this.w, usable * 1.3) / 19), 18, 24);
    // Sozinho, o mapa só mostra o nível inteiro se as letras continuarem grandes.
    const wantFit = this.zoom === 'fit' || (this.zoom === 'auto' && fit >= FIT_FROM);
    this.mode = wantFit && fit >= 4 ? 'fit' : 'follow';
    if (this.mode === 'fit') {
      this.cell = fit;
      this.cols = mw;
      this.rows = mh;
    } else {
      this.cell = Math.max(near, fit + 4);
      this.cols = Math.ceil(this.w / this.cell);
      this.rows = Math.ceil(this.h / this.cell);
    }
    this.padX = Math.floor((this.w - this.cols * this.cell) / 2);
    this.padY = this.mode === 'fit' ? Math.floor((usable - this.rows * this.cell) / 2) : Math.min(0, Math.floor((this.h - this.rows * this.cell) / 2));
    /** Linhas inteiras que aparecem acima da faixa coberta. */
    this.clearRows = Math.max(3, Math.floor((usable - Math.max(0, this.padY)) / this.cell));

    const px = Math.max(5, Math.floor(this.cell * 0.98));
    this.font = `700 ${px}px ${FONT_STACK}`;
    this.smallFont = `700 ${Math.max(5, Math.floor(this.cell * 0.5))}px ${FONT_STACK}`;
    const { ctx } = this;
    ctx.font = this.font;
    const ascent = ctx.measureText('M').actualBoundingBoxAscent || px * 0.6;
    this.baseline = Math.round((this.cell + ascent) / 2);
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

  /** A casa do mapa sob um ponto da janela, ou null se cair fora do nível. */
  cellAt(clientX, clientY) {
    if (!this.game) return null;
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left - this.padX) / this.cell) + this.ox;
    const y = Math.floor((clientY - rect.top - this.padY) / this.cell) + this.oy;
    const { map } = this.game;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
    return [x, y];
  }

  /** Há animação em curso? */
  busy(now) {
    return this.anims.length > 0 || now < this.shakeUntil;
  }

  // -------------------------------------------------------------------------
  // Efeitos

  /** Transforma os acontecimentos do último turno (game.fx) em animações. */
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
          list.push({ type: 'shot', from: e.from, to: e.to, at, dur, hostile: !!e.hostile, glyph: e.glyph });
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
        default:
      }
    }
    // Uma sequência longa (um leque inteiro, um cerco) não pode segurar o jogo.
    const squeeze = at > 380 ? 380 / at : 1;
    for (const a of list) {
      a.start = now + a.at * squeeze;
      a.end = a.start + a.dur;
    }
    this.anims.push(...list);
    this.dirty = true;
  }

  // -------------------------------------------------------------------------
  // O quadro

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
    const blocks = cell < BLOCK_BELOW;
    const biome = game.biome;
    const sky = rgb(biome.colors.sky);
    const radius = game.visionRadius();
    const lit = game.lampLit();
    const flare = p.flare > 0;
    const flicker = lit && !this.reduced ? 1 + 0.03 * Math.sin(now / 83) * Math.sin(now / 31) : 1;
    const tideWave = this.reduced ? 0 : now / 320;

    if (now < this.shakeUntil && !this.reduced) {
      ctx.translate(Math.round(Math.sin(now / 13) * 2), Math.round(Math.cos(now / 17) * 2));
    }

    // O que está em cima de cada casa.
    const monAt = new Map();
    for (const m of game.monsters) {
      if (!m.dead) monAt.set(m.y * map.w + m.x, m);
    }
    const itemAt = new Map();
    for (const it of game.items) itemAt.set(it.y * map.w + it.x, it);

    // Animações que tingem casas.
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
        for (const [x, y] of a.cells) tint.set(y * map.w + x, { color, amount: 1 - t * t, glyph: t < 0.6 ? '*' : null, solid: true });
      } else if (a.type === 'lunge') {
        const k = (t < 0.5 ? t : 1 - t) * 0.7;
        nudge.set(a.y * map.w + a.x, [sign(p.x - a.x) * k * cell, sign(p.y - a.y) * k * cell]);
      } else if (a.type === 'shot') {
        shots.push([a, t]);
      }
    }

    const danger = new Set();
    for (const [x, y] of dangerCells(game)) danger.add(y * map.w + x);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = this.font;
    const half = cell / 2;
    const decor = []; // enfeites desenhados por cima: sono, barras de vida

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
        const visible = map.visible[i] === 1;

        // --- o que desenhar --------------------------------------------------
        let [glyph, base] = tileLook(biome, tile, x, y);
        let entity = false;
        let m = monAt.get(i);
        const it = itemAt.get(i);
        if (it) {
          const look = itemLook(it);
          glyph = look.glyph;
          base = look.color;
          entity = true;
        } else if (visible && map.ward[i] > 0 && tile !== T.STAIRS) {
          glyph = WARD_GLYPH;
          base = INK.salt;
        }
        let sensed = false;
        if (m) {
          if (m.state === 'mimic' && !game.revealed(m)) {
            // A isca do peixe-lanterna: igualzinha a uma lata de óleo.
            glyph = ITEMS.oleo.glyph;
            base = rgb(ITEMS.oleo.color);
            entity = true;
            m = null;
          } else if (!game.revealed(m)) {
            m = null;
          } else if (!visible) {
            if (game.senses(m)) sensed = true;
            else m = null;
          }
        }
        if (m) {
          const def = MONSTERS[m.kind];
          glyph = def.glyph;
          base = rgb(def.color);
          entity = true;
        }
        const here = x === p.x && y === p.y;
        if (here) {
          glyph = '@';
          base = p.aim ? INK.flame : INK.salt;
          entity = true;
        }

        // --- a luz -----------------------------------------------------------
        let fg;
        let bg;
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
          if (tile === T.TIDE && !entity) bright *= 0.8 + 0.2 * Math.sin(tideWave + x * 0.9 + y * 0.6);
          fg = entity ? scale(mix(base, light, 0.1), Math.max(bright, 0.88)) : scale(mix(base, light, 0.42), bright);
          bg = tile === T.CHASM ? INK.abyss : mix(INK.seabed, light, 0.13 * bright);
          if (tile === T.STAIRS) bg = mix(bg, INK.amber, 0.22);
          else if (tile === T.BEACON) bg = mix(bg, INK.beacon, 0.3);
          else if (map.ward[i] > 0) bg = mix(bg, INK.salt, map.ward[i] > 3 ? 0.14 : 0.06);
          if (m && m.state === 'sleep') fg = scale(fg, 0.62);
          if (m && (m.state === 'windup' || m.state === 'fuse')) {
            fg = this.reduced || Math.floor(now / 130) % 2 ? INK.white : fg;
          }
          if (danger.has(i)) {
            const pulse = this.reduced ? 0.3 : 0.24 + 0.1 * Math.sin(now / 110);
            bg = mix(bg, INK.rust, pulse);
          }
        } else {
          // Memória: tinta fria. Com o sinalizador no ar, um clarão avermelhado.
          const ink = flare ? INK.flare : INK.cold;
          const k = flare ? 0.56 : 0.5;
          fg = sensed ? scale(mix(base, INK.lead, 0.35), 0.75) : scale(mix(base, ink, 0.72), entity ? k + 0.12 : k);
          bg = tile === T.CHASM ? INK.abyss : INK.seabed;
          if (tile === T.STAIRS) {
            fg = scale(INK.amber, 0.8);
            bg = mix(bg, INK.amber, 0.12);
          }
        }

        const fx = visible ? tint.get(i) : null;
        if (fx) {
          fg = mix(fg, fx.color, fx.amount);
          bg = mix(bg, fx.color, fx.amount * (fx.solid ? 0.75 : 0.4));
          if (fx.glyph && !entity) {
            glyph = fx.glyph;
            fg = mix(INK.white, fx.color, 0.4);
          }
        }

        // --- tinta -----------------------------------------------------------
        ctx.fillStyle = css(bg);
        ctx.fillRect(px, py, cell, cell);
        if (blocks) {
          // Mapa de bolso: blocos de cor em vez de letras.
          if (here || m || entity || tile === T.STAIRS || tile === T.BEACON) {
            ctx.fillStyle = css(here ? INK.white : fg);
            ctx.fillRect(px, py, cell, cell);
          } else if (tile === T.WALL || tile === T.BEDROCK || tile === T.DOOR) {
            ctx.fillStyle = css(scale(fg, 0.8));
            ctx.fillRect(px, py, cell, cell);
          } else if (tile === T.WATER || tile === T.TIDE || tile === T.ANEMONE || tile === T.CRUST || tile === T.BARREL) {
            ctx.fillStyle = css(scale(fg, 0.6));
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
          }
          continue;
        }
        if (glyph !== ' ') {
          ctx.fillStyle = css(fg);
          const off = m ? nudge.get(i) : null;
          ctx.fillText(glyph, px + half + (off ? off[0] : 0), py + this.baseline + (off ? off[1] : 0));
        }
        if (m && visible) {
          const def = MONSTERS[m.kind];
          if (m.state === 'sleep') decor.push(['z', px, py]);
          if (!def.neutral && (m.hp < def.hp || def.boss)) decor.push(['hp', px, py, clamp(m.hp / def.hp, 0, 1)]);
        }
      }
    }

    // Enfeites por cima das criaturas.
    if (!blocks && decor.length) {
      ctx.font = this.smallFont;
      const barH = Math.max(2, Math.round(cell * 0.1));
      for (const d of decor) {
        if (d[0] === 'z') {
          ctx.fillStyle = css(INK.lead);
          ctx.fillText('z', d[1] + cell * 0.84, d[2] + cell * 0.34);
        } else {
          ctx.fillStyle = css(INK.abyss);
          ctx.fillRect(d[1] + 1, d[2] + cell - barH, cell - 2, barH);
          ctx.fillStyle = css(INK.rust);
          ctx.fillRect(d[1] + 1, d[2] + cell - barH, Math.max(1, Math.round((cell - 2) * d[3])), barH);
        }
      }
      ctx.font = this.font;
    }

    this.drawOverlay(ctx, now);

    // Projéteis em voo.
    for (const [a, t] of shots) {
      const dx = a.to[0] - a.from[0];
      const dy = a.to[1] - a.from[1];
      const color = a.hostile ? INK.rust : INK.flame;
      const glyph = a.glyph || '•';
      for (let k = 0; k < 3; k++) {
        const u = t - k * 0.1;
        if (u < 0) break;
        const cx = a.from[0] + dx * u;
        const cy = a.from[1] + dy * u;
        if (!map.visible[Math.round(cy) * map.w + Math.round(cx)]) continue;
        ctx.fillStyle = css(scale(color, 1 - k * 0.33));
        ctx.fillText(glyph, this.padX + (cx - ox) * cell + half, this.padY + (cy - oy) * cell + this.baseline);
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
      const r = Math.max(1.5, cell * 0.09);
      for (const [x, y] of overlay.path) {
        if (overlay.cursor && x === overlay.cursor[0] && y === overlay.cursor[1]) continue;
        const [px, py] = at(x, y);
        ctx.fillRect(px + cell / 2 - r, py + cell / 2 - r, r * 2, r * 2);
      }
    }
    const bracket = (x, y, color, width) => {
      const [px, py] = at(x, y);
      const s = Math.max(3, Math.round(cell * 0.3));
      ctx.strokeStyle = css(color);
      ctx.lineWidth = width;
      ctx.beginPath();
      for (const [cx, cy, sx, sy] of [[px, py, 1, 1], [px + cell, py, -1, 1], [px, py + cell, 1, -1], [px + cell, py + cell, -1, -1]]) {
        ctx.moveTo(cx + sx * s, cy + sy * 0.5);
        ctx.lineTo(cx + sx * 0.5, cy + sy * 0.5);
        ctx.lineTo(cx + sx * 0.5, cy + sy * s);
      }
      ctx.stroke();
    };
    if (overlay.hover && !overlay.cursor) bracket(overlay.hover[0], overlay.hover[1], scale(INK.salt, 0.55), 1);
    if (overlay.cursor) bracket(overlay.cursor[0], overlay.cursor[1], lineColor, Math.max(1.5, cell * 0.09));
  }
}
