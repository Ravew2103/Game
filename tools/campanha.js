// Joga sozinho do nível 1 ao 50 e mostra quanto tempo leva. Também mede a força do Mundo Desperto.
// Uso: node tools/campanha.js [classe final] [nível máximo]   ou   node tools/campanha.js desperto [classes separadas por vírgula] [níveis]
const { comHeroi } = require('./carregar.js'), { PREP } = require('./simular.js');
const BOT = `
function arruma() { const L=lineage(ALVO);
  if (canEvolve()) { evolve(L[L.indexOf(S.cls)+1]); } autoStats();
  for (const id of [...CLASSES[S.cls].sk,...classSkills()]) for (let i=0;i<9&&S.spts>0;i++) learn(id);
  if (!S.aura) S.aura=classSkills().find(i=>SK[i].t==='aura'&&S.skills[i])||null;
  S.bar=classSkills().filter(i=>S.skills[i]&&!['pas','aura'].includes(SK[i].t)).reverse().slice(0,BARRA); while (S.bar.length<BARRA) S.bar.push(null);
  const v=()=>Math.max(D.atk,D.matk)*6*(1+D.crit/200)+D.def*4+D.hpM*.25; for (const s in SLOTS) { let b=S.eq[s], q=-1; for (const it of S.inv.filter(i=>ITEMS[i.id].slot===s&&canUse(i))) { S.eq[s]=it.u; calc(); if (v()>q) { q=v(); b=it.u; } } S.eq[s]=b; } calc();
  const t=faixa(S.lv); for (const s in SLOTS) { const e=eqItem(s), id=s==='arma'?CLASSES[S.cls].weap[0]+t:POOL[s][0]+t; if ((!e||ITEMS[e.id].t<t&&!ITEMS[e.id].uni)&&S.money>=ITEMS[id].price) { S.money-=ITEMS[id].price; const it=makeEq(id,1); S.inv.push(it); S.eq[s]=it.u; } }
  for (const s of ['arma','corpo']) { const e=eqItem(s); while (e&&e.r<4&&S.ore>0&&S.money>refineCost(ITEMS[e.id],e.r)*3) { S.ore--; S.money-=refineCost(ITEMS[e.id],e.r); e.r++; } }
  for (const s in SLOTS) { const e=eqItem(s); if (e) for (const m in S.cards) if (S.cards[m]>0&&MOBS[m].card.s===s&&e.c.length<e.s) { S.cards[m]--; e.c.push(m); } }
  S.inv=S.inv.filter(i=>Object.values(S.eq).includes(i.u)||especial(ITEMS[i.id])||S.lv<TIER_LV[ITEMS[i.id].t]); for (const [m,n] of Object.entries(S.junk)) S.money+=(MOBS[m].junk[1]||0)*n; S.junk={};
  const p=S.lv<14?'p1':S.lv<33?'p2':'p3', q=S.lv<25?'s1':'s2'; for (const [i,n] of [[p,25],[q,12]]) while ((S.use[i]||0)<n&&S.money>USE[i].price*4) { S.money-=USE[i].price; S.use[i]=(S.use[i]||0)+1; } calc(); }
function campo() { const L=Object.keys(MAPS).filter(i=>MAPS[i].boss&&MAPS[i].rec<=Math.max(1,S.lv-(i==='campos'?0:1))); const novo=L.filter(i=>MAPS[i].rec+9>=S.lv); return (novo.length?novo:L).sort((a,b)=>MAPS[b].rec-MAPS[a].rec); }
function chefeBot(b) { P.target=b; b.angry=5; const w=warns.find(w=>w.t>.45*w.d&&(w.v??=Math.random()<.8)&&dentro(w,P,8)); if (w&&!P.roll) { if (!(P.cds.roll>0)) esquiva(); else { const a=Math.atan2(P.y-w.y,P.x-w.x)||.5; P.x+=Math.cos(a)*4.2; P.y+=Math.sin(a)*4.2; } } }
function campanha(fim,horas) { S.auto=true; const R=[]; let ult=0, t=0, mortes=0, mapas={}, vez=0; const K=()=>Object.values(S.kills).reduce((a,b)=>a+b,0);
  for (;S.lv<fim&&t<horas*3600;t+=1/20) { if (t>=vez) { vez=t+40; if (feita()) claimQuest(); arruma(); const q=QUESTS[S.q], al=q&&Object.keys(MAPS).find(i=>MAPS[i].mobs.includes(q.m)||MAPS[i].boss===q.m), L=campo(), i=al&&MOBS[q.m].lv>=S.lv-14&&MOBS[q.m].lv<=S.lv+(MOBS[q.m].boss?-1:2)&&Math.floor(t/900)%2===0?al:L[Math.floor(t/1200)%L.length]; if (S.map!==i||P.dead) { enterMap(i); P.noPortal=1e9; t+=6; } }
    if (P.dead) { mortes++; P.dead=false; P.hp=D.hpM*.6; P.sp=D.spM*.6; t+=25; enterMap(S.map); P.noPortal=1e9; continue; }
    const q=missao(), b=mobs.find(m=>m.T.boss); if (b&&S.lv>=b.T.lv-1&&(q&&q.m===b.T.id||S.lv>=b.T.lv+3)&&P.hp>D.hpM*.3) chefeBot(b); else if (P.target&&P.target.T.boss) P.target=null;
    tick(1/20); mapas[S.map]=(mapas[S.map]||0)+1/20; if (feita()) claimQuest();
    const d=Math.floor(S.lv/5)*5; if (d>ult) { ult=d; R.push([S.lv,S.job,CLASSES[S.cls].n,+(t/3600).toFixed(2),K(),mortes,S.q,S.money]); } }
  return {R,horas:+(t/3600).toFixed(2),mortes,abates:K(),cartas:Object.keys(S.cards).length,unicos:S.inv.filter(i=>ITEMS[i.id].uni).length,mapas:Object.fromEntries(Object.entries(mapas).map(([k,v])=>[k,Math.round(v/60)+'min']))}; }
function desperto(cls,n,forte,lenda=0) { montar(cls); S.difMax=30; if (lenda) { S.lenda=lenda; S.pts=lenda; autoStats(); for (const id in MOBS) S.kills[id]=MOBS[id].boss?30:Math.min(1500,lenda*12); grausC=null; } if (forte) { for (const s in S.eq) { const it=eqItem(s); it.r=10; it.q=3; if (forte>1) it.d=Math.max(0,n-1); it.x=sorteiaBonus(ITEMS[it.id].slot,4,3); it.xt=4; } } S.kills.algodao=1; S.difMax=30; S.dif=n; enterMap('pico'); P.noPortal=1e9; S.auto=true; S.use={p1:0,p2:0,p3:99,s1:0,s2:99}; calc(); P.hp=D.hpM; P.sp=D.spM; P.dead=false; const k0=Object.values(S.kills).reduce((a,b)=>a+b,0); let t=0, m=0; const T=monstro('raposa',n), B=monstro('algodao',n); for (;t<180;t+=1/20) { if (P.dead) { m++; P.dead=false; P.hp=D.hpM; enterMap('pico'); P.noPortal=1e9; t+=10; } S.auto=true; for (const x of mobs) if (x.T.lv>S.lv+2&&!x.T.boss&&dist(x,P)<200) x.angry=3; if (!P.target) { const x=mobs.filter(x=>!x.T.boss).sort((a,b)=>dist(a,P)-dist(b,P))[0]; if (x) { x.angry=3; P.target=x; } } tick(1/20); }
  return [((Object.values(S.kills).reduce((a,b)=>a+b,0)-k0)/3).toFixed(1),m,T.lv,T.hp,T.atk,B.hp]; }`;
