// ===== Sinergias: auras, variações, passivas que mudam regras, reações e o golpe final de cada classe =====
// A ideia: poucas ativas na barra, e o resto da montagem decide o que elas fazem.
//   cria: o que a habilidade deixa no inimigo ou em você. usa: do que ela tira proveito. A tela cruza os dois e mostra o que combina.
Object.assign(STATUS, { sangue:'sangramento', marca:'marca' });
const MALES = ['burn','slow','poison','stun','sangue','marca'];
const COR_MAL = { burn:'#ff9a3a', slow:'#7fc4ff', poison:'#9fd84a', stun:'#ffe27a', sangue:'#ff4a5a', marca:'#ff9ae0' };
const NOME_TAG = { burn:'Queimadura', slow:'Lentidão', poison:'Veneno', stun:'Atordoar', sangue:'Sangramento', marca:'Marca', escudo:'Escudo', carga:'Cargas', zona:'Zonas', cura:'Cura', critico:'Crítico', reacao:'Reações', basico:'Ataque básico', esquiva:'Esquiva' };
const BARRA = 4, CARGA_MAX = 5, SANGUE_MAX = 5, RUNA_NV = 2;

// Buffs viram auras: ficam ligadas, sem mana e sem botão. Só uma por vez.
for (const id in SK) if (SK[id].t==='buff') SK[id].t='aura';

// ----- Habilidades novas -----
const nova = (c,...l) => CLASSES[c].sk.push(...l);
const pas = (id,n,o) => sk(id,n,'pas',{b:{},...o}), p1 = v => String(Math.round(v*10)/10).replace('.',',');
nova('aprendiz', pas('embalo','Embalo',{ d:l=>`Depois de usar uma habilidade, o próximo ataque básico causa +${p1(20+12*l)}% de dano`, usa:['basico'] }),
  pas('treinado','Olho Treinado',{ d:l=>`+${p1(5*l)}% de dano em quem está marcado ou sangrando`, usa:['marca','sangue'] }));
nova('guarda',
  pas('quebra','Quebra-guarda',{ d:l=>`+${p1(6*l)}% de dano em quem está atordoado ou lento`, usa:['stun','slow'] }),
  pas('ritmado','Terceiro Golpe',{ d:l=>`O terceiro ataque básico da sequência adianta todas as recargas em ${p1(.2*l)}s`, usa:['basico'] }));
nova('arcanista',
  sk('foco','Foco Elemental','aura',{ b:{matkP:3,castP:2}, d:'Reações causam 30% mais dano', usa:['reacao'] }),
  pas('reagente','Reagente',{ d:l=>`Reações causam +${p1(14*l)}% de dano e devolvem ${p1(2+l)} de mana`, usa:['reacao'] }),
  pas('eco','Eco Arcano',{ d:l=>`${p1(5*l)}% de chance de uma magia sair sem custo e sem recarga` }));
nova('batedor',
  pas('mira','Mira Firme',{ d:l=>`+${p1(4*l)}% de dano em alvos distantes e +${p1(3*l)}% em marcados`, usa:['marca'] }),
  pas('marcador','Marcador',{ d:l=>`O terceiro ataque básico da sequência deixa o alvo marcado por ${p1(3+l)}s`, cria:['marca'], usa:['basico'] }));
nova('gatuno',
  sk('lamina','Lâmina Untada','aura',{ b:{p_poison:4,aspdP:2}, cria:['poison'] }),
  pas('oportuno','Oportunista',{ d:l=>`+${p1(5*l)}% de crítico em quem está envenenado, atordoado, lento ou sangrando`, usa:['poison','stun','slow','sangue'], cria:['critico'] }),
  pas('retirada','Retirada',{ d:l=>`Depois de esquivar rolando, a próxima habilidade causa +${p1(12*l)}% de dano`, usa:['esquiva'] }));
nova('devoto',
  pas('luzviva','Luz Viva',{ d:l=>`Cura que passaria da vida cheia vira escudo, até ${p1(5*l)}% da vida`, usa:['cura'], cria:['escudo'] }),
  pas('castigo','Castigo',{ d:l=>`Curar com uma habilidade solta um pulso sagrado de ${p1(40*l)}% em volta de você`, usa:['cura'] }));
nova('solar',
  pas('egide','Égide',{ d:l=>`Atordoar um inimigo dá escudo de ${p1(2.5*l)}% da vida`, usa:['stun'], cria:['escudo'] }),
  pas('retrib','Retribuição',{ d:l=>`Ao apanhar, ${p1(12*l)}% de chance de responder com luz: 120% de dano, e o atacante fica marcado`, cria:['marca'] }),
  pas('sentenca','Sentença',{ d:l=>`Golpes sagrados em marcados ou atordoados: +${p1(8*l)}% de dano e +${p1(4*l)}% de crítico`, usa:['marca','stun'], cria:['critico'] }),
  sk('aurora','Aurora','nova',{ m:320,ml:80,r:165,el:'sagrado',sp:34,cd:10,final:1,gasta:'escudo',porG:.05 }));
nova('urso',
  pas('hemor','Hemorragia',{ d:l=>`Golpes físicos têm ${p1(14*l)}% de chance de causar 1 sangramento`, cria:['sangue'] }),
  pas('sede','Sede de Sangue',{ d:l=>`Rouba +${p1(1.2*l)}% de vida de quem sangra`, usa:['sangue'], cria:['cura'] }),
  pas('ferida','Fera Ferida',{ d:l=>`Quanto menos vida você tem, mais forte bate: até +${p1(9*l)}% de dano` }),
  sk('dilacera','Dilacerar','hit',{ m:330,ml:85,sp:30,cd:8,final:1,gasta:'sangue',porG:.35,em:.6 }));
