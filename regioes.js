// ===== Áreas paralelas: cada faixa de nível tem dois lugares para jogar, com monstros, chefe e tesouros próprios =====
Object.assign(MOBS, {
  abelha:{n:'Abelha Carteira',lv:6,el:'vento',hm:.8,am:.9,sp:60,junk:['Carta Grudenta',11],card:{s:'capa',b:{flee:6,agi:2}}},
  lagarta:{n:'Lagarta Comilona',lv:9,el:'terra',hm:1.3,am:.8,sp:34,junk:['Folha Mordida',16],card:{s:'corpo',b:{hpP:5,vit:2}}},
  pera:{n:'Pera Sumô',lv:13,el:'neutro',hm:1.1,am:1.1,sp:58,ag:1,junk:['Cabinho de Pera',22],card:{s:'arma',b:{critD:10,str:3}}},
  melina:{n:'Rainha Melina',lv:15,el:'vento',boss:1,sp:52,rg:190,min:'abelha',junk:['Selo Real de Cera',480],card:{s:'amuleto',b:{car:4,ajudP:12,dropP:5}}},
  sapo:{n:'Sapo Tenor',lv:16,el:'agua',hm:1.15,am:.95,sp:50,junk:['Partitura Molhada',27],card:{s:'cabeca',b:{matkP:5,zonaP:6}}},
  pernilongo:{n:'Pernilongo Violinista',lv:19,el:'vento',hm:.75,am:1.1,sp:78,ag:1,rg:150,junk:['Corda de Violino',33],card:{s:'arma',b:{leech:2,aspdP:4}}},
  carnivora:{n:'Planta Gulosa',lv:23,el:'terra',hm:1.25,am:1.2,sp:30,ag:1,rg:72,junk:['Dente de Folha',40],card:{s:'arma',b:{p_poison:10,malP:12}}},
  jacare:{n:'Barão Jacaré',lv:25,el:'agua',boss:1,sp:48,rg:65,min:'sapo',junk:['Botão do Barão',1050],card:{s:'corpo',b:{hpP:12,ten:4,def:12}}},
  cacto:{n:'Cacto Dançarino',lv:26,el:'terra',hm:1.1,am:1,sp:46,junk:['Espinho Rítmico',46],card:{s:'corpo',b:{res:5,regen:40}}},
  tatu:{n:'Tatu Biscoito',lv:29,el:'neutro',hm:1.4,am:1,sp:56,junk:['Farelo Crocante',53],card:{s:'capa',b:{def:12,escP:8}}},
  escorpiao:{n:'Escorpião Cravo',lv:33,el:'fogo',hm:1,am:1.25,sp:72,ag:1,junk:['Ferrão de Cravo',62],card:{s:'arma',b:{p_poison:10,critD:16}}},
  farao:{n:'Faraó Canela',lv:35,el:'sagrado',boss:1,sp:44,rg:190,min:'cacto',junk:['Máscara Açucarada',2200],card:{s:'cabeca',b:{all:4,xpP:8}}},
  toupeira:{n:'Toupeira de Capacete',lv:36,el:'terra',hm:1.2,am:1.05,sp:60,junk:['Lâmpada de Mina',72],card:{s:'botas',b:{dropP:12,luk:4}}},
  morcego:{n:'Morcego Lustre',lv:39,el:'sombra',hm:.85,am:1.2,sp:84,ag:1,junk:['Pingente de Lustre',80],card:{s:'capa',b:{aspdP:6,leech:2}}},
  caracol:{n:'Caracol Ametista',lv:42,el:'sagrado',hm:1.6,am:1.1,sp:34,rg:170,junk:['Lasca de Ametista',90],card:{s:'amuleto',b:{matkP:8,spP:12}}},
  minhocao:{n:'Minhocão Britadeira',lv:45,el:'terra',boss:1,sp:50,rg:70,min:'toupeira',junk:['Broca Cega',5200],card:{s:'corpo',b:{hpP:14,ten:6,p_stun:6}}},
  pimenta:{n:'Malagueta Esquentada',lv:45,el:'fogo',hm:.95,am:1.35,sp:92,ag:1,junk:['Semente Ardida',100],card:{s:'arma',b:{el:'fogo',atkP:8}}},
  pipoca:{n:'Milho Estourado',lv:47,el:'fogo',hm:1.1,am:1.2,sp:60,ag:1,rg:165,junk:['Piruá',108],card:{s:'capa',b:{zonaP:12,critD:12}}},
  salamandra:{n:'Salamandra de Brasa',lv:49,el:'fogo',hm:1.5,am:1.3,sp:66,ag:1,junk:['Escama em Brasa',118],card:{s:'corpo',b:{res:8,hpP:6}}},
  caldeirao:{n:'Mestre Caldeirão',lv:50,el:'fogo',boss:1,sp:46,rg:200,min:'pimenta',junk:['Receita Proibida',9000],card:{s:'amuleto',b:{cdP:12,matkP:12,atkP:12}}},
});
Object.assign(BODY, {
  abelha:['mole',.7,'folha','#f2b53a','#3a2f2a'], lagarta:['mole',1,'folha','#9ccf5a','#e2574c'], pera:['mole',1.1,'gota','#c8d85a','#8a5a36'], melina:['mole',6,'folha','#f2b53a','#fff3d3'],
  sapo:['mole',1,'gota','#5fb06a','#f3e3b4'], pernilongo:['papel',.6,'papel','#8f9aa8','#c4e6fa'], carnivora:['mole',1.6,'folha','#d8508a','#5fa343'], jacare:['duro',7,'casca','#4f8a4a','#7d57b4'],
  cacto:['mole',1.1,'folha','#5fa86a','#f59ac0'], tatu:['duro',1.5,'casca','#c98d4e','#f3d9a0'], escorpiao:['duro',.9,'casca','#8a4a30','#ea7a32'], farao:['louca',6,'caco','#d9a25a','#4a86dc'],
  toupeira:['mole',1.2,'folha','#6a5a72','#f2b53a'], morcego:['metal',.7,'caco','#6e4f9a','#c4e6fa'], caracol:['gelo',1.8,'caco','#b48ae0','#f0fbff'], minhocao:['duro',8,'casca','#d98a7a','#a0a9bd'],
  pimenta:['mole',.8,'folha','#d8393f','#4e9c46'], pipoca:['papel',.9,'papel','#fffaf0','#f2b53a'], salamandra:['mole',1.4,'gota','#ea5a2a','#3a2f36'], caldeirao:['duro',8,'mola','#474c68','#f2763a'] });
