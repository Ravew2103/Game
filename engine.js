// ===== Motor: estado, regras e combate. O desenho da cena fica em render.js e os efeitos em fx.js =====
let S = null, D = {}, P = null, time = 0, paused = true, map = null;
let mobs=[], drops=[], shots=[], zones=[], warns=[], decor=[], npcs=[], portals=[];
const UI = { toast(){}, hud(){}, refresh(){}, npc(){}, save(){}, quest(){}, dead(){}, levelUp(){}, ending(){} }; // preenchido em ui.js

function newState(name, look) {
  return { v:1, nov:NOVIDADE, name, look, cls:'aprendiz', lv:1, xp:0, job:1, jxp:0, pts:12, spts:1, stats:{str:3,agi:3,vit:3,int:3,dex:3,luk:3,car:3,sab:3,ten:3}, dons:{}, skills:{golpe:1}, bar:['golpe',null,null,null,null], aura:null, runas:{}, siner:1,
    money:50, uid:1, inv:[{u:1,id:'adaga0',r:0,s:1,c:[]}], eq:{arma:1}, cards:{}, found:{}, use:{p1:10,s1:3}, ore:0, junk:{}, q:0, qn:0, qv:3, dif:0, difMax:0, azar:{}, kills:{}, maps:['vila','campos'], map:'vila', bossT:{}, play:0, auto:false, t:Date.now() };
}
const lineage = id => { const l=[]; while (id) { l.unshift(id); id=CLASSES[id].from; } return l; };
const classSkills = () => lineage(S.cls).flatMap(c => CLASSES[c].sk);
const eqItem = s => S.inv.find(i => i.u===S.eq[s]);
const canUse = it => { const I=ITEMS[it.id]; return S.lv>=TIER_LV[I.t] && (I.slot!=='arma' || CLASSES[S.cls].weap.includes(I.w)); };
function itemBonus(it) { const I=ITEMS[it.id], o={}; for (const [k,v] of Object.entries(baseItem(I))) o[k] = (k==='atk'||k==='matk'||k==='def')&&v>0 ? Math.round((v*(1+it.r*.08)+(it.r>0?it.r:0))*(1+(it.d||0)*DESP_ITEM)) : v; if (!it.x) return o; const k=it.xt==null?1:(.45+faixa(S.lv)*.1375)/(.45+it.xt*.1375); return mergeB(o,k===1?it.x:Object.fromEntries(Object.entries(it.x).map(([a,v])=>[a,Math.round(v*k)]))); }

// Soma tudo: atributos, equipamentos, cartas, passivas, buffs e marcos
function calc() {
  const b = {}, F=[]; const add = (o,k=1,de) => { const q={}; for (const i in o) if (i==='el') b.el=o.el; else { b[i]=(b[i]||0)+o[i]*k; q[i]=o[i]*k; } if (de) F.push([de,q]); };
  const pc=lePecas(); D.fx=pc.fx; D.conj=pc.cj; pc.extra.forEach(([n,o])=>add(o,1,n));
  const worn = [];
  for (const s in S.eq) { const it=eqItem(s); if (it) { add(itemBonus(it),1,ITEMS[it.id].n); it.c.forEach(m => { add(MOBS[m].card.b,1,'Carta '+MOBS[m].n); worn.push(m); }); } }
  D.combos = COMBOS.filter(c => c.c.every(m => worn.includes(m))); D.combos.forEach(c => add(c.b,1,'Combo '+c.n));
  for (const id of classSkills()) if (SK[id].t==='pas' && S.skills[id]) add(SK[id].b, skEff(S.skills[id]),SK[id].n);
  if (S.aura&&!S.skills[S.aura]) S.aura=null; if (P) P.buffs=S.aura?[{id:S.aura,lv:S.skills[S.aura],t:Infinity}]:[]; const auraK=1+S.stats.car*.004+((b.auraP||0)+(MILES.car[10](Math.floor((S.stats.car+(b.car||0)+(b.all||0))/10)).auraP||0))/100; if (S.aura) add(SK[S.aura].b, skEff(S.skills[S.aura])*auraK,'Aura '+SK[S.aura].n);
  jornadaBonus().forEach(([o,n])=>add(o,1,n));
  bonusForma().forEach(([o,k,n])=>add(o,k,n));
  const C=CLASSES[S.cls], st={}; for (const k in STATS) st[k]=S.stats[k]+(b[k]||0)+(b.all||0);
  const w=eqItem('arma'), I=w&&ITEMS[w.id], ty=I?I.w:null, main = ty==='arco' ? st.dex : ty==='baralho' ? st.luk*.7+st.dex*.4 : ty==='adaga' ? st.str*.72+st.agi*.38 : st.str;
  for (const k in STATS) add(mileSum(k,st[k],ty),1,'Marcos de '+STATS[k]);
  Object.assign(D, { b, st, wtype:ty, wt:I?I.t:0, el:b.el||'neutro', range:P&&P.forma?62:ty?WEAPONS[ty].range:44,
    atk:((b.atk||0)+4+main*1.6+st.dex*.25+st.luk*.2+S.lv*.6)*(1+(b.atkP||0)/100),
    matk:((b.matk||0)+4+st.int*1.6+S.lv*.6)*(1+(b.matkP||0)/100),
    def:((b.def||0)+st.vit*.6)*(1+(b.defP||0)/100), hit:88+st.dex*.9+S.lv+(b.hit||0), flee:S.lv+st.agi+(b.flee||0), pd:b.pd||0,
    crit:2+st.luk*.35+(b.crit||0), critD:1.5+(b.critD||0)/100, aspd:clamp((1.1-st.agi*.006-st.dex*.0015)/(1+(b.aspdP||0)/100),.26,1.2),
    hpM:Math.round((70+S.lv*14*C.hp)*(1+st.vit*.013)*(1+(b.hpP||0)/100)), spM:Math.round((26+S.lv*3.4*C.sp)*(1+st.int*.013)*(1+(b.spP||0)/100)),
    spd:138*(1+(b.spd||0)/100), aura:auraK, ajud:1+st.car*.008+(b.ajudP||0)/100, mal:1+st.sab*.008+(b.malP||0)/100, zona:1+st.sab*.005+(b.zonaP||0)/100, esc:1+st.ten*.01+(b.escP||0)/100, escMax:.35+Math.min(.2,st.ten*.002), desc:Math.min(.3,st.car*.003), manaR:1+st.sab*.012, fontes:F, cast:clamp(1-st.dex*.007-(b.castP||0)/100,.1,1), cd:clamp(1-(b.cdP||0)/100,.4,1), regen:1+(b.regen||0)/100+st.vit*.01 });
  if (tenho('corpulento')) { D.atk+=D.hpM*.015; D.matk+=D.hpM*.015; }
  if (P) { P.hp=Math.min(P.hp,D.hpM); P.sp=Math.min(P.sp,D.spM); }
  freshLook();
}

// ----- Mapa -----
function rng(seed) { return () => (seed=(seed*16807)%2147483647)/2147483647; }
// Cartas e equipamentos que ficaram no chão vão para a bolsa ao sair do mapa
const recolher = () => { for (const d of drops.splice(0)) if (d.kind==='eq'||d.kind==='card') collect(d); };
function enterMap(id, from) {
  recolher(); if (P) P.masc=0;
  map = MAPS[id]; map.id = id; S.map = id; if (!S.maps.includes(id)) { S.maps.push(id); UI.toast('Novo mapa: '+map.n,'gold'); }
  mobs=[]; drops=[]; shots=[]; zones=[]; aliados=aliados.filter(a=>a.s.seg&&!a.trap); warns=[]; pocas=[]; portals=[]; timers=[]; parts=[]; texts=[]; fxU=[]; fxO=[]; gibs=[]; corpses=[]; freeze=slowT=trauma=punch=flashA=hurtA=0;
  dropChunks(); buildTerrain(id); G.quota=99; npcs = id==='vila' ? NPCS.map(n=>({...n})) : [];
  const E=map.entry, T=G.T; if (map.prev) portals.push({x:E.prev[0],y:E.prev[1],to:map.prev}); if (map.next) portals.push({x:E.next[0],y:E.next[1],to:map.next}); if (map.lado) portals.push({x:E.lado[0],y:E.lado[1],to:map.lado,lado:1}); map.bossPos=T.boss?{x:T.boss[0],y:T.boss[1]}:null;
  const at=from===map.next&&from?[E.next[0]-82,E.next[1]]:from===map.prev&&from?[E.prev[0]+82,E.prev[1]]:id==='vila'?[900,1035]:map.lado&&(from===map.lado||!E.prev)?[E.lado[0],E.lado[1]+(E.lado[1]>WORLD/2?-92:92)]:[E.prev[0]+82,E.prev[1]];
  P.x=at[0]; P.y=at[1]; P.tx=null; P.target=null; P.queue=null; P.cast=null; P.sit=false; P.sw=null; P.kx=P.ky=0; P.noPortal=1.2; for (const a of aliados) { a.x=P.x+rnd(-40,40); a.y=P.y+rnd(-24,24); } cam.x=P.x; cam.y=P.y-26;
  for (const o of G.tocas) { o.esp=0; for (let i=0;i<o.n;i++) nasce(o); }
  spawnLife(); mapCard=2.6; prewarm(); warm(120); UI.hud(true); UI.save();
}
let mapCard=0; // letreiro com o nome do lugar ao chegar
// Cada espécie nasce no próprio território, longe do herói
function nasce(o,T) { let x=o.x, y=o.y, bom=-1; for (let i=0;i<30&&bom<2;i++) { const a=rnd(0,TAU), q=o.r*Math.sqrt(Math.random()), X=o.x+Math.cos(a)*q, Y=o.y+Math.sin(a)*q/1.4; if (blocked(X,Y,20)||inWater(X,Y)) continue; const d=dist({x:X,y:Y},P), v=d>200?2:d/200; if (v>bom) { bom=v; x=X; y=Y; } } const m=spawn(o.m,x,y); m.toca=o; if (T) { m.T=T; m.hp=m.gh=T.hp; } return m; }
function spawn(id, x, y, minion) {
  const T=monstro(id,S.dif), [x0,y0,x1,y1]=G.T.bounds; if (x==null) for (let i=0;i<40;i++) { x=rnd(x0+30,x1-30); y=rnd(y0+30,y1-30); if (G.T.sea&&y>seaY(G.T,x)-40) continue; if (dist({x,y},P)>230 && !(G.arena&&Math.hypot(x-G.arena.x,(y-G.arena.y)*1.3)<215) && !blocked(x,y,20)) break; }
  const m={T,x,y,hx:x,hy:y,hp:T.hp,face:1,at:rnd(.3,1),t:rnd(0,9),wait:rnd(0,3),st:{},flash:0,minion,born:.35,sk:1.6,n:0,esp:rnd(1,3),phase:0,kx:0,ky:0,sq:0,stag:0,stagCd:0,wind:0,windD:.3,poise:0,broken:0,gh:T.hp,ghT:0}; mobs.push(m); return m;
}

