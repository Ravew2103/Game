// ===== Desenho da cena =====
const cv=$('game'), cx=cv.getContext('2d'); let W=0,H=0,Z=1,DPR=1,QL=0, BZ=1, cam={x:0,y:0}, fadeT=0;
function resize() { const r=cv.parentElement.getBoundingClientRect(); W=r.width; H=r.height; DPR=Math.min([2,1.5,1.2][QL],window.devicePixelRatio||1); cv.width=W*DPR; cv.height=H*DPR; const z=Math.round(clamp(Math.min(W/355,H/560),.85,1.7)*20)/20; if (z!==Z) Z=z; const f=Math.round(clamp(Z*DPR,1,3)*20)/20; if (f!==frameScale) { frameScale=f; clearFrames(); if (map&&P) prewarm(); } }
const toWorld = (x,y) => ({ x:(x-W/2)/(Z*BZ)+cam.x, y:(y-H*.52)/(Z*BZ)+cam.y });
function shadow(c,x,y,r,a=.22) { c.fillStyle=`rgba(60,40,50,${a})`; c.beginPath(); c.ellipse(x,y,Math.max(.1,r),Math.max(.1,r*.36),0,0,TAU); c.fill(); }
function label(c,s,x,y,col,size,wd=800) { c.font=`${wd} ${size}px Nunito, sans-serif`; c.textAlign='center'; c.lineWidth=3.5; c.lineJoin='round'; c.strokeStyle='rgba(66,38,40,.9)'; c.strokeText(s,x,y); c.fillStyle=col; c.fillText(s,x,y); }
// Barra com o trecho recém-perdido em claro
function lifeBar(c,x,y,w,h,k,g,col) {
  const box=(a,b,q,s,r,f)=>{ c.fillStyle=f; c.beginPath(); c.roundRect(a,b,Math.max(.1,q),s,r); c.fill(); }; box(x-w/2-2,y-2,w+4,h+4,h*.7,'rgba(42,22,30,.92)'); box(x-w/2,y,w,h,h*.45,'#5e4048');
  if (g>k) box(x-w/2,y,w*clamp(g,0,1),h,h*.45,'#fff0c0'); if (k>0) { box(x-w/2,y,Math.max(h*.6,w*clamp(k,0,1)),h,h*.45,col); c.globalAlpha=.45; box(x-w/2+1,y+.7,Math.max(0,w*clamp(k,0,1)-2),h*.32,h*.2,'#ffffff'); c.globalAlpha=1; }
}

// Desenha fn num quadro à parte e devolve pintado de uma cor só: clarão do golpe, imagem residual
const scr=document.createElement('canvas'), scx=scr.getContext('2d');
function tinted(c,x,y,w,h,ox,oy,col,al,fn) {
  if (al<=0) return; const k=Z*DPR, pw=Math.ceil(w*k), ph=Math.ceil(h*k); if (scr.width<pw||scr.height<ph) { scr.width=Math.max(scr.width,pw); scr.height=Math.max(scr.height,ph); }
  const q=scx; q.setTransform(1,0,0,1,0,0); q.globalCompositeOperation='source-over'; q.globalAlpha=1; q.clearRect(0,0,scr.width,scr.height); q.setTransform(k,0,0,k,ox*k,oy*k); q.save(); fn(q); q.restore();
  q.setTransform(1,0,0,1,0,0); q.globalAlpha=1; q.globalCompositeOperation='source-in'; q.fillStyle=col; q.fillRect(0,0,pw,ph); const o=c.globalAlpha; c.globalAlpha=o*Math.min(1,al); c.drawImage(scr,0,0,pw,ph,x-ox,y-oy,w,h); c.globalAlpha=o;
}

// ----- Herói -----
// Aparência atual: classe, rosto e, se a pessoa quiser, o chapéu e a capa que estão equipados
function heroLook() { const v=S.vis||{}, t=k=>{ const e=eqItem(k); return e?ITEMS[e.id].t:undefined; }; return { cls:S.cls, ...S.look, wt:D.wt, cape:v.capa===0?undefined:t('capa'), head:v.cabeca?t('cabeca'):undefined }; }
let lookNow=null; const freshLook = () => { lookNow=null; };
function heroImg(o) { // devolve [quadro, espelhar]
  const h=lookNow||(lookNow=heroLook()), w=D.wtype, [st,i]=heroState(o,time,w); if (st==='spin') return [heroFrame(h,st,i&1,i&1?'b':'f',w),i<2?1:-1]; return [heroFrame(h,st,i,o.up&&!o.dead?'b':'f',w),1]; }