for (const id of ['abelha','lagarta','pera','melina','sapo','pernilongo','carnivora','jacare','cacto','tatu','escorpiao','farao','toupeira','morcego','caracol','minhocao','pimenta','pipoca','salamandra','caldeirao']) preparaMob(id);
COMBOS.push(
  { c:['abelha','lagarta','pera'], n:'Salada de Frutas', b:{regen:40,all:3} }, { c:['sapo','pernilongo'], n:'Orquestra do Brejo', b:{spP:12,matkP:6} }, { c:['cacto','tatu'], n:'Festa no Deserto', b:{res:5,def:12} },
  { c:['morcego','caracol'], n:'Brilho no Escuro', b:{crit:7,cdP:6} }, { c:['pimenta','pipoca'], n:'Ponto de Fervura', b:{e_fogo:16,critD:14} }, { c:['melina','jacare','farao','minhocao','caldeirao'], n:'Cinco Tronos', b:{all:12,hpP:12} });

Object.assign(MAPS, {
  pomar:{n:'Pomar das Abelhas',lv:'6 a 15',rec:6,g:[],path:'',mobs:['abelha','lagarta','pera'],boss:'melina',next:'brejo',lado:'campos',sky:'#f6e2a8'},
  brejo:{n:'Brejo da Serenata',lv:'16 a 25',rec:16,g:[],path:'',mobs:['sapo','pernilongo','carnivora'],boss:'jacare',prev:'pomar',next:'dunas',lado:'bosque',sky:'#a8c8b0'},
  dunas:{n:'Dunas de Canela',lv:'26 a 35',rec:26,g:[],path:'',mobs:['cacto','tatu','escorpiao'],boss:'farao',prev:'brejo',next:'minas',lado:'costa',sky:'#f8cf9a'},
  minas:{n:'Minas Cintilantes',lv:'36 a 45',rec:36,g:[],path:'',mobs:['toupeira','morcego','caracol'],boss:'minhocao',prev:'dunas',next:'caldeira',lado:'ruinas',sky:'#8f8ac0'},
  caldeira:{n:'Caldeira Ardente',lv:'45 a 50',rec:45,g:[],path:'',mobs:['pimenta','pipoca','salamandra'],boss:'caldeirao',prev:'minas',lado:'pico',sky:'#e89a7a'} });