nova('tempestario',
  sk('moncao','Monção','aura',{ b:{matkP:5,castP:3}, d:'Suas zonas ficam 25% maiores', usa:['zona'] }),
  pas('frente','Frentes Cruzadas',{ d:l=>`+${p1(5*l)}% de dano em quem está dentro de duas zonas suas ao mesmo tempo`, usa:['zona'] }),
  pas('condutor','Condutor',{ d:l=>`Cada reação solta um raio de ${p1(25*l)}% em outro inimigo por perto`, usa:['reacao'] }),
  pas('persiste','Tempo Fechado',{ d:l=>`Zonas duram +${p1(8*l)}%`, usa:['zona'] }),
  sk('furacao','Olho do Furacão','nova',{ m:250,ml:62,r:170,mag:1,el:'vento',sp:40,cd:11,final:1,gasta:'zonas',porG:.3 }));
nova('astronomo',
  pas('mapaest','Mapa Estelar',{ d:l=>`Cada Estrela guardada dá +${p1(1.1*l)}% de dano`, usa:['carga'] }),
  pas('cometa','Cauda de Cometa',{ d:l=>`Críticos mágicos derrubam uma estrelinha: ${p1(28*l)}% em área`, usa:['critico'] }),
  pas('mare','Força da Maré',{ d:l=>`+${p1(6*l)}% de dano e +${p1(3*l)}% de crítico em quem está lento`, usa:['slow'], cria:['critico'] }),
  sk('supernova','Supernova','area',{ m:280,ml:70,r:155,mag:1,el:'sagrado',sp:42,cd:10,cast:.6,final:1,gasta:'carga',porG:.36 }));
nova('falcoeiro',
  pas('vigia','Falcão Vigia',{ d:l=>`Crítico em marcado chama o falcão: ${p1(45*l)}% de dano`, usa:['marca','critico'] }),
  pas('presa','Presa Fácil',{ d:l=>`Derrubar um marcado passa a marca adiante e adianta as recargas em ${p1(.4*l)}s`, usa:['marca'], cria:['marca'] }),
  pas('pontofraco','Ponto Fraco',{ d:l=>`+${p1(12*l)}% de dano crítico em marcados`, usa:['marca','critico'] }),
  sk('revoada','Revoada','area',{ m:420,ml:105,r:150,el:'vento',sp:34,cd:10,final:1,gasta:'marca',porG:.9 }));
nova('trovador',
  pas('compasso','Compasso',{ d:l=>`Cada ponto de Ritmo dá +${p1(1.1*l)}% de dano`, usa:['carga'] }),
  pas('refrao','Refrão',{ d:l=>`A cada 4 habilidades, a quarta se repete com ${p1(14*l)}% da força` }),
  pas('plateia','Plateia Cativa',{ d:l=>`Bater em quem está atordoado espalha uma nota: ${p1(20*l)}% nos vizinhos`, usa:['stun'] }),
  sk('finale','Grande Finale','nova',{ m:290,ml:75,r:175,el:'vento',sp:36,cd:10,final:1,gasta:'carga',porG:.36,st:['stun',60,1.8] }));
nova('sombra',
  pas('duplo','Sombra Dupla',{ d:l=>`Depois de um Passo Sombrio, a próxima habilidade é repetida pela sua sombra com ${p1(12*l)}% da força` }),
  pas('execucao','Execução',{ d:l=>`+${p1(12*l)}% de dano em quem tem menos de 40% da vida. Derrubar zera a recarga do Passo Sombrio` }),
  pas('cruel','Corte Cruel',{ d:l=>`Críticos têm ${p1(12*l)}% de chance de causar 1 sangramento`, usa:['critico'], cria:['sangue'] }),
  sk('ceifar','Ceifar','dash',{ m:330,ml:85,el:'sombra',sp:32,cd:9,crit:20,final:1,gasta:'males',porG:.38,em:.6 }));
nova('boticario',
  pas('volatil','Mistura Volátil',{ d:l=>`Combustão tóxica causa +${p1(25*l)}% de dano`, usa:['reacao','poison'] }),
  pas('contagio','Contágio',{ d:l=>`Quem cai envenenado passa o veneno aos vizinhos, e você cura ${p1(.8*l)}% da vida`, usa:['poison'], cria:['poison','cura'] }),
  pas('dose','Dose Dupla',{ d:l=>`Beber uma poção dá +${p1(6*l)}% de dano por 10s e corta pela metade a maior recarga`, usa:[] }),
  sk('coquetel','Coquetel Final','area',{ m:300,ml:78,r:145,el:'fogo',sp:34,cd:10,final:1,gasta:'males',porG:.38 }));
nova('oraculo',
  pas('solo','Solo Sagrado',{ d:l=>`Dentro do seu Santuário: +${p1(5*l)}% de dano`, usa:['zona'] }),
  pas('transborda','Fé Transbordante',{ d:l=>`Com escudo ativo: +${p1(4*l)}% de dano sagrado`, usa:['escudo'] }),
  pas('coro','Coro',{ d:l=>`Coluna de Luz lançada de dentro do Santuário se repete com ${p1(8*l)}% da força`, usa:['zona'] }),
  sk('apoteose','Apoteose','nova',{ m:290,ml:78,r:170,mag:1,el:'sagrado',sp:42,cd:11,final:1,gasta:'escudo',porG:.05,curaf:12 }));
