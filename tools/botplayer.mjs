// Um jogador automático simples. Serve para testar o jogo de ponta a ponta
// (ele joga descidas inteiras sem interface) e para calibrar a dificuldade.
import { cheb, euclid, DIRS8 } from '../src/core/grid.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { exploreStep, travelStep, markSeenHere } from '../src/game/auto.js';
import { dangerCells } from '../src/game/ai.js';

const PERK_ORDER = [
  'couro', 'mao_firme', 'armeiro', 'casca', 'gatilho_leve', 'sangue_frio', 'olho_morto', 'misericordia',
  'coracao', 'sal_na_ferida', 'catador', 'faroleiro', 'trespassar', 'duelista', 'pe_leve', 'acougueiro',
  'salgador', 'dinamiteiro',
];

function resolvePending(game, memo) {
  const head = game.pending[0];
  if (head.type === 'levelup') {
    const ranked = [...head.choices].sort((a, b) => PERK_ORDER.indexOf(a) - PERK_ORDER.indexOf(b));
    game.choosePerk(head.choices.indexOf(ranked[0]));
  } else if (head.type === 'bottle') {
    game.dismiss();
  } else if (head.type === 'ending') {
    game.chooseEnding('acender');
  } else if (head.type === 'shop') {
    shop(game);
    memo.shopped = game.depth;
    game.dismiss();
  }
}

function shop(game) {
  const p = game.player;
  const wants = (offer) => {
    switch (offer.kind) {
      case 'cura': return p.hp < p.hpMax * 0.6 ? 9 : 0;
      case 'chumbo': return p.chumbo < 36 ? 8 : 0;
      case 'emplastro': return p.belt.emplastro < 3 ? 7 : 0;
      case 'oleo': return game.depth >= 3 && p.oil + p.belt.oleo * 200 < 500 ? 6 : 0;
      case 'relic': return 5;
      case 'perola': return 4;
      case 'dinamite': return p.belt.dinamite < 2 ? 2 : 0;
      case 'rum': case 'sinalizador': return 0;
      default: return 5; // equipamento: o Mascate só oferece o que melhora
    }
  };
  for (let guard = 0; guard < 20; guard++) {
    const { stock } = game.shop;
    let best = -1;
    let bestWant = 0;
    stock.forEach((offer, i) => {
      const want = wants(offer);
      if (want > bestWant && offer.price <= p.sal) {
        bestWant = want;
        best = i;
      }
    });
    if (best < 0 || !game.buy(best)) break;
  }
}

function considerGear(game) {
  const p = game.player;
  for (const it of game.itemsAt(p.x, p.y)) {
    if (it.skip) continue;
    const def = ITEMS[it.kind];
    if (!def) continue;
    const better =
      (def.type === 'gun' && !p.guns[1] && !p.guns.some((g) => g && g.kind === it.kind)) ||
      (def.type === 'melee' && def.dmg[1] > ITEMS[p.melee].dmg[1]) ||
      (def.type === 'armor' && def.armor > (p.armor ? ITEMS[p.armor].armor : 0));
    if (better) return game.pickup();
  }
  markSeenHere(game);
  return false;
}

function stepToward(game, x, y) {
  const dir = travelStep(game, x, y);
  return dir ? game.move(dir[0], dir[1]) : false;
}

/** Quanto o bot reluta em pisar em cada coisa que machuca; chão comum vale 1. */
const WADE_COST = { [T.ANEMONE]: 30, [T.TIDE]: 30, [T.CRUST]: 90 };

/**
 * Último recurso, quando o piloto automático não tem para onde ir: atravessa o que machuca
 * pelo trecho mais curto até a casa mais barata que satisfaça `goal`, como faria quem joga.
 * Acontece quando uma sereia arrasta o bot para o meio das anêmonas ou a maré fecha o caminho.
 * @param {(index:number) => boolean} goal
 */
function wade(game, goal) {
  const { map, player: p } = game;
  const { w, h, tiles, explored } = map;
  const taken = new Set();
  for (const m of game.monsters) {
    if (game.revealed(m) && game.isVisible(m.x, m.y)) taken.add(m.y * w + m.x);
  }
  const start = p.y * w + p.x;
  const cost = new Int32Array(w * h).fill(1e9);
  const from = new Int32Array(w * h).fill(-1);
  cost[start] = 0;
  const queue = [start];
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q];
    const cx = cur % w;
    const cy = (cur / w) | 0;
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const ni = ny * w + nx;
      if (!explored[ni] || !TILES[tiles[ni]].pass || taken.has(ni)) continue;
      if (dx && dy && !TILES[tiles[cy * w + nx]].pass && !TILES[tiles[ny * w + cx]].pass) continue;
      const c = cost[cur] + (WADE_COST[tiles[ni]] || 1);
      if (c < cost[ni]) {
        cost[ni] = c;
        from[ni] = cur;
        queue.push(ni);
      }
    }
  }
  let best = -1;
  for (let i = 0; i < cost.length; i++) {
    if (i !== start && cost[i] < 1e9 && (best < 0 || cost[i] < cost[best]) && goal(i)) best = i;
  }
  if (best < 0) return false;
  while (from[best] !== start) best = from[best];
  return game.move((best % w) - p.x, ((best / w) | 0) - p.y);
}

