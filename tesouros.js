// ===== Tesouros: armas novas, linhas alternativas, itens únicos e conjuntos =====
Object.assign(SLOTS, { mao:'Mão esquerda', anel:'Anel' });
Object.assign(WEAPONS, {
  lanca:{n:'Lança',names:['Vassoura Afiada','Lança de Bambu','Arpão','Ponteiro de Torre','Lança de Cristal'],range:86},
  frigideira:{n:'Frigideira',names:['Frigideira da Vovó','Caçarola de Ferro','Concha de Sopa Real','Panela de Pressão','Tacho Congelado'],range:56},
  baralho:{n:'Baralho',names:['Cartas de Papelão','Baralho de Folhas','Baralho Molhado','Baralho de Corda','Baralho de Cristal'],range:200} });
const AT = [14,34,62,100,150], DF = [2,5,9,14,20], rd = Math.round;
// Linhas: cada família tem um item por faixa de nível e uma personalidade. img: linha que empresta o desenho; hue: giro de cor
const LINHAS = {
  lanca:{slot:'arma',w:'lanca',b:t=>({atk:rd(AT[t]*1.02),critD:5+t*3,hit:2+t})}, frigideira:{slot:'arma',w:'frigideira',b:t=>({atk:rd(AT[t]*.95),matk:rd(AT[t]*.3),p_stun:3+t,hpP:t})},
  baralho:{slot:'arma',w:'baralho',b:t=>({atk:rd(AT[t]*.92),crit:2+t,luk:1+t})},
  espadaB:{slot:'arma',w:'espada',hue:35,l:'pesada',n:['Facão de Mato','Espadão de Carvalho','Âncora Partida','Pêndulo Cortante','Serra de Gelo'],b:t=>({atk:rd(AT[t]*1.32),aspdP:-10,critD:4+t*3})},
  cajadoB:{slot:'arma',w:'cajado',hue:150,l:'veloz',n:['Varinha de Sorvete','Ramo Florido','Tridente de Coral','Diapasão','Pirulito Glacial'],b:t=>({matk:rd(AT[t]*.9),castP:6+t*2,cdP:2+t*1.5})},
  arcoB:{slot:'arma',w:'arco',hue:200,l:'certeira',n:['Estilingue','Arco de Cipó','Arpão de Corda','Besta de Mola','Arco de Estalactite'],b:t=>({atk:rd(AT[t]*.86),crit:4+t*2,critD:6+t*4})},
  adagaB:{slot:'arma',w:'adaga',hue:260,l:'maldosa',n:['Tesoura de Costura','Ferrão','Abridor de Ostra','Chave de Fenda','Garfo de Gelo'],b:t=>({atk:rd(AT[t]*.8),crit:3+t*1.5,malP:8+t*6,p_poison:3+t*2})},
  macaB:{slot:'arma',w:'maca',hue:90,l:'robusta',n:['Colher de Pau','Marreta de Toco','Remo Quebrado','Bigorna de Bolso','Picolé Gigante'],b:t=>({atk:rd(AT[t]*.92),matk:rd(AT[t]*.78),hpP:3+t*2,p_stun:2+t})},
  cabecaB:{slot:'cabeca',hue:180,l:'ofensiva',n:['Faixa de Treino','Chapéu de Espantalho','Tapa-olho Rachado','Monóculo de Precisão','Tiara de Gelo'],b:t=>({def:rd(DF[t]*.5),crit:1+t,atkP:1+t*1.5,matkP:1+t*1.5})},
  corpoB:{slot:'corpo',hue:120,l:'leve',n:['Camisa Remendada','Túnica de Pétalas','Colete Salva-vidas','Casaco de Engrenagens','Casaco de Raposa'],b:t=>({def:rd([5,11,20,31,45][t]*.55),flee:4+t*4,aspdP:2+t*1.5,castP:2+t*2})},
  capaB:{slot:'capa',hue:210,l:'mística',n:['Cortina Velha','Manto de Esporos','Vela de Navio','Manto do Ponteiro','Cachecol Infinito'],b:t=>({def:[1,2,4,6,9][t],cdP:1+t*1.5,spP:3+t*2,zonaP:3+t*3})},
  botasB:{slot:'botas',hue:240,l:'pesada',n:['Galochas','Botas de Raiz','Pés de Pato','Botas de Chumbo','Patins de Gelo'],b:t=>({def:[3,7,11,17,25][t],hpP:2+t*1.5,ten:1+t})},
  amuletoB:{slot:'amuleto',hue:140,l:'de comando',n:['Apito de Barro','Semente Falante','Búzio Cantor','Metrônomo','Sino de Neve'],b:t=>({car:2+t*2,sab:1+t,ajudP:3+t*3})},
  anel:{slot:'anel',l:'de força',n:['Anel de Lata','Anel de Capim','Anel de Coral','Anel de Corda','Anel de Cristal'],b:t=>({atkP:1+t*1.25,critD:3+t*3})},
  anelB:{slot:'anel',hue:200,l:'de magia',n:['Anel de Botão','Anel de Esporo','Anel de Madrepérola','Anel de Tinta','Anel de Neblina'],b:t=>({matkP:1+t*1.25,castP:2+t})},
  anelC:{slot:'anel',hue:90,l:'de fôlego',n:['Anel de Miolo de Pão','Anel de Casca','Anel de Marfim','Anel de Rolamento','Anel de Urso Polar'],b:t=>({hpP:1+t*1.5,ten:1+t,regen:6+t*5})},
  escudo:{slot:'mao',l:'escudo',n:['Tampa de Barril','Escudo de Casca','Escudo de Concha','Escudo de Mostrador','Escudo de Geleira'],b:t=>({def:[4,9,15,23,33][t],res:1+t*.75,escP:4+t*4})},
  livro:{slot:'mao',l:'livro',n:['Caderno de Contas','Herbário','Diário de Bordo','Manual do Relojoeiro','Atlas das Nuvens'],b:t=>({matk:rd(AT[t]*.16),spP:3+t*2,malP:4+t*4})},
  aljava:{slot:'mao',l:'aljava',n:['Saco de Gravetos','Aljava de Couro','Aljava de Rede','Aljava de Molas','Aljava de Estalactites'],b:t=>({atk:rd(AT[t]*.16),crit:1+t*.75,hit:3+t*3})},
  lampiao:{slot:'mao',l:'lampião',n:['Vela no Pires','Lampião de Vaga-lumes','Farol de Mão','Lamparina a Vapor','Lanterna da Aurora'],b:t=>({ajudP:4+t*4,zonaP:4+t*3,sab:1+t})} };
