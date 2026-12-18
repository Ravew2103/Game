// Tudo que se acha, compra ou carrega.
//
// type: 'ammo' | 'salt' | 'use' | 'pearl' | 'bottle' | 'gun' | 'melee' | 'armor'
// As relíquias ficam em perks.js.

export const ITEMS = {
  chumbo: {
    name: 'chumbo', glyph: '=', color: '#a9b8c4', type: 'ammo',
    desc: 'Balas. Servem em qualquer arma.',
  },
  sal: {
    name: 'sal', glyph: '$', color: '#eef7f8', type: 'salt',
    desc: 'O dinheiro do mar seco. Também risca círculos que os mortos não cruzam.',
  },

  // Consumíveis: `slot` é a tecla (1 a 5) e a posição no cinto.
  emplastro: {
    name: 'emplastro de alga', short: 'Emplastro', glyph: '%', color: '#8fb36b', type: 'use', slot: 1,
    desc: 'Fecha feridas: recupera 12 de vida.',
  },
  rum: {
    name: 'rum de porão', short: 'Rum', glyph: '!', color: '#c98a4b', type: 'use', slot: 2,
    desc: 'Recupera 6 de vida e 1 de foco. A mira piora por um tempo.',
  },
  dinamite: {
    name: 'dinamite', short: 'Dinamite', glyph: '/', color: '#e5553f', type: 'use', slot: 3,
    desc: 'Arremesse: explode em área, derruba paredes e não escolhe lado.',
  },
  sinalizador: {
    name: 'sinalizador', short: 'Sinalizador', glyph: '\\', color: '#ffb347', type: 'use', slot: 4,
    desc: 'Revela o nível inteiro e, por um tempo, onde estão as criaturas.',
  },
  oleo: {
    name: 'lata de óleo', short: 'Óleo', glyph: '!', color: '#f2a93b', type: 'use', slot: 5,
    desc: 'Reabastece o lampião.',
  },

  perola: {
    name: 'pérola', glyph: '*', color: '#f6e9f0', type: 'pearl',
    desc: 'Engolir uma dá vigor: +4 de vida máxima.',
  },
  garrafa: {
    name: 'garrafa com mensagem', glyph: '?', color: '#9fd6b8', type: 'bottle',
    desc: 'Alguém escreveu para o mar.',
  },

  // Armas de fogo.
  //   cap     balas no tambor        falloff  % de mira perdida por casa além da segunda
  //   reload  balas por turno        noise    raio em que o tiro acorda criaturas
  revolver: {
    name: 'revólver de faroleiro', short: 'Revólver', glyph: ')', color: '#dfe5ec', type: 'gun',
    cap: 6, dmg: [4, 7], acc: 82, falloff: 4, range: 8, reload: 2, noise: 10, fan: true, minDepth: 99, price: 50,
    desc: 'Seis câmaras. Recarrega duas balas por turno.',
  },
  garrucha: {
    name: 'garrucha de dois canos', short: 'Garrucha', glyph: ')', color: '#d9a066', type: 'gun',
    cap: 2, dmg: [3, 5], acc: 80, falloff: 9, range: 5, reload: 1, noise: 12, spread: true, minDepth: 2, price: 50,
    desc: 'Chumbo grosso. De perto acerta três vezes, respinga nos vizinhos e empurra o alvo.',
  },
  arpao: {
    name: 'lança-arpão', short: 'Arpão', glyph: ')', color: '#8fd0c8', type: 'gun',
    cap: 1, dmg: [9, 14], acc: 82, falloff: 3, range: 7, reload: 1, noise: 3, pierce: true, minDepth: 3, price: 55,
    desc: 'Um tiro que atravessa tudo o que estiver em linha. Quase não faz barulho.',
  },
  rifle: {
    name: 'rifle de alavanca', short: 'Rifle', glyph: ')', color: '#c9b28a', type: 'gun',
    cap: 5, dmg: [7, 11], acc: 90, falloff: 2, range: 12, reload: 1, noise: 12, clumsy: 15, minDepth: 4, price: 70,
    desc: 'Longo alcance e bala pesada. Atrapalha contra quem está colado em você.',
  },

  // Armas brancas: `crit` é a chance extra de golpe crítico.
  faca: {
    name: 'faca de escamar', short: 'Faca', glyph: '(', color: '#cfd6dc', type: 'melee',
    dmg: [2, 4], crit: 0, minDepth: 99, price: 10,
    desc: 'Silenciosa. Golpear quem dorme causa dano triplo.',
  },
  facao: {
    name: 'facão de bordo', short: 'Facão', glyph: '(', color: '#cfd6dc', type: 'melee',
    dmg: [3, 6], crit: 0, minDepth: 2, price: 30,
    desc: 'Mais peso, mais corte.',
  },
  gancho: {
    name: 'gancho de estiva', short: 'Gancho', glyph: '(', color: '#d9a066', type: 'melee',
    dmg: [3, 5], crit: 20, minDepth: 3, price: 35,
    desc: 'Entra fundo: acerta golpes críticos com frequência.',
  },
  sabre: {
    name: 'sabre de oficial', short: 'Sabre', glyph: '(', color: '#f0e2a8', type: 'melee',
    dmg: [5, 8], crit: 5, minDepth: 6, price: 60,
    desc: 'Aço de antes da seca, ainda com fio.',
  },

  // Proteção: `armor` é o dano abatido de cada golpe.
  oleado: {
    name: 'casaco oleado', short: 'Casaco oleado', glyph: '[', color: '#b89b6a', type: 'armor',
    armor: 1, dodge: 0, minDepth: 2, price: 30,
    desc: 'Lona grossa: abate 1 de dano de cada golpe.',
  },
  arraia: {
    name: 'colete de couro de arraia', short: 'Colete de arraia', glyph: '[', color: '#8fa7b8', type: 'armor',
    armor: 2, dodge: 0, minDepth: 4, price: 55,
    desc: 'Áspero como lixa: abate 2 de dano de cada golpe.',
  },
  escafandro: {
    name: 'peitoral de escafandro', short: 'Peitoral de latão', glyph: '[', color: '#c6a65c', type: 'armor',
    armor: 3, dodge: -5, minDepth: 6, price: 80,
    desc: 'Latão pesado: abate 3 de dano de cada golpe, mas atrapalha a esquiva.',
  },
};

