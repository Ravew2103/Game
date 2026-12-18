// Perícias (escolhidas ao subir de nível) e relíquias (achadas ou compradas).
// Os efeitos ficam nas regras do jogo; aqui só nome e descrição.

export const PERKS = {
  mao_firme: {
    name: 'Mão firme',
    desc: '+10% de mira com armas de fogo.',
  },
  olho_morto: {
    name: 'Olho morto',
    desc: '+10% de chance de acerto crítico, com tiro ou lâmina.',
  },
  gatilho_leve: {
    name: 'Gatilho leve',
    desc: 'Um em cada cinco tiros não gasta a bala.',
  },
  armeiro: {
    name: 'Dedos de armeiro',
    desc: 'Recarrega a arma inteira em um turno.',
  },
  couro: {
    name: 'Couro curtido',
    desc: '+6 de vida máxima.',
  },
  faroleiro: {
    name: 'Olho de faroleiro',
    desc: 'O lampião ilumina 2 casas mais longe e gasta um terço a menos de óleo.',
  },
  sangue_frio: {
    name: 'Sangue-frio',
    desc: '+1 de foco máximo. Você chega a cada descida com o foco cheio.',
  },
  acougueiro: {
    name: 'Mão de açougueiro',
    desc: '+2 de dano com lâmina. Matar com a lâmina sempre devolve 1 de foco.',
  },
  pe_leve: {
    name: 'Pé leve',
    desc: '+10% de esquiva. As criaturas só percebem você de mais perto.',
  },
  catador: {
    name: 'Catador',
    desc: 'Acha metade a mais de chumbo e de sal.',
  },
  sal_na_ferida: {
    name: 'Sal na ferida',
    desc: 'Quem leva tiro seu sangra: 1 de dano por turno, por 3 turnos.',
  },
  misericordia: {
    name: 'Tiro de misericórdia',
    desc: '+50% de dano contra quem já perdeu metade da vida.',
  },
  salgador: {
    name: 'Salgador',
    desc: 'O círculo de sal custa 3 em vez de 5 e dura o dobro.',
  },
  dinamiteiro: {
    name: 'Dinamiteiro',
    desc: 'Explosões não ferem você. Ganha uma dinamite agora.',
  },
  trespassar: {
    name: 'Bala trespassante',
    desc: 'Tiros críticos atravessam o alvo e acertam o próximo na linha.',
  },
  casca: {
    name: 'Casca grossa',
    desc: 'Abate 1 de dano de cada golpe que você leva.',
  },
  coracao: {
    name: 'Coração de baleia',
    desc: 'Recupera 1 de vida a cada 10 turnos.',
  },
  duelista: {
    name: 'Duelista',
    desc: '+25% de dano quando só há um inimigo à vista.',
  },
};

export const RELICS = {
  bussola: {
    name: 'bússola sem norte',
    desc: 'Aponta para baixo: mostra onde fica a descida de cada nível.',
  },
  buzio: {
    name: 'búzio dos afogados',
    desc: 'Encostado no ouvido, entrega as criaturas próximas, mesmo atrás de paredes.',
  },
  lente: {
    name: 'lente de farol',
    desc: 'O lampião ilumina 2 casas mais longe.',
  },
  tambor: {
    name: 'tambor de sete câmaras',
    desc: 'Toda arma de fogo carrega uma bala a mais.',
  },
  moeda: {
    name: 'moeda do barqueiro',
    desc: 'Paga a sua passagem de volta: uma vez, em vez de morrer, você levanta com metade da vida.',
  },
  ancora: {
    name: 'âncora de bolso',
    desc: 'Ninguém puxa nem empurra você.',
  },
  dente: {
    name: 'dente de cachalote',
    desc: '+2 de dano com lâmina.',
  },
  cantil: {
    name: 'cantil sem fundo',
    desc: 'Emplastro e rum recuperam metade a mais de vida.',
  },
  sino: {
    name: 'sino de neblina',
    desc: 'Ao chegar a uma nova descida, todas as criaturas estão dormindo.',
  },
  olho_vidro: {
    name: 'olho de vidro',
    desc: 'Enxerga o que se esconde: iscas de peixe-lanterna e enguias enterradas.',
  },
  pederneira: {
    name: 'pederneira teimosa',
    desc: 'Nada apaga a sua chama à força, e ninguém bebe o seu óleo.',
  },
};

/** Vida que cada nível de experiência acrescenta. */
export const HP_PER_LEVEL = 2;

/** Experiência necessária para passar do nível `level` ao seguinte. */
export function xpToNext(level) {
  return 30 + 25 * (level - 1);
}
