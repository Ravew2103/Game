// ===== Dados do jogo: tudo que se ajusta sem mexer no motor =====
const STATS = { str:'FOR', agi:'AGI', vit:'VIT', int:'INT', dex:'DES', luk:'SOR' };
const STAT_INFO = {
  str:'Força: dano físico corpo a corpo', agi:'Agilidade: velocidade de ataque e esquiva', vit:'Vitalidade: vida, defesa e regeneração',
  int:'Inteligência: dano mágico, mana e cura', dex:'Destreza: precisão, dano de arco e conjuração mais rápida', luk:'Sorte: crítico e chance de achar itens' };

const ELEMENTS = {
  neutro:{n:'Neutro',c:'#a8988a'}, fogo:{n:'Fogo',c:'#e8553a'}, agua:{n:'Água',c:'#3a8fd6'}, terra:{n:'Terra',c:'#7c9a3a'},
  vento:{n:'Vento',c:'#35b39a'}, sagrado:{n:'Sagrado',c:'#eab52e'}, sombra:{n:'Sombra',c:'#7a4fb0'} };
const BEATS = { fogo:'terra', terra:'vento', vento:'agua', agua:'fogo' };
function elMult(a, d) {
  if (a === 'neutro') return 1;
  if (a === d) return .5;
  if (BEATS[a] === d) return 1.75;
  if (BEATS[d] === a) return .75;
  if ((a === 'sagrado' && d === 'sombra') || (a === 'sombra' && d === 'sagrado')) return 1.6;
  return 1;
}
const STATUS = { stun:'atordoar', slow:'lentidão', burn:'queimadura', poison:'veneno' };

// Bônus: usados por cartas, passivas, buffs e equipamentos
const BONUS = {
  str:['FOR',''], agi:['AGI',''], vit:['VIT',''], int:['INT',''], dex:['DES',''], luk:['SOR',''], all:['Todos os atributos',''],
  atk:['Ataque',''], matk:['Ataque mágico',''], def:['Defesa',''], atkP:['Ataque','%'], matkP:['Ataque mágico','%'], defP:['Defesa','%'],
  hpP:['Vida máxima','%'], spP:['Mana máxima','%'], aspdP:['Velocidade de ataque','%'], crit:['Chance de crítico','%'], critD:['Dano crítico','%'],
  hit:['Precisão',''], flee:['Esquiva',''], spd:['Velocidade de movimento','%'], leech:['Roubo de vida','%'], regen:['Regeneração','%'],
  castP:['Conjuração mais rápida','%'], cdP:['Recarga mais rápida','%'], dropP:['Chance de itens','%'], xpP:['Experiência','%'],
  pd:['Esquiva perfeita','%'], boss:['Dano contra chefes','%'], pot:['Efeito das poções','%'], res:['Redução de dano','%'],
  d_fogo:['Dano contra Fogo','%'], d_agua:['Dano contra Água','%'], d_terra:['Dano contra Terra','%'], d_vento:['Dano contra Vento','%'], d_sombra:['Dano contra Sombra','%'], d_neutro:['Dano contra Neutro','%'],
  p_burn:['Chance de queimar ao atacar','%'], p_poison:['Chance de envenenar ao atacar','%'], p_stun:['Chance de atordoar ao atacar','%'], p_slow:['Chance de causar lentidão ao atacar','%'] };
const bonusText = (b, k=1) => Object.entries(b).map(([i,v]) => i === 'el' ? `Arma vira ${ELEMENTS[v].n}` : `${BONUS[i][0]} ${v*k>=0?'+':''}${String(Math.round(v*k*10)/10).replace('.',',')}${BONUS[i][1]}`).join(', ');

// ===== Marcos de atributo =====
// Bônus extra a cada 5 e/ou a cada 10 pontos. Vale o total: base, equipamentos, cartas, passivas e buffs.
// n = quantos marcos já foram alcançados; w = tipo da arma em uso (o arco usa DES, as outras usam FOR).
const MILES = {
  str: { 10:(n,w) => ({ atk: w==='arco' ? n*2 : n*n+n*2, critD:n*3 }) },
  agi: { 5:n => ({ flee:n*2 }), 10:(n,w) => ({ aspdP:n*2, spd:n, atk: w==='adaga' ? n*n : 0 }) },
  vit: { 5:n => ({ def:n*2, regen:n*4 }), 10:n => ({ hpP:n*2 }) },
  int: { 5:n => ({ matk:n*3 }), 10:n => ({ matk:n*n, spP:n*3 }) },
  dex: { 5:n => ({ hit:n*2, atk:n }), 10:(n,w) => ({ atk: w==='arco' ? n*n+n*2 : 0, castP:n*2 }) },
  luk: { 5:n => ({ crit:n }), 10:n => ({ dropP:n*3, pd:n }) },
};
const mergeB = (o,b) => { for (const i in b) if (b[i]) o[i]=(o[i]||0)+b[i]; return o; };
// Tudo o que os marcos já alcançados dão para um total t
const mileSum = (k,t,w) => { const o={}; for (const s in MILES[k]) { const n=Math.floor(t/s); if (n>0) mergeB(o,MILES[k][s](n,w)); } return o; };
// Só o que se ganha ao chegar exatamente no marco v
const mileAt = (k,v,w) => { const a=mileSum(k,v,w), b=mileSum(k,v-1,w), o={}; for (const i in a) if (a[i]-(b[i]||0)) o[i]=a[i]-(b[i]||0); return o; };
const mileNext = (k,t) => Math.min(...Object.keys(MILES[k]).map(s => (Math.floor(t/s)+1)*s));