const limpaB = b => { for (const k in b) b[k]=rd(b[k]*10)/10; return b; };
for (const [f,L] of Object.entries(LINHAS)) (L.n||WEAPONS[L.w].names).forEach((n,t)=>{ ITEMS[f+t]={ id:f+t, n, slot:L.slot, ...(L.w?{w:L.w}:{}), t, b:limpaB(L.b(t)), l:L.l, fam:f, hue:L.hue, img:f.endsWith('B')||f.endsWith('C')?f.slice(0,-1)+t:f+t, price:rd(TIER_PRICE[t]*(L.slot==='arma'?1:.7)) }; });
// Linhas por parte do corpo, para a loja e para o que cai dos monstros
const POOL = {}; for (const s in SLOTS) POOL[s]=s==='arma'?Object.keys(WEAPONS).concat(Object.keys(LINHAS).filter(f=>f.endsWith('B')&&LINHAS[f].slot==='arma')):(ARMORS[s]?[s]:[]).concat(Object.keys(LINHAS).filter(f=>LINHAS[f].slot===s));

// ----- Itens únicos: fam empresta os atributos-base, que crescem com o seu nível. O efeito é o que importa -----
const unico = (id,n,fam,de,tx,fl,x={}) => { const I=ITEMS[fam+0]; ITEMS[id]={ id, n, slot:I.slot, ...(I.w?{w:I.w}:{}), t:x.t||0, fam, de, tx, fl, uni:1, b:x.b||{}, cor:x.cor, price:6000, img:fam+(x.v??2), hue:x.hue??0, des:x.des }; };
unico('trevo5','Trevo de Cinco Folhas','amuleto','trevinho','1 em cada 4 críticos sai com o dano dobrado','O quinto é o que dá azar para os outros.',{des:1});
unico('pantufas','Pantufas Fofas','botas','trevinho','Parado há 1 segundo, você causa +25% de dano','Ninguém nunca perdeu uma luta de pantufas. Ninguém tentou.',{des:1});
unico('penico','Penico de Batalha','cabeca','joanete','15% dos golpes que você receberia só fazem barulho','Foi lavado. Quase com certeza.',{des:1});
unico('aneljoaninha','Anel da Joaninha','anel','joanete','Uma joaninha luta sempre ao seu lado, sem contar no limite de ajudantes','Ela aceitou o pedido.',{hue:330,v:1});
unico('facapao','Faca de Pão','adaga','nabo','Sangramento acumula até 8 vezes, em vez de 5','Corta casca, miolo e coragem.',{v:0,hue:20});
unico('tamancos','Tamancos Barulhentos','botas','nabo','Andando, cada passo forte solta uma onda de 60% em volta de você','O vizinho de baixo mandou um recado.',{v:0,hue:300});
unico('coroanabo','Coroa do Rei Nabão','cabeca','reinabo','Um Nabo Bravo leal luta sempre ao seu lado, sem contar no limite','Herança legítima. Quem herdou foi você.',{des:1});
unico('rolovovo','Rolo da Vovó','maca','reinabo','Derrubar um inimigo atordoado cura 5% da vida e pode soltar uma poção','Abre massa e abre cabeça.',{v:0});
unico('anelnuvem','Anel de Bolor','anelB','cogumim','Quem cai envenenado deixa uma nuvem tóxica de 60% a cada meio segundo','Não lamba.',{v:1,hue:60});
unico('chapeufesta','Chapéu de Festa','cabeca','cogumim','Derrubar um inimigo tem 30% de chance de soltar confete: 180% em área','A festa acaba quando acabam os convidados.',{des:1});
unico('casacoourico','Casaco de Ouriço','corpo','pinha','Quem acerta você leva 140% de dano','Abraços por sua conta e risco.',{v:1,hue:340});
unico('estilingue','Estilingue de Elite','arco','pinha','Todo tiro básico quica em outro inimigo com 60% da força','Dez anos quebrando vidraça.',{v:0,hue:90});
unico('lanternaviva','Lanterna do Vaga-lume','lampiao','lanterna','Um vaga-lanterna luta sempre ao seu lado, sem contar no limite','Ele acende quando você acerta.',{v:1});
unico('espeto','Espeto de Churrasco','lanca','lanterna','Acertar quem está queimando cura 1,2% da vida','Ao ponto, por favor.',{v:2,hue:330});
unico('veumicelia','Véu da Micélia','capa','micelia','Queimadura, veneno, lentidão, sangramento e marca duram 60% mais','Ela deixou cair. De propósito.',{v:1,hue:220});
unico('cajadosono','Cajado Dorminhoco','cajado','micelia','A cada 5 habilidades, todos em volta do alvo dormem por 1,5s','Ele também dorme em serviço.',{v:1,hue:230});
unico('buleira','Bule Furioso','frigideira','bule','+25% de dano em quem está queimando. Seus golpes têm 12% de chance de queimar','Ferve por qualquer coisa.',{v:1,hue:180});
unico('escudoporc','Escudo de Porcelana','escudo','bule','Quando seu escudo se quebra, os cacos causam 300% em volta','É da louça boa. Era.',{v:2,hue:0});
unico('guardachuva','Guarda-chuva da Medusa','cajado','sombrinha','Cada reação cura 3% da vida e devolve 3% da mana','Funciona ao contrário: quem se molha são os outros.',{des:1});
unico('galochas','Galochas de Poça','botasB','sombrinha','Rolar deixa uma poça que causa 70% e lentidão','Pular na poça é obrigatório.',{v:0,hue:200});
unico('bexiga','Bexiga de Baiacu','amuleto','baiacu','Abaixo de 40% da vida, você estoura: 350% em volta e 1s sem levar dano. A cada 15s','Não aperte.',{des:1});
unico('anelespinho','Anel Espinhoso','anel','baiacu','Críticos têm 40% de chance de causar sangramento','Machuca dos dois lados.',{v:2,hue:20});
unico('capacapitao','Capa do Capitão','capa','casco','Apanhar dá um escudo de 4% da vida. No máximo uma vez por segundo','Cheira a sal e a teimosia.',{v:2,hue:0});
unico('ancora','Âncora de Bolso','espadaB','casco','O terceiro ataque puxa os inimigos próximos e causa +60%','Bolso grande.',{v:2});
unico('anelengrenagem','Anel de Engrenagem','anel','engrenato','Cada habilidade usada dá +5% de dano por 6s, até 5 vezes','Começa devagar. Depois não para.',{v:3});
unico('chaveinglesa','Chave Inglesa','macaB','engrenato','Seus ajudantes atacam 50% mais rápido','Resolve qualquer conversa.',{des:1});
unico('grimorio','Grimório Rabugento','livro','livro','O livro resmunga sozinho: a cada 3s causa 220% de Sombra em um inimigo','Já leu você inteiro e não gostou.',{v:3});
unico('oculosvovo','Óculos da Vovó','cabecaB','livro','+22% de dano em inimigos distantes','Enxerga até quem não comeu direito.',{des:1});
unico('lencolfant','Lençol do Fantasma','capa','lencol','Depois de rolar, seu próximo golpe é crítico e causa +50%','Tem dois furos. Um é seu.',{v:4,hue:0});
unico('baralhoassomb','Baralho Assombrado','baralho','lencol','A cada 7 acertos, o seguinte causa 377% do dano','Falta uma carta. Ela acha você.',{v:1,hue:260});
unico('relogioparado','Relógio Parado','amuleto','cuco','Recargas 25% mais curtas, mas habilidades gastam 50% mais mana','Está certo duas vezes por dia. Você, sempre.',{v:3});
unico('despertador','Despertador do Cuco','escudo','cuco','A cada 14s em luta, toca: atordoa todos por perto por 1,5s','Soneca não é uma opção.',{des:1});
unico('cachecolveloz','Cachecol Veloz','capaB','pinguim','Cada 1% de velocidade de movimento a mais dá +0,6% de dano','Tricotado em plena corrida.',{v:4,hue:120,b:{spd:8}});
unico('cupido','Arco do Cupido','arco','pinguim','Críticos marcam o alvo por 5s. Derrubar marcados cura 3% da vida','Amor à primeira flechada.',{v:4,hue:40});
unico('arrependida','Adaga do Arrependimento','adaga','raposa','+0,8% de dano para cada 1% de vida que falta em você','Você vai se arrepender. Ela também.',{v:2,hue:0});
unico('botasraposa','Botas da Raposa','botas','raposa','Rolar recarrega 40% mais rápido','Nunca estiveram no mesmo lugar duas vezes.',{v:4,hue:170});
unico('caramelo','Coração de Caramelo','amuleto','sorvete','Beber poção dá um escudo de 20% da vida','Mole por dentro. Por fora também.',{des:1});
unico('armaduralata','Armadura de Lata','corpo','sorvete','Defesa +60%, mas você não esquiva mais de golpes comuns','Conserva quem está dentro.',{v:3,hue:180});
unico('fazdeconta','Cetro do Faz de Conta','cajado','algodao','Suas magias viram sempre o elemento a que o alvo é fraco','Você decide o que é de verdade.',{v:4,hue:290});
unico('algodaodoce','Algodão-doce Eterno','anelB','algodao','Reações causam o dobro do dano e podem acontecer com metade do intervalo','Nunca acaba. O dentista mandou avisar.',{v:4,hue:100});
// Áreas paralelas: um por monstro comum, dois por chefe
unico('cartabomba','Bolsa de Carteira','amuleto','abelha','Derrubar um inimigo manda uma carta que causa 160% em outro por perto','Entrega expressa. Recibo não incluso.',{des:1});
unico('casuloseda','Casulo de Seda','capa','lagarta','Abaixo de 40% da vida, você recupera 2% da vida por segundo','Todo mundo precisa se enrolar às vezes.',{v:1,hue:20});
unico('anelnocaute','Anel de Nocaute','anel','pera','O terceiro ataque da sequência tem 40% de chance de atordoar por 1s','Conte até dez. Eles não vão ouvir.',{v:0,hue:60});
unico('ferraoreal','Ferrão Real','lanca','melina','+28% de dano em quem está lento ou envenenado','Assinado, selado e enfiado.',{v:1,hue:30});
unico('favo','Coroa de Favo','cabeca','melina','Uma Abelha Carteira luta sempre ao seu lado e ferroa muito rápido, sem contar no limite','Pesa pouco. Gruda bastante.',{des:1});
unico('sapatosapo','Sapatos de Sapo','botas','sapo','Rolar termina com um pisão que causa 170% em volta','Molhados por opção.',{v:0,hue:100});
unico('violino','Arco de Violino','arco','pernilongo','Todo dano seu cura 3% do que causou, até 1% da vida por golpe','Toca uma nota só. Bem no seu ouvido.',{des:1});
unico('escudoplanta','Escudo Guloso','escudo','carnivora','Quem acerta você fica envenenado e lento por 3s','Regue com cuidado e à distância.',{v:1,hue:300});
unico('robebarao','Robe do Barão','corpo','jacare','Parado há 1 segundo, você recebe 25% menos dano','Traje completo para não fazer nada.',{v:1,hue:220});
unico('bengala','Bengala do Barão','maca','jacare','+45% de dano em inimigos com menos de 35% da vida','Bate com educação.',{v:3,hue:80});
unico('maracas','Maracas do Cacto','macaB','cacto','A cada 10 acertos, solta espinhos que causam 200% em volta','Impossível ficar parado.',{des:1});
unico('carapaca','Carapaça de Biscoito','corpo','tatu','A cada 12s, o primeiro golpe que acertaria você não causa dano','Crocante por fora. Você por dentro.',{v:2,hue:20});
unico('ferraocravo','Ferrão de Cravo','adaga','escorpiao','Acertar quem está queimando e envenenado consome os dois e explode: 330% em área','Aroma forte. Efeito também.',{v:2,hue:350});
unico('mascarafarao','Máscara do Faraó','cabeca','farao','Cada inimigo derrubado dá +1% de dano, até +40%. Zera ao cair ou mudar de mapa','Olha nos olhos dela. Ela gosta.',{des:1});
unico('ampulheta','Ampulheta de Canela','amuleto','farao','Uma vez a cada 90s, em vez de cair você volta com 40% da vida','Vire antes de usar.',{des:1});
unico('capacetemina','Capacete de Mina','cabeca','toupeira','+60% de avelãs e o triplo de minérios dos monstros','A lâmpada só acende para dinheiro.',{des:1});
unico('lustre','Lustre de Bolso','lampiao','morcego','A cada 3s em luta, um raio cai em até 3 inimigos e causa 130%','Combina com qualquer caverna.',{des:1});
unico('anelgeodo','Anel de Geodo','anelB','caracol','Cada 100 de mana que você gasta vira um escudo de 6% da vida','Feio por fora, rico por dentro.',{v:4,hue:300});
unico('broca','Broca Giratória','espadaB','minhocao','Cada acerto seguido no mesmo alvo causa +3%, até +45%','Insistir é uma técnica.',{v:3,hue:340});
unico('mantopedra','Manto de Pedra','capa','minhocao','A cada 10 de defesa, +1% de dano, até +35%','Usou três pessoas para vestir.',{v:3,hue:40});
unico('molho','Anel do Molho Forte','anel','pimenta','A queimadura que você causa machuca 2,5 vezes mais','Uma gota. Uma.',{v:2,hue:340});
unico('baldepipoca','Balde de Pipoca','aljava','pipoca','Críticos têm 25% de chance de estourar uma pipoca: 150% em área','Mastigue só depois do filme.',{des:1});
unico('botasbrasa','Botas de Brasa','botas','salamandra','Andar em luta deixa fogo no chão, que causa 60% a cada meio segundo','Não pare. Sério.',{v:3,hue:330});
unico('avental','Avental do Mestre','corpo','caldeirao','Poções recuperam o dobro e a espera entre elas cai pela metade','Beije o cozinheiro por sua conta.',{des:1});
unico('conchamestre','Concha do Mestre','frigideira','caldeirao','A cada 8s, sua próxima habilidade de dano se repete com 60% da força','Repete, que tem bastante.',{v:2,hue:350});
unico('espadapau','Espada de Pau','espada','','Seus golpes nunca são críticos, mas causam +35%','Simples assim.',{v:0});
unico('retalhos','Casaco de Retalhos','corpoB','','Cada peça que não é única nem de conjunto dá +1 em todos os atributos. A partir do nível 30, +2','Nada combina. É esse o segredo.',{v:0,hue:60});
unico('moeda2','Moeda de Dois Lados','anel','','Alterna a cada 8s: +40% de dano, depois 40% menos dano recebido','Cara, você bate. Coroa, você aguenta.',{des:1});
unico('solitario','Anel Solitário','anelC','','+30% de dano se o espaço do amuleto estiver vazio','É ciumento.',{v:4,hue:300});
unico('ponteirogigante','Ponteiro das Horas','lanca','','A cada 12s, sua próxima habilidade não gasta mana nem tem recarga','Sempre chega na hora.',{v:3,hue:0});

