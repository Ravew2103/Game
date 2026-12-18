// What lives on the dry sea.
//
// Common fields: hp, dmg [min, max], speed (100 = one move a turn),
// acc (% to hit), def (% to dodge), armor, sight (how far it sees), xp.
// `verb` completes the sentence "The bilge rat ___ you".
//
// Optional behaviours:
//   animal      does not open doors
//   flying      crosses chasms and ignores the ground
//   ghost       will not step on salted squares
//   phase       passes through walls
//   stationary  never leaves its spot
//   erratic     chance of wandering off at random
//   keepDist    tries to stay this far away
//   ranged      ranged attack { range, acc, dmg, verb, clip?, reload?, cd? }
//   special     'burrow' | 'charge' | 'bomb' | 'mimic' | 'pull' | 'douse' | 'captain' | 'snuffer'
//   drop        { item: [chance, min, max] }

export const MONSTERS = {
  rat: {
    name: 'bilge rat', color: '#b88f6c',
    hp: 4, dmg: [1, 3], speed: 130, acc: 70, def: 10, armor: 0, sight: 6, xp: 2,
    verb: 'bites', animal: true, group: [3, 5], asleep: 0.5,
    desc: 'Came down off the ships when the water ran out. Runs in packs and gnaws to the bone.',
  },
  gull: {
    name: 'carrion gull', color: '#dcd6c6',
    hp: 4, dmg: [1, 3], speed: 150, acc: 65, def: 30, armor: 0, sight: 9, xp: 2,
    verb: 'pecks', animal: true, flying: true, erratic: 0.45, group: [2, 3], asleep: 0.2,
    desc: 'With no fish left to catch, it learned to wait for things to die. It does not like waiting long.',
  },
  barnacle: {
    name: 'spitting barnacle', color: '#b9c7a6',
    hp: 10, dmg: [1, 2], speed: 100, acc: 60, def: 0, armor: 2, sight: 5, xp: 4,
    verb: 'nips', animal: true, stationary: true, asleep: 0,
    ranged: { range: 5, acc: 70, dmg: [2, 4], verb: 'spits acid brine at' },
    desc: 'Stuck to the same rock since before the drying. Spits at anything that passes close.',
  },
  wrecker: {
    name: 'wrecker', color: '#cf8a55',
    hp: 12, dmg: [3, 6], speed: 100, acc: 75, def: 5, armor: 0, sight: 8, xp: 5,
    verb: 'slashes', group: [1, 3], asleep: 0.35,
    drop: { lead: [0.4, 1, 4], salt: [0.6, 2, 7] },
    desc: 'Strips what the sea left behind, and whoever is walking past it. A machete, little patience, no reason to let you by.',
  },
  gunhand: {
    name: 'renegade gunhand', color: '#e3b65c',
    hp: 10, dmg: [1, 3], speed: 100, acc: 70, def: 5, armor: 0, sight: 9, xp: 8,
    verb: 'pistol-whips', keepDist: 3, asleep: 0.3,
    ranged: { range: 7, acc: 65, dmg: [3, 6], verb: 'shoots at', clip: 6, reload: 2, shot: true },
    drop: { lead: [0.85, 3, 6], salt: [0.4, 2, 6] },
    desc: 'Rode escort for the salt caravans once. Now shoots first and counts the lead after.',
  },
  eel: {
    name: 'dust eel', color: '#d8cba2',
    hp: 12, dmg: [4, 7], speed: 150, acc: 80, def: 15, armor: 0, sight: 6, xp: 7,
    verb: 'bites', animal: true, special: 'burrow', asleep: 0,
    desc: 'Swims in fine salt the way its grandmothers swam in water. You only see it when it is already coming out.',
  },
  urchin: {
    name: 'rolling urchin', color: '#ac8fd4',
    hp: 14, dmg: [4, 7], speed: 100, acc: 80, def: 0, armor: 1, sight: 7, xp: 7,
    verb: 'spikes', animal: true, special: 'charge', spines: 2, asleep: 0.4,
    desc: 'A ball of spines the size of a fuel drum. It hunches before it rolls: that is the moment to step aside.',
  },
  drowned: {
    name: 'drowned one', color: '#79b7c8',
    hp: 14, dmg: [3, 6], speed: 60, acc: 75, def: 0, armor: 0, sight: 7, xp: 6,
    verb: 'grabs', ghost: true, group: [3, 5], asleep: 0.55,
    desc: 'Never noticed the water was gone. Goes on drowning, slowly, and hates whatever breathes. Will not cross salt.',
  },
  puffer: {
    name: 'powder puffer', color: '#e3a23e',
    hp: 6, dmg: [8, 12], speed: 80, acc: 100, def: 0, armor: 0, sight: 7, xp: 5,
    verb: 'bursts on', animal: true, flying: true, special: 'bomb', asleep: 0.3,
    desc: 'Floats along full of fumes. Swells when it gets close and bursts a moment later. From far off, one bullet settles it.',
  },
  widow: {
    name: 'salt widow', color: '#eaf5f7',
    hp: 18, dmg: [3, 5], speed: 100, acc: 85, def: 25, armor: 0, sight: 8, xp: 10,
    verb: 'touches', ghost: true, phase: true, drainOil: 30, asleep: 0.3,
    desc: 'Waited on the quay until she turned to salt. Walks through walls and drinks the flame out of lamps. Will not cross salt.',
  },
  jelly: {
    name: 'ghost jellyfish', color: '#9fd8e8',
    hp: 8, dmg: [2, 3], speed: 80, acc: 80, def: 10, armor: 0, sight: 6, xp: 6,
    verb: 'stings', animal: true, flying: true, erratic: 0.3, paralyze: 2, group: [2, 4], asleep: 0.2,
    desc: 'Drifts on still air as if there were a current. Its touch locks your muscles for a moment.',
  },
  bosun: {
    name: 'bosun', color: '#d46b4a',
    hp: 30, dmg: [5, 9], speed: 100, acc: 80, def: 5, armor: 1, sight: 8, xp: 16,
    verb: 'flogs', special: 'pull', asleep: 0.3,
    pull: { range: 5, tiles: 2, cd: 5, text: 'hooks you and hauls you in' },
    drop: { lead: [0.7, 3, 6], salt: [0.8, 6, 12] },
    desc: 'First mate of a ship that never admitted it was wrecked. His boathook brings you close.',
  },
  diver: {
    name: 'brass diver', color: '#c6a65c',
    hp: 40, dmg: [7, 11], speed: 60, acc: 80, def: 0, armor: 3, sight: 6, xp: 14,
    verb: 'pounds', asleep: 0.5,
    drop: { salt: [0.6, 5, 10], breastplate: [0.12, 1, 1] },
    desc: 'A brass diving suit that kept walking after the diver ran out. Slow, and nearly everything glances off it.',
  },
  shoal: {
    name: 'bone shoal', color: '#e6e0cc',
    hp: 4, dmg: [2, 3], speed: 150, acc: 75, def: 20, armor: 0, sight: 7, xp: 2,
    verb: 'nips', animal: true, flying: true, group: [6, 8], asleep: 0.3,
    desc: 'Fish skeletons still swimming in formation. One is nothing. One never comes alone.',
  },
  siren: {
    name: 'dry siren', color: '#dc8db3',
    hp: 16, dmg: [3, 6], speed: 100, acc: 75, def: 15, armor: 0, sight: 9, xp: 12,
    verb: 'claws', keepDist: 4, special: 'pull', asleep: 0.2,
    pull: { range: 7, tiles: 1, cd: 2, text: 'sings, and your feet obey' },
    desc: 'Makes the sound the sea used to make. Whoever hears it walks toward her without meaning to.',
  },
  angler: {
    name: 'angler', color: '#f2c14e',
    hp: 26, dmg: [7, 11], speed: 80, acc: 85, def: 0, armor: 0, sight: 6, xp: 14,
    verb: 'snaps at', animal: true, special: 'mimic', asleep: 0,
    drop: { pearl: [0.2, 1, 1] },
    desc: 'Its lure looks exactly like the thing you need most.',
  },
  shark: {
    name: 'dune shark', color: '#a3b1bd',
    hp: 28, dmg: [5, 9], speed: 200, acc: 80, def: 10, armor: 0, sight: 8, xp: 16,
    verb: 'bites', animal: true, asleep: 0.3,
    desc: 'Too fast for anything that size. Two moves for every one of yours.',
  },
  thing: {
    name: 'trench thing', color: '#7397b2',
    hp: 40, dmg: [7, 12], speed: 100, acc: 85, def: 5, armor: 2, sight: 5, xp: 20,
    verb: 'crushes', animal: true, asleep: 0.4,
    desc: 'Nobody named it, because nobody came back to. Sees little and hears everything.',
  },
  buoy: {
    name: 'dark buoy', color: '#c8e06a',
    hp: 14, dmg: [1, 3], speed: 100, acc: 70, def: 20, armor: 0, sight: 9, xp: 15,
    verb: 'rams', flying: true, keepDist: 4, special: 'douse', asleep: 0.2,
    ranged: { range: 6, acc: 75, dmg: [3, 6], verb: 'turns its dark beam on' },
    desc: 'A channel marker that slipped its chain and still drifts where the surface was. Its lamp shines dark: when it winks, the nearest flame goes out.',
  },
  snarl: {
    name: 'cable snarl', color: '#d4635c',
    hp: 24, dmg: [6, 9], speed: 100, acc: 85, def: 0, armor: 1, sight: 6, xp: 12,
    verb: 'whips', animal: true, stationary: true, special: 'pull', asleep: 0,
    pull: { range: 5, tiles: 2, cd: 4, root: 2, text: 'loops a cable round your leg and hauls' },
    desc: 'A knot of old telephone cable, rooted in the floor, with long loose ends. It drags its food close and holds on.',
  },
  captain: {
    name: 'Dry Captain', color: '#ff8f4f', boss: true,
    hp: 64, dmg: [5, 9], speed: 70, acc: 80, def: 5, armor: 1, sight: 10, xp: 60,
    verb: 'cuts', special: 'captain', asleep: 0,
    desc: 'Held his course after the keel touched bottom. A ship is only wrecked if the crew admits it.',
  },
  snuffer: {
    name: 'Snuffer', color: '#b3a6ee', boss: true,
    hp: 150, dmg: [7, 11], speed: 100, acc: 85, def: 10, armor: 2, sight: 16, xp: 0,
    verb: 'strikes', special: 'snuffer', keepDist: 4, asleep: 0,
    ranged: { range: 10, acc: 75, dmg: [5, 10], verb: 'fires at', shot: true, cd: 1 },
    desc: 'The first keeper. Put out the whole coast in one night and has been walking ever since.',
  },
  peddler: {
    name: 'Peddler', color: '#f2cf63', neutral: true,
    hp: 999, dmg: [0, 0], speed: 0, acc: 0, def: 0, armor: 0, sight: 0, xp: 0,
    verb: '', stationary: true, asleep: 0,
    desc: 'Sells everything and takes salt. Claims to be going the same way as you, by a better road.',
  },
};