nova('sineiro',
  pas('vibra','Vibração',{ d:l=>`Cada Badalada guardada dá +${p1(1.6*l)}% de dano`, usa:['carga'] }),
  pas('resson','Ressonância',{ d:l=>`Golpe sagrado em atordoado ecoa nos vizinhos: ${p1(30*l)}%`, usa:['stun'] }),
  pas('mestre','Punho Desperto',{ d:l=>`O terceiro ataque básico da sequência causa +${p1(14*l)}% e tem ${p1(6*l)}% de chance de atordoar`, usa:['basico'], cria:['stun'] }),
  sk('badalada','Badalada Final','nova',{ m:310,ml:80,r:165,el:'sagrado',sp:34,cd:10,final:1,gasta:'carga',porG:.65,st:['stun',70,1.8] }));

// Símbolo de cada uma na tela
for (const [k,l] of Object.entries({ espadinha:'embalo marcador', escudo:'quebra luzviva egide transborda', ampulheta:'ritmado persiste', reacao:'foco reagente', eco:'eco refrao coro', marcado:'mira presa treinado', gota:'lamina sede contagio', laminas:'oportuno retrib pontofraco', passo:'retirada', zona:'castigo moncao solo resson', estrela:'sentenca cometa supernova', bencao:'aurora', gotas:'hemor cruel dilacera', pele:'ferida', floco:'frente mare', olho:'condutor', giro:'furacao', constel:'mapaest', asa:'vigia revoada', nota:'compasso', tonto:'plateia', balada:'finale', reflexo:'duplo', letal:'execucao ceifar', furia:'volatil', tonico:'dose coquetel', graca:'apoteose', sino:'vibra badalada', mao:'mestre' })) for (const id of l.split(' ')) SK[id].ic=k;

// As zonas agora somam reações e explosões, então cada batida pesa menos. A Dança passou a alcançar quem está perto
for (const i of ['nevasca','tormenta','meteoro']) { SK[i].m*=.78; SK[i].ml*=.78; }
SK.danca.em=.35;
// O jeito de jogar de cada classe final, em uma frase
const MECANICA = {
  guarda:'Aguenta de perto. Bate forte, atordoa e protege.', arcanista:'Magias de longe. Combine elementos para causar reações.', batedor:'Flechas de longe. Marca o alvo e escolhe a distância.', gatuno:'Rápido e crítico. Vive de sangramento, veneno e esquiva.',
  devoto:'Cura, escudo e dano sagrado. Difícil de derrubar.', artesao:'Atordoa com ferramentas e deixa engenhocas lutando por você.', andarilho:'Um bicho luta ao seu lado enquanto você chama o próximo golpe.',
  solar:'Atordoe e marque. O escudo que você junta vira dano na Aurora.', urso:'Faça sangrar. Cada sangramento deixa o Dilacerar mais forte.',
  tempestario:'Sobreponha zonas e provoque reações. O Olho do Furacão faz todas explodirem.', astronomo:'Alternar habilidades guarda Estrelas. A Supernova gasta todas.',
  falcoeiro:'Marque o alvo. O falcão e a Revoada caçam quem está marcado.', trovador:'Ataque básico logo depois de habilidade dá Ritmo. O Grande Finale gasta tudo.',
  sombra:'Junte veneno, sangramento e marca. O Ceifar fica mais forte a cada mal diferente.', boticario:'Envenene e ponha fogo: a reação explode. O Coquetel cobra cada mal do alvo.',
  oraculo:'Lute de dentro do Santuário. Cura a mais vira escudo, e o escudo vira Apoteose.', sineiro:'O terceiro golpe e o Combo dão Badaladas. A Badalada Final gasta todas.' };
for (const i of ['cadente','buraco','acorde','ninar','combo']) SK[i].cria=['carga'];
const CARGAS = { astronomo:['Estrela','Estrelas','#ffe27a'], trovador:['ponto de Ritmo','Ritmo','#ff8fc0'], sineiro:['Badalada','Badaladas','#ffb04a'] };