// ----- Combate -----
const mobHeight = m => m.T.boss?88:42;
const isMelee = () => !!P.forma || D.wtype!=='arco' && D.wtype!=='cajado' && D.wtype!=='baralho';
const reach = m => D.range+(m.T.size-1)*22;
const later = (d,f) => timers.push({d,f}); let timers=[];
const elCol = el => el==='neutro' ? '#ffe2a8' : ELEMENTS[el].c;
function faceTo(o) { const dx=o.x-P.x, dy=o.y-P.y; if (Math.abs(dx)>3) P.face=dx<0?-1:1; P.up = dy<-10 && -dy>Math.abs(dx)*.75; }
function aggro(m) { m.angry=8; }

// o: mult, mag, el, crit, st, leech, sure (não erra), heavy (golpe forte), lite (golpe rápido), quiet (pulso de zona), sx/sy (de onde veio), tot (soma de vários golpes)
function hurtMob(m, o) {
  if (m.hp<=0) return; const T=m.T, b=D.b, el=(o.mag&&tenho('fazdeconta')&&fracoA(T.el))||(o.el==='neutro'||!o.el?(o.mag?'neutro':D.el):o.el), top=m.y-mobHeight(m);
  if (!o.mag && !o.sure && Math.random()*100 > clamp(D.hit-T.lv*1.55+8,25,100)) { text(m.x,top,'Errou','#e8e2dc'); aggro(m); return; }
  const F=forcaDe(m,o,el), crit = Math.random()*100 < D.crit*(o.mag?.6:1)+(o.crit||0)+F.c;
  let d=F.k*(o.mag?D.matk:D.atk)*o.mult*rnd(.92,1.08)*elMult(el,T.el)*(1+(b['d_'+T.el]||0)/100)*(T.boss?1+(b.boss||0)/100:1)*(crit?(D.critD+(m.st.marca>0?.12*tem('pontofraco'):0))*(tenho('trevo5')&&Math.random()<.25?2:1):1)*(m.broken>0?1.25:1);
  d=Math.max(1,Math.round(d*100/(100+T.def))); m.hp-=d; if (!(m.flt>time)) { m.flash=crit||o.heavy?.1:.07; m.flt=time+(T.boss?.2:.1); } m.ghT=.3; aggro(m);
  // --- peso do golpe: empurrão, tranco, amassado, tremor e pausa
  let dx=m.x-(o.sx??P.x), dy=m.y-(o.sy??P.y); const L=Math.hypot(dx,dy)||1; dx/=L; dy/=L; const hv=!o.quiet&&(o.heavy||crit), col=elCol(el);
  if (!o.quiet) {
    const k=(o.kb??(hv?230:o.lite?36:84))/T.wt; m.kx+=dx*k; m.ky+=dy*k*.8; m.sq=hv?1:.62; m.sdx=dx;
    if (hv?!T.boss:!(m.stagCd>0)) { m.stag=Math.max(m.stag,(hv?.36:.14)/(T.boss?3:1)); m.stagCd=hv?.7:.55; if (hv) { m.wind=0; m.at=Math.max(m.at,.5); } }
    hitMark(m,{dx,dy,col,crit,heavy:o.heavy,lite:o.lite,mag:o.mag}); if (!o.lite||crit) chunks(m,crit?6:o.heavy?4:2,Math.atan2(dy,dx),crit?230:150);
    hitstop(crit?.1:o.heavy?.075:o.lite?.018:Math.min(.045,D.aspd*.1)); quake(crit?.32:o.heavy?.24:o.lite?.05:.11,dx,dy); if (hv) punch=Math.min(1,punch+(crit?.8:.45)); SFX.impact(T.mat,hv?1.25:1,crit,o.lite);
  } else { m.sq=Math.max(m.sq,.45); if (o.kb) { m.kx+=dx*o.kb/T.wt; m.ky+=dy*o.kb/T.wt; } burst(m.x,m.y-mobHeight(m)*.45,col,3,80,20); SFX.impact(T.mat,.7,crit,!crit); }
  dmgNum(m.x,top+4,d,{crit,dx,lite:o.lite||o.quiet,w:d/(T.boss?D.hpM*.7:T.hp*.6),col:el==='neutro'?'#ffffff':shade(ELEMENTS[el].c,.5)});
  if (o.tot) { const t=o.tot; t.v+=d; if (!t.tx||t.tx.t>=t.tx.d) texts.push(t.tx={k:'tot',s:'',t:0,d:1.1,x:m.x,y:top-26}); t.tx.s=t.v.toLocaleString('pt-BR'); t.tx.t=0; t.tx.x=m.x; t.tx.y=top-26; }
  if (T.boss) { if (!(m.imune>0)) m.poise+=d*(hv?1.4:1); if (m.poise>=T.hp*.22&&!(m.broken>0)) { m.poise=0; m.imune=12; m.broken=2.2; m.wind=0; m.dash=null; m.st.stun=Math.max(m.st.stun||0,1.6); text(m.x,top-24,'Guarda quebrada!','#ffe27a',true); SFX.broke(); hitstop(.16); quake(.7); flash(.3,'#fff3c4'); fx('ring',{x:m.x,y:m.y,r:130,w:18,col:'#ffe27a',d:.5}); chunks(m,14,Math.atan2(dy,dx),260); } }
  const leech=(b.leech||0)+(o.leech||0)+(aoAcertar(m,o,el,crit,d)||0); if (leech&&!o.re&&!o.al) heal(d*leech/100,true);
  const tryS=(s,ch,dur)=>{ if (Math.random()*100<ch) { if (s==='stun'&&T.boss) { if (m.stunCd>0) return; m.stunCd=7; dur*=.35; } if (s==='stun') aoAtordoar(m); poeMal(m,s,dur); if (s==='stun') m.wind=0; } };
  if (o.s&&o.s.gasta&&!o.re&&m.hp>0) gastou(m,o.s);
  if (o.st) tryS(o.st[0],o.st[1]+(o.st[0]==='stun'?0:2*(o.lv||1)),o.st[2]);
  if (!o.quiet&&!o.re) { if (b.p_burn) tryS('burn',b.p_burn,4); if (b.p_poison) tryS('poison',b.p_poison,5); if (b.p_stun) tryS('stun',b.p_stun,1); if (b.p_slow) tryS('slow',b.p_slow,3); }
  if (m.hp<=0) kill(m,dx,dy,hv);
}
function kill(m,dx=0,dy=0,hv) {
  const T=m.T, i=mobs.indexOf(m); m.hp=0; if (i<0) return; mobs.splice(i,1); if (P.target===m) { P.target=null; P.queue=null; }
  // o corpo voa na direção do golpe antes de sumir
  const v=T.boss?60:(hv?270:170)/Math.sqrt(T.wt); corpses.push({T,x:m.x,y:m.y,z:0,vx:dx*v,vy:dy*v*.7,vz:T.boss?90:hv?250:180,rot:0,vr:(dx<0?-1:1)*(T.boss?.5:hv?10:6),t:0,d:T.boss?1.5:.44,face:m.face,ph:m.t});
  chunks(m,T.boss?30:hv?12:7,Math.atan2(dy,dx),T.boss?280:200); SFX.kill(T.boss); burst(m.x,m.y-16,'#fff8e0',T.boss?30:9,T.boss?240:130);
  aoCair(m); aoMatar(m);
  const k = m.minion ? .3 : 1, gap = T.lv-S.lv, f = gap<-8?.35:gap>8?.7:1;
  gainXp(T.xp*k*f*(1+(D.b.xpP||0)/100), T.xp*.72*k*f*(1+(D.b.xpP||0)/100));
  contaMorte(T); quest('kill',T.id); rastroAlfa(m);
  if (!m.minion) { const L=(1+D.st.luk*.006+(D.b.dropP||0)/100+grau(T.id)*.04)*(T.alfa?8:1), dr=(kind,o)=>{ const q={x:m.x+rnd(-30,30)*T.size,y:m.y+rnd(-14,20)*T.size,kind,t:-.2,...o}; collide(q,6); drops.push(q); };
    dr('money',{n:Math.round((4+T.lv*2.2)*rnd(.8,1.3)*(T.boss?18:T.alfa?8:1)*(1+S.dif*.05)*(tenho('capacetemina')?1.6:1))});
    if (Math.random()<.42*L||T.boss) dr('junk',{id:T.id});
    if (Math.random()<.07*L) dr('use',{id:T.lv<14?'p1':T.lv<33?'p2':'p3'}); if (Math.random()<.04*L) dr('use',{id:T.lv<25?'s1':'s2'});
    if (Math.random()<.05*L*(tenho('capacetemina')?3:1)) dr('ore',{n:1}); if (T.boss||T.alfa) dr('ore',{n:T.boss?4:3}); for (const it of sorteiaTesouro(T,L)) { dr('eq',{it}); }
    const tier=T.boss?clamp((T.lv/10|0),1,4):T.lv<8?0:T.lv<17?1:T.lv<27?2:T.lv<38?3:4;
    for (let i=0;i<(T.boss?2:1);i++) if (T.boss||T.alfa||Math.random()<.03*L) dr('eq',{it:randomEq(tier,sorteiaRar(T.boss||T.alfa))});
    const az=S.azar[T.id]=(S.azar[T.id]||0)+1; if (Math.random()<(T.boss?.18:.014)*L||az>=azarMax(T)) { S.azar[T.id]=0; dr('card',{id:T.id}); }
    if (T.boss) { S.bossT[map.id]=S.play+150; UI.toast(T.n+' foi derrotado!','gold'); SFX.up(); hitstop(.24); slowT=1.2; quake(1); flash(.8,'#fffbe6'); for (let i=0;i<5;i++) later(.08+i*.13,()=>{ const x=m.x+rnd(-50,50), y=m.y+rnd(-20,20); fx('spark',{x,y:y-30,r:rnd(50,90),n:8,col:'#ffe27a',d:.3}); fx('ring',{x,y,r:90+i*22,w:14,col:'#ffe9b8',d:.45}); quake(.25); SFX.kill(false); }); if (T.id==='algodao') { if (S.dif>=S.difMax&&S.difMax<DESP_MAX) { S.difMax=S.dif+1; UI.toast('Mundo Desperto '+S.difMax+' liberado! Veja no Mapa','gold'); } if (!S.dif) UI.ending(); } UI.save(); } }
}
const azarMax = T => T.boss?8:100; // depois de tantas derrotas sem a carta, ela é garantida
const sorteiaRar = boss => { const r=Math.random()*100/(1+S.dif*.06)/(tenho('bolsofurado')?1.5:1); return boss ? (r<14?3:r<52?2:1) : (r<3?3:r<14?2:r<42?1:0); };
function randomEq(t,q=0) { const s=pick(Object.keys(SLOTS)), meu=Math.random()<.7, L=POOL[s].filter(f=>s!=='arma'||!meu||CLASSES[S.cls].weap.includes(ITEMS[f+t].w)); return makeEq(pick(L)+t,undefined,q); }
function makeEq(id, slots, q=0) { const arma=ITEMS[id].slot==='arma', r=Math.random(); return { u:++S.uid, id, r:0, ...(S&&S.dif?{d:S.dif}:{}), s: slots??(arma ? (r<.12?3:r<.4?2:r<.85?1:0) : (r<.6?1:0)), c:[], ...(q?{q,x:sorteiaBonus(ITEMS[id].slot,ITEMS[id].t,q)}:{}) }; }
function gainXp(x,j) {
  x=Math.round(x); j=Math.round(j); const tier=CLASSES[S.cls].tier;
  if (S.lv<MAX_LV) { S.xp+=x; while (S.lv<MAX_LV && S.xp>=xpNeed(S.lv)) { S.xp-=xpNeed(S.lv); S.lv++; S.pts+=pointsAt(S.lv); calc(); P.hp=D.hpM; P.sp=D.spM; levelFx('Nível '+S.lv+'!'); } if (S.lv>=MAX_LV) S.xp=0; } else ganhaLenda(x);
  if (S.job<JOB_CAP[tier]) { S.jxp+=j; while (S.job<JOB_CAP[tier] && S.jxp>=jobNeed(tier,S.job)) { S.jxp-=jobNeed(tier,S.job); S.job++; S.spts++; levelFx('Classe '+S.job+'!',1); if (tier<2 && S.job===JOB_CHANGE[tier]) UI.toast('Você já pode evoluir! Toque em Evoluir de classe','gold'); } if (S.job>=JOB_CAP[tier]) S.jxp=0; }
  quest('job');
}
function levelFx(s,job) { SFX.up(); text(P.x,P.y-(job?104:86),s,job?'#9fe3ff':'#ffe27a',true); fx('pillar',{x:P.x,y:P.y,r:job?30:42,col:job?'#7fd0f5':'#ffd23e',d:.9}); fx('ring',{x:P.x,y:P.y,r:120,w:14,col:job?'#7fd0f5':'#ffe27a',d:.6}); rise(P.x,P.y,job?['#7fd0f5','#ffffff']:['#ffe27a','#ffffff','#f7a8c4'],26,28,'dot'); }
function heal(v,quiet,hab) { const o=P.hp; curou(v,o+v-D.hpM,hab); P.hp=Math.min(D.hpM,P.hp+v); if (!quiet && P.hp-o>=1) text(P.x,P.y-80,'+'+Math.round(P.hp-o),'#8ff0a0'); }
function hurtP(d, src, o={}) { // o.sure: área vermelha, não dá para esquivar no atributo
  if (P.dead||P.inv>0) return; if (P.roll) { if (!P.roll.ok) { P.roll.ok=1; text(P.x,P.y-78,'Esquivou!','#bfe8ff'); } return; } const T=src.T; if (!o.sure&&P.grace>time) return; // logo depois de apanhar há um respiro, para um bando não derrubar de uma vez
  if (!o.sure) { if (Math.random()*100<D.pd) { text(P.x,P.y-78,'Esquiva perfeita!','#ffe27a'); SFX.swing('adaga',0); return; } if (!tenho('armaduralata')&&Math.random()*100 < clamp((D.flee-T.lv*1.35)*.75+6,3,75)) { text(P.x,P.y-78,'Esquivou','#bfe8ff'); return; } }
  if (tenho('carapaca')&&espera('carap',12)) { text(P.x,P.y-78,'Crocante!','#ffe2a8',true); SFX.impact('duro',1); burst(P.x,P.y-24,'#e8b872',12,180,40); P.grace=time+.34; return; }
  if (tenho('penico')&&!o.sure&&Math.random()<.15) { text(P.x,P.y-78,'Clang!','#dfe6ec',true); SFX.impact('metal',1); P.grace=time+.34; return; }
  d=Math.max(1,Math.round(d*rnd(.9,1.1)*(1-D.def/(D.def+70+T.lv*5))*(1-clamp((D.b.res||0),0,60)/100)*(1-clamp(tesouroRes()+oficioRes(),0,55)/100)*(o.sure?(1-clamp(D.b.areaR||0,0,40)/100)*(T.boss&&T.lv>=30?1.15:1):1))); if (P.esc>0) { const q=Math.min(P.esc,o.sure&&!o.leve?Math.round(d*.6):d); P.esc-=q; d-=q; if (!d) { text(P.x,P.y-78,'Escudo','#ffe9a8'); P.grace=time+.34; apanhou(src,0); return; } } P.hp-=d; apanhou(src,d); P.grace=time+.34; P.ghT=.35; P.hurt=.26; P.sit=false;
  let dx=P.x-(o.sx??src.x), dy=P.y-(o.sy??src.y); const L=Math.hypot(dx,dy)||1, r=d/D.hpM; dx/=L; dy/=L; const k=o.leve?0:o.sure?240:60+r*260; P.kx+=dx*k; P.ky+=dy*k*.8;
  dmgNum(P.x,P.y-60,d,{col:'#ff8a7a',dx,w:r*2.4}); P.hk=clamp(.2+r*5,.2,1); fx('spark',{x:P.x-dx*6,y:P.y-26,r:15+r*95,n:7,col:'#ff6a4d',d:.18}); // golpe fraco marca pouco, golpe forte marca muito
  streaks(P.x,P.y-26,'#ffb09a',6,Math.atan2(dy-.4,dx),.8,240); quake(.1+r*1.6,dx,dy); hurtA=Math.max(hurtA,clamp(.14+r*4,0,1)); if (r>.05) hitstop(.045+Math.min(.07,r*.3)); SFX.hurt(clamp(.45+r*4,.45,1.3));
  if (!P.target && !P.solto && src.hp>0 && !P.moveKey && P.tx==null && !hold) P.target=src;
  if (P.hp<=0&&tenho('ampulheta')&&espera('ampul',90)) { P.hp=Math.round(D.hpM*.4); P.inv=1.5; text(P.x,P.y-104,'Mais uma volta!','#ffd98a',true); fx('ring',{x:P.x,y:P.y,r:150,w:18,col:'#ffd98a',d:.5}); SFX.up(); }
  if (P.hp<=0) { P.hp=0; P.dead=true; P.masc=0; largaForma(); P.calor=0; P.deadT=0; P.target=null; P.cast=null; P.sw=null; P.tx=null; P.queue=null; if (S.lv<MAX_LV) S.xp=Math.max(0,Math.round(S.xp-xpNeed(S.lv)*.02)); burst(P.x,P.y-20,'#ffffff',20); slowT=.7; quake(.6); UI.dead(); }
}
function respawn() { P.dead=false; P.buffs=[]; calc(); P.hp=D.hpM*.6; P.sp=D.spM*.4; P.inv=1; enterMap('vila'); }