// ===== Habilidades =====
// t: hit (corpo), bolt (alvo à distância), area (em volta do alvo), nova (em volta de você), ground (zona contínua), dash, buff, heal, pas
const SK = {};
const sk = (id, n, t, o) => { SK[id] = Object.assign({ id, n, t, max:5, el:'neutro', sp:8, cd:1, cast:0, hits:1 }, o); return id; };

const CLASSES = {
  aprendiz: { n:'Aprendiz', tier:0, weap:['espada','adaga','maca'], hp:1, sp:1, col:['#c98d4e','#f4e2bd'], hat:'none', rec:{str:3,vit:2,agi:1}, d:'Todo herói da vila começa aqui, com uma faca de cozinha e muita vontade.',
    sk:[ sk('golpe','Golpe Firme','hit',{m:170,ml:22,sp:5,cd:1.6}), sk('socorro','Primeiros Socorros','heal',{m:12,ml:4,sp:7,cd:9}), sk('vigor','Vigor','pas',{b:{hpP:4,regen:8}}) ] },
  // --- 1ª evolução
  guarda: { n:'Guarda', tier:1, from:'aprendiz', weap:['espada'], hp:1.4, sp:.8, col:['#c0453e','#e9d9c4'], hat:'helm', rec:{str:4,vit:3,agi:1}, d:'Linha de frente. Aguenta pancada e devolve mais forte.',
    sk:[ sk('pesado','Golpe Pesado','hit',{m:230,ml:38,sp:8,cd:2,st:['stun',12,1.2]}), sk('giro','Giro de Lâmina','nova',{m:150,ml:28,r:105,sp:12,cd:3.5}), sk('brado','Brado da Vila','buff',{b:{def:6,vit:3,atkP:3},dur:40,sp:15,cd:20}), sk('couro','Couro Grosso','pas',{b:{hpP:4,regen:12}}) ] },
  arcanista: { n:'Arcanista', tier:1, from:'aprendiz', weap:['cajado'], hp:.95, sp:1.6, col:['#4a5cc0','#e6dcf5'], hat:'wizard', rec:{int:5,dex:3,vit:1}, d:'Magias elementais de longe. Frágil, mas o dano compensa.',
    sk:[ sk('dfogo','Dardo de Fogo','bolt',{m:80,ml:14,hits:3,mag:1,el:'fogo',sp:10,cd:1.4,cast:.6,st:['burn',25,4]}), sk('gelo','Estilhaço de Gelo','bolt',{m:190,ml:32,mag:1,el:'agua',sp:10,cd:2.2,cast:.5,st:['slow',80,3]}), sk('faisca','Faísca Saltitante','area',{m:170,ml:30,r:95,mag:1,el:'vento',sp:16,cd:3.2,cast:.7}), sk('mente','Mente Clara','pas',{b:{spP:6,int:1,regen:10}}) ] },
  batedor: { n:'Batedor', tier:1, from:'aprendiz', weap:['arco'], hp:1.15, sp:1, col:['#4c9150','#f0e3b8'], hat:'feather', rec:{dex:5,agi:3,luk:1}, d:'Arco e flecha. Mata antes que cheguem perto.',
    sk:[ sk('dupla','Flecha Dupla','bolt',{m:125,ml:18,hits:2,sp:8,cd:1.5}), sk('chuva','Chuva de Flechas','area',{m:160,ml:26,r:100,sp:14,cd:3.5,cast:.3}), sk('passo','Passo Leve','buff',{b:{agi:4,flee:4,spd:4},dur:40,sp:14,cd:20}), sk('coruja','Olho de Coruja','pas',{b:{dex:2,hit:3}}) ] },
  gatuno: { n:'Gatuno', tier:1, from:'aprendiz', weap:['adaga'], hp:1.2, sp:.9, col:['#7a4a86','#d9cfe2'], hat:'hood', rec:{agi:4,str:3,luk:2}, d:'Rápido, esquivo e com sorte para achar itens.',
    sk:[ sk('punhal','Punhalada','hit',{m:105,ml:16,hits:2,sp:7,cd:1.2,st:['poison',35,5]}), sk('leque','Leque de Facas','nova',{m:140,ml:24,r:115,sp:11,cd:3}), sk('mao','Mão Leve','pas',{b:{dropP:6,luk:2}}), sk('reflexo','Reflexos','pas',{b:{flee:4,aspdP:2}}) ] },
  devoto: { n:'Devoto', tier:1, from:'aprendiz', weap:['maca'], hp:1.15, sp:1.3, col:['#f1ead8','#e0aa3a'], hat:'veil', rec:{int:4,vit:3,dex:2}, d:'Cura, bênçãos e luz. O mais difícil de derrubar.',
    sk:[ sk('luz','Luz Suave','heal',{m:18,ml:6,sp:12,cd:4,cast:.3}), sk('centelha','Centelha Sagrada','bolt',{m:210,ml:34,mag:1,el:'sagrado',sp:9,cd:1.5,cast:.4}), sk('bencao','Bênção','buff',{b:{str:3,int:3,dex:3},dur:60,sp:18,cd:20}), sk('fe','Fé Serena','pas',{b:{regen:18,spP:4,hpP:2}}) ] },
  // --- 2ª evolução
  solar: { n:'Cavaleiro Solar', tier:2, from:'guarda', weap:['espada'], hp:1.8, sp:1, col:['#e9b13a','#fff4d6'], hat:'sunhelm', rec:{vit:4,str:4,int:1}, d:'Armadura dourada e golpes sagrados. Protege e julga.',
    sk:[ sk('lsol','Lança do Sol','bolt',{m:430,ml:66,el:'sagrado',sp:16,cd:2}), sk('radiante','Escudo Radiante','buff',{b:{res:5,def:8},dur:45,sp:25,cd:25}), sk('julga','Julgamento','area',{m:360,ml:62,r:125,el:'sagrado',sp:32,cd:6,cast:.5,st:['stun',40,1.8]}), sk('jura','Juramento','pas',{b:{defP:4,atkP:3,d_sombra:5}}) ] },
  urso: { n:'Urso Rubro', tier:2, from:'guarda', weap:['espada'], hp:1.6, sp:.8, col:['#8e2f2b','#5b3a2c'], hat:'bear', rec:{str:5,agi:3,vit:1}, d:'Força bruta. Quanto mais perto do inimigo, melhor.',
    sk:[ sk('sangra','Talho Sangrento','hit',{m:130,ml:22,hits:3,sp:15,cd:1.8,leech:12}), sk('furia','Fúria Rubra','buff',{b:{atkP:7,aspdP:5,spd:3},dur:30,sp:28,cd:35}), sk('terremoto','Terremoto','nova',{m:330,ml:58,r:145,el:'terra',sp:30,cd:5.5,st:['stun',35,1.5]}), sk('pele','Pele de Urso','pas',{b:{hpP:3,atkP:3,p_stun:1}}) ] },
  tempestario: { n:'Tempestário', tier:2, from:'arcanista', weap:['cajado'], hp:1.15, sp:2, col:['#2c7f9e','#bfe9ef'], hat:'storm', rec:{int:5,dex:4}, d:'Cobre o mapa com fogo, gelo e raio.',
    sk:[ sk('nevasca','Nevasca','ground',{m:75,ml:13,r:125,dur:5,mag:1,el:'agua',sp:30,cd:7,cast:1,st:['slow',60,2]}), sk('tormenta','Tormenta','ground',{m:95,ml:17,r:115,dur:4.5,mag:1,el:'vento',sp:34,cd:7,cast:1}), sk('meteoro','Chuva de Meteoros','ground',{m:125,ml:24,r:130,dur:5,mag:1,el:'fogo',sp:46,cd:10,cast:1.4,st:['burn',40,4]}), sk('olho','Olho da Tormenta','pas',{b:{matkP:4,castP:6}}) ] },
  astronomo: { n:'Astrônomo', tier:2, from:'arcanista', weap:['cajado'], hp:1.15, sp:1.8, col:['#35306f','#f2cf63'], hat:'star', rec:{int:5,luk:2,dex:2}, d:'Lê as estrelas e derruba algumas na cabeça dos outros.',
    sk:[ sk('cadente','Estrela Cadente','bolt',{m:420,ml:68,mag:1,el:'sagrado',sp:22,cd:2.2,cast:.7}), sk('constel','Constelação','buff',{b:{matkP:6,cdP:4,crit:3},dur:45,sp:30,cd:30}), sk('buraco','Buraco Negro','ground',{m:105,ml:19,r:135,dur:4.5,mag:1,el:'sombra',sp:42,cd:9,cast:1,pull:1,st:['slow',100,1]}), sk('orbita','Órbita Estável','pas',{b:{spP:5,matkP:3,critD:6}}) ] },
  falcoeiro: { n:'Falcoeiro', tier:2, from:'batedor', weap:['arco'], hp:1.3, sp:1.1, col:['#8a5a2c','#cfe0a0'], hat:'falcon', rec:{dex:5,luk:3,agi:2}, d:'Um tiro, um crítico, um falcão feliz.', pet:1,
    sk:[ sk('mergulho','Mergulho do Falcão','bolt',{m:300,ml:48,el:'vento',sp:18,cd:2,crit:15}), sk('marcado','Alvo Marcado','buff',{b:{crit:5,critD:10,hit:5},dur:40,sp:22,cd:25}), sk('perfura','Flecha Perfurante','area',{m:330,ml:55,r:120,sp:26,cd:4,cast:.3,crit:10}), sk('laco','Laço com o Falcão','pas',{b:{crit:2,atkP:3,luk:1}}) ] },
  trovador: { n:'Trovador', tier:2, from:'batedor', weap:['arco'], hp:1.35, sp:1.4, col:['#d0588a','#ffe3a8'], hat:'bard', rec:{dex:4,agi:4,int:2}, d:'Luta no ritmo. As canções fortalecem tudo ao redor.',
    sk:[ sk('acorde','Acorde Cortante','area',{m:230,ml:38,r:120,el:'vento',sp:18,cd:2.4}), sk('balada','Balada Heroica','buff',{b:{all:3,atkP:4,aspdP:4},dur:60,sp:32,cd:30}), sk('ninar','Canção de Ninar','nova',{m:180,ml:35,r:155,sp:24,cd:7,st:['stun',70,2.5]}), sk('ouvido','Ouvido Absoluto','pas',{b:{aspdP:3,spP:5,regen:10}}) ] },
  sombra: { n:'Sombra', tier:2, from:'gatuno', weap:['adaga'], hp:1.4, sp:1, col:['#2f2a44','#c23a5c'], hat:'mask', rec:{agi:4,str:4,luk:3}, d:'Aparece nas costas do alvo. O resto é crítico.',
    sk:[ sk('sombrio','Passo Sombrio','dash',{m:310,ml:55,el:'sombra',sp:16,cd:3,crit:40}), sk('manto','Manto Noturno','buff',{b:{flee:9,critD:8,spd:4},dur:35,sp:24,cd:28}), sk('danca','Dança das Sombras','hit',{m:95,ml:17,hits:6,el:'sombra',sp:30,cd:4,crit:15}), sk('letal','Instinto Letal','pas',{b:{crit:3,critD:6,aspdP:2}}) ] },
  boticario: { n:'Boticário', tier:2, from:'gatuno', weap:['adaga'], hp:1.3, sp:1.3, col:['#5f8f3c','#f3d25c'], hat:'goggles', rec:{str:3,int:2,vit:3,agi:2}, d:'Frascos, bombas e poções que curam o dobro.',
    sk:[ sk('frasco','Frasco de Veneno','ground',{m:85,ml:15,r:115,dur:6,el:'terra',sp:22,cd:6,st:['poison',90,5]}), sk('tonico','Tônico Rubro','buff',{b:{atkP:6,leech:1.5,regen:20},dur:40,sp:24,cd:28}), sk('bomba','Bomba Instável','area',{m:370,ml:64,r:130,el:'fogo',sp:28,cd:4.5,st:['burn',50,4]}), sk('maos','Mãos de Boticário','pas',{b:{pot:20,atkP:3,p_poison:3}}) ] },
  oraculo: { n:'Oráculo', tier:2, from:'devoto', weap:['maca'], hp:1.25, sp:1.9, col:['#ffffff','#7fb6e6'], hat:'halo', rec:{int:5,vit:2,dex:3}, d:'Santuários que curam você e queimam o mal.',
    sk:[ sk('coluna','Coluna de Luz','area',{m:380,ml:66,r:115,mag:1,el:'sagrado',sp:24,cd:3,cast:.7}), sk('santuario','Santuário','ground',{m:80,ml:14,r:130,dur:6,mag:1,el:'sagrado',sp:36,cd:9,self:1,healz:2}), sk('graca','Graça','buff',{b:{hpP:5,def:5,matkP:5,regen:20},dur:60,sp:36,cd:30}), sk('voz','Voz do Alto','pas',{b:{matkP:4,castP:6,d_sombra:4}}) ] },
  sineiro: { n:'Monge do Sino', tier:2, from:'devoto', weap:['maca'], hp:1.6, sp:1.2, col:['#d9762b','#fbe7c0'], hat:'monk', rec:{str:5,agi:3,vit:2}, d:'Acorda monstros a golpes de sino. Pacífico até aí.',
    sk:[ sk('combo','Combo do Sino','hit',{m:128,ml:23,hits:4,el:'sagrado',sp:18,cd:2}), sk('bronze','Corpo de Bronze','buff',{b:{def:7,atkP:6,aspdP:3},dur:45,sp:26,cd:28}), sk('onda','Onda do Sino','nova',{m:320,ml:56,r:140,el:'sagrado',sp:28,cd:5,st:['stun',45,1.6]}), sk('discip','Disciplina','pas',{b:{atkP:4,aspdP:2,flee:2}}) ] },
};
// Habilidades da 2ª evolução vão até o nível 10. Não há pontos para tudo: é preciso escolher.
for (const C of Object.values(CLASSES)) if (C.tier===2) for (const id of C.sk) SK[id].max = 10;
const skEff = l => l<=5 ? l : 5+(l-5)*.6; // do 6 em diante cada nível rende menos
const JOB_CAP = [10, 25, 30], JOB_CHANGE = [10, 20], MAX_LV = 50;
// Os cinco primeiros níveis passam rápido; dali em diante cada um pede uma caçada de verdade
const xpNeed = l => Math.floor((20*Math.pow(l,1.9)+12)*(1+Math.max(0,l-4)/4.5+(Math.max(0,l-4)/16)**2));
const jobNeed = (tier,j) => Math.floor([18*Math.pow(j,1.5)+6, 26*Math.pow(j,1.8)+40, 95*Math.pow(j,1.6)+600][tier]*[1.2,3.6,10][tier]);
const statCost = v => 1 + Math.floor((v-1)/15);
const pointsAt = l => 3 + Math.floor(l/5);

