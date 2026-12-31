// ===== Classes novas: duas de 1ª evolução e nove finais, cada uma com um jeito de lutar que as outras não têm =====
Object.assign(NOME_TAG, { ajudante:'Ajudantes', armadilha:'Armadilhas', tempo:'Tempo guardado', dado:'Dado', dor:'Custo em vida', calor:'Calor', forma:'Formas', apanhar:'Apanhar', comida:'Pratos' });
Object.assign(COR_MAL, { tempo:'#c9a2ff', ajudante:'#ffd08a', armadilha:'#d9b98a', calor:'#ff8a3a', forma:'#ffb070' });
STATUS.tempo='tempo guardado';
const classe = (id,o,sks) => { CLASSES[id]={ tier:2, ...o, sk:sks }; if (CLASSES[id].tier===2) sks.forEach(i=>SK[i].max=10); };
// t 'ally': ajudante que luta por você (vis: qual bicho, seg: anda junto, cad: segundos entre ataques, tiro: ataca de longe)
// t 'trap': espera no chão até alguém pisar
// --- 1ª evolução
classe('artesao',{ tier:1, n:'Artesão', from:'aprendiz', weap:['frigideira','maca'], hp:1.25, sp:1.1, col:['#c9803a','#f3ddb0'], hat:'none', rec:{str:4,car:3,vit:2}, d:'Constrói o que precisa e bate com o que sobrou.' },[
  sk('martelada','Martelada','hit',{m:220,ml:36,sp:8,cd:1.8,st:['stun',14,1.1]}), sk('torreta','Bule-canhão','ally',{m:85,ml:14,sp:16,cd:7,dur:16,cad:.95,tiro:1,rg:270,vis:'bule',el:'agua'}),
  sk('avental','Avental de Couro','aura',{b:{def:5,hpP:2,atkP:2}}), sk('oficio','Ofício','pas',{b:{str:1,car:1,pot:4}}),
  pas('lubrif','Bem Lubrificado',{ d:l=>`Ajudantes atacam ${p1(7*l)}% mais rápido`, usa:['ajudante'] }),
  pas('ajuste','Ajuste Fino',{ d:l=>`Atordoar um inimigo faz seus ajudantes atacarem na hora, com +${p1(12*l)}% de dano`, usa:['stun','ajudante'] }) ]);
classe('andarilho',{ tier:1, n:'Andarilho', from:'aprendiz', weap:['cajado'], hp:1.1, sp:1.4, col:['#7d8f4e','#efe2bd'], hat:'none', rec:{int:4,car:3,vit:2}, d:'Conversa com bichos, com árvores e com quem já se foi. Nunca anda só.' },[
  sk('assobio','Assobio Cortante','bolt',{m:200,ml:33,mag:1,el:'vento',sp:9,cd:1.6,cast:.3}), sk('joana','Chamar Joaninha','ally',{m:60,ml:9,mag:1,sp:16,cd:8,dur:40,cad:1.05,seg:1,rg:46,vis:'joanete',el:'terra'}),
  sk('matilha','Espírito de Bando','aura',{b:{matkP:3,car:2,spd:2}}), sk('trilha','Pés na Trilha','pas',{b:{int:1,car:1,regen:6}}),
  pas('lider','Líder do Bando',{ d:l=>`Ajudantes causam +${p1(7*l)}% de dano`, usa:['ajudante'] }),
  pas('faro','Faro',{ d:l=>`Ajudantes têm ${p1(5*l)}% de chance de marcar quem acertam, por 4s`, usa:['ajudante'], cria:['marca'] }) ]);
// --- finais
classe('engenhoqueiro',{ n:'Engenhoqueiro', from:'artesao', weap:['maca','frigideira'], hp:1.4, sp:1.4, col:['#d98a2a','#7fd0e8'], hat:'none', rec:{str:4,car:5,vit:2}, d:'Enche o campo de engenhocas e aperta o botão que não devia.' },[
  sk('broca','Broca Giratória','hit',{m:125,ml:21,hits:3,sp:14,cd:2}), sk('bobina','Bobina Elétrica','ally',{m:120,ml:19,sp:22,cd:7,dur:18,cad:1.3,rg:175,r:115,vis:'engrenato',el:'vento'}),
  sk('prancheta','Prancheta','aura',{b:{atkP:5,cdP:3,car:1}}), sk('calibre','Calibragem','pas',{b:{atkP:3,ajudP:4,hit:2}}),
  pas('linha','Linha de Montagem',{ d:l=>`Mais ${l>=4?2:1} ajudante${l>=4?'s':''} ao mesmo tempo${l>=4?'':'. No nível 4, mais 2'}. Eles duram +${p1(8*l)}%`, usa:['ajudante'] }),
  pas('oleo','Óleo Quente',{ d:l=>`Ataques de ajudantes têm ${p1(6*l)}% de chance de queimar`, usa:['ajudante'], cria:['burn'] }),
  pas('sucata','Sucata Explosiva',{ d:l=>`Quando um ajudante parte ou é trocado, ele explode: ${p1(55*l)}% em área`, usa:['ajudante'] }),
  sk('sobrecarga','Sobrecarga','nova',{ m:300,ml:75,r:165,el:'vento',sp:34,cd:10,final:1,gasta:'ajudantes',porG:.22 }) ]);
classe('cozinheiro',{ n:'Cozinheiro de Batalha', from:'artesao', weap:['frigideira','maca'], hp:1.7, sp:1.2, col:['#ffffff','#e2574c'], hat:'none', rec:{str:4,vit:3,sab:2}, d:'O monstro é o ingrediente. O prato é a vitória.' },[
  sk('flambar','Flambar','area',{m:310,ml:53,r:120,el:'fogo',sp:18,cd:3,st:['burn',60,4]}), sk('caldo','Caldo Fervente','ground',{m:70,ml:12,r:130,dur:5,el:'agua',sp:26,cd:7,self:1,healz:1.1,st:['slow',45,2]}),
  sk('cheiro','Cheiro de Comida','aura',{b:{regen:18,hpP:3,atkP:4}}), sk('paladar','Paladar','pas',{b:{pot:12,atkP:3,vit:1}}),
  pas('receita','Prato do Dia',{ d:l=>`Usar Flambar e Caldo em até 5s serve um prato: por 8s, +${p1(6*l)}% de dano e ${p1(.5*l)}% da vida por segundo`, cria:['comida','cura'] }),
  pas('pitada','Pitada a Mais',{ d:l=>`Cada Ingrediente guardado dá +${p1(1.8*l)}% de dano em quem está queimando ou lento`, usa:['carga','burn','slow'] }),
  pas('sobremesa','Sobremesa',{ d:l=>`Beber poção dá 2 Ingredientes e um escudo de ${p1(3*l)}% da vida`, cria:['carga','escudo'] }),
  sk('banquete','Banquete','nova',{ m:310,ml:78,r:170,el:'fogo',sp:34,cd:10,final:1,gasta:'carga',porG:.42,curaf:10 }) ]);