// ----- Ataque básico: três golpes em sequência, o terceiro é pesado -----
function startSwing(m) {
  const c=P.combo=time-P.lastSw<D.aspd+.8?(P.combo+1)%3:0, d=Math.min(D.aspd*.94,.5), sw=P.sw={t:0,d,c,w:D.wtype,h:.4}, ml=isMelee(), col=elCol(D.el);
  P.lastSw=time; P.at=D.aspd; faceTo(m); SFX.swing(D.wtype,c);
  if (ml) later(Math.max(0,d*sw.h-.035),()=>{ if (P.sw===sw&&!P.dead) swingArc(m.hp>0?m:{x:P.x+P.face*30,y:P.y,T:{size:1}},c,D.el==='neutro'?['#ffe2a8','#ffe2a8','#ffb95a'][c]:col); });
  later(d*sw.h,()=>{ if (P.sw!==sw||P.dead) return; if (m.hp<=0) { m=nearest(reach({T:{size:1}})+10); if (!m) return; }
    const o={mult:(c===2?1.4:1)*(D.wtype==='cajado'?P.forma?1.15:.75:1),mag:D.wtype==='cajado',el:D.el,heavy:c===2,basico:1};
    if (!ml) { shots.push({x:P.x+P.face*16,y:P.y-28,m,o,col:D.wtype==='arco'||D.wtype==='baralho'?'#fff3d3':D.el==='neutro'?'#8fc8ff':col,sp:c===2?640:540,vis:D.wtype==='arco'?'flecha':D.wtype==='baralho'?'carta':'orbe',big:c===2,tr:[]}); return; }
    if (dist(m,P)>reach(m)+34) { text(m.x,m.y-mobHeight(m),'Longe','#e8e2dc'); return; }
    hurtMob(m,o); if (c===2) { groundHit(m.x,m.y,24*m.T.size); for (const q of [...mobs]) if (q!==m&&q.hp>0&&dist(q,P)<reach(q)+16&&(q.x-P.x)*(m.x-P.x)+(q.y-P.y)*(m.y-P.y)>0) hurtMob(q,{...o,mult:o.mult*.5,heavy:false,lite:true,basico:0}); } });
}

