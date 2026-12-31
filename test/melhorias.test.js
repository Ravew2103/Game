// Combate com aviso e esquiva, raridade, contratos, Mundo Desperto e salvamentos antigos
const test = require('node:test'), assert = require('node:assert/strict');
const { carregar, comHeroi } = require('../tools/carregar.js');
const noCampo = o => { const j = comHeroi(o); j.no("enterMap('campos'); mobs=[]; map.sp=1e9; S.bossT.campos=1e9"); return j; };

test('cada forma de aviso acerta quem está dentro e poupa quem está fora', () => {
  const { no } = noCampo();
  assert.deepEqual(no(`(()=>{ const p=(x,y)=>({x,y}), o={x:0,y:0};
    return [dentro({k:'circ',...o,r:50},p(40,0)), dentro({k:'circ',...o,r:50},p(60,0)), dentro({k:'linha',...o,a:0,L:200,w:40},p(150,10)), dentro({k:'linha',...o,a:0,L:200,w:40},p(150,40)),
      dentro({k:'cone',...o,a:0,h:.5,r:200},p(120,0)), dentro({k:'cone',...o,a:0,h:.5,r:200},p(-120,0)), dentro({k:'anel',...o,r0:80,r:200},p(120,0)), dentro({k:'anel',...o,r0:80,r:200},p(20,0))]; })()`),
  [true, false, true, false, true, false, true, false]);
});
test('todo chefe tem golpe próprio, que avisa antes de sair', () => {
  const { no } = noCampo();
  assert.deepEqual(no("Object.values(MOBS).filter(m=>m.boss).filter(m => { for (const f of [false,true]) { warns=[]; const b=spawn(m.id,P.x+80,P.y); CHEFE[m.id](b,f); if (!warns.length||warns.some(w=>w.d-w.t<.7)) return true; } }).map(m=>m.id)"), []);
});
test('golpe no chão machuca parado; esquivar na hora passa ileso', () => {
  for (const esquiva of [false, true]) {
    const { no } = noCampo();
    no("P.hp=D.hpM; aviso('circ',spawn('nabo',P.x+300,P.y),{x:P.x,y:P.y,r:60,d:.5,dmg:20,morto:true})");
    no(`for (let i=0;i<20;i++) { if (${esquiva}&&i===12) esquiva(); updateAvisos(1/30); updateHero(1/30); time+=1/30; }`);
    assert.equal(no('P.hp<D.hpM*.99'), !esquiva);
  }
});
test('esquiva tem espera: não dá para rolar sem parar', () => {
  const { no } = noCampo();
  no('esquiva(); for (let i=0;i<12;i++) updateHero(1/30)');
  assert.equal(no('(esquiva(), !!P.roll)'), false);
});
test('derrotar ou atordoar o monstro cancela o golpe que ele preparava', () => {
  const { no } = noCampo();
  no("var a=spawn('pinha',P.x+90,P.y); TRUQUE.pinha.f(a)"); assert.equal(no('warns.length'), 1);
  no('a.st.stun=1; updateAvisos(1/30)'); assert.equal(no('warns.length'), 0);
});
test('o tiro inimigo voa reto: quem sai da frente não é atingido', () => {
  const { no } = noCampo();
  no("var a=spawn('lanterna',P.x+150,P.y); a.face=-1; mobStrike(a); P.y+=90; var h=P.hp; for (let i=0;i<60;i++) shots.forEach(s=>updateShot(s,1/30))");
  assert.deepEqual(no('[shots.length,P.hp===h]'), [0, true]);
});
test('raridade: mais raro, mais bônus; todos são bônus conhecidos e contam na ficha', () => {
  const { no } = comHeroi();
  assert.deepEqual(no("[0,1,2,3].map(q=>Object.keys(makeEq('capa4',1,q).x||{}).length)"), [0, 1, 2, 3]);
  assert.deepEqual(no('Object.values(AFIXOS).flatMap(a=>Object.keys(a)).filter(k=>!BONUS[k])'), []);
  assert.ok(no("(()=>{ const it=makeEq('capa4',1); it.q=1; it.x={flee:50}; return itemBonus(it).flee===ITEMS.capa4.b.flee+50; })()"));
});
test('não há pontos de habilidade para completar tudo: a escolha é obrigatória', () => {
  const { no } = comHeroi();
  assert.deepEqual(no(`Object.keys(CLASSES).filter(c=>CLASSES[c].tier===2).filter(c=>{ S.cls=c; const custo=classSkills().reduce((a,s)=>a+SK[s].max,0), pontos=1+1+JOB_CAP.reduce((a,j)=>a+j-1,0)+4; return custo<=pontos; })`), []);
});
test('carta garantida depois de 100 derrotas sem sorte', () => {
  const { no } = noCampo();
  no("var r=Math.random; Math.random=()=>.999; for (let i=0;i<100;i++) kill(spawn('trevinho',P.x+60,P.y)); Math.random=r; 0");
  assert.equal(no("drops.filter(d=>d.kind==='card').length + (S.cards.trevinho||0)"), 1);
});
test('carta esquecida no chão vai para a coleção ao sair do mapa', () => {
  const { no } = noCampo();
  no("drops.push({x:0,y:0,kind:'card',id:'nabo',t:1}); enterMap('vila')");
  assert.equal(no('S.cards.nabo'), 1);
});
test('depois da última missão há sempre um contrato novo', () => {
  const { no } = comHeroi();
  no("S.maps=Object.keys(MAPS); S.q=QUESTS.length-1; S.qdone=true; claimQuest()");
  for (let i = 0; i < 3; i++) { assert.ok(no('!!MOBS[missao().m] && !S.qdone')); no('S.qdone=true; claimQuest()'); }
  assert.equal(no('S.q===QUESTS.length'), true);
});
test('vencer o Dragão abre o Mundo Desperto, um nível por vez, e os monstros ficam mais fortes', () => {
  const { no } = noCampo();
  no("kill(spawn('algodao',P.x+60,P.y)); kill(spawn('algodao',P.x+60,P.y))"); assert.equal(no('S.difMax'), 1);
  no("S.dif=1; kill(spawn('algodao',P.x+60,P.y))"); assert.equal(no('S.difMax'), 2);
  assert.ok(no("[1,2,3,10,30].every((n,i,l)=>Object.keys(MOBS).every(m=>monstro(m,n).hp>(i?monstro(m,l[i-1]).hp:MOBS[m].hp)&&monstro(m,n).atk>0))"));
  assert.equal(no('MOBS.trevinho.lv'), 1);
});
test('salvamento da primeira versão continua na mesma missão, com tudo o que tinha', () => {
  const a = comHeroi(); a.no('UI.save(true)');
  const s = JSON.parse(a.dados.get('avela_0')); for (const k of ['qv','dif','difMax','azar','aba']) delete s[k];
  for (const [velha, texto] of [[0, 'Trevinhos'], [8, 'Micélia'], [15, 'Dragão'], [16, 'Contrato']]) {
    const b = carregar({ guardado: { avela_0: JSON.stringify({ ...s, q: velha, money: 321 }) } });
    b.no('startGame(saves[0])'); assert.match(b.no('missao().t'), new RegExp(texto)); assert.equal(b.no('S.money'), 321);
  }
});
test('recarregar depois de cair devolve à vila com parte da vida', () => {
  const a = comHeroi(); a.no("enterMap('campos'); hurtP(1e9,spawn('nabo',P.x+20,P.y),{sure:true}); UI.save(true)");
  const b = carregar({ guardado: Object.fromEntries(a.dados) }); b.no('startGame(saves[0])');
  assert.deepEqual(b.no('[S.map,P.dead||false,P.hp<D.hpM]'), ['vila', false, true]);
});
test('uma aba antiga não apaga o progresso mais novo de outra', () => {
  const a = comHeroi(); a.no('UI.save(true)');
  const s = JSON.parse(a.dados.get('avela_0')); a.dados.set('avela_0', JSON.stringify({ ...s, aba: 'outra', t: s.t + 9e6, money: 9999 }));
  a.no('UI.save(true)'); assert.equal(JSON.parse(a.dados.get('avela_0')).money, 9999);
});
test('o teleporte leva a qualquer zona, menos no meio de uma luta', () => {
  const { no } = comHeroi();
  for (const m of no('Object.keys(MAPS)')) { no(`mobs=[]; ACT.go('${m}')`); assert.equal(no('S.map'), m); }
  no("mobs=[]; ACT.go('campos'); mobs=[]; const x=spawn('nabo',P.x+40,P.y); x.angry=5; ACT.go('vila')"); assert.equal(no('S.map'), 'campos');
});