classe('domador',{ n:'Mestre das Feras', from:'andarilho', weap:['cajado'], hp:1.35, sp:1.7, col:['#8a5a2c','#ffd08a'], hat:'none', rec:{int:4,car:5,vit:2}, d:'Três bichos, três jeitos de morder. Ele só aponta.' },[
  sk('raposinha','Raposa de Estimação','ally',{m:36,ml:5.4,mag:1,sp:22,cd:9,dur:45,cad:.7,seg:1,rg:46,vis:'raposa',el:'vento'}), sk('golem','Golem Amigo','ally',{m:104,ml:15,mag:1,sp:30,cd:12,dur:45,cad:2,seg:1,rg:52,r:90,vis:'sorvete',el:'agua',st:['slow',70,3]}),
  sk('lacofera','Laço de Fera','aura',{b:{matkP:5,hpP:2,car:2}}), sk('tratador','Tratador','pas',{b:{matkP:3,ajudP:4,regen:6}}),
  pas('osso','Osso Favorito',{ d:l=>`Acertar uma habilidade sua faz os ajudantes atacarem na hora e causarem +${p1(4*l)}% por 3s`, usa:['ajudante'] }),
  pas('completa','Bando Completo',{ d:l=>`+${p1(3*l)}% de dano, seu e deles, para cada tipo de bicho em campo além do primeiro`, usa:['ajudante'] }),
  pas('lealdade','Lealdade',{ d:l=>`Com menos de 60% da vida, cada ataque de um ajudante cura você em ${p1(.25*l)}%`, usa:['ajudante'], cria:['cura'] }),
  sk('manada','Estouro da Manada','area',{ m:310,ml:78,r:160,mag:1,el:'terra',sp:40,cd:10,final:1,gasta:'carga',porG:.42 }) ]);
classe('coveiro',{ n:'Coveiro', from:'andarilho', weap:['cajado'], hp:1.35, sp:1.8, col:['#4a4660','#b8f0d8'], hat:'none', rec:{int:5,sab:3,car:2}, d:'Ninguém fica muito tempo no buraco. Principalmente se ele chamar.' },[
  sk('pasada','Pá de Cal','area',{m:260,ml:42,r:115,mag:1,el:'sombra',sp:20,cd:2.6,da:1}), sk('lencois','Lençol de Estimação','ally',{m:52,ml:7.5,mag:1,sp:26,cd:7,dur:24,cad:1.25,seg:1,rg:48,r:70,vis:'lencol',el:'sombra'}),
  sk('luto','Véu de Luto','aura',{b:{matkP:6,leech:.8,sab:1}}), sk('terrafofa','Terra Fofa','pas',{b:{matkP:4,spP:4}}),
  pas('cova','Cova Aberta',{ d:l=>`Quem cai deixa uma cova por 3s, que causa ${p1(22*l)}% a cada 0,5s em quem pisa`, cria:['zona'] }),
  pas('velorio','Velório',{ d:l=>`Cada Alma guardada corta ${p1(1*l)}% do dano que você recebe`, usa:['carga'] }),
  pas('assombra','Assombração',{ d:l=>`Ajudantes têm ${p1(8*l)}% de chance de causar lentidão. Lentos recebem +${p1(4*l)}% de dano`, usa:['ajudante','slow'], cria:['slow'] }),
  sk('adeus','Último Adeus','nova',{ m:260,ml:62,r:170,mag:1,el:'sombra',sp:42,cd:10,final:1,gasta:'carga',porG:.3,d2:'Levanta 1 lençol a cada 2 Almas, arredondando para cima, por 8s' }) ]);
classe('espinheiro',{ n:'Guardião de Espinho', from:'guarda', weap:['lanca','espada'], hp:2, sp:.9, col:['#4f7a3a','#c9e08a'], hat:'none', rec:{vit:4,ten:4,str:3}, d:'Fica parado no meio do bando e deixa que se machuquem sozinhos.' },[
  sk('investe','Empurrão de Escudo','hit',{m:270,ml:45,el:'terra',sp:13,cd:2.4,st:['stun',35,1.3],esc:2}), sk('casca','Casca de Ouriço','nova',{m:220,ml:38,r:135,el:'terra',sp:22,cd:5,esc:5}),
  sk('muralha','Muralha','aura',{b:{def:8,res:3},d:'Quem bate em você leva 90% de dano de Terra'}), sk('raiz','Raiz Funda','pas',{b:{defP:5,hpP:3,ten:1}}),
  pas('espinhos','Pele de Espinhos',{ d:l=>`Ao apanhar, espinhos causam ${p1(30*l)}% em volta de você`, usa:['apanhar'] }),
  pas('pesoarm','Peso da Armadura',{ d:l=>`Cada 10 pontos de defesa dão +${p1(.45*l)}% de dano`, usa:['escudo'] }),
  pas('teimosia','Teimosia',{ d:l=>`Parado há 1s: +${p1(5*l)}% de dano e ${p1(3*l)}% menos dano recebido` }),
  sk('espinhada','Explosão de Espinhos','nova',{ m:320,ml:82,r:175,el:'terra',sp:26,cd:9,final:1,gasta:'carga',porG:.4 }) ]);