// ----- Habilidades -----
const skMult = (s,l) => (s.m+s.ml*(skEff(l)-1))/100;
const donoSk = id => Object.keys(CLASSES).find(c=>CLASSES[c].sk.includes(id));
function skillInfo(id, l) { const s=skAtual(id); l=skEff(Math.max(1,l)); if (s.t==='pas'||s.t==='aura') return [bonusText(s.b,l),typeof s.d==='function'?s.d(l):s.d].filter(Boolean).join('. ');
   if (s.t==='heal') return `Cura ${Math.round(s.m+s.ml*(l-1))}% da vida, mais o ataque mágico`;
  const k=Math.round(s.m+s.ml*(l-1)), e=s.el!=='neutro'?` de ${ELEMENTS[s.el].n}`:''; let t=`${k}%${s.hits>1?' × '+s.hits:''} de dano ${s.mag?'mágico':'físico'}${e}`;
  t+={hit:' no alvo',bolt:' à distância',dash:' surgindo atrás do alvo',area:' em área',nova:' em volta de você',ground:` a cada 0,5s por ${nF(s.dur)}s`,ally:s.r?' em área':'',trap:' em área quando alguém pisa'}[s.t]; if (s.t==='ally') t=`Chama ${s.seg?'um ajudante que anda com você':'uma engenhoca que fica no lugar'} por ${nF(s.dur)}s. Ataca a cada ${nF(s.cad)}s: `+t; if (s.vida) t+=`. Custa ${nF(s.vida)}% da vida`; if (s.calor) t+=`. Dá ${s.calor} de Calor`; if (s.forma) { const F=FORMAS[s.forma]; t+=`. Você vira ${F.n} por ${F.d}s: ${F.tx}`; } if (s.esc) t+=`. Dá escudo de ${s.esc}% da vida`; if (s.da) t+='. Dá 1 '+CARGAS[donoSk(id)][0]; if (s.healz) t+='. Cura quem está dentro'; if (s.pull) t+='. Puxa os monstros para o centro'; if (s.leech) t+=`. Rouba ${s.leech}% de vida`; if (s.crit) t+=`. +${s.crit}% de crítico`; if (s.st) t+=`. ${chanceMal(s.st,l)}% de chance de ${s.st[0]==='stun'?'atordoar':'causar '+STATUS[s.st[0]]}`; if (s.em) t+=`. Quem está perto recebe ${Math.round(s.em*100)}%`; if (s.curaf) t+=`. Cura ${s.curaf}% da vida`; if (s.d2) t+='. '+s.d2; if (s.curac) t+=`. Cura ${nF(s.curac)}% da vida por carga gasta`; if (s.gasta) t+={ajudantes:`. Seus ajudantes disparam três vezes: +${Math.round(s.porG*100)}% por ajudante`,armadilhas:`. Detona todas as armadilhas com +35% de força. +${Math.round(s.porG*100)}% por armadilha`,divida:`. Cobra na hora o tempo guardado nos alvos, com +${Math.round(s.porG*100)}%`,calor:`. Gasta todo o Calor: até +${Math.round(s.porG*100)}% de dano`,escudo:`. Gasta o escudo: +${Math.round(s.porG*100)}% de dano por 1% de vida em escudo`,sangue:`. Gasta os sangramentos do alvo: +${Math.round(s.porG*100)}% por sangramento`,carga:`. Gasta ${CARGAS[donoSk(id)]?CARGAS[donoSk(id)][1]:'cargas'}: +${Math.round(s.porG*100)}% por ${CARGAS[donoSk(id)]?CARGAS[donoSk(id)][0]:'carga'}`,zonas:`. Suas zonas explodem e continuam ativas: até +${Math.round(s.porG*300)}% de dano`,marca:'. Em marcados, é sempre crítico e quase dobra',males:`. Gasta os males do alvo: +${Math.round(s.porG*100)}% por mal diferente`}[s.gasta]; return t; }
