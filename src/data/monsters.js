// Criaturas do mar seco.
//
// Campos comuns: hp, dmg [mín, máx], speed (100 = um movimento por turno),
// acc (% de acerto), def (% de esquiva), armor, sight (alcance da visão), xp.
// `verb` completa a frase "O rato ___ você".
//
// Comportamentos opcionais:
//   animal      não abre portas
//   flying      cruza abismos e ignora o chão
//   ghost       não entra em casas riscadas com sal
//   phase       atravessa paredes
//   stationary  não sai do lugar
//   erratic     chance de andar a esmo
//   keepDist    tenta ficar a essa distância
//   ranged      ataque à distância { range, acc, dmg, verb, clip?, reload?, cd? }
//   special     'burrow' | 'charge' | 'bomb' | 'mimic' | 'pull' | 'douse' | 'capitao' | 'guarda'
//   drop        { item: [chance, mín, máx] }

export const MONSTERS = {
  rato: {
    name: 'rato-de-porão', art: 'o', glyph: 'r', color: '#b88f6c',
    hp: 4, dmg: [1, 3], speed: 130, acc: 70, def: 10, armor: 0, sight: 6, xp: 2,
    verb: 'morde', animal: true, group: [3, 5], asleep: 0.5,
    desc: 'Desceu dos navios quando a água acabou. Anda em bando e rói até osso.',
  },
  gaivota: {
    name: 'gaivota-carniceira', art: 'a', glyph: 'g', color: '#dcd6c6',
    hp: 4, dmg: [1, 3], speed: 150, acc: 65, def: 30, armor: 0, sight: 9, xp: 2,
    verb: 'bica', animal: true, flying: true, erratic: 0.45, group: [2, 3], asleep: 0.2,
    desc: 'Sem peixe para pescar, aprendeu a esperar que as coisas morram. Não gosta de esperar muito.',
  },
  craca: {
    name: 'craca-viva', art: 'a', glyph: 'c', color: '#b9c7a6',
    hp: 10, dmg: [1, 2], speed: 100, acc: 60, def: 0, armor: 2, sight: 5, xp: 4,
    verb: 'belisca', animal: true, stationary: true, asleep: 0,
    ranged: { range: 5, acc: 70, dmg: [2, 4], verb: 'cospe salmoura ácida em' },
    desc: 'Grudada na pedra desde antes da seca. Cospe em tudo que passa perto.',
  },
  salteador: {
    name: 'salteador', art: 'o', glyph: 's', color: '#cf8a55',
    hp: 12, dmg: [3, 6], speed: 100, acc: 75, def: 5, armor: 0, sight: 8, xp: 5,
    verb: 'golpeia', group: [1, 3], asleep: 0.35,
    drop: { chumbo: [0.4, 1, 4], sal: [0.6, 2, 7] },
    desc: 'Ladrão de caravana. Tem um facão, pouca paciência e nenhum motivo para deixar você passar.',
  },
  pistoleiro: {
    name: 'pistoleiro renegado', art: 'o', glyph: 'p', color: '#e3b65c',
    hp: 10, dmg: [1, 3], speed: 100, acc: 70, def: 5, armor: 0, sight: 9, xp: 8,
    verb: 'acerta uma coronhada em', keepDist: 3, asleep: 0.3,
    ranged: { range: 7, acc: 65, dmg: [3, 6], verb: 'atira em', clip: 6, reload: 2, shot: true },
    drop: { chumbo: [0.85, 3, 6], sal: [0.4, 2, 6] },
    desc: 'Já foi escolta de caravana. Agora atira primeiro e conta o chumbo depois.',
  },
  enguia: {
    name: 'enguia-de-pó', art: 'a', glyph: 'e', color: '#d8cba2',
    hp: 12, dmg: [4, 7], speed: 150, acc: 80, def: 15, armor: 0, sight: 6, xp: 7,
    verb: 'morde', animal: true, special: 'burrow', asleep: 0,
    desc: 'Nada no sal fino como as avós dela nadavam na água. Você só vê quando ela já está saindo.',
  },
  ourico: {
    name: 'ouriço-rolante', art: 'o', glyph: 'u', color: '#ac8fd4',
    hp: 14, dmg: [4, 7], speed: 100, acc: 80, def: 0, armor: 1, sight: 7, xp: 7,
    verb: 'espeta', animal: true, special: 'charge', spines: 2, asleep: 0.4,
    desc: 'Uma bola de espinhos do tamanho de um barril. Encolhe antes de rolar: é a hora de sair da frente.',
  },
  afogado: {
    name: 'afogado', art: 'o', glyph: 'a', color: '#79b7c8',
    hp: 14, dmg: [3, 6], speed: 60, acc: 75, def: 0, armor: 0, sight: 7, xp: 6,
    verb: 'agarra', ghost: true, group: [3, 5], asleep: 0.55,
    desc: 'Não percebeu que a água acabou. Continua se afogando, devagar, e tem raiva de quem respira. Não cruza sal.',
  },
  baiacu: {
    name: 'baiacu-bomba', art: 'o', glyph: 'b', color: '#e3a23e',
    hp: 6, dmg: [8, 12], speed: 80, acc: 100, def: 0, armor: 0, sight: 7, xp: 5,
    verb: 'estoura em', animal: true, flying: true, special: 'bomb', asleep: 0.3,
    desc: 'Flutua cheio de gás de pólvora. Incha quando chega perto e estoura logo depois. De longe, um tiro resolve.',
  },
  viuva: {
    name: 'viúva-de-sal', art: 'a', glyph: 'W', color: '#eaf5f7',
    hp: 18, dmg: [3, 5], speed: 100, acc: 85, def: 25, armor: 0, sight: 8, xp: 10,
    verb: 'toca', ghost: true, phase: true, drainOil: 30, asleep: 0.3,
    desc: 'Esperou no cais até virar estátua de sal. Atravessa paredes e bebe a chama dos lampiões. Não cruza sal.',
  },
  aguaviva: {
    name: 'água-viva-fantasma', art: 'a', glyph: 'j', color: '#9fd8e8',
    hp: 8, dmg: [2, 3], speed: 80, acc: 80, def: 10, armor: 0, sight: 6, xp: 6,
    verb: 'queima', animal: true, flying: true, erratic: 0.3, paralyze: 2, group: [2, 4], asleep: 0.2,
    desc: 'Boia no ar parado como se ainda houvesse correnteza. O toque trava os músculos por um instante.',
  },
  contramestre: {
    name: 'contramestre', art: 'o', glyph: 'C', color: '#d46b4a',
    hp: 30, dmg: [5, 9], speed: 100, acc: 80, def: 5, armor: 1, sight: 8, xp: 16,
    verb: 'açoita', special: 'pull', asleep: 0.3,
    pull: { range: 5, tiles: 2, cd: 5, text: 'laça você com o gancho e puxa' },
    drop: { chumbo: [0.7, 3, 6], sal: [0.8, 6, 12] },
    desc: 'Imediato de um navio que nunca admitiu o naufrágio. O gancho dele traz você para perto.',
  },
  escafandrista: {
    name: 'escafandrista', art: 'o', glyph: 'E', color: '#c6a65c',
    hp: 40, dmg: [7, 11], speed: 60, acc: 80, def: 0, armor: 3, sight: 6, xp: 14,
    verb: 'esmurra', asleep: 0.5,
    drop: { sal: [0.6, 5, 10], escafandro: [0.12, 1, 1] },
    desc: 'Um escafandro de latão que continuou andando depois que o mergulhador acabou. Lento, e quase tudo ricocheteia.',
  },
  cardume: {
    name: 'cardume-de-espinhas', art: 'o', glyph: 'k', color: '#e6e0cc',
    hp: 4, dmg: [2, 3], speed: 150, acc: 75, def: 20, armor: 0, sight: 7, xp: 2,
    verb: 'belisca', animal: true, flying: true, group: [6, 8], asleep: 0.3,
    desc: 'Esqueletos de peixe que ainda nadam em formação. Um não é nada. Nunca vem um só.',
  },
  sereia: {
    name: 'sereia-seca', art: 'a', glyph: 'n', color: '#dc8db3',
    hp: 16, dmg: [3, 6], speed: 100, acc: 75, def: 15, armor: 0, sight: 9, xp: 12,
    verb: 'arranha', keepDist: 4, special: 'pull', asleep: 0.2,
    pull: { range: 7, tiles: 1, cd: 2, text: 'canta, e os seus pés obedecem' },
    desc: 'Imita o barulho do mar. Quem escuta anda na direção dela sem querer.',
  },
  lanterna: {
    name: 'peixe-lanterna', art: 'o', glyph: 'l', color: '#f2c14e',
    hp: 26, dmg: [7, 11], speed: 80, acc: 85, def: 0, armor: 0, sight: 6, xp: 14,
    verb: 'abocanha', animal: true, special: 'mimic', asleep: 0,
    drop: { perola: [0.2, 1, 1] },
    desc: 'A isca dele parece exatamente com aquilo de que você mais precisa.',
  },
  tubarao: {
    name: 'tubarão-de-duna', art: 'o', glyph: 't', color: '#a3b1bd',
    hp: 28, dmg: [5, 9], speed: 200, acc: 80, def: 10, armor: 0, sight: 8, xp: 16,
    verb: 'morde', animal: true, asleep: 0.3,
    desc: 'Rápido demais para algo daquele tamanho. Dois movimentos para cada um seu.',
  },
  coisa: {
    name: 'coisa-do-fundo', art: 'a', glyph: 'x', color: '#7397b2',
    hp: 40, dmg: [7, 12], speed: 100, acc: 85, def: 5, armor: 2, sight: 5, xp: 20,
    verb: 'esmaga', animal: true, asleep: 0.4,
    desc: 'Ninguém deu nome porque ninguém voltou para dar. Enxerga pouco e escuta tudo.',
  },
  olho: {
    name: 'olho-do-abismo', art: 'o', glyph: 'o', color: '#c8e06a',
    hp: 14, dmg: [1, 3], speed: 100, acc: 70, def: 20, armor: 0, sight: 9, xp: 15,
    verb: 'roça', flying: true, keepDist: 4, special: 'douse', asleep: 0.2,
    ranged: { range: 6, acc: 75, dmg: [3, 6], verb: 'crava o olhar em' },
    desc: 'Quando ele pisca, a chama mais próxima apaga.',
  },
  verme: {
    name: 'verme-tubo', art: 'o', glyph: 'v', color: '#d4635c',
    hp: 24, dmg: [6, 9], speed: 100, acc: 85, def: 0, armor: 1, sight: 6, xp: 12,
    verb: 'morde', animal: true, stationary: true, special: 'pull', asleep: 0,
    pull: { range: 5, tiles: 2, cd: 4, root: 2, text: 'enrola um tentáculo na sua perna e puxa' },
    desc: 'Preso ao chão, com braços compridos. Puxa a comida para perto e segura.',
  },
  capitao: {
    name: 'Capitão Seco', art: 'o', glyph: 'K', color: '#ff8f4f', boss: true,
    hp: 64, dmg: [5, 9], speed: 70, acc: 80, def: 5, armor: 1, sight: 10, xp: 60,
    verb: 'retalha', special: 'capitao', asleep: 0,
    desc: 'Manteve o rumo depois que a quilha tocou o chão. Um navio só naufraga se a tripulação admitir.',
  },
  guarda: {
    name: 'Guarda-Marés', art: 'o', glyph: 'G', color: '#ffe08a', boss: true,
    hp: 150, dmg: [7, 11], speed: 100, acc: 85, def: 10, armor: 2, sight: 16, xp: 0,
    verb: 'golpeia', special: 'guarda', keepDist: 4, asleep: 0,
    ranged: { range: 10, acc: 75, dmg: [5, 10], verb: 'dispara contra', shot: true, cd: 1 },
    desc: 'O primeiro Faroleiro. Apagou a costa inteira numa noite e ficou de guarda desde então.',
  },
  mascate: {
    name: 'Mascate', art: 'o', glyph: 'M', color: '#f2cf63', neutral: true,
    hp: 999, dmg: [0, 0], speed: 0, acc: 0, def: 0, armor: 0, sight: 0, xp: 0,
    verb: '', stationary: true, asleep: 0,
    desc: 'Vende de tudo e aceita sal. Diz que desce mais fundo que você, só que por outro caminho.',
  },
};