classe('cronomante',{ n:'Cronomante', from:'arcanista', weap:['cajado'], hp:1.15, sp:1.9, col:['#6a4fa0','#f0bd4a'], hat:'wizard', rec:{int:5,sab:3,dex:2}, d:'Bate hoje e cobra amanhã. Com juros.' },[
  sk('ponteiro','Ponteiro Veloz','bolt',{m:350,ml:57,mag:1,sp:20,cd:1.9,cast:.5}), sk('areia','Areia do Tempo','ground',{m:66,ml:11,r:135,dur:5,mag:1,sp:32,cd:7,cast:.7,st:['slow',100,1.5]}),
  sk('pressa','Pressa','aura',{b:{castP:5,cdP:4,matkP:3}}), sk('rotina','Rotina','pas',{b:{matkP:4,cdP:1.5}}),
  pas('juros','Juros',{ d:l=>`Guarda mais ${p1(4*l)}% do dano no alvo`, cria:['tempo'] }),
  pas('rebobinar','Rebobinar',{ d:l=>`Rolar adianta todas as recargas em ${p1(.35*l)}s`, usa:['esquiva'] }),
  pas('contagem','Contagem Regressiva',{ d:l=>`Quando o tempo guardado cai, ${p1(9*l)}% dele acerta também os vizinhos`, usa:['tempo'] }),
  sk('meianoite','Meia-Noite','area',{ m:290,ml:74,r:165,mag:1,sp:42,cd:9,cast:.4,final:1,gasta:'divida',porG:.6 }) ]);
classe('armadilheiro',{ n:'Armadilheiro', from:'batedor', weap:['arco'], hp:1.35, sp:1.2, col:['#6b5a3a','#e8b04a'], hat:'feather', rec:{dex:5,sab:3,agi:2}, d:'Prepara o terreno, assobia e espera.' },[
  sk('mola','Armadilha de Mola','trap',{m:370,ml:60,r:92,sp:14,cd:1.9,st:['stun',30,1.2]}), sk('rede','Rede de Pesca','area',{m:190,ml:33,r:125,el:'agua',sp:20,cd:5,st:['slow',100,4]}),
  sk('camufla','Camuflagem','aura',{b:{dex:2,critD:6,sab:2}}), sk('espreita','Espreita','pas',{b:{atkP:3,zonaP:4,crit:1}}),
  pas('isca','Isca',{ d:l=>`Armadilhas puxam quem está a até ${p1(90+22*l)} de distância antes de disparar`, usa:['armadilha'] }),
  pas('dentes','Dentes de Aço',{ d:l=>`Armadilhas causam 1 sangramento e +${p1(8*l)}% de dano em lentos`, usa:['armadilha','slow'], cria:['sangue'] }),
  pas('terreno','Terreno Preparado',{ d:l=>`Cada armadilha armada dá +${p1(2.5*l)}% de dano às suas flechas`, usa:['armadilha'] }),
  sk('cadeia','Reação em Cadeia','area',{ m:290,ml:74,r:150,el:'fogo',sp:32,cd:9,final:1,gasta:'armadilhas',porG:.18 }) ]);
classe('apostador',{ n:'Apostador', from:'gatuno', weap:['baralho','adaga'], hp:1.4, sp:1.1, col:['#1f6b4a','#f0c85a'], hat:'none', rec:{luk:5,dex:4,vit:1}, d:'Cada golpe é uma aposta. A casa nem sempre vence.' },[
  sk('baralhada','Leque de Cartas','bolt',{m:95,ml:16,hits:4,sp:16,cd:2}), sk('roleta','Roleta','nova',{m:300,ml:52,r:140,sp:24,cd:4.5}),
  sk('sortudo','Maré de Sorte','aura',{b:{luk:3,crit:3,dropP:5}}), sk('ases','Ases na Manga','pas',{b:{atkP:3,critD:5,luk:1}}),
  pas('viciado','Dado Viciado',{ d:l=>`${p1(9*l)}% de chance de rolar dois dados e ficar com o melhor`, usa:['dado'] }),
  pas('dobra','Dobrar a Aposta',{ d:l=>`Cada 5 ou 6 seguido dá +${p1(4*l)}% de dano, até 4 vezes. Um resultado menor zera`, usa:['dado'] }),
  pas('consolo','Prêmio de Consolação',{ d:l=>`Tirar 1 ou 2 dá escudo de ${p1(2.5*l)}% da vida e adianta as recargas em ${p1(.25*l)}s`, usa:['dado'], cria:['escudo'] }),
  sk('tudounada','Tudo ou Nada','area',{ m:260,ml:64,r:150,sp:32,cd:9,final:1,gasta:'carga',porG:.32 }) ]);
classe('penitente',{ n:'Penitente', from:'devoto', weap:['maca','lanca'], hp:1.8, sp:.9, col:['#7a1f2e','#f0d8c0'], hat:'none', rec:{str:4,vit:4,ten:2}, d:'Paga cada golpe com a própria vida e recebe o troco em sangue.' },[
  sk('flagelo','Flagelo','hit',{m:140,ml:24,hits:3,el:'sagrado',sp:0,vida:4,cd:1.8,leech:4}), sk('cilicio','Círculo de Penitência','nova',{m:340,ml:59,r:145,el:'sombra',sp:0,vida:7,cd:4.5}),
  sk('voto','Voto de Dor','aura',{b:{atkP:6,res:2.5,leech:.5}}), sk('calo','Calos','pas',{b:{hpP:4,atkP:3}}),
  pas('martirio','Martírio',{ d:l=>`${p1(6*l)}% da vida paga volta como escudo`, usa:['dor'], cria:['escudo'] }),
  pas('estigma','Estigma',{ d:l=>`Pagar vida marca todos em volta por ${p1(1.5+l)}s. Você rouba +${p1(.8*l)}% de vida de marcados`, usa:['dor','marca'], cria:['marca','cura'] }),
  pas('perdao','Perdão',{ d:l=>`Derrubar um inimigo cura ${p1(1.2*l)}% da vida e adianta as recargas em ${p1(.15*l)}s`, cria:['cura'] }),
  sk('absolvicao','Absolvição','nova',{ m:320,ml:80,r:170,el:'sagrado',sp:0,cd:10,final:1,gasta:'carga',porG:.4,curac:3.5 }) ]);
