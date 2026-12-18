// The crossing: ten stretches of dry seabed in six regions, from the old shore out to the Low Light.
// `ambient` is how far you see without the lamp; the farther out, the darker.

export const LAMP_RADIUS = 7;
export const OIL_MAX = 400;
export const OIL_PER_CAN = 200;
export const LAST_STRETCH = 10;

export const BIOMES = {
  shore: {
    name: 'The Old Shore',
    intro: 'The beach from before. The parasols are still open. The wind brings salt and no sound of waves.',
    ambient: 8,
    colors: { wall: '#93806a', floor: '#a8946c', sky: '#e9a071' },
  },
  flats: {
    name: 'The Flats',
    intro: 'Salt as far as you can see, and the road they built across it. The ground creaks. In places it gives.',
    ambient: 6,
    colors: { wall: '#eef6f5', floor: '#9fb3b4', sky: '#f0b8a0' },
  },
  wrecks: {
    name: 'The Ship Graveyard',
    intro: 'Hulls piled up like whale bones. In some hold, a bell is ringing by itself.',
    ambient: 4,
    colors: { wall: '#96603c', floor: '#7d6a56', sky: '#5d7f90' },
  },
  reef: {
    name: 'The Dead Reef',
    intro: 'The coral died standing up. There is a sound of surf here, and no surf.',
    ambient: 3,
    colors: { wall: '#c9799a', wall2: '#9a80c4', wall3: '#d9c9ac', floor: '#85849a', sky: '#4f6fa3' },
  },
  trench: {
    name: 'The Trench',
    intro: 'From here on, the only light is the one you brought.',
    ambient: 2,
    colors: { wall: '#4d6b7c', floor: '#587480', sky: '#2c4f73' },
  },
  basin: {
    name: 'The Low Light',
    intro: 'The lowest place in the sea. The ground is smooth as the bottom of a bowl, and all of it leans toward the tower.',
    ambient: 5,
    colors: { wall: '#566b7b', floor: '#7b8c96', sky: '#3a8fc0' },
  },
};

/** Index = number of the stretch (1 to 10). `miles` is how far the Low Light still is. */
export const STRETCHES = [
  null,
  { biome: 'shore', miles: 90 },
  { biome: 'shore', miles: 81, shop: true },
  { biome: 'flats', miles: 70 },
  { biome: 'flats', miles: 58, shop: true },
  { biome: 'wrecks', miles: 46 },
  { biome: 'wrecks', miles: 35, shop: true, boss: 'captain' },
  { biome: 'reef', miles: 24 },
  { biome: 'reef', miles: 15, shop: true },
  { biome: 'trench', miles: 6, shop: true },
  { biome: 'basin', miles: 0, boss: 'snuffer' },
];

/**
 * The squares the Low Light stands on besides its door, counted from the door as [dx, dy]:
 * the two ends of its foot, and the shaft and the lantern above. The door faces south.
 */
export const LOW_LIGHT_SQUARES = [[-1, 0], [1, 0], [0, -1], [0, -2]];

/** Stretches where the Snuffer may double back and come up behind you. Three are drawn for each crossing. */
export const STALKED_STRETCHES = [3, 4, 5, 7, 8, 9];
export const STALKED_COUNT = 3;

export function biomeOf(stretch) {
  return BIOMES[STRETCHES[stretch].biome];
}

/** "70 miles to the Low Light", or where you are once there is no distance left. */
export function milesText(miles) {
  if (miles <= 0) return 'at the foot of the Low Light';
  return `${miles} ${miles === 1 ? 'mile' : 'miles'} to the Low Light`;
}