// ===== Equipamentos =====
const TIER_LV = [1,8,16,26,38], TIER_COL = ['#b98a5a','#a9b4bd','#62b0c9','#9a78d8','#f0b93c'], TIER_PRICE = [60,420,1500,4800,13000];
const SLOTS = { arma:'Arma', cabeca:'Cabeça', corpo:'Armadura', capa:'Capa', botas:'Botas', amuleto:'Amuleto' };
const WEAPONS = {
  espada:{n:'Espada',names:['Espada de Treino','Espada da Guarnição','Lâmina Coral','Espada de Corda','Presa do Inverno'],range:58},
  cajado:{n:'Cajado',names:['Galho Torto','Cajado de Aveleira','Cajado de Maré','Ponteiro Arcano','Cetro de Geada'],range:210},
  arco:{n:'Arco',names:['Arco de Brinquedo','Arco de Caça','Arco de Barbatana','Arco Mecânico','Arco Aurora'],range:235},
  adaga:{n:'Adaga',names:['Faca de Cozinha','Adaga de Espinho','Garra de Coral','Ponteiro Afiado','Lasca de Gelo'],range:52},
  maca:{n:'Maça',names:['Rolo de Massa','Maça de Pinha','Badalo de Bronze','Pêndulo','Martelo Glacial'],range:56} };