classe('ferreiro',{ n:'Ferreiro de Brasa', from:'artesao', weap:['maca','frigideira'], hp:1.75, sp:1.1, col:['#3a3f52','#ff8a3a'], hat:'none', rec:{str:5,vit:3,luk:2}, d:'Bate no monstro como quem bate em ferro: quente, várias vezes e no lugar certo.' },[
  sk('ferroquente','Ferro em Brasa','hit',{m:290,ml:48,el:'fogo',sp:13,cd:1.8,st:['burn',40,4],calor:16}), sk('fole','Golpe de Fole','nova',{m:270,ml:46,r:135,el:'fogo',sp:20,cd:4.5,calor:26}),
  sk('fornalha','Fornalha','aura',{b:{atkP:5,e_fogo:3,hpP:1}}), sk('braco','Braço de Ferreiro','pas',{b:{atkP:3,hpP:3,critD:3}}),
  pas('fusao','Ponto de Fusão',{ d:l=>`Com 60 de Calor ou mais: +${p1(3.5*l)}% de dano e ${p1(2*l)}% de chance de crítico`, usa:['calor'] }),
  pas('tempera','Têmpera',{ d:l=>`Superaquecer ou gastar o Calor dá um escudo de ${p1(2.2*l)}% da vida`, usa:['calor'], cria:['escudo'] }),
  pas('fagulha','Fagulhas',{ d:l=>`Críticos lançam fagulhas em outro inimigo por perto: ${p1(14*l)}% de Fogo, e dão 1 de Calor`, usa:['critico'], cria:['calor'] }),
  sk('obraprima','Obra-prima','area',{ m:300,ml:76,r:150,el:'fogo',sp:32,cd:9,final:1,gasta:'calor',porG:.014,st:['stun',50,1.5] }) ]);
classe('metamorfo',{ n:'Metamorfo', from:'andarilho', weap:['cajado'], hp:1.6, sp:1.5, col:['#e07a3a','#8fd0b0'], hat:'none', rec:{int:5,agi:3,vit:2}, d:'Se os bichos não vêm, ele vira um.' },[
  sk('viraraposa','Pele de Raposa','nova',{m:230,ml:38,r:115,mag:1,el:'vento',sp:18,cd:5,forma:'raposa'}), sk('viracasco','Pele de Tartaruga','nova',{m:260,ml:43,r:140,mag:1,el:'terra',sp:24,cd:7,forma:'casco',esc:4,st:['slow',70,3]}),
  sk('selvagem','Sangue Selvagem','aura',{b:{matkP:5,aspdP:3,hpP:2}}), sk('courovivo','Couro Vivo','pas',{b:{matkP:3,hpP:3,agi:1}}),
  pas('trocapele','Troca de Pele',{ d:l=>`Passar de uma forma direto para outra cura ${p1(1*l)}% da vida e dá +${p1(4*l)}% de dano por 6s`, usa:['forma'], cria:['cura'] }),
  pas('garras','Garras de Verdade',{ d:l=>`Em forma de bicho, seus ataques básicos causam +${p1(9*l)}% de dano`, usa:['forma','basico'] }),
  pas('memoria','Memória do Corpo',{ d:l=>`Você guarda ${p1(8*l)}% dos bônus da forma anterior enquanto usa a nova`, usa:['forma'] }),
  sk('viradragao','Sonho de Dragão','nova',{ m:260,ml:62,r:175,mag:1,sp:40,cd:12,final:1,gasta:'carga',porG:.3,forma:'algodao' }) ]);
// Formas do Metamorfo: bônus enquanto dura. O ataque básico vira mordida, de perto
const FORMAS = {
  raposa:{n:'Raposa',d:14,tam:.95,b:{aspdP:35,spd:18,crit:10},tx:'ataca 35% mais rápido, anda 18% mais rápido e a mordida pode sangrar'},
  casco:{n:'Tartaruga',d:14,tam:.42,b:{defP:40,res:14,matkP:12},tx:'defesa +40%, 14% menos dano, e cada ataque acerta também quem está em volta'},
  algodao:{n:'Dragão',d:9,tam:.4,b:{matkP:25,aspdP:20,res:8,spd:10},tx:'ataque mágico +25%, e cada mordida explode em área'} };
Object.values(FORMAS).forEach((f,i)=>{ f.T={...MOBS[Object.keys(FORMAS)[i]],boss:0,size:f.tam}; });
function viraForma(k) { const F=FORMAS[k], v=P.forma; if (v&&v.id!==k) { P.memo=v.id; carga(); if (tem('trocapele')) { heal(D.hpM*.01*tem('trocapele')); P.trocaT=time+6; } } else if (!v) P.memo=null; P.forma={id:k,t:F.d}; puffs(P.x,P.y-20,14,34,'#ffffff',110); fx('ring',{x:P.x,y:P.y,r:70,w:12,col:F.T.boss?'#fff':elCol(F.T.el),d:.35}); calc(); }
function largaForma() { if (!P||!P.forma) return; P.forma=null; P.memo=null; puffs(P.x,P.y-20,10,28,'#ffffff',80); calc(); }
function bonusForma() { if (!P||!P.forma||S.cls!=='metamorfo') return []; const L=[[FORMAS[P.forma.id].b,1,'Forma de '+FORMAS[P.forma.id].n]]; if (P.memo&&tem('memoria')) L.push([FORMAS[P.memo].b,.08*tem('memoria'),'Memória do Corpo']); return L; }
// Calor do Ferreiro: sobe com habilidades e golpes fortes, esfria parado. Em 100, explode
function esquenta(v) { if (S.cls!=='ferreiro') return; P.calor=Math.min(100,(P.calor||0)+v); P.calorT=time+2.5; if (P.calor<100) return; P.calor=0; const c=D.hpM*.06; P.hp=Math.max(1,P.hp-c); text(P.x,P.y-104,'Superaqueceu!','#ff8a3a',true); boom(P.x,P.y,150,'#ff7a2e'); quake(.5); SFX.slam(); if (tem('tempera')) escudo(D.hpM*.022*tem('tempera')); later(.05,()=>mobs.filter(q=>q.hp>0&&dist(q,P)<160).forEach(q=>bate(q,2.6,'fogo',{kb:150}))); }
// Armas novas também servem a quem já existia
CLASSES.guarda.weap.push('lanca'); CLASSES.solar.weap.push('lanca'); CLASSES.gatuno.weap.push('baralho'); CLASSES.aprendiz.weap.push('frigideira');

