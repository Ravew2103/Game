// Deterministic pseudo-random generator (sfc32) whose state can be saved.
// The same seed always gives the same crossing.

function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  };
}

export class RNG {
  /** @param {string|number|number[]} seed text or number, or a saved state (4 integers) */
  constructor(seed = Date.now()) {
    if (Array.isArray(seed)) {
      [this.a, this.b, this.c, this.d] = seed;
    } else {
      const h = xmur3(String(seed));
      this.a = h() | 0;
      this.b = h() | 0;
      this.c = h() | 0;
      this.d = h() | 0;
      for (let i = 0; i < 15; i++) this.float();
    }
  }

  /** A number in [0, 1). */
  float() {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  /** An integer in [min, max], both included. */
  int(min, max) {
    return min + Math.floor(this.float() * (max - min + 1));
  }

  /** Rolls a range [min, max]. */
  roll(range) {
    return this.int(range[0], range[1]);
  }

  chance(p) {
    return this.float() < p;
  }

  pick(arr) {
    return arr[Math.floor(this.float() * arr.length)];
  }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.float() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** Draws one entry from a weighted list. */
  weighted(entries, weightOf = (e) => e.w) {
    let total = 0;
    for (const e of entries) total += weightOf(e);
    let r = this.float() * total;
    for (const e of entries) {
      r -= weightOf(e);
      if (r < 0) return e;
    }
    return entries[entries.length - 1];
  }

  get state() {
    return [this.a, this.b, this.c, this.d];
  }
}

const SEED_WORDS = [
  'salt', 'lead', 'bone', 'tide', 'lamp', 'barnacle', 'rust', 'kelp', 'coral', 'trench',
  'sand', 'sail', 'anchor', 'bell', 'fog', 'reef', 'quay', 'hull', 'shell', 'whale',
  'wick', 'keel', 'brine', 'gull', 'wreck', 'lantern', 'dune', 'ash',
];

/** A seed that is easy to read and to say aloud, like "tide-bone-417". */
export function randomSeed(random = Math.random) {
  const word = () => SEED_WORDS[Math.floor(random() * SEED_WORDS.length)];
  return `${word()}-${word()}-${Math.floor(random() * 900) + 100}`;
}
