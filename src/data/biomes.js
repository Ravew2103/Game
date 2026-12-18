// A descida: dez níveis em cinco regiões do mar seco, do litoral antigo ao Ralo.
// `ambient` é o raio de visão sem lampião; quanto mais fundo, mais escuro.

export const LAMP_RADIUS = 7;
export const OIL_MAX = 400;
export const MAX_DEPTH = 10;

export const BIOMES = {
  costa: {
    name: 'Costa Velha',
    intro: 'A praia de antes. O vento traz sal e nenhum barulho de onda.',
    ambient: 8,
    floorGlyphs: ['.', '.', '.', '.', ',', '`'],
    colors: { wall: '#93806a', floor: '#a8946c', sky: '#e9a071' },
  },
  salar: {
    name: 'Salar',
    intro: 'Sal até onde a vista alcança. O chão estala; em alguns pontos, cede.',
    ambient: 6,
    floorGlyphs: ['.', '.', '.', ':', '.', "'"],
    colors: { wall: '#eef6f5', floor: '#9fb3b4', sky: '#f0b8a0' },
  },
  navios: {
    name: 'Cemitério de Navios',
    intro: 'Cascos empilhados como ossos de baleia. Em algum porão, um sino toca sozinho.',
    ambient: 4,
    floorGlyphs: ['.', '.', '.', '.', '-', ','],
    colors: { wall: '#96603c', floor: '#7d6a56', sky: '#5d7f90' },
  },
  recife: {
    name: 'Recife Morto',
    intro: 'O coral morreu de pé. Há um som de onda aqui, e nenhuma onda.',
    ambient: 3,
    floorGlyphs: ['.', '.', '.', ',', '`', '.'],
    colors: { wall: '#c9799a', wall2: '#9a80c4', wall3: '#d9c9ac', floor: '#85849a', sky: '#4f6fa3' },
  },
  fossa: {
    name: 'Fossa',
    intro: 'Daqui para baixo, a única luz é a que você trouxe.',
    ambient: 2,
    floorGlyphs: ['.', '.', '.', '.', ',', '.'],
    colors: { wall: '#4d6b7c', floor: '#587480', sky: '#2c4f73' },
  },
  ralo: {
    name: 'Ralo',
    intro: 'Mil braças. O chão é liso como o fundo de uma bacia, e inclina para o centro.',
    ambient: 5,
    floorGlyphs: ['.', '.', '.', '.', '.', ':'],
    colors: { wall: '#566b7b', floor: '#7b8c96', sky: '#3a8fc0' },
  },
};

/** Índice = número da descida (1 a 10). `fathoms` é a profundidade em braças. */
export const DEPTHS = [
  null,
  { biome: 'costa', fathoms: 3 },
  { biome: 'costa', fathoms: 8, shop: true },
  { biome: 'salar', fathoms: 20 },
  { biome: 'salar', fathoms: 35, shop: true },
  { biome: 'navios', fathoms: 60 },
  { biome: 'navios', fathoms: 90, shop: true, boss: 'capitao' },
  { biome: 'recife', fathoms: 140 },
  { biome: 'recife', fathoms: 200, shop: true },
  { biome: 'fossa', fathoms: 400, shop: true },
  { biome: 'ralo', fathoms: 1000, boss: 'guarda' },
];

export function biomeOf(depth) {
  return BIOMES[DEPTHS[depth].biome];
}