const cria2 = { torreta:'ajudante',joana:'ajudante',bobina:'ajudante',raposinha:'ajudante',golem:'ajudante',lencois:'ajudante',adeus:'ajudante',mola:'armadilha',flagelo:'dor',cilicio:'dor',baralhada:'dado',roleta:'dado',ponteiro:'tempo',areia:'tempo',pasada:'carga',investe:'escudo',casca:'escudo',ferroquente:'calor',fole:'calor',viraraposa:'forma',viracasco:'forma',viradragao:'forma' };
for (const [i,t] of Object.entries(cria2)) SK[i].cria=[...(SK[i].cria||[]),t];
for (const i of ['baralhada','roleta','flagelo','cilicio']) SK[i].cria.push('carga'); for (const i of ['raposinha','golem','viraraposa','viracasco']) SK[i].cria.push('carga'); SK.viraraposa.cria.push('sangue');
SK.espinhada.usa=['apanhar']; SK.casca.da=1; for (const i of ['casca','pasada','flambar']) SK[i].cria=[...new Set([...(SK[i].cria||[]),...(i==='flambar'?[]:['carga'])])];
Object.assign(CARGAS, { cozinheiro:['Ingrediente','Ingredientes','#ff9a5a'], domador:['Instinto','Instintos','#ffd08a'], coveiro:['Alma','Almas','#a8f0d0'], espinheiro:['Espinho','Espinhos','#b8e05a'], apostador:['Ficha','Fichas','#f0c85a'], penitente:['Dor','Dores','#ff6a78'], metamorfo:['Garra','Garras','#ffb070'] });
Object.assign(MECANICA, {
  ferreiro:'Golpes juntam Calor, e quanto mais quente, mais forte você bate. Em 100, você explode e se queima. Gaste antes com a Obra-prima.', metamorfo:'Vire raposa para atacar rápido e tartaruga para aguentar. Trocar de pele junta Garras, e o Sonho de Dragão gasta todas.',
  engenhoqueiro:'Espalhe engenhocas pelo campo. A Sobrecarga faz todas dispararem de uma vez.', cozinheiro:'O terceiro golpe e cada inimigo derrubado dão Ingredientes. O Banquete gasta todos e cura você.',
  domador:'Chame bichos: se houver vaga, até dois iguais lutam juntos. A cada 4 ataques, eles juntam 1 Instinto para o Estouro da Manada.', coveiro:'Quem cai, e a Pá de Cal, deixam Almas. O Último Adeus gasta todas e levanta lençóis.',
  espinheiro:'Aguente no meio do bando. Cada golpe que você recebe vira um Espinho para a explosão.', cronomante:'Parte do seu dano fica guardada no alvo por 4s e cai de novo. A Meia-Noite cobra tudo na hora, com +60%.',
  armadilheiro:'Arme o chão, puxe o bando e detone tudo com a Reação em Cadeia.', apostador:'Cada habilidade rola um dado, de 65% a 180% da força. Tirar 5 ou 6 dá Fichas para o Tudo ou Nada.',
  penitente:'Suas habilidades custam vida, não mana. A Dor acumulada vira Absolvição, que cura.' });
Object.assign(RUNAS, {
  ferroquente:[['Ferro Branco',{mm:1.35,cdx:1.3}],['Marcado a Ferro',{marca:5}]], fole:[['Fole Duplo',{cdx:.6,mm:.75}],['Bafo Longo',{rx:1.35}]],
  viraraposa:[['Raposa Rubra',{sangue:2}],['Raposa do Vento',{rx:1.4,st:['slow',60,2.5]}]], viracasco:[['Casco de Pedra',{esc:6}],['Casco Giratório',{h2:.5}]],
  martelada:[['Martelada Tonta',{st:['stun',38,1.2],mm:.9}],['Prego Fundo',{vs:['stun',1.6]}]], torreta:[['Bule Fervente',{el:'fogo',st:['burn',30,4]}],['Bico Duplo',{cadx:.6,mm:.72}]],
  assobio:[['Assobio Agudo',{marca:5}],['Assobio Duplo',{h:1,mm:.62}]], joana:[['Joaninha Teimosa',{durx:1.8}],['Joaninha Brava',{cadx:.7,mm:.9}]],
  broca:[['Broca de Diamante',{sangue:1}],['Broca Quente',{el:'fogo',st:['burn',35,4]}]], bobina:[['Bobina Larga',{rx:1.4}],['Bobina Gelada',{el:'agua',st:['slow',60,3]}]],
  flambar:[['Flambar Alto',{rx:1.3}],['Ponto da Carne',{vs:['burn',1.5]}]], caldo:[['Caldo Grosso',{st:['slow',90,3]}],['Canja',{healz:2.4,mm:.8}]],
  raposinha:[['Dentes de Gelo',{el:'agua',st:['slow',35,3]}],['Garras de Vento',{sangue:1}]], golem:[['Golem de Morango',{esc:10}],['Golem de Pimenta',{el:'fogo',st:['burn',90,4]}]],
  pasada:[['Cal Viva',{el:'fogo',st:['burn',70,4]}],['Pá Funda',{rx:1.3}]], lencois:[['Lençol Molhado',{el:'agua',st:['slow',60,3]}],['Lençol Comprido',{rx:1.6,durx:1.4}]],
  investe:[['Escudo de Ferro',{esc:4}],['Trombada',{vs:['stun',1.6]}]], casca:[['Casca Grossa',{esc:5,mm:.85}],['Casca Farpada',{sangue:2}]],
  ponteiro:[['Ponteiro das Horas',{mm:1.35,cdx:1.3}],['Ponteiro dos Segundos',{cdx:.6,mm:.68}]], areia:[['Duna',{rx:1.35}],['Areia Quente',{el:'fogo',st:['burn',45,3]}]],
  mola:[['Mola Dupla',{cdx:.6,mm:.75}],['Mola Tensa',{mm:1.35,cdx:1.2}]], rede:[['Rede Farpada',{sangue:2}],['Rede Larga',{rx:1.4}]],
  baralhada:[['Cartas Marcadas',{marca:5}],['Mão Cheia',{h:2,mm:.78}]], roleta:[['Roleta Rápida',{cdx:.6,mm:.8}],['Roleta Russa',{crit:25}]],
  flagelo:[['Flagelo Rubro',{sangue:1}],['Flagelo Sedento',{leech:5}]], cilicio:[['Círculo Aberto',{rx:1.3}],['Círculo Cruel',{vs:['marca',1.45]}]] });

