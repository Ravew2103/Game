// ===== Atributos novos, dons e a ficha explicada =====
// Carisma cuida de ajudantes e aura, Sabedoria de males, zonas e recarga, Tenacidade de escudo e resistência.
Object.assign(STATS, { car:'CAR', sab:'SAB', ten:'TEN' });
Object.assign(STAT_INFO, { car:'Carisma: ajudantes mais fortes, aura mais forte e preços menores', sab:'Sabedoria: males, zonas e armadilhas mais fortes, e mana que volta mais rápido', ten:'Tenacidade: escudos maiores e menos dano, até nas áreas vermelhas' });
Object.assign(BONUS, { car:['CAR',''], sab:['SAB',''], ten:['TEN',''], ajudP:['Dano dos ajudantes','%'], malP:['Força dos males','%'], zonaP:['Força de zonas e armadilhas','%'], escP:['Força dos escudos','%'], auraP:['Força da aura','%'], reaP:['Dano das reações','%'], areaR:['Menos dano das áreas vermelhas','%'],
  e_fogo:['Seu dano de Fogo','%'], e_agua:['Seu dano de Água','%'], e_terra:['Seu dano de Terra','%'], e_vento:['Seu dano de Vento','%'], e_sagrado:['Seu dano Sagrado','%'], e_sombra:['Seu dano de Sombra','%'] });
Object.assign(MILES, {
  car:{ 5:n=>({ ajudP:n*3 }), 10:n=>({ auraP:n*3, dropP:n*2 }) },
  sab:{ 5:n=>({ malP:n*3 }), 10:n=>({ cdP:n*1.5, zonaP:n*4 }) },
  ten:{ 5:n=>({ escP:n*3, def:n }), 10:n=>({ res:n*1.5, hpP:n, areaR:n*3 }) } });
{ const l=MILES.luk[10], s=MILES.str[10]; MILES.luk[10]=(n,w)=>({ ...l(n,w), ...(w==='baralho'?{atk:n*n+n*2}:{}) }); MILES.str[10]=(n,w)=>w==='baralho'?{critD:n*3}:s(n,w); }
// Sugestões de atributos das classes antigas que ganham com os novos
Object.assign(CLASSES.solar.rec,{ten:2}); Object.assign(CLASSES.tempestario.rec,{sab:2}); Object.assign(CLASSES.boticario.rec,{sab:2}); Object.assign(CLASSES.oraculo.rec,{ten:1});

// ----- Dons: com 30 pontos próprios em um atributo, escolhe-se um de dois. Até três dons ao mesmo tempo -----
const DOM_NV = 30, DOM_MAX = 3;
const DONS = {
  str:[['maopesada','Mão Pesada','O terceiro ataque da sequência causa +50% de dano'],['bracolongo','Braço Longo','Todo ataque básico também acerta um segundo inimigo por perto, com 45% da força']],
  agi:[['pesleves','Pés Leves','Rolar recarrega 35% mais rápido'],['maosrapidas','Mãos Rápidas','Cada ataque básico que acerta adianta as recargas em 0,12s']],
  vit:[['segundofolego','Segundo Fôlego','Uma vez por minuto, ao cair abaixo de 25% da vida, você recupera 35%'],['corpulento','Corpulento','1,5% da sua vida máxima vira ataque e ataque mágico']],
  int:[['pocofundo','Poço Fundo','Com mais de 60% da mana, +14% de dano com habilidades'],['transbordo','Transbordo','A cada 5 habilidades, a próxima não gasta mana e causa +40%']],
  dex:[['primeirotiro','Primeira Impressão','O primeiro golpe em um inimigo com a vida cheia é sempre crítico'],['longealcance','Longe do Perigo','+12% de dano sem nenhum inimigo colado em você']],
  luk:[['golpedesorte','Golpe de Sorte','4% dos golpes causam o triplo do dano'],['bolsofurado','Pé de Coelho','Itens raros ou melhores caem 50% mais']],
  car:[['boacompanhia','Boa Companhia','Você pode ter mais um ajudante ao mesmo tempo'],['vozdecomando','Voz de Comando','Com a aura ligada, você e seus ajudantes causam +10%']],
  sab:[['paciencia2','Dor que Fica','Queimadura, veneno, lentidão, sangramento e marca duram 40% mais'],['faisca2','Mente Inquieta','Reações podem acontecer com metade do intervalo']],
  ten:[['cascagrossa','Casca','Depois de 6s sem apanhar, você ganha um escudo de 12% da vida'],['rancor','Rancor','Quando seu escudo se quebra, ele explode em volta com 220%']] };
