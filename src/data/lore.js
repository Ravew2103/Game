// Os textos do mundo: abertura, garrafas, chefes e finais.

export const INTRO = [
  'O mar foi embora numa noite só.',
  'Dizem que todos os faróis da costa se apagaram de uma vez e que a maré, sem luz para voltar, perdeu o caminho de casa. Isso foi há três gerações. Onde havia oceano, hoje há sal, ossos de navio e gente que nunca viu uma onda.',
  'Você é o que restou da Ordem do Farol. A chama que carrega é a última da costa, e o óleo está no fim.',
  'Mil braças abaixo da praia fica o Ralo, o lugar por onde a água desceu. Carregue o revólver. Só se desce.',
];

/** Uma garrafa por descida, da 1 à 9. */
export const BOTTLES = [
  {
    title: 'Para quem achar',
    text: 'A maré baixou ontem e não voltou. As crianças foram catar conchas até onde a vista alcança, e ainda não é longe o bastante. Estou escrevendo para o mar, que é a única coisa que nunca me respondeu.',
    sign: 'Inês, filha do cordoeiro',
  },
  {
    title: 'Das regras do Farol',
    text: 'Primeira: a chama não é sua, é de quem está no escuro. Segunda: quem apaga uma chama diz o porquê em voz alta. Na noite em que o mar se foi, a costa inteira escureceu, e ninguém ouviu porquê nenhum.',
    sign: 'caderno de um aprendiz',
  },
  {
    title: 'Dia quarenta sobre o sal',
    text: 'O que chamávamos de fundo era só o começo. Há estradas aqui embaixo, largas e retas, e não fomos nós que fizemos. Todas descem para o mesmo lado.',
    sign: 'um batedor de caravana',
  },
  {
    title: 'Sobre os afogados',
    text: 'Não se deve nada a eles, mas convém ter sal. Não sabem que a água acabou: continuam se afogando e têm raiva de quem respira. Risque um círculo e espere amanhecer. Não amanhece mais, mas espere mesmo assim.',
    sign: 'uma salgadeira',
  },
  {
    title: 'Diário de bordo do Santa Bárbara',
    text: 'O Capitão mandou manter o rumo depois que a quilha tocou o chão. Remamos na areia por nove dias. Ele repete que um navio só naufraga se a tripulação admitir. Ninguém admite. Ninguém desembarca.',
    sign: 'o escrivão',
  },
  {
    title: 'Riscado numa antepara',
    text: 'O Guarda-Marés passou por aqui antes de nós. Deixou as lâmpadas do porão acesas e uma frase aberta a faca na madeira: O MAR NÃO SE PERDEU. EU O GUARDEI.',
    sign: 'sem assinatura',
  },
  {
    title: 'Não encoste o ouvido',
    text: 'O coral morreu de pé. Dentro dele ainda dá para ouvir barulho de onda, como numa concha. Foi assim que perdemos o Tomé. As sereias aprenderam a fazer esse som, e fazem melhor que o mar.',
    sign: 'uma catadora de pérolas',
  },
  {
    title: 'O que eu vi na última cheia',
    text: 'Não era peixe e não era gente. Era o próprio mar, com vontade, subindo a praia como quem procura alguém. O primeiro Faroleiro viu também. Por isso apagou tudo: para que aquilo não achasse o caminho.',
    sign: 'um vigia de cais, muito velho',
  },
  {
    title: 'Se você chegou com fogo na mão',
    text: 'No Ralo há um farol virado para baixo. Aceso, ele chama o mar de volta, junto com tudo o que o mar virou. Apagado, o mundo seca devagar, mas seca em paz. Eu não consegui escolher. Fiquei de guarda.',
    sign: 'o primeiro',
  },
];

export const BOSS_LINES = {
  capitaoSee: 'No fim do convés, uma figura de casaca apodrecida se vira. "Clandestino a bordo", diz o Capitão Seco. "Não há porto para você."',
  capitaoBell: 'O Capitão bate o sino de bordo. O porão responde.',
  capitaoDeath: 'O Capitão Seco desaba sobre o leme. "Mantenham... o rumo." O sino para de tocar.',
  guardaSee: 'Uma figura de capa oleada vigia o Farol do Fundo, de costas para você. "Outra chama", diz. "Faz cem anos que eu apago vocês."',
  guardaPhase2: '"Você não viu o que eu vi." O Guarda-Marés ergue a mão, e os afogados sobem do chão.',
  guardaPhase3: 'O chão começa a suar. "Está vendo? Ele ouve a sua luz." A maré sobe pelas bordas do Ralo.',
  guardaDeath: 'O Guarda-Marés cai de joelhos e larga o rifle. "Então escolha você. Eu nunca consegui." A água recua. O Farol do Fundo espera.',
};