// ===== Ajudantes e armadilhas =====
let aliados=[];
const armas0 = () => aliados.filter(a=>a.trap), bando = () => aliados.filter(a=>!a.trap);
const TRAP_MAX = 4;
function maxAjudantes() { const l=tem('linha'); return 2+(l>=4?2:l?1:0)+(S.cls==='domador'?1:0)+(tenho('boacompanhia')?1:0)+(tenho('circo3')?1:0); }
function parte(a) { const i=aliados.indexOf(a); if (i<0) return; aliados.splice(i,1); puffs(a.x,a.y-14,8,26,'#ffffff',60);
  if (!a.trap&&tem('sucata')) { boom(a.x,a.y,70,'#ffb04a'); mobs.filter(q=>q.hp>0&&dist(q,a)<105).forEach(q=>bate(q,.55*tem('sucata')*D.ajud,'fogo',{sx:a.x,sy:a.y,kb:90})); } }
function chama(id,s,o,m,op={}) { // op.fora: não conta no limite
  if (!op.fora) { const L=bando().filter(a=>!a.fora), igual=L.filter(a=>a.id===id); if (L.length>=maxAjudantes()) parte(igual[0]||L[0]); }
  const a=Math.random()*TAU, perto=s.seg?46:34, T={...MOBS[s.vis],boss:0,size:.8}, x=clamp(P.x+Math.cos(a)*perto,40,WORLD-40), y=clamp(P.y+Math.sin(a)*perto*.7,40,WORLD-40);
  const al={id,s,o:{...o,quiet:1,sure:1,al:1,fixo:op.fixo,heavy:false,tot:null},T,x,y,t:0,d:op.d||s.dur*(1+.08*tem('linha'))*(tenho('circo3')?1.5:1),at:.35,face:P.face,st:{},sq:0,born:.3,wind:0,windD:.3,lunge:0,flash:0,stag:0,kx:0,ky:0,hp:1,gh:1,fora:op.fora||0,trat:op.tag};
  collide(al,8); aliados.push(al); fx('ring',{x,y,r:44,w:8,col:elCol(s.el),d:.35}); puffs(x,y-10,8,24,'#ffffff',60); return al;
}
function armar(id,s,o,m) { const L=armas0(); if (L.length>=TRAP_MAX) aliados.splice(aliados.indexOf(L[0]),1); const k=m?.55:0, x=m?lerp(P.x,m.x,k):P.x+P.face*46, y=m?lerp(P.y,m.y,k):P.y;
  aliados.push({trap:1,id,s,o:{...o,quiet:0,sure:1,heavy:true,trap:1},x,y,t:0,d:25,r:s.r}); fx('ring',{x,y,r:34,w:6,col:'#e8b04a',d:.3}); SFX.impact('metal',.4); }
function dispara(a,k=1) { const i=aliados.indexOf(a); if (i<0) return; aliados.splice(i,1); const raio=90+22*tem('isca');
  if (tem('isca')) mobs.forEach(q=>{ if (q.hp>0&&!q.T.boss&&dist(q,a)<raio) { q.x=lerp(q.x,a.x,.65); q.y=lerp(q.y,a.y,.65); collide(q,8); } });
  boom(a.x,a.y,a.r,elCol(a.s.el==='neutro'?'fogo':a.s.el)); spikes(a.x,a.y,a.r*.5,7,'#cfd8de',26); SFX.slam();
  for (const q of [...mobs]) if (q.hp>0&&Math.hypot(q.x-a.x,(q.y-a.y)*1.25)<a.r+(q.T.size-1)*20) { if (tem('dentes')) sangra(q); hurtMob(q,{...a.o,mult:a.o.mult*k,sx:a.x,sy:a.y}); } }
function atacaAl(a,m) { a.lunge=1; a.face=m.x<a.x?-1:1; const o={...a.o,sx:a.x,sy:a.y};
  if (a.s.tiro) { shots.push({x:a.x+a.face*14,y:a.y-24,m,o,col:elCol(a.s.el),sp:520,vis:'orbe',tr:[]}); return; }
  if (a.s.r) { if (a.s.el==='vento') fx('zap',{x0:a.x,y0:a.y-34,x:m.x,y:m.y-18,n:7,amp:10,col:'#8ff5ff',d:.2}); else fx('ring',{x:m.x,y:m.y,r:a.s.r*.8,w:9,col:elCol(a.s.el),d:.28}); mobs.filter(q=>q.hp>0&&dist(q,m)<a.s.r).forEach(q=>hurtMob(q,o)); }
  else hurtMob(m,o); }
