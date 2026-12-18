// Everything you find, buy or carry.
//
// type: 'ammo' | 'salt' | 'use' | 'pearl' | 'call' | 'gun' | 'melee' | 'armor'
// Relics live in perks.js.

export const ITEMS = {
  lead: {
    name: 'lead', color: '#a9b8c4', type: 'ammo',
    desc: 'Bullets. They fit any gun.',
  },
  salt: {
    name: 'salt', color: '#eef7f8', type: 'salt',
    desc: 'The money of the dry sea. It also draws circles the dead will not cross.',
  },

  // Things you use up: `slot` is the key (1 to 5) and the place on the belt.
  poultice: {
    name: 'kelp poultice', short: 'Poultice', color: '#8fb36b', type: 'use', slot: 1,
    desc: 'Closes wounds: restores 12 health.',
  },
  rum: {
    name: 'bilge rum', short: 'Rum', color: '#c98a4b', type: 'use', slot: 2,
    desc: 'Restores 6 health and 1 focus. Your aim suffers for a while.',
  },
  dynamite: {
    name: 'dynamite', short: 'Dynamite', color: '#e5553f', type: 'use', slot: 3,
    desc: 'Throw it: blasts an area, brings down walls and does not take sides.',
  },
  flare: {
    name: 'signal flare', short: 'Flare', color: '#ffb347', type: 'use', slot: 4,
    desc: 'Shows the whole stretch and, for a while, where the creatures are.',
  },
  oil: {
    name: 'can of lamp oil', short: 'Oil', color: '#f2a93b', type: 'use', slot: 5,
    desc: 'Refills the lamp.',
  },

  pearl: {
    name: 'pearl', color: '#f6e9f0', type: 'pearl',
    desc: 'Swallow one for vigour: +4 maximum health.',
  },
  phone: {
    name: 'ringing phone', color: '#9fd6b8', type: 'call',
    desc: 'No line has worked for three generations. It is ringing anyway.',
  },

  // Firearms.
  //   cap     rounds in the cylinder     falloff  % of aim lost per square past the second
  //   reload  rounds loaded per turn      noise    how far the shot wakes creatures
  revolver: {
    name: "keeper's revolver", short: 'Revolver', color: '#dfe5ec', type: 'gun',
    cap: 6, dmg: [4, 7], acc: 82, falloff: 4, range: 8, reload: 2, noise: 10, fan: true, minStretch: 99, price: 50,
    desc: 'Six chambers. Reloads two rounds a turn.',
  },
  coachgun: {
    name: 'two-barrel coach gun', short: 'Coach gun', color: '#d9a066', type: 'gun',
    cap: 2, dmg: [3, 5], acc: 80, falloff: 9, range: 5, reload: 1, noise: 12, spread: true, minStretch: 2, price: 50,
    desc: 'Heavy shot. Up close it hits three times, spatters the neighbours and shoves the target back.',
  },
  harpoon: {
    name: 'harpoon gun', short: 'Harpoon', color: '#8fd0c8', type: 'gun',
    cap: 1, dmg: [9, 14], acc: 82, falloff: 3, range: 7, reload: 1, noise: 3, pierce: true, minStretch: 3, price: 55,
    desc: 'One shot that goes through everything in line. Makes almost no noise.',
  },
  rifle: {
    name: 'lever rifle', short: 'Rifle', color: '#c9b28a', type: 'gun',
    cap: 5, dmg: [7, 11], acc: 90, falloff: 2, range: 12, reload: 1, noise: 12, clumsy: 15, minStretch: 4, price: 70,
    desc: 'Long reach and a heavy bullet. Clumsy against anything right on top of you.',
  },

  // Blades: `crit` is extra chance of a critical blow.
  knife: {
    name: 'scaling knife', short: 'Knife', color: '#cfd6dc', type: 'melee',
    dmg: [2, 4], crit: 0, minStretch: 99, price: 10,
    desc: 'Silent. Stabbing a sleeper does triple damage.',
  },
  machete: {
    name: 'deck machete', short: 'Machete', color: '#cfd6dc', type: 'melee',
    dmg: [3, 6], crit: 0, minStretch: 2, price: 30,
    desc: 'More weight, more cut.',
  },
  hook: {
    name: "stevedore's hook", short: 'Hook', color: '#d9a066', type: 'melee',
    dmg: [3, 5], crit: 20, minStretch: 3, price: 35,
    desc: 'Bites deep: lands critical blows often.',
  },
  saber: {
    name: "officer's saber", short: 'Saber', color: '#f0e2a8', type: 'melee',
    dmg: [5, 8], crit: 5, minStretch: 6, price: 60,
    desc: 'Steel from before the drying, still keen.',
  },

  // Protection: `armor` comes off every blow.
  oilskin: {
    name: 'oilskin coat', short: 'Oilskin', color: '#b89b6a', type: 'armor',
    armor: 1, dodge: 0, minStretch: 2, price: 30,
    desc: 'Heavy canvas: takes 1 off every blow.',
  },
  rayskin: {
    name: 'rayskin vest', short: 'Rayskin vest', color: '#8fa7b8', type: 'armor',
    armor: 2, dodge: 0, minStretch: 4, price: 55,
    desc: 'Rough as sandpaper: takes 2 off every blow.',
  },
  breastplate: {
    name: "diver's breastplate", short: 'Brass breastplate', color: '#c6a65c', type: 'armor',
    armor: 3, dodge: -5, minStretch: 6, price: 80,
    desc: 'Heavy brass: takes 3 off every blow, but slows your dodge.',
  },
};

/** What you use up, in belt order (keys 1 to 5). */
export const BELT = ['poultice', 'rum', 'dynamite', 'flare', 'oil'];

export const EQUIPMENT = Object.keys(ITEMS).filter((k) => ['gun', 'melee', 'armor'].includes(ITEMS[k].type));

/** What lies on the ground of each stretch: [category, weight]. */
export function lootTable(stretch) {
  return [
    ['lead', 20],
    ['salt', 15],
    ['poultice', 8],
    ['oil', stretch >= 4 ? 3 : 1],
    ['rum', 6],
    ['dynamite', 6],
    ['flare', 3],
    ['pearl', 3],
    ['equip', stretch >= 2 ? 6 : 0],
    ['relic', stretch >= 2 ? 3 : 0],
  ];
}

/** The Peddler's prices, in salt. */
export const PRICES = {
  lead: 10, // for 8 rounds
  poultice: 14,
  rum: 8,
  dynamite: 18,
  flare: 12,
  oil: 12,
  pearl: 45,
  relic: 75,
  mend: 25,
};

/** How many rounds come in one bought lot of lead. */
export const AMMO_LOT = 8;

export function itemLabel(kind, qty = 1) {
  const def = ITEMS[kind];
  if (!def) return kind;
  if (kind === 'lead') return `${qty} ${qty === 1 ? 'round' : 'rounds'} of lead`;
  if (kind === 'salt') return `${qty} salt`;
  return qty > 1 ? `${def.name} (${qty})` : def.name;
}
