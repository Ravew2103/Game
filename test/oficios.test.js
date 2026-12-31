// Classes novas, atributos, dons, itens únicos e conjuntos
const test = require('node:test'), assert = require('node:assert/strict');
const { comHeroi } = require('../tools/carregar.js');
const novo = (cls, extra = '') => { const j = comHeroi(); j.no(`S.lv=50; S.cls='${cls}'; S.inv=[makeEq(CLASSES['${cls}'].weap[0]+'4',0)]; S.eq={arma:S.inv[0].u}; enterMap('campos'); mobs=[]; map={...map,mobs:[]}; P.noPortal=1e9; ${extra} calc(); P.hp=D.hpM; P.sp=D.spM;
  function alvo(x=30,y=0) { const m=spawn('nabo',P.x+x,P.y+y); m.T={...m.T,hp:1e9,atk:1,def:0,sp:0,ag:0,el:'neutro',wt:1e6}; m.hp=m.gh=1e9; return m; } function anda(s) { for (let t=0;t<s;t+=1/30) tick(1/30); }
  function veste(id) { const it=makeEq(id,0); it.r=0; S.inv.push(it); S.eq[ITEMS[id].slot]=it.u; calc(); return it; }`); return j; };

test('todo item tem parte do corpo, atributos conhecidos e nome só dele', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("Object.values(ITEMS).filter(i=>!SLOTS[i.slot]||Object.keys(baseItem(i)).some(k=>k!=='el'&&!BONUS[k])).map(i=>i.id)"), []);
  assert.deepEqual(no("Object.values(ITEMS).map(i=>i.n).filter((n,i,a)=>a.indexOf(n)!==i)"), []);
  assert.deepEqual(no("Object.keys(MOBS).filter(m=>UNICOS.filter(i=>ITEMS[i].de===m).length<(MOBS[m].boss?2:1))"), []);
  assert.deepEqual(no("Object.values(CONJ).filter(c=>new Set(c.p.map(i=>ITEMS[i].slot)).size!==3).map(c=>c.id)"), []);
  assert.deepEqual(no("Object.values(AFIXOS).flatMap(a=>Object.keys(a)).filter(k=>!BONUS[k])"), []);
});
test('ajudante ataca sozinho, respeita o limite e vai embora no fim do tempo', () => {
  const { no } = novo('domador', 'S.skills={raposinha:1,golem:1,joana:1};');
  const r = no("(()=>{ const m=alvo(60); P.target=m; ['raposinha','golem','joana','raposinha'].forEach(i=>chama(i,SK[i],{mult:1,s:SK[i],mag:1,el:'neutro'})); const n=bando().length; P.target=null; S.auto=false; anda(4); const dano=1e9-m.hp; anda(60); return [n,dano>0,bando().length]; })()");
  assert.deepEqual(r, [3, true, 0]);
});
test('armadilha espera alguém pisar, e no máximo quatro ficam armadas', () => {
  const { no } = novo('armadilheiro', 'S.skills={mola:1};');
  const r = no("(()=>{ for (let i=0;i<6;i++) armar('mola',SK.mola,{mult:1,s:SK.mola,el:'neutro'},null); const n=armas0().length; anda(1); const antes=armas0().length, m=alvo(46*P.face); anda(.3); return [n,antes,armas0().length<4,m.hp<1e9]; })()");
  assert.deepEqual(r, [4, 4, true, true]);
});
test('Cronomante: parte do dano fica guardada e cai depois', () => {
  const { no } = novo('cronomante');
  const r = no("(()=>{ S.auto=false; P.target=null; const m=alvo(); hurtMob(m,{mult:1,mag:1,el:'neutro',sure:1}); const d=m.div, hp=m.hp; oficioTempo(3); const igual=m.hp===hp; oficioTempo(1.5); return [d>0,igual,m.hp<hp,m.div]; })()");
  assert.deepEqual(r, [true, true, true, 0]);
});
test('Penitente paga com vida e nunca se mata pagando', () => {
  const { no } = novo('penitente', 'S.skills={flagelo:1};');
  const r = no("(()=>{ P.target=alvo(); const a=P.hp, s=P.sp; useSkill('flagelo'); const pagou=P.hp<a&&P.sp===s; P.cds={}; P.sw=null; P.hp=5; useSkill('flagelo'); return [pagou,P.hp,!!P.cds.flagelo]; })()");
  assert.deepEqual(r, [true, 5, false]);
});
test('dom pede 30 pontos próprios, e só três valem', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("(()=>{ S.stats.str=29; ACT.dom('str:0'); calc(); const a=tenho('maopesada'); for (const k of ['str','agi','vit','int']) { S.stats[k]=30; ACT.dom(k+':0'); } return [a,tenho('maopesada'),tenho('segundofolego'),tenho('pocofundo'),donsLivres()]; })()"), [false, true, true, false, 0]);
});
test('item único cresce com o nível do herói e o efeito só vale vestido', () => {
  const { no } = novo('urso', 'S.lv=5;');
  assert.deepEqual(no("(()=>{ const it=veste('espadapau'), a=itemBonus(it).atk, on=tenho('espadapau'); S.lv=50; const b=itemBonus(it).atk; S.eq={}; calc(); return [b>a*3,on,tenho('espadapau')]; })()"), [true, true, false]);
});
test('conjunto: duas peças ligam um bônus, três ligam a regra', () => {
  const { no } = novo('guarda');
  assert.deepEqual(no("(()=>{ const [a,b,c]=CONJ.porc.p, e=D.esc; veste(a); const um=D.esc; veste(b); const dois=D.esc-um>.2, r2=tenho('porc3'); veste(c); return [dois,r2,tenho('porc3')]; })()"), [true, false, true]);
});
test('único garantido depois de muitas derrotas do mesmo monstro', () => {
  const { no } = comHeroi();
  const n = no("(()=>{ Math.random=()=>.999; let n=0; while (n<1000) { n++; if (sorteiaTesouro(MOBS.nabo,1).some(i=>i.id==='facapao')) break; } return n; })()");
  assert.equal(n, 900);
});
test('todo único, conjunto e dom entra em luta sem erro', () => {
  const { no } = novo('sineiro', 'S.skills={combo:3,badalada:3}; S.stats.vit=30;');
  no(`for (const g of [...UNICOS.map(i=>[i]),...Object.values(CONJ).map(c=>c.p),...Object.keys(DONS).flatMap(k=>[[k,0],[k,1]])]) { S.eq={}; S.dons={}; for (const k in S.stats) S.stats[k]=30;
    if (DONS[g[0]]) S.dons[g[0]]=g[1]; else g.forEach(veste); if (!S.eq.arma) S.eq.arma=S.inv[0].u; S.skills.combo=3; calc(); P.dead=false; P.hp=D.hpM; P.sp=D.spM; mobs=[]; aliados=[]; P.esp={}; for (let i=0;i<4;i++) { const m=spawn('raposa',P.x+40+i*12,P.y+i*14-20); m.angry=9; } S.use.p3=9;
    for (let t=0;t<5;t+=1/15) { P.target=mobs[0]||null; if (P.target) { useSkill('combo'); useSkill('badalada'); } if (t>2&&t<2.1) esquiva(); if (t>3&&t<3.1) usePotion('p3'); if (P.dead) break; tick(1/15); } }`);
  assert.ok(no('isFinite(P.hp)&&isFinite(D.atk)'));
});
test('salvamento antigo ganha os atributos novos e uma redistribuição de graça', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("(()=>{ const s=newState('A',{}); delete s.dons; delete s.stats.car; delete s.stats.sab; delete s.stats.ten; s.lv=20; const r=atualiza(s); return [r.stats.car,r.stats.ten,r.livre]; })()"), [3, 3, 1]);
});
test('trocar de peça mostra a diferença sem mexer no herói', () => {
  const { no } = novo('guarda');
  assert.deepEqual(no("(()=>{ const it=makeEq('escudo4',0); S.inv.push(it); const d=D.def, h=P.hp, t=muda(it); return [t.includes('Defesa +'),D.def===d,P.hp===h,S.eq.mao===undefined]; })()"), [true, true, true, true]);
});
test('área vermelha atravessa parte do escudo, e Tenacidade diminui o dano dela', () => {
  const { no } = novo('guarda');
  assert.deepEqual(no("(()=>{ const m=alvo(); P.hp=D.hpM; P.esc=1e6; P.grace=0; hurtP(200,m,{sure:true}); const a=D.hpM-P.hp; S.stats.ten=60; calc(); P.hp=D.hpM; P.esc=1e6; P.grace=0; hurtP(200,m,{sure:true}); const b=D.hpM-P.hp; return [a>0,b<a*.8]; })()"), [true, true]);
});
test('males: Véu da Micélia vale para todos, e a Corte passa ao mais próximo', () => {
  const { no } = novo('sombra');
  assert.deepEqual(no("(()=>{ veste('veumicelia'); const m=alvo(); sangra(m); marca(m,5); poeMal(m,'burn',4); const r=[m.st.sangue,m.st.marca,m.st.burn].map(v=>Math.round(v*10)/10); CONJ.micelio.p.forEach(veste); mobs=[]; const a=alvo(0,0), longe=alvo(140,0), perto=alvo(30,0); sangra(a); return [...r,!!longe.st.sangue,!!perto.st.sangue]; })()"), [9.6, 8, 6.4, false, true]);
});
test('habilidade de graça sai mesmo sem mana', () => {
  const { no } = novo('arcanista', 'S.skills={gelo:1}; S.stats.int=30; S.dons={int:1};');
  assert.equal(no("(()=>{ S.auto=false; P.target=alvo(); P.transb=5; P.sp=0; const id='gelo'; if (!SK.gelo||!CLASSES.arcanista.sk.includes('gelo')) return 'sem gelo'; useSkill(id); anda(1.5); return P.cds[id]>0; })()"), true);
});
test('evoluir para um ofício de arma diferente entrega a arma, e a melhor fica na mão', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("(()=>{ S.lv=28; S.cls='gatuno'; S.job=99; S.stats.luk=35; S.stats.dex=28; S.inv=[makeEq('adaga3',0)]; S.eq={arma:S.inv[0].u}; calc(); evolve('apostador'); return [S.inv.some(i=>ITEMS[i.id].w==='baralho'&&ITEMS[i.id].t===3),D.wtype]; })()"), [true, 'baralho']);
});
test('três repetidos derretidos viram um item que falta, e o que está vestido fica', () => {
  const { no } = novo('urso', "S.maps=['vila','campos'];");
  assert.deepEqual(no("(()=>{ const v=veste('penico'); for (let i=0;i<3;i++) S.inv.push(makeEq('penico',0)); const n=S.inv.length, antes=new Set(S.inv.map(i=>i.id)); ACT.derrete(); const novo=S.inv.at(-1); return [S.inv.length===n-2,S.inv.includes(v),!antes.has(novo.id),especial(ITEMS[novo.id])]; })()").map(Boolean), [true, true, true, true]);
});
test('ferreiro: o calor aumenta o dano, estoura em cem e esfria sozinho', () => {
  const { no } = novo('ferreiro', "S.skills={ferroquente:5}; S.runas={};");
  no("P.calor=60; oficioTempo(1)"); assert.ok(no('P.calor')<60);
  no("P.calor=98; esquenta(10)"); assert.ok(no('P.calor')<98); assert.ok(no('P.hp')>0);
});
test('metamorfo: a forma muda os status, acaba sozinha e some na morte', () => {
  const { no } = novo('metamorfo', "S.skills={viraraposa:5,viracasco:5}; S.runas={};");
  const def=no('D.def'); no("viraForma('casco')"); assert.equal(no('P.forma.id'), 'casco'); assert.ok(no('D.def')>def);
  no("oficioTempo(99)"); assert.ok(!no('P.forma')); assert.equal(no('D.def'), def);
});