// ----- Conjuntos: 2 peças ligam o primeiro bônus, 3 ligam o segundo -----
const CONJ = {};
const conj = (id,n,mapa,b2,t3,P3) => { CONJ[id]={ id, n, mapa, b2, t3, p:P3.map(([nm,fam,v],i)=>{ const k='c_'+id+i, I=ITEMS[fam+0]; ITEMS[k]={ id:k, n:nm, slot:I.slot, t:0, fam, b:{}, conj:id, de:mapa, price:5000, img:fam+(v??2), hue:CONJ_HUE[id] }; return k; }) }; };
const CONJ_HUE = { horta:80, micelio:280, porc:190, reloj:30, neve:150, circo:320, assomb:240, correio:40, serenata:130, deserto:20, mina:260, cozinha:340 };
conj('horta','Jardineiro da Vila','campos',{hpP:10,regen:40},'Derrubar um inimigo cura 4% da vida e dá +12% de dano por 6s',[['Chapéu de Jardineiro','cabeca',1],['Macacão de Horta','corpo',1],['Botas de Adubo','botas',1]]);
conj('micelio','Corte da Micélia','bosque',{malP:30},'Queimadura, veneno, lentidão, sangramento e marca também passam para o inimigo mais próximo',[['Capa de Renda','capa',1],['Anel de Raiz','anelB',1],['Broche de Esporo','amuleto',1]]);
conj('porc','Jogo de Porcelana','costa',{escP:25,def:20},'Com escudo ativo, +18% de dano e 10% menos dano recebido',[['Prato Fundo','escudo',2],['Avental de Azulejo','corpo',2],['Xícara Virada','cabeca',2]]);
conj('reloj','Turno do Relojoeiro','ruinas',{cdP:10,castP:8},'A cada 5 habilidades, a quinta se repete com metade da força',[['Manual de Bolso','livro',3],['Anel de Ponteiro','anel',3],['Botas de Corda','botas',3]]);
conj('neve','Guarda-roupa de Inverno','pico',{e_agua:20,p_slow:8},'+18% de dano em lentos. Quem cai lento se estilhaça: 150% em volta',[['Manto de Granizo','capa',4],['Botas de Nevasca','botas',4],['Gorro com Pompom','cabeca',4]]);
conj('circo','Grande Circo','',{ajudP:30,car:4},'Mais um ajudante ao mesmo tempo, e eles ficam 50% mais tempo',[['Cartola do Mestre','cabeca',3],['Fraque Listrado','corpo',2],['Lampião de Picadeiro','lampiao',1]]);
conj('assomb','Enxoval Assombrado','ruinas',{leech:3,e_sombra:15},'Derrubar um inimigo chama um lençol que luta por 8s',[['Fronha Rasgada','capa',4],['Anel de Vela','anel',1],['Chave do Porão','amuleto',3]]);
conj('correio','Correio do Pomar','pomar',{spd:6,dropP:12},'Derrubar um inimigo adianta todas as recargas em 0,6s',[['Quepe de Carteiro','cabeca',1],['Botas de Entrega','botas',1],['Anel de Lacre','anel',1]]);
conj('serenata','Traje de Serenata','brejo',{zonaP:15,regen:40},'+7% de dano para cada mal diferente no alvo',[['Casaca do Brejo','corpo',2],['Capa de Neblina','capa',2],['Caderno de Partituras','livro',2]]);
conj('deserto','Tesouro do Deserto','dunas',{crit:4,critD:25},'Críticos têm 25% de chance de acertar de novo com metade da força',[['Turbante de Canela','cabeca',3],['Sandálias de Areia','botas',3],['Amuleto de Escaravelho','amuleto',3]]);
conj('mina','Turno da Mina','minas',{def:25,hpP:8},'Cada inimigo por perto reduz em 4% o dano recebido, até 20%, e dá +3% de dano',[['Colete de Rocha','corpo',3],['Botas de Trilho','botasB',3],['Lamparina de Escavação','lampiao',3]]);
conj('cozinha','Brigada da Cozinha','caldeira',{e_fogo:20,atkP:5,matkP:5},'Quem cai queimando explode: 200% em volta e espalha a queimadura',[['Dólmã de Couro','corpo',4],['Chapéu de Mestre-cuca','cabeca',4],['Luva Térmica','anel',4]]);
const UNICOS = Object.values(ITEMS).filter(i=>i.uni).map(i=>i.id);

