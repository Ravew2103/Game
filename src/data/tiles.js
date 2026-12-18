// Kinds of ground.
//   pass  — you can walk on it
//   clear — you can see across it
//   solid — it stops bullets

export const T = Object.freeze({
  WALL: 0,
  FLOOR: 1,
  DOOR: 2,
  DOOR_OPEN: 3,
  STAIRS: 4,
  WATER: 5,
  CHASM: 6,
  BARREL: 7,
  ANEMONE: 8,
  KELP: 9,
  CRUST: 10,
  BEDROCK: 11,
  BEACON: 12,
  TIDE: 13,
  RUBBLE: 14,
  JUNK: 15,
});

// `glyph` is only how a tile is written in text dumps of a level (tests, debugging).
export const TILES = [
  { id: 'wall', glyph: '#', pass: false, clear: false, solid: true, name: 'wall' },
  { id: 'floor', glyph: '.', pass: true, clear: true, solid: false, name: 'bare ground' },
  { id: 'door', glyph: '+', pass: true, clear: false, solid: true, name: 'closed door' },
  { id: 'doorOpen', glyph: "'", pass: true, clear: true, solid: false, name: 'open door' },
  { id: 'stairs', glyph: '>', pass: true, clear: true, solid: false, name: 'the way on' },
  { id: 'water', glyph: '~', pass: true, clear: true, solid: false, name: 'brine pool' },
  { id: 'chasm', glyph: ' ', pass: false, clear: true, solid: false, name: 'chasm' },
  { id: 'barrel', glyph: '0', pass: false, clear: true, solid: false, name: 'fuel drum' },
  { id: 'anemone', glyph: '^', pass: true, clear: true, solid: false, name: 'nettle anemone' },
  { id: 'kelp', glyph: '"', pass: true, clear: false, solid: false, name: 'tall dry kelp' },
  { id: 'crust', glyph: '_', pass: true, clear: true, solid: false, name: 'thin salt crust' },
  { id: 'bedrock', glyph: '#', pass: false, clear: false, solid: true, name: 'bedrock' },
  { id: 'beacon', glyph: '|', pass: false, clear: true, solid: true, name: 'the door of the Low Light' },
  { id: 'tide', glyph: '~', pass: true, clear: true, solid: false, name: 'rising tide' },
  { id: 'rubble', glyph: ';', pass: true, clear: true, solid: false, name: 'rubble' },
  // What the old world left lying around: you walk around it, and see and shoot over it.
  { id: 'junk', glyph: 'j', pass: false, clear: true, solid: false, name: 'wreckage' },
];

/** Tiles an automatic route keeps off (they hurt, or give way). */
export function isHazard(tile) {
  return tile === T.ANEMONE || tile === T.CRUST || tile === T.TIDE;
}
