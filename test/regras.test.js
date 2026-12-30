// As regras de engine.js e o salvamento de ui.js, com o jogo de verdade rodando sem tela
const test = require('node:test'), assert = require('node:assert/strict');
const { carregar, comHeroi } = require('../tools/carregar.js');

test('herói novo começa na vila, com vida cheia e uma arma que pode usar', () => {
  const { no } = comHeroi();
  assert.equal(no('S.map'), 'vila');
  assert.ok(no("P.hp===D.hpM && P.hp>0 && canUse(eqItem('arma'))"));
});
test('experiência sobe de nível, dá pontos e para no nível 50', () => {
  const { no } = comHeroi();
  const antes = no('S.pts');
  no('gainXp(xpNeed(1),0)');
  assert.deepEqual(no('[S.lv,S.xp]'), [2, 0]);
  assert.equal(no('S.pts'), antes + no('pointsAt(2)'));
  no('gainXp(1e9,0)');
  assert.deepEqual(no('[S.lv,S.xp]'), [50, 0]);
});
test('subir atributo gasta pontos, e sem pontos nada muda', () => {
  const { no } = comHeroi();
  no("S.pts=statCost(S.stats.str); addStat('str')");
  assert.deepEqual(no('[S.stats.str,S.pts]'), [4, 0]);
  no("addStat('str')");
  assert.deepEqual(no('[S.stats.str,S.pts]'), [4, 0]);
});
test('marco de atributo só vale ao ser alcançado', () => {
  const { no } = carregar();
  assert.deepEqual(no("mileSum('vit',4,'espada')"), {});
  assert.deepEqual(no("mileSum('vit',5,'espada')"), { def: 2, regen: 4 });
});
test('classe só evolui no nível 10, e só dentro da própria linhagem', () => {
  const { no } = comHeroi();
  no("evolve('guarda')"); assert.equal(no('S.cls'), 'aprendiz');
  no("S.job=10; evolve('solar')"); assert.equal(no('S.cls'), 'aprendiz');
  no("evolve('guarda')"); assert.equal(no('S.cls'), 'guarda');
  assert.ok(no("canUse(eqItem('arma'))"), 'recebe uma arma da nova classe');
});
test('derrotar um monstro dá experiência e conta para a missão, que paga uma vez só', () => {
  const { no } = comHeroi();
  no("enterMap('campos'); for (let i=0;i<5;i++) kill(spawn('trevinho',P.x+40,P.y))");
  assert.equal(no('S.kills.trevinho'), 5);
  assert.ok(no('S.qdone && (S.xp>0||S.lv>1)'));
  const antes = no('S.money');
  no('claimQuest(); claimQuest()');
  assert.deepEqual(no('[S.q,S.money]'), [1, antes + 60]);
});
test('no automático, o herói caça sozinho nos Campos do Trevo', () => {
  const { no } = comHeroi();
  no("enterMap('campos'); S.auto=true; for (let i=0;i<60*30&&!P.dead;i++) tick(1/30)");
  assert.ok(no('Object.values(S.kills).reduce((a,b)=>a+b,0)') > 0);
});
test('todo mapa abre com monstros e o chefe aparece', () => {
  const { no } = comHeroi();
  assert.deepEqual(no(`Object.keys(MAPS).filter(id => MAPS[id].boss).filter(id => { enterMap(id); P.inv=9; tick(1/30); return mobs.length<20 || !mobs.some(m => m.T.boss); })`), []);
});
test('todas as habilidades ativas podem ser usadas, com a mana descontada', () => {
  const { no } = comHeroi();
  const falhas = no(`enterMap('campos'); S.lv=50; Object.keys(CLASSES).flatMap(c => { S.cls=c; S.inv=[makeEq(CLASSES[c].weap[0]+'4',1)]; S.eq={arma:S.inv[0].u}; classSkills().forEach(s => S.skills[s]=1); delete S.skills.eco;
    return CLASSES[c].sk.filter(s => SK[s].t!=='pas'&&SK[s].t!=='aura').filter(s => { calc(); mobs=[]; P.hp=D.hpM; P.sp=D.spM; P.inv=99; P.cds={}; P.cast=null; P.sw=null; P.queue=null; P.target=spawn('sorvete',P.x+30,P.y);
      const sp=P.sp; useSkill(s); for (let i=0;i<90&&!P.cds[s];i++) tick(1/30); const usou=P.cds[s]>0&&(P.sp<sp||!SK[s].sp); for (let i=0;i<30;i++) tick(1/30); return !usou; }); })`);
  assert.deepEqual(falhas, []);
});
test('cair em combate custa experiência, não itens, e devolve o herói à vila', () => {
  const { no } = comHeroi();
  no("enterMap('campos'); S.lv=10; S.xp=100; calc(); hurtP(1e9,spawn('nabo',P.x+20,P.y),{sure:true})");
  assert.ok(no('P.dead && S.xp<100 && S.inv.length===1 && S.money===50'));
  no('respawn()');
  assert.ok(no("!P.dead && P.hp>0 && S.map==='vila'"));
});
test('o progresso salvo volta igual ao abrir o jogo de novo', () => {
  const a = comHeroi();
  a.no("gainXp(200,50); S.money=777; addCard('nabo'); UI.save(true)");
  const b = carregar({ guardado: Object.fromEntries(a.dados) });
  assert.deepEqual(b.no('saves[0]'), a.no('saves[0]'));
  b.no('startGame(saves[0])');
  assert.deepEqual(b.no('[S.name,S.money,S.cards.nabo]'), ['Teste', 777, 1]);
});
test('salvamento estragado é ignorado, sem travar a tela inicial', () => {
  const { no } = carregar({ guardado: { avela_0: '{estragado', avela_1: '{"v":1}' } });
  assert.deepEqual(no('saves'), [null, null, null]);
});
