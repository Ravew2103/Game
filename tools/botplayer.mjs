// A simple automatic player. It is there to test the game from end to end
// (it plays whole crossings with no interface) and to tune the difficulty.
import { cheb, euclid, DIRS8 } from '../src/core/grid.js';
import { distanceField, stepDown } from '../src/core/path.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { T, TILES, isHazard } from '../src/data/tiles.js';
import { exploreStep, travelStep, markSeenHere } from '../src/game/auto.js';
import { dangerCells } from '../src/game/ai.js';

const PERK_ORDER = [
  'tanned_hide', 'steady_hand', 'gunsmith', 'thick_shell', 'light_trigger', 'cold_blood', 'dead_eye', 'mercy',
  'whale_heart', 'salt_wound', 'scavenger', 'keeper_eye', 'through_shot', 'duelist', 'light_foot', 'butcher',
  'salter', 'dynamiter',
];

/** How near the man behind has to come, in steps, before the bot drops what it is doing and goes. */
const PRESSED_AT = 10;
/** Nearer than this, it does not even stop to reload. */
const HARD_PRESSED_AT = 4;
/** Running, it keeps this many squares clear of him: his pole reaches the next square. */
const WIDE_BERTH = 2;
/** After this many actions spent running on one stretch, the bot lets him come. Nothing loops for ever. */
const RUN_LIMIT = 300;

function resolvePending(game, memo) {
  const head = game.pending[0];
  if (head.type === 'levelup') {
    const ranked = [...head.choices].sort((a, b) => PERK_ORDER.indexOf(a) - PERK_ORDER.indexOf(b));
    game.choosePerk(head.choices.indexOf(ranked[0]));
  } else if (head.type === 'call') {
    game.dismiss();
  } else if (head.type === 'ending') {
    game.chooseEnding('light');
  } else if (head.type === 'shop') {
    shop(game);
    memo.shopped = game.stretch;
    game.dismiss();
  }
}