for (const [a,b] of [['campos','pomar'],['bosque','brejo'],['costa','dunas'],['ruinas','minas'],['pico','caldeira']]) MAPS[a].lado=b;

// ----- Missões de região: correm ao lado da história e aparecem quando você está na área -----
const REGIAO = {
  pomar:[{t:'Leia as cartas de 12 Abelhas Carteiras',k:'kill',m:'abelha',q:12,g:220,x:.2,items:{p1:8}},{t:'Salve as folhas: 15 Lagartas Comilonas',k:'kill',m:'lagarta',q:15,g:320,x:.2,items:{ore:3}},{t:'Tire 20 Peras Sumô do ringue',k:'kill',m:'pera',q:20,g:480,x:.2,eq:'escudo1'},{t:'Enfrente a Rainha Melina',k:'kill',m:'melina',q:1,g:1100,x:.25,eqr:1}],
  brejo:[{t:'Peça silêncio a 20 Sapos Tenores',k:'kill',m:'sapo',q:20,g:900,x:.2,items:{p2:8}},{t:'Desafine 25 Pernilongos Violinistas',k:'kill',m:'pernilongo',q:25,g:1200,x:.2,items:{s1:8}},{t:'Pode 25 Plantas Gulosas',k:'kill',m:'carnivora',q:25,g:1500,x:.2,items:{ore:6}},{t:'Tire o Barão Jacaré da poltrona',k:'kill',m:'jacare',q:1,g:3000,x:.25,eqr:1}],
  dunas:[{t:'Tire 30 Cactos Dançarinos da pista',k:'kill',m:'cacto',q:30,g:2400,x:.2,items:{p2:12}},{t:'Quebre 30 Tatus Biscoito',k:'kill',m:'tatu',q:30,g:2800,x:.2,items:{ore:8}},{t:'Colha o cravo de 35 Escorpiões',k:'kill',m:'escorpiao',q:35,g:3600,x:.2,items:{s2:8}},{t:'Acorde o Faraó Canela',k:'kill',m:'farao',q:1,g:7000,x:.25,eqr:1}],
  minas:[{t:'Apague o capacete de 35 Toupeiras',k:'kill',m:'toupeira',q:35,g:5000,x:.2,items:{p3:10}},{t:'Derrube 40 Morcegos Lustre',k:'kill',m:'morcego',q:40,g:6500,x:.2,items:{s2:12}},{t:'Lasque 35 Caracóis Ametista',k:'kill',m:'caracol',q:35,g:8000,x:.2,items:{ore:14}},{t:'Pare o Minhocão Britadeira',k:'kill',m:'minhocao',q:1,g:16000,x:.25,eqr:1}],
  caldeira:[{t:'Esfrie 45 Malaguetas Esquentadas',k:'kill',m:'pimenta',q:45,g:9000,x:.2,items:{p3:14}},{t:'Estoure 45 Milhos',k:'kill',m:'pipoca',q:45,g:11000,x:.2,items:{ore:16}},{t:'Apague 45 Salamandras de Brasa',k:'kill',m:'salamandra',q:45,g:13000,x:.2,items:{s2:16}},{t:'Vire a mesa do Mestre Caldeirão',k:'kill',m:'caldeirao',q:1,g:40000,x:.25,eqr:1}] };