// ----- Variações: a partir do nível 2, cada ativa aceita uma de duas. Trocar é de graça -----
// mm: força, h: golpes a mais, cdx: recarga, rx: área, castx: conjuração, spx: mana, crit, st, el, leech, pull
// marca: segundos, sangue: quantos, esc: escudo em % da vida, carga, vs:[mal, força contra ele], gastaMal, cdr: recarga adiantada ao derrubar
const RUNAS = {
  golpe:[['Golpe Marcante',{marca:5}],['Golpe Ligeiro',{cdx:.6,mm:.8}]], socorro:[['Curativo Reforçado',{esc:10}],['Fôlego',{cdx:.6,mm:.75}]],
  pesado:[['Lâmina em Brasa',{el:'fogo',st:['burn',70,4]}],['Racha-crânio',{vs:['stun',1.6],st:['stun',26,1.2]}]], giro:[['Vendaval',{rx:1.4,el:'vento',st:['slow',50,2.5]}],['Lâmina Serrada',{sangue:1,mm:.85}]],
  dfogo:[['Brasa Viva',{st:['burn',90,5],mm:.9}],['Rajada',{h:2,mm:.8}]], gelo:[['Gelo Profundo',{st:['slow',100,5]}],['Lança de Gelo',{vs:['slow',1.7],mm:.95}]], faisca:[['Corrente Longa',{rx:1.5}],['Sobrecarga',{vs:['slow',1.35],st:['stun',25,.8]}]],
  dupla:[['Flecha Tripla',{h:1,mm:.85}],['Flecha Marcadora',{marca:6}]], chuva:[['Chuva de Gelo',{el:'agua',st:['slow',80,3]}],['Chuva Cerrada',{rx:.75,mm:1.35}]],
  punhal:[['Veneno Concentrado',{st:['poison',85,6]}],['Corte Fundo',{sangue:1}]], leque:[['Facas Geladas',{el:'agua',st:['slow',60,3]}],['Facas Untadas',{st:['poison',60,5],mm:.9}]],
  luz:[['Luz Duradoura',{esc:12,mm:.85}],['Luz Ligeira',{cdx:.55,mm:.7}]], centelha:[['Centelha Dupla',{h:1,mm:.62}],['Centelha Reveladora',{marca:6}]],
  lsol:[['Lança Cegante',{st:['stun',30,1.2]}],['Lança Solar',{marca:6}]], julga:[['Julgamento Severo',{vs:['marca',1.45]}],['Veredito Rápido',{castx:0,cdx:.8,mm:.85}]],
  sangra:[['Talho Profundo',{sangue:1,mm:.9}],['Talho Voraz',{leech:14}]], terremoto:[['Fenda',{rx:1.3}],['Tremor de Sangue',{vs:['sangue',1.5]}]],
  nevasca:[['Nevasca Densa',{st:['slow',100,3]}],['Nevasca Larga',{rx:1.25}]], tormenta:[['Raio Carregado',{st:['stun',9,.7]}],['Tormenta Voraz',{vs:['slow',1.3]}]], meteoro:[['Meteoros Ligeiros',{castx:.45,mm:.72}],['Chuva Incendiária',{st:['burn',90,5],mm:.9}]],
  cadente:[['Estrela Gêmea',{carga:1}],['Estrela Guia',{marca:6}]], buraco:[['Horizonte',{rx:1.3}],['Singularidade',{mm:1.35,cdx:1.15}]],
  mergulho:[['Garras Afiadas',{sangue:2}],['Bico Certeiro',{vs:['marca',1.4],crit:15}]], perfura:[['Ponta Marcada',{marca:5}],['Atravessar',{rx:1.3,mm:1.1}]],
  acorde:[['Acorde Menor',{st:['slow',80,3]}],['Acorde Maior',{carga:1}]], ninar:[['Sono Pesado',{st:['stun',85,3.4]}],['Pesadelo',{el:'sombra',st:['poison',90,5],mm:1.2}]],
  sombrio:[['Passo Marcado',{marca:6}],['Passo Emboscado',{cdx:.65,mm:.85}]], danca:[['Dança Rubra',{sangue:1,mm:.92}],['Dança Fatal',{crit:20}]],
  frasco:[['Veneno Denso',{mm:1.35}],['Frasco Gelado',{el:'agua',st:['slow',100,3]}]], bomba:[['Bomba de Estilhaços',{sangue:2}],['Bomba de Pavio Curto',{cdx:.65,mm:.82}]],
  coluna:[['Coluna Dupla',{h2:.4}],['Coluna Reveladora',{marca:6}]], santuario:[['Santuário Amplo',{rx:1.35}],['Santuário Vivo',{healz:4.5}]],
  combo:[['Combo Longo',{h:2,mm:.8}],['Combo Tonteante',{st:['stun',16,1]}]], onda:[['Onda Longa',{rx:1.35}],['Onda Grave',{vs:['stun',1.5],mm:1.05}]] };