/** Quem aparece em cada descida: [criatura, peso]. */
export const SPAWNS = {
  1: [['rato', 5], ['gaivota', 4], ['salteador', 3], ['craca', 2]],
  2: [['rato', 3], ['gaivota', 3], ['salteador', 5], ['craca', 2], ['pistoleiro', 3]],
  3: [['salteador', 3], ['pistoleiro', 3], ['enguia', 4], ['ourico', 4], ['afogado', 3], ['baiacu', 3]],
  4: [['pistoleiro', 3], ['enguia', 4], ['ourico', 3], ['afogado', 4], ['baiacu', 3], ['viuva', 2]],
  5: [['rato', 2], ['afogado', 5], ['pistoleiro', 3], ['aguaviva', 4], ['contramestre', 2], ['baiacu', 2]],
  6: [['afogado', 4], ['aguaviva', 3], ['contramestre', 3], ['escafandrista', 3], ['pistoleiro', 2], ['viuva', 2]],
  7: [['cardume', 4], ['sereia', 3], ['lanterna', 3], ['aguaviva', 3], ['tubarao', 2], ['escafandrista', 1]],
  8: [['cardume', 3], ['sereia', 3], ['lanterna', 3], ['tubarao', 4], ['escafandrista', 2], ['viuva', 2]],
  9: [['coisa', 4], ['olho', 3], ['verme', 3], ['tubarao', 2], ['lanterna', 2], ['viuva', 2], ['afogado', 2]],
  10: [],
};

/** Quantos grupos de criaturas uma descida recebe. */
export function groupCount(depth) {
  return 5 + Math.floor(depth * 0.9);
}

/** "o rato-de-porão", "a gaivota-carniceira". */
export function the(kind) {
  const def = MONSTERS[kind];
  return `${def.art} ${def.name}`;
}

/** "O rato-de-porão", "A gaivota-carniceira". */
export function The(kind) {
  const def = MONSTERS[kind];
  return `${def.art.toUpperCase()} ${def.name}`;
}

/** "um rato-de-porão", "uma gaivota-carniceira"; chefes e o Mascate levam artigo definido. */
export function a(kind) {
  const def = MONSTERS[kind];
  if (def.boss || def.neutral) return the(kind);
  return `${def.art === 'a' ? 'uma' : 'um'} ${def.name}`;
}