/** Who turns up on each stretch: [creature, weight]. */
export const SPAWNS = {
  1: [['rat', 5], ['gull', 4], ['wrecker', 3], ['barnacle', 2]],
  2: [['rat', 3], ['gull', 3], ['wrecker', 5], ['barnacle', 2], ['gunhand', 3]],
  3: [['wrecker', 3], ['gunhand', 3], ['eel', 4], ['urchin', 4], ['drowned', 3], ['puffer', 3]],
  4: [['gunhand', 3], ['eel', 4], ['urchin', 3], ['drowned', 4], ['puffer', 3], ['widow', 2]],
  5: [['rat', 2], ['drowned', 5], ['gunhand', 3], ['jelly', 4], ['bosun', 2], ['puffer', 2]],
  6: [['drowned', 4], ['jelly', 3], ['bosun', 3], ['diver', 3], ['gunhand', 2], ['widow', 2]],
  7: [['shoal', 4], ['siren', 3], ['angler', 3], ['jelly', 3], ['shark', 2], ['diver', 1]],
  8: [['shoal', 3], ['siren', 3], ['angler', 3], ['shark', 4], ['diver', 2], ['widow', 2]],
  9: [['thing', 4], ['buoy', 3], ['snarl', 3], ['shark', 2], ['angler', 2], ['widow', 2], ['drowned', 2]],
  10: [],
};

/** How many groups of creatures a stretch gets. */
export function groupCount(stretch) {
  return 5 + Math.floor(stretch * 0.9);
}

/** "the bilge rat", "the Dry Captain". */
export function the(kind) {
  return `the ${MONSTERS[kind].name}`;
}

/** "The bilge rat", to start a sentence. */
export function The(kind) {
  return `The ${MONSTERS[kind].name}`;
}

/** "a bilge rat", "an angler"; there is only one of each boss, and one Peddler. */
export function a(kind) {
  const def = MONSTERS[kind];
  if (def.boss || def.neutral) return the(kind);
  return `${/^[aeiou]/i.test(def.name) ? 'an' : 'a'} ${def.name}`;
}