const chanceMal = (st,l) => Math.min(100,st[1]+(st[0]==='stun'?0:2*l));
const runaAtiva = id => RUNAS[id]&&(S.skills[id]||0)>=RUNA_NV&&S.runas&&S.runas[id]!=null ? RUNAS[id][S.runas[id]] : null;
// A habilidade como ela está agora, com a variação escolhida e a aura
function skAtual(id, ru=runaAtiva(id)) {
  const s=SK[id]; let q=s; if (ru) { const v=ru[1]; q={...s,...(v.st?{st:v.st}:{}),...(v.el?{el:v.el}:{}),runa:v}; q.hits=s.hits+(v.h||0); q.cd=s.cd*(v.cdx||1); q.cast=s.cast*(v.castx??1); if (s.r) q.r=Math.round(s.r*(v.rx||1)); if (s.m) { q.m=s.m*(v.mm||1); q.ml=s.ml*(v.mm||1); } if (v.crit) q.crit=(s.crit||0)+v.crit; if (v.leech) q.leech=(s.leech||0)+v.leech; if (v.healz) q.healz=v.healz; if (v.durx) q.dur=s.dur*v.durx; if (v.cadx) q.cad=s.cad*v.cadx; }
  if (s.t==='ground') { const g=S.aura==='moncao'&&tem('moncao')?1.25:1, d=1+.08*tem('persiste'); if (g*d!==1) q={...q,r:Math.round(q.r*g),dur:q.dur*d}; } return q;
}
const EM_QUEM = { burn:'em quem está queimando', slow:'em lentos', poison:'em envenenados', stun:'em atordoados', sangue:'em quem sangra', marca:'em marcados' };
function runaTexto(v,lv=1) { const L=[], pc=k=>`${k>1?'+':''}${Math.round((k-1)*100)}%`;
  if (v.el) L.push(`Dano vira ${ELEMENTS[v.el].n}`); if (v.mm) L.push(`${pc(v.mm)} de força`); if (v.h) L.push(`+${v.h} golpe${v.h>1?'s':''}`); if (v.h2) L.push(`Repete com ${Math.round(v.h2*100)}% da força`); if (v.cdx) L.push(`${pc(v.cdx)} de recarga`); if (v.castx!=null) L.push(v.castx?`${pc(v.castx)} de conjuração`:'Sem conjuração'); if (v.rx) L.push(`${pc(v.rx)} de área`);
  if (v.crit) L.push(`+${v.crit}% de crítico`); if (v.leech) L.push(`Rouba +${v.leech}% de vida`); if (v.healz) L.push('Cura mais que o dobro'); if (v.durx) L.push(`Dura ${pc(v.durx)}`); if (v.cadx) L.push(`Ataca ${Math.round((1/v.cadx-1)*100)}% mais rápido`); if (v.st) L.push(`${chanceMal(v.st,lv)}% de chance de ${v.st[0]==='stun'?'atordoar':'causar '+STATUS[v.st[0]]}`); if (v.marca) L.push(`Marca por ${v.marca}s`); if (v.sangue) L.push(`Causa ${v.sangue} sangramento${v.sangue>1?'s':''}`); if (v.esc) L.push(`Dá escudo de ${v.esc}% da vida`); if (v.carga) L.push(`+${v.carga} ${(CARGAS[S.cls]||['carga'])[0]}`); if (v.vs) L.push(`${pc(v.vs[1])} de dano ${EM_QUEM[v.vs[0]]}`); return L.join('. '); }

// O que cada habilidade cria e aproveita, contando a variação
function etiquetas(id) { const s=skAtual(id), v=s.runa||{}, c=new Set(SK[id].cria||[]), u=new Set(SK[id].usa||[]), b=SK[id].b||{};
  if (s.st) c.add(s.st[0]); if (v.marca) c.add('marca'); if (v.sangue) c.add('sangue'); if (v.esc) c.add('escudo'); if (v.carga) c.add('carga'); if (v.vs) u.add(v.vs[0]); if (s.t==='ground') c.add('zona'); if (s.esc) c.add('escudo'); if (s.gasta==='ajudantes') u.add('ajudante'); if (s.gasta==='armadilhas') u.add('armadilha'); if (s.gasta==='divida') u.add('tempo'); if (s.t==='heal'||s.healz||s.leech||b.leech) c.add('cura'); if ((s.crit||0)>=10||b.crit) c.add('critico');
  for (const k in b) if (k.startsWith('p_')) c.add(k.slice(2));
  if (s.gasta) (s.gasta==='males'?MALES:s.gasta==='zonas'?['zona']:['ajudantes','armadilhas','divida'].includes(s.gasta)?[]:[s.gasta]).forEach(k=>u.add(k));
  if (s.t!=='pas'&&s.t!=='aura'&&s.t!=='heal') { if (s.el==='fogo') { u.add('slow'); u.add('poison'); c.add('reacao'); } if (s.el==='vento') { u.add('slow'); u.add('burn'); c.add('reacao'); } }
  return {cria:[...c],usa:[...u]}; }
function combina(id) { const a=etiquetas(id), L=[]; for (const o of classSkills()) { if (o===id) continue; const b=etiquetas(o), k=[...a.usa.filter(t=>b.cria.includes(t)),...a.cria.filter(t=>b.usa.includes(t))]; if (k.length) L.push({id:o,por:[...new Set(k)]}); } return L.sort((x,y)=>!!S.skills[y.id]-!!S.skills[x.id]||y.por.length-x.por.length); }

// ----- Regras em luta -----
const tem = id => { const l=S.skills[id]; return l?skEff(l):0; };
const males = m => MALES.filter(k=>m.st[k]>0);
const bate = (m,mult,el,o={}) => hurtMob(m,{mult,mag:D.matk>D.atk,el,quiet:1,re:1,sure:1,...o});
const vizinhos = (m,r) => mobs.filter(q=>q!==m&&q.hp>0&&dist(q,m)<r).sort((a,b)=>dist(a,m)-dist(b,m)); // do mais perto ao mais longe
const espera = (k,s) => { if ((P.esp[k]||0)>time) return false; P.esp[k]=time+s; return true; };
const adianta = s => { for (const k in P.cds) if (SK[k]) P.cds[k]=Math.max(0,P.cds[k]-s); };
function sangra(m,n=1) { if (m.hp<=0) return; m.sg=Math.min(tenho('facapao')?8:SANGUE_MAX,(m.st.sangue>0?m.sg||0:0)+n); poeMal(m,'sangue',6); }
function marca(m,s) { poeMal(m,'marca',s); }
function carga(n=1) { const C=CARGAS[S.cls]; if (!C) return; P.carga=Math.min(CARGA_MAX,(P.carga||0)+n); P.cargaT=10; }
function escudo(v) { const max=D.hpM*D.escMax; if (v<=0||P.dead) return; v*=D.esc; P.esc=Math.min(max,(P.esc||0)+v); P.escT=12; }
const noSolo = () => zones.some(z=>z.s.id==='santuario'&&Math.hypot(P.x-z.x,(P.y-z.y)*1.4)<z.r);