const ITEMS = {};
for (const [w,o] of Object.entries(WEAPONS)) o.names.forEach((n,t) => {
  const a = [14,34,62,100,150][t];
  const b = w==='cajado' ? {matk:a, atk:Math.round(a*.3)} : w==='maca' ? {atk:Math.round(a*.92), matk:Math.round(a*.85)} : w==='adaga' ? {atk:Math.round(a*.86), aspdP:10} : w==='arco' ? {atk:Math.round(a*.95), hit:4} : {atk:Math.round(a*1.05), def:2+t*2};
  ITEMS[w+t] = { id:w+t, n, slot:'arma', w, t, b, price:TIER_PRICE[t] };
});
const ARMORS = {
  cabeca:{names:['Boina de Lã','Capuz de Folhas','Chapéu de Concha','Cartola de Relojoeiro','Gorro de Aurora'],b:t=>({def:[2,5,9,14,20][t],int:t,dex:t})},
  corpo:{names:['Avental Reforçado','Colete de Casca','Cota de Escamas','Peitoral de Latão','Manto de Pelúcia Real'],b:t=>({def:[5,11,20,31,45][t],hpP:t*2})},
  capa:{names:['Toalha de Mesa','Capa de Musgo','Capa de Espuma','Capa de Páginas','Capa de Nuvem'],b:t=>({def:[1,3,6,9,13][t],flee:3+t*3})},
  botas:{names:['Tamancos','Botas de Trilha','Sandálias de Maré','Botas de Mola','Botas de Neve'],b:t=>({def:[2,4,7,11,16][t],spd:2+t*2,agi:t})},
  amuleto:{names:['Trevo Seco','Anel de Resina','Pérola Torta','Relógio de Bolso','Floco Eterno'],b:t=>({luk:1+t*2,spP:2+t*3,str:t,int:t})} };