/** Casas onde ainda há o que fazer: a descida, um achado, um trecho por ver. */
function worthReaching(game) {
  const { map } = game;
  const { w, h, tiles, explored } = map;
  const wanted = new Set();
  if (game.exit) wanted.add(game.exit[1] * w + game.exit[0]);
  for (const it of game.items) if (!it.skip) wanted.add(it.y * w + it.x);
  return (i) => {
    if (isHazard(tiles[i])) return false;
    if (wanted.has(i)) return true;
    const x = i % w;
    const y = (i / w) | 0;
    for (const [dx, dy] of DIRS8) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !explored[ny * w + nx]) return true;
    }
    return false;
  };
}

/** Sai da frente de um golpe anunciado (investida, estouro, descarga), se estiver na mira. */
function dodge(game) {
  const p = game.player;
  const danger = new Set(dangerCells(game).map(([x, y]) => `${x},${y}`));
  if (!danger.has(`${p.x},${p.y}`)) return false;
  for (const [dx, dy] of DIRS8) {
    const x = p.x + dx;
    const y = p.y + dy;
    const t = game.tileAt(x, y);
    if (danger.has(`${x},${y}`) || !TILES[t].pass || isHazard(t) || game.monsterAt(x, y)) continue;
    if (game.walkable(x, y, dx, dy) && game.move(dx, dy)) return true;
  }
  // Sem casa segura ao lado: rola para longe, se houver fôlego.
  if (p.foco >= 1) {
    for (const [dx, dy] of DIRS8) {
      const x = p.x + dx * 2;
      const y = p.y + dy * 2;
      if (danger.has(`${x},${y}`) || !TILES[game.tileAt(x, y)].pass || isHazard(game.tileAt(x, y))) continue;
      if (isHazard(game.tileAt(p.x + dx, p.y + dy))) continue;
      if (game.roll(dx, dy)) return true;
    }
  }
  return false;
}

function fight(game, hostiles, memo) {
  const p = game.player;
  if (dodge(game)) return true;
  const nearest = hostiles[0];
  const d = cheb(p.x, p.y, nearest.x, nearest.y);
  const adjacent = hostiles.filter((m) => cheb(p.x, p.y, m.x, m.y) <= 1);

  // Sal contra um cerco de assombrações.
  const ghosts = hostiles.filter((m) => MONSTERS[m.kind].ghost && cheb(p.x, p.y, m.x, m.y) <= 3);
  const warded = game.map.ward[p.y * game.map.w + p.x] > 0;
  if (ghosts.length >= 2 && !warded && p.sal >= game.saltCost() + 10 && game.saltCircle()) return true;

  // Dinamite num grupo a distância segura.
  if (p.belt.dinamite > 0 && d >= 3 && d <= 6) {
    const cluster = hostiles.filter((m) => cheb(m.x, m.y, nearest.x, nearest.y) <= 2);
    if (cluster.length >= 3 && game.useItem('dinamite', nearest.x, nearest.y) === true) return true;
  }

  // Bala é cara: quem é fraco e está colado leva lâmina.
  const weak = adjacent.find((m) => m.hp <= 4 && !MONSTERS[m.kind].spines);
  if (weak && adjacent.length <= 2) return game.move(weak.x - p.x, weak.y - p.y);

  if (p.hand < 0) game.swapWeapon();
  let gun = game.activeGun();
  if (gun.loaded <= 0) {
    const other = p.guns.findIndex((g) => g && g.loaded > 0);
    if (other >= 0) {
      while (p.hand !== other) game.swapWeapon();
      gun = game.activeGun();
    }
  }

  if (gun.loaded > 0) {
    const target = game.autoTarget();
    if (target) {
      if (ITEMS[gun.kind].fan && p.foco >= 2 && gun.loaded >= 4 && hostiles.length >= 3 && game.fan()) return true;
      const tough = target.hp >= 10 || MONSTERS[target.kind].armor >= 2;
      if (p.foco >= 1 && tough && !p.aim) game.toggleAim();
      if (game.fireAt(target.x, target.y)) return true;
    }
  } else if (p.chumbo > 0 && !adjacent.length) {
    if (game.reload()) return true;
  }

  // Sem bala (ou sem linha de tiro): lâmina em quem estiver colado, ou recarrega mesmo assim.
  if (adjacent.length) {
    const m = adjacent[0];
    return game.move(m.x - p.x, m.y - p.y);
  }
  if (gun.loaded <= 0 && p.chumbo > 0) return game.reload();
  // Sem linha de tiro, ou sem chumbo nenhum: chega mais perto. Se não houver caminho,
  // devolve false e o bot segue explorando em vez de ficar encarando.
  if (stepToward(game, nearest.x, nearest.y)) {
    // Guarda para onde ia: de uma casa para a outra, a criatura pode sumir de vista atrás de uma quina.
    memo.chase = { x: nearest.x, y: nearest.y, until: game.turn + 12 };
    return true;
  }
  return false;
}