/** Consumíveis na ordem do cinto (teclas 1 a 5). */
export const BELT = ['emplastro', 'rum', 'dinamite', 'sinalizador', 'oleo'];

export const EQUIPMENT = Object.keys(ITEMS).filter((k) => ['gun', 'melee', 'armor'].includes(ITEMS[k].type));

/** O que aparece no chão de cada descida: [categoria, peso]. */
export function lootTable(depth) {
  return [
    ['chumbo', 20],
    ['sal', 15],
    ['emplastro', 8],
    ['oleo', depth >= 4 ? 7 : 3],
    ['rum', 6],
    ['dinamite', 6],
    ['sinalizador', 3],
    ['perola', 3],
    ['equip', depth >= 2 ? 6 : 0],
    ['relic', depth >= 2 ? 3 : 0],
  ];
}

/** Preços do Mascate, em sal. */
export const PRICES = {
  chumbo: 10, // por 8 balas
  emplastro: 14,
  rum: 8,
  dinamite: 18,
  sinalizador: 12,
  oleo: 12,
  perola: 45,
  relic: 75,
  cura: 25,
};

/** Quantas balas vêm num lote de chumbo comprado. */
export const AMMO_LOT = 8;

export function itemLabel(kind, qty = 1) {
  const def = ITEMS[kind];
  if (!def) return kind;
  if (kind === 'chumbo') return `${qty} de chumbo`;
  if (kind === 'sal') return `${qty} de sal`;
  return qty > 1 ? `${def.name} (${qty})` : def.name;
}