for (const [s,o] of Object.entries(ARMORS)) o.names.forEach((n,t) => { ITEMS[s+t] = { id:s+t, n, slot:s, t, b:o.b(t), price:Math.round(TIER_PRICE[t]*.7) }; });
// ----- Raridade: bônus sorteados que vêm com a peça. [mínimo, máximo] no nível de equipamento mais alto -----
const RAR = [{n:'Comum',c:'#a8988a',k:0},{n:'Incomum',c:'#4f9f52',k:1},{n:'Raro',c:'#2f7fd0',k:2},{n:'Lendário',c:'#e08a1e',k:3}];
const AFIXOS = {
  arma:{atkP:[4,10],matkP:[4,10],crit:[3,8],critD:[8,22],aspdP:[3,8],boss:[6,16],leech:[1,3],cdP:[4,10],hit:[6,16]},
  resto:{hpP:[4,10],spP:[5,14],def:[5,14],flee:[4,12],regen:[12,34],crit:[2,5],cdP:[3,7],spd:[2,6],dropP:[5,14],xpP:[4,10],pot:[8,22],str:[2,6],agi:[2,6],vit:[2,6],int:[2,6],dex:[2,6],luk:[2,6]} };
function sorteiaBonus(slot,t,q) { const L=AFIXOS[slot==='arma'?'arma':'resto'], ks=Object.keys(L), x={}, f=.45+t*.1375; for (let i=0;i<RAR[q].k;i++) { const k=ks.splice(Math.random()*ks.length|0,1)[0], [a,b]=L[k]; x[k]=Math.max(1,Math.round((a+Math.random()*(b-a))*f*(q===3?1.15:1))); } return x; }
const REFINE_RATE = [100,100,100,100,75,60,45,35,25,15], refineCost = (it,r) => Math.round((40+TIER_PRICE[it.uni||it.conj?faixa(S.lv):it.t]*.12)*(r+1));

const USE = {
  p1:{n:'Suco de Maçã',hp:70,price:15,d:'Recupera 70 de vida',c:'#e2574c'}, p2:{n:'Suco de Pitanga',hp:240,price:55,d:'Recupera 240 de vida',c:'#c22f58'},
  p3:{n:'Suco de Jabuticaba',hp:700,price:170,d:'Recupera 700 de vida',c:'#5e2a68'}, s1:{n:'Chá de Hortelã',sp:60,price:40,d:'Recupera 60 de mana',c:'#3f9fd0'}, s2:{n:'Chá de Lavanda',sp:200,price:140,d:'Recupera 200 de mana',c:'#7a6fd8'} };