const spCost = (id,l) => Math.round(SK[id].sp*(1+(l-1)*.13)*(tenho('relogioparado')?1.5:1));
function nearest(r,calm,o=P) { let b=null,bd=r; for (const m of mobs) { if (m===o||(calm&&(m.T.boss&&!m.angry||m.skip>time))) continue; const d=dist(m,o); if (d<bd) { bd=d; b=m; } } return b; }
function useSkill(id) {
  const s=skAtual(id), l=S.skills[id]; if (!s||!l||P.dead||paused||s.t==='pas'||s.t==='aura') return; if (P.cast||(P.sw&&P.sw.sk&&P.sw.t<P.sw.d*.6)) return;
  if ((P.cds[id]||0)>0) return SFX.no(); if (P.sp<spCost(id,l)&&!vemGratis()) { SFX.no(); return UI.toast('Mana insuficiente'); } if (s.vida&&P.hp<=D.hpM*s.vida/100+1) { SFX.no(); return UI.toast('Vida insuficiente'); }
  P.sit=false; let m=null;
  if (['hit','bolt','area','dash'].includes(s.t) || (s.t==='ground'&&!s.self)) {
    m=P.target&&P.target.hp>0?P.target:nearest(330); if (!m) { SFX.no(); return UI.toast('Nenhum alvo por perto'); } P.target=m; P.solto=false;
    const need=s.t==='hit'?reach(m)+14:s.t==='dash'?270:265; if (dist(m,P)>need) { P.queue={id,need}; P.tx=null; return; } }
  P.queue=null; const ct=s.cast*D.cast; if (m) faceTo(m); if (ct>.12) { P.cast={id,t:0,d:ct,m}; P.sw=null; P.tx=null; SFX.cast(); } else fire(id,m);
}
function fire(id, m, eco) { // eco: força da repetição de graça
  const s=skAtual(id), l=S.skills[id], V=SKV[id]||{}, col=ELEMENTS[s.el].c; if (!l) return;
  let kf=eco||1; if (!eco) { const livre=s.mag&&Math.random()<.05*tem('eco'); if (livre) text(P.x,P.y-92,'Eco!','#9fd4ff',true); else P.sp-=spCost(id,l); P.cds[id]=livre?.2:s.cd*D.cd; P.gratis=0; kf=aoUsar(id,s); if (P.gratis) { P.gratis=0; P.cds[id]=.2; } ecos(id,s,m); } if (m) faceTo(m);
  const o={mult:skMult(s,l)*kf,s,mag:s.mag,el:s.el,crit:s.crit,st:s.st,leech:s.leech,lv:l,sure:s.t!=='hit',tot:s.hits>1?{v:0}:null}, many=s.hits>1;
  const inside=(x,y,r)=>mobs.filter(q=>q.hp>0&&Math.hypot(q.x-x,(q.y-y)*1.25)<r+(q.T.size-1)*20), pose=(d,k)=>{ P.sw={t:0,d,c:2,w:D.wtype,k,sk:id,h:.3}; P.at=Math.max(P.at,d); P.lastSw=-9; };
  const land=(x,y,r)=>{ if (V.land) V.land(x,y,r); else { fx('ring',{x,y,r,w:12,col,d:.36}); fx('shock',{x,y,r,col,d:.3}); burst(x,y,col,16,r*2,30); } inside(x,y,r).forEach(q=>hurtMob(q,{...o,heavy:true,sx:x,sy:y})); };
  if (s.t!=='hit') SFX.el(s.el);
  if (s.t==='hit') { pose(.2+s.hits*.1,'melee'); SFX.swing(D.wtype,2); if (s.el!=='neutro') SFX.el(s.el);
    for (let i=0;i<s.hits;i++) later(.1+i*.1,()=>{ if (P.dead) return; let q=m; if (q.hp<=0) { q=nearest(D.range+46); if (!q) return; } faceTo(q); if (P.sw&&P.sw.sk===id) P.sw.i=i; if (i) SFX.swing(D.wtype,i%2); V.swing?V.swing(q,i):swingArc(q,i%3,elCol(s.el)); hurtMob(q,{...o,heavy:!many||i===s.hits-1,lite:s.hits>2&&i<s.hits-1}); }); }
  else if (s.t==='bolt') { pose(.32,'cast');
    if (V.fall) { V.fall(m); later(V.dl,()=>{ const q=m.hp>0?m:nearest(120,false,m)||null; if (V.hit) V.hit(q||m); if (q) hurtMob(q,{...o,heavy:true}); }); }
    else for (let i=0;i<s.hits;i++) later(.07+i*.1,()=>{ if (!P.dead) shots.push({x:P.x+P.face*16,y:P.y-28,m,o:{...o,heavy:!many,lite:s.hits>2},col,sp:560,big:!many,vis:V.shot||'orbe',V,tr:[]}); }); }
  else if (s.t==='area') { const x=m.x,y=m.y; pose(.36,'cast'); if (V.cast) V.cast(x,y,s.r); later(V.dl??.12,()=>land(x,y,s.r)); }
  else if (s.t==='nova') { pose(.4,'spin'); SFX.swing(D.wtype,2); later(.09,()=>{ land(P.x,P.y,s.r); if (s.curaf) heal(D.hpM*s.curaf/100+D.matk*.6,false,true); }); }
  else if (s.t==='dash') { const x0=P.x,y0=P.y, x=clamp(m.x-m.face*36,30,WORLD-30), y=m.y+2; for (let i=0;i<5;i++) ghost({...P,x:lerp(x0,x,i/5),y:lerp(y0,y,i/5)},.2+i*.05,'#7a4fb0'); P.x=x; P.y=y; faceTo(m); pose(.3,'melee'); SFX.swing('adaga',2); later(.07,()=>{ if (m.hp<=0) return; if (V.hit) V.hit(m); swingArc(m,0,'#b58cff',1.2); hurtMob(m,{...o,heavy:true}); }); }
  else if (s.t==='ground') { const t=s.self?P:m, put=()=>{ const z={x:t.x,y:t.y,r:s.r,o,s,l,col,t:0,d:s.dur,tick:.12,V}; zones.push(z); if (V.begin) V.begin(z); fx('ring',{x:z.x,y:z.y,r:z.r,w:14,col,d:.4}); }; pose(.36,'cast'); if (V.lob) { fx('lob',{x0:P.x+P.face*8,y0:P.y-34,x:m.x,y:m.y,col:V.lob,d:.36}); later(.36,()=>{ put(); burst(m.x,m.y-6,V.lob,14,170,60); SFX.impact('louca',.8); }); } else put(); }
  else if (s.t==='ally') { pose(.4,'up'); chama(id,s,o); }
  else if (s.t==='trap') { pose(.3,'cast'); armar(id,s,o,m||(P.target&&P.target.hp>0&&dist(P.target,P)<300?P.target:nearest(260))); }
  else if (s.t==='heal') { pose(.45,'up'); heal(D.hpM*o.mult+D.matk*.8,false,true); if (V.cast) V.cast(); }
  UI.hud();
}
const POT_CD=4; // espera entre poções: beber é uma decisão, não um botão para segurar
function usePotion(id) { if (P.dead||paused||!(S.use[id]>0)) return SFX.no(); if ((P.cds.pot||0)>0) return; const u=USE[id], k=(1+(D.b.pot||0)/100)*(tenho('avental')?2:1); if (u.hp) { if (P.hp>=D.hpM) return UI.toast('Vida cheia'); heal(u.hp*k); rise(P.x,P.y-10,'#8ff0a0',8,16,'cruz'); } if (u.sp) { if (P.sp>=D.spM) return UI.toast('Mana cheia'); P.sp=Math.min(D.spM,P.sp+u.sp*k); text(P.x,P.y-80,'+'+Math.round(u.sp*k),'#9fd4ff'); rise(P.x,P.y-10,'#9fd4ff',8,16,'bub'); } S.use[id]--; P.cds.pot=POT_CD*(tenho('avental')?.5:1); if (tem('sobremesa')) { carga(2); escudo(D.hpM*.03*tem('sobremesa')); } if (tenho('caramelo')) escudo(D.hpM*.2); if (tem('dose')) { P.doseT=time+10; const c=S.bar.filter(i=>i&&P.cds[i]>0).sort((a,b)=>P.cds[b]-P.cds[a])[0]; if (c) P.cds[c]*=.5; } SFX.pick(); UI.hud(true); }
const bestPotion = k => { const l=k==='hp'?['p3','p2','p1']:['s2','s1'], miss=k==='hp'?D.hpM-P.hp:D.spM-P.sp; return l.find(i=>S.use[i]>0&&USE[i][k]<=miss*1.15)||[...l].reverse().find(i=>S.use[i]>0); };

// ----- Missões -----
// Depois da última missão, a vila passa contratos de caça sem fim
// Nas áreas paralelas, a missão da região aparece no lugar da história. As duas avançam ao mesmo tempo
const regiao = () => { const L=map&&REGIAO[map.id]; if (!L) return null; const r=(S.reg??={})[map.id]??={i:0,n:0,ok:false}; return r.i<L.length&&(r.ok||!S.qdone)?r:null; };
const missao = () => { const r=regiao(); return r?REGIAO[map.id][r.i]:QUESTS[S.q]||S.ct; }, feita = () => { const r=regiao(); return r?r.ok:!!S.qdone; }, feitos = () => { const r=regiao(); return r?r.n:S.qn; };
function novoContrato() { const ids=S.maps.flatMap(i=>[...new Set(MAPS[i].mobs)]), alto=[...ids].sort((a,b)=>MOBS[b].lv-MOBS[a].lv).slice(0,8), m=pick(S.dif?ids:alto), n=30+(Math.random()*4|0)*10; S.ct={t:`Contrato: derrote ${n} × ${MOBS[m].n}`,k:'kill',m,q:n,g:n*(300+S.dif*60),items:{ore:3+(S.dif>>1),p3:2},eqr:1}; }
function quest(kind, id) {
  const soma=(q,n)=>kind==='kill'&&q&&id===q.m?Math.min(q.q,n+1):n; let mudou=false;
  { const q=QUESTS[S.q]||S.ct, v=soma(q,S.qn); if (q&&!S.qdone&&v!==S.qn) { S.qn=v; mudou=true; if (v>=q.q) { S.qdone=true; SFX.pick(); } } }
  { const L=REGIAO[map.id], r=L&&((S.reg??={})[map.id]??={i:0,n:0,ok:false}); if (r&&!r.ok&&L[r.i]) { const v=soma(L[r.i],r.n); if (v!==r.n) { r.n=v; mudou=true; if (v>=L[r.i].q) { r.ok=true; SFX.pick(); } } } }
  if (mudou||kind!=='kill') UI.quest(); }
// Entrega o que uma missão ou aprendizado promete e devolve a lista para mostrar
function premia(q) { S.money+=q.g; const got=[q.g+' avelãs']; for (const [i,n] of Object.entries(q.items||{})) { if (i==='ore') { S.ore+=n; got.push(n+' minérios'); } else { S.use[i]=(S.use[i]||0)+n; got.push(n+' '+USE[i].n); } }
  if (q.eq) { S.inv.push(makeEq(q.eq,1)); got.push(ITEMS[q.eq].n); } if (q.card) { addCard(q.card); got.push('Carta '+MOBS[q.card].n); }
  if (q.eqr) { const it=randomEq(q.m?faixa(MOBS[q.m].lv):4,Math.random()<.2?3:2); S.inv.push(it); got.push(ITEMS[it.id].n+' ('+RAR[it.q].n+')'); } return got; }
function aprende(k) { const a=APRENDE[k]; if (!a||(S.apr??={})[k]) return; S.apr[k]=1; const got=premia(a); later(.8,()=>UI.toast(a.n+'! Recebeu: '+got.join(', '),'gold')); }
function claimQuest() { const q=missao(), r=regiao(); if (!q||!feita()) return; const got=premia(q);
  if (r) { r.i++; r.n=0; r.ok=false; } else { if (S.q<QUESTS.length) S.q++; S.qn=0; S.qdone=false; if (S.q>=QUESTS.length) novoContrato(); }
  if (q.x) gainXp(xpNeed(Math.min(S.lv,MAX_LV-1))*q.x*(S.lv<MAX_LV?1:.3),jobNeed(CLASSES[S.cls].tier,S.job)*q.x); UI.toast('Recebeu: '+got.join(', '),'gold'); SFX.up(); UI.quest(); UI.hud(true); UI.save(); }
function addCard(id) { S.cards[id]=(S.cards[id]||0)+1; S.found[id]=1; }