// Mais variedade no que a raridade sorteia. [mínimo, máximo] no nível de equipamento mais alto
Object.assign(AFIXOS.arma,{malP:[8,24],zonaP:[8,22],ajudP:[8,24],reaP:[10,30],e_fogo:[6,14],e_agua:[6,14],e_terra:[6,14],e_vento:[6,14],e_sagrado:[6,14],e_sombra:[6,14],p_burn:[4,10],p_slow:[4,10],p_poison:[4,10]});
Object.assign(AFIXOS.resto,{car:[2,6],sab:[2,6],ten:[2,6],escP:[6,18],auraP:[5,15],malP:[5,14],zonaP:[5,14],ajudP:[5,14],res:[1,4],castP:[3,8],critD:[5,14]});

// ----- Regras dos itens -----
const faixa = lv => { let t=0; TIER_LV.forEach((l,i)=>{ if (lv>=l) t=i; }); return t; };
const tenho = id => !!D.fx&&D.fx.has(id);
// Únicos e conjuntos usam os atributos-base da faixa do herói; os outros, os próprios
const baseItem = I => I.uni||I.conj ? mergeB({...(ITEMS[I.fam+faixa(S.lv)].b)},I.b) : I.b;
function lePecas() { const fx=new Set(), L=Object.keys(S.eq).map(eqItem).filter(Boolean).map(i=>ITEMS[i.id]), cj={}, extra=[]; for (const I of L) { if (I.uni) fx.add(I.id); if (I.conj) cj[I.conj]=(cj[I.conj]||0)+1; }
  for (const [c,n] of Object.entries(cj)) { if (n>1) extra.push(['Conjunto '+CONJ[c].n,CONJ[c].b2]); if (n>2) fx.add(c+'3'); } for (const k in DONS) { const d=domDe(k); if (d) fx.add(d[0]); }
  if (fx.has('retalhos')) { const n=L.filter(I=>!I.uni&&!I.conj).length; if (n) extra.push(['Casaco de Retalhos',{all:(S.lv<30?1:2)*n}]); }
  if (fx.has('armaduralata')) extra.push(['Armadura de Lata',{defP:60}]); if (fx.has('relogioparado')) extra.push(['Relógio Parado',{cdP:25}]); return {fx,cj,extra}; }
