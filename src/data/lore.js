// The words of the world: the opening, the telephone calls, the chase, the bosses, the endings.

export const INTRO = [
  'The sea left in one night.',
  'They say every light on the coast went out in the same hour, and the tide, with nothing to steer by, lost its way home. That was a hundred years ago. Where the ocean was there is salt now, and the bones of ships, and the long rust of the world before: cars nose-down in the dunes, pumps with no fuel in them, telephones that still ring in empty rooms.',
  'You kept the High Light, the last lamp burning on the old shore. Three nights ago a man in a black slicker climbed your stairs with a snuffer on a long pole. He put out the great lamp without a word and went back down. He never looked at the hand lamp on its hook.',
  'Ninety miles out, at the lowest place of the dry sea, stands the Low Light: a lighthouse nobody has ever seen lit. He is walking toward it. Fill the lamp. Load the revolver. Go after him.',
];

/** One ringing telephone on each stretch, 1 to 9. */
export const CALLS = [
  {
    title: 'Harbor office, after hours',
    text: 'You have reached the harbor office. The tide tables for this week are... There are no tide tables for this week. If you are calling about the water: we do not know. We are looking. Please stay off the flats.',
    sign: 'a recorded voice',
  },
  {
    title: 'A voice in no hurry',
    text: 'You are still behind me. Good. Where I stop to rest I leave a can of oil; take it. But if you ever hear the pole behind you instead of ahead of you, walk faster. I do not always choose which way I walk.',
    sign: 'the man in the black slicker',
  },
  {
    title: 'Call box, shore road',
    text: 'Last pump on the shore road. No fuel, I only keep the sign lit. A fellow came through at dusk with a long pole over his shoulder, like a fishing rod. He asked me to turn the sign off. I said the sign is all I have. He said he knew, and he was sorry, and he reached up with that pole.',
    sign: 'the last attendant',
  },
  {
    title: 'About the drowned',
    text: 'You owe them nothing, but carry salt. They never noticed the water was gone. They go on drowning, and they hate whatever breathes. Pour a ring around your feet and wait for morning. Morning does not reach that far down any more, but wait anyway.',
    sign: 'a salter',
  },
  {
    title: 'Ship to shore',
    text: 'Ship to shore, ship to shore. This is the Halcyon. The Captain held our heading after the keel touched bottom. We have rowed on sand for nine days. He says a ship is only wrecked when her crew admits it. Nobody admits it. Nobody goes ashore.',
    sign: 'the purser of the Halcyon',
  },
  {
    title: 'From below decks',
    text: 'He came aboard in the night, the one with the pole. He walked the whole ship and put out every lamp but the binnacle. "Leave a man his heading," he said. I asked him what he wanted. He said nothing, and that it was the trouble with him. Then he asked which way was down.',
    sign: 'a deckhand',
  },
  {
    title: 'Do not hold it to your ear',
    text: 'The reef died standing up. Inside it you can still hear surf, the way you can in a shell. That is how we lost Tom. The sirens have learned to make that sound, and they make it better than the sea ever did.',
    sign: 'a pearl picker',
  },
  {
    title: 'The last high tide',
    text: 'It was not fish and it was not weather. It was the sea itself, wanting something, coming up the beach the way a man comes up a path he knows. It was following the lights. The first keeper saw it too. That is why he put them out.',
    sign: 'an old harbor watchman',
  },
  {
    title: 'If you came with fire in your hand',
    text: 'There were two rules. The flame is not yours: it belongs to whoever is in the dark. And whoever puts a flame out says why, out loud. I never said why. The Low Light was built to call the sea home, with everything the sea has become. Lit, it calls. Dark, the world dries slowly, but it dries in peace. I could not choose, so I brought you. At the door I will try to stop you. It is only habit. Do not let me.',
    sign: 'the first keeper',
  },
];

/** What the log says about the man you are following, and about the days he follows you. */
export const CHASE = {
  tracks: 'Boot prints in the salt, and beside them the small round mark of a pole. He came this way.',
  phone: 'Somewhere on this stretch a telephone is ringing.',
  sighting: [
    'Ahead, a man in a black slicker stands with a long pole on his shoulder. He looks back at your lamp, once, and walks on.',
    'There he is: the black slicker, the pole, a long way ahead. He waits until he is sure you have seen him. Then he goes on.',
    'The man in the black slicker is ahead of you, standing quite still. He lifts the pole an inch, the way you would tip a hat, and turns away.',
  ],
  tracksAgain: 'His tracks again, leading on.',
  walkedOn: 'He walks on. Something is left standing on the ground where he was.',
  gone: 'He steps through the way on and is gone.',
  gift: 'He set it down upright, where you would find it.',
  lookAhead: 'The man in the black slicker. He carries a long pole with a snuffer cone at the end, and he is in no hurry.',
  lookBehind: 'The man in the black slicker, coming for your flame. Nothing you carry will stop him out here. Salt will make him wait.',
  lookTracks: 'Boot prints, and the round mark of a pole.',
  noTracks: 'There are no tracks ahead of you on this stretch. He has not come this way. Not yet.',
  behind: 'Behind you, back where you came in, a pole taps the ground. He has doubled back.',
  seen: 'The man in the black slicker is behind you now, walking without hurry, straight toward your lamp.',
  near: 'The tapping is close.',
  ward: 'He stops at the edge of the salt, and waits.',
  bump: 'He does not step aside, and nothing you do to him out here seems to matter.',
  caught: 'The pole comes down, almost gently, and the cone closes over your flame. "Habit," says the man in the black slicker. "Walk faster." When your eyes come back he is gone, and the lamp is empty.',
  tookCan: 'A can of oil is gone from your belt as well.',
  lighter: 'The cone closes over your flame. The stubborn lighter spits, and the flame comes back. He looks at it for a long moment, then shoulders the pole and walks away.',
  escaped: 'The tapping falls behind. You have left him somewhere back there.',
};

