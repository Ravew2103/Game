// O estado de uma descida e as regras que o movem. Não depende do navegador:
// a interface chama os métodos públicos e redesenha a tela.
import { RNG } from '../core/rng.js';
import { cheb, euclid, line } from '../core/grid.js';
import { computeFov } from '../core/fov.js';
import { distanceField } from '../core/path.js';
import { T, TILES } from '../data/tiles.js';
import { BIOMES, DEPTHS, LAMP_RADIUS, MAX_DEPTH, OIL_MAX } from '../data/biomes.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS, EQUIPMENT, PRICES, AMMO_LOT, itemLabel } from '../data/items.js';
import { PERKS, RELICS, HP_PER_LEVEL, xpToNext } from '../data/perks.js';
import { BOTTLES, randomName } from '../data/lore.js';
import { generateLevel, ARENA_RADIUS } from './mapgen.js';
import { populate } from './populate.js';
import { monsterAct, speedOf } from './ai.js';
import {
  damagePlayer, damageMonster, playerFire, playerFan, playerMelee, throwDynamite, makeNoise, shotPath,
} from './combat.js';

export const SAVE_VERSION = 1;
const LOG_LIMIT = 200;
const SALT_COST = 5;
const SALT_TURNS = 12;
const OIL_PER_CAN = 200;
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