const swingOff = sw => { if (!sw||sw.k==='up'||sw.k==='spin') return 0; const k=sw.t/sw.d, h=sw.h||.4; return k<h?-3*Math.sin(k/h*Math.PI/2):8*(1-(k-h)/(1-h))**2; };
// Metamorfo: o corpo do bicho no lugar do herói. A página em pixel art usa o mesmo objeto com os modelos
function corpoForma() { const F=FORMAS[P.forma.id], b=P.bicho&&P.bicho.f===P.forma.id?P.bicho:(P.bicho={f:P.forma.id,st:{},some:0,windD:.3,hp:1,gh:1,sq:0,sdx:0,roar:0}); return Object.assign(b,{T:F.T,x:P.x+P.gx,y:P.y+P.gy,t:time,face:P.face,walk:P.walk||!!P.roll,wind:0,lunge:P.sw&&P.sw.t<P.sw.d?1-P.sw.t/P.sw.d:0,born:0,stag:0,flash:P.hurt>.13?.1:0,kx:0,ky:0}); }
function drawHero(c) {
  if (P.forma&&!P.dead) { const b=corpoForma(), k=b.T.size/(MOBS[b.f].boss?1:b.T.size||1); shadow(c,P.x,P.y,20,.26); c.save(); if (P.inv>0&&Math.sin(time*30)>0) c.globalAlpha=.55; c.translate(b.x,b.y); c.scale(k,k); c.translate(-b.x,-b.y); drawMob(c,b); c.restore(); return; }
  const hk=P.hurt/.26*(P.hk??1), [img,flip]=heroImg({...P,ready:P.target||time-P.lastSw<2.500}), k=P.dead?Math.min(1,P.deadT*3.4):0;
  shadow(c,P.x,P.y,P.dead?22:15,.26); const place=q=>{ if (P.roll) { q.translate(0,-22); q.rotate(P.face*P.roll.t/ROLA.d*TAU); q.scale(.9,.9); q.translate(0,22); } else if (P.dead) { q.translate(P.face*6*k,-7*k); q.rotate(-P.face*k*1.500); } else if (P.hurt>0) { q.rotate(-P.face*hk*.1); q.scale(1+hk*.08,1-hk*.08); } q.scale(P.face*flip,1); q.drawImage(img,-HX,-HY,HW,HH); };
  const a=P.sw&&P.sw.t<P.sw.d?swingOff(P.sw):0, x=P.x+P.face*a*(P.up?.4:1)+P.gx, y=P.y-(P.up?a*.6:0)+P.gy; if (P.inv>0&&Math.sin(time*30)>0) c.globalAlpha=.55; c.save(); c.translate(x,y); place(c); c.restore(); c.globalAlpha=1; if (P.hurt>.13) tinted(c,x,y,HW,HH,HX,HY,'#ffffff',.85*(P.hk??1),place);
  if (!P.dead) { if (CLASSES[S.cls].pet) { c.save(); c.translate(P.x-P.face*27,P.y-72+Math.sin(time*3)*4); c.scale(P.face*.8,.8); falconArt(c,time); c.restore(); } for (let i=0;i<P.buffs.length;i++) { const a=time*2+i*TAU/P.buffs.length; glow(c,P.x+Math.cos(a)*22,P.y-5+Math.sin(a)*8,7,'#ffd98a',.9); dot(c,P.x+Math.cos(a)*22,P.y-5+Math.sin(a)*8,2,'#fff6dc'); } }
}
const heroTop = () => { const h=lookNow||heroLook(); return (h.head!=null?[70,72,76,80,76][h.head]:HATTOP[S.cls]||62)+(CLASSES[S.cls].pet?4:0)-(P.sit?11:0); };
function heroBars(c) { // vida (e mana, mais fina) sobre a cabeça
  placaTocas(c); if (P.dead) return; const y=P.y-heroTop()-11, k=P.hp/D.hpM, low=k<.3; let col=k>.55?'#5fd04f':low?'#f2453a':'#ffb52e'; if (low&&Math.sin(time*11)>0) col='#ff8a78';
  lifeBar(c,P.x,y,50,6,k,P.gh/D.hpM,col); lifeBar(c,P.x,y+9,42,2.4,P.sp/D.spM,0,'#4fa8f0');
  if (P.esc>0) { const u=Math.min(1,P.esc/(D.hpM*D.escMax)); c.fillStyle='#ffe9a8'; c.fillRect(P.x-25,y-4,50*u,2.6); }
  const C=CARGAS[S.cls]; if (C) for (let i=0;i<CARGA_MAX;i++) { const on=i<(P.carga||0), X=P.x+(i-2)*10; c.fillStyle='rgba(42,22,30,.85)'; c.fillRect(X-4,y-14,8,8); c.fillStyle=on?C[2]:'#6a5560'; c.fillRect(X-2.6,y-12.6,5.2,5.2); }
  if (S.cls==='ferreiro') { const u=(P.calor||0)/100; lifeBar(c,P.x,y-12,50,5,u,0,u>=.85&&Math.sin(time*16)>0?'#ffffff':u>=.6?'#ff5a2a':'#ffa04a'); }
  if (P.forma) lifeBar(c,P.x,y-(P.cast?34:22),42,3,P.forma.t/FORMAS[P.forma.id].d,0,'#8fd0b0');
  if (P.cast) { const q=P.cast.t/P.cast.d; const y=P.y-heroTop()-(CARGAS[S.cls]||S.cls==='ferreiro'?21:11); lifeBar(c,P.x,y-12,46,5,q,0,elCol(skAtual(P.cast.id).el)); label(c,SK[P.cast.id].n,P.x,y-17,'#ffffff',11.5); }
}