// ----- Atualização -----
const keys={}; let hold=null;
function step(o,x,y,v) { const dx=x-o.x, dy=y-o.y, L=Math.hypot(dx,dy); if (L<1) return 0; const k=Math.min(1,v/L); o.x+=dx*k; o.y+=dy*k; if (Math.abs(dx)>2) o.face=dx<0?-1:1; o.up = dy<0 && -dy>Math.abs(dx)*.75; return L; }
// Um passo do jogo. Aqui entram a pausa de impacto e a câmera lenta.
function tick(dt) {
  if (slowT>0) { slowT-=dt; dt*=.28; }
  if (freeze>0) { const f=Math.min(freeze,dt); freeze-=f; updateFx(f*.3); dt-=f; if (dt<.001) return; }
  update(dt); updateFx(dt);
}
function update(dt) {
  time+=dt; S.play+=dt; for (const t of timers.splice(0)) { t.d-=dt; t.d<=0?t.f():timers.push(t); }
  updateHero(dt); for (const m of [...mobs]) if (m.hp>0) updateMob(m,dt);
  for (const s of [...shots]) updateShot(s,dt);
  for (const z of [...zones]) { z.t+=dt; z.tick-=dt; if (z.t>=z.d) { zones.splice(zones.indexOf(z),1); continue; }
    const inside=mobs.filter(q=>q.hp>0&&Math.hypot(q.x-z.x,(q.y-z.y)*1.4)<z.r+(q.T.size-1)*18); if (z.s.pull) for (const q of inside) if (!q.T.boss) { q.x+=(z.x-q.x)*dt*1.7; q.y+=(z.y-q.y)*dt*1.7; }
    if (z.tick<=0) { z.tick=.5; if (z.V.tick) z.V.tick(z,inside); const hit=()=>inside.forEach(q=>hurtMob(q,{...z.o,quiet:1,tot:null,sx:z.x,sy:z.y})); z.s.id==='meteoro'?later(.3,hit):hit(); if (z.s.healz && Math.hypot(P.x-z.x,(P.y-z.y)*1.4)<z.r) heal(D.hpM*z.s.healz*(1+z.l*.15)/100+D.matk*.12); }
    if (z.V.amb && Math.random()<dt*42) z.V.amb(z); }
  updateAvisos(dt);
  for (const d of [...drops]) { d.t+=dt; const q=dist(d,P); if (d.t>.5 && q<95 && !P.dead) step(d,P.x,P.y,(140+d.t*260)*dt); if (d.t>.5 && q<22) { drops.splice(drops.indexOf(d),1); collect(d); } else if (d.t>60) drops.splice(drops.indexOf(d),1); }
  if (map.mobs.length) { for (const o of G.tocas) { o.esp-=dt; if (o.esp<=0&&mobs.reduce((n,m)=>n+(m.toca===o),0)<o.n) { o.esp=NASCE; nasce(o); } } if (!(map.sp>1e6)&&!mobs.some(m=>m.T.boss) && S.play>=(S.bossT[map.id]||0)) { spawn(map.boss,map.bossPos.x,map.bossPos.y); UI.toast(MOBS[map.boss].n+' apareceu no mapa'); } }
  updateLife(dt); mapCard=Math.max(0,mapCard-dt);
  for (const n of npcs) { n.msgT=Math.max(0,(n.msgT||0)-dt); n.wait=(n.wait??rnd(1,6))-dt; const q=dist(n,P); if (n.wait<=0&&q<280) { n.msg=pick(n.say); n.lines=null; n.msgT=3.600; n.wait=rnd(8,16); }
    if (n.id==='ferreira') { n.busy=(n.busy||0)-dt; if (n.busy<=-.5&&q>90) { n.busy=1; later(.3,()=>{ streaks(n.x+17,n.y-16,'#ffd23e',9,-1.200,1.100,210); if (dist(n,P)<330) SFX.impact('metal',.35); }); } } }
  const L=1-Math.pow(.002,dt), B=mobs.find(m=>m.T.boss&&m.angry>0&&dist(m,P)<380), k=B?.32:0; BZ=lerp(BZ,B?(W<700?.84:.94):1,1-Math.pow(.15,dt)); cam.x+=(P.x+(B?B.x-P.x:0)*k-cam.x)*L; cam.y+=(P.y-26+(B?B.y-P.y:0)*k-cam.y)*L;
}
function updateShot(s,dt) {
  let T=s.m; const mine=T!==P; if (mine&&T.hp<=0) { const n=nearest(110,false,T); if (n) T=s.m=n; else { burst(s.x,s.y,s.col,4,60,0); shots.splice(shots.indexOf(s),1); return; } }
  if (!mine) { const v=s.sp*dt; s.x+=Math.cos(s.a)*v; s.y+=Math.sin(s.a)*v; s.t=(s.t||0)+dt; s.tr.unshift([s.x,s.y]); if (s.tr.length>9) s.tr.pop(); const pegou=!P.dead&&Math.hypot(P.x-s.x,P.y-26-s.y)<19; if (pegou||s.t>s.vida) { shots.splice(shots.indexOf(s),1); burst(s.x,s.y,s.col,5,70,0); if (pegou) hurtP(s.dmg,s.src,{sx:P.x-Math.cos(s.a)*20,sy:P.y-Math.sin(s.a)*20}); } return; }
  const tx=T.x, ty=mine?T.y-mobHeight(T)*.45:P.y-26, d=Math.hypot(tx-s.x,ty-s.y), v=s.sp*dt; s.a=Math.atan2(ty-s.y,tx-s.x); s.t=(s.t||0)+dt; (s.tr=s.tr||[]).unshift([s.x,s.y]); if (s.tr.length>9) s.tr.pop();
  if (d>v) { s.x+=Math.cos(s.a)*v; s.y+=Math.sin(s.a)*v; if (Math.random()<.35) part({x:s.x,y:s.y,col:s.col,d:.3,r:2.6}); return; }
  shots.splice(shots.indexOf(s),1); s.x=tx; s.y=ty;
  if (mine) { if (s.V&&s.V.hit) s.V.hit(T); hurtMob(T,{...s.o,sx:T.x-Math.cos(s.a)*20,sy:T.y-Math.sin(s.a)*20}); if (s.vis==='orbe') burst(tx,ty,s.col,8,150,10); } else hurtP(s.dmg,s.src,{sx:P.x-Math.cos(s.a)*20,sy:P.y-Math.sin(s.a)*20});
}
function collect(d) { SFX.pick(); if (d.kind==='money') { S.money+=d.n; text(P.x,P.y-72,'+'+d.n,'#ffe9a8'); } else if (d.kind==='junk') { S.junk[d.id]=(S.junk[d.id]||0)+1; } else if (d.kind==='use') { S.use[d.id]=(S.use[d.id]||0)+1; UI.toast(USE[d.id].n); } else if (d.kind==='ore') { S.ore+=d.n; UI.toast('Minério ×'+d.n); } else if (d.kind==='eq') { S.inv.push(d.it); if (especial(ITEMS[d.it.id])) (S.vistos??={})[d.it.id]=1; UI.toast((ITEMS[d.it.id].uni?'Item único! ':ITEMS[d.it.id].conj?'Peça de conjunto! ':'')+ITEMS[d.it.id].n+(d.it.q&&!especial(ITEMS[d.it.id])?' · '+RAR[d.it.q].n:'')+(d.it.s?` [${d.it.s}]`:''),d.it.q>1?'gold':'blue'); if (d.it.q>1) SFX.card(); } else { addCard(d.id); SFX.card(); UI.toast('Carta '+MOBS[d.id].n+'!','gold'); UI.save(); } UI.hud(true); }
function shove(o,dt) { if (!o.kx&&!o.ky) return; o.x+=o.kx*dt; o.y+=o.ky*dt; const f=Math.exp(-9*dt); o.kx*=f; o.ky*=f; if (Math.abs(o.kx)+Math.abs(o.ky)<5) o.kx=o.ky=0; }
function updateHero(dt) {
  passaTempo(dt);
  for (const k in P.cds) P.cds[k]=Math.max(0,P.cds[k]-dt); P.at-=dt; P.hurt=Math.max(0,P.hurt-dt); P.inv=Math.max(0,P.inv-dt); P.noPortal-=dt; P.gx*=.8; P.gy*=.8;
  if (P.sw) { P.sw.t+=dt; if (P.sw.t>=P.sw.d) P.sw=null; }
  P.ghT=Math.max(0,P.ghT-dt); if (P.gh>P.hp) { if (P.ghT<=0) P.gh=Math.max(P.hp,P.gh-D.hpM*dt*.8); } else P.gh=P.hp;
  shove(P,dt); if (P.dead) { P.deadT+=dt; return; }
  let ch=false; for (const b of [...P.buffs]) { b.t-=dt; if (b.t<=0) { P.buffs.splice(P.buffs.indexOf(b),1); ch=true; } } if (ch) { calc(); UI.hud(true); }
  if (updateRoll(dt)) return;
  P.rg-=dt; if (P.rg<=0) { P.rg=1; const k=(P.sit?6:1)*D.regen; if (P.hp<D.hpM) { P.hp=Math.min(D.hpM,P.hp+(1+D.hpM*.0055)*k); if (P.sit) rise(P.x,P.y-10,'#8ff0a0',3,16,'cruz'); } P.sp=Math.min(D.spM,P.sp+(1+D.spM*.013+D.st.int*.03)*k*D.manaR); }
  P.walk=false; let vx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0), vy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0); P.moveKey=!!(vx||vy);
  P.wet=inWater(P.x,P.y); const mv=D.spd*dt*(P.sw&&P.sw.sk?.35:1)*(P.wet?.86:1), go=(x,y)=>{ if (P.sw&&!P.sw.sk) P.sw=null; const L=step(P,x,y,mv); P.walk=L>3; return L; };
  if (P.cast) { const c=P.cast; c.t+=dt; if (Math.random()<dt*26) { const a=rnd(0,TAU); part({x:P.x+Math.cos(a)*30,y:P.y+Math.sin(a)*14,vy:-90,col:elCol(SK[c.id].el),d:.6,r:3}); } if (vx||vy) { P.cast=null; } else { if (c.m&&c.m.hp<=0) { const n=nearest(265); if (n) c.m=n; else { P.cast=null; return; } } if (c.t>=c.d) { P.cast=null; fire(c.id,c.m); } collide(P,9); return; } }
  if (vx||vy) { P.sit=false; P.solto=true; P.talk=null; P.queue=null; P.tx=null; const L=Math.hypot(vx,vy); go(P.x+vx/L*50,P.y+vy/L*50); }
  else if (hold&&!hold.lock) { P.sit=false; P.solto=true; P.queue=null; const w=toWorld(hold.x,hold.y); go(w.x,w.y); P.tx=null; }
  else if (P.tx!=null) { P.sit=false; P.solto=true; const L=go(P.tx,P.ty); P.walk=true; if (L<5) P.tx=null; }
  else if (P.talk) { const n=P.talk; if (dist(n,P)<62) { P.talk=null; faceTo(n); UI.npc(n); } else go(n.x,n.y+34); }
  else { if (P.target&&P.target.hp<=0) P.target=null;
    if (S.auto&&!P.sit) autoCaca();
    const m=P.target; if (m&&!(P.sw&&P.sw.sk)) { P.sit=false; const d=dist(m,P);
      if (P.queue) { if (d<=P.queue.need) { const q=P.queue.id; P.queue=null; useSkill(q); } else go(m.x,m.y); }
      else if (d>reach(m)) { if (!P.sw&&!(P.solto&&!S.auto)) go(m.x,m.y); }
      else if (P.at<=0) startSwing(m); } }
  const hitD=collide(P,9), goal=P.walk&&!P.moveKey&&!hold ? (P.tx!=null?{x:P.tx,y:P.ty}:P.talk||P.target) : null;
  if (goal) { if (hitD) skirt2(P,goal,hitD,D.spd*dt*1.1);
    // sem avançar por um tempo: tenta o outro lado; se insistir, desiste
    const d=dist(goal,P), g=P.pg; if (!g||g.o!==(P.target||P.talk||P.tx)) P.pg={o:P.target||P.talk||P.tx,d,t:time,n:0}; else if (d<g.d-8) { g.d=d; g.t=time; } else if (time-g.t>2.4) { g.t=time; P.slide*=-1; P.slideT=time+2.6; if (++g.n>3) { if (P.target) P.target.skip=time+12; P.target=null; P.queue=null; P.tx=null; P.talk=null; P.pg=null; } } } else if (!P.walk) P.pg=null;
  if (P.wet&&(P.walk||Math.random()<.03)&&Math.random()<dt*13) { fx('ring',{x:P.x,y:P.y,r:20,w:3,col:'#dff8ff',d:.55}); if (P.walk) for (let i=0;i<3;i++) part({x:P.x+rnd(-6,6),y:P.y-2,vx:rnd(-45,45),vy:rnd(-110,-50),g:420,col:'#c9f2ff',d:.4,r:2.4}); }
  if (P.walk&&!P.wet&&Math.random()<dt*7) part({x:P.x-P.face*5,y:P.y+1,vx:-P.face*rnd(8,26),vy:-rnd(4,16),col:dustCol(),d:.45,r:5,k:'puff',f:2});
  if (P.noPortal<=0) for (const p of portals) if (dist(p,P)<34) { const f=map.id; fadeT=.35; enterMap(p.to,f); return; }
}
// Auto: caça só o que o herói aguenta, bebe poção no aperto e usa a primeira habilidade da barra. Chefes ficam para quem joga.
function autoCaca() {
  if (P.hp<D.hpM*.35&&!(P.cds.pot>0)) { const p=bestPotion('hp'); if (p) usePotion(p); }
  if (!P.target) { let b=null, bd=1e9; for (const m of mobs) { if (m.T.boss&&!m.angry||m.skip>time||m.T.lv>S.lv+2&&!m.angry) continue; const d=dist(m,P); if (d<bd) { bd=d; b=m; } } P.target=b; }
  // Golpe final só com o que gastar; entre as outras, prefere a que não acabou de sair
  const m=P.target; if (!m||P.sw||P.queue||P.cast) return; const d=dist(m,P);
  const L=S.bar.filter(id=>{ if (!id||P.cds[id]>0) return false; const s=skAtual(id); if (P.sp<Math.max(spCost(id,S.skills[id]||1),D.spM*.2)) return false; if (s.t==='heal') return P.hp<D.hpM*.6; if (s.vida&&P.hp<D.hpM*.4) return false; if (s.t==='ally') return bando().filter(a=>a.id===id&&!a.fora).length<(s.seg&&id!=='lencois'?1:2)&&bando().filter(a=>!a.fora).length<maxAjudantes(); if (s.t==='trap') return d<280&&armas0().length<TRAP_MAX; if (s.final&&!pronto(id)) return false; return d<(s.t==='hit'?reach(m)+14:s.t==='nova'?s.r*.7:s.t==='ground'&&s.self?s.r*.7:250); });
  const id=L.find(i=>SK[i].final)||L.find(i=>i!==P.ultima)||L[0]; if (id) useSkill(id);
}
function mobStrike(m) { // fim da preparação: o golpe sai agora
  const T=m.T, R=T.rg+(T.boss?14:0), d=dist(m,P); m.lunge=1; if (P.dead) return;
  if (T.rg>100) { if (T.boss) leque(m,3,.6); else leque(m,1,0,250); }
  else if (d<=R+26) { hurtP(T.atk,m); } else text(P.x,P.y-78,'Errou','#e8e2dc');
}
function updateMob(m,dt) {
  const T=m.T; m.t+=dt; m.flash=Math.max(0,m.flash-dt); m.born=Math.max(0,m.born-dt); m.at-=dt; m.angry=Math.max(0,(m.angry||0)-dt); m.lunge=Math.max(0,(m.lunge||0)-dt*4.5); m.sq=Math.max(0,m.sq-dt*4); m.stagCd-=dt; m.broken=Math.max(0,m.broken-dt); m.roar=Math.max(0,(m.roar||0)-dt);
  if (m.gh>m.hp) { m.ghT-=dt; if (m.ghT<=0) m.gh=Math.max(m.hp,m.gh-T.hp*dt*1.2); } else m.gh=m.hp;
  if (m.kx||m.ky) { shove(m,dt); collide(m,8); }
  for (const s in m.st) { m.st[s]-=dt; if (m.st[s]<=0) delete m.st[s]; }
  if (m.st.burn||m.st.poison||m.st.sangue) { m.dot=(m.dot||0)-dt; if (m.dot<=0) { m.dot=.8; for (const [s,k,col] of [['burn',Math.max(D.matk,D.atk)*.16*D.mal*(tenho('molho')?2.5:1),'#ff9a5a'],['poison',Math.max(D.matk,D.atk)*.13*D.mal,'#b8e05a'],['sangue',Math.max(D.matk,D.atk)*.075*(m.sg||1)*D.mal,'#ff6a78']]) if (m.st[s]) { const d=Math.max(1,Math.round(k)); m.hp-=d; m.ghT=.2; dmgNum(m.x,m.y-mobHeight(m),d,{col,lite:1}); } if (m.hp<=0) { kill(m,m.face*-.3,0); return; } } }
  m.imune=Math.max(0,(m.imune||0)-dt); m.stunCd=Math.max(0,(m.stunCd||0)-dt); m.esp-=dt; if (T.boss&&m.angry>0) m.sk-=dt;
  if (m.dash) { const q=m.dash; q.t+=dt; const k=eOut(Math.min(1,q.t/q.d)); m.x=lerp(q.x0,q.x1,k); m.y=lerp(q.y0,q.y1,k); m.lunge=.5; if (collide(m,8)||q.t>=q.d) m.dash=null; return; }
  if (m.some>0) { m.some-=dt; if (m.some<=0&&!P.dead) { m.x=clamp(P.x-P.face*34,30,WORLD-30); m.y=P.y+2; collide(m,8); burst(m.x,m.y-20,'#cdbfff',8,90,20); m.semGolpe=false; m.wind=m.windD=.5; m.face=P.x<m.x?-1:1; } return; }
  m.walk=false; if (m.st.stun) { m.wind=0; return; } if (m.stag>0) { m.stag-=dt; return; }
  const d=dist(m,P), v=T.sp*(m.st.slow?.45:1);
  if (P.dead||P.inv>0&&map.id==='vila') m.angry=0;
  if (T.ag&&!P.dead&&d<(T.boss?160:125)&&S.lv<T.lv+10) m.angry=Math.max(m.angry,2.5); if (T.boss&&!P.dead&&d<170) { if (!m.angry) { m.roar=.6; SFX.roar(); quake(.3); } m.angry=6; } if (m.minion&&!P.dead) m.angry=3;
  if (m.wind>0) { m.wind-=dt*(m.st.slow?.6:1); if (Math.abs(P.x-m.x)>4) m.face=P.x<m.x?-1:1; if (m.wind<=0) { m.wind=0; if (m.semGolpe) m.semGolpe=false; else mobStrike(m); } return; }
  if (m.toca&&!m.volta&&m.angry>0&&Math.hypot(m.x-m.toca.x,m.y-m.toca.y)>m.toca.r+430) { m.volta=1; } // longe demais de casa: desiste e volta
  if (m.volta) { m.angry=0; m.hp=Math.min(T.hp,m.hp+T.hp*.2*dt); m.walk=true; const h=(step(m,m.hx,m.hy,v*1.5*dt),collide(m,8)); if (h) skirt2(m,{x:m.hx,y:m.hy},h,v*1.4*dt); if (Math.hypot(m.x-m.hx,m.y-m.hy)<40||(m.volta+=dt)>12) m.volta=0; return; }
  if (m.angry>0&&!P.dead) { const R=T.rg+(T.boss?14:0);
    if (T.boss) { if (m.hp<T.hp*.5&&!m.phase) { m.phase=1; m.roar=.8; SFX.roar(); quake(.5); fx('ring',{x:m.x,y:m.y,r:200,w:18,col:'#ff6a4d',d:.6}); UI.toast(T.n+' chamou reforços!'); for (let i=0;i<3;i++) spawn(T.min,m.x+rnd(-70,70),m.y+rnd(-40,60),true); }
      if (m.sk<=0) { m.sk=m.phase?3.4:4.8; m.roar=.4; CHEFE[T.id](m,m.phase>0); m.n++; return; } }
    else { const q=TRUQUE[T.id]; if (q&&m.esp<=0&&!m.minion&&d<q.r&&d>24) { m.esp=q.cd*rnd(.85,1.3); m.semGolpe=false; q.f(m); return; } }
    if (d>R) { step(m,P.x,P.y,v*1.25*dt); m.walk=true; const h=collide(m,8); if (h) skirt2(m,P,h,v*1.2*dt); } else if (m.at<=0) { m.at=(T.boss?1.35:1.6)*(m.st.slow?1.5:1)*(T.furia?.75:1); m.semGolpe=false; m.windD=m.wind=T.boss?.42:.34; m.face=P.x<m.x?-1:1; } }
  else { if (T.boss&&m.hp<T.hp&&dist(m,{x:m.hx,y:m.hy})>40||P.dead&&T.boss) m.hp=Math.min(T.hp,m.hp+T.hp*.04*dt); m.wait-=dt; if (m.wait<=0) { m.wait=rnd(2,5); m.gx=m.hx+rnd(-90,90); m.gy=m.hy+rnd(-60,60); } if (m.gx&&step(m,m.gx,m.gy,v*.6*dt)>2) m.walk=true; }
  for (const o of mobs) if (o!==m&&!T.boss) { const dx=m.x-o.x,dy=m.y-o.y,L=dx*dx+dy*dy,r=31*(1+(o.T.size-1)*.8); if (L<r*r&&L>0) { const q=Math.sqrt(L), f=(r-q)*3.2; m.x+=dx/q*f*dt; m.y+=dy/q*f*dt; } }
  collide(m,8);
}

