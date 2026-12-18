// The state of one crossing and the rules that move it. Nothing here depends on the browser:
// the interface calls the public methods and redraws the screen.
import { RNG } from '../core/rng.js';
import { cheb, euclid, line } from '../core/grid.js';
import { computeFov } from '../core/fov.js';
import { distanceField } from '../core/path.js';
import { T, TILES, isHazard } from '../data/tiles.js';
import { BIOMES, STRETCHES, LAMP_RADIUS, LAST_STRETCH, LOW_LIGHT_SQUARES, OIL_MAX, OIL_PER_CAN, milesText } from '../data/biomes.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS, EQUIPMENT, PRICES, AMMO_LOT, itemLabel } from '../data/items.js';
import { PERKS, RELICS, HP_PER_LEVEL, xpToNext } from '../data/perks.js';
import { CALLS, CHASE, randomName } from '../data/lore.js';
import { JUNK, junkAt } from '../data/junk.js';
import { generateLevel, ARENA_RADIUS } from './mapgen.js';
import { populate } from './populate.js';
import { monsterAct, speedOf } from './ai.js';
import {
  damagePlayer, damageMonster, playerFire, playerFan, playerMelee, throwDynamite, makeNoise, shotPath,
} from './combat.js';
import {
  drawChase, setupStalker, stalkerTurn, noticeStalker, stalkerAt, stalkerLeftBehind, describeStalker,
} from './stalker.js';

export const SAVE_VERSION = 2;
const LOG_LIMIT = 200;
const SALT_COST = 5;
const SALT_TURNS = 12;
const FLARE_TURNS = 25;

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x2000) s += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  return btoa(s);
}

