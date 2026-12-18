// Skills (picked when you gain a level) and relics (found or bought).
// What they do lives in the game rules; here, only names and descriptions.

export const PERKS = {
  steady_hand: {
    name: 'Steady hand',
    desc: '+10% aim with firearms.',
  },
  dead_eye: {
    name: 'Dead eye',
    desc: '+10% chance of a critical hit, bullet or blade.',
  },
  light_trigger: {
    name: 'Light trigger',
    desc: 'One shot in five does not spend its round.',
  },
  gunsmith: {
    name: "Gunsmith's fingers",
    desc: 'Reloads the whole gun in one turn.',
  },
  tanned_hide: {
    name: 'Tanned hide',
    desc: '+6 maximum health.',
  },
  keeper_eye: {
    name: "Keeper's eye",
    desc: 'The lamp reaches 2 squares farther and burns a third less oil.',
  },
  cold_blood: {
    name: 'Cold blood',
    desc: '+1 maximum focus. You start every stretch with focus full.',
  },
  butcher: {
    name: "Butcher's hand",
    desc: '+2 blade damage. A kill with the blade always gives back 1 focus.',
  },
  light_foot: {
    name: 'Light foot',
    desc: '+10% dodge. Creatures only notice you from closer.',
  },
  scavenger: {
    name: 'Scavenger',
    desc: 'Finds half again as much lead and salt.',
  },
  salt_wound: {
    name: 'Salt in the wound',
    desc: 'Whatever you shoot bleeds: 1 damage a turn for 3 turns.',
  },
  mercy: {
    name: 'Mercy shot',
    desc: '+50% damage against anything that has lost half its health.',
  },
  salter: {
    name: 'Salter',
    desc: 'The salt circle costs 3 instead of 5 and lasts twice as long.',
  },
  dynamiter: {
    name: 'Dynamiter',
    desc: 'Blasts do not hurt you. You get a stick of dynamite now.',
  },
  through_shot: {
    name: 'Through and through',
    desc: 'Critical shots pass through the target and hit the next one in line.',
  },
  thick_shell: {
    name: 'Thick shell',
    desc: 'Takes 1 off every blow that lands on you.',
  },
  whale_heart: {
    name: 'Whale heart',
    desc: 'Restores 1 health every 10 turns.',
  },
  duelist: {
    name: 'Duelist',
    desc: '+25% damage when only one enemy is in sight.',
  },
};

export const RELICS = {
  compass: {
    name: 'northless compass',
    desc: 'Points onward: shows where the way on lies in every stretch.',
  },
  radio: {
    name: 'pocket radio',
    desc: 'Held to the ear, it crackles when creatures are near, even through walls.',
  },
  lens: {
    name: 'lighthouse lens',
    desc: 'The lamp reaches 2 squares farther.',
  },
  cylinder: {
    name: 'seven-chamber cylinder',
    desc: 'Every firearm holds one more round.',
  },
  coin: {
    name: "ferryman's coin",
    desc: 'Pays your way back: once, instead of dying, you get up with half your health.',
  },
  anchor: {
    name: 'pocket anchor',
    desc: 'Nothing pulls you or pushes you.',
  },
  tooth: {
    name: 'whale tooth',
    desc: '+2 blade damage.',
  },
  canteen: {
    name: 'bottomless canteen',
    desc: 'Poultice and rum restore half again as much health.',
  },
  bell: {
    name: 'fog bell',
    desc: 'When you reach a new stretch, every creature in it is asleep.',
  },
  glass_eye: {
    name: 'glass eye',
    desc: 'Sees what hides: angler lures and buried eels.',
  },
  lighter: {
    name: 'stubborn lighter',
    desc: 'Nothing puts your flame out by force, and nothing drinks your oil.',
  },
};

/** Health each level of experience adds. */
export const HP_PER_LEVEL = 2;

/** Experience needed to go from `level` to the next. */
export function xpToNext(level) {
  return 30 + 25 * (level - 1);
}
