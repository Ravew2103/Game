// Áreas paralelas, territórios, missões de região e a progressão longa
const test = require('node:test'), assert = require('node:assert/strict');
const { carregar, comHeroi } = require('../tools/carregar.js');

test('todo nível de 6 a 50 tem pelo menos duas áreas para jogar', () => {
  const { no } = carregar();
  const faixas = no("Object.values(MAPS).filter(m=>m.boss).map(m=>m.lv.split(' a ').map(Number))");
  assert.equal(faixas.length, 10);
  for (let l=6;l<=50;l++) assert.ok(faixas.filter(([a,b])=>l>=a&&l<=b).length>=2, 'nível '+l);
});
test('nenhuma missão pede para chegar a um nível, e toda missão é de caça', () => {
  const { no } = carregar();
  assert.deepEqual(no("[...QUESTS,...Object.values(REGIAO).flat()].filter(q=>q.k!=='kill'||!MOBS[q.m]).map(q=>q.t)"), []);
  assert.deepEqual(no("Object.entries(REGIAO).filter(([m,L])=>L.some(q=>!MAPS[m].mobs.includes(q.m)&&MAPS[m].boss!==q.m)).map(e=>e[0])"), []);
});
test('cada espécie nasce e renasce no próprio território, em chão livre', () => {
  const { no } = comHeroi();
  for (const id of no("Object.keys(MAPS).filter(i=>MAPS[i].boss)")) {
    no(`enterMap('${id}')`);
    assert.deepEqual(no("[...new Set(MAPS[map.id].mobs)].filter(m=>!G.tocas.some(o=>o.m===m))"), [], id);
    assert.deepEqual(no("mobs.filter(m=>!m.T.boss&&!m.minion&&(!m.toca||m.toca.m!==m.T.id||Math.hypot(m.x-m.toca.x,(m.y-m.toca.y)*1.4)>m.toca.r+90)).map(m=>m.T.id)"), [], id);
    assert.ok(no("G.tocas.reduce((s,o)=>s+o.n,0)")>=25, id);
  }
  no("enterMap('pomar'); P.x=P.y=300; P.inv=1e9"); const antes=no("mobs.filter(m=>m.T.id==='pera').length");
  no("for (const m of mobs.filter(m=>m.T.id==='pera')) kill(m); for (let i=0;i<1800;i++) tick(1/20)");
  assert.equal(no("mobs.filter(m=>m.T.id==='pera'&&!m.T.alfa).length"), antes);
});
test('os portais laterais ligam cada área antiga à sua paralela, na ida e na volta', () => {
  const { no } = comHeroi();
  for (const [a,b] of [['campos','pomar'],['bosque','brejo'],['costa','dunas'],['ruinas','minas'],['pico','caldeira']])
    for (const [x,y] of [[a,b],[b,a]]) { no(`enterMap('${x}')`); assert.ok(no(`portals.some(p=>p.to==='${y}')`), x+' para '+y); }
});
test('missão da região avança junto com a história e paga uma vez', () => {
  const { no } = comHeroi();
  no("enterMap('pomar')"); assert.match(no('missao().t'), /Abelhas/); const s=no('S.money');
  no("for (let i=0;i<12;i++) kill(spawn('abelha',P.x+60,P.y))"); assert.equal(no('feita()'), true);
  no('claimQuest()'); assert.ok(no('S.money')>s); assert.equal(no('S.reg.pomar.i'), 1); assert.equal(no('S.q'), 0); assert.match(no('missao().t'), /Lagartas/);
  no("enterMap('campos')"); assert.match(no('missao().t'), /Trevinhos/);
});
test('salvamento com a lista antiga pula as missões de nível e não perde o lugar', () => {
  const a = comHeroi(); a.no('UI.save(true)'); const s = JSON.parse(a.dados.get('avela_0'));
  for (const [q, texto] of [[0, 'Trevinhos'], [1, null], [23, 'Dragão'], [24, 'Contrato']]) {
    const b = carregar({ guardado: { avela_0: JSON.stringify({ ...s, qv: 2, q, qn: 0, qdone: false }) } });
    b.no('startGame(saves[0])'); assert.equal(b.no('S.qv'), 3); if (texto) assert.match(b.no('missao().t'), new RegExp(texto)); assert.equal(b.no("missao().k"), 'kill');
  }
});
test('depois do 50 a experiência vira Lenda, e Lenda deixa mais forte', () => {
  const { no } = comHeroi(); no('S.lv=MAX_LV; calc()'); const a=no('[D.atk,D.hpM,S.pts]');
  no('gainXp(lendaPrec(0)+lendaPrec(1)+5,0)'); assert.deepEqual(no('[S.lenda,S.lv,S.lxp]'), [2, 50, 5]);
  const b=no('[D.atk,D.hpM,S.pts]'); assert.ok(b[1]>a[1]&&b[0]>=a[0]); assert.equal(b[2], a[2]+2);
});
test('maestria sobe com as derrotas e um Alfa aparece a cada 45', () => {
  const { no } = comHeroi(); no("enterMap('campos'); P.inv=1e9; const o=G.tocas.find(o=>o.m==='nabo'); for (let i=0;i<50;i++) { const m=spawn('nabo',o.x,o.y); m.toca=o; kill(m); }");
  assert.equal(no("grau('nabo')"), 1); assert.equal(no("mobs.filter(m=>m.T.alfa).length"), 1);
  assert.ok(no("mobs.find(m=>m.T.alfa).T.hp")>no("MOBS.nabo.hp*5"));
});
test('despertar um item custa material, para no limite aberto e aumenta o ataque', () => {
  const { no } = comHeroi(); no("S.difMax=3; S.ore=99; S.money=1e6; var it=eqItem('arma'); calc()"); 
  assert.equal(no('despertaItem(it)&&despertaItem(it)'), true); assert.equal(no('despertaItem(it)'), false); assert.equal(no('it.d'), 2); assert.ok(no('S.ore')<99&&no('S.money')<1e6);
});
test('no Mundo Desperto, as áreas novas também acompanham o nível', () => {
  const { no } = comHeroi(); assert.ok(no("['abelha','sapo','cacto','toupeira','pimenta'].every(m=>monstro(m,5).lv>=50&&monstro(m,5).hp>monstro(m,1).hp)"));
});
