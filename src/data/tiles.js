// Tipos de terreno.
//   pass  — dá para andar
//   clear — dá para ver através
//   solid — para balas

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
});

export const TILES = [
  { id: 'wall', glyph: '#', pass: false, clear: false, solid: true, name: 'parede' },
  { id: 'floor', glyph: '.', pass: true, clear: true, solid: false, name: 'chão' },
  { id: 'door', glyph: '+', pass: true, clear: false, solid: true, name: 'porta fechada' },
  { id: 'doorOpen', glyph: "'", pass: true, clear: true, solid: false, name: 'porta aberta' },
  { id: 'stairs', glyph: '>', pass: true, clear: true, solid: false, name: 'descida' },
  { id: 'water', glyph: '~', pass: true, clear: true, solid: false, name: 'poça de salmoura' },
  { id: 'chasm', glyph: ' ', pass: false, clear: true, solid: false, name: 'abismo' },
  { id: 'barrel', glyph: '0', pass: false, clear: true, solid: false, name: 'barril de pólvora' },
  { id: 'anemone', glyph: '^', pass: true, clear: true, solid: false, name: 'anêmona-urtiga' },
  { id: 'kelp', glyph: '"', pass: true, clear: false, solid: false, name: 'alga seca alta' },
  { id: 'crust', glyph: '_', pass: true, clear: true, solid: false, name: 'crosta fina de sal' },
  { id: 'bedrock', glyph: '#', pass: false, clear: false, solid: true, name: 'rocha-mãe' },
  { id: 'beacon', glyph: '|', pass: false, clear: true, solid: true, name: 'Farol do Fundo' },
  { id: 'tide', glyph: '~', pass: true, clear: true, solid: false, name: 'maré subindo' },
  { id: 'rubble', glyph: ';', pass: true, clear: true, solid: false, name: 'entulho' },
];

/** Casas que um caminho automático evita (machucam ou derrubam). */
export function isHazard(tile) {
  return tile === T.ANEMONE || tile === T.CRUST || tile === T.TIDE;
}