function fromBase64(text) {
  const s = atob(text);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

/** "wall" -> "Wall", to start a sentence. */
function cap(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function createPlayer(rng) {
  return {
    name: randomName(rng),
    x: 0,
    y: 0,
    hp: 30,
    hpMax: 30,
    level: 1,
    xp: 0,
    focus: 1,
    focusMax: 3,
    oil: 300,
    lamp: 'auto', // 'auto' lights itself when it gets dark; 'off' stays hooded
    lead: 18,
    salt: 10,
    guns: [{ kind: 'revolver', loaded: 6 }, null],
    hand: 0, // 0 or 1: the firearm in hand; -1: the blade
    melee: 'knife',
    armor: null,
    belt: { poultice: 2, rum: 0, dynamite: 1, flare: 0, oil: 1 },
    perks: [],
    relics: [],
    aim: false, // a dead shot is lined up
    drunk: 0,
    paralyzed: 0,
    paraImmune: 0,
    rooted: 0,
    doused: 0,
    flare: 0,
    evasive: false,
  };
}

export class Game {
  /** Starts a new crossing. */
  static create(seed) {
    const g = new Game();
    g.seed = String(seed);
    g.rng = new RNG(`${g.seed}|game`);
    g.turn = 0;
    g.nextId = 1;
    g.player = createPlayer(g.rng);
    g.stats = { kills: 0, shots: 0, hits: 0, damageTaken: 0, calls: [], farthest: 1, snuffed: 0 };
    g.chase = drawChase(g.seed);
    g.enterLevel(1);
    return g;
  }

  constructor() {
    this.log_ = [];
    this.fx = [];
    this.pending = [];
    this.blasts = [];
    this.blasting = false;
    this.over = null;
    this.interrupt = false;
    this.flags = {};
    this.shop = null;
    this.monsters = [];
    this.items = [];
    this.stalker = null;
    this.chase = { stalked: [], told: false };
    this.entry = [0, 0];
    this.progress = 0;
    this.span = 0;
    this.terrain = 0;
    this.fields = {};
    this.opaque = (x, y) => !TILES[this.map.tiles[y * this.map.w + x]].clear;
  }

  // -------------------------------------------------------------------------
  // The log

  log(text, cls = 'info') {
    this.log_.push({ text, cls, turn: this.turn });
    if (this.log_.length > LOG_LIMIT) this.log_.splice(0, this.log_.length - LOG_LIMIT);
  }

  get messages() {
    return this.log_;
  }

  // -------------------------------------------------------------------------
  // Questions

  tileAt(x, y) {
    const { map } = this;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return T.BEDROCK;
    return map.tiles[y * map.w + x];
  }

  monsterAt(x, y) {
    for (const m of this.monsters) if (m.x === x && m.y === y && !m.dead) return m;
    return null;
  }

  itemsAt(x, y) {
    return this.items.filter((it) => it.x === x && it.y === y);
  }

  has(relic) {
    return this.player.relics.includes(relic);
  }

  perk(id) {
    return this.player.perks.includes(id);
  }

  /** The id of the region this stretch is in. */
  get biomeId() {
    return STRETCHES[this.stretch].biome;
  }

  get biome() {
    return BIOMES[this.biomeId];
  }

  /**
   * How far the Low Light still is. It counts down as you cover the ground between
   * the way in and the way on, and never goes back up.
   */
  get miles() {
    const here = STRETCHES[this.stretch].miles;
    if (this.stretch >= LAST_STRETCH) return 0;
    const next = STRETCHES[this.stretch + 1].miles;
    return Math.max(1, Math.round(here - (here - next) * this.progress));
  }

  /** "The Flats: 70 miles to the Low Light." */
  placeLine() {
    if (this.stretch >= LAST_STRETCH) return `${this.biome.name}.`;
    return `${this.biome.name}: ${milesText(this.miles)}.`;
  }

  ambient() {
    return this.biome.ambient;
  }

  lampRadius() {
    return LAMP_RADIUS + (this.perk('keeper_eye') ? 2 : 0) + (this.has('lens') ? 2 : 0);
  }

  /** Is the lamp lit right now? Left on automatic, it only lights when it is dark. */
  lampLit() {
    const p = this.player;
    return p.lamp === 'auto' && p.oil > 0 && p.doused === 0 && this.lampRadius() > this.ambient() + 1;
  }

  visionRadius() {
    return Math.max(1, this.ambient(), this.lampLit() ? this.lampRadius() : 0);
  }

  armorValue() {
    const p = this.player;
    return (p.armor ? ITEMS[p.armor].armor : 0) + (this.perk('thick_shell') ? 1 : 0);
  }

  dodge() {
    const p = this.player;
    return 5 + (this.perk('light_foot') ? 10 : 0) + (p.armor ? ITEMS[p.armor].dodge : 0)
      + (p.drunk > 0 ? 5 : 0) + (p.evasive ? 30 : 0);
  }

  critChance() {
    return 8 + (this.perk('dead_eye') ? 10 : 0);
  }

  meleeBonus() {
    return (this.perk('butcher') ? 2 : 0) + (this.has('tooth') ? 2 : 0);
  }

  gunCap(kind) {
    return ITEMS[kind].cap + (this.has('cylinder') ? 1 : 0);
  }

  /** The firearm in hand (or the first one, if you are holding the blade). */
  activeGun() {
    const p = this.player;
    return p.hand >= 0 ? p.guns[p.hand] : p.guns[0] || p.guns[1];
  }

  /** Can the creature be hit, or picked as a target? */
  hittable(m) {
    return !m.dead && (m.state !== 'hidden' || this.has('glass_eye'));
  }

  /** Does the creature show on screen as a creature? (Lures and buried ones do not.) */
  revealed(m) {
    if (m.dead) return false;
    if (m.state === 'hidden' || m.state === 'mimic') return this.has('glass_eye');
    return true;
  }

  isVisible(x, y) {
    return this.map.visible[y * this.map.w + x] === 1;
  }

  /** The enemies you can see right now, nearest first. */
  visibleHostiles() {
    const p = this.player;
    return this.monsters
      .filter((m) => this.revealed(m) && !MONSTERS[m.kind].neutral && this.isVisible(m.x, m.y))
      .sort((m1, m2) => euclid(p.x, p.y, m1.x, m1.y) - euclid(p.x, p.y, m2.x, m2.y));
  }

  /** The path of a shot to (tx, ty): the squares it crosses and what stops it. */
  lineOfFire(tx, ty, range) {
    const p = this.player;
    const path = [];
    if (cheb(p.x, p.y, tx, ty) > range) return { path, clear: false, reason: 'range' };
    for (const [x, y] of shotPath(this, tx, ty, range)) {
      const tile = this.tileAt(x, y);
      if (TILES[tile].solid) return { path, clear: false, reason: 'wall' };
      path.push([x, y]);
      if (x === tx && y === ty) return { path, clear: true };
      if (tile === T.BARREL) return { path, clear: false, reason: 'barrel' };
      const m = this.monsterAt(x, y);
      if (m && this.hittable(m) && this.revealed(m)) return { path, clear: false, reason: 'monster' };
    }
    return { path, clear: false, reason: 'range' };
  }

  /** The best target for the gun in hand: the nearest visible enemy with a clear line of fire. */
  autoTarget() {
    const gun = this.activeGun();
    if (!gun) return null;
    const { range } = ITEMS[gun.kind];
    for (const m of this.visibleHostiles()) {
      if (this.lineOfFire(m.x, m.y, range).clear) return m;
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Distance maps, worked out again only when something changes

  terrainChanged() {
    this.terrain++;
  }

  cachedField(name, pass) {
    const { map, player: p } = this;
    const key = `${p.x},${p.y},${this.terrain},${this.stretch}`;
    const hit = this.fields[name];
    if (hit && hit.key === key) return hit.field;
    const field = distanceField(map.w, map.h, [p.y * map.w + p.x], pass);
    this.fields[name] = { key, field };
    return field;
  }

  /** Steps to you from every square, for whatever walks on the ground. */
  walkField() {
    const { tiles } = this.map;
    return this.cachedField('walk', (i) => {
      const t = tiles[i];
      return TILES[t].pass && t !== T.CRUST && t !== T.ANEMONE && t !== T.TIDE;
    });
  }

  flyField() {
    const { tiles } = this.map;
    return this.cachedField('fly', (i) => TILES[tiles[i]].pass || tiles[i] === T.CHASM);
  }

  /** Like walkField, for whatever walks on the tide (the restless dead, and bosses). */
  tideField() {
    const { tiles } = this.map;
    return this.cachedField('tide', (i) => {
      const t = tiles[i];
      return TILES[t].pass && t !== T.CRUST && t !== T.ANEMONE;
    });
  }

  /**
   * Steps to the way on from every square, over safe ground. On the last stretch,
   * where there is no way on, it leads to the door of the Low Light instead.
   */
  exitField() {
    const { map } = this;
    const hit = this.fields.exit;
    if (hit && hit.key === this.terrain) return hit.field;
    const target = this.exit || this.center;
    const { tiles } = map;
    const field = target
      ? distanceField(map.w, map.h, [target[1] * map.w + target[0]], (i) => TILES[tiles[i]].pass && !isHazard(tiles[i]))
      : null;
    this.fields.exit = { key: this.terrain, field };
    return field;
  }

  /** Notes how much of the stretch is behind you. The first call on a stretch sets its length. */
  updateProgress() {
    const field = this.exitField();
    if (!field) return;
    const p = this.player;
    const d = field[p.y * this.map.w + p.x];
    if (d < 0) return;
    if (!this.span) this.span = Math.max(1, d);
    this.progress = Math.max(this.progress, Math.min(1, 1 - d / this.span));
  }

  // -------------------------------------------------------------------------
  // Stretches

  addMonster(spawn) {
    const def = MONSTERS[spawn.kind];
    const m = { id: this.nextId++, hp: def.hp, energy: 0, cd: 0, ...spawn };
    this.monsters.push(m);
    return m;
  }

  enterLevel(stretch, { fall = false } = {}) {
    const level = generateLevel(this.seed, stretch);
    const content = populate(level);
    const p = this.player;
    const first = !this.stretch || STRETCHES[this.stretch].biome !== STRETCHES[stretch].biome;
    const shaken = stalkerLeftBehind(this);

    this.stretch = stretch;
    this.levelSerial = (this.levelSerial || 0) + 1;
    this.map = {
      w: level.w,
      h: level.h,
      tiles: level.tiles,
      explored: new Uint8Array(level.w * level.h),
      visible: new Uint8Array(level.w * level.h),
      ward: new Uint8Array(level.w * level.h),
      tracks: new Uint8Array(level.w * level.h),
    };
    this.exit = level.exit;
    this.center = level.center || null;
    this.flags = {};
    this.shop = null;
    this.fields = {};
    this.terrain++;
    this.monsters = [];
    for (const spawn of content.monsters) this.addMonster(spawn);
    this.items = content.items;
    this.stats.farthest = Math.max(this.stats.farthest, stretch);

    [p.x, p.y] = level.start;
    if (fall) {
      // Whoever drops through the crust comes out anywhere, well away from the way in.
      const spots = [];
      for (let i = 0; i < level.reach.length; i++) {
        if (level.tiles[i] === T.FLOOR && level.reach[i] >= 8 && !this.monsterAt(i % level.w, (i / level.w) | 0)) spots.push(i);
      }
      if (spots.length) {
        const i = level.rng.pick(spots);
        p.x = i % level.w;
        p.y = (i / level.w) | 0;
      }
    }
    this.entry = [p.x, p.y];
    p.rooted = 0;
    p.aim = false;
    if (this.perk('cold_blood')) p.focus = p.focusMax;
    if (this.has('bell')) {
      for (const m of this.monsters) if (m.state === 'wander') m.state = 'sleep';
    }
    if (this.has('compass') && this.exit) {
      this.map.explored[this.exit[1] * this.map.w + this.exit[0]] = 1;
    }
    if (this.center && stretch >= LAST_STRETCH) {
      // The Low Light is what you came all this way for: you know where it stands before your lamp reaches it.
      const [cx, cy] = this.center;
      for (const [dx, dy] of [[0, 0], ...LOW_LIGHT_SQUARES]) this.map.explored[(cy + dy) * this.map.w + cx + dx] = 1;
    }
    setupStalker(this, level);
    this.progress = 0;
    this.span = 0;
    this.updateProgress();

    this.log(this.placeLine(), 'place');
    if (first) this.log(this.biome.intro, 'lore');
    if (shaken) this.log(CHASE.escaped, 'good');
    if (stretch < LAST_STRETCH) {
      if (this.stalker && this.stalker.mode === 'behind') {
        this.log(CHASE.noTracks, 'warn');
      } else if (!fall) {
        this.log(this.chase.told ? CHASE.tracksAgain : CHASE.tracks, 'lore');
        this.chase.told = true;
      }
    }
    if (STRETCHES[stretch].shop) this.log('There is pipe smoke on the air: the Peddler is near.', 'info');
    if (this.items.some((it) => it.kind === 'phone')) this.log(CHASE.phone, 'info');
    this.computeFov();
  }

  // -------------------------------------------------------------------------
  // Sight

  computeFov() {
    const { map, player: p } = this;
    computeFov(map.w, map.h, p.x, p.y, this.visionRadius(), this.opaque, map.visible);
    const sighted = new Map();
    for (let i = 0; i < map.visible.length; i++) if (map.visible[i]) map.explored[i] = 1;
    for (const m of this.monsters) {
      if (m.seen || !this.revealed(m) || !map.visible[m.y * map.w + m.x]) continue;
      m.seen = true;
      if (MONSTERS[m.kind].neutral) continue;
      sighted.set(m.kind, (sighted.get(m.kind) || 0) + 1);
    }
    if (sighted.size) {
      this.interrupt = true;
      const parts = [...sighted].map(([kind, n]) => (n > 1 ? `${MONSTERS[kind].name} (${n})` : MONSTERS[kind].name));
      this.log(`In sight: ${parts.join(', ')}.`, 'warn');
    }
    noticeStalker(this);
  }

  // -------------------------------------------------------------------------
  // The turn

  /**
   * Carries out one action of yours. `fn` returns true if it used up the turn.
   * @returns {boolean} did the turn pass?
   */
  act(fn) {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    this.fx.length = 0;
    if (p.paralyzed > 0) {
      p.paralyzed--;
      if (!p.paralyzed) p.paraImmune = 4;
      this.log('You cannot move.', 'bad');
      this.endTurn();
      return true;
    }
    const spent = fn();
    if (spent && !this.over) this.endTurn();
    return !!spent;
  }

  endTurn() {
    const p = this.player;
    this.turn++;

    if (p.drunk > 0 && --p.drunk === 0) this.log('Your head clears.', 'info');
    if (p.paraImmune > 0) p.paraImmune--;
    if (p.flare > 0) p.flare--;
    if (p.rooted > 0) p.rooted--;
    if (p.doused > 0 && --p.doused === 0 && p.oil > 0) this.log('The flame comes back to the wick.', 'info');
    if (this.perk('whale_heart') && this.turn % 10 === 0 && p.hp < p.hpMax) p.hp++;
    this.burnOil();

    const level = this.levelSerial;
    for (const m of [...this.monsters]) {
      if (this.levelSerial !== level) break; // you dropped into another stretch in the middle of the turn
      if (m.dead) continue;
      if (m.bleed > 0) {
        m.bleed--;
        damageMonster(this, m, 1, { by: 'shot', focus: false });
        if (m.dead) continue;
      }
      m.energy += speedOf(this, m);
      while (m.energy >= 100 && !m.dead && !this.over) {
        m.energy -= 100;
        monsterAct(this, m);
      }
    }

    this.tickEnvironment();
    if (this.levelSerial === level && !this.over) stalkerTurn(this);
    this.monsters = this.monsters.filter((m) => !m.dead);
    p.evasive = false;
    if (!this.over) this.computeFov();
  }

  /** A dry lamp and a can on the belt: you pour one in, without spending the turn. */
  refillLamp() {
    const p = this.player;
    if (p.oil > 0 || p.belt.oil <= 0) return false;
    p.belt.oil--;
    p.oil = OIL_PER_CAN;
    this.log('You pour a can of oil into the dry lamp.', 'info');
    return true;
  }

  burnOil() {
    const p = this.player;
    if (p.lamp === 'auto') this.refillLamp();
    if (!this.lampLit()) return;
    const slow = this.perk('keeper_eye') && this.turn % 3 === 0;
    if (!slow) p.oil--;
    if (p.oil > 0) {
      if (p.oil === 60) this.log('The lamp is almost dry.', 'warn');
      return;
    }
    if (p.belt.oil > 0) {
      p.belt.oil--;
      p.oil = OIL_PER_CAN;
      this.log('The lamp gutters. You pour a can of oil into it.', 'info');
    } else {
      p.oil = 0;
      this.log('The lamp goes out. The dark comes closer.', 'bad');
      this.interrupt = true;
    }
  }

  tickEnvironment() {
    const { map, player: p } = this;
    const { ward, tiles } = map;
    for (let i = 0; i < ward.length; i++) if (ward[i] > 0) ward[i]--;

    const tide = this.flags.tide;
    if (tide && !this.flags.snufferDead && --tide.timer <= 0) {
      tide.timer = 3;
      if (tide.radius > 5) {
        tide.radius--;
        const [cx, cy] = this.center;
        for (let i = 0; i < tiles.length; i++) {
          const far = euclid(i % map.w, (i / map.w) | 0, cx, cy) > tide.radius + 0.5;
          if (far && TILES[tiles[i]].pass && tiles[i] !== T.TIDE) tiles[i] = T.TIDE;
        }
        this.terrainChanged();
        if (tide.radius % 2 === 0) this.log('The tide closes in.', 'warn');
      }
    }

    if (tiles[p.y * map.w + p.x] === T.TIDE) {
      damagePlayer(this, 4, { cause: 'the tide', pierce: true, msg: (n) => `The tide burns like boiling brine (${n}).` });
    }
    for (const m of this.monsters) {
      if (m.dead || tiles[m.y * map.w + m.x] !== T.TIDE) continue;
      const def = MONSTERS[m.kind];
      if (!def.flying && !def.boss && !def.ghost) damageMonster(this, m, 4, { by: 'env' });
    }
  }

  startTide() {
    this.flags.tide = { radius: ARENA_RADIUS, timer: 2 };
  }

  endTide() {
    const { tiles } = this.map;
    delete this.flags.tide;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.TIDE) tiles[i] = T.FLOOR;
    this.terrainChanged();
  }

  // -------------------------------------------------------------------------
  // Your own movement

  /** Is the ground free for your step (creatures aside)? */
  walkable(x, y, dx = 0, dy = 0) {
    const t = this.tileAt(x, y);
    if (!TILES[t].pass) return false;
    if (dx !== 0 && dy !== 0) {
      const p = this.player;
      if (!TILES[this.tileAt(p.x + dx, p.y)].pass && !TILES[this.tileAt(p.x, p.y + dy)].pass) return false;
    }
    return true;
  }

  move(dx, dy) {
    return this.act(() => {
      const p = this.player;
      const nx = p.x + dx;
      const ny = p.y + dy;
      const m = this.monsterAt(nx, ny);
      if (m) {
        if (MONSTERS[m.kind].neutral) {
          this.openShop();
          return false;
        }
        if (m.state === 'mimic' && !this.has('glass_eye')) {
          // You reach for the find; the turn passes and the lure bites.
          return true;
        }
        if (m.state === 'hidden' && !this.has('glass_eye')) return true;
        playerMelee(this, m);
        return true;
      }
      if (stalkerAt(this, nx, ny)) {
        this.log(CHASE.bump, 'info');
        return false;
      }
      const t = this.tileAt(nx, ny);
      if (t === T.BEACON) {
        // The door is in the foot of the tower: there is no reaching it round a corner of the masonry.
        const corner = dx !== 0 && dy !== 0 && !TILES[this.tileAt(nx, p.y)].pass && !TILES[this.tileAt(p.x, ny)].pass;
        if (!corner) return this.touchBeacon();
        this.log('Bare masonry on this side. The door is at the foot of the Low Light, to the south.', 'info');
        return false;
      }
      if (t === T.BARREL) {
        this.log('A fuel drum. Better to hit it from a distance.', 'info');
        return false;
      }
      if (t === T.JUNK) {
        this.log(`${cap(JUNK[junkAt(this.biomeId, nx, ny)])}. You will have to go around.`, 'info');
        return false;
      }
      if (p.rooted > 0 && TILES[t].pass) {
        this.log('Something has hold of your leg.', 'bad');
        return false;
      }
      if (!this.walkable(nx, ny, dx, dy)) return false;
      if (t === T.DOOR) {
        this.map.tiles[ny * this.map.w + nx] = T.DOOR_OPEN;
        this.terrainChanged();
        this.log('You open the door.', 'info');
        return true;
      }
      p.x = nx;
      p.y = ny;
      this.arrive();
      return true;
    });
  }

  /** Roll: two squares at once, and blows aimed at you this turn miss more often. */
  roll(dx, dy) {
    return this.act(() => {
      const p = this.player;
      if (p.focus < 1) {
        this.log('A roll takes 1 focus.', 'warn');
        return false;
      }
      if (p.rooted > 0) {
        this.log('Something has hold of your leg.', 'bad');
        return false;
      }
      let moved = 0;
      for (let k = 0; k < 2; k++) {
        const nx = p.x + dx;
        const ny = p.y + dy;
        const t = this.tileAt(nx, ny);
        if (!this.walkable(nx, ny, dx, dy) || t === T.DOOR || this.monsterAt(nx, ny) || stalkerAt(this, nx, ny)) break;
        p.x = nx;
        p.y = ny;
        moved++;
      }
      if (!moved) {
        this.log('There is no room to roll.', 'warn');
        return false;
      }
      p.focus--;
      p.evasive = true;
      this.log('You roll across the ground.', 'info');
      this.arrive();
      return true;
    });
  }

  wait() {
    return this.act(() => true);
  }

  /** What stepping on a square does: stings, falls, finds. */
  arrive() {
    const p = this.player;
    const { map } = this;
    const i = p.y * map.w + p.x;
    const t = map.tiles[i];
    if (t === T.ANEMONE) {
      damagePlayer(this, 2, {
        cause: 'nettle anemones',
        pierce: true,
        msg: (n) => `The nettle anemones burn your legs (${n}).`,
      });
    }
    if (t === T.CRUST && !this.over) {
      this.fall();
      return;
    }
    if (this.over) return;
    this.updateProgress();
    this.autoPickup();
    if (t === T.STAIRS) this.log('The way on is here.', 'info');
  }

  /** Drags you up to `tiles` squares toward (mx, my). */
  pullPlayer(mx, my, tiles) {
    const p = this.player;
    const stretch = this.stretch;
    for (let k = 0; k < tiles; k++) {
      const [nx, ny] = line(p.x, p.y, mx, my)[0] || [];
      if (nx === undefined || (nx === mx && ny === my)) break;
      if (!TILES[this.tileAt(nx, ny)].pass || this.tileAt(nx, ny) === T.DOOR || this.monsterAt(nx, ny) || stalkerAt(this, nx, ny)) break;
      p.x = nx;
      p.y = ny;
      this.arrive();
      if (this.over || this.stretch !== stretch) return;
    }
  }

  /** Shoves you one square the way of (dx, dy), if there is room. */
  pushPlayer(dx, dy) {
    const p = this.player;
    if (this.has('anchor')) return;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!TILES[this.tileAt(nx, ny)].pass || this.tileAt(nx, ny) === T.DOOR || this.monsterAt(nx, ny) || stalkerAt(this, nx, ny)) return;
    p.x = nx;
    p.y = ny;
    this.arrive();
  }

  fall() {
    const p = this.player;
    this.log('The salt crust gives way under your feet!', 'bad');
    const dmg = Math.min(this.rng.int(3, 6), p.hp - 1);
    if (dmg > 0) {
      p.hp -= dmg;
      this.stats.damageTaken += dmg;
    }
    this.interrupt = true;
    this.fx.push({ type: 'advance' });
    this.enterLevel(this.stretch + 1, { fall: true });
    this.log(`You drop into the hollow under the salt and climb out a long way on${dmg > 0 ? ` (${dmg})` : ''}.`, 'bad');
  }

  /** Takes the way on, if you are standing on it. Does not spend a turn. */
  pressOn() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    if (this.tileAt(p.x, p.y) !== T.STAIRS) {
      this.log('There is no way on here.', 'warn');
      return false;
    }
    if (STRETCHES[this.stretch].boss === 'captain' && !this.flags.captainDead) {
      this.log('The Dry Captain lets nobody go ashore.', 'warn');
      return false;
    }
    this.fx.length = 0;
    this.fx.push({ type: 'advance' });
    this.enterLevel(this.stretch + 1);
    return true;
  }

  touchBeacon() {
    if (!this.flags.snufferDead) {
      this.log('The Snuffer stands between you and the door.', 'warn');
      return false;
    }
    this.pending.push({ type: 'ending' });
    return false;
  }

  chooseEnding(id) {
    if (!this.pending.length || this.pending[0].type !== 'ending') return;
    this.pending.shift();
    this.over = { type: 'won', ending: id };
  }

  // -------------------------------------------------------------------------
  // Guns

  fireAt(x, y) {
    return this.act(() => playerFire(this, x, y));
  }

  fan() {
    return this.act(() => playerFan(this));
  }

  reload() {
    return this.act(() => {
      const p = this.player;
      let gun = this.activeGun();
      if (p.hand < 0) gun = p.guns.find((g) => g && g.loaded < this.gunCap(g.kind)) || gun;
      const cap_ = this.gunCap(gun.kind);
      if (gun.loaded >= cap_) {
        this.log('The gun is already loaded.', 'info');
        return false;
      }
      if (p.lead <= 0) {
        this.log('You are out of lead.', 'warn');
        return false;
      }
      const perTurn = this.perk('gunsmith') ? cap_ : ITEMS[gun.kind].reload;
      const n = Math.min(perTurn, cap_ - gun.loaded, p.lead);
      gun.loaded += n;
      p.lead -= n;
      this.log(`You reload: ${ITEMS[gun.kind].short} ${gun.loaded}/${cap_}.`, 'info');
      return true;
    });
  }

  /** Switches between the firearms and the blade. Does not spend a turn. */
  swapWeapon() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    const order = [0, 1, -1].filter((h) => h < 0 || p.guns[h]);
    p.hand = order[(order.indexOf(p.hand) + 1) % order.length];
    p.aim = false;
    const name = p.hand < 0 ? ITEMS[p.melee].name : ITEMS[p.guns[p.hand].kind].name;
    this.log(`In hand: ${name}.`, 'info');
    return true;
  }

  /** Lines up a dead shot, or gives it up. Does not spend a turn. */
  toggleAim() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    if (!p.aim && p.focus < 1) {
      this.log('A dead shot takes 1 focus.', 'warn');
      return false;
    }
    p.aim = !p.aim;
    this.log(p.aim ? 'You hold your breath: the next shot will not miss.' : 'You let the breath go.', 'info');
    return true;
  }

  /** Turns the lamp up, or hoods it. Does not spend a turn. */
  toggleLamp() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    p.lamp = p.lamp === 'auto' ? 'off' : 'auto';
    if (p.lamp === 'auto') this.refillLamp();
    if (p.lamp === 'off') this.log('You hood the lamp. In the dark you see less, and are seen less.', 'info');
    else if (p.oil <= 0) this.log('The lamp is dry.', 'warn');
    else if (this.lampRadius() <= this.ambient() + 1) this.log('Lamp ready. There is light to spare here; it will turn itself up when it gets dark.', 'info');
    else this.log('You turn up the lamp.', 'info');
    this.computeFov();
    return true;
  }

  // -------------------------------------------------------------------------
  // Salt

  saltCost() {
    return this.perk('salter') ? 3 : SALT_COST;
  }

  saltCircle() {
    return this.act(() => {
      const p = this.player;
      const { map } = this;
      const cost = this.saltCost();
      if (p.salt < cost) {
        this.log(`A salt circle takes ${cost} salt.`, 'warn');
        return false;
      }
      p.salt -= cost;
      const turns = SALT_TURNS * (this.perk('salter') ? 2 : 1);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = p.x + dx;
          const y = p.y + dy;
          if (TILES[this.tileAt(x, y)].pass) map.ward[y * map.w + x] = turns;
        }
      }
      this.log('You pour a circle of salt on the ground. The dead will not cross it.', 'good');
      this.fx.push({ type: 'ward', x: p.x, y: p.y });
      return true;
    });
  }

  // -------------------------------------------------------------------------
  // Finds

  /** Picks up by itself whatever needs no choosing; gear waits for you to take it. */
  autoPickup() {
    const p = this.player;
    const here = this.itemsAt(p.x, p.y);
    for (const it of here) {
      const def = ITEMS[it.kind];
      if (def && EQUIPMENT.includes(it.kind)) {
        this.log(`On the ground: ${this.describeItem(it)}.`, 'info');
        this.interrupt = true;
        continue;
      }
      this.items.splice(this.items.indexOf(it), 1);
      this.acquire(it);
    }
  }

  describeItem(it) {
    if (it.kind === 'relic') return RELICS[it.relic].name;
    const def = ITEMS[it.kind];
    if (def.type === 'gun') return `${def.name} (damage ${def.dmg[0]}–${def.dmg[1]}, ${def.cap} ${def.cap > 1 ? 'shots' : 'shot'})`;
    if (def.type === 'melee') return `${def.name} (damage ${def.dmg[0]}–${def.dmg[1]})`;
    if (def.type === 'armor') return `${def.name} (armor ${def.armor})`;
    return itemLabel(it.kind, it.qty);
  }

  /** Adds a find to what you carry. */
  acquire(it) {
    const p = this.player;
    const def = ITEMS[it.kind];
    const bonus = this.perk('scavenger') ? 1.5 : 1;
    if (it.kind === 'relic') {
      if (p.relics.includes(it.relic)) {
        p.salt += 30;
        this.log(`Another ${RELICS[it.relic].name}. You break it up for trade: +30 salt.`, 'good');
      } else {
        p.relics.push(it.relic);
        this.log(`Relic: ${RELICS[it.relic].name}. ${RELICS[it.relic].desc}`, 'lore');
        if (it.relic === 'compass' && this.exit) this.map.explored[this.exit[1] * this.map.w + this.exit[0]] = 1;
      }
      this.interrupt = true;
      return;
    }
    switch (def.type) {
      case 'ammo': {
        const n = Math.ceil(it.qty * bonus);
        p.lead += n;
        this.log(`+${n} lead.`, 'good');
        break;
      }
      case 'salt': {
        const n = Math.ceil(it.qty * bonus);
        p.salt += n;
        this.log(`+${n} salt.`, 'good');
        break;
      }
      case 'use':
        p.belt[it.kind] += it.qty;
        this.log(`You stow: ${itemLabel(it.kind, it.qty)}.${it.gift ? ` ${CHASE.gift}` : ''}`, 'good');
        break;
      case 'pearl':
        p.hpMax += 4;
        p.hp += 4;
        this.log('You swallow the pearl. Something old and stubborn settles in your chest: +4 maximum health.', 'good');
        break;
      case 'call':
        if (!this.stats.calls.includes(it.n)) this.stats.calls.push(it.n);
        this.log(`A telephone, ringing. You pick up: "${CALLS[it.n].title}".`, 'lore');
        this.pending.push({ type: 'call', n: it.n });
        this.gainXp(4 + this.stretch * 2);
        this.interrupt = true;
        break;
      default:
        this.equip(it);
    }
  }

  /** Puts on or draws a piece of gear; the old one stays on the ground. */
  equip(it) {
    const p = this.player;
    const def = ITEMS[it.kind];
    const dropOld = (old) => this.items.push({ ...old, x: p.x, y: p.y, qty: 1 });
    if (def.type === 'gun') {
      const owned = p.guns.find((g) => g && g.kind === it.kind);
      if (owned) {
        const n = it.loaded || 0;
        p.lead += n;
        this.log(`You already carry a ${def.name}. You strip the rounds from this one: +${n} lead.`, 'good');
        return;
      }
      const gun = { kind: it.kind, loaded: it.loaded ?? def.cap };
      if (!p.guns[1]) {
        p.guns[1] = gun;
        p.hand = 1;
      } else {
        const slot = p.hand >= 0 ? p.hand : 1;
        dropOld({ kind: p.guns[slot].kind, loaded: p.guns[slot].loaded });
        p.guns[slot] = gun;
        p.hand = slot;
      }
      this.log(`You draw the ${def.name}. ${def.desc}`, 'good');
    } else if (def.type === 'melee') {
      dropOld({ kind: p.melee });
      p.melee = it.kind;
      this.log(`You switch to the ${def.name} (damage ${def.dmg[0]}–${def.dmg[1]}).`, 'good');
    } else if (def.type === 'armor') {
      if (p.armor) dropOld({ kind: p.armor });
      p.armor = it.kind;
      this.log(`You put on the ${def.name}. ${def.desc}`, 'good');
    }
  }

  /** Takes the gear lying on the ground under you. */
  pickup() {
    return this.act(() => {
      const p = this.player;
      const it = this.itemsAt(p.x, p.y).find((i) => EQUIPMENT.includes(i.kind));
      if (!it) {
        this.log('There is nothing here to pick up.', 'info');
        return false;
      }
      this.items.splice(this.items.indexOf(it), 1);
      this.equip(it);
      return true;
    });
  }

  /**
   * Uses something from the belt. Dynamite needs a target.
   * @returns {boolean | 'target'} 'target' when you still have to choose where to throw
   */
  useItem(kind, tx, ty) {
    const p = this.player;
    if (this.over || this.pending.length) return false;
    if (!p.belt[kind]) {
      this.log(`You have no ${ITEMS[kind].name}.`, 'warn');
      return false;
    }
    if (kind === 'dynamite' && tx === undefined) return 'target';
    return this.act(() => {
      const heal = (n) => {
        const amount = Math.min(p.hpMax - p.hp, Math.ceil(n * (this.has('canteen') ? 1.5 : 1)));
        p.hp += amount;
        return amount;
      };
      switch (kind) {
        case 'poultice':
          if (p.hp >= p.hpMax) {
            this.log('There is no wound to close.', 'info');
            return false;
          }
          p.belt.poultice--;
          this.log(`You press the poultice to the wound (+${heal(12)}).`, 'good');
          return true;
        case 'rum':
          p.belt.rum--;
          p.drunk = 25;
          if (p.focus < p.focusMax) p.focus++;
          this.log(`The rum burns going down (+${heal(6)}). Your courage rises; your aim, not so much.`, 'good');
          return true;
        case 'oil':
          if (p.oil > OIL_MAX - 40) {
            this.log('The lamp is already full.', 'info');
            return false;
          }
          p.belt.oil--;
          p.oil = Math.min(OIL_MAX, p.oil + OIL_PER_CAN);
          this.log('You refill the lamp.', 'good');
          return true;
        case 'flare':
          p.belt.flare--;
          p.flare = FLARE_TURNS;
          this.map.explored.fill(1);
          this.log('The flare climbs and hangs in the dark. For a moment the whole seabed shows.', 'good');
          makeNoise(this, p.x, p.y, 6);
          return true;
        case 'dynamite':
          return throwDynamite(this, tx, ty);
        default:
          return false;
      }
    });
  }

  // -------------------------------------------------------------------------
  // Getting better

  gainXp(n) {
    const p = this.player;
    p.xp += n;
    while (p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      p.hpMax += HP_PER_LEVEL;
      p.hp = Math.min(p.hpMax, p.hp + HP_PER_LEVEL);
      this.log(`You reach level ${p.level}.`, 'good');
      this.interrupt = true;
      const pool = Object.keys(PERKS).filter((id) => !p.perks.includes(id));
      if (pool.length) {
        this.rng.shuffle(pool);
        this.pending.push({ type: 'levelup', choices: pool.slice(0, 3) });
      }
    }
  }

  choosePerk(index) {
    const head = this.pending[0];
    if (!head || head.type !== 'levelup') return;
    const id = head.choices[index];
    if (!id) return;
    this.pending.shift();
    const p = this.player;
    p.perks.push(id);
    if (id === 'tanned_hide') {
      p.hpMax += 6;
      p.hp += 6;
    } else if (id === 'cold_blood') {
      p.focusMax++;
      p.focus = p.focusMax;
    } else if (id === 'dynamiter') {
      p.belt.dynamite++;
    }
    this.log(`Skill: ${PERKS[id].name}. ${PERKS[id].desc}`, 'lore');
    this.computeFov();
  }

  /** Closes the window of a telephone call, or of the Peddler's stall. */
  dismiss() {
    const head = this.pending[0];
    if (head && (head.type === 'call' || head.type === 'shop')) this.pending.shift();
  }

  // -------------------------------------------------------------------------
  // The Peddler

  openShop() {
    if (!this.shop) this.shop = this.buildShop();
    this.pending.push({ type: 'shop' });
  }

  buildShop() {
    const p = this.player;
    const s = this.stretch;
    const stock = [
      { kind: 'lead', qty: AMMO_LOT, price: PRICES.lead },
      { kind: 'lead', qty: AMMO_LOT, price: PRICES.lead },
      { kind: 'poultice', qty: 1, price: PRICES.poultice },
      { kind: 'oil', qty: 1, price: PRICES.oil },
    ];
    const extra = this.rng.pick(['dynamite', 'rum', 'flare', 'poultice']);
    stock.push({ kind: extra, qty: 1, price: PRICES[extra] });

    const better = (id) => {
      const def = ITEMS[id];
      if (def.minStretch > s + 1) return false;
      if (def.type === 'gun') return !p.guns.some((g) => g && g.kind === id);
      if (def.type === 'melee') return def.dmg[1] > ITEMS[p.melee].dmg[1];
      return def.armor > (p.armor ? ITEMS[p.armor].armor : 0);
    };
    const gear = this.rng.shuffle(EQUIPMENT.filter(better)).slice(0, 2);
    for (const id of gear) stock.push({ kind: id, qty: 1, price: ITEMS[id].price });

    const relics = Object.keys(RELICS).filter((id) => !p.relics.includes(id));
    if (relics.length) stock.push({ kind: 'relic', relic: this.rng.pick(relics), qty: 1, price: PRICES.relic + s * 3 });
    if (s >= 4) stock.push({ kind: 'pearl', qty: 1, price: PRICES.pearl });
    stock.push({ kind: 'mend', qty: 1, price: PRICES.mend + s * 3 });
    return { stock };
  }

  /** The name of one of the Peddler's offers. */
  offerLabel(offer) {
    if (offer.kind === 'mend') return 'a full mending (restores all health)';
    if (offer.kind === 'relic') return RELICS[offer.relic].name;
    return this.describeItem(offer);
  }

  offerDesc(offer) {
    if (offer.kind === 'mend') return 'The Peddler stitches, cauterises and asks no questions.';
    if (offer.kind === 'relic') return RELICS[offer.relic].desc;
    return ITEMS[offer.kind].desc;
  }

  buy(index) {
    const head = this.pending[0];
    if (!head || head.type !== 'shop') return false;
    const p = this.player;
    const offer = this.shop.stock[index];
    if (!offer) return false;
    if (p.salt < offer.price) {
      this.log(`Not enough salt: it costs ${offer.price} and you have ${p.salt}.`, 'warn');
      return false;
    }
    if (offer.kind === 'mend' && p.hp >= p.hpMax) {
      this.log('"You are in one piece. Keep your salt," says the Peddler.', 'info');
      return false;
    }
    p.salt -= offer.price;
    this.shop.stock.splice(index, 1);
    if (offer.kind === 'mend') {
      p.hp = p.hpMax;
      this.log('The Peddler mends you with fishing line and an irritating calm.', 'good');
    } else if (offer.kind === 'lead') {
      // Bought lead gets no Scavenger bonus: the Peddler counts every round.
      p.lead += offer.qty;
      this.log(`+${offer.qty} lead.`, 'good');
    } else {
      this.acquire({ ...offer });
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Looking

  /** Says what is on a square, for the look mode. */
  describe(x, y) {
    const { map, player: p } = this;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return '';
    const i = y * map.w + x;
    if (!map.explored[i]) return 'You have not seen this place yet.';
    const parts = [];
    const visible = map.visible[i] === 1;
    if (x === p.x && y === p.y) parts.push(`${p.name}: you.`);
    if (visible && stalkerAt(this, x, y)) parts.push(describeStalker(this));
    const m = this.monsterAt(x, y);
    const sensed = m && this.senses(m);
    if (m && (visible || sensed)) {
      const def = MONSTERS[m.kind];
      if (m.state === 'mimic' && !this.has('glass_eye')) {
        parts.push('A can of lamp oil. It seems to be breathing.');
      } else if (this.revealed(m)) {
        const health = def.neutral ? '' : m.hp >= def.hp ? ' Unhurt.' : m.hp * 2 > def.hp ? ' Lightly wounded.' : ' Badly wounded.';
        const mood = { sleep: ' Asleep.', wander: ' Has not noticed you.', wait: ' Waiting.', hidden: ' Buried.', mimic: ' Disguised as a lure.' }[m.state] || '';
        parts.push(`${cap(def.name)}. ${def.desc}${health}${mood}`);
      }
    }
    if (visible || map.explored[i]) {
      for (const it of this.itemsAt(x, y)) parts.push(`${cap(this.describeItem(it))}.`);
    }
    if (map.ward[i] > 0 && visible) parts.push('Salt poured on the ground.');
    const tile = map.tiles[i];
    if (map.tracks[i] && (tile === T.FLOOR || tile === T.RUBBLE)) parts.push(CHASE.lookTracks);
    if (tile === T.JUNK) parts.push(`${cap(JUNK[junkAt(this.biomeId, x, y)])}.`);
    else if (this.lowLightAt(x, y)) parts.push('The Low Light. Nobody has ever seen it lit.');
    else if (tile !== T.FLOOR || !parts.length) parts.push(`${cap(TILES[tile].name)}.`);
    return parts.join(' ');
  }

  /** Is this square part of the masonry of the Low Light (not its door)? */
  lowLightAt(x, y) {
    if (!this.center || this.stretch < LAST_STRETCH || this.tileAt(x, y) !== T.BEDROCK) return false;
    const [cx, cy] = this.center;
    return LOW_LIGHT_SQUARES.some(([dx, dy]) => x === cx + dx && y === cy + dy);
  }

  /** Do you sense the creature without seeing it? (a flare, or the pocket radio) */
  senses(m) {
    const p = this.player;
    if (!this.revealed(m)) return false;
    if (p.flare > 0) return true;
    return this.has('radio') && euclid(p.x, p.y, m.x, m.y) <= 9;
  }

  // -------------------------------------------------------------------------
  // The end, and the score

  score() {
    const p = this.player;
    return this.stats.farthest * 100 + p.level * 20 + this.stats.kills * 5 + (this.over && this.over.type === 'won' ? 1500 : 0);
  }

  summary() {
    const p = this.player;
    return {
      name: p.name,
      seed: this.seed,
      result: this.over ? this.over.type : 'playing',
      ending: this.over && this.over.ending,
      cause: this.over && this.over.cause,
      stretch: this.stretch,
      miles: this.miles,
      place: this.biome.name,
      level: p.level,
      turns: this.turn,
      kills: this.stats.kills,
      shots: this.stats.shots,
      hits: this.stats.hits,
      calls: this.stats.calls.length,
      snuffed: this.stats.snuffed || 0,
      score: this.score(),
    };
  }

  // -------------------------------------------------------------------------
  // Saving and loading

  serialize() {
    const { map } = this;
    const sparse = (bytes) => {
      const list = [];
      for (let i = 0; i < bytes.length; i++) if (bytes[i]) list.push([i, bytes[i]]);
      return list;
    };
    return {
      v: SAVE_VERSION,
      seed: this.seed,
      rng: this.rng.state,
      turn: this.turn,
      stretch: this.stretch,
      nextId: this.nextId,
      map: {
        w: map.w,
        h: map.h,
        tiles: toBase64(map.tiles),
        explored: toBase64(map.explored),
        ward: sparse(map.ward),
        tracks: sparse(map.tracks),
      },
      exit: this.exit,
      center: this.center,
      entry: this.entry,
      progress: this.progress,
      span: this.span,
      chase: JSON.parse(JSON.stringify(this.chase)),
      stalker: JSON.parse(JSON.stringify(this.stalker)),
      player: JSON.parse(JSON.stringify(this.player)),
      monsters: JSON.parse(JSON.stringify(this.monsters.filter((m) => !m.dead))),
      items: JSON.parse(JSON.stringify(this.items)),
      shop: JSON.parse(JSON.stringify(this.shop)),
      flags: JSON.parse(JSON.stringify(this.flags)),
      stats: JSON.parse(JSON.stringify(this.stats)),
      pending: JSON.parse(JSON.stringify(this.pending)),
      log: this.log_.slice(-60),
      over: this.over,
    };
  }

  /** Rebuilds a saved crossing. Throws if it does not recognise the format. */
  static load(data) {
    if (!data || data.v !== SAVE_VERSION) throw new Error('Unknown saved game format.');
    const g = new Game();
    g.seed = data.seed;
    g.rng = new RNG(data.rng);
    g.turn = data.turn;
    g.stretch = data.stretch;
    g.nextId = data.nextId;
    const size = data.map.w * data.map.h;
    g.map = {
      w: data.map.w,
      h: data.map.h,
      tiles: fromBase64(data.map.tiles),
      explored: fromBase64(data.map.explored),
      visible: new Uint8Array(size),
      ward: new Uint8Array(size),
      tracks: new Uint8Array(size),
    };
    if (g.map.tiles.length !== size || g.map.explored.length !== size) throw new Error('The saved map is damaged.');
    for (const [i, turns] of data.map.ward) g.map.ward[i] = turns;
    for (const [i, kind] of data.map.tracks || []) g.map.tracks[i] = kind;
    g.exit = data.exit;
    g.center = data.center;
    g.entry = data.entry || [data.player.x, data.player.y];
    g.progress = data.progress || 0;
    g.span = data.span || 0;
    g.chase = data.chase || { stalked: [], told: true };
    g.stalker = data.stalker || null;
    g.player = data.player;
    g.monsters = data.monsters;
    g.items = data.items;
    g.shop = data.shop;
    g.flags = data.flags || {};
    g.stats = data.stats;
    g.pending = data.pending || [];
    g.log_ = data.log || [];
    g.over = data.over || null;
    g.computeFov();
    g.interrupt = false;
    return g;
  }
}

export { LAST_STRETCH };