// ----- Moradores -----
function drawNpc(c,o) {
  shadow(c,o.x,o.y,15,.26); const work=o.id==='ferreira'&&o.busy>0, st=work?'c':'idle', i=work?Math.min(8,Math.floor((1-o.busy)*12)):(time+o.x)%4<.13?6:Math.floor((time+o.x*.01)/.4)%6, f=heroFrame(o.h,st,i,'f',o.w), k=P.x<o.x-6&&!work?-1:1;
  c.save(); c.translate(o.x,o.y); c.scale(k,1); c.drawImage(f,-HX,-HY,HW,HH); c.restore();
}
function bubble(c,o) { // balão de fala
  if (!o.msg||o.msgT<=0) return; c.font='800 12px Nunito, sans-serif'; if (!o.lines) { const w=o.msg.split(' '); o.lines=['']; for (const p of w) { const t=o.lines[o.lines.length-1]; if (c.measureText(t+' '+p).width>150&&t) o.lines.push(p); else o.lines[o.lines.length-1]=t?t+' '+p:p; } }
  const L=o.lines, w=Math.max(...L.map(t=>c.measureText(t).width))+18, h=L.length*15+11, y=o.y-84-h, a=clamp(Math.min(o.msgT*3,(3.600-o.msgT)*6),0,1); c.globalAlpha=a; c.beginPath(); c.roundRect(o.x-w/2,y,w,h,9); c.moveTo(o.x-5,y+h-.5); c.lineTo(o.x,y+h+8); c.lineTo(o.x+6,y+h-.5); c.fillStyle='#fffdf6'; c.strokeStyle='#4a2f2a'; c.lineWidth=2; c.stroke(); c.fill(); c.fillStyle='#4a2f2a'; c.textAlign='center'; L.forEach((t,i)=>c.fillText(t,o.x,y+16+i*15)); c.globalAlpha=1;
}