// Sorteio de um item especial ao derrubar. Quanto mais derrotas sem ele, mais perto da garantia
const chanceU = T => T.boss?{p:.08,max:25}:{p:.0014,max:900};
function sorteiaTesouro(T,L) { const f=L*(1+S.dif*.03)*(tenho('bolsofurado')?1.5:1), {p,max}=chanceU(T), out=[];
  for (const id of UNICOS) { const I=ITEMS[id]; if (I.de===T.id) { const k='u_'+id, n=S.azar[k]=(S.azar[k]||0)+1; if (Math.random()<p*f||n>=max) { S.azar[k]=0; out.push(id); } } }
  if (Math.random()<(T.boss?.03:.0003)*f) out.push(pick(UNICOS.filter(i=>!ITEMS[i].de)));
  if (Math.random()<(T.boss?.16:.0018)*f) { const c=Object.values(CONJ).filter(c=>c.mapa===map.id||!c.mapa); if (c.length) { const falta=c.flatMap(q=>q.p).filter(i=>!S.inv.some(q=>q.id===i)); out.push(pick(falta.length&&Math.random()<.7?falta:c.flatMap(q=>q.p))); } }
  return out.map(novoTesouro); }
const novoTesouro = id => { const it=makeEq(id,ITEMS[id].slot==='arma'?2:1), t=faixa(S.lv); it.q=2; it.xt=t; it.x=sorteiaBonus(ITEMS[id].slot,t,2); return it; };
const especial = I => I.uni||I.conj;