function updateAliados(dt) {
  if (P.dead) { aliados=[]; return; }
  for (const a of [...aliados]) { a.t+=dt; if (a.t>=a.d) { a.trap?aliados.splice(aliados.indexOf(a),1):parte(a); continue; }
    if (a.trap) { if (a.t>.35&&mobs.some(q=>q.hp>0&&!(q.some>0)&&Math.hypot(q.x-a.x,(q.y-a.y)*1.3)<26+q.T.size*10)) dispara(a); continue; }
    a.born=Math.max(0,a.born-dt); a.lunge=Math.max(0,a.lunge-dt*4.5); a.at-=dt; a.walk=false; const m=P.target&&P.target.hp>0&&dist(P.target,a)<(a.s.seg?340:a.s.rg)?P.target:nearest(a.s.seg?230:a.s.rg,true,a), rg=a.s.rg+(m?(m.T.size-1)*22:0);
    if (a.s.seg) { const v=(a.s.vis==='sorvete'?150:215)*dt; if (m&&dist(m,a)>rg*.8) { step(a,m.x,m.y,v); a.walk=true; } else if (!m&&dist(P,a)>70) { step(a,P.x,P.y,v*(dist(P,a)>200?1.6:.9)); a.walk=true; } if (dist(P,a)>520) { a.x=P.x+30; a.y=P.y; }
      for (const b of aliados) if (b!==a&&!b.trap&&dist(a,b)<30) { a.x+=(a.x>=b.x?1:-1)*36*dt; a.y+=(a.y>=b.y?1:-1)*24*dt; } collide(a,8); }
    if (m&&a.at<=0&&dist(m,a)<rg+16) { a.at=a.s.cad/(1+.07*tem('lubrif'))/(tenho('chaveinglesa')?1.5:1); atacaAl(a,m); } }
}
const ordem = () => { bando().forEach(a=>{ a.at=Math.min(a.at,.05); }); };
// Dano direto, sem conta de golpe: usado pelo tempo guardado
function crua(m,v,col) { if (m.hp<=0||v<1) return; v=Math.round(v); m.hp-=v; m.ghT=.3; m.flash=.08; dmgNum(m.x,m.y-mobHeight(m),v,{col,w:v/(m.T.hp*.6)}); if (m.hp<=0) kill(m,0,0,true); }
function cobra(m,k=1) { const v=(m.div||0)*k; m.div=0; m.divT=0; if (v<1) return; fx('ring',{x:m.x,y:m.y,r:54,w:9,col:'#c9a2ff',d:.35}); burst(m.x,m.y-20,'#e6d4ff',8,150,40); if (tem('contagem')) for (const q of vizinhos(m,130)) crua(q,v*.09*tem('contagem'),'#d9bcff'); crua(m,v,'#d9bcff'); }
const DADO = [.65,.85,1,1.2,1.5,1.8];
function rolaDado() { const um=()=>{ let r=1+(Math.random()*6|0); if (r<6&&Math.random()*100<D.st.luk*.25) r++; return r; }; let r=um(); if (Math.random()<.09*tem('viciado')) r=Math.max(r,um());
  if (r>=5) { carga(); P.sorte5=Math.min(4,(P.sorte5||0)+1); } else P.sorte5=0; if (r<=2&&tem('consolo')) { escudo(D.hpM*.025*tem('consolo')); adianta(.25*tem('consolo')); }
  text(P.x,P.y-92,r===6?'Dado: 6!':'Dado: '+r,r>=5?'#ffe27a':r<=2?'#c9b8c0':'#ffffff',r>=5); if (r>=5) SFX.pick(); return DADO[r-1]*(1+.04*tem('dobra')*(P.sorte5||0)); }

// ----- Encaixes nas regras (chamados por sinergia.js e engine.js) -----
function oficioForca(m,o,el) { let k=1; const st=m.st, s=o.s||{};
  if (o.al) { k*=D.ajud*(1+.07*tem('lider')); if (P.ordemT>time) k*=1+P.ordemK; }
  if (tem('completa')) { const n=new Set(bando().filter(a=>!FIXOS[a.trat]).map(a=>a.s.vis)).size; if (n>1) k*=1+.03*tem('completa')*(n-1); }
  if (P.carga>0&&tem('pitada')&&(st.burn>0||st.slow>0)) k*=1+.018*P.carga*tem('pitada');
  if (S.cls==='ferreiro') { if (o.basico) k*=1+(P.calor||0)*.003; if ((P.calor||0)>=60) k*=1+.035*tem('fusao'); } if (P.trocaT>time) k*=1+.04*tem('trocapele'); if (o.basico&&P.forma) k*=1+.09*tem('garras');
  if (P.pratoT>time) k*=1+.06*tem('receita'); if (st.slow>0) k*=1+.04*tem('assombra'); if (o.trap) { k*=D.zona; if (st.slow>0) k*=1+.08*tem('dentes'); }
  if (tem('pesoarm')) k*=1+D.def*.00045*tem('pesoarm'); if (tem('teimosia')&&P.parado>1) k*=1+.05*tem('teimosia');
  if (!o.trap&&!o.mag&&tem('terreno')) k*=1+.025*tem('terreno')*armas0().length; return k; }
function oficioAcertar(m,o,el,crit,d) { const s=o.s||{};
  if (o.al) { if (tem('faro')&&Math.random()<.05*tem('faro')) marca(m,4); if (tem('oleo')&&Math.random()<.06*tem('oleo')) poeMal(m,'burn',4); if (tem('assombra')&&Math.random()<.08*tem('assombra')) poeMal(m,'slow',3);
    if (tem('lealdade')&&P.hp<D.hpM*.6&&espera('leal',.3)) heal(D.hpM*.0025*tem('lealdade'),true); if (S.cls==='domador'&&!o.fixo) { P.inst=(P.inst||0)+1; if (P.inst>=4) { P.inst=0; carga(); } } return 0; }
  if (S.cls==='cronomante'&&m.hp>0) { if (s.gasta==='divida') cobra(m,1+s.porG); else { m.div=(m.div||0)+d*(.25+.04*tem('juros')); if (!(m.divT>0)) m.divT=4; } }
  if (S.cls==='cozinheiro'&&o.basico&&o.heavy) carga();
  if (S.cls==='ferreiro') { if (o.basico) esquenta(o.heavy?7:3); if (crit&&tem('fagulha')&&espera('fag',.25)) { const q=vizinhos(m,170)[0]; esquenta(1); if (q) { fx('zap',{x0:m.x,y0:m.y-20,x:q.x,y:q.y-18,n:5,amp:8,col:'#ffb04a',d:.18}); bate(q,.14*tem('fagulha'),'fogo'); } } }
  if (P.forma&&o.basico) { if (o.heavy) carga(); const f=P.forma.id; if (f==='raposa') { if (Math.random()<.3) sangra(m); } else { const r=f==='casco'?80:105; fx('ring',{x:m.x,y:m.y,r,w:8,col:f==='casco'?'#c9a45a':'#ffb0dc',d:.25}); vizinhos(m,r).forEach(q=>bate(q,o.mult*(f==='casco'?.45:.65),f==='casco'?'terra':'neutro')); } }
  if (s.id&&!o.basico&&tem('osso')&&!o.quiet&&espera('osso',.5)) { P.ordemT=time+3; P.ordemK=.04*tem('osso'); ordem(); }
  return m.st.marca>0?.8*tem('estigma'):0; }