// ----- Monstros -----
function mobPlace(q,m) { // deformações: tranco do golpe, preparação do ataque, bote e rugido
  const T=m.T, w=m.wind>0?1-m.wind/m.windD:0, s=m.sq, b=m.born>0?1-m.born*2:1; let sx=1+s*.3*Math.cos(s*8), sy=1-s*.27*Math.cos(s*8), ox=0;
  if (s>0) q.rotate((m.sdx||0)*s*.2); if (w) { ox-=7*w; sx*=1+.07*w; sy*=1-.09*w; } if (m.lunge>0) { const l=Math.sin(m.lunge*Math.PI); ox+=17*l; sx*=1+.12*l; sy*=1-.04*l; } if (m.roar>0) { const r=Math.sin(m.roar*30)*.04; sx*=1.090+r; sy*=1.090-r; }
  if (m.st.stun) q.rotate(Math.sin(time*18)*.05); q.translate(m.face*ox*(T.boss?1.500:1),0); q.scale(m.face*b*sx,b*sy); const [w0,h0,x0,y0]=MOBBOX(T), [st,i]=mobState(m); q.drawImage(mobFrame(T.id,st,i),-x0,-y0,w0,h0);
}
const GLOW={ lanterna:['#ffb347',46,-24], micelia:['#c9f07a',80,-40], lencol:['#ffc46a',34,-26], raposa:['#8fd8ff',34,-20] };
function drawMob(c,m) {
  const T=m.T, z=T.size, w=m.wind>0?1-m.wind/m.windD:0, put=q=>mobPlace(q,m), box=MOBBOX(T), g=GLOW[T.id]; shadow(c,m.x,m.y,(T.boss?34:17),.26); if (g) { c.save(); c.globalCompositeOperation='lighter'; glow(c,m.x,m.y+g[2],g[1]*(1+Math.sin(time*5+m.x)*.08),g[0],.42); c.restore(); } c.save(); if (m.some>0) c.globalAlpha=clamp(m.some*1.6,.12,1); c.translate(m.x,m.y); put(c); c.restore();
  if (m.flash>0) tinted(c,m.x,m.y,...box,'#ffffff',Math.min(T.boss?.45:.8,m.flash*9),put); else if (w>0) tinted(c,m.x,m.y,...box,'#ff3a2a',w*.4,put); else if (m.broken>0) tinted(c,m.x,m.y,...box,'#ffe27a',.22+Math.sin(time*14)*.12,put);
  const h=T.boss?112:52; if (w>.05) { const s=(T.boss?1.500:1)*(1+(1-w)*.6); label(c,'!',m.x,m.y-h-2,'#ff5a45',20*s,900); }
  if (m.st.stun) for (let i=0;i<3;i++) star(c,m.x+Math.cos(time*5+i*2.1)*15*z,m.y-h+Math.sin(time*5+i*2.1)*4,4.5,'#ffe27a'); if (m.st.burn&&Math.random()<.22) part({x:m.x+rnd(-12,12)*z,y:m.y-rnd(4,28)*z,vy:-55,col:'#ff8a3a',d:.4,r:4,k:'flame'}); if (m.st.poison&&Math.random()<.12) part({x:m.x+rnd(-12,12)*z,y:m.y-rnd(4,28)*z,vy:-32,col:'#a8d84a',d:.6,r:3.5,k:'bub'}); if (m.st.slow) { c.globalAlpha=.4; ell(c,m.x,m.y,20*z,8*z,'#a5dcff',null); c.globalAlpha=1; }
}
function mobTag(c,m) { // barra e nome: só de quem está ferido, na mira ou é chefe
  if (m.div>0) { const v=Math.min(1,m.divT/4); c.fillStyle='rgba(42,22,30,.9)'; c.fillRect(m.x-13,m.y+(m.T.boss?8:9),26,6); c.fillStyle='#c9a2ff'; c.fillRect(m.x-11.6,m.y+(m.T.boss?9.4:10.4),23.2*v,3.2); }
  const ml=males(m); ml.forEach((k,i)=>{ const X=m.x+(i-(ml.length-1)/2)*11, Y=m.y+(m.T.boss?-2:-1); c.fillStyle='rgba(42,22,30,.9)'; c.fillRect(X-5,Y-1,10,8); c.fillStyle=COR_MAL[k]; c.fillRect(X-3.6,Y+.4,7.2,5.2); if (k==='sangue'&&m.sg>1) label(c,m.sg,X,Y+6,'#ffffff',9); });
  const T=m.T, on=P.target===m; if (!T.boss&&(m.gh<T.hp||on)) lifeBar(c,m.x,m.y+8,38,4.600,m.hp/T.hp,m.gh/T.hp,'#f0503f'); if (T.boss?!(m.angry>0):on||T.alfa) label(c,`${T.n} · ${T.lv}`,m.x,m.y+(T.boss?22:27),T.boss?'#ffd98a':T.alfa?'#ffd23e':T.lv>S.lv+5?'#ffb3a5':'#fff',T.boss?14:T.alfa?13:11.5);
}
function drawCorpse(c,m) { // voa girando, clareia e some
  const T=m.T, k=m.t/m.d, h=T.boss?44:18, s=k<.7?1:1-(k-.7)/.3, [w0,h0,x0,y0]=MOBBOX(T), f=mobFrame(T.id,'h',0), put=q=>{ q.translate(0,-h); q.rotate(m.rot); q.scale(m.face*s,s); q.drawImage(f,-x0,-y0+h,w0,h0); };
  shadow(c,m.x,m.y,(T.boss?34:17)*s,.18); c.save(); c.translate(m.x,m.y-m.z); put(c); c.restore(); const R=Math.max(w0,h0)*1.300; tinted(c,m.x,m.y-m.z,R,R,R/2,R*.62,'#ffffff',k<.18?1:clamp((k-.45)*1.7,0,.95),put);
}