// ----- Efeitos em luta -----
const matkOuAtk = () => ({mag:D.matk>D.atk});
const FIXOS = { aneljoaninha:['joanete','terra',{m:70,cad:1.1,rg:46}], coroanabo:['nabo','terra',{m:95,cad:1.3,rg:48}], lanternaviva:['lanterna','fogo',{m:85,cad:1.2,rg:230,tiro:1}], favo:['abelha','vento',{m:48,cad:.55,rg:46}] };
function tesouroForca(m,o,el) { let k=1+grau(m.T.id)*.04, c=0; const st=m.st, s=o.s||{}, b=D.b;
  k*=1+(b['e_'+el]||0)/100; if (s.t==='ground') k*=D.zona;
  if (tenho('espadapau')) { k*=1.35; c-=999; } if (tenho('pantufas')&&P.parado>1) k*=1.25; if (tenho('buleira')&&st.burn>0) k*=1.25; if (tenho('oculosvovo')&&dist(m,P)>140) k*=1.22;
  if (tenho('cachecolveloz')) k*=1+Math.max(0,b.spd||0)*.006; if (tenho('arrependida')) k*=1+.8*(1-P.hp/D.hpM); if (tenho('solitario')&&!S.eq.amuleto) k*=1.3; if (tenho('moeda2')&&time%16<8) k*=1.4; if (P.engT>time) k*=1+.05*P.eng;
  if (tenho('ferraoreal')&&(st.slow>0||st.poison>0)) k*=1.28; if (tenho('bengala')&&m.hp<m.T.hp*.35) k*=1.45; if (tenho('mascarafarao')) k*=1+Math.min(40,P.masc||0)*.01; if (tenho('mantopedra')) k*=1+Math.min(.35,D.def*.001); if (tenho('serenata3')) k*=1+.07*males(m).length; if (tenho('mina3')) k*=1+.03*pertoDe();
  if (tenho('broca')&&!o.re) { if (P.brocaM===m) P.brocaN=Math.min(15,(P.brocaN||0)+1); else { P.brocaM=m; P.brocaN=0; } k*=1+.03*P.brocaN; }
  if (tenho('neve3')&&st.slow>0) k*=1.18; if (tenho('porc3')&&P.esc>0) k*=1.18; if (P.hortaT>time) k*=1.12;
  if (tenho('vozdecomando')&&S.aura) k*=1.1; if (tenho('pocofundo')&&s.id&&P.sp>D.spM*.6) k*=1.14; if (tenho('longealcance')&&P.sozinho) k*=1.12; if (tenho('maopesada')&&o.basico&&o.heavy) k*=1.5; if (tenho('ancora')&&o.basico&&o.heavy) k*=1.6;
  if (tenho('primeirotiro')&&m.hp>=m.T.hp) c+=100; if (P.fantasma>time&&!o.quiet) { c+=100; k*=1.5; if (espera('fant',.05)) later(.04,()=>{ P.fantasma=0; }); }
  if (tenho('golpedesorte')&&Math.random()<.04) { k*=3; text(m.x,m.y-mobHeight(m)-14,'Sorte!','#ffe27a',true); }
  if (tenho('baralhoassomb')&&!o.quiet) { P.sete=(P.sete||0)+1; if (P.sete>7) { P.sete=0; k*=3.77; text(m.x,m.y-mobHeight(m)-14,'Sete!','#c9a2ff',true); } } return {k,c}; }
const pertoDe = () => { if (P.pertoT!==time) { P.pertoT=time; P.pertoN=Math.min(5,mobs.reduce((n,q)=>n+(q.hp>0&&dist(q,P)<150),0)); } return P.pertoN; };
const fracoA = el => ({...Object.fromEntries(Object.entries(BEATS).map(([a,d])=>[d,a])),sagrado:'sombra',sombra:'sagrado'})[el]||null;
function tesouroAcertar(m,o,el,crit,d) { if (o.al) return 0;
  if (crit&&tenho('anelespinho')&&Math.random()<.4) sangra(m); if (crit&&tenho('cupido')) marca(m,5); if (tenho('espeto')&&m.st.burn>0&&espera('espeto',.25)) heal(D.hpM*.012,true); if (tenho('buleira')&&Math.random()<.12) poeMal(m,'burn',4);
  if (tenho('violino')&&d>0) heal(Math.min(d*.03,D.hpM*.01),true);
  if (crit&&!o.re&&tenho('deserto3')&&Math.random()<.25) later(.12,()=>{ if (m.hp>0) bate(m,(o.mult||1)*.5,el); }); if (crit&&!o.re&&tenho('baldepipoca')&&Math.random()<.25&&espera('pip',.2)) { boom(m.x,m.y,80,'#fff3d3'); mobs.filter(q=>q.hp>0&&dist(q,m)<90).forEach(q=>bate(q,1.5,'fogo',{sx:m.x,sy:m.y,kb:90})); }
  if (tenho('ferraocravo')&&m.st.burn>0&&m.st.poison>0&&!o.re&&espera('cravo',.8)) { delete m.st.burn; delete m.st.poison; boom(m.x,m.y,110,'#c8d84a'); mobs.filter(q=>q.hp>0&&dist(q,m)<115).forEach(q=>bate(q,3.3,'fogo',{sx:m.x,sy:m.y,kb:120})); }
  if (tenho('maracas')&&!o.re&&(P.marac=(P.marac||0)+1)>=10) { P.marac=0; fx('ring',{x:P.x,y:P.y,r:140,w:12,col:'#8fd06a',d:.3}); spikes(P.x,P.y,80,8,'#8fd06a',24); mobs.filter(q=>q.hp>0&&dist(q,P)<145).forEach(q=>bate(q,2,'terra',{kb:110})); }
  if (o.basico) { if (tenho('maosrapidas')) adianta(.12); if (tenho('anelnocaute')&&o.heavy&&Math.random()<.4) atordoa(m,1); if (tenho('bracolongo')) { const q=vizinhos(m,95)[0]; if (q) bate(q,o.mult*.45,el,{kb:40}); }
    if (tenho('estilingue')&&D.wtype==='arco') { const q=vizinhos(m,190)[0]; if (q) shots.push({x:m.x,y:m.y-20,m:q,o:{mult:o.mult*.6,el,re:1,quiet:1},col:'#fff3d3',sp:620,vis:'flecha',tr:[]}); }
    if (tenho('ancora')&&o.heavy) { fx('ring',{x:P.x,y:P.y,r:130,w:12,col:'#9fd4ff',d:.3}); mobs.forEach(q=>{ if (q.hp>0&&!q.T.boss&&dist(q,P)<170) { q.x=lerp(q.x,P.x+P.face*34,.55); q.y=lerp(q.y,P.y,.55); collide(q,8); } }); } }
  return 0; }