// ===== Monstros e cartas ===== hm/am: multiplicadores de vida e ataque; ag: agressivo; rg: alcance
const MOBS = {
  trevinho:{n:'Trevinho',lv:1,el:'terra',hm:.8,am:.6,sp:38,junk:['Folha Fofa',4],card:{s:'botas',b:{luk:3,dropP:5}}},
  joanete:{n:'Joaninha de Elmo',lv:4,el:'terra',hm:1,am:.8,sp:44,junk:['Pintinha Preta',8],card:{s:'cabeca',b:{def:6,vit:2}}},
  nabo:{n:'Nabo Bravo',lv:7,el:'terra',hm:1.1,am:1,sp:56,ag:1,junk:['Rama de Nabo',13],card:{s:'arma',b:{atk:12,str:2}}},
  reinabo:{n:'Rei Nabão',lv:10,el:'terra',boss:1,sp:50,rg:60,min:'nabo',junk:['Coroa de Casca',300],card:{s:'corpo',b:{hpP:15,str:4,regen:30}}},
  cogumim:{n:'Cogumim',lv:11,el:'terra',hm:1.1,am:.9,sp:42,junk:['Esporo Doce',18],card:{s:'arma',b:{p_poison:12,atkP:4}}},
  pinha:{n:'Ouriço Pinha',lv:14,el:'neutro',hm:1.3,am:1,sp:54,junk:['Escama de Pinha',23],card:{s:'capa',b:{def:8,res:4}}},
  lanterna:{n:'Vaga-lanterna',lv:17,el:'fogo',hm:.85,am:1.1,sp:62,ag:1,rg:170,junk:['Pavio Aceso',29],card:{s:'arma',b:{el:'fogo',matkP:4}}},
  micelia:{n:'Dona Micélia',lv:20,el:'sombra',boss:1,sp:40,rg:190,min:'cogumim',junk:['Renda de Micélio',700],card:{s:'cabeca',b:{int:6,matkP:8,spP:10}}},
  bule:{n:'Caranguejo-bule',lv:21,el:'agua',hm:1.3,am:1,sp:46,junk:['Caco de Porcelana',36],card:{s:'corpo',b:{def:10,vit:5}}},
  sombrinha:{n:'Medusa Sombrinha',lv:24,el:'agua',hm:.9,am:1.15,sp:50,ag:1,rg:165,junk:['Fita Translúcida',42],card:{s:'arma',b:{el:'agua',p_slow:12}}},
  baiacu:{n:'Baiacu Balão',lv:27,el:'vento',hm:1.15,am:1.1,sp:58,ag:1,junk:['Espinho Inflável',49],card:{s:'amuleto',b:{crit:6,luk:4}}},
  casco:{n:'Capitão Casco',lv:30,el:'agua',boss:1,sp:46,rg:65,min:'bule',junk:['Luneta Rachada',1500],card:{s:'capa',b:{flee:15,agi:6,res:6}}},
  engrenato:{n:'Engrenato',lv:31,el:'neutro',hm:1,am:1,sp:80,ag:1,junk:['Engrenagem Roída',58],card:{s:'arma',b:{aspdP:9,agi:3}}},
  livro:{n:'Livro Rabugento',lv:34,el:'sombra',hm:.95,am:1.25,sp:52,rg:180,junk:['Página Resmungona',65],card:{s:'cabeca',b:{int:5,castP:12}}},
  lencol:{n:'Lençol Assustado',lv:36,el:'sombra',hm:1.1,am:1.15,sp:64,ag:1,junk:['Retalho Gelado',72],card:{s:'capa',b:{leech:3,flee:8}}},
  cuco:{n:'Cuco Colossal',lv:40,el:'vento',boss:1,sp:48,rg:200,min:'engrenato',junk:['Mola Mestra',3200],card:{s:'amuleto',b:{cdP:15,aspdP:10,all:3}}},
  pinguim:{n:'Pinguim Cachecol',lv:40,el:'agua',hm:1.2,am:1.05,sp:60,junk:['Novelo Gelado',84],card:{s:'botas',b:{spd:8,vit:5,hpP:5}}},
  raposa:{n:'Raposa de Geada',lv:43,el:'vento',hm:1,am:1.3,sp:88,ag:1,junk:['Pelo Cintilante',92],card:{s:'arma',b:{crit:7,critD:20}}},
  sorvete:{n:'Golem Sorvete',lv:46,el:'agua',hm:1.7,am:1.25,sp:44,ag:1,junk:['Casquinha Rachada',105],card:{s:'corpo',b:{res:8,def:14}}},
  algodao:{n:'Dragão Algodão',lv:50,el:'sagrado',boss:1,sp:52,rg:210,min:'raposa',junk:['Fio de Nuvem Real',9000],card:{s:'arma',b:{atkP:15,matkP:15,boss:20}}},
};
// mat: som do golpe; wt: peso (quanto maior, menos é empurrado); gib: formato e cores dos pedaços que voam
const BODY = {
  trevinho:['mole',.8,'folha','#6fb546','#f3e3b4'], joanete:['duro',1,'casca','#d8453c','#c3ccd4'], nabo:['mole',1,'folha','#f6eef2','#5fa343'], reinabo:['mole',6,'folha','#b35c9d','#f0bd3a'],
  cogumim:['mole',.9,'casca','#e08a3c','#f7e8cf'], pinha:['duro',1.3,'casca','#8b5a36','#b9824c'], lanterna:['louca',.7,'caco','#ffd75c','#7b4b32'], micelia:['mole',6,'folha','#7d4aa0','#f5d9ff'],
  bule:['louca',1.3,'caco','#ffffff','#3b78b8'], sombrinha:['mole',.7,'gota','#a9c8ff','#f7bcd8'], baiacu:['mole',.7,'caco','#f2b83c','#fff3d0'], casco:['duro',7,'casca','#8a5a36','#e2694b'],
  engrenato:['metal',1,'mola','#d59b3b','#9b8a93'], livro:['papel',.8,'papel','#fbf0d6','#6c3f8f'], lencol:['papel',.7,'papel','#eef0fb','#9fc0ee'], cuco:['duro',7,'mola','#8a5433','#d59b3b'],
  pinguim:['mole',1.1,'pena','#3c4a68','#ffffff'], raposa:['gelo',.9,'caco','#cfe6f7','#7fb6e6'], sorvete:['gelo',1.8,'gota','#f7c6d6','#bfe8dd'], algodao:['mole',7,'pena','#ffffff','#ffd3e4'] };