// Antes do golpe: quanto mais forte ele sai, e quanto crítico a mais
function forcaDe(m,o,el) {
  let k=1, c=0; if (o.re) return {k:k*(1+(D.b['e_'+el]||0)/100),c}; const s=o.s||{}, v=s.runa||{}, st=m.st, L=tem;
  if (st.marca>0) k*=1.12*(1+.03*L('mira')); if (st.marca>0||st.sangue>0) k*=1+.05*L('treinado'); if (v.vs&&st[v.vs[0]]>0) k*=v.vs[1];
  if (st.stun>0||st.slow>0) k*=1+.06*L('quebra'); if (dist(m,P)>140) k*=1+.04*L('mira');
  if (st.poison>0||st.stun>0||st.slow>0||st.sangue>0) c+=5*L('oportuno');
  if (el==='sagrado') { if (st.marca>0||st.stun>0) { k*=1+.08*L('sentenca'); c+=4*L('sentenca'); } if (P.esc>0) k*=1+.04*L('transborda'); }
  if (L('ferida')) k*=1+.09*L('ferida')*(1-P.hp/D.hpM);
  if (L('frente')&&zones.filter(z=>Math.hypot(m.x-z.x,(m.y-z.y)*1.4)<z.r).length>1) k*=1+.05*L('frente');
  if (st.slow>0) { k*=1+.06*L('mare'); c+=3*L('mare'); }
  if (P.carga>0) k*=1+.016*P.carga*(.7*L('mapaest')+.7*L('compasso')+L('vibra'));
  if (m.hp<m.T.hp*.4) k*=1+.12*L('execucao'); if (P.doseT>time) k*=1+.06*L('dose'); if (L('solo')&&noSolo()) k*=1+.05*L('solo');
  if (o.basico) { if (P.embalo) { k*=1+(20+12*L('embalo'))/100; P.embalo=false; } if (o.heavy) k*=1+.14*L('mestre'); }
  if (s.gasta==='sangue'&&st.sangue>0) { k*=1+s.porG*(m.sg||0); text(m.x,m.y-mobHeight(m)-14,'Dilacerado!','#ff8a94',true); }
  if (s.gasta==='males') { const n=males(m); if (n.length) { k*=1+s.porG*(n.length+(st.sangue>0?(m.sg||1)*.25:0)); } }
  if (s.gasta==='marca'&&st.marca>0) { k*=1+s.porG; c+=100; const [x,y]=[m.x,m.y-18]; fx('falcon',{x0:x-P.face*90,y0:y-260,x,y,d:.25}); }
  const q=tesouroForca(m,o,el); return {k:k*q.k*oficioForca(m,o,el),c:c+q.c};
}
// O golpe final leva embora o que gastou, depois que as passivas já leram o alvo
function gastou(m,s) { if (s.gasta==='sangue'||s.gasta==='males') { delete m.st.sangue; m.sg=0; } if (s.gasta==='marca'||s.gasta==='males') delete m.st.marca; if (s.gasta==='males') for (const q of ['burn','slow','poison']) delete m.st[q]; }
// O golpe final já tem o que gastar?
function pronto(id) { const g=SK[id].gasta, m=P.target, of=oficioPronto(id); if (of!=null) return of; return g==='carga'?(P.carga||0)>=3:g==='escudo'?(P.esc||0)>=D.hpM*.1:g==='zonas'?zones.length>0:!m||m.hp<=0?false:g==='sangue'?m.st.sangue>0&&m.sg>=3:g==='marca'?m.st.marca>0:g==='males'?males(m).length>=2:true; }
const intReacao = () => 1.2*(tenho('algodaodoce')?.5:1)*(tenho('faisca2')?.5:1);
// Reações: um elemento encontra um mal e os dois viram outra coisa
const REACOES = [
  ['Vapor','Fogo em quem está lento','Explode em área e tira a lentidão'], ['Combustão','Fogo em quem está envenenado','Queima todo o veneno de uma vez'],
  ['Choque','Vento em quem está lento','Atordoa e tira a lentidão'], ['Fogaréu','Vento em quem está queimando','Espalha a queimadura em volta'], ['Estilhaço','Golpe físico forte em quem está lento','Quebra o gelo com dano extra'] ];
