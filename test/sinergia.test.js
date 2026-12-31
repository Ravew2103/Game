// Auras, variações, reações e golpes finais
const test = require('node:test'), assert = require('node:assert/strict');
const { comHeroi } = require('../tools/carregar.js');
const novo = (cls, extra = '') => { const j = comHeroi(); j.no(`S.lv=50; S.cls='${cls}'; S.inv=[makeEq(CLASSES['${cls}'].weap[0]+'4',0)]; S.eq={arma:S.inv[0].u}; enterMap('campos'); mobs=[]; map={...map,mobs:[]}; P.noPortal=1e9; ${extra} calc(); P.hp=D.hpM; P.sp=D.spM;
  function alvo(x=30,y=0) { const m=spawn('nabo',P.x+x,P.y+y); m.T={...m.T,hp:1e9,atk:1,def:0,sp:0,ag:0,el:'neutro',wt:1e6}; m.hp=m.gh=1e9; return m; } function anda(s) { for (let t=0;t<s;t+=1/30) tick(1/30); }`); return j; };

test('variações, auras e golpes finais apontam para coisas que existem', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("Object.keys(RUNAS).filter(i=>!SK[i]||['pas','aura'].includes(SK[i].t)||RUNAS[i].length!==2)"), []);
  assert.deepEqual(no("Object.values(SK).filter(s=>!['pas','aura'].includes(s.t)&&!s.final&&!RUNAS[s.id]).map(s=>s.id)"), []);
  assert.deepEqual(no("Object.values(CLASSES).filter(c=>c.tier===2&&c.sk.filter(i=>SK[i].final).length!==1).map(c=>c.n)"), []);
  assert.deepEqual(no("Object.values(SK).flatMap(s=>[...(s.cria||[]),...(s.usa||[])]).filter(t=>!NOME_TAG[t])"), []);
  assert.deepEqual(no("Object.keys(SKV).length>0 && Object.values(SK).filter(s=>s.final&&!SKV[s.id]).map(s=>s.id)"), []);
});
test('toda habilidade, em toda classe, tem com o que combinar', () => {
  const { no } = comHeroi();
  const sozinhas = no("Object.keys(CLASSES).filter(c=>CLASSES[c].tier===2).flatMap(c=>{ S.cls=c; return CLASSES[c].sk.filter(i=>SK[i].final&&!combina(i).length).map(i=>c+':'+i); })");
  assert.deepEqual(sozinhas, []);
});
test('aura: só uma ligada, soma os bônus e não gasta mana', () => {
  const { no } = novo('urso', 'S.skills={brado:5,furia:5};');
  no("S.aura='furia'; calc()"); const a = no('D.atk'); no("S.aura='brado'; calc()"); const b = no('D.atk'); no('S.aura=null; calc()');
  assert.ok(a > b && b > no('D.atk')); no("S.aura='furia'; calc(); P.sp=50; useSkill('furia')"); assert.equal(no('P.sp'), 50);
});
test('fogo em alvo lento vira Vapor, consome a lentidão e acerta quem está perto', () => {
  const { no } = novo('arcanista');
  const r = no("(()=>{ const a=alvo(60), b=alvo(100); a.st.slow=5; hurtMob(a,{mult:1,mag:1,el:'fogo'}); return [a.st.slow||0, b.hp<1e9, P.reacoes]; })()");
  assert.deepEqual(r, [0, true, 1]);
});
test('Dilacerar bate mais forte com sangramento e gasta tudo', () => {
  const { no } = novo('urso', "S.skills={dilacera:1};");
  const f = n => no(`(()=>{ mobs=[]; const a=alvo(); ${n ? `sangra(a,${n});` : ''} const s=skAtual('dilacera'), k=forcaDe(a,{s},'neutro').k; hurtMob(a,{mult:1,s,sure:1}); return [k,a.st.sangue>0]; })()`);
  assert.equal(f(0)[0], 1); const [k, resta] = f(4); assert.ok(k > 2.3 && !resta);
});
test('Supernova gasta as Estrelas e a força cresce com elas', () => {
  const { no } = novo('astronomo', 'S.skills={cadente:1,dfogo:1,supernova:1};');
  no("P.ultima=null; aoUsar('cadente',skAtual('cadente')); aoUsar('dfogo',skAtual('dfogo')); aoUsar('cadente',skAtual('cadente'))");
  assert.equal(no('P.carga'), 3); assert.ok(no("aoUsar('supernova',skAtual('supernova'))") > 2); assert.equal(no('P.carga'), 0);
});
test('escudo absorve o dano antes da vida', () => {
  const { no } = novo('devoto', 'S.skills={};');
  const r = no("(()=>{ const a=alvo(); const v=P.hp; escudo(1e9); const e=P.esc; hurtP(50,a,{sure:true,leve:true}); return [P.hp===v,P.esc<e]; })()");
  assert.deepEqual(r, [true, true]);
});
test('variação só vale no nível 2 e muda a habilidade', () => {
  const { no } = novo('guarda', "S.skills={pesado:1}; S.runas={pesado:0};");
  assert.equal(no("skAtual('pesado').el"), 'neutro'); no('S.skills.pesado=2'); assert.equal(no("skAtual('pesado').el"), 'fogo');
});
test('salvamento antigo: o buff sai da barra e vira aura, e a primeira redistribuição é de graça', () => {
  const { no } = comHeroi();
  const r = no("(()=>{ const s=newState('A',{}); delete s.siner; delete s.runas; delete s.aura; s.cls='urso'; s.skills={golpe:3,brado:2,furia:4,sangra:3,terremoto:1}; s.bar=['golpe','furia','sangra','brado','terremoto']; atualiza(s); return [s.aura,s.bar,s.livre]; })()");
  assert.deepEqual(r, ['furia', ['golpe', 'sangra', 'terremoto', null, null], 1]);
});
test('salvamento de quando a barra tinha quatro espaços ganha o quinto sem perder nada', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("(()=>{ const s=newState('A',{}); s.cls='urso'; s.skills={golpe:3,sangra:3,terremoto:1}; s.bar=['golpe',null,'sangra','terremoto']; atualiza(s); return s.bar; })()"), ['golpe', null, 'sangra', 'terremoto', null]);
});
test('ecos não se repetem sem fim', () => {
  const { no } = novo('trovador', "S.skills={acorde:5,refrao:5,compasso:5}; S.runas={};");
  no("P.verso=3; P.target=alvo(60); useSkill('acorde'); anda(3)"); assert.equal(no('P.verso'), 0); assert.equal(no('timers.length'), 0);
});
test('Revoada: Ponto Fraco conta, e derrubar um marcado passa a marca adiante', () => {
  const { no } = novo('falcoeiro', 'S.skills={revoada:1,presa:5};');
  assert.equal(no("(()=>{ const a=alvo(), b=alvo(60); a.hp=1; marca(a,5); hurtMob(a,{mult:5,s:skAtual('revoada'),sure:1}); return a.hp<=0&&b.st.marca>0; })()"), true);
});
test('ataque automático usa a barra toda e só solta o golpe final com o que gastar', () => {
  const { no } = novo('astronomo', "S.skills={cadente:5,dfogo:5,supernova:3}; S.bar=['cadente','dfogo','supernova',null]; S.auto=true; P.inv=1e9;");
  const n = no("(()=>{ let min=9, usos=0; const f=aoUsar; alvo(120); const L=[]; aoUsar=(id,s)=>{ L.push([id,P.carga||0]); return f(id,s); }; for (let i=0;i<30*30;i++) { P.sp=D.spM; P.hp=D.hpM; tick(1/30); } return L; })()");
  const fim = n.filter(x => x[0] === 'supernova'); assert.ok(fim.length >= 2 && fim.every(x => x[1] >= 3)); assert.ok(n.some(x => x[0] === 'dfogo'));
});