function shop(game) {
  const p = game.player;
  const wants = (offer) => {
    switch (offer.kind) {
      case 'mend': return p.hp < p.hpMax * 0.6 ? 9 : 0;
      case 'lead': return p.lead < 36 ? 8 : 0;
      case 'poultice': return p.belt.poultice < 3 ? 7 : 0;
      case 'oil': return game.stretch >= 3 && p.oil + p.belt.oil * 200 < 500 ? 6 : 0;
      case 'relic': return 5;
      case 'pearl': return 4;
      case 'dynamite': return p.belt.dynamite < 2 ? 2 : 0;
      case 'rum': case 'flare': return 0;
      default: return 5; // gear: the Peddler only offers what is an improvement
    }
  };
  for (let guard = 0; guard < 20; guard++) {
    const { stock } = game.shop;
    let best = -1;
    let bestWant = 0;
    stock.forEach((offer, i) => {
      const want = wants(offer);
      if (want > bestWant && offer.price <= p.salt) {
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

/** Is the man in the black slicker standing on this square, in plain sight? */
function himAt(game, x, y) {
  const s = game.stalker;
  return !!s && s.here && s.x === x && s.y === y && game.isVisible(x, y);
}

/** Squares the bot cannot step on because somebody it can see is standing there. */
function seenOccupied(game) {
  const { w } = game.map;
  const taken = new Set();
  for (const m of game.monsters) {
    if (game.revealed(m) && game.isVisible(m.x, m.y)) taken.add(m.y * w + m.x);
  }
  const s = game.stalker;
  if (s && s.here && game.isVisible(s.x, s.y)) taken.add(s.y * w + s.x);
  return taken;
}

/** Does the square touch ground the bot has not seen yet? */
function touchesUnseen(map, i) {
  const { w, h, explored } = map;
  const x = i % w;
  const y = (i / w) | 0;
  for (const [dx, dy] of DIRS8) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && !explored[ny * w + nx]) return true;
  }
  return false;
}

/** How reluctant the bot is to step on each thing that hurts; plain ground counts 1. */
const WADE_COST = { [T.ANEMONE]: 30, [T.TIDE]: 30, [T.CRUST]: 90 };

/**
 * The last resort, when the autopilot has nowhere to go: cross what hurts by the shortest
 * way to the cheapest square that satisfies `goal`, as a person playing would.
 * It happens when a siren drags the bot into the anemones, or the tide closes the way.
 * @param {(index:number) => boolean} goal
 */
function wade(game, goal) {
  const { map, player: p } = game;
  const { w, h, tiles, explored } = map;
  const taken = seenOccupied(game);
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

/** Squares where there is still something to do: the way on, a find, ground not yet seen. */
function worthReaching(game) {
  const { map } = game;
  const { w, tiles } = map;
  const wanted = new Set();
  if (game.exit) wanted.add(game.exit[1] * w + game.exit[0]);
  for (const it of game.items) if (!it.skip) wanted.add(it.y * w + it.x);
  return (i) => !isHazard(tiles[i]) && (wanted.has(i) || touchesUnseen(map, i));
}

/** Gets out of the way of a blow announced in plain sight (charge, burst, blunderbuss), if the bot is in it. */
function dodge(game) {
  const p = game.player;
  const danger = new Set(dangerCells(game).map(([x, y]) => `${x},${y}`));
  if (!danger.has(`${p.x},${p.y}`)) return false;
  for (const [dx, dy] of DIRS8) {
    const x = p.x + dx;
    const y = p.y + dy;
    const t = game.tileAt(x, y);
    if (danger.has(`${x},${y}`) || !TILES[t].pass || isHazard(t) || game.monsterAt(x, y) || himAt(game, x, y)) continue;
    if (game.walkable(x, y, dx, dy) && game.move(dx, dy)) return true;
  }
  // No safe square next door: roll clear, if there is focus for it.
  if (p.focus >= 1) {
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

  // Salt against a ring of the restless dead.
  const ghosts = hostiles.filter((m) => MONSTERS[m.kind].ghost && cheb(p.x, p.y, m.x, m.y) <= 3);
  const warded = game.map.ward[p.y * game.map.w + p.x] > 0;
  if (ghosts.length >= 2 && !warded && p.salt >= game.saltCost() + 10 && game.saltCircle()) return true;

  // Dynamite into a group at a safe distance.
  if (p.belt.dynamite > 0 && d >= 3 && d <= 6) {
    const cluster = hostiles.filter((m) => cheb(m.x, m.y, nearest.x, nearest.y) <= 2);
    if (cluster.length >= 3 && game.useItem('dynamite', nearest.x, nearest.y) === true) return true;
  }

  // Lead is dear: whatever is weak and right on top of the bot gets the blade.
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
      if (ITEMS[gun.kind].fan && p.focus >= 2 && gun.loaded >= 4 && hostiles.length >= 3 && game.fan()) return true;
      const tough = target.hp >= 10 || MONSTERS[target.kind].armor >= 2;
      if (p.focus >= 1 && tough && !p.aim) game.toggleAim();
      if (game.fireAt(target.x, target.y)) return true;
    }
  } else if (p.lead > 0 && !adjacent.length) {
    if (game.reload()) return true;
  }

  // No round (or no line of fire): the blade for whatever is adjacent, or reload all the same.
  if (adjacent.length) {
    const m = adjacent[0];
    return game.move(m.x - p.x, m.y - p.y);
  }
  if (gun.loaded <= 0 && p.lead > 0) return game.reload();
  // No line of fire, or no lead at all: close in. If there is no way, return false
  // and the bot goes on exploring instead of standing there staring.
  if (stepToward(game, nearest.x, nearest.y)) {
    // Remember where it was heading: from one square to the next the creature can slip out of sight round a corner.
    memo.pursue = { x: nearest.x, y: nearest.y, until: game.turn + 12 };
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// The man in the black slicker
//
// The bot does not fight him: nothing hurts him out on the crossing. Ahead of it, he is one
// more square to walk around. Behind it and close, he is a reason to stop poking about.
// It is told where he is even when he is out of sight. A player is told less, but not nothing:
// he comes in where you came in, the tapping says when, and the horizon shows how far back he is.

/** Is he on this stretch, behind the bot and coming? */
function hunted(game) {
  const s = game.stalker;
  return !!s && s.mode === 'behind' && s.here && !s.done;
}

/** How many steps behind the bot he is, over ground he walks on; -1 if no such ground leads to it. */
function pursuit(game) {
  const s = game.stalker;
  return game.walkField()[s.y * game.map.w + s.x];
}

/** Squares the bot will not run across: the ones within reach of him, or nearly. */
function nearHim(game) {
  const { w } = game.map;
  const s = game.stalker;
  return (i) => cheb(i % w, (i / w) | 0, s.x, s.y) <= WIDE_BERTH;
}

/**
 * One step toward (tx, ty) over ground the bot knows and that does not hurt, like the autopilot,
 * but going wide of the squares that `shun` picks out.
 */
function stepWide(game, tx, ty, shun) {
  const { map, player: p } = game;
  const { w, h, tiles, explored } = map;
  const here = p.y * w + p.x;
  const target = ty * w + tx;
  if (here === target) return false;
  const taken = seenOccupied(game);
  const known = (i) => explored[i] === 1 && TILES[tiles[i]].pass;
  const pass = (i) => i === here || (known(i) && !isHazard(tiles[i]) && !taken.has(i) && !shun(i));
  const field = distanceField(w, h, [target], pass, undefined, known);
  if (field[here] < 0) return false;
  const dir = stepDown(field, w, h, p.x, p.y, (x, y, dx, dy) => game.walkable(x, y, dx, dy) && pass(y * w + x));
  return dir ? game.move(dir[0], dir[1]) : false;
}

/**
 * Exploring with him close behind: of the unseen ground the bot can get to without brushing past
 * him, it picks what is near itself and far from him, and never ground he would reach first (he
 * takes one step for every two of the bot's).
 */
function exploreAway(game) {
  const { map, player: p } = game;
  const s = game.stalker;
  const { w, h, tiles, explored } = map;
  const here = p.y * w + p.x;
  const taken = seenOccupied(game);
  const shun = nearHim(game);
  const known = (i) => explored[i] === 1 && TILES[tiles[i]].pass;
  const dry = (i) => known(i) && !isHazard(tiles[i]);
  const mine = distanceField(w, h, [here], (i) => dry(i) && !taken.has(i) && !shun(i), undefined, known);
  const his = distanceField(w, h, [s.y * w + s.x], dry, undefined, known);
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < mine.length; i++) {
    if (mine[i] <= 0 || !touchesUnseen(map, i)) continue;
    const far = his[i] < 0 ? 99 : his[i];
    if (mine[i] >= far * 2) continue;
    const score = mine[i] - far;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best >= 0 && stepWide(game, best % w, (best / w) | 0, shun);
}

/** He is close behind: take the way on if the bot has seen it; otherwise look for it away from him. */
function flee(game) {
  const { map, player: p } = game;
  if (game.exit) {
    const [ex, ey] = game.exit;
    if (p.x === ex && p.y === ey) {
      if (game.pressOn()) return true;
    } else if (map.explored[ey * map.w + ex] && stepWide(game, ex, ey, nearHim(game))) {
      return true;
    }
  }
  return exploreAway(game);
}

/**
 * Plays one turn. Returns false when there is nothing left to do (the game is over, or the bot is stuck).
 * `memo` holds what the bot remembers between turns. Two switches, to measure what running from
 * the man behind is worth: `memo.ignoreChase` makes the bot carry on as if nobody were there, and
 * `memo.pressedAt` says how near he has to come before it goes (PRESSED_AT if not given).
 */
export function botTurn(game, memo) {
  if (game.over) return false;
  if (game.pending.length) {
    resolvePending(game, memo);
    return true;
  }
  const p = game.player;
  if (memo.stretch !== game.stretch) {
    memo.stretch = game.stretch;
    memo.peddler = null;
    memo.idle = 0;
    memo.pursue = null;
    memo.wary = false;
    memo.ran = 0;
  }
  const peddler = game.monsters.find((m) => m.kind === 'peddler' && game.isVisible(m.x, m.y));
  if (peddler) memo.peddler = [peddler.x, peddler.y];

  if (p.hp <= p.hpMax * 0.4 && p.belt.poultice > 0 && game.useItem('poultice') === true) return true;
  if (p.hp <= p.hpMax * 0.25 && p.belt.rum > 0 && game.useItem('rum') === true) return true;

  // The tide closes in during the last fight: the bot falls back to the middle before it arrives.
  const { tide } = game.flags;
  if (tide && game.center) {
    const [cx, cy] = game.center;
    if (euclid(p.x, p.y, cx, cy) > tide.radius - 1.5) {
      if (stepToward(game, cx, cy)) return true;
      // Already in the water with no dry way out: leave through the tide, by the shortest side.
      if (game.tileAt(p.x, p.y) === T.TIDE && wade(game, (i) => game.map.tiles[i] !== T.TIDE)) return true;
    }
  }

  const hostiles = game.visibleHostiles();
  if (hostiles.length) {
    if (fight(game, hostiles, memo)) {
      memo.stare = 0;
      return true;
    }
    // An enemy in sight, but out of reach and with no way to it: wait a little for it to come;
    // if it does not, get on with things.
    const coming = hostiles.some((m) => m.state === 'hunt' && !MONSTERS[m.kind].stationary);
    memo.stare = (memo.stare || 0) + 1;
    if (coming && memo.stare <= 6) return game.wait();
  } else if (memo.pursue) {
    // It was going after something that went out of sight: carry on to where it was last seen, instead of turning back.
    const { x, y, until } = memo.pursue;
    if (game.turn < until && cheb(p.x, p.y, x, y) > 1 && stepToward(game, x, y)) return true;
    memo.pursue = null;
  }

  // Once he has come close the bot is done with the stretch, for as long as he is about. It does
  // not go back to poking around when the gap opens again: his way round can be much longer from
  // one square than from the next, and a bot that changed its mind each time would walk up and
  // down the same corridor for good, with him doing the same at the other end.
  const chased = !memo.ignoreChase && hunted(game);
  const gap = chased ? pursuit(game) : -1;
  if (!chased) memo.wary = false;
  else if (gap >= 0 && gap <= (memo.pressedAt ?? PRESSED_AT)) memo.wary = true;
  const pressed = chased && memo.wary && memo.ran < RUN_LIMIT;

  // All quiet: reload, look at the ground, visit the Peddler, explore, press on.
  if (!(pressed && gap >= 0 && gap <= HARD_PRESSED_AT)) {
    for (const gun of p.guns) {
      if (gun && gun.loaded < game.gunCap(gun.kind) && p.lead > 0) {
        if (p.guns[p.hand] !== gun) game.swapWeapon();
        if (p.guns[p.hand] === gun && game.reload()) return true;
      }
    }
  }
  if (considerGear(game)) return true;

  if (pressed) {
    memo.ran++;
    if (flee(game)) {
      memo.idle = 0;
      return true;
    }
  }

  if (!pressed && memo.peddler && memo.shopped !== game.stretch && p.salt >= 20) {
    const [mx, my] = memo.peddler;
    if (cheb(p.x, p.y, mx, my) <= 1) {
      game.move(mx - p.x, my - p.y);
      return true;
    }
    if (stepToward(game, mx, my)) return true;
    memo.shopped = game.stretch; // no way to him: give up
  }

  if (game.flags.snufferDead && game.center) {
    // The door is in the south face of the tower: stand in front of it, then go in.
    const [cx, cy] = game.center;
    if (p.y === cy + 1 && Math.abs(p.x - cx) <= 1) {
      game.move(cx - p.x, -1);
      return true;
    }
    if (stepToward(game, cx, cy + 1)) return true;
  }

  const step = exploreStep(game);
  if (step.dir && game.move(step.dir[0], step.dir[1])) {
    memo.idle = 0;
    return true;
  }

  if (game.exit) {
    const [ex, ey] = game.exit;
    if (p.x === ex && p.y === ey) {
      if (game.pressOn()) return true;
    } else if (game.map.explored[ey * game.map.w + ex] && stepToward(game, ex, ey)) {
      memo.idle = 0;
      return true;
    }
  }

  // A boss alive and out of sight (in the dark, say): head its way.
  const boss = game.monsters.find((m) => MONSTERS[m.kind].boss);
  if (boss && stepToward(game, boss.x, boss.y)) return true;

  // Hemmed in by what hurts: cross it to where there is still something to do.
  if (wade(game, worthReaching(game))) {
    memo.idle = 0;
    return true;
  }

  // Nothing to do: wait for somebody to turn up. If it takes too long, call it stuck.
  memo.idle = (memo.idle || 0) + 1;
  if (memo.idle > 60) return false;
  return game.wait();
}

/**
 * Plays a whole crossing.
 * @param {{maxActions?: number, ignoreChase?: boolean, pressedAt?: number}} [options]
 * @returns {{game: import('../src/game/game.js').Game, outcome: 'won'|'dead'|'stuck'|'timeout', actions: number}}
 */
export function playRun(game, { maxActions = 30000, ignoreChase = false, pressedAt } = {}) {
  const memo = { ignoreChase, pressedAt };
  let actions = 0;
  while (actions < maxActions) {
    if (!botTurn(game, memo)) break;
    actions++;
  }
  const outcome = game.over ? game.over.type : actions >= maxActions ? 'timeout' : 'stuck';
  return { game, outcome, actions };
}