// ----- Classes, pontos e início -----
const canEvolve = () => { const t=CLASSES[S.cls].tier; return t<2 && S.job>=JOB_CHANGE[t]; };
function evolve(id) { const t=CLASSES[S.cls].tier; if (!canEvolve()||CLASSES[id].from!==S.cls) return; S.cls=id; S.job=1; S.jxp=0; S.spts+=2; const C=CLASSES[id]; aprende('classe'+C.tier);
  // Arma do ofício novo: quem já tem uma do mesmo tipo não precisa. Fica na mão a que bate mais
  { const w=C.weap[0], velha=S.eq.arma, usa=eqItem('arma')&&C.weap.includes(ITEMS[eqItem('arma').id].w); if (!S.inv.some(i=>ITEMS[i.id].w===w&&ITEMS[i.id].t>=faixa(S.lv)-1)) { const it=makeEq(w+faixa(S.lv),1), F=()=>{ calc(); return Math.max(D.atk,D.matk); }; S.inv.push(it); const a=usa?F():0; S.eq.arma=it.u; if (usa&&F()<a) S.eq.arma=velha; UI.toast('Você ganhou: '+ITEMS[it.id].n,'blue'); } else if (!usa) S.eq.arma=S.inv.filter(i=>ITEMS[i.id].w===w).sort((a,b)=>ITEMS[b.id].t-ITEMS[a.id].t)[0].u; }
  const f=C.sk[0]; S.skills[f]=1; S.spts--; const e=S.bar.indexOf(null); if (e>=0) S.bar[e]=f; else S.bar[BARRA-1]=f; calc(); P.hp=D.hpM; P.sp=D.spM; quest('tier'); levelFx(C.n+'!'); SFX.card(); UI.hud(true); UI.save(); }