/**
 * Joga um turno. Devolve false quando não há mais o que fazer (fim de jogo ou travado).
 * `memo` guarda o que o bot lembra entre turnos.
 */
export function botTurn(game, memo) {
  if (game.over) return false;
  if (game.pending.length) {
    resolvePending(game, memo);
    return true;
  }
  const p = game.player;
  if (memo.depth !== game.depth) {
    memo.depth = game.depth;
    memo.mascate = null;
    memo.idle = 0;
    memo.chase = null;
  }
  const mascate = game.monsters.find((m) => m.kind === 'mascate' && game.isVisible(m.x, m.y));
  if (mascate) memo.mascate = [mascate.x, mascate.y];

  if (p.hp <= p.hpMax * 0.4 && p.belt.emplastro > 0 && game.useItem('emplastro') === true) return true;
  if (p.hp <= p.hpMax * 0.25 && p.belt.rum > 0 && game.useItem('rum') === true) return true;

  // A maré fecha o cerco na última luta: o bot recua para o centro antes que ela chegue.
  const { tide } = game.flags;
  if (tide && game.center) {
    const [cx, cy] = game.center;
    if (euclid(p.x, p.y, cx, cy) > tide.radius - 1.5) {
      if (stepToward(game, cx, cy)) return true;
      // Já dentro d'água, sem caminho seco: sai pela maré mesmo, pelo lado mais curto.
      if (game.tileAt(p.x, p.y) === T.TIDE && wade(game, (i) => game.map.tiles[i] !== T.TIDE)) return true;
    }
  }

  const hostiles = game.visibleHostiles();
  if (hostiles.length) {
    if (fight(game, hostiles, memo)) {
      memo.stare = 0;
      return true;
    }
    // Inimigo à vista, mas fora de alcance e sem caminho: espera um pouco que ele venha;
    // se não vier, segue a vida.
    const coming = hostiles.some((m) => m.state === 'hunt' && !MONSTERS[m.kind].stationary);
    memo.stare = (memo.stare || 0) + 1;
    if (coming && memo.stare <= 6) return game.wait();
  } else if (memo.chase) {
    // Ia atrás de alguém que saiu de vista: segue até onde o viu por último, em vez de dar meia-volta.
    const { x, y, until } = memo.chase;
    if (game.turn < until && cheb(p.x, p.y, x, y) > 1 && stepToward(game, x, y)) return true;
    memo.chase = null;
  }

  // Tudo calmo: recarrega, olha o chão, visita o Mascate, explora, desce.
  for (const gun of p.guns) {
    if (gun && gun.loaded < game.gunCap(gun.kind) && p.chumbo > 0) {
      if (p.guns[p.hand] !== gun) game.swapWeapon();
      if (p.guns[p.hand] === gun && game.reload()) return true;
    }
  }
  if (considerGear(game)) return true;

  if (memo.mascate && memo.shopped !== game.depth && p.sal >= 20) {
    const [mx, my] = memo.mascate;
    if (cheb(p.x, p.y, mx, my) <= 1) {
      game.move(mx - p.x, my - p.y);
      return true;
    }
    if (stepToward(game, mx, my)) return true;
    memo.shopped = game.depth; // sem caminho: desiste
  }

  if (game.flags.guardaDead && game.center) {
    const [cx, cy] = game.center;
    if (cheb(p.x, p.y, cx, cy) <= 1) {
      game.move(cx - p.x, cy - p.y);
      return true;
    }
    if (stepToward(game, cx, cy)) return true;
  }

  const step = exploreStep(game);
  if (step.dir && game.move(step.dir[0], step.dir[1])) {
    memo.idle = 0;
    return true;
  }

  if (game.exit) {
    const [ex, ey] = game.exit;
    if (p.x === ex && p.y === ey) {
      if (game.descend()) return true;
    } else if (game.map.explored[ey * game.map.w + ex] && stepToward(game, ex, ey)) {
      memo.idle = 0;
      return true;
    }
  }

  // Chefe vivo e fora de vista (no escuro, por exemplo): vai na direção dele.
  const boss = game.monsters.find((m) => MONSTERS[m.kind].boss);
  if (boss && stepToward(game, boss.x, boss.y)) return true;

  // Cercado pelo que machuca: atravessa até onde ainda há o que fazer.
  if (wade(game, worthReaching(game))) {
    memo.idle = 0;
    return true;
  }

  // Nada a fazer: espera alguém aparecer. Se demorar demais, declara-se travado.
  memo.idle = (memo.idle || 0) + 1;
  if (memo.idle > 60) return false;
  return game.wait();
}

/**
 * Joga uma descida inteira.
 * @returns {{game: import('../src/game/game.js').Game, outcome: 'won'|'dead'|'stuck'|'timeout', actions: number}}
 */
export function playRun(game, { maxActions = 30000 } = {}) {
  const memo = {};
  let actions = 0;
  while (actions < maxActions) {
    if (!botTurn(game, memo)) break;
    actions++;
  }
  const outcome = game.over ? game.over.type : actions >= maxActions ? 'timeout' : 'stuck';
  return { game, outcome, actions };
}