function oficioMatar(m) { if (S.cls==='cozinheiro'||S.cls==='coveiro') carga(); if (tem('perdao')) { heal(D.hpM*.012*tem('perdao'),true); adianta(.15*tem('perdao')); }
  if (tem('cova')&&espera('cova',.35)) zones.push({x:m.x,y:m.y,r:72,o:{mult:.22*tem('cova')*D.zona,mag:1,el:'sombra',sure:1},s:{id:'cova',t:'ground',el:'sombra',r:72},l:1,col:'#7a5fb0',t:0,d:3,tick:.2,V:{}}); }
function oficioUsar(id,s) { let k=1; 
  if (s.vida) { const v=Math.min(P.hp-1,D.hpM*s.vida/100); P.hp-=v; P.gh=P.hp; carga(); text(P.x,P.y-78,'-'+Math.round(v),'#ff8a94'); if (tem('martirio')) escudo(v*.06*tem('martirio')/D.esc); if (tem('estigma')) mobs.filter(q=>q.hp>0&&dist(q,P)<170).forEach(q=>marca(q,1.5+tem('estigma'))); }
  if (s.esc) escudo(D.hpM*s.esc/100); if (s.da) carga(); if (S.cls==='apostador'&&s.t!=='heal') k*=rolaDado();
  if (tem('receita')&&(id==='flambar'||id==='caldo')) { const q=id==='flambar'?'caldo':'flambar'; if ((P.usou||{})[q]>time-5) { P.pratoT=time+8; text(P.x,P.y-104,'Prato do Dia!','#ffb04a',true); rise(P.x,P.y-10,'#ffd08a',10,20,'cruz'); } }
  (P.usou??={})[id]=time; if (s.forma) viraForma(s.forma); if (s.gasta==='calor') { const c=P.calor||0; k*=1+s.porG*c; P.calor=0; if (c>=1) text(P.x,P.y-92,`${Math.round(c)} de Calor!`,'#ff8a3a',true); if (c>=20&&tem('tempera')) escudo(D.hpM*.022*tem('tempera')); } else if (s.calor) { k*=1+(P.calor||0)*.003; esquenta(s.calor); }
  if (s.gasta==='ajudantes') { const L=bando(); k*=1+s.porG*L.length; L.forEach((a,i)=>{ for (let j=0;j<3;j++) later(.12+j*.16+i*.05,()=>{ const m=P.target&&P.target.hp>0?P.target:nearest(300,false,a); if (m&&aliados.includes(a)) atacaAl(a,m); }); }); }
  if (s.gasta==='armadilhas') { const L=armas0(); k*=1+s.porG*L.length; L.forEach((a,i)=>later(.08+i*.12,()=>dispara(a,1.35))); }
  if (id==='adeus') { const n=Math.ceil((P.cargaUsada||0)/2), l=S.skills.lencois||1, L=SK.lencois; for (let i=0;i<n;i++) later(.15+i*.1,()=>chama('lencois',L,{mult:skMult(L,l),s:L,mag:1,el:'sombra',lv:l},null,{fora:1,d:8})); }
  if (s.curac) heal(D.hpM*s.curac*(P.cargaUsada||0)/100,false,true); return k; }
function oficioApanhar(src,d) { if (S.cls==='espinheiro'&&espera('esp',.4)) carga(); const col='#b8e05a';
  if (S.aura==='muralha'&&tem('muralha')&&src.hp>0) bate(src,.9,'terra',{kb:60}); if (tem('espinhos')&&espera('espin',.3)) { fx('ring',{x:P.x,y:P.y,r:110,w:10,col,d:.3}); spikes(P.x,P.y,40,6,col,22); mobs.filter(q=>q.hp>0&&dist(q,P)<115).forEach(q=>bate(q,.3*tem('espinhos'),'terra')); } }
function oficioTempo(dt) { if (P.forma&&((P.forma.t-=dt)<=0||S.cls!=='metamorfo')) largaForma(); if (P.calor>0&&!(P.calorT>time)) P.calor=Math.max(0,P.calor-9*dt); P.parado=P.walk||P.roll?0:(P.parado||0)+dt; updateAliados(dt); for (const m of [...mobs]) if (m.div>0&&(m.divT-=dt)<=0) cobra(m); if (P.pratoT>time&&!P.dead) P.hp=Math.min(D.hpM,P.hp+D.hpM*.005*tem('receita')*dt); }
const oficioRes = () => (S.cls==='coveiro'?1*tem('velorio')*(P.carga||0):0)+(tem('teimosia')&&P.parado>1?3*tem('teimosia'):0);
function oficioPronto(id) { const g=SK[id].gasta; return g==='calor'?(P.calor||0)>=65: g==='ajudantes'?bando().length>=2:g==='armadilhas'?armas0().length>=2:g==='divida'?!!P.target&&P.target.div>D.matk*1.5:null; }
// Desenho antigo; a página em pixel art troca por modelos
function drawAliado(c,a) { if (a.trap) return; c.save(); c.globalAlpha=a.d-a.t<2&&Math.sin(time*20)>0?.5:1; c.translate(a.x,a.y); c.scale(.72,.72); c.translate(-a.x,-a.y); drawMob(c,{...a,T:{...a.T,size:1},t:a.t,walk:a.walk,flash:0}); c.restore(); }
function drawArmadilha(c,a) { const p=a.t>.35, r=17; c.globalAlpha=.3; ell(c,a.x,a.y,a.r*.45,a.r*.32,'#e8b04a',null); c.globalAlpha=1; ell(c,a.x,a.y,r,r*.66,'#6b4a2a','#2a1a1a'); ell(c,a.x,a.y,r*.55,r*.36,'#3a2a20',null); for (let i=0;i<8;i++) { const t=i*TAU/8, x=a.x+Math.cos(t)*r*.9, y=a.y+Math.sin(t)*r*.6; poly(c,[[x-3,y+1],[x,y-(p?9:4)],[x+3,y+1]],'#e6edf2','#2a1a1a'); } if (p&&Math.sin(time*6)>.3) dot(c,a.x,a.y,3,'#ff5a45'); }
