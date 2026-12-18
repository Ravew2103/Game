// What the world before left lying on the seabed. On the map it is all the same tile
// (wreckage: you walk around it, and see and shoot over it); which thing it is depends
// only on the region and the place, so it needs no storage.

export const JUNK = {
  parasol: 'a beach parasol, still open',
  rowboat: 'a rowboat, keel down in the sand',
  meter: 'a parking meter',
  sign: 'a road sign, sandblasted blank',
  cart: 'a shopping cart',
  car: 'a car, rusted to lace',
  pump: 'a fuel pump',
  mast: 'a radio mast, fallen',
  tire: 'a truck tire',
  crate: 'a shipping crate',
  vending: 'a vending machine',
  tv: 'a television set',
  spool: 'a spool of cable',
};

export const JUNK_BY_BIOME = {
  shore: ['parasol', 'rowboat', 'meter', 'sign', 'cart'],
  flats: ['car', 'car', 'sign', 'pump', 'mast', 'tire'],
  wrecks: ['crate', 'crate', 'vending', 'tv', 'spool'],
  reef: ['car', 'tv', 'cart', 'tire'],
  trench: ['spool', 'mast', 'car'],
  basin: ['mast'],
};

/** How many pieces a stretch of each region gets: [fewest, most]. */
export const JUNK_COUNT = {
  shore: [6, 9],
  flats: [8, 12],
  wrecks: [3, 5],
  reef: [4, 6],
  trench: [3, 5],
  basin: [0, 0],
};

/** A fixed scramble of two coordinates, for choices that must come out the same every time. */
export function cellHash(x, y) {
  return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
}

/** Which piece of wreckage lies at a place: an id of JUNK. */
export function junkAt(biome, x, y) {
  const list = JUNK_BY_BIOME[biome] || JUNK_BY_BIOME.shore;
  return list[cellHash(x, y) % list.length];
}