// ----- Terreno das áreas novas, em medidas de 2700 -----
// tocas: [monstro, x, y, quantos, raio]. agua: [funda, rasa, margem]. A posição é um pedido: o jogo acha o chão livre mais próximo.
const TERR_NOVO = {
  pomar:{ w:2700, tex:'grama', pal:['#8fa544','#a6b950','#c2cd66','#dfe08c'], tuft:['#7d9a3c','#a2b84c','#d8dc7a'], path:'#d9b876', agua:['#d98a1e','#f7c648','#a8722c'], arena:'campos', bounds:[130,190,2590,2540], boss:[1420,640], lado:[1300,2470],
    roads:[{w:58,pts:[[1300,2520],[1290,2300],[1180,2050],[1240,1750],[1400,1520],[1700,1400],[2050,1430],[2350,1330],[2710,1320]]},{w:42,pts:[[1240,1750],[950,1640],[640,1700],[380,1560]]},{w:42,pts:[[1400,1520],[1330,1250],[1420,980],[1420,780]]}],
    streams:[], lakes:[[760,1160,190,110,4],[2060,1820,210,120,7],[2140,620,120,74,2]], mesas:[[480,620,190,104,5,62],[1880,1010,150,84,8,54],[640,2220,170,92,3,56]], crops:[[1000,2260,120,70,'repolho'],[2330,2230,140,84,'abobora']],
    marks:[['colmeiona',1250,480],['colmeiona',1600,470],['colmeia',1130,600],['colmeia',1720,640],['colmeia',1210,1520],['colmeia',2220,1520],['cesto',1330,2060],['cesto',1100,1900],['cesto',1760,1500],['escadinha',930,1500],['escadinha',2300,1200],['carroca',1500,1690],['placa',1390,2380],['casa',2420,1080,2],['caixote',2330,1130],['barril',2300,1150]],
    scatter:[['macieira',92],['arbusto',44],['flor',190],['capim',240],['pedra',18],['toco',12],['cesto',8]], ring:['macieira','macieira','arbusto'], crit:{borboleta:14,passaro:4,coelho:5}, amb:'folha',
    tocas:[['abelha',900,1880,6,230],['abelha',1700,1980,5,230],['lagarta',520,1450,5,230],['lagarta',1010,1390,5,220],['pera',2220,1620,5,230],['pera',2330,880,5,230],['pera',960,820,4,220]] },
  brejo:{ w:2700, tex:'mata', pal:['#2c5a4c','#3c7058','#548a62','#86ab6c'], tuft:['#2a5a48','#4a7f56','#9ab86a'], path:'#8a7a58', agua:['#1f6a70','#5fb09a','#46543a'], arena:'bosque', bounds:[130,190,2590,2540], boss:[1980,560], tint:['#8fae98','#1f463f'], lado:[1500,2470],
    roads:[{w:52,pts:[[-10,1500],[230,1490],[560,1400],[900,1480],[1250,1380],[1620,1450],[1960,1330],[2330,1400],[2710,1390]]},{w:40,pts:[[1250,1380],[1330,1700],[1450,2050],[1500,2480]]},{w:40,pts:[[1960,1330],[1900,1050],[1970,820],[1980,700]]}],
    streams:[{w:56,pts:[[1040,-20],[1010,300],[1100,640],[1010,1000],[1070,1400],[980,1800],[1060,2200],[1000,2720]]}], lakes:[[560,900,210,124,6],[1560,980,200,110,3],[620,2060,220,130,8],[2140,1900,230,130,5],[1520,420,150,84,2]], mesas:[[2380,900,130,74,4,50]], crops:[],
    marks:[['coreto',1330,1180],['salgueiro',420,1180],['salgueiro',820,1250],['salgueiro',1760,1220],['salgueiro',2350,1650],['salgueiro',1750,2150],['salgueiro',760,620],['vitoria',500,900],['vitoria',640,940],['vitoria',1520,960],['vitoria',1640,1000],['vitoria',560,2040],['vitoria',700,2090],['vitoria',2080,1880],['vitoria',2230,1930],['poltrona',1980,425],['lampiao',1850,480],['lampiao',2120,480],['placa',250,1580],['barco',800,2190],['cogulampada',1180,1480],['cogulampada',1500,1560],['cogulampada',2080,1240]],
    scatter:[['salgueiro',30],['junco',90],['samambaia',90],['arbustomata',40],['cogumelinho',70],['pedramusgo',26],['tronco',12],['capimmata',150],['cogulampada',8]], ring:['salgueiro','arbustomata','salgueiro'], crit:{vagalume:36,pato:3,borboleta:4}, amb:'esporo', shafts:1,
    tocas:[['sapo',420,1720,5,230],['sapo',760,1160,5,230],['pernilongo',1330,1880,6,240],['pernilongo',1290,720,5,230],['carnivora',1800,1720,5,220],['carnivora',2350,1200,5,220],['sapo',420,500,4,210]] },
  dunas:{ w:2700, tex:'areia', pal:['#d99a5c','#e8b272','#f3cb92','#fbe3b8'], tuft:['#a8a05a','#c4b86a','#e4d490'], path:'#fbe6c0', agua:['#2f93a8','#86d6cc','#c98a4a'], arena:'costa', bounds:[130,190,2590,2540], boss:[1300,700], lado:[2050,2470],
    roads:[{w:54,pts:[[-10,1240],[240,1250],[620,1380],[980,1300],[1300,1420],[1700,1360],[2060,1500],[2400,1440],[2710,1450]]},{w:44,pts:[[1300,1420],[1330,1150],[1290,980],[1300,840]],paved:1},{w:40,pts:[[2060,1500],[2000,1850],[2090,2150],[2050,2480]]}],
    streams:[], lakes:[[700,2060,200,116,5],[2280,760,130,76,3]], mesas:[[560,760,200,110,4,74],[1820,1010,170,92,7,66],[1330,2060,190,100,2,62],[2360,1980,150,84,9,54]], crops:[],
    marks:[['piramide',960,520],['piramide',1680,500],['canelada',1130,1010],['canelada',1480,1010],['canelada',1140,860],['canelada',1470,860],['osso',900,1560],['osso',1850,1620],['osso',2250,1180],['palmeira',520,1930],['palmeira',880,1960],['palmeira',720,2210],['palmeira',2200,660],['palmeira',2400,700],['barraca',600,2230],['placa',270,1340],['bau',1680,680],['barril',650,2250]],
    scatter:[['cactinho',80],['canelapau',34],['pedracanela',46],['capimpraia',170],['osso',8],['palmeira',8]], ring:['pedracanela','cactinho','pedracanela'], crit:{borboleta:3,siri:0,passaro:3}, amb:'poeira',
    tocas:[['cacto',520,1640,6,240],['cacto',1020,1740,5,230],['tatu',330,1000,4,200],['tatu',1650,1740,5,230],['tatu',2050,1230,5,230],['escorpiao',2360,1640,5,230],['escorpiao',2020,480,5,220]] },
  minas:{ w:2700, tex:'pedra', pal:['#3d3f66','#4b4e7a','#5f6290','#7f80ac'], tuft:['#4a7a8a','#5fa0a0','#9adcd0'], path:'#8f86a8', agua:['#2a8fb0','#7ff0e0','#3a3560'], bounds:[130,330,2590,2540], arena:'ruinas', wall:{y:250,h:150,col:'#4d4a70',fall:2050}, boss:[1500,760], tint:['#a9a0e0','#231d4a'], lado:[900,2470],
    roads:[{w:56,pts:[[-10,1350],[230,1350],[600,1260],[960,1400],[1330,1330],[1700,1450],[2080,1360],[2400,1240],[2710,1230]]},{w:42,pts:[[960,1400],[1010,1720],[880,2060],[900,2480]]},{w:42,pts:[[1330,1330],[1450,1120],[1500,900]]}],
    streams:[], lakes:[[560,1800,170,96,4],[2050,560,170,90,6],[1900,2100,200,112,3]], mesas:[[640,780,190,104,5,70],[2300,1750,150,84,8,58],[1380,1930,170,92,2,62]], crops:[], tiles:0,
    marks:[['escora',420,1330],['escora',1180,1370],['escora',1900,1400],['escora',2280,1290],['vagonete',760,1330],['vagonete',1560,1500],['vagonete',2200,1430],['cristalg',1240,560],['cristalg',1770,570],['cristalro',480,1000],['cristalro',980,1120],['cristalro',1760,1180],['cristalro',2400,980],['cristalro',1150,1850],['cristalro',2130,1960],['cristalro',700,1960],['lampiao',300,1260],['lampiao',900,1290],['lampiao',1480,1280],['lampiao',2060,1270],['lampiao',980,1960],['lampiao',1330,900],['lampiao',1670,900],['placa',260,1440],['barril',1220,1470],['caixote',1260,1490]],
    scatter:[['cristalro',44],['pedramina',90],['cogulampada',16],['cogumelinho',50],['capimruina',90],['vagonete',4],['escora',3]], ring:['pedramina','cristalro','pedramina'], crit:{vagalume:26,corvo:0}, amb:'brilho', shafts:2,
    tocas:[['toupeira',420,1560,6,230],['toupeira',640,2190,5,220],['morcego',1180,1660,5,240],['morcego',980,960,5,230],['caracol',1700,1750,5,220],['caracol',2250,1000,5,220],['morcego',2330,2150,5,230]] },
  caldeira:{ w:2700, tex:'pedra', pal:['#4a2c3a','#5f3844','#7a4a50','#9c6a64'], tuft:['#8a3a30','#b0522f','#e08a4a'], path:'#b08a7a', agua:['#e0401c','#ffb03a','#3a1f2a'], bounds:[130,330,2590,2540], arena:'ruinas', wall:{y:250,h:150,col:'#5a3440',fall:1350}, boss:[1350,760], tint:['#ffb08a','#4a1024'], lado:[700,2470],
    roads:[{w:56,pts:[[-10,1500],[230,1490],[560,1560],[900,1430],[1260,1500],[1560,1420],[1900,1560],[2250,1450],[2420,1200]]},{w:42,pts:[[560,1560],[640,1900],[600,2200],[700,2480]]},{w:46,pts:[[1260,1500],[1300,1250],[1350,1050],[1350,900]],paved:1}],
    streams:[], lakes:[[480,900,200,116,5],[1000,2050,210,120,3],[2150,860,190,108,7],[1780,2060,170,96,4]], lava:1, mesas:[[860,820,130,74,2,60],[2380,1850,160,88,6,66],[1650,1090,120,66,9,52]], crops:[],
    marks:[['panelona',1080,560],['panelona',1640,560],['fogareiro',1180,900],['fogareiro',1520,900],['fogareiro',1180,640],['fogareiro',1530,640],['fogareiro',420,1420],['fogareiro',1000,1350],['fogareiro',1780,1400],['fogareiro',2160,1580],['pimenteira',700,1480],['pimenteira',1450,1630],['pimenteira',2060,1350],['talheres',800,1250],['talheres',2000,1780],['placa',260,1590],['bau',1700,700]],
    scatter:[['rochalava',86],['pimenteira',46],['arvoreseca',22],['capimruina',110],['fogareiro',7],['talheres',5]], ring:['rochalava','rochalava','arvoreseca'], crit:{corvo:4}, amb:'brasa',
    tocas:[['pimenta',420,1780,5,230],['pimenta',850,1720,5,230],['pipoca',1400,1860,5,230],['pipoca',700,1200,5,220],['salamandra',2080,1330,5,230],['salamandra',2280,2150,5,230],['pimenta',1420,2280,5,220]] } };