function learn(id) { const l=S.skills[id]||0, s=SK[id]; if (!S.spts||l>=s.max||lockReason(id)) return; S.skills[id]=l+1; S.spts--; if (!l&&s.t==='aura'&&!S.aura) S.aura=id; if (!l&&s.t!=='pas'&&s.t!=='aura'&&!S.bar.includes(id)) { const e=S.bar.indexOf(null); if (e>=0) S.bar[e]=id; } calc(); SFX.pick(); }
function lockReason(id) { for (const c of lineage(S.cls)) { const i=CLASSES[c].sk.indexOf(id); if (i===2) { const f=CLASSES[c].sk[0]; if ((S.skills[f]||0)<3 && CLASSES[c].tier) return `Precisa de ${SK[f].n} nível 3`; } if (SK[id].final&&(S.skills[CLASSES[c].sk[0]]||0)<5) return `Precisa de ${SK[CLASSES[c].sk[0]].n} nível 5`; if (i>=0) return ''; } return 'Outra classe'; }
// Sobe um atributo e avisa quando ele alcança um marco
function addStat(k,n=1) { const a=mileNext(k,D.st[k]); while (n-->0) { const c=statCost(S.stats[k]); if (S.pts<c||S.stats[k]>=99) break; S.pts-=c; S.stats[k]++; } calc(); if (D.st[k]>=a) { SFX.mile(); UI.toast(`Marco de ${STATS[k]} ${Math.floor(D.st[k]/5)*5}!`,'gold'); } }
// Distribui em blocos até o próximo marco de 5, seguindo a sugestão da classe
function autoStats() { const r=CLASSES[S.cls].rec;
  for (let g=0;g<400;g++) { let best=null,bv=1e9; for (const k in r) { const v=S.stats[k]/r[k]; if (v<bv&&S.stats[k]<99) { bv=v; best=k; } } if (!best||S.pts<statCost(S.stats[best])) break;
    let to=Math.min(99,(Math.floor(S.stats[best]/5)+1)*5); while (S.stats[best]<to&&S.pts>=statCost(S.stats[best])) { S.pts-=statCost(S.stats[best]); S.stats[best]++; } }
  calc(); SFX.mile(); }
// Salvamentos da primeira versão: campos novos e a lista de missões, que cresceu
function atualiza(s) { if (!s.qv) { const i=QUESTS.findIndex(q=>q.o>=s.q); s.q=i<0?QUESTS.length:i; s.qv=3; }
  if (s.qv===2) { const fora=[1,2,4,7,11], q=s.q; s.q=Math.min(QUESTS.length,q-fora.filter(i=>i<q).length); if (fora.includes(q)||QUESTS[s.q]&&s.qn>QUESTS[s.q].q) { s.qn=0; s.qdone=false; } s.qv=3; s.apr={...(q>2?{classe1:1}:{}),...(q>4?{carta:1}:{}),...(q>7?{refino:1}:{}),...(q>11?{classe2:1}:{})}; } // a segunda lista tinha missões de chegar a um nível
  grausC=null; s.azar=s.azar||{}; for (const k in STATS) s.stats[k]=s.stats[k]||3; if (!s.dons) { s.dons={}; if (s.lv>1) { s.livre=1; s.avisado=0; } } s.dif=s.dif||0; s.difMax=s.difMax||(s.kills.algodao?1:0);
  if (!s.siner) { const au=s.bar.concat(Object.keys(s.skills)).filter(i=>i&&SK[i]&&SK[i].t==='aura'&&s.skills[i]); s.aura=au.length?au.sort((a,b)=>SK[b].max-SK[a].max)[0]:null; s.bar=s.bar.filter(i=>i&&SK[i]&&SK[i].t!=='aura').slice(0,BARRA); s.runas={}; s.siner=1; s.livre=1; } while (s.bar.length<BARRA) s.bar.push(null); return s; }
function startGame(state) { drops=[]; aliados=[]; S=atualiza(state); if (S.q>=QUESTS.length&&!S.ct) novoContrato(); const caiu=S.hp===0; if (caiu) S.map='vila'; P={x:900,y:1000,face:1,up:false,hp:1,sp:1,gh:0,ghT:0,at:0,hurt:0,inv:0,kx:0,ky:0,gx:0,gy:0,combo:0,lastSw:-9,sw:null,cds:{},esp:{},carga:0,esc:0,buffs:[],rg:1,tx:null}; timers=[]; calc(); P.hp=caiu?D.hpM*.6:S.hp>0?Math.min(S.hp,D.hpM):D.hpM; P.sp=S.spn>0?Math.min(S.spn,D.spM):D.spM; P.gh=P.hp; enterMap(MAPS[S.map]?S.map:'vila'); quest('check'); paused=false; }
