// A tela de título: um farol de caracteres cujo facho varre o nome do jogo.
import { hexToRgb, mix, scale, css } from './palette.js';

const FONT_STACK = '"Courier Prime", "Courier New", Courier, monospace';

// Letras de 5 linhas.
const LETTERS = {
  S: [' ####', '#    ', ' ### ', '    #', '#### '],
  A: [' ### ', '#   #', '#####', '#   #', '#   #'],
  L: ['#    ', '#    ', '#    ', '#    ', '#####'],
  '&': [' ##   ', '#  #  ', ' ##   ', '#  # #', ' ## # '],
  C: [' ####', '#    ', '#    ', '#    ', ' ####'],
  H: ['#   #', '#   #', '#####', '#   #', '#   #'],
  U: ['#   #', '#   #', '#   #', '#   #', ' ### '],
  M: ['#   #', '## ##', '# # #', '#   #', '#   #'],
  B: ['#### ', '#   #', '#### ', '#   #', '#### '],
  O: [' ### ', '#   #', '#   #', '#   #', ' ### '],
  ' ': ['  ', '  ', '  ', '  ', '  '],
};

const COLORS = {
  sal: hexToRgb('#e6f0ee'),
  amp: hexToRgb('#f2a93b'),
  chumbo: hexToRgb('#a9b8c4'),
  tower: hexToRgb('#b4c8c8'),
  lamp: hexToRgb('#ffc56e'),
  ground: hexToRgb('#47808f'),
  star: hexToRgb('#5f93a6'),
};
const FLAME = hexToRgb('#ffc56e');
const NIGHT = hexToRgb('#071820');

/** Brilho de cada tipo de casa sem o facho em cima. */
const REST = { sal: 0.64, amp: 0.7, chumbo: 0.68, tower: 0.55, lamp: 1, ground: 0.55, star: 0.6 };

/** Monta as 5 linhas de um texto, com o tipo de cada letra. */
function banner(text, kindOf) {
  const rows = ['', '', '', '', ''];
  const kinds = [[], [], [], [], []];
  [...text].forEach((ch, k) => {
    const glyph = LETTERS[ch];
    for (let r = 0; r < 5; r++) {
      const piece = glyph[r] + (k < text.length - 1 ? ' ' : '');
      rows[r] += piece;
      for (let c = 0; c < piece.length; c++) kinds[r].push(kindOf(ch));
    }
  });
  return { rows, kinds, width: rows[0].length };
}

const kindOf = (ch) => (ch === '&' ? 'amp' : 'SAL'.includes(ch) ? 'sal' : 'chumbo');

function tower(height) {
  const rows = ['  _A_  ', '  |¤|  ', ' _|=|_ '];
  for (let k = 3; k < height - 1; k++) rows.push(k % 2 ? '  | |  ' : '  |=|  ');
  rows.push(' /|_|\\ ');
  return rows;
}