function preparaMob(id) {
  const m=MOBS[id], [mat,wt,gib,...gc]=BODY[id]; Object.assign(m,{mat,wt,gib,gc});
  m.id = id; if (m.boss) { m.hm = 18+m.lv*.22; m.am = 1.45; }
  m.rg = m.rg || 42; m.size = m.boss ? 2.1 : 1;
  forca(m, m.lv);
}
Object.keys(MOBS).forEach(preparaMob);
// Com anel, mão esquerda, dons e itens únicos o herói cresce mais: a vida dos monstros acompanha
function folego(m,lv) { return m.boss ? (lv<20?1:lv<30?1.1:lv<40?1.7:lv<50?1.5:1.4) : lv<20?1:1.1; }
function forca(m, lv) { // vida, ataque, experiência e defesa para um nível
  m.lv = lv; m.hp = Math.round((30+lv*14+lv*lv*1.3)*m.hm*folego(m,lv)); m.atk = Math.round((5+lv*3+lv*lv*.03)*m.am*(m.boss&&lv>=30?1.12:1));
  m.xp = Math.round((7+3*Math.pow(lv,1.6))*(m.boss?14:(.6+m.hm*.4))); m.def = lv*(m.boss?1.6:.8); return m;
}
// ===== Mundo Desperto: abre ao vencer o Dragão Algodão. Cada nível fortalece todos os mapas e traz uma regra extra =====
const DESPERTO = [
  {n:'Fúria',d:'monstros andam e atacam mais rápido',f:m=>{ m.sp*=1.3; m.furia=1; }},
  {n:'Pólvora',d:'monstros comuns estouram ao cair',f:m=>{ if (!m.boss) m.explode=1; }},
  {n:'Casca dura',d:'monstros têm muito mais defesa',f:m=>{ m.def=Math.round(m.def*1.7); }} ];
const DESP_MAX = 30, regraDesp = n => DESPERTO[(n-1)%DESPERTO.length], DESP = {};
const nvDesp = n => 49+n; // nível dos monstros no Mundo Desperto
function monstro(id, n) { if (!n) return MOBS[id]; const k=id+n; if (DESP[k]) return DESP[k];
  const o=MOBS[id], m=forca({...o,hm:o.boss?28:o.hm}, nvDesp(n)+(o.boss?2:0)); m.hp=Math.round(m.hp*1.12*Math.pow(1.1,n)); m.atk=Math.round(m.atk*1.04*Math.pow(1.042,n)); m.xp=Math.round(m.xp*(1+n*.06)); regraDesp(n).f(m); return DESP[k]=m; }
const COMBOS = [
  { c:['trevinho','nabo','joanete'], n:'Horta Unida', b:{all:3,xpP:8} },
  { c:['cogumim','pinha'], n:'Guardiões do Bosque', b:{p_poison:8,hpP:8} },
  { c:['sombrinha','baiacu'], n:'Maré Alta', b:{crit:6,critD:15} },
  { c:['livro','lencol'], n:'Biblioteca Assombrada', b:{matkP:10,leech:2} },
  { c:['raposa','pinguim'], n:'Corrida na Neve', b:{aspdP:8,flee:12} },
  { c:['reinabo','micelia','casco','cuco'], n:'Quatro Coroas', b:{all:10,boss:15} } ];