export const BOSS_LINES = {
  captainSee: 'At the far end of the deck a figure in a rotted greatcoat turns around. "Stowaway," says the Dry Captain. "There is no port for you."',
  captainBell: "The Captain rings the ship's bell. The hold answers.",
  captainDeath: 'The Dry Captain folds over the wheel. "Hold... the heading." The bell stops ringing.',
  snufferSee: 'He is waiting at the door of the Low Light, the pole in one hand and a revolver like yours in the other. "You carried it all this way," says the Snuffer. "A hundred years of habit. Forgive me."',
  snufferPhase2: '"You did not see what I saw." The Snuffer strikes the ground with his pole, and the drowned climb out of it.',
  snufferPhase3: 'The ground begins to sweat. "Do you see? It hears your light." The tide comes up around the rim of the basin.',
  snufferDeath: 'The Snuffer goes down on one knee and lets the pole fall. "Then you choose. I never could." The water draws back. The door of the Low Light stands open.',
};

export const ENDINGS = {
  prompt: 'Inside the Low Light the stairs go down as far as the tower goes up, and the lens at the bottom looks into the ground. The wick is dry, but whole. The flame in your hand is the last one on the coast.',
  options: [
    { id: 'light', label: 'Light the Low Light', hint: 'Call the sea home, with everything it has become.' },
    { id: 'dark', label: 'Put out the last flame', hint: 'Leave the sea asleep and let the world dry in peace.' },
  ],
  light: {
    title: 'The tide comes home',
    text: [
      'You touch the flame to the wick. The light does not rise. It goes down, and far below something enormous turns its face.',
      'First comes the smell of rain. Then the ground begins to sweat, and the basin hums like a shell held to the ear. When the first wave in a hundred years breaks on the Old Shore there will be an ocean in the world again: alive, hungry, and awake.',
      'You stay to keep the light. Someone has to teach the sea to come home without taking the house with it.',
    ],
  },
  dark: {
    title: 'The gentle dark',
    text: [
      'You blow. The last flame on the coast becomes a thread of smoke, and the basin is, at last, perfectly dark.',
      'Far below, the sea goes on sleeping. Far behind you, salt will keep climbing the walls of the houses, and one day the last cistern will run dry. It will be a slow ending, of people sitting on their porches.',
      'You walk back without hurry and without a lamp. Your eyes have learned the dark.',
    ],
  },
};

/** Names for whoever makes the crossing. */
const FIRST = [
  'Ada', 'Abel', 'Bess', 'Cole', 'Dinah', 'Ezra', 'Hattie', 'Josiah', 'Marta', 'Nell',
  'Otis', 'Ruth', 'Silas', 'Tess', 'Wade', 'Zeke',
];
const EPITHET = [
  'Seven-Fathom', 'of the Quay', 'Salt-Hand', 'Lampwick', 'Barnacle', 'Short-Fuse', 'Dry-Tide',
  'Glass-Eye', 'Old-Shore', 'of the Unlit Coast', 'True-Lead', 'Dune-Foot',
];

export function randomName(rng) {
  return `${rng.pick(FIRST)} ${rng.pick(EPITHET)}`;
}

export const HELP = [
  {
    title: 'The crossing',
    lines: [
      'Cross ten stretches of dry seabed to the Low Light, the tower on the horizon. There is no way back, and death is final.',
      'Find the way on in each stretch. The Low Light lies east, at the right of the map: the way on is never west of the way in. The Peddler turns up now and then and trades supplies for salt.',
    ],
  },
  {
    title: 'The man ahead',
    lines: [
      'The man in the black slicker is walking to the same place. Where he has gone ahead of you, his tracks lead to the way on, and where he stopped to wait for you he leaves a can of oil. There is little oil out here besides his.',
      'Where there are no tracks, he is behind you. If he catches up he snuffs your lamp, pours out the oil in it and takes a can from your belt. Nothing hurts him out here, but he will not cross salt, and he does not follow past the way on.',
    ],
  },
  {
    title: 'Lead',
    lines: [
      'Shots spend the rounds in the cylinder, and reloading takes turns. Every gun uses the same lead.',
      'Gunfire is loud and wakes whatever is near. The blade is quiet, and stabbing a sleeper does triple damage.',
      'Fuel drums blow up when shot. You can see and shoot over wreckage, but you have to walk around it.',
    ],
  },
  {
    title: 'Focus',
    lines: [
      'Kills give focus. Dead shot (1 focus): your next shot cannot miss and is critical.',
      'Fan (2): empties the revolver into the nearest enemies. Roll (1): moves two squares at once.',
    ],
  },
  {
    title: 'Salt and flame',
    lines: [
      'Salt is money. Five salt pour a circle that the drowned and the widows will not cross.',
      'The farther out, the darker: the lamp burns oil. Without a flame you see little, but you are also seen less.',
    ],
  },
];