// ----- Projéteis -----
function drawShot(c,s) {
  const col=s.col, v=s.vis, tr=s.tr||[]; c.save(); c.globalCompositeOperation='lighter'; tr.forEach((p,i)=>glow(c,p[0],p[1],(v==='flecha'?7:s.big?17:12)*(1-i/11),v==='flecha'?'#fff0cf':col,.5*(1-i/tr.length))); if (v!=='flecha') glow(c,s.x,s.y,s.big?30:21,col,.8); c.restore();
  c.save(); c.translate(s.x,s.y); c.rotate(s.a||0); const k=s.big?1.45:1; c.scale(k,k);
  if (v==='flecha') { c.beginPath(); c.moveTo(-17,0); c.lineTo(8,0); done(c,null,'#7a4a2c'); poly(c,[[6,-4.500],[16,0],[6,4.500]],'#eef2f5'); poly(c,[[-17,0],[-23,-4],[-19,0],[-23,4]],'#e2574c'); }
  else if (v==='fogo') { path(c,'M12 0C10 8 0 9 -6 6C-10 5 -15 8 -21 4C-17 2 -17 -2 -21 -4C-15 -8 -10 -5 -6 -6C0 -9 10 -8 12 0Z','#ff7a2e',null); path(c,'M9 0C7 5 1 5 -3 3C-6 2 -9 3 -12 0C-9 -3 -6 -2 -3 -3C1 -5 7 -5 9 0Z','#ffe27a',null); ell(c,4,0,3.5,2.6,'#fff',null); }
  else if (v==='gelo') { poly(c,[[17,0],[3,-6],[-13,-3],[-9,0],[-13,4],[3,6]],'#9fdcf7','#3a7fae'); poly(c,[[15,0],[2,-3.500],[-7,-1],[2,0]],'#ffffff',null); }
  else if (v==='luz') { c.rotate(s.t*8); star(c,0,0,10,'#fff3b8','#e0a52e'); }
  else if (v==='lanca') { path(c,'M26 0L10 -6L-24 -2L-24 2L10 6Z','#ffe27a','#b9791c'); path(c,'M23 0L9 -2.500L-20 -.5L-20 .5L9 2.500Z','#ffffff',null); }
  else if (v==='carta') { c.rotate(s.t*11); rr(c,-6,-8,12,16,2,'#fffaf0','#4a2f2a'); star(c,0,0,4,'#e2574c',null); }
  else { ell(c,0,0,7,7,col,shade(col,-.45)); ell(c,-1.500,-1.500,3.6,3.6,shade(col,.7),null); }
  c.restore();
}

// ----- Itens no chão -----
function drawDrop(c,o) {
  if (o.t<0) return; const u=Math.min(1,o.t*2.6), h=Math.abs(Math.sin(Math.min(1,u*1.5)*Math.PI))*(u<.667?30:9)+Math.sin(time*4+o.x)*1.5, y=o.y-5-h; shadow(c,o.x,o.y+3,7);
  if (o.kind==='money') { ell(c,o.x,y,6,5.5,'#b9763e'); c.beginPath(); c.ellipse(o.x,y-2.5,6,3.5,0,Math.PI,TAU); c.closePath(); done(c,'#e8c98f'); }
  else if (o.kind==='card') { c.save(); c.globalCompositeOperation='lighter'; glow(c,o.x,y-4,30,'#ffe27a',.8); c.restore(); rr(c,o.x-6,y-12,12,17,2,'#fff8ea'); star(c,o.x,y-4,4,'#f0a43a'); }
  else if (o.kind==='eq') { const R=o.it.q>1?corItem(o.it):null; if (R) { c.save(); c.globalCompositeOperation='lighter'; const w=o.it.q===3?13:9, g=c.createLinearGradient(0,y-(o.it.q===3?150:95),0,y); g.addColorStop(0,hexA(R,0)); g.addColorStop(1,hexA(R,.75+Math.sin(time*5)*.12)); c.fillStyle=g; c.fillRect(o.x-w/2,y-150,w,150); c.restore(); } c.save(); c.globalCompositeOperation='lighter'; glow(c,o.x,y-2,22,TIER_COL[ITEMS[o.it.id].t],.7); c.restore(); rr(c,o.x-7,y-7,14,12,3,TIER_COL[ITEMS[o.it.id].t]); rr(c,o.x-2,y-4,4,5,1,'#fff'); }
  else if (o.kind==='use') { ell(c,o.x,y,5.5,6,USE[o.id].c); rr(c,o.x-2.5,y-10,5,5,1,'#eaf6fa'); } else if (o.kind==='ore') poly(c,[[o.x-6,y+3],[o.x-3,y-6],[o.x+5,y-5],[o.x+6,y+4]],'#8fa8c2'); else rr(c,o.x-5,y-6,10,10,4,'#c9b38e');
}

// ----- Bordas da tela: dano e vida baixa -----
let vig=null; function edge(c,col,a) { if (a<=0) return; if (!vig||vig.c!==col) { vig=document.createElement('canvas'); vig.c=col; vig.width=vig.height=128; const q=vig.getContext('2d'), g=q.createRadialGradient(64,64,38,64,64,90); g.addColorStop(0,hexA(col,0)); g.addColorStop(1,col); q.fillStyle=g; q.fillRect(0,0,128,128); } c.globalAlpha=clamp(a,0,1); c.drawImage(vig,0,0,W,H); c.globalAlpha=1; }