// ===== Mapas =====
const MAPS = {
  vila:{n:'Vila Avelã',lv:'Segura',g:['#a9cf74','#97c264','#c3dd8c'],path:'#e6cf9c',mobs:[],dec:['arvore','arvore','flor','arbusto'],nd:46,next:'campos',sky:'#bfe3ee'},
  campos:{n:'Campos do Trevo',lv:'1 a 10',rec:1,g:['#9ccf6a','#86bf5a','#bfe08a'],path:'#dcc48d',mobs:['trevinho','trevinho','joanete','nabo'],boss:'reinabo',dec:['arvore','arbusto','flor','flor','pedra'],nd:70,prev:'vila',next:'bosque',sky:'#c6e8f0'},
  bosque:{n:'Bosque Cogumelo',lv:'11 a 20',rec:11,g:['#5f9a6b','#4f875e','#7cb07c'],path:'#a99470',mobs:['cogumim','cogumim','pinha','lanterna'],boss:'micelia',dec:['pinheiro','pinheiro','cogumelo','cogumelo','arbusto'],nd:90,prev:'campos',next:'costa',sky:'#9cc8b8'},
  costa:{n:'Costa Porcelana',lv:'21 a 30',rec:21,g:['#f1dba4','#e8cc8e','#f8e9c2'],path:'#fff3d3',mobs:['bule','bule','sombrinha','baiacu'],boss:'casco',dec:['palmeira','coral','concha','pedra','coral'],nd:62,prev:'bosque',next:'ruinas',sky:'#a5e0e6'},
  ruinas:{n:'Ruínas do Relógio',lv:'31 a 40',rec:31,g:['#a895a8','#98849b','#bba9b8'],path:'#cdbfae',mobs:['engrenato','engrenato','livro','lencol'],boss:'cuco',dec:['coluna','engrenagem','coluna','pedra','lampiao'],nd:64,prev:'costa',next:'pico',sky:'#c9b6cf'},
  pico:{n:'Pico do Algodão',lv:'41 a 50',rec:40,g:['#e4f0f7','#d1e4f0','#f7fcff'],path:'#c3d9e6',mobs:['pinguim','raposa','raposa','sorvete'],boss:'algodao',dec:['pinheironeve','pinheironeve','cristal','pedraneve'],nd:74,prev:'ruinas',sky:'#d6e9f7'},
};
let WORLD = 1800; // lado do mapa atual: muda ao entrar em cada lugar

// ===== Missões (em sequência) =====
// x: parte do nível atual que a missão dá de experiência; o: posição na lista da primeira versão, para salvamentos antigos
// Aprendizados: acontecem quando acontecerem, sem travar a história. Cada um dá seu prêmio uma vez
const APRENDE = { classe1:{n:'Primeira evolução',g:150,eq:'corpo0'}, classe2:{n:'Segunda evolução',g:2000,items:{p3:8,s2:5}}, carta:{n:'Primeira carta encaixada',g:200,items:{p2:6}}, refino:{n:'Primeiro equipamento +3',g:500,items:{p2:10,ore:3}} };
const QUESTS = [
  {t:'Derrote 5 Trevinhos nos Campos do Trevo',k:'kill',m:'trevinho',q:5,g:60,items:{p1:8},o:0},
  {t:'Derrote 12 Nabos Bravos',k:'kill',m:'nabo',q:12,g:200,card:'joanete',eq:'cabeca0',o:3},
  {t:'Enfrente o Rei Nabão',k:'kill',m:'reinabo',q:1,g:500,eq:'botas1',o:5},
  {t:'Colete esporos: derrote 15 Cogumins',k:'kill',m:'cogumim',q:15,g:600,items:{ore:4},o:6},
  {t:'Abra caminho: derrote 20 Ouriços Pinha',k:'kill',m:'pinha',q:20,g:500,x:.2,items:{p2:4}},
  {t:'Apague 20 Vaga-lanternas',k:'kill',m:'lanterna',q:20,g:700,x:.2,items:{s1:6}},
  {t:'Enfrente Dona Micélia no Bosque',k:'kill',m:'micelia',q:1,g:1500,eq:'amuleto2',o:8},
  {t:'Derrote 30 Caranguejos-bule',k:'kill',m:'bule',q:30,g:1800,items:{ore:6},o:10},
  {t:'Feche 25 Medusas Sombrinha',k:'kill',m:'sombrinha',q:25,g:1800,x:.2,items:{p2:8}},
  {t:'Estoure 25 Baiacus (e saia de perto!)',k:'kill',m:'baiacu',q:25,g:2200,x:.2,items:{ore:4}},
  {t:'Derrube o Capitão Casco',k:'kill',m:'casco',q:1,g:4000,eq:'corpo3',o:11},
  {t:'Desmonte 35 Engrenatos',k:'kill',m:'engrenato',q:35,g:3000,x:.2,items:{p3:6}},
  {t:'Silencie 35 Livros Rabugentos',k:'kill',m:'livro',q:35,g:4000,items:{ore:10,p3:10},o:12},
  {t:'Dobre 35 Lençóis Assustados',k:'kill',m:'lencol',q:35,g:4000,x:.2,items:{s2:8}},
  {t:'Pare o Cuco Colossal',k:'kill',m:'cuco',q:1,g:9000,eq:'capa4',o:13},
  {t:'Vença 40 Pinguins na corrida',k:'kill',m:'pinguim',q:40,g:6000,x:.2,items:{p3:10}},
  {t:'Derrote 45 Raposas de Geada',k:'kill',m:'raposa',q:45,g:8000,items:{ore:15,s2:15},o:14},
  {t:'Derreta 40 Golens Sorvete',k:'kill',m:'sorvete',q:40,g:9000,x:.2,items:{ore:12}},
  {t:'Suba ao topo e enfrente o Dragão Algodão',k:'kill',m:'algodao',q:1,g:30000,eq:'amuleto4',o:15},
];