function reage(m,o,el) {
  if (o.re||m.reT>time||m.hp<=0) return; const st=m.st, F=(1+.14*tem('reagente'))*(1+(D.b.reaP||0)/100)*(tenho('algodaodoce')?2:1)*(S.aura==='foco'&&tem('foco')?1.3:1); let n=null, col='#fff';
  const area=(r,k,e)=>[m,...vizinhos(m,r)].forEach(q=>{ q.reT=time+intReacao(); bate(q,k*F,e,{sx:m.x,sy:m.y,kb:60}); });
  if (el==='fogo'&&st.slow>0) { n='Vapor!'; col='#e6f4ff'; delete st.slow; fx('shock',{x:m.x,y:m.y,r:95,col,d:.35}); puffs(m.x,m.y-14,14,46,'#ffffff',120); area(95,.55,'agua'); }
  else if (el==='fogo'&&st.poison>0) { n='Combustão!'; col='#c8f05a'; const t=st.poison; delete st.poison; boom(m.x,m.y,70,'#a8e04a'); area(100,(.7+t*.18)*(1+.25*tem('volatil')),'fogo'); }
  else if (el==='vento'&&st.slow>0) { n='Choque!'; col='#8ff5ff'; delete st.slow; fx('zap',{x0:m.x+20,y0:m.y-200,x:m.x,y:m.y-10,n:9,amp:14,col,d:.22}); atordoa(m,.9); bate(m,.8*F,'vento'); }
  else if (el==='vento'&&st.burn>0) { n='Fogaréu!'; col='#ffb04a'; fx('ring',{x:m.x,y:m.y,r:125,w:14,col,d:.4}); vizinhos(m,125).forEach(q=>{ q.st.burn=Math.max(q.st.burn||0,st.burn); }); area(125,.45,'fogo'); }
  else if (!o.mag&&o.heavy&&st.slow>0&&el!=='agua') { n='Estilhaço!'; col='#bfe8ff'; delete st.slow; burst(m.x,m.y-20,'#e6f8ff',14,210,60); bate(m,1.1*F,'agua'); }
  if (!n) return; if (tenho('guardachuva')) { heal(D.hpM*.03,true); P.sp=Math.min(D.spM,P.sp+D.spM*.03); } m.reT=time+intReacao(); P.reacoes=(P.reacoes||0)+1; text(m.x,m.y-mobHeight(m)-10,n,col,true); SFX.el(el); if (tem('reagente')) P.sp=Math.min(D.spM,P.sp+2+tem('reagente'));
  if (tem('condutor')) { const q=vizinhos(m,230)[0]||m; if (q.hp>0) { fx('zap',{x0:m.x,y0:m.y-24,x:q.x,y:q.y-20,col:'#8ff5ff',d:.25}); bate(q,.25*tem('condutor'),'vento'); } }
}
function atordoa(m,s) { if (m.T.boss) { if (m.stunCd>0) return; m.stunCd=7; s*=.35; } m.st.stun=Math.max(m.st.stun||0,s); m.wind=0; aoAtordoar(m); }
function aoAtordoar() { if (tem('ajuste')&&espera('ajuste',.8)) { P.ordemT=time+3; P.ordemK=.12*tem('ajuste'); ordem(); } if (tem('egide')&&espera('egide',.25)) escudo(D.hpM*.025*tem('egide')); }
// Depois do golpe
function aoAcertar(m,o,el,crit,d) {
  if (o.re) return; const s=o.s||{}, v=s.runa||{}, st=m.st, fis=!o.mag;
  reage(m,o,el); if (m.hp<=0&&!mobs.includes(m)) return;
  if (v.marca) marca(m,v.marca); if (v.sangue&&(!o.lite||Math.random()<.45)) sangra(m,v.sangue);
  if (fis&&tem('hemor')&&!o.quiet&&Math.random()<.14*tem('hemor')*(o.lite?.5:1)) sangra(m);
  if (crit) { if (tem('cruel')&&Math.random()<.12*tem('cruel')) sangra(m);
    if (st.marca>0&&tem('vigia')&&espera('vigia',.7)) { fx('falcon',{x0:P.x-P.face*70,y0:P.y-240,x:m.x,y:m.y-18,d:.28}); later(.28,()=>{ if (m.hp>0) bate(m,.45*tem('vigia'),'vento',{kb:80}); }); }
    if (o.mag&&tem('cometa')&&espera('cometa',.6)) { const x=m.x,y=m.y; fx('fall',{x0:x-120,y0:y-300,x,y,r:11,k:'star',col:'#ffe27a',d:.28}); later(.28,()=>{ fx('ring',{x,y,r:75,w:10,col:'#ffe27a',d:.3}); mobs.filter(q=>q.hp>0&&dist(q,{x,y})<80).forEach(q=>bate(q,.28*tem('cometa'),'sagrado')); }); } }
  if (s.em&&!o.quiet) { if (!o.lite) fx('ring',{x:m.x,y:m.y,r:120,w:14,col:elCol(el),d:.35}); vizinhos(m,120).forEach(q=>bate(q,o.mult*s.em,el,{kb:90})); }
  if (st.stun>0&&!o.quiet) { if (tem('plateia')&&espera('plateia',.45)) { notes(m.x,m.y,6,40); vizinhos(m,130).forEach(q=>bate(q,.2*tem('plateia'),'vento')); }
    if (el==='sagrado'&&tem('resson')&&espera('resson',.45)) { fx('ring',{x:m.x,y:m.y,r:120,w:12,col:'#ffcf4a',d:.4}); vizinhos(m,125).forEach(q=>bate(q,.3*tem('resson'),'sagrado')); } }
  if (o.basico) { P.sp=Math.min(D.spM,P.sp+(1+D.spM*.018)*(isMelee()?1:.5)*(o.heavy?2:1)); if (P.posHab) { P.posHab=false; if (S.cls==='trovador') carga(); }
    if (o.heavy) { if (tem('ritmado')) adianta(.2*tem('ritmado')); if (tem('marcador')) marca(m,3+tem('marcador')); if (S.cls==='sineiro') carga(); if (tem('mestre')&&Math.random()<.06*tem('mestre')) atordoa(m,1); } }
  tesouroAcertar(m,o,el,crit,d); return (st.sangue>0?1.2*tem('sede'):0)+oficioAcertar(m,o,el,crit,d);
}
function aoMatar(m) {
  oficioMatar(m); tesouroMatar(m);
  if (m.st.marca>0&&tem('presa')) { const q=nearest(260,false,m); if (q) { marca(q,7); fx('aim',{m:q,col:'#ff9ae0',d:.6}); } adianta(.4*tem('presa')); }
  if (tem('execucao')) P.cds.sombrio=0;
  if (m.st.poison>0&&tem('contagio')) { vizinhos(m,130).forEach(q=>{ q.st.poison=Math.max(q.st.poison||0,5); }); fx('ring',{x:m.x,y:m.y,r:120,w:10,col:'#a8d84a',d:.4}); heal(D.hpM*.008*tem('contagio'),true); }
}
// Ao usar uma habilidade: gasta o que ela gasta e devolve a força extra. n: quantas foram gastas, para o visual
function aoUsar(id,s) {
  let k=1; P.embalo=tem('embalo')>0; P.posHab=true; P.cargaUsada=s.gasta==='carga'?P.carga||0:0; k*=oficioUsar(id,s)*tesouroUsar(id,s);
  if (P.retirada>time&&tem('retirada')&&s.t!=='heal') { k*=1+.12*tem('retirada'); P.retirada=0; }
  if (s.gasta==='carga') { const n=P.carga||0; k*=1+s.porG*n; P.carga=0; if (n) text(P.x,P.y-92,`${n} ${n>1?CARGAS[S.cls][1]:CARGAS[S.cls][0]}!`,CARGAS[S.cls][2],true); }
  else if (S.cls==='astronomo'&&P.ultima!==id) carga();
  if (S.cls==='sineiro'&&id==='combo') carga(); if (s.runa&&s.runa.carga) carga(s.runa.carga); if (s.runa&&s.runa.esc) escudo(D.hpM*s.runa.esc/100);
  if (s.gasta==='escudo') { const p=(P.esc||0)/D.hpM*100; k*=1+s.porG*p; P.esc=0; P.quebra=0; if (p>=1) text(P.x,P.y-92,'Escudo vira luz!','#ffe9a8',true); }
  if (s.gasta==='zonas') { const z=zones.slice(); k*=1+s.porG*Math.min(3,z.length); for (const q of z) { fx('shock',{x:q.x,y:q.y,r:q.r,col:q.col,d:.4}); fx('ring',{x:q.x,y:q.y,r:q.r*1.1,w:16,col:q.col,d:.45}); mobs.filter(a=>a.hp>0&&Math.hypot(a.x-q.x,(a.y-q.y)*1.4)<q.r).forEach(a=>bate(a,q.o.mult*.4,q.s.el,{mag:1})); } }
  P.ultima=id; return k;
}
// Ecos: a mesma habilidade de novo, mais fraca e de graça
function ecos(id,s,m) {
  // Turno do Relojoeiro: conta toda habilidade; a que chama ou arma espera, e a próxima de dano se repete
  if (tenho('reloj3')) P.turno=(P.turno||0)+1; if (s.t==='ally'||s.t==='trap') return;
  const rep=(k,d)=>later(d,()=>{ if (P.dead) return; const q=m&&m.hp<=0?nearest(200):m; if (m&&!q) return; fire(id,q,k); });
  if (s.runa&&s.runa.h2) rep(s.runa.h2,.4);
  if (id==='coluna'&&tem('coro')&&noSolo()) rep(.08*tem('coro'),.55);
  if (tem('refrao')) { P.verso=(P.verso||0)+1; if (P.verso>=4) { P.verso=0; text(P.x,P.y-92,'Refrão!','#ff8fc0',true); rep(.14*tem('refrao'),.45); } }
  if (tenho('reloj3')&&P.turno>=5) { P.turno=0; text(P.x,P.y-104,'Tique-taque!','#ffd08a',true); rep(.5,.4); }
  if (P.sombraT>time&&tem('duplo')&&id!=='sombrio') { P.sombraT=0; ghost(P,.5,'#7a4fb0'); rep(.12*tem('duplo'),.3); } if (id==='sombrio') P.sombraT=time+6;
}
function curou(v,sobra,hab) { if (sobra>0&&tem('luzviva')) { const max=D.hpM*.05*tem('luzviva'); if ((P.esc||0)<max) escudo(Math.min(sobra,max-(P.esc||0))); }
  if (hab&&tem('castigo')) { const r=135; fx('ring',{x:P.x,y:P.y,r,w:14,col:'#ffe27a',d:.4}); mobs.filter(q=>q.hp>0&&dist(q,P)<r).forEach(q=>bate(q,.4*tem('castigo'),'sagrado',{mag:1})); } }
function apanhou(src,d) { oficioApanhar(src,d); tesouroApanhar(src,d); if (tem('retrib')&&src.hp>0&&espera('retrib',.8)&&Math.random()<.12*tem('retrib')) { fx('pillar',{x:src.x,y:src.y,r:26,col:'#ffe27a',d:.4}); bate(src,1.2,'sagrado',{kb:90}); marca(src,5); } }
function passaTempo(dt) { oficioTempo(dt); tesouroTempo(dt); if (P.cargaT>0&&(P.cargaT-=dt)<=0) P.carga=0; if (P.escT>0&&(P.escT-=dt)<=0) { P.esc=0; P.quebra=0; } }
// Três ativas que dividiam a mesma flecha genérica com outras da barra
for (const [i,k] of [['dfogo','furia'],['gelo','floco'],['mergulho','asa']]) SK[i].ic=k;