// ----- Cenário em ordem de profundidade. extra: [y, função] de quem mais aparece na cena -----
function drawScenery(c,V,extra) {
  drawGround(c,V); drawWater(c,V); if (G.T.id==='ruinas'&&G.arena&&see(V,G.arena.x,G.arena.y,200)) { c.save(); c.translate(G.arena.x,G.arena.y); c.scale(1,.69); for (const [a,l,w,k] of [[time*.35,132,9,'#5b3f66'],[time*.35/12,86,14,'#8a5a9a']]) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-w/2,14); c.lineTo(-w/3,-l+18); c.lineTo(0,-l); c.lineTo(w/3,-l+18); c.lineTo(w/2,14); c.closePath(); c.fillStyle=k; c.globalAlpha=.85; c.fill(); c.restore(); } dot(c,0,0,13,'#d9ac55'); c.restore(); }
  if (extra.under) extra.under(); const L=extra.list||[];
  for (const o of decor) { const q=DEC[o.t], [w,h,ox,oy]=q.dim; if (o.x+w-ox<V[0]||o.x-ox>V[2]||o.y+h-oy<V[1]||o.y-oy>V[3]) continue; L.push([o.y,()=>drawDecor(c,o,q)]); }
  for (const o of crit) if (o.k!=='passaro'&&o.k!=='gaivota'&&see(V,o.x,o.y,60)) L.push([o.y,()=>drawCrit(c,o)]);
  L.sort((a,b)=>a[0]-b[0]); for (const e of L) e[1]();
}
function drawDecor(c,o,q) {
  const [w,h,ox,oy]=q.dim, im=decImg(o.t,o.v), near=P&&!o.top&&q.h>46&&P.y<o.y+2&&P.y>o.y-q.h&&Math.abs(P.x-o.x)<w*.34+16; o.fa=lerp(o.fa??1,near?.42:1,.16); let k=0; if (q.sway) { k=Math.sin(time*1.150+o.x*.013+o.y*.007)*.017*q.sway; if (P&&q.sway>1) { const dx=o.x-P.x, dy=o.y-P.y, d=Math.hypot(dx,dy*1.500); if (d<30) k+=(dx<0?1:-1)*(1-d/30)*.42*(P.walk?1:.6); } }
  c.globalAlpha=o.fa; if (k) { c.save(); c.transform(1,0,-k,1,o.x,o.y); c.drawImage(im,-ox,-oy,w,h); c.restore(); } else c.drawImage(im,o.x-ox,o.y-oy,w,h); if (q.live) q.live(c,o,time); c.globalAlpha=1;
  if (!paused||!S) { if (o.t==='casa'&&Math.random()<.035) part({x:o.x-29,y:o.y-156,vx:rnd(4,12),vy:rnd(-26,-16),col:'#efeaf2',d:2.600,r:8,k:'puff',f:.4}); else if (o.t==='forja') { if (Math.random()<.07) part({x:o.x-32,y:o.y-154,vx:rnd(4,14),vy:rnd(-34,-20),col:'#a79fb0',d:2.400,r:9,k:'puff',f:.4}); if (Math.random()<.05) part({x:o.x-31+rnd(-9,9),y:o.y-16,vx:rnd(-12,12),vy:rnd(-70,-30),col:'#ffb347',d:.8,r:2}); } }
}
function drawLights(c,V) { c.globalCompositeOperation='lighter'; for (const o of lights) { const [k,r,y]=DEC[o.t].glow; if (see(V,o.x,o.y+y,r)) { const f=1+Math.sin(time*3+o.x)*.05; glow(c,o.x,o.y+y,r*f,k,.3); glow(c,o.x,o.y+2,r*.9,k,.14,.45); } } c.globalCompositeOperation='source-over'; }