const domDe = k => { const i=S.dons&&S.dons[k]; return i!=null&&S.stats[k]>=DOM_NV?DONS[k][i]:null; };
const donsLivres = () => DOM_MAX-Object.keys(DONS).filter(domDe).length;

// ----- Ficha: cada número, o que faz e de onde vem. ks: bônus que entram na conta -----
const pcF = v => `${Math.round(v*10)/10}%`.replace('.',','), nF = v => (Math.round(v*100)/100).toLocaleString('pt-BR');
const FICHA = [
  ['Ataque',[
    ['Ataque físico',()=>fmt(D.atk),()=>`Base dos ataques básicos e das habilidades físicas. Uma habilidade de 200% causa o dobro disto, antes da defesa do inimigo. Com ${WEAPONS[D.wtype]?WEAPONS[D.wtype].n.toLowerCase():'as mãos'}, vem mais de ${({arco:'Destreza',baralho:'Sorte e Destreza',adaga:'Força e Agilidade'})[D.wtype]||'Força'}.`,['atk','atkP']],
    ['Ataque mágico',()=>fmt(D.matk),()=>'Base de todas as magias, das curas e dos ataques com cajado. Cada ponto de Inteligência soma 1,6.',['matk','matkP']],
    ['Chance de crítico',()=>pcF(D.crit),()=>`Chance de um golpe físico ser crítico. Magias usam 60% dela, ou seja, ${pcF(D.crit*.6)}. Cada ponto de Sorte soma 0,35%.`,['crit']],
    ['Dano crítico',()=>pcF(D.critD*100),()=>'Quanto um crítico causa em relação ao golpe normal. Todo mundo começa em 150%.',['critD']],
    ['Ataques por segundo',()=>nF(1/D.aspd),()=>'Ritmo do ataque básico. O máximo é 3,85. Agilidade ajuda muito, Destreza ajuda um pouco.',['aspdP']],
    ['Precisão',()=>fmt(D.hit),()=>`Contra um inimigo do seu nível, um golpe físico acerta ${pcF(clamp(D.hit-S.lv*1.55+8,25,100))} das vezes. Magias nunca erram.`,['hit']],
    ['Dano contra chefes',()=>pcF(D.b.boss||0),()=>'Dano a mais em chefes, somado depois de todo o resto.',['boss']]]],
  ['Sinergia',[
    ['Força dos males',()=>pcF(D.mal*100),()=>'Dano de queimadura, veneno e sangramento. Cada ponto de Sabedoria soma 0,8%.',['malP']],
    ['Zonas e armadilhas',()=>pcF(D.zona*100),()=>'Dano de tudo que fica no chão, inclusive o que seus itens deixam. Cada ponto de Sabedoria soma 0,5%.',['zonaP']],
    ['Reações',()=>pcF(100+(D.b.reaP||0)),()=>'Dano de Vapor, Combustão, Choque, Fogaréu e Estilhaço.',['reaP']],
    ['Ajudantes',()=>`${pcF(D.ajud*100)}, até ${maxAjudantes()}`,()=>'Força de bichos, engenhocas e assombrações que lutam por você, e quantos cabem ao mesmo tempo. Cada ponto de Carisma soma 0,8%.',['ajudP']],
    ['Força da aura',()=>pcF(D.aura*100),()=>'Multiplica os bônus da aura ligada. Cada ponto de Carisma soma 0,4%.',['auraP']],
    ['Força dos escudos',()=>pcF(D.esc*100),()=>`Tamanho de todo escudo que você recebe. O limite é ${pcF(D.escMax*100)} da vida, e ele dura 12s. Áreas vermelhas atravessam 40% dele. Cada ponto de Tenacidade soma 1%.`,['escP']]]],
  ['Defesa',[
    ['Vida',()=>`${fmt(P.hp)} de ${fmt(D.hpM)}`,()=>'Ao chegar a zero, você volta para a vila e perde 2% da experiência do nível. Vem do nível, da classe e de Vitalidade.',['hpP']],
    ['Defesa',()=>fmt(D.def),()=>`Corta ${pcF(100*D.def/(D.def+70+S.lv*5))} do dano de um inimigo do seu nível. Quanto mais defesa, menos cada ponto rende.`,['def','defP']],
    ['Redução de dano',()=>pcF(clamp(D.b.res||0,0,60)),()=>'Corta o que sobrou depois da defesa. O máximo é 60%.',['res']],
    ['Áreas vermelhas',()=>pcF(100-clamp(D.b.areaR||0,0,40)),()=>'Quanto você sofre quando um aviso vermelho no chão acerta. A melhor defesa é sair de cima. Tenacidade reduz, até o limite de 40%.',['areaR']],
    ['Esquiva',()=>fmt(D.flee),()=>`Contra um inimigo do seu nível, evita ${pcF(clamp((D.flee-S.lv*1.35)*.75+6,3,75))} dos golpes comuns. Não vale para a área vermelha no chão: dessa, só andando ou rolando.`,['flee']],
    ['Esquiva perfeita',()=>pcF(D.pd),()=>'Chance de ignorar um golpe comum, seja de quem for.',['pd']],
    ['Roubo de vida',()=>pcF(D.b.leech||0),()=>'Parte do dano dos seus golpes volta como vida. Ajudantes e reações não contam.',['leech']]]],
  ['Recursos',[
    ['Mana',()=>`${fmt(P.sp)} de ${fmt(D.spM)}`,()=>'Gasta pelas habilidades. Volta sozinha e a cada ataque básico que acerta.',['spP']],
    ['Vida por segundo',()=>nF((1+D.hpM*.0055)*D.regen),()=>'Quanto volta sozinho a cada segundo. Sentar multiplica por seis.',['regen']],
    ['Mana por segundo',()=>nF((1+D.spM*.013+D.st.int*.03)*D.regen*D.manaR),()=>'Quanto volta sozinha a cada segundo. Sentar multiplica por seis. Sabedoria acelera.',['regen']],
    ['Recarga das habilidades',()=>pcF(D.cd*100),()=>'Tempo de espera em relação ao normal. Quanto menor, melhor. O mínimo é 40%.',['cdP']],
    ['Tempo de conjuração',()=>pcF(D.cast*100),()=>'Tempo para lançar magias em relação ao normal. Cada ponto de Destreza tira 0,7%.',['castP']],
    ['Efeito das poções',()=>pcF(100+(D.b.pot||0)),()=>'Quanto cada poção recupera em relação ao que está escrito nela.',['pot']]]],
  ['Fora da luta',[
    ['Velocidade de movimento',()=>pcF(D.spd/1.38),()=>'Rapidez ao andar. Mais rápido também é mais fácil sair das áreas vermelhas.',['spd']],
    ['Chance de itens',()=>pcF(100*(1+D.st.luk*.006+(D.b.dropP||0)/100)),()=>'Multiplica a chance de cair equipamento, carta, poção e minério. Cada ponto de Sorte soma 0,6%.',['dropP']],
    ['Experiência',()=>pcF(100+(D.b.xpP||0)),()=>'Quanto você ganha por monstro derrotado.',['xpP']],
    ['Desconto na vila',()=>pcF(D.desc*100),()=>'Abatimento na loja e na forja. Cada ponto de Carisma dá 0,3%, até 30%.',[]]]] ];
const ELS_FICHA = ['fogo','agua','terra','vento','sagrado','sombra'];