function tesouroMatar(m) { const st=m.st;
  if (tenho('rolovovo')&&st.stun>0) { heal(D.hpM*.05,true); if (Math.random()<.18) drops.push({x:m.x,y:m.y,kind:'use',id:S.lv<14?'p1':S.lv<33?'p2':'p3',t:-.2}); }
  if (tenho('anelnuvem')&&st.poison>0&&espera('bolor',.3)) zones.push({x:m.x,y:m.y,r:80,o:{mult:.6*D.zona,...matkOuAtk(),el:'terra',sure:1,re:1,st:['poison',60,4]},s:{id:'bolor',t:'ground',el:'terra',r:80},l:1,col:'#a8d84a',t:0,d:3.5,tick:.2,V:{}});
  if (tenho('chapeufesta')&&Math.random()<.3) later(.1,()=>{ for (let i=0;i<4;i++) burst(m.x+rnd(-20,20),m.y-26,pick(['#ff8fc0','#ffe27a','#8fdcff','#b8e05a']),7,220,50); mobs.filter(q=>q.hp>0&&dist(q,m)<110).forEach(q=>bate(q,1.8,'neutro',{sx:m.x,sy:m.y,kb:120})); });
  if (tenho('cartabomba')) { const q=vizinhos(m,280)[0]; if (q&&shots.length<40) shots.push({x:m.x,y:m.y-24,m:q,o:{mult:1.6,...matkOuAtk(),el:'vento',re:1,quiet:1,sure:1},col:'#fff3d3',sp:520,vis:'orbe',tr:[]}); }
  if (tenho('mascarafarao')) P.masc=Math.min(40,(P.masc||0)+1); if (tenho('correio3')) adianta(.6);
  if (tenho('cozinha3')&&st.burn>0) { boom(m.x,m.y,110,'#ff8a3a'); vizinhos(m,115).forEach(q=>{ bate(q,2,'fogo',{sx:m.x,sy:m.y,kb:100}); poeMal(q,'burn',4); }); }
  if (tenho('cupido')&&st.marca>0) heal(D.hpM*.03,true); if (tenho('horta3')) { heal(D.hpM*.04,true); P.hortaT=time+6; }
  if (tenho('neve3')&&st.slow>0) { burst(m.x,m.y-20,'#e6f8ff',14,210,60); vizinhos(m,110).forEach(q=>bate(q,1.5,'agua',{sx:m.x,sy:m.y,kb:80})); }
  if (tenho('assomb3')&&aliados.filter(a=>a.trat==='assomb').length<3) chama('x_lencol',{t:'ally',vis:'lencol',seg:1,cad:1.2,rg:48,el:'sombra',m:110,ml:0},{mult:1.1,...matkOuAtk(),el:'sombra'},null,{fora:1,d:8,tag:'assomb'}); }
// Efeito que deixa a próxima habilidade de graça: vale mesmo sem mana
const vemGratis = () => (tenho('transbordo')&&(P.transb||0)>=5)||(tenho('ponteirogigante')&&!((P.esp.hora||0)>time));
// Todo mal que o herói causa passa por aqui: duração e contágio valem para todos
function poeMal(m,s,dur,re) { if (m.hp<=0) return; if (!re) dur*=durMal(s); m.st[s]=Math.max(m.st[s]||0,dur); if (re||s==='stun'||!tenho('micelio3')) return; const q=vizinhos(m,150).find(q=>!(q.st[s]>0)); if (!q) return; if (s==='sangue') q.sg=1; poeMal(q,s,dur*.8,1); }
// Para quem serve cada item de nicho
const NICHO = { aneljoaninha:'ajudante',coroanabo:'ajudante',lanternaviva:'ajudante',chaveinglesa:'ajudante',c_circo:'ajudante',facapao:'sangue',anelnuvem:'poison',espeto:'burn',buleira:'burn',rolovovo:'stun',veumicelia:'mal',c_micelio:'mal',escudoporc:'escudo',c_porc:'escudo',guardachuva:'reacao',algodaodoce:'reacao',c_neve:'slow',relogioparado:'recarga',favo:'ajudante',ferraoreal:'slow',ferraocravo:'burn',anelgeodo:'escudo',c_serenata:'mal',molho:'burn',c_cozinha:'burn' };
const SERVE = { ajudante:'ajudantes',sangue:'sangramento',poison:'veneno',burn:'queimadura',stun:'atordoamento',mal:'males',escudo:'escudos',reacao:'reações entre elementos',slow:'lentidão',recarga:'habilidades caras em recarga' };
function nicho(I) { const t=NICHO[I.conj?'c_'+I.conj:I.id]; if (!t) return ''; const M=['burn','poison','slow','sangue','marca'], E=new Set(classSkills().filter(i=>S.skills[i]).flatMap(i=>{ const e=etiquetas(i), el=skAtual(i).el; return [...e.cria,...(SK[i].t==='pas'?e.usa:[]),...(el==='fogo'||el==='vento'?['ar']:[])]; })), ok=t==='mal'?M.some(x=>E.has(x)):t==='reacao'?E.has('ar')&&M.some(x=>E.has(x)):t==='recarga'?null:t==='ajudante'&&I.id!=='chaveinglesa'&&I.uni?null:E.has(t); return `Bom com ${SERVE[t]}${ok==null?'':ok?'. Você já usa':'. Você ainda não usa'}`; }
function tesouroUsar(id,s) { let k=1; if (tenho('anelgeodo')) { P.geodo=(P.geodo||0)+spCost(id,S.skills[id]||1); while (P.geodo>=100) { P.geodo-=100; escudo(D.hpM*.06); } } if (tenho('anelengrenagem')) { P.eng=P.engT>time?Math.min(5,(P.eng||0)+1):1; P.engT=time+6; }
  if (tenho('transbordo')) { P.transb=(P.transb||0)+1; if (P.transb>5) { P.transb=0; if (s.t!=='ally') k*=1.4; P.sp=Math.min(D.spM,P.sp+spCost(id,S.skills[id]||1)); text(P.x,P.y-104,'Transbordo!','#9fd4ff',true); } }
  if (tenho('ponteirogigante')&&!((P.esp.hora||0)>time)) { P.esp.hora=time+12; P.gratis=1; P.sp=Math.min(D.spM,P.sp+spCost(id,S.skills[id]||1)); text(P.x,P.y-104,'Hora cheia!','#ffe27a',true); }
  if (tenho('cajadosono')) { P.sono=(P.sono||0)+1; if (P.sono>=5) { P.sono=0; const m=P.target; if (m) later(.2,()=>{ fx('ring',{x:m.x,y:m.y,r:125,w:14,col:'#c9b8ff',d:.4}); mobs.filter(q=>q.hp>0&&dist(q,m)<125).forEach(q=>atordoa(q,1.5)); }); } } return k; }