module.exports = { BOT };
if (require.main === module) {
  const [a, b, c] = process.argv.slice(2);
  if (a === 'desperto') for (const cls of (b || 'solar,tempestario,falcoeiro').split(',')) for (const f of [0, 1, 2]) for (const n of (c || '0,1,3,6,10,15,20,30').split(',').map(Number)) { const { no } = comHeroi({ semente: 5 }); no(PREP); no(BOT); const [k, m, lv, hp, atk, bh] = no(`desperto('${cls}',${n},${f},${f > 1 ? n * 4 : 0})`); console.log(cls.padEnd(12), ['comum +5    ', 'lendário +10', 'desperto+Lenda'][f], 'desperto', String(n).padStart(2), `abates/min ${k}  mortes em 3 min ${m}  (comum nv ${lv}: vida ${hp}, ataque ${atk}; dragão ${bh})`); }
  else { const { no } = comHeroi({ semente: 5 }); no(`const ALVO='${a || 'solar'}'`); no(BOT); const r = no(`campanha(${+(b || 50)},${+(c || 40)})`); for (const l of r.R) console.log(`nível ${l[0]} classe ${l[1]} ${l[2]}: ${l[3]}h, ${l[4]} abates, ${l[5]} mortes, missão ${l[6]}, ${l[7]} avelãs`); delete r.R; console.log(a || 'solar', JSON.stringify(r)); }
}