export const ENDINGS = {
  prompt: 'O Farol do Fundo é um farol virado para baixo: a lente aponta para o Ralo. O pavio está seco, mas inteiro. A sua chama é a última da costa.',
  options: [
    { id: 'acender', label: 'Acender o Farol do Fundo', hint: 'Chamar o mar de volta, com tudo o que ele virou.' },
    { id: 'apagar', label: 'Apagar a última chama', hint: 'Deixar o mar dormindo e o mundo secar em paz.' },
  ],
  acender: {
    title: 'A maré volta',
    text: [
      'Você encosta a chama no pavio. A luz não sobe: desce, e lá embaixo algo imenso vira o rosto.',
      'Primeiro vem o cheiro de chuva. Depois o chão começa a suar, e o Ralo canta como um búzio. Quando a primeira onda em cem anos quebrar na Costa Velha, haverá de novo um oceano no mundo: vivo, faminto e acordado.',
      'Você fica para manter a luz. Alguém precisa ensinar o mar a voltar para casa sem levar a casa junto.',
    ],
  },
  apagar: {
    title: 'O escuro manso',
    text: [
      'Você sopra. A última chama da costa vira um fio de fumaça, e o Ralo fica, enfim, perfeitamente escuro.',
      'Lá embaixo, o mar continua dormindo. Lá em cima, o sal vai seguir subindo pelas paredes das casas, e um dia a última cisterna seca. Será um fim devagar, de gente sentada na varanda.',
      'Você sobe de volta sem pressa e sem lampião. Seus olhos já aprenderam o escuro.',
    ],
  },
};

/** Nomes para quem desce. */
const FIRST = [
  'Zefa', 'Tomé', 'Inácia', 'Bento', 'Dalva', 'Honório', 'Cida', 'Joaquim', 'Marta', 'Severo',
  'Lia', 'Anselmo', 'Rita', 'Otávio', 'Nena', 'Gaspar',
];
const EPITHET = [
  'Sete-Braças', 'do Cais', 'Mão-de-Sal', 'Lampião', 'das Cracas', 'Pavio-Curto', 'da Maré-Seca',
  'Olho-de-Vidro', 'Costa-Velha', 'do Farol Apagado', 'Chumbo-Certo', 'Pé-de-Duna',
];

export function randomName(rng) {
  return `${rng.pick(FIRST)} ${rng.pick(EPITHET)}`;
}

export const HELP = [
  {
    title: 'O objetivo',
    lines: [
      'Desça dez níveis do mar seco até o Ralo. Não há caminho de volta: a morte é definitiva.',
      'Ache a descida (>) de cada nível. O Mascate (M) aparece de tempos em tempos e troca sal por suprimentos.',
    ],
  },
  {
    title: 'Chumbo',
    lines: [
      'Tiros gastam as balas do tambor; recarregar custa turnos. Toda arma usa o mesmo chumbo.',
      'Tiro faz barulho e acorda o que estiver por perto. A lâmina é silenciosa, e golpear quem dorme causa dano triplo.',
      'Barris de pólvora (0) explodem com um tiro.',
    ],
  },
  {
    title: 'Foco',
    lines: [
      'Matar dá foco. Tiro certeiro (1 de foco): o próximo tiro não erra e é crítico.',
      'Leque (2): descarrega o revólver nos inimigos mais próximos. Rolamento (1): move duas casas de uma vez.',
    ],
  },
  {
    title: 'Sal e chama',
    lines: [
      'Sal é dinheiro. Cinco de sal riscam um círculo que afogados e viúvas não cruzam.',
      'Quanto mais fundo, mais escuro: o lampião gasta óleo. Sem chama, você enxerga pouco, mas também é menos visto.',
    ],
  },
];