function quebrouEscudo() { if (!P.quebra||P.esc>0) return; P.quebra=0; const k=(tenho('escudoporc')?3:0)+(tenho('rancor')?2.2:0); if (!k||!espera('caco',1.5)) return; fx('ring',{x:P.x,y:P.y,r:140,w:18,col:'#ffffff',d:.4}); burst(P.x,P.y-24,'#ffffff',18,260,60); mobs.filter(q=>q.hp>0&&dist(q,P)<145).forEach(q=>bate(q,k,'neutro',{kb:160})); }
function tesouroApanhar(src,d) { if (tenho('casacoourico')&&src.hp>0) bate(src,1.4,'terra',{kb:70}); if (tenho('capacapitao')&&espera('capit',1)) escudo(D.hpM*.04); if (tenho('escudoplanta')&&src.hp>0&&src.T) { poeMal(src,'poison',3); poeMal(src,'slow',3); } P.ultPanc=time; }
function tesouroTempo(dt) { if (P.dead) return; const luta=mobs.some(m=>m.hp>0&&dist(m,P)<200&&(m.angry>0||P.target===m)); P.sozinho=!mobs.some(m=>m.hp>0&&dist(m,P)<72);
  if (P.esc>0) P.quebra=P.quebraTempo=1; quebrouEscudo();
  for (const id in FIXOS) if (tenho(id)&&map.id!=='vila'&&!aliados.some(a=>a.trat===id)&&espera('fx_'+id,2)) { const [vis,el,q]=FIXOS[id]; chama('x_'+id,{t:'ally',vis,seg:1,el,ml:0,...q},{mult:q.m/100*(1+S.lv*.012),...matkOuAtk(),el},null,{fora:1,fixo:1,d:9999,tag:id}); } 
  for (const a of [...aliados]) if (FIXOS[a.trat]&&!tenho(a.trat)) aliados.splice(aliados.indexOf(a),1);
  if (luta) { if (tenho('grimorio')&&espera('grim',3)) { const m=P.target&&P.target.hp>0?P.target:nearest(240,true); if (m) shots.push({x:P.x-P.face*18,y:P.y-52,m,o:{mult:2.2,...matkOuAtk(),el:'sombra',re:1,quiet:1,sure:1},col:'#9a78d8',sp:420,vis:'orbe',big:1,tr:[]}); }
    if (tenho('despertador')&&espera('desp',14)) { text(P.x,P.y-104,'TRIM!','#ffe27a',true); fx('ring',{x:P.x,y:P.y,r:190,w:18,col:'#ffe27a',d:.45}); SFX.el('sagrado'); mobs.filter(q=>q.hp>0&&dist(q,P)<190).forEach(q=>atordoa(q,1.5)); } }
  if (tenho('casuloseda')&&P.hp<D.hpM*.4&&espera('casulo',.5)) { heal(D.hpM*.01,true); rise(P.x,P.y-10,'#dff0b0',3,14,'dot'); }
  if (luta&&tenho('lustre')&&espera('lustre',3)) mobs.filter(q=>q.hp>0&&dist(q,P)<240).sort((a,b)=>dist(a,P)-dist(b,P)).slice(0,3).forEach((q,i)=>later(i*.08,()=>{ if (q.hp>0) { fx('pillar',{x:q.x,y:q.y,r:18,col:'#d9a5ff',d:.35}); bate(q,1.3,'sagrado'); } }));
  if (luta&&P.walk&&tenho('botasbrasa')&&espera('brasa',.6)) zones.push({x:P.x,y:P.y,r:46,o:{mult:.6*D.zona,...matkOuAtk(),el:'fogo',sure:1,re:1},s:{id:'brasa',t:'ground',el:'fogo',r:46},l:1,col:'#ff8a3a',t:0,d:2.2,tick:.2,V:{}});
  if (tenho('tamancos')&&P.walk&&map.id!=='vila'&&mobs.some(q=>q.hp>0&&dist(q,P)<105)&&espera('taman',.55)) { groundHit(P.x,P.y,34); fx('ring',{x:P.x,y:P.y,r:90,w:8,col:'#e8c98f',d:.25}); mobs.filter(q=>q.hp>0&&dist(q,P)<95).forEach(q=>bate(q,.6,'terra')); }
  if (tenho('bexiga')&&P.hp<D.hpM*.4&&espera('bex',15)) { P.inv=1; boom(P.x,P.y,130,'#f2b83c'); fx('ring',{x:P.x,y:P.y,r:165,w:18,col:'#ffe27a',d:.4}); mobs.filter(q=>q.hp>0&&dist(q,P)<165).forEach(q=>bate(q,3.5,'vento',{kb:260})); }
  if (tenho('segundofolego')&&P.hp<D.hpM*.25&&espera('folego',60)) { heal(D.hpM*.35); text(P.x,P.y-104,'Segundo fôlego!','#8ff0a0',true); }
  if (tenho('cascagrossa')&&!(P.esc>0)&&time-(P.ultPanc||-9)>6&&espera('cg',6)) escudo(D.hpM*.12); }
const tesouroRes = () => (tenho('moeda2')&&time%16>=8?40:0)+(tenho('porc3')&&P.esc>0?10:0)+(tenho('robebarao')&&P.parado>1?25:0)+(tenho('mina3')?4*pertoDe():0);
function rolou() { if (tem('rebobinar')) adianta(.35*tem('rebobinar')); if (tenho('lencolfant')) P.fantasma=time+3; if (tenho('sapatosapo')) later(.25,()=>{ if (P.dead) return; groundHit(P.x,P.y,70); fx('ring',{x:P.x,y:P.y,r:105,w:12,col:'#a8e08a',d:.3}); mobs.filter(q=>q.hp>0&&dist(q,P)<110).forEach(q=>bate(q,1.7,'agua',{kb:140})); });
  if (tenho('galochas')) zones.push({x:P.x,y:P.y,r:78,o:{mult:.7*D.zona,...matkOuAtk(),el:'agua',sure:1,st:['slow',80,2]},s:{id:'poca',t:'ground',el:'agua',r:78},l:1,col:'#7fc4ff',t:0,d:3,tick:.1,V:{}}); }
const recargaRola = () => (tenho('botasraposa')?.6:1)*(tenho('pesleves')?.65:1);
const durMal = s => s==='stun'?1:(tenho('veumicelia')?1.6:1)*(tenho('paciencia2')?1.4:1);
const preco = p => Math.round(p*(1-(D.desc||0)));