function createPlayer(rng) {
  return {
    name: randomName(rng),
    x: 0,
    y: 0,
    hp: 30,
    hpMax: 30,
    level: 1,
    xp: 0,
    foco: 1,
    focoMax: 3,
    oil: 300,
    lamp: 'auto', // 'auto' acende quando escurece; 'off' fica apagado
    chumbo: 18,
    sal: 10,
    guns: [{ kind: 'revolver', loaded: 6 }, null],
    hand: 0, // 0 ou 1: arma de fogo em punho; -1: lâmina
    melee: 'faca',
    armor: null,
    belt: { emplastro: 2, rum: 0, dinamite: 1, sinalizador: 0, oleo: 1 },
    perks: [],
    relics: [],
    aim: false, // tiro certeiro preparado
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
  /** Começa uma descida nova. */
  static create(seed) {
    const g = new Game();
    g.seed = String(seed);
    g.rng = new RNG(`${g.seed}|jogo`);
    g.turn = 0;
    g.nextId = 1;
    g.player = createPlayer(g.rng);
    g.stats = { kills: 0, shots: 0, hits: 0, damageTaken: 0, bottles: [], maxDepth: 1 };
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
    this.terrain = 0;
    this.fields = {};
    this.opaque = (x, y) => !TILES[this.map.tiles[y * this.map.w + x]].clear;
  }

  // -------------------------------------------------------------------------
  // Diário

  log(text, cls = 'info') {
    this.log_.push({ text, cls, turn: this.turn });
    if (this.log_.length > LOG_LIMIT) this.log_.splice(0, this.log_.length - LOG_LIMIT);
  }

  get messages() {
    return this.log_;
  }

  // -------------------------------------------------------------------------
  // Consultas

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

  get biome() {
    return BIOMES[DEPTHS[this.depth].biome];
  }

  get fathoms() {
    return DEPTHS[this.depth].fathoms;
  }

  ambient() {
    return this.biome.ambient;
  }

  lampRadius() {
    return LAMP_RADIUS + (this.perk('faroleiro') ? 2 : 0) + (this.has('lente') ? 2 : 0);
  }

  /** O lampião está aceso agora? No modo automático, só acende se estiver escuro. */
  lampLit() {
    const p = this.player;
    return p.lamp === 'auto' && p.oil > 0 && p.doused === 0 && this.lampRadius() > this.ambient() + 1;
  }

  visionRadius() {
    return Math.max(1, this.ambient(), this.lampLit() ? this.lampRadius() : 0);
  }

  armorValue() {
    const p = this.player;
    return (p.armor ? ITEMS[p.armor].armor : 0) + (this.perk('casca') ? 1 : 0);
  }

  dodge() {
    const p = this.player;
    return 5 + (this.perk('pe_leve') ? 10 : 0) + (p.armor ? ITEMS[p.armor].dodge : 0)
      + (p.drunk > 0 ? 5 : 0) + (p.evasive ? 30 : 0);
  }

  critChance() {
    return 8 + (this.perk('olho_morto') ? 10 : 0);
  }

  meleeBonus() {
    return (this.perk('acougueiro') ? 2 : 0) + (this.has('dente') ? 2 : 0);
  }

  gunCap(kind) {
    return ITEMS[kind].cap + (this.has('tambor') ? 1 : 0);
  }

  /** A arma de fogo em punho (ou a primeira, se a lâmina estiver na mão). */
  activeGun() {
    const p = this.player;
    return p.hand >= 0 ? p.guns[p.hand] : p.guns[0] || p.guns[1];
  }

  /** A criatura pode ser atingida ou escolhida como alvo? */
  hittable(m) {
    return !m.dead && (m.state !== 'hidden' || this.has('olho_vidro'));
  }

  /** A criatura aparece na tela como criatura? (Iscas e enterradas não.) */
  revealed(m) {
    if (m.dead) return false;
    if (m.state === 'hidden' || m.state === 'mimic') return this.has('olho_vidro');
    return true;
  }

  isVisible(x, y) {
    return this.map.visible[y * this.map.w + x] === 1;
  }

  /** Inimigos que você está vendo agora, do mais próximo ao mais distante. */
  visibleHostiles() {
    const p = this.player;
    return this.monsters
      .filter((m) => this.revealed(m) && !MONSTERS[m.kind].neutral && this.isVisible(m.x, m.y))
      .sort((m1, m2) => euclid(p.x, p.y, m1.x, m1.y) - euclid(p.x, p.y, m2.x, m2.y));
  }

  /** O caminho de um tiro até (tx, ty): pontos percorridos e o que o detém. */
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

  /** O melhor alvo para a arma em punho: o inimigo visível mais próximo com linha de tiro livre. */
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
  // Mapas de distância até você, recalculados só quando algo muda

  terrainChanged() {
    this.terrain++;
  }

  cachedField(name, pass) {
    const { map, player: p } = this;
    const key = `${p.x},${p.y},${this.terrain},${this.depth}`;
    const hit = this.fields[name];
    if (hit && hit.key === key) return hit.field;
    const field = distanceField(map.w, map.h, [p.y * map.w + p.x], pass);
    this.fields[name] = { key, field };
    return field;
  }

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

  /** Como walkField, para quem anda sobre a maré (assombrações e chefes). */
  tideField() {
    const { tiles } = this.map;
    return this.cachedField('tide', (i) => {
      const t = tiles[i];
      return TILES[t].pass && t !== T.CRUST && t !== T.ANEMONE;
    });
  }

  // -------------------------------------------------------------------------
  // Níveis

  addMonster(spawn) {
    const def = MONSTERS[spawn.kind];
    const m = { id: this.nextId++, hp: def.hp, energy: 0, cd: 0, ...spawn };
    this.monsters.push(m);
    return m;
  }

  enterLevel(depth, { fall = false } = {}) {
    const level = generateLevel(this.seed, depth);
    const content = populate(level);
    const p = this.player;
    const first = !this.depth || DEPTHS[this.depth].biome !== DEPTHS[depth].biome;

    this.depth = depth;
    this.levelSerial = (this.levelSerial || 0) + 1;
    this.map = {
      w: level.w,
      h: level.h,
      tiles: level.tiles,
      explored: new Uint8Array(level.w * level.h),
      visible: new Uint8Array(level.w * level.h),
      ward: new Uint8Array(level.w * level.h),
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
    this.stats.maxDepth = Math.max(this.stats.maxDepth, depth);

    [p.x, p.y] = level.start;
    if (fall) {
      // Quem despenca cai em qualquer canto, longe da entrada.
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
    p.rooted = 0;
    p.aim = false;
    if (this.perk('sangue_frio')) p.foco = p.focoMax;
    if (this.has('sino')) {
      for (const m of this.monsters) if (m.state === 'wander') m.state = 'sleep';
    }
    if (this.has('bussola') && this.exit) {
      this.map.explored[this.exit[1] * this.map.w + this.exit[0]] = 1;
    }

    this.log(`${this.biome.name}, ${this.fathoms} braças.`, 'place');
    if (first) this.log(this.biome.intro, 'lore');
    if (DEPTHS[depth].shop) this.log('Há fumaça de cachimbo no ar: o Mascate está por perto.', 'info');
    this.computeFov();
  }

  // -------------------------------------------------------------------------
  // Visão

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
      this.log(`À vista: ${parts.join(', ')}.`, 'warn');
    }
  }

  // -------------------------------------------------------------------------
  // O turno

  /**
   * Executa uma ação de quem joga. `fn` devolve true se gastou o turno.
   * @returns {boolean} o turno passou?
   */
  act(fn) {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    this.fx.length = 0;
    if (p.paralyzed > 0) {
      p.paralyzed--;
      if (!p.paralyzed) p.paraImmune = 4;
      this.log('Você não consegue se mexer.', 'bad');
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

    if (p.drunk > 0 && --p.drunk === 0) this.log('A cabeça desanuvia.', 'info');
    if (p.paraImmune > 0) p.paraImmune--;
    if (p.flare > 0) p.flare--;
    if (p.rooted > 0) p.rooted--;
    if (p.doused > 0 && --p.doused === 0 && p.oil > 0) this.log('A chama volta ao pavio.', 'info');
    if (this.perk('coracao') && this.turn % 10 === 0 && p.hp < p.hpMax) p.hp++;
    this.burnOil();

    const level = this.levelSerial;
    for (const m of [...this.monsters]) {
      if (this.levelSerial !== level) break; // você caiu para outro nível no meio do turno
      if (m.dead) continue;
      if (m.bleed > 0) {
        m.bleed--;
        damageMonster(this, m, 1, { by: 'shot', foco: false });
        if (m.dead) continue;
      }
      m.energy += speedOf(this, m);
      while (m.energy >= 100 && !m.dead && !this.over) {
        m.energy -= 100;
        monsterAct(this, m);
      }
    }

    this.tickEnvironment();
    this.monsters = this.monsters.filter((m) => !m.dead);
    p.evasive = false;
    if (!this.over) this.computeFov();
  }

  /** Lampião seco e lata no cinto: você despeja uma, sem gastar o turno. */
  refillLamp() {
    const p = this.player;
    if (p.oil > 0 || p.belt.oleo <= 0) return false;
    p.belt.oleo--;
    p.oil = OIL_PER_CAN;
    this.log('Você despeja uma lata de óleo no lampião seco.', 'info');
    return true;
  }

  burnOil() {
    const p = this.player;
    if (p.lamp === 'auto') this.refillLamp();
    if (!this.lampLit()) return;
    const slow = this.perk('faroleiro') && this.turn % 3 === 0;
    if (!slow) p.oil--;
    if (p.oil > 0) {
      if (p.oil === 60) this.log('O lampião está quase seco.', 'warn');
      return;
    }
    if (p.belt.oleo > 0) {
      p.belt.oleo--;
      p.oil = OIL_PER_CAN;
      this.log('O lampião engasga. Você despeja uma lata de óleo nele.', 'info');
    } else {
      p.oil = 0;
      this.log('O lampião apaga. O escuro chega mais perto.', 'bad');
      this.interrupt = true;
    }
  }

  tickEnvironment() {
    const { map, player: p } = this;
    const { ward, tiles } = map;
    for (let i = 0; i < ward.length; i++) if (ward[i] > 0) ward[i]--;

    const tide = this.flags.tide;
    if (tide && !this.flags.guardaDead && --tide.timer <= 0) {
      tide.timer = 3;
      if (tide.radius > 5) {
        tide.radius--;
        const [cx, cy] = this.center;
        for (let i = 0; i < tiles.length; i++) {
          const far = euclid(i % map.w, (i / map.w) | 0, cx, cy) > tide.radius + 0.5;
          if (far && TILES[tiles[i]].pass && tiles[i] !== T.TIDE) tiles[i] = T.TIDE;
        }
        this.terrainChanged();
        if (tide.radius % 2 === 0) this.log('A maré aperta o cerco.', 'warn');
      }
    }

    if (tiles[p.y * map.w + p.x] === T.TIDE) {
      damagePlayer(this, 4, { cause: 'a maré', pierce: true, msg: (n) => `A maré queima como salmoura fervendo (${n}).` });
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
  // Movimento de quem joga

  /** Terreno livre para o seu passo (sem contar criaturas)? */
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
        if (m.state === 'mimic' && !this.has('olho_vidro')) {
          // Você estende a mão para o achado; o turno passa e a isca morde.
          return true;
        }
        if (m.state === 'hidden' && !this.has('olho_vidro')) return true;
        playerMelee(this, m);
        return true;
      }
      const t = this.tileAt(nx, ny);
      if (t === T.BEACON) return this.touchBeacon();
      if (t === T.BARREL) {
        this.log('Um barril de pólvora. Melhor acertá-lo de longe.', 'info');
        return false;
      }
      if (p.rooted > 0 && TILES[t].pass) {
        this.log('Algo segura a sua perna.', 'bad');
        return false;
      }
      if (!this.walkable(nx, ny, dx, dy)) return false;
      if (t === T.DOOR) {
        this.map.tiles[ny * this.map.w + nx] = T.DOOR_OPEN;
        this.terrainChanged();
        this.log('Você abre a porta.', 'info');
        return true;
      }
      p.x = nx;
      p.y = ny;
      this.arrive();
      return true;
    });
  }

  /** Rolamento: duas casas de uma vez, e os golpes deste turno erram mais. */
  roll(dx, dy) {
    return this.act(() => {
      const p = this.player;
      if (p.foco < 1) {
        this.log('Rolar pede 1 de foco.', 'warn');
        return false;
      }
      if (p.rooted > 0) {
        this.log('Algo segura a sua perna.', 'bad');
        return false;
      }
      let moved = 0;
      for (let k = 0; k < 2; k++) {
        const nx = p.x + dx;
        const ny = p.y + dy;
        const t = this.tileAt(nx, ny);
        if (!this.walkable(nx, ny, dx, dy) || t === T.DOOR || this.monsterAt(nx, ny)) break;
        p.x = nx;
        p.y = ny;
        moved++;
      }
      if (!moved) {
        this.log('Não há espaço para rolar.', 'warn');
        return false;
      }
      p.foco--;
      p.evasive = true;
      this.log('Você rola pelo chão.', 'info');
      this.arrive();
      return true;
    });
  }

  wait() {
    return this.act(() => true);
  }

  /** Efeitos de pisar numa casa: queimaduras, quedas, achados. */
  arrive() {
    const p = this.player;
    const { map } = this;
    const i = p.y * map.w + p.x;
    const t = map.tiles[i];
    if (t === T.ANEMONE) {
      damagePlayer(this, 2, {
        cause: 'anêmonas-urtiga',
        pierce: true,
        msg: (n) => `As anêmonas-urtiga queimam as suas pernas (${n}).`,
      });
    }
    if (t === T.CRUST && !this.over) {
      this.fall();
      return;
    }
    if (this.over) return;
    this.autoPickup();
    if (t === T.STAIRS) this.log('A descida fica aqui.', 'info');
  }

  /** Arrasta você até `tiles` casas na direção de (mx, my). */
  pullPlayer(mx, my, tiles) {
    const p = this.player;
    const depth = this.depth;
    for (let k = 0; k < tiles; k++) {
      const [nx, ny] = line(p.x, p.y, mx, my)[0] || [];
      if (nx === undefined || (nx === mx && ny === my)) break;
      if (!TILES[this.tileAt(nx, ny)].pass || this.tileAt(nx, ny) === T.DOOR || this.monsterAt(nx, ny)) break;
      p.x = nx;
      p.y = ny;
      this.arrive();
      if (this.over || this.depth !== depth) return;
    }
  }

  /** Empurra você uma casa na direção (dx, dy), se houver espaço. */
  pushPlayer(dx, dy) {
    const p = this.player;
    if (this.has('ancora')) return;
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (!TILES[this.tileAt(nx, ny)].pass || this.tileAt(nx, ny) === T.DOOR || this.monsterAt(nx, ny)) return;
    p.x = nx;
    p.y = ny;
    this.arrive();
  }

  fall() {
    const p = this.player;
    this.log('A crosta de sal cede sob os seus pés!', 'bad');
    const dmg = Math.min(this.rng.int(3, 6), p.hp - 1);
    if (dmg > 0) {
      p.hp -= dmg;
      this.stats.damageTaken += dmg;
    }
    this.interrupt = true;
    this.fx.push({ type: 'descend' });
    this.enterLevel(this.depth + 1, { fall: true });
    this.log(`Você despenca até o nível de baixo${dmg > 0 ? ` (${dmg})` : ''}.`, 'bad');
  }

  /** Desce pela descida, se estiver sobre ela. Não gasta turno. */
  descend() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    if (this.tileAt(p.x, p.y) !== T.STAIRS) {
      this.log('Não há descida aqui.', 'warn');
      return false;
    }
    if (DEPTHS[this.depth].boss === 'capitao' && !this.flags.capitaoDead) {
      this.log('O Capitão Seco não deixa ninguém desembarcar.', 'warn');
      return false;
    }
    this.fx.length = 0;
    this.fx.push({ type: 'descend' });
    this.enterLevel(this.depth + 1);
    return true;
  }

  touchBeacon() {
    if (!this.flags.guardaDead) {
      this.log('O Guarda-Marés está entre você e o farol.', 'warn');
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
  // Armas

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
      const cap = this.gunCap(gun.kind);
      if (gun.loaded >= cap) {
        this.log('A arma já está carregada.', 'info');
        return false;
      }
      if (p.chumbo <= 0) {
        this.log('Acabou o chumbo.', 'warn');
        return false;
      }
      const perTurn = this.perk('armeiro') ? cap : ITEMS[gun.kind].reload;
      const n = Math.min(perTurn, cap - gun.loaded, p.chumbo);
      gun.loaded += n;
      p.chumbo -= n;
      this.log(`Você recarrega: ${ITEMS[gun.kind].short} ${gun.loaded}/${cap}.`, 'info');
      return true;
    });
  }

  /** Alterna entre as armas de fogo e a lâmina. Não gasta turno. */
  swapWeapon() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    const order = [0, 1, -1].filter((h) => h < 0 || p.guns[h]);
    p.hand = order[(order.indexOf(p.hand) + 1) % order.length];
    p.aim = false;
    const name = p.hand < 0 ? ITEMS[p.melee].name : ITEMS[p.guns[p.hand].kind].name;
    this.log(`Em punho: ${name}.`, 'info');
    return true;
  }

  /** Prepara (ou desiste de) um tiro certeiro. Não gasta turno. */
  toggleAim() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    if (!p.aim && p.foco < 1) {
      this.log('O tiro certeiro pede 1 de foco.', 'warn');
      return false;
    }
    p.aim = !p.aim;
    this.log(p.aim ? 'Você prende a respiração: o próximo tiro não erra.' : 'Você solta o ar.', 'info');
    return true;
  }

  /** Acende ou apaga o lampião. Não gasta turno. */
  toggleLamp() {
    if (this.over || this.pending.length) return false;
    const p = this.player;
    p.lamp = p.lamp === 'auto' ? 'off' : 'auto';
    if (p.lamp === 'auto') this.refillLamp();
    if (p.lamp === 'off') this.log('Você abafa o lampião. No escuro, enxerga menos e é menos visto.', 'info');
    else if (p.oil <= 0) this.log('O lampião está seco.', 'warn');
    else if (this.lampRadius() <= this.ambient() + 1) this.log('Lampião pronto. Aqui ainda há luz de sobra; ele acende sozinho quando escurecer.', 'info');
    else this.log('Você acende o lampião.', 'info');
    this.computeFov();
    return true;
  }

  // -------------------------------------------------------------------------
  // Sal

  saltCost() {
    return this.perk('salgador') ? 3 : SALT_COST;
  }

  saltCircle() {
    return this.act(() => {
      const p = this.player;
      const { map } = this;
      const cost = this.saltCost();
      if (p.sal < cost) {
        this.log(`Um círculo de sal pede ${cost} de sal.`, 'warn');
        return false;
      }
      p.sal -= cost;
      const turns = SALT_TURNS * (this.perk('salgador') ? 2 : 1);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = p.x + dx;
          const y = p.y + dy;
          if (TILES[this.tileAt(x, y)].pass) map.ward[y * map.w + x] = turns;
        }
      }
      this.log('Você risca um círculo de sal no chão. Os mortos não cruzam.', 'good');
      this.fx.push({ type: 'ward', x: p.x, y: p.y });
      return true;
    });
  }

  // -------------------------------------------------------------------------
  // Achados

  /** Recolhe sozinho o que não exige escolha; equipamentos pedem [g]. */
  autoPickup() {
    const p = this.player;
    const here = this.itemsAt(p.x, p.y);
    for (const it of here) {
      const def = ITEMS[it.kind];
      if (def && EQUIPMENT.includes(it.kind)) {
        this.log(`Aqui há ${this.describeItem(it)}.`, 'info');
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
    if (def.type === 'gun') return `${def.name} (dano ${def.dmg[0]}–${def.dmg[1]}, ${def.cap} ${def.cap > 1 ? 'tiros' : 'tiro'})`;
    if (def.type === 'melee') return `${def.name} (dano ${def.dmg[0]}–${def.dmg[1]})`;
    if (def.type === 'armor') return `${def.name} (proteção ${def.armor})`;
    return itemLabel(it.kind, it.qty);
  }

  /** Incorpora um achado ao que você carrega. */
  acquire(it) {
    const p = this.player;
    const def = ITEMS[it.kind];
    const bonus = this.perk('catador') ? 1.5 : 1;
    if (it.kind === 'relic') {
      if (p.relics.includes(it.relic)) {
        p.sal += 30;
        this.log(`Outra ${RELICS[it.relic].name}. Você a desmancha: +30 de sal.`, 'good');
      } else {
        p.relics.push(it.relic);
        this.log(`Relíquia: ${RELICS[it.relic].name}. ${RELICS[it.relic].desc}`, 'lore');
        if (it.relic === 'bussola' && this.exit) this.map.explored[this.exit[1] * this.map.w + this.exit[0]] = 1;
      }
      this.interrupt = true;
      return;
    }
    switch (def.type) {
      case 'ammo': {
        const n = Math.ceil(it.qty * bonus);
        p.chumbo += n;
        this.log(`+${n} de chumbo.`, 'good');
        break;
      }
      case 'salt': {
        const n = Math.ceil(it.qty * bonus);
        p.sal += n;
        this.log(`+${n} de sal.`, 'good');
        break;
      }
      case 'use':
        p.belt[it.kind] += it.qty;
        this.log(`Você guarda: ${itemLabel(it.kind, it.qty)}.`, 'good');
        break;
      case 'pearl':
        p.hpMax += 4;
        p.hp += 4;
        this.log('Você engole a pérola. Algo antigo e teimoso se instala no peito: +4 de vida máxima.', 'good');
        break;
      case 'bottle':
        if (!this.stats.bottles.includes(it.n)) this.stats.bottles.push(it.n);
        this.log(`Uma garrafa com mensagem: "${BOTTLES[it.n].title}".`, 'lore');
        this.pending.push({ type: 'bottle', n: it.n });
        this.gainXp(4 + this.depth * 2);
        this.interrupt = true;
        break;
      default:
        this.equip(it);
    }
  }

  /** Veste ou empunha um equipamento; o antigo fica no chão. */
  equip(it) {
    const p = this.player;
    const def = ITEMS[it.kind];
    const dropOld = (old) => this.items.push({ ...old, x: p.x, y: p.y, qty: 1 });
    if (def.type === 'gun') {
      const owned = p.guns.find((g) => g && g.kind === it.kind);
      if (owned) {
        const n = it.loaded || 0;
        p.chumbo += n;
        this.log(`Você já tem ${def.name}. Tira as balas desta: +${n} de chumbo.`, 'good');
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
      this.log(`Você empunha ${def.name}. ${def.desc}`, 'good');
    } else if (def.type === 'melee') {
      dropOld({ kind: p.melee });
      p.melee = it.kind;
      this.log(`Você passa a usar ${def.name} (dano ${def.dmg[0]}–${def.dmg[1]}).`, 'good');
    } else if (def.type === 'armor') {
      if (p.armor) dropOld({ kind: p.armor });
      p.armor = it.kind;
      this.log(`Você veste ${def.name}. ${def.desc}`, 'good');
    }
  }

  /** Pega o equipamento que está no chão sob você. */
  pickup() {
    return this.act(() => {
      const p = this.player;
      const it = this.itemsAt(p.x, p.y).find((i) => EQUIPMENT.includes(i.kind));
      if (!it) {
        this.log('Não há nada para pegar aqui.', 'info');
        return false;
      }
      this.items.splice(this.items.indexOf(it), 1);
      this.equip(it);
      return true;
    });
  }

  /**
   * Usa um consumível do cinto. A dinamite precisa de um alvo.
   * @returns {boolean | 'target'} 'target' quando falta escolher onde arremessar
   */
  useItem(kind, tx, ty) {
    const p = this.player;
    if (this.over || this.pending.length) return false;
    if (!p.belt[kind]) {
      this.log(`Você não tem ${ITEMS[kind].name}.`, 'warn');
      return false;
    }
    if (kind === 'dinamite' && tx === undefined) return 'target';
    return this.act(() => {
      const heal = (n) => {
        const amount = Math.min(p.hpMax - p.hp, Math.ceil(n * (this.has('cantil') ? 1.5 : 1)));
        p.hp += amount;
        return amount;
      };
      switch (kind) {
        case 'emplastro':
          if (p.hp >= p.hpMax) {
            this.log('Nenhuma ferida para fechar.', 'info');
            return false;
          }
          p.belt.emplastro--;
          this.log(`Você aperta o emplastro sobre a ferida (+${heal(12)}).`, 'good');
          return true;
        case 'rum':
          p.belt.rum--;
          p.drunk = 25;
          if (p.foco < p.focoMax) p.foco++;
          this.log(`O rum desce queimando (+${heal(6)}). A coragem sobe; a mira, nem tanto.`, 'good');
          return true;
        case 'oleo':
          if (p.oil > OIL_MAX - 40) {
            this.log('O lampião já está cheio.', 'info');
            return false;
          }
          p.belt.oleo--;
          p.oil = Math.min(OIL_MAX, p.oil + OIL_PER_CAN);
          this.log('Você reabastece o lampião.', 'good');
          return true;
        case 'sinalizador':
          p.belt.sinalizador--;
          p.flare = FLARE_TURNS;
          this.map.explored.fill(1);
          this.log('O sinalizador sobe e fica pendurado no escuro. Por um instante, o fundo do mar inteiro aparece.', 'good');
          makeNoise(this, p.x, p.y, 6);
          return true;
        case 'dinamite':
          return throwDynamite(this, tx, ty);
        default:
          return false;
      }
    });
  }

  // -------------------------------------------------------------------------
  // Progressão

  gainXp(n) {
    const p = this.player;
    p.xp += n;
    while (p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      p.hpMax += HP_PER_LEVEL;
      p.hp = Math.min(p.hpMax, p.hp + HP_PER_LEVEL);
      this.log(`Você chega ao nível ${p.level}.`, 'good');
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
    if (id === 'couro') {
      p.hpMax += 6;
      p.hp += 6;
    } else if (id === 'sangue_frio') {
      p.focoMax++;
      p.foco = p.focoMax;
    } else if (id === 'dinamiteiro') {
      p.belt.dinamite++;
    }
    this.log(`Perícia: ${PERKS[id].name}. ${PERKS[id].desc}`, 'lore');
    this.computeFov();
  }

  /** Fecha a janela de leitura de uma garrafa. */
  dismiss() {
    const head = this.pending[0];
    if (head && (head.type === 'bottle' || head.type === 'shop')) this.pending.shift();
  }

  // -------------------------------------------------------------------------
  // O Mascate

  openShop() {
    if (!this.shop) this.shop = this.buildShop();
    this.pending.push({ type: 'shop' });
  }

  buildShop() {
    const p = this.player;
    const d = this.depth;
    const stock = [
      { kind: 'chumbo', qty: AMMO_LOT, price: PRICES.chumbo },
      { kind: 'chumbo', qty: AMMO_LOT, price: PRICES.chumbo },
      { kind: 'emplastro', qty: 1, price: PRICES.emplastro },
      { kind: 'oleo', qty: 1, price: PRICES.oleo },
    ];
    const extra = this.rng.pick(['dinamite', 'rum', 'sinalizador', 'emplastro']);
    stock.push({ kind: extra, qty: 1, price: PRICES[extra] });

    const better = (id) => {
      const def = ITEMS[id];
      if (def.minDepth > d + 1) return false;
      if (def.type === 'gun') return !p.guns.some((g) => g && g.kind === id);
      if (def.type === 'melee') return def.dmg[1] > ITEMS[p.melee].dmg[1];
      return def.armor > (p.armor ? ITEMS[p.armor].armor : 0);
    };
    const gear = this.rng.shuffle(EQUIPMENT.filter(better)).slice(0, 2);
    for (const id of gear) stock.push({ kind: id, qty: 1, price: ITEMS[id].price });

    const relics = Object.keys(RELICS).filter((id) => !p.relics.includes(id));
    if (relics.length) stock.push({ kind: 'relic', relic: this.rng.pick(relics), qty: 1, price: PRICES.relic + d * 3 });
    if (d >= 4) stock.push({ kind: 'perola', qty: 1, price: PRICES.perola });
    stock.push({ kind: 'cura', qty: 1, price: PRICES.cura + d * 3 });
    return { stock };
  }

  /** Nome de uma oferta do Mascate. */
  offerLabel(offer) {
    if (offer.kind === 'cura') return 'remendo completo (recupera toda a vida)';
    if (offer.kind === 'relic') return RELICS[offer.relic].name;
    return this.describeItem(offer);
  }

  offerDesc(offer) {
    if (offer.kind === 'cura') return 'O Mascate costura, cauteriza e não pergunta nada.';
    if (offer.kind === 'relic') return RELICS[offer.relic].desc;
    return ITEMS[offer.kind].desc;
  }

  buy(index) {
    const head = this.pending[0];
    if (!head || head.type !== 'shop') return false;
    const p = this.player;
    const offer = this.shop.stock[index];
    if (!offer) return false;
    if (p.sal < offer.price) {
      this.log(`Falta sal: custa ${offer.price}, você tem ${p.sal}.`, 'warn');
      return false;
    }
    if (offer.kind === 'cura' && p.hp >= p.hpMax) {
      this.log('"Você está inteiro. Guarde o sal", diz o Mascate.', 'info');
      return false;
    }
    p.sal -= offer.price;
    this.shop.stock.splice(index, 1);
    if (offer.kind === 'cura') {
      p.hp = p.hpMax;
      this.log('O Mascate remenda você com linha de pesca e uma calma irritante.', 'good');
    } else if (offer.kind === 'chumbo') {
      // Comprado não rende mais com o Catador: o Mascate conta bala por bala.
      p.chumbo += offer.qty;
      this.log(`+${offer.qty} de chumbo.`, 'good');
    } else {
      this.acquire({ ...offer });
    }
    return true;
  }

  // -------------------------------------------------------------------------
  // Examinar

  /** Descreve o que há numa casa, para o modo de examinar. */
  describe(x, y) {
    const { map, player: p } = this;
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return '';
    const i = y * map.w + x;
    if (!map.explored[i]) return 'Você ainda não viu este lugar.';
    const parts = [];
    const visible = map.visible[i] === 1;
    if (x === p.x && y === p.y) parts.push(`${p.name}: você.`);
    const m = this.monsterAt(x, y);
    const sensed = m && this.senses(m);
    if (m && (visible || sensed)) {
      const def = MONSTERS[m.kind];
      if (m.state === 'mimic' && !this.has('olho_vidro')) {
        parts.push('lata de óleo. Parece respirar.');
      } else if (this.revealed(m)) {
        const health = def.neutral ? '' : m.hp >= def.hp ? ' Sem ferimentos.' : m.hp * 2 > def.hp ? ' Com ferimentos leves.' : ' Muito ferido.';
        const mood = { sleep: ' Dorme.', wander: ' Ainda não notou você.', wait: ' Espera.', hidden: ' Enterrado.', mimic: ' Disfarçado de isca.' }[m.state] || '';
        parts.push(`${def.name}. ${def.desc}${health}${mood}`);
      }
    }
    if (visible || map.explored[i]) {
      for (const it of this.itemsAt(x, y)) parts.push(`${this.describeItem(it)}.`);
    }
    if (map.ward[i] > 0 && visible) parts.push('Sal riscado no chão.');
    const tile = TILES[map.tiles[i]];
    if (map.tiles[i] !== T.FLOOR || !parts.length) parts.push(`${tile.name}.`);
    return parts.join(' ');
  }

  /** Você percebe a criatura mesmo sem vê-la? (sinalizador ou búzio) */
  senses(m) {
    const p = this.player;
    if (!this.revealed(m)) return false;
    if (p.flare > 0) return true;
    return this.has('buzio') && euclid(p.x, p.y, m.x, m.y) <= 9;
  }

  // -------------------------------------------------------------------------
  // Fim de jogo e pontuação

  score() {
    const p = this.player;
    return this.stats.maxDepth * 100 + p.level * 20 + this.stats.kills * 5 + (this.over && this.over.type === 'won' ? 1500 : 0);
  }

  summary() {
    const p = this.player;
    return {
      name: p.name,
      seed: this.seed,
      result: this.over ? this.over.type : 'playing',
      ending: this.over && this.over.ending,
      cause: this.over && this.over.cause,
      depth: this.depth,
      fathoms: this.fathoms,
      place: this.biome.name,
      level: p.level,
      turns: this.turn,
      kills: this.stats.kills,
      shots: this.stats.shots,
      hits: this.stats.hits,
      bottles: this.stats.bottles.length,
      score: this.score(),
    };
  }

  // -------------------------------------------------------------------------
  // Salvar e carregar

  serialize() {
    const { map } = this;
    const ward = [];
    for (let i = 0; i < map.ward.length; i++) if (map.ward[i]) ward.push([i, map.ward[i]]);
    return {
      v: SAVE_VERSION,
      seed: this.seed,
      rng: this.rng.state,
      turn: this.turn,
      depth: this.depth,
      nextId: this.nextId,
      map: { w: map.w, h: map.h, tiles: toBase64(map.tiles), explored: toBase64(map.explored), ward },
      exit: this.exit,
      center: this.center,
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

  /** Reconstrói uma descida salva. Lança erro se o formato não for reconhecido. */
  static load(data) {
    if (!data || data.v !== SAVE_VERSION) throw new Error('Formato de jogo salvo desconhecido.');
    const g = new Game();
    g.seed = data.seed;
    g.rng = new RNG(data.rng);
    g.turn = data.turn;
    g.depth = data.depth;
    g.nextId = data.nextId;
    const size = data.map.w * data.map.h;
    g.map = {
      w: data.map.w,
      h: data.map.h,
      tiles: fromBase64(data.map.tiles),
      explored: fromBase64(data.map.explored),
      visible: new Uint8Array(size),
      ward: new Uint8Array(size),
    };
    if (g.map.tiles.length !== size || g.map.explored.length !== size) throw new Error('Mapa salvo corrompido.');
    for (const [i, turns] of data.map.ward) g.map.ward[i] = turns;
    g.exit = data.exit;
    g.center = data.center;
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

export { MAX_DEPTH };