let lastDraw=0;
function draw() {
  const c=cx, rt=performance.now()/1000, rdt=Math.min(.05,rt-lastDraw); lastDraw=rt; LW=2.2;
  const vw=W/2/Z/BZ, vh=H/Z/BZ, mx=clamp(cam.x,Math.min(vw,WORLD/2),Math.max(WORLD-vw,WORLD/2)), my=clamp(cam.y,Math.min(vh*.52,WORLD/2),Math.max(WORLD-vh*.48,WORLD/2)); cam.x=mx; cam.y=my;
  const q=trauma*trauma*11, zz=Z*BZ*(1+punch*punch*.045), jx=(Math.sin(rt*71)+Math.sin(rt*43+1))*q*.5+kickX, jy=(Math.sin(rt*67+2)+Math.sin(rt*39))*q*.5+kickY, tilt=Math.sin(rt*53)*trauma*trauma*.012;
  const world=()=>{ c.setTransform(DPR,0,0,DPR,0,0); c.translate(W/2+jx,H*.52+jy); if (tilt) c.rotate(tilt); c.scale(zz,zz); c.translate(-mx,-my); }, flat=()=>c.setTransform(DPR,0,0,DPR,0,0);
  const V=[mx-vw-14,my-vh*.52-14,mx+vw+14,my+vh*.48+14], vis=o=>o.x>V[0]-110&&o.x<V[2]+110&&o.y>V[1]-20&&o.y<V[3]+130;
  flat(); c.fillStyle=G.T.pal[1]; c.fillRect(0,0,W,H); world(); const list=[];
  for (const o of mobs) if (vis(o)) list.push([o.y,()=>drawMob(c,o)]); for (const o of aliados) if (vis(o)&&!o.trap) list.push([o.y,()=>drawAliado(c,o)]); for (const o of npcs) if (vis(o)) list.push([o.y,()=>drawNpc(c,o)]); for (const o of drops) if (vis(o)) list.push([o.y,()=>drawDrop(c,o)]); for (const o of corpses) list.push([o.y,()=>drawCorpse(c,o)]); list.push([P.y,()=>drawHero(c)]);
  drawScenery(c,V,{list,under:()=>{
    for (const p of portals) if (vis(p)) drawPortal(c,p);
    for (const z of zones) { const a=Math.min(1,(z.d-z.t)*2,z.t*5); c.globalAlpha=.26*a; ell(c,z.x,z.y,z.r,z.r*.7,z.col,null); c.globalAlpha=.9*a; c.setLineDash([12,9]); c.lineDashOffset=-time*40; c.beginPath(); c.ellipse(z.x,z.y,z.r,z.r*.7,0,0,TAU); c.strokeStyle=shade(z.col,.4); c.lineWidth=3; c.stroke(); c.setLineDash([]); c.globalAlpha=1; }
    for (const a of aliados) if (a.trap&&vis(a)) drawArmadilha(c,a);
    drawAvisos(c);
    for (const f of fxU) FXD[f.type](c,f,Math.min(1,f.t/f.d)); c.globalAlpha=1;
    if (P.cast) glyphRing(c,P.x,P.y,38+Math.min(1,P.cast.t*5)*8,elCol(SK[P.cast.id].el),.9,time*2.4);
    if (P.tx!=null) { c.globalAlpha=.8; ell(c,P.tx,P.ty,9+Math.sin(time*8)*2,5,null,'#ffffff'); c.globalAlpha=1; }
    const g=P.target; if (g) { const r=1+Math.sin(time*7)*.05; c.lineWidth=3; c.strokeStyle='#ff6a4d'; c.beginPath(); c.ellipse(g.x,g.y,(g.T.boss?48:25)*r,(g.T.boss?18:9.5)*r,0,0,TAU); c.stroke(); } }});
  for (const s of shots) drawShot(c,s); for (const g of gibs) drawGib(c,g);
  for (const f of fxO) { c.globalAlpha=1; FXD[f.type](c,f,Math.min(1,f.t/f.d)); } c.globalAlpha=1; for (const p of parts) drawPart(c,p); drawSky(c,V); drawClouds(c,V);
  // luz do lugar por cima da cena; barras, nomes e números ficam limpos por último
  flat(); drawTint(c); drawShafts(c); drawAmb(c,rdt); world(); drawLights(c,V);
  for (const m of mobs) if (vis(m)) mobTag(c,m); heroBars(c); setaMissao(c); for (const n of npcs) if (vis(n)) { npcTag(c,n); bubble(c,n); } for (const p of portals) if (vis(p)) label(c,MAPS[p.to].n,p.x,p.y-86,'#e6f8ff',13.5); for (const t of texts) drawText(c,t);
  flat(); if (flashA>0) { c.globalAlpha=Math.min(.75,flashA); c.fillStyle=flashC; c.fillRect(0,0,W,H); c.globalAlpha=1; }
  const low=P.dead?0:clamp(.3-P.hp/D.hpM,0,.3)*2*(.7+Math.sin(rt*6)*.3); edge(c,'#c4182a',Math.max(hurtA*.85,low)); if (mapCard>0) drawCard(c);
  if (fadeT>0) { fadeT-=1/60; c.globalAlpha=clamp(fadeT/.35,0,1); c.fillStyle='#fff8ea'; c.fillRect(0,0,W,H); c.globalAlpha=1; } G.quota=1;
}
// Seta dourada em volta do herói: aponta para o alvo da missão, ou para o portal que leva até ele
function rumo() {
  const q=missao(); if (!q||feita()||P.dead) return null; const alvo=q.k==='kill'&&Object.keys(MAPS).find(i=>MAPS[i].mobs.includes(q.m)||MAPS[i].boss===q.m); if (!alvo) return null;
  if (alvo!==map.id) { // o primeiro passo do caminho mais curto entre os mapas
    const de={[map.id]:null}, fila=[map.id]; while (fila.length&&!(alvo in de)) { const i=fila.shift(); for (const v of [MAPS[i].prev,MAPS[i].next,MAPS[i].lado]) if (v&&!(v in de)) { de[v]=i; fila.push(v); } }
    let v=alvo; while (de[v]&&de[v]!==map.id) v=de[v]; return portals.find(p=>p.to===v); }
  let b=null, bd=1e9; for (const m of mobs) if (m.T.id===q.m) { const d=dist(m,P); if (d<bd) { bd=d; b=m; } } if (!b) for (const o of G.tocas||[]) if (o.m===q.m) b=o; return b;
}
function setaMissao(c) {
  const g=rumo(); if (!g||dist(g,P)<150||mobs.some(m=>m.T.boss&&m.angry>0)) return; const a=Math.atan2(g.y-P.y,g.x-P.x), r=66+Math.sin(time*5)*4; c.save(); c.translate(P.x+Math.cos(a)*r,P.y-24+Math.sin(a)*r*.8); c.rotate(a); LW=2.4; poly(c,[[13,0],[-7,-9],[-3,0],[-7,9]],'#ffd23e','#4a2f2a'); c.restore(); LW=2.2;
}
function drawPortal(c,p) { // arco de luz em espiral
  c.save(); c.globalCompositeOperation='lighter'; glow(c,p.x,p.y,62,'#6fd0ff',.7,.5); glow(c,p.x,p.y-34,52,'#6fd0ff',.45); c.restore(); c.save(); c.translate(p.x,p.y); c.scale(1,.46); for (const [r,s,w,k] of [[38,1,3.4,'#ffffff'],[31,-1.6,2.2,'#bfefff'],[23,2.2,2,'#ffffff']]) { c.beginPath(); for (let i=0;i<3;i++) { const a=time*s+i*TAU/3; c.moveTo(Math.cos(a)*r,Math.sin(a)*r); c.arc(0,0,r,a,a+1.5); } c.lineWidth=w; c.strokeStyle=k; c.stroke(); } c.restore();
  for (let i=0;i<9;i++) { const q=(time*.5+i/9)%1, a=i*2.4+time*1.3; c.globalAlpha=Math.sin(q*Math.PI)*.95; dot(c,p.x+Math.cos(a)*27*(1-q*.4),p.y+Math.sin(a)*10-q*74,2.8*(1-q*.4),i%2?'#ffffff':'#9fe4ff'); } c.globalAlpha=1;
}
function npcTag(c,o) { label(c,o.n,o.x,o.y+17,'#fff',12.5); label(c,o.role,o.x,o.y+31,'#ffe9a8',11.5,700); if (o.id==='mestra'&&canEvolve()) star(c,o.x,o.y-86+Math.sin(time*4)*3,10,'#ffd23e'); }
function drawCard(c) { const R=W<700?W-76:W, k=clamp(Math.min(mapCard*2.4,(2.6-mapCard)*4),0,1), y=H*.3; // no celular, deixa livre a coluna de botões à direita
  c.globalAlpha=k; const g=c.createLinearGradient(0,0,R,0); g.addColorStop(0,'rgba(40,22,34,0)'); g.addColorStop(.5,'rgba(40,22,34,.72)'); g.addColorStop(1,'rgba(40,22,34,0)'); c.fillStyle=g; c.fillRect(0,y-34,R,72); c.fillStyle='#f0c85a'; c.fillRect(R*.2,y-34,R*.6,1.5); c.fillRect(R*.2,y+37,R*.6,1.5); c.textAlign='center'; c.fillStyle='#fffaf0'; c.font='800 29px "Baloo 2", Nunito, sans-serif'; c.lineJoin='round'; c.lineWidth=5; c.strokeStyle='rgba(40,22,34,.8)'; c.strokeText(map.n,R/2,y+6); c.fillText(map.n,R/2,y+6); c.font='800 14px Nunito, sans-serif'; c.fillStyle='#ffe9a8'; { const t=map.mobs.length?'Nível '+map.lv:'Lugar seguro'; c.lineWidth=3.5; c.strokeText(t,R/2,y+27); c.fillText(t,R/2,y+27); } c.globalAlpha=1; }

// Prepara os quadros mais usados aos poucos, para não travar quando a luta começa
function prewarm() {
  warmQ=[]; for (const o of decor) if (P&&Math.hypot(o.x-P.x,o.y-P.y)<620) warmQ.push(()=>decImg(o.t,o.v)); const h=heroLook(), w=D.wtype, H=(st,n,v)=>{ for (let i=0;i<n;i++) warmQ.push(()=>heroFrame(h,st,i,v,w)); }; H('walk',8,'f'); H('idle',6,'f'); H('walk',8,'b'); H('ready',6,'f');
  for (const id of new Set(map.mobs)) for (const [st,n] of [['i',8],['w',8],['a',3],['s',1],['h',1]]) for (let i=0;i<n;i++) warmQ.push(()=>mobFrame(id,st,i));
  if (map.mobs.length) for (const v of ['f','b']) for (const st of 'abc') H(st,ATK_STEPS,v); H('hurt',1,'f'); H('cast',4,'f'); H('push',6,'f'); H('ready',6,'b'); H('idle',6,'b');
  if (map.boss) for (const [st,n] of [['i',8],['w',8],['a',3],['s',1],['h',1]]) for (let i=0;i<n;i++) warmQ.push(()=>mobFrame(map.boss,st,i));
}