/** Sorteio fixo: a cena é sempre a mesma. */
function lcg(seed) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A cena inteira como grade de casas {ch, kind}. Larga: nome numa linha; estreita: em duas. */
function buildScene(wide) {
  const sal = banner(wide ? 'SAL & CHUMBO' : 'SAL &', kindOf);
  const chumbo = wide ? null : banner('CHUMBO', kindOf);
  const logoWidth = Math.max(sal.width, chumbo ? chumbo.width : 0);
  const towerX = 1;
  const logoX = towerX + 9;
  const cols = logoX + logoWidth + 2;
  const logoRows = wide ? 5 : 11;
  const towerHeight = logoRows + 4;
  const groundY = towerHeight + 1;
  const rows = groundY + 2;
  const grid = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ ch: ' ', kind: null })));
  const put = (x, y, ch, kind) => {
    if (ch !== ' ' && y >= 0 && y < rows && x >= 0 && x < cols) grid[y][x] = { ch, kind };
  };

  const rand = lcg(7);
  for (let y = 0; y < groundY - 1; y++) {
    for (let x = 0; x < cols; x++) if (rand() < 0.022) put(x, y, rand() < 0.5 ? '.' : "'", 'star');
  }

  const logoY = 3;
  const stamp = (b, x0, y0) => {
    // Limpa as estrelas por trás das letras, para o nome ficar nítido.
    for (let r = -1; r <= 5; r++) for (let c = -1; c <= b.width; c++) if (grid[y0 + r] && grid[y0 + r][x0 + c]) grid[y0 + r][x0 + c] = { ch: ' ', kind: null };
    b.rows.forEach((row, r) => [...row].forEach((ch, c) => put(x0 + c, y0 + r, ch, b.kinds[r][c])));
  };
  stamp(sal, logoX, logoY);
  if (chumbo) stamp(chumbo, logoX, logoY + 6);

  const t = tower(towerHeight);
  t.forEach((row, r) => [...row].forEach((ch, c) => {
    grid[1 + r][towerX + c] = { ch: ' ', kind: null };
    put(towerX + c, 1 + r, ch, ch === '¤' ? 'lamp' : 'tower');
  }));

  for (let x = 0; x < cols; x++) {
    const r = rand();
    put(x, groundY, r < 0.72 ? '_' : r < 0.84 ? '.' : r < 0.93 ? ',' : '~', 'ground');
    if (rand() < 0.16) put(x, groundY + 1, rand() < 0.5 ? '.' : rand() < 0.5 ? ',' : '`', 'ground');
  }
  // As costelas de um navio, lá longe.
  const wreck = Math.floor(cols * 0.72);
  put(wreck, groundY, ')', 'tower');
  put(wreck + 1, groundY, '(', 'tower');

  // O facho não atravessa a própria torre nem o chão.
  const lampY = 2;
  const shaded = (x, y) => y > groundY || (y > lampY && x <= towerX + 5);
  // A silhueta da torre abaixo da lanterna: varanda, fuste e pé. [coluna, linha, largura, altura]
  const silhouette = [
    [towerX + 1, lampY + 1, 5, 1],
    [towerX + 2, lampY + 2, 3, groundY - lampY - 3],
    [towerX + 1, groundY - 1, 5, 1],
  ];
  // A casa mais baixa do nome do lado da torre: até ela o facho precisa descer.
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
    // Em tela baixa (celular deitado), o desenho encolhe para o menu caber.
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

    // O facho gira em torno da lanterna. Parado (movimento reduzido), aponta para o nome.
    const period = 8;
    const elapsed = (now - this.started) / 1000;
    const angle = this.reduced ? 0.2 : -0.5 + (elapsed / period) * Math.PI * 2;
    const half = 0.16;
    const lx = (lamp[0] + 0.5) * cw;
    const ly = (lamp[1] + 0.5) * ch;
    const decay = Math.exp(-dt / 2.6);
    const flame = `${FLAME[0]}, ${FLAME[1]}, ${FLAME[2]}`;
    // Depois de passar pela última letra, o facho se apaga: a lanterna não ilumina os próprios pés.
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

    // A luz no ar: três cunhas sobrepostas dão a borda macia; nada passa do chão.
    // A cunha vai além do quadro, mas a luz se gasta antes de chegar à borda dele.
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
    // Perto da torre o quadro acaba logo acima e à esquerda: ali a noite fecha em degradê.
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
    // A torre tapa o que passaria por dentro dela.
    ctx.fillStyle = css(NIGHT);
    for (const [x, y, w, h] of silhouette) ctx.fillRect(x * cw, y * ch, w * cw, h * ch);
    // A chama, sempre acesa.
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
        // Quanto do facho cai nesta letra agora; ela guarda o brilho e o perde devagar.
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
        const lit = this.reduced && cell.kind !== 'star' && cell.kind !== 'ground' ? Math.max(glow, 0.75) : glow;
        const color = scale(mix(base, FLAME, lit * 0.3), rest + (1 - rest) * Math.min(1, lit * 1.25));
        ctx.fillStyle = css(color);
        ctx.fillText(cell.ch, cx, y * ch + baseline);
      }
    }
  }
}
