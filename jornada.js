// ===== Jornada longa: maestria por espécie, Alfas, níveis de Lenda e despertar de itens =====
const NASCE = 2.4; // segundos entre um nascimento e outro em cada território
// Maestria: derrotar muito a mesma espécie deixa você mais forte contra ela, e um pouco mais forte em tudo
const MAESTRIA = [50,200,600,1500], ALFA_CADA = 45;
const grau = id => { const n=S.kills[id]||0, k=MOBS[id].boss?20:1; return MAESTRIA.filter(m=>n>=Math.ceil(m/k)).length; };
const proxGrau = id => { const k=MOBS[id].boss?20:1, m=MAESTRIA.map(v=>Math.ceil(v/k)).find(v=>(S.kills[id]||0)<v); return m||0; };
let grausC=null; const graus = () => grausC??=Object.keys(MOBS).reduce((s,i)=>s+grau(i),0);
function contaMorte(T) { const a=grau(T.id); S.kills[T.id]=(S.kills[T.id]||0)+1; const b=grau(T.id); if (b>a) { grausC=null; calc(); later(.5,()=>UI.toast(`Maestria ${b} em ${MOBS[T.id].n}: +${b*4}% de dano contra a espécie`,'gold')); SFX.mile(); } }
// Alfa: a cada 45 derrotas da espécie, o território ganha um exemplar grande e bem recheado
function alfaDe(id) { const o=monstro(id,S.dif); return {...o,alfa:1,n:MOBS[id].n+' Alfa',hp:o.hp*6,atk:Math.round(o.atk*1.3),xp:o.xp*8,size:1.6,wt:o.wt*2.5,sp:o.sp*1.05}; }
function rastroAlfa(m) { if (m.T.boss||m.minion||m.T.alfa||!m.toca) return; const c=S.caca??={}, id=m.T.id; c[id]=(c[id]||0)+1; if (c[id]>=ALFA_CADA&&!mobs.some(q=>q.T.alfa&&q.T.id===id)) { c[id]=0; const q=nasce(m.toca,alfaDe(id)); q.toca=null; q.alfaDe=m.toca; later(.3,()=>{ UI.toast(q.T.n+' apareceu no território!','gold'); SFX.roar(); fx('ring',{x:q.x,y:q.y,r:120,w:14,col:'#ffd23e',d:.7}); }); } }
// Lenda: depois do nível 50, a experiência continua valendo
const lendaPrec = n => Math.round(90000*(1+n*.07));
function ganhaLenda(x) { S.lxp=(S.lxp||0)+x; let subiu=0; while (S.lxp>=lendaPrec(S.lenda||0)) { S.lxp-=lendaPrec(S.lenda||0); S.lenda=(S.lenda||0)+1; S.pts++; subiu=1; } if (subiu) { calc(); P.hp=D.hpM; P.sp=D.spM; levelFx('Lenda '+S.lenda+'!'); } }
// O que a jornada soma nos atributos. calc() lê esta lista
function jornadaBonus() { const g=graus()*.25, l=S.lenda||0, L=[]; if (g) L.push([{atkP:g,matkP:g,hpP:g},'Maestria']); if (l) L.push([{atkP:l,matkP:l,hpP:l,defP:l*.5},'Lenda '+l]); return L; }
// Itens despertos: o que cai no Mundo Desperto já vem mais forte, e a ferreira ergue qualquer item até o nível que você abriu
const DESP_ITEM = .05, despMax = () => Math.max(0,S.difMax-1);
const custoDesp = it => { const n=(it.d||0)+1; return {ore:3+n*2,av:Math.round(9000*Math.pow(1.13,n))}; };
function despertaItem(it) { const c=custoDesp(it); if (!it||(it.d||0)>=despMax()||S.ore<c.ore||S.money<c.av) return false; S.ore-=c.ore; S.money-=c.av; it.d=(it.d||0)+1; calc(); SFX.card(); UI.toast(`${ITEMS[it.id].n} despertou para ${it.d}`,'gold'); return true; }
// Placa do território quando você chega perto
function placaTocas(c) { if (!G||!G.tocas) return; for (const o of G.tocas) { if (Math.hypot(P.x-o.x,(P.y-o.y)*1.2)>o.r+150) continue; const T=monstro(o.m,S.dif), y=o.y-o.r/1.4-8; label(c,`${MOBS[o.m].n}, nível ${T.lv}`,o.x,y+8,T.lv>S.lv+4?'#ffb3a5':'#fff3d3',12.5); } }
