// As tabelas de data.js: tudo que uma aponta precisa existir na outra
const test = require('node:test'), assert = require('node:assert/strict');
const { carregar } = require('../tools/carregar.js');
const { no } = carregar();

test('quantidades anunciadas: 29 classes, 218 habilidades, 40 monstros e 11 mapas', () => {
  assert.deepEqual(no('[CLASSES,SK,MOBS,MAPS].map(o=>Object.keys(o).length)'), [29, 218, 40, 11]);
});
test('cada classe evolui de uma classe do nível anterior e usa armas que existem', () => {
  assert.deepEqual(no(`Object.entries(CLASSES).filter(([,c]) => c.tier ? !CLASSES[c.from] || CLASSES[c.from].tier !== c.tier-1 : c.from).map(e => e[0])`), []);
  assert.deepEqual(no('Object.entries(CLASSES).filter(([,c]) => !c.weap.length || c.weap.some(w => !WEAPONS[w])).map(e => e[0])'), []);
});
test('toda classe que não é do último nível tem duas evoluções ou mais', () => {
  assert.deepEqual(no('Object.keys(CLASSES).filter(i => CLASSES[i].tier<2 && Object.values(CLASSES).filter(c => c.from===i).length<2)'), []);
});
test('habilidades: elemento, efeito e bônus conhecidos, e cada uma pertence a uma só classe', () => {
  assert.deepEqual(no('Object.values(SK).filter(s => !ELEMENTS[s.el] || s.st && !STATUS[s.st[0]] || Object.keys(s.b||{}).some(b => !BONUS[b])).map(s => s.id)'), []);
  const usadas = no('Object.values(CLASSES).flatMap(c => c.sk)');
  assert.equal(new Set(usadas).size, usadas.length);
  assert.deepEqual([...usadas].sort(), no('Object.keys(SK)').sort());
});
test('monstros: elemento, carta e ajudantes válidos, com vida, ataque e experiência positivos', () => {
  assert.deepEqual(no(`Object.values(MOBS).filter(m => !ELEMENTS[m.el] || !SLOTS[m.card.s] || m.min && !MOBS[m.min] || !(m.hp>0&&m.atk>0&&m.xp>0)
    || Object.entries(m.card.b).some(([b,v]) => b==='el' ? !ELEMENTS[v] : !BONUS[b])).map(m => m.id)`), []);
});
test('combos usam cartas que existem', () => {
  assert.deepEqual(no('COMBOS.filter(c => c.c.some(m => !MOBS[m])).map(c => c.n)'), []);
});
test('mapas: monstros existem, chefe é chefe e os portais levam de ida e de volta', () => {
  assert.deepEqual(no(`Object.entries(MAPS).filter(([id,m]) => m.mobs.some(x => !MOBS[x]) || m.boss && !MOBS[m.boss]?.boss
    || m.next && MAPS[m.next]?.prev!==id || m.prev && MAPS[m.prev]?.next!==id).map(e => e[0])`), []);
});
test('missões: alvo existe em algum mapa e a recompensa existe', () => {
  assert.deepEqual(no(`QUESTS.filter(q => q.k==='kill' && !Object.values(MAPS).some(m => m.boss===q.m || m.mobs.includes(q.m))
    || q.eq && !ITEMS[q.eq] || q.card && !MOBS[q.card] || Object.keys(q.items||{}).some(i => i!=='ore' && !USE[i])).map(q => q.t)`), []);
});
test('elementos: quem vence causa mais dano, quem perde causa menos', () => {
  assert.deepEqual(no(`Object.entries(BEATS).filter(([a,d]) => !(elMult(a,d)>1 && elMult(d,a)<1))`), []);
  assert.equal(no("elMult('neutro','fogo')"), 1);
});
test('cada habilidade tem um desenho só dela', () => {
  assert.deepEqual(no("Object.keys(SK).filter(i=>!DESENHO[i])"), []);
  assert.deepEqual(no("Object.keys(DESENHO).filter(i=>!SK[i])"), []);
  assert.equal(no("new Set(Object.values(DESENHO)).size"), no("Object.keys(SK).length"));
  assert.deepEqual(no("Object.entries(DESENHO).filter(([,t])=>t.split(';').some(q=>q[0]==='@'?!PECA[q.slice(1).split(/[:,]/)[0]]:!/^[PLERDSG] /.test(q))).map(e=>e[0])"), []);
});
