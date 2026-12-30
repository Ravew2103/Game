// ===== Arte: tudo desenhado em canvas =====
const $ = i => document.getElementById(i);
const clamp = (v,a,b) => v<a?a:v>b?b:v, lerp = (a,b,k) => a+(b-a)*k, rnd = (a,b) => a+Math.random()*(b-a), pick = a => a[Math.random()*a.length|0], dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const INK = '#4a2f2a', TAU = Math.PI*2;
let LW = 2.2;
function shade(hex, k) { // k>0 clareia, k<0 escurece
  const n = parseInt(hex.slice(1),16), f = v => Math.max(0,Math.min(255, Math.round(k>0 ? v+(255-v)*k : v*(1+k))));
  return '#'+[n>>16,(n>>8)&255,n&255].map(v => f(v).toString(16).padStart(2,'0')).join('');
}
const hexA = (h,a) => h+Math.round(clamp(a,0,1)*255).toString(16).padStart(2,'0');
function done(c, fill, line=INK) { if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = LW; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
function ell(c,x,y,rx,ry,fill,line,rot=0) { c.beginPath(); c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),rot,0,TAU); done(c,fill,line); }
function poly(c,p,fill,line) { c.beginPath(); p.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1])); c.closePath(); done(c,fill,line); }
function path(c,d,fill,line) { const p = new Path2D(d); if (fill) { c.fillStyle=fill; c.fill(p); } if (line!==null) { c.strokeStyle=line||INK; c.lineWidth=LW; c.lineJoin=c.lineCap='round'; c.stroke(p); } }
function rr(c,x,y,w,h,r,fill,line) { c.beginPath(); c.roundRect(x,y,w,h,r); done(c,fill,line); }
function ball(c,x,y,rx,ry,col,line) { // forma redonda com sombra embaixo e luz em cima
  ell(c,x,y,rx,ry,col,null); c.save(); c.beginPath(); c.ellipse(x,y,rx,ry,0,0,TAU); c.clip();
  ell(c,x-rx*.18,y-ry*.28,rx*1.02,ry*1.02,shade(col,.16),null); ell(c,x-rx*.4,y-ry*.52,rx*.3,ry*.2,shade(col,.55),null,-.4); c.restore(); ell(c,x,y,rx,ry,null,line||INK); }
function eyes(c,x,y,gap,r,o={}) { for (const s of [-1,1]) { const ex=x+s*gap;
    if (o.shut) { c.beginPath(); c.arc(ex,y,r,.2,Math.PI-.2); done(c,null); continue; }
    ell(c,ex,y,r*.82,r*1.15,o.c||'#3a2320',null); ell(c,ex-r*.25,y-r*.4,r*.34,r*.4,'#fff',null);
    if (o.mad) { c.beginPath(); c.moveTo(ex-s*r*1.1,y-r*1.1); c.lineTo(ex+s*r*1.1,y-r*2); done(c,null); } }
  if (o.blush!==0) for (const s of [-1,1]) ell(c,x+s*(gap+r*1.5),y+r*1.5,r*.8,r*.45,'rgba(240,110,110,.5)',null); }
function mouth(c,x,y,w,open) { c.beginPath(); if (open) { c.ellipse(x,y,w,w*.9,0,0,TAU); done(c,'#7c2b30'); } else { c.arc(x,y-w*.6,w,.35,Math.PI-.35); done(c,null); } }

function gear(c,x,y,r,n,col) { c.beginPath(); for (let i=0;i<n*4;i++) { const a=i/(n*4)*TAU, k=(i%4<2)?r:r*.76; c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k); } c.closePath(); done(c,col); ell(c,x,y,r*.3,r*.3,'#fff3d3'); }

function star(c,x,y,r,col,line) { c.beginPath(); for (let i=0;i<10;i++) { const a=-Math.PI/2+i*Math.PI/5,k=i%2?r*.45:r; c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k); } c.closePath(); done(c,col,line); }
function falconArt(c,t) { // falcão do Falcoeiro, em voo
  const f=Math.sin(t*9)*9; const wing=k=>{ for (let i=3;i>=0;i--) cel(c,`M${k*2} -2C${k*(8+i)} ${-9-f-i} ${k*(17+i)} ${-7-f*1.200+i*2.500} ${k*(21-i)} ${1-f*.8+i*3}C${k*13} ${2+i} ${k*7} ${3+i} ${k*2} 3Z`,i%2?'#c99a63':'#8f5f36',{s:1,lw:.8}); };
  wing(-1); cel(c,'M-5 0L-17 -3L-15 0L-17 4L-5 4Z','#7a4a2a',{s:.9,lw:.8}); celE(c,0,1,9,5.500,'#b07a48',{s:1.600,in:q=>{ celE(q,3,4,6,4,'#fff0d6',{s:0,h:0,line:null}); for (const [x,y] of [[0,3],[3,5],[6,3]]) dot(q,x,y,.6,'#8f5f36'); }}); wing(1);
  celE(c,9,-3.500,5.400,5.200,'#fff0d6',{s:1.200,in:q=>fil(q,'M2 -10L16 -10L15 -5L8 -4L3 -2Z','#8f5f36')}); cel(c,'M13 -5C17 -5 19 -2.500 17.500 .5C16 -1 14.500 -1.500 13 -1.500Z','#f0a43a',{s:.6}); dot(c,11,-4,1.500,'#2a1812'); dot(c,10.600,-4.600,.6,'#fff'); }

const NPCS = [
  {id:'mestra',n:'Mestra Nogueira',role:'Evolução de classe',x:900,y:680,w:'cajado',h:{cls:'mestra',hair:2,hc:6,skin:2,eye:3,wt:1},say:['As classes são como nozes: cada uma se abre no seu tempo.','No nível de classe 10, venha me ver.','Já vi aprendiz virar lenda. Já vi lenda virar sopa.']},
  {id:'loja',n:'Seu Damasco',role:'Loja',x:690,y:905,h:{cls:'loja',hair:0,hc:0,skin:1,eye:0},say:['Suco fresquinho! Cura até tristeza.','Traga seus espólios que eu compro tudo.','Promoção: leve dez, pague dez!']},
  {id:'ferreira',n:'Ferreira Íris',role:'Refino',x:1108,y:918,w:'martelo',h:{cls:'ferreira',hair:7,hc:1,skin:3,eye:4,wt:0},say:['Até +4 eu garanto. Depois disso, reza.','Sentiu o cheiro? É aço novo.','Minério bom canta quando bate.']},
  {id:'cura',n:'Irmã Camomila',role:'Cura grátis',x:782,y:1142,h:{cls:'cura',hair:1,hc:2,skin:0,eye:2},say:['Deixe eu ver esse arranhão.','Chá de camomila resolve metade. O descanso resolve o resto.','Volte inteiro, por favor.']},
];

// ===== Ícones para a interface =====
const iconCache = {};
// Miniatura de cada lugar: [peça do cenário, variação, x, y, escala]
const PLACE = { vila:[['arvore',1,18,74,.42],['casa',0,56,84,.46]], campos:[['arvore',3,80,72,.4],['moinho',0,40,80,.42],['flor',1,76,90,.7]], bosque:[['pinheiro',0,20,76,.5],['pinheiro',1,82,74,.46],['cogumelo',0,52,88,.72]],
  costa:[['farol',0,30,76,.34],['palmeira',0,70,84,.5],['concha',0,34,92,.8]], ruinas:[['arvoreseca',0,18,80,.46],['torrerelogio',0,56,86,.31]], pico:[['pinheironeve',0,20,76,.5],['trono',0,58,86,.54]] };
function icon(kind, id, extra) {
  const key = kind+id+(extra||''); if (iconCache[key]) return iconCache[key];
  const S=112, cv=mk(S,S), c=cv.getContext('2d'); c.scale(S/96,S/96); LW=2.2; const fit=(w,h,ox,oy,k,f,o)=>c.drawImage(bake(w,h,ox,oy,k*S/96,f,o),0,0,96,96);
  if (kind==='skill') { const s=SK[id], k=ELEMENTS[s.el].c, col = s.ic?(s.t==='pas'?mix(CLASSES[Object.keys(CLASSES).find(c=>CLASSES[c].sk.includes(id))].col[0],'#6f6a80',.35):'#d9822b'):s.t==='pas'?'#8b7d86':s.t==='aura'?'#d9822b':s.t==='heal'?'#4fae6e':s.el==='neutro'?'#b0584a':k; const g=c.createLinearGradient(0,0,0,96); g.addColorStop(0,shade(col,.35)); g.addColorStop(1,shade(col,-.3)); c.fillStyle=g; c.fillRect(0,0,96,96); c.globalAlpha=.25; for (let i=0;i<8;i++) { c.save(); c.translate(48,48); c.rotate(i*TAU/8); fil(c,'M0 0L9 -80L-9 -80Z','#ffffff'); c.restore(); } c.globalAlpha=1; c.translate(48,48); c.scale(1.7,1.7); glyph(c,s); if (s.final) { c.setTransform(S/96,0,0,S/96,0,0); c.strokeStyle='#ffd23e'; c.lineWidth=9; c.strokeRect(2,2,92,92); } }
  else if (kind==='mob') { const m=MOBS[id], k=id==='algodao'?.68:m.boss?.78:1.450; fit(96/k,96/k,(id==='algodao'?52:46)/k,(m.boss?90:80)/k,k,q=>MART[id](q,1,{}),{box:m.boss?[-44,-104,46,4]:[-20,-46,22,2]}); }
  else if (kind==='card') { const m=MOBS[id], e=ELEMENTS[m.el].c; rr(c,14,3,68,90,8,m.boss?'#f0bd3a':'#fff8ea'); if (m.boss) { c.globalAlpha=.5; ln(c,'M18 20L18 80M78 20L78 80','#fff3c4',2); c.globalAlpha=1; } c.save(); c.beginPath(); c.roundRect(20,9,56,62,5); c.clip(); const g=c.createRadialGradient(48,34,4,48,40,46); g.addColorStop(0,shade(e,.85)); g.addColorStop(1,shade(e,.05)); c.fillStyle=g; c.fillRect(20,9,56,62); c.globalAlpha=.3; for (let i=0;i<10;i++) { c.save(); c.translate(48,46); c.rotate(i*TAU/10); fil(c,'M0 0L6 -60L-6 -60Z','#ffffff'); c.restore(); } c.globalAlpha=.3; ell(c,48,66,20,4,'#2a1830',null); c.globalAlpha=1; const k=m.boss?.5:1.120, [bw,bh,bx,by]=MOBBOX(m), f=bake(bw,bh,bx,by,k*S/96*1.5,q=>MART[id](q,1,{}),{box:m.boss?[-44,-104,46,4]:[-20,-46,22,2]}); c.drawImage(f,47-bx*k,66-by*k,bw*k,bh*k); c.restore(); rr(c,20,9,56,62,5,null); star(c,48,82,6,m.boss?'#fff':e); }
  else if (kind==='item') { const I0=ITEMS[id], it=ARTE[id]?I0:ITEMS[I0.img]||I0, t=it.t; const TX=ARTE[id]||(!I0.des&&ARTE[it.id]);
    if (TX) fit(56,56,28,28,1.714,q=>risca(q,TX),{box:[-22,-24,22,22],line:1.1}); else
    if (it.slot==='arma') fit(60,60,30,30,1.6,q=>{ const w=it.w; if (ICW[w]) { q.rotate(w==='baralho'?0:.72); q.scale(ICW[w][0],ICW[w][0]); q.translate(0,ICW[w][1]); return weaponArt(q,w,t); } q.rotate(w==='arco'?.35:.72); const k=w==='adaga'?1.75:w==='cajado'?.98:w==='arco'?1.08:1.28; q.scale(k,k); q.translate(w==='arco'?0:0,{espada:12,cajado:7,arco:0,adaga:7,maca:9}[w]); weaponArt(q,w,t); },{box:[-26,-26,26,26],line:1.2});
    else if (it.slot==='cabeca') fit(56,56,28,28,1.714,q=>{ q.translate(-1,[13,5,16,17,15][t]); const z=t===1?.92:1.150; q.scale(z,z); HEADS[t](q,'f'); },{box:[-22,-22,22,16],line:1.1});
    else if (it.slot==='capa') fit(48,48,24,24,2,q=>{ q.translate(0,20.500); capeArt(q,{sw:.25},'b',{...CAPES[t]},30); },{box:[-14,-20,16,20],line:1});
    else fit(56,56,28,28,1.714,q=>GEAR[it.slot][t](q),{box:[-20,-20,20,20],line:1.1}); if (I0.hue&&!(ARTE[id])) giraCor(c,I0.hue); }
  else if (kind==='use') { const u=USE[id]; fit(56,56,28,29,1.714,q=>{ const big=/[23]$/.test(id); cel(q,'M-6 -19L-6 -9C-17 -5 -18 20 0 20C18 20 17 -5 6 -9L6 -19Z','#e6f5fb',{s:0,h:0}); cel(q,'M-12.500 2C-14.500 18 -7 18 0 18C7 18 14.500 18 12.500 2Q6 5 0 2T-12.500 2Z',u.c,{s:2.600,line:null}); for (const [x,y,r] of [[-4,8,1.600],[4,12,1.200],[2,5,.9]]) dot(q,x,y,r,'#ffffff',.6); ln(q,'M-6 -19L-6 -9C-17 -5 -18 20 0 20C18 20 17 -5 6 -9L6 -19',lnc('#a8d4e6'),1.400); ln(q,'M-9.500 -2C-12.500 3 -12 10 -9 14','#ffffff',2,.85); celR(q,-7.500,-24,15,6.500,2,'#b9824c',{s:1.300}); ln(q,'M-7 -11Q0 -8.500 7 -11',big?'#f0bd4a':'#c9b08a',2.400); if (big) celE(q,0,-9,2.400,2.400,'#e2574c',{s:.7}); },{box:[-14,-22,14,20],line:1.1}); }
  else if (kind==='ore') fit(56,56,28,30,1.714,q=>{ celP(q,[[-18,9],[-13,-8],[1,-15],[15,-6],[18,10],[3,17]],'#8795a8',{s:2.400}); celP(q,[[-12,-7],[1,-14],[4,-1],[-6,3]],'#c4d3e2',{s:1}); celP(q,[[4,-1],[14,-5],[17,9],[7,8]],'#6fc4dc',{s:1.400}); celP(q,[[-6,3],[4,-1],[7,8],[1,15]],'#9fb0c2',{s:1}); star(q,-7,-9,3,'#ffffff',null); star(q,11,2,2.200,'#ffffff',null); },{box:[-18,-15,18,17],line:1.1});
  else if (kind==='place') { const T=TERR[id], g=c.createLinearGradient(0,0,0,60); g.addColorStop(0,shade(MAPS[id].sky,-.12)); g.addColorStop(1,shade(MAPS[id].sky,.45)); c.fillStyle=g; c.fillRect(0,0,96,96); ell(c,16,66,46,22,shade(T.pal[0],-.1),null); ell(c,84,64,44,20,T.pal[0],null); ell(c,48,96,84,38,T.pal[2],null); ell(c,48,104,34,24,T.path,null);
    for (const [t,v,x,y,k] of PLACE[id]) { const q=DEC[t], [w,h,ox,oy]=q.dim; ell(c,x,y,q.h*k*.26,q.h*k*.07,'rgba(40,20,60,.28)',null); c.drawImage(bake(w,h,ox,oy,k*S/96*1.500,z=>{ LW=2; q.f(z,v%(q.n||1)); },{box:[-w*.34,-q.h,w*.34,6],line:q.h>90?1.700:1.300}),x-ox*k,y-oy*k,w*k,h*k); if (t==='moinho'||t==='torrerelogio') { c.save(); c.translate(x,y); c.scale(k,k); q.live(c,{x:0,y:0,v:0},t==='moinho'?.9:5.2); c.restore(); } } }
  else if (kind==='face') { const h=JSON.parse(extra), top=Math.max(bodyBox(h,null,true)[1]-3,-90), z=Math.max(50,-25-top), k=96/z; fit(z,z,z/2-1,z+25,k,q=>drawBody(q,h,poseOf('idle',0,'f',null,h.cls)),{box:[-16,-62,18,2],line:.9}); }
  else if (kind==='hero') { const h=extra?JSON.parse(extra):{cls:id,hair:0,hc:0,skin:0}; const k=1.220, f=bake(HW,HH,HX,HY,k*S/96,q=>drawBody(q,h,poseOf('idle',0,'f',null,h.cls)),{box:[-16,-62,18,2]}); c.drawImage(f,47-HX*k,107-HY*k,HW*k,HH*k); }
  return iconCache[key]=cv.toDataURL();
}
// Retrato de corpo inteiro para a ficha do herói e a criação
// Retrato: mede o desenho e enquadra bem de perto. O aprendiz usa medida fixa, para não mudar de tamanho ao trocar o cabelo.
function bodyBox(h,w,real) {
  if (!real&&h.cls==='aprendiz'&&h.head==null) return [-31,-77,33,5]; const X=80,Y=116,N=160,M=132, q=mk(N,M).getContext('2d',{willReadFrequently:true}); q.translate(X,Y); drawBody(q,h,poseOf('idle',0,'f',w,h.cls));
  const d=q.getImageData(0,0,N,M).data; let a=N,b=M,e=0,f=0; for (let y=0;y<M;y++) for (let x=0;x<N;x++) if (d[(y*N+x)*4+3]>50) { if (x<a) a=x; if (x>e) e=x; if (y<b) b=y; if (y>f) f=y; } return e?[a-X,b-Y,e+1-X,f+1-Y]:[-31,-77,33,5]; }
function portrait(h,w,k=2) { const key='P'+lookKey(h)+w+k; if (iconCache[key]) return iconCache[key];
  const [a,b,e,f]=bodyBox(h,w), z=Math.min(112/(e-a+7),118/(f-b+7)), vw=112/z, vh=118/z; return iconCache[key]=bake(vw,vh,vw/2-(a+e)/2,vh/2-(b+f)/2,k*z,c=>drawBody(c,h,poseOf('idle',0,'f',w,h.cls)),{box:[-16,-62,18,2]}).toDataURL(); }
// Ícones de armadura, botas e amuleto por tier
const vest='M-9 -18L-21 -11L-17 1L-12 -2L-13 18Q0 22 13 18L12 -2L17 1L21 -11L9 -18Q0 -10 -9 -18Z';
const GEAR = {
  corpo:[
    c=>{ cel(c,vest,'#f2e6cc',{s:2.600}); cel(c,'M-7 -11L7 -11L10 17Q0 20.500 -10 17Z','#b98a5a',{s:1.800}); ln(c,'M-7 -11L-9 -17M7 -11L9 -17','#7b5230',2); celR(c,-6,3,12,8,1.500,'#a8784a',{s:1.200}); ln(c,'M-4 -7L4 -7','#7b5230',1); },
    c=>{ cel(c,vest,'#8a5f3a',{s:2.600}); for (let y=-9;y<18;y+=7) for (const x of [-7,0,7]) cel(c,`M${x-4.500} ${y}Q${x} ${y+9} ${x+4.500} ${y}Q${x} ${y-4} ${x-4.500} ${y}Z`,(x+y)%2?'#b07d4e':'#9c6c40',{s:1,h:.6,lw:.9}); leaf(c,-13,-9,-.6,.55,'#6fae4a'); leaf(c,13,-9,.6,.55,'#6fae4a'); },
    c=>{ cel(c,vest,'#4fa0c4',{s:2.600,in:q=>{ for (let y=-12;y<20;y+=5) for (let x=-18;x<19;x+=6) { q.beginPath(); q.arc(x+((y+12)/5%2?3:0),y,3.400,0,Math.PI); q.lineWidth=1.200; q.strokeStyle='#d6f2fb'; q.stroke(); } }}); celE(c,0,-9,3.600,3.600,'#ffd9c9',{s:1}); },
    c=>{ cel(c,vest,'#d9a040',{s:3}); ln(c,'M-9 -4Q0 1 9 -4M0 -13L0 19','#8a5a16',1.400); gearD(c,0,6,6.500,8,'#b9793a'); dot(c,0,6,2.200,'#fff3c4'); for (const [x,y] of [[-9,-12],[9,-12],[-10,14],[10,14]]) dot(c,x,y,1.300,'#fff0b8'); },
    c=>{ cel(c,vest,'#e6effc',{s:2.600}); fluff(c,[[-17,-8,4.500],[-10,-15,4.500],[-3,-12,4],[4,-12,4],[11,-15,4.500],[17,-8,4.500]],'#ffffff'); fluff(c,[[-11,18,4],[-4,19.500,4],[4,19.500,4],[11,18,4]],'#ffffff'); star(c,0,2,5.500,'#f0c85a','#a8791c'); } ],
  botas:[
    c=>{ for (const x of [-11,8]) { cel(c,`M${x-7} 2C${x-7} -6 ${x+3} -8 ${x+6} -2C${x+10} 0 ${x+13} 4 ${x+12} 9L${x-7} 9Z`,'#d9a566',{s:1.800}); celR(c,x-6,8.500,5,4.500,1,'#a8713f',{s:.8}); celR(c,x+4,8.500,5,4.500,1,'#a8713f',{s:.8}); ln(c,`M${x-3} 1Q${x+2} -2 ${x+7} 3`,'#a8713f',1.200); } },
    c=>{ for (const x of [-11,8]) { cel(c,`M${x-6} -17L${x+5} -17L${x+5} 0Q${x+13} 2 ${x+12} 11L${x-6} 11Z`,'#8a5f3a',{s:2}); cel(c,`M${x-7} -19L${x+6} -19L${x+5.500} -12L${x-6.500} -12Z`,'#6fae4a',{s:1}); ln(c,`M${x-1} -8L${x+4} -7M${x-1} -4L${x+4} -3M${x} 0L${x+6} 1`,'#f0dcb0',1.300); ln(c,`M${x-6} 11.500L${x+12} 11.500`,'#4a2c1c',2.400); } },
    c=>{ for (const x of [-11,8]) { cel(c,`M${x-6} -4C${x-6} 2 ${x+2} 2 ${x+7} 4C${x+11} 5 ${x+13} 8 ${x+12} 11L${x-6} 11Z`,'#f7e2c4',{s:1.600}); ln(c,`M${x-5} 2L${x+1} -9L${x+5} 4M${x-5} -5L${x+3} -5`,'#4fa0c4',2.400); celE(c,x+4,2.500,3,2.600,'#ffd3c2',{s:.8}); } },
    c=>{ for (const x of [-11,8]) { cel(c,`M${x-6} -18L${x+5} -18L${x+5} -3Q${x+13} -1 ${x+12} 6L${x-6} 6Z`,'#c98a3a',{s:2}); celR(c,x-7,-19.500,13,4,1.300,'#f0bd4a',{s:.9}); ln(c,`M${x-5} 8L${x+10} 9.500L${x-5} 11L${x+10} 12.500L${x-5} 14`,'#5b4a58',2.200); ln(c,`M${x-5} 8L${x+10} 9.500L${x-5} 11L${x+10} 12.500L${x-5} 14`,'#c9d2da',1.100); gearD(c,x,-8,3.600,7,'#e6bb62'); } },
    c=>{ for (const x of [-11,8]) { cel(c,`M${x-6} -14L${x+5} -14L${x+5} -1Q${x+13} 1 ${x+12} 11L${x-6} 11Z`,'#8fb4e0',{s:2}); fluff(c,[[x-5,-16,4],[x,-17,4.200],[x+5,-16,4]],'#ffffff'); fluff(c,[[x-4,11,2.600],[x+1,11.500,2.600],[x+6,11.500,2.600],[x+11,11,2.400]],'#ffffff'); star(c,x+1,-5,2.600,'#ffe9a8','#a8791c'); } } ],
  amuleto:[
    c=>{ ln(c,'M-14 -18Q0 2 14 -18','#6b4430',2.400); for (const r of [0,TAU/3,-TAU/3]) inT(c,0,3,r,1.200,1.200,w=>{ cel(w,'M0 0C-8 -2 -10 -11 -4.500 -12C-1.500 -12.500 0 -10 0 -8C0 -10 1.500 -12.500 4.500 -12C10 -11 8 -2 0 0Z','#9fae5a',{s:1.400}); }); ln(c,'M0 3Q2 12 -1 18','#7a8a3a',2); },
    c=>{ c.lineWidth=7; c.strokeStyle='#5b3416'; c.beginPath(); c.arc(0,5,11,0,TAU); c.stroke(); c.lineWidth=4.600; c.strokeStyle='#d98a2a'; c.stroke(); celE(c,0,-8,7,6.500,'#f2a83a',{s:2}); dot(c,-2,-10,2,'#fff3c4',.9); dot(c,2,-6,1,'#7a3a10',.8); },
    c=>{ ln(c,'M-15 -17Q0 4 15 -17','#4fa0c4',2); cel(c,'M-13 2C-15 14 15 14 13 2Q0 -4 -13 2Z','#ffd3c2',{s:1.800}); celE(c,0,3,7.500,7,'#fdf6ff',{s:2.200}); dot(c,-2.500,0,2,'#ffffff'); ln(c,'M-9 8L-7 12M0 10L0 13M9 8L7 12','#e09a88',1.200); },
    c=>{ ln(c,'M0 -14C-6 -22 -18 -18 -16 -8','#8a5a16',2.600); ln(c,'M0 -14C-6 -22 -18 -18 -16 -8','#f0bd4a',1.300); celR(c,-2.500,-15,5,5,1.200,'#f0bd4a',{s:.8}); celE(c,0,4,14,14,'#e0a63c',{s:2.400}); celE(c,0,4,10.500,10.500,'#fdf5e0',{s:1.500}); for (let i=0;i<12;i++) dot(c,Math.sin(i*TAU/12)*8.300,4+Math.cos(i*TAU/12)*8.300,.8,'#6b4a2a'); ln(c,'M0 -2L0 4L5 6','#5a4a86',1.600); },
    c=>{ ln(c,'M-15 -18Q0 -4 15 -18','#8fb8dc',2.200); for (let i=0;i<6;i++) inT(c,0,3,i*TAU/6,1,1,q=>{ ln(q,'M0 0L0 -15M0 -9L-4 -13M0 -9L4 -13','#3f7fb0',4); ln(q,'M0 0L0 -15M0 -9L-4 -13M0 -9L4 -13','#d6f4ff',2.200); }); celP(c,[[0,-4],[6,3],[0,10],[-6,3]],'#8fdcff',{s:1.300}); } ],
};
// Símbolo próprio de cada habilidade. Quem não está aqui usa o desenho do tipo (glyph)
const SIMB = {
  vigor:'M0 15C-20 0 -15 -15 -5 -13C-2 -12 0 -9 0 -7C0 -9 2 -12 5 -13C15 -15 20 0 0 15Z',
  couro:'M0 -17L14 -11C15 3 10 12 0 17C-10 12 -15 3 -14 -11Z',
  mente:'M0 -17L4 -5L16 0L4 5L0 17L-4 5L-16 0L-4 -5Z',
  coruja:'M-17 0C-9 -12 9 -12 17 0C9 12 -9 12 -17 0ZM-6 0A6 6 0 1 0 6 0A6 6 0 1 0 -6 0Z',
  mao:'M-9 16L-12 0L-8 -2L-6 4L-7 -12L-3 -12L-1 1L0 -15L4 -15L4 1L7 -12L11 -11L9 4L14 -1L16 3L8 16Z',
  reflexo:'M-14 -12L-2 0L-14 12L-8 12L4 0L-8 -12ZM0 -12L12 0L0 12L6 12L18 0L6 -12Z',
  fe:'M-4 -17L4 -17L4 -8L12 -8L12 0L4 0L4 17L-4 17L-4 0L-12 0L-12 -8L-4 -8Z',
  jura:'M0 -17L14 -11C15 3 10 12 0 17C-10 12 -15 3 -14 -11ZM0 -9L-3 -2L-9 -2L-4 2L-6 9L0 5L6 9L4 2L9 -2L3 -2Z',
  pele:'M-9 -4A4 5 0 1 0 -9 -14A4 5 0 1 0 -9 -4ZM0 -7A4 5 0 1 0 0 -17A4 5 0 1 0 0 -7ZM9 -4A4 5 0 1 0 9 -14A4 5 0 1 0 9 -4ZM0 -4C-9 -4 -13 6 -10 11C-7 15 -3 12 0 12C3 12 7 15 10 11C13 6 9 -4 0 -4Z',
  olho:'M-17 0C-9 -13 9 -13 17 0C9 13 -9 13 -17 0ZM3 -8L-6 2L-1 2L-3 9L6 -1L1 -1Z',
  orbita:'M-7 0A7 7 0 1 0 7 0A7 7 0 1 0 -7 0ZM-17 7C-22 0 14 -18 17 -8C19 0 -10 14 -17 7L-13 6C-8 9 14 -2 13 -6C10 -11 -14 1 -13 6Z',
  laco:'M-16 -8C-6 -14 -2 -6 0 -2C2 -6 6 -14 16 -8C14 0 8 2 3 1L6 14L0 9L-6 14L-3 1C-8 2 -14 0 -16 -8Z',
  ouvido:'M-6 10A5 4 0 1 1 -2 6L-2 -15L13 -18L13 5A5 4 0 1 1 9 2L9 -9L2 -7L2 9Z',
  letal:'M0 -17C-14 -17 -15 -3 -10 3L-10 9L-5 9L-5 14L5 14L5 9L10 9L10 3C15 -3 14 -17 0 -17ZM-9 -4L-2 -4L-4 2L-9 1ZM9 -4L2 -4L4 2L9 1Z',
  maos:'M-4 -16L4 -16L4 -6L13 11C14 15 12 16 9 16L-9 16C-12 16 -14 15 -13 11L-4 -6ZM-6 5L6 5L3 -1L-3 -1Z',
  voz:'M-16 -5L-8 -5L1 -13L1 13L-8 5L-16 5ZM5 -7C10 -3 10 3 5 7L7 9C14 4 14 -4 7 -9ZM10 -13C18 -6 18 6 10 13L12 15C22 7 22 -7 12 -15Z',
  discip:'M0 -17A17 17 0 1 0 0 17A17 17 0 1 0 0 -17ZM0 -12A12 12 0 0 1 0 12A6 6 0 0 1 0 0A6 6 0 0 0 0 -12Z',
  brado:'M-16 -6L-5 -6L10 -15L10 15L-5 6L-6 14L-12 14L-11 6L-16 6ZM13 -5L19 -8L19 -5L14 -2ZM13 5L19 8L19 5L14 2Z',
  passo:'M-8 -16L2 -16L2 2L14 7C18 9 17 14 14 14L-8 14ZM-18 -8L-10 -8L-10 -5L-18 -5ZM-20 0L-10 0L-10 3L-20 3Z',
  bencao:'M0 -18L3 -9L10 -14L7 -5L16 -4L9 2L16 8L7 8L8 16L0 11L-8 16L-7 8L-16 8L-9 2L-16 -4L-7 -5L-10 -14L-3 -9Z',
  radiante:'M0 -13L11 -8C12 3 8 10 0 14C-8 10 -12 3 -11 -8ZM-2 -20L2 -20L2 -15L-2 -15ZM15 -16L18 -13L14 -10L12 -12ZM-15 -16L-18 -13L-14 -10L-12 -12ZM15 6L20 8L19 11L14 9ZM-15 6L-20 8L-19 11L-14 9Z',
  furia:'M1 -19C4 -11 14 -6 13 5C12 13 6 17 0 17C-7 17 -13 12 -13 4C-13 -2 -9 -5 -8 -11C-5 -8 -4 -6 -4 -3C0 -7 2 -12 1 -19ZM0 13C5 13 6 8 4 4C3 6 1 6 0 3C-4 6 -5 13 0 13Z',
  constel:'M-14 8L-6 -4L4 0L13 -13L15 -11L5 4L-5 0L-12 10ZM-16 5L-9 5L-9 12L-16 12ZM-9 -8L-2 -8L-2 -1L-9 -1ZM1 -3L8 -3L8 4L1 4ZM10 -17L17 -17L17 -10L10 -10Z',
  marcado:'M0 -14A14 14 0 1 0 0 14A14 14 0 1 0 0 -14ZM0 -10A10 10 0 1 1 0 10A10 10 0 1 1 0 -10ZM-1.500 -19L1.500 -19L1.500 -5L-1.500 -5ZM-1.500 5L1.500 5L1.500 19L-1.500 19ZM-19 -1.500L-5 -1.500L-5 1.500L-19 1.500ZM5 -1.500L19 -1.500L19 1.500L5 1.500Z',
  balada:'M-8 16C-18 14 -15 4 -8 3C-6 -2 -2 -3 0 -2L11 -15L15 -11L4 2C5 5 4 8 0 9C-1 14 -4 17 -8 16ZM-7 7A3 3 0 1 0 -7 13A3 3 0 1 0 -7 7Z',
  manto:'M4 -16A16 16 0 1 0 14 9A13 13 0 0 1 4 -16ZM10 -10L12 -5L17 -4L13 -1L14 4L10 1L6 4L7 -1L3 -4L8 -5Z',
  tonico:'M-5 -17L5 -17L5 -7C14 -3 14 16 0 16C-14 16 -14 -3 -5 -7ZM0 -3L-8 5L-3 5L-3 11L3 11L3 5L8 5Z',
  graca:'M0 2C-6 -12 -16 -14 -20 -12C-18 -2 -12 6 -3 7L-6 15L0 11L6 15L3 7C12 6 18 -2 20 -12C16 -14 6 -12 0 2Z',
  bronze:'M-11 -15L11 -15L14 -4L9 -2L8 15L-8 15L-9 -2L-14 -4ZM-5 -8L-5 -3L5 -3L5 -8ZM-4 2L-4 6L4 6L4 2Z',
  floco:'M-2 -18L2 -18L2 -5L12 -13L15 -10L5 -2L18 -2L18 2L5 2L15 10L12 13L2 5L2 18L-2 18L-2 5L-12 13L-15 10L-5 2L-18 2L-18 -2L-5 -2L-15 -10L-12 -13L-2 -5Z',
  gota:'M0 -18C5 -8 13 -2 13 6C13 13 7 17 0 17C-7 17 -13 13 -13 6C-13 -2 -5 -8 0 -18ZM-7 5C-7 10 -3 13 1 13C-2 11 -4 8 -4 4Z',
  gotas:'M-7 -17C-4 -10 1 -6 1 0C1 5 -3 7 -7 7C-11 7 -15 5 -15 0C-15 -6 -10 -10 -7 -17ZM8 -4C10 1 15 4 15 9C15 14 12 16 8 16C4 16 1 14 1 9C1 4 6 1 8 -4Z',
  estrela:'M0 -18L5 -6L18 -5L8 3L12 16L0 9L-12 16L-8 3L-18 -5L-5 -6Z',
  tonto:'M-9 -14L-6 -7L1 -7L-5 -2L-3 5L-9 1L-15 5L-13 -2L-19 -7L-12 -7ZM9 -4L12 3L19 3L13 8L15 15L9 11L3 15L5 8L-1 3L6 3Z',
  escudo:'M0 -17L14 -12C15 3 10 12 0 18C-10 12 -15 3 -14 -12ZM0 -12L0 12C-6 7 -10 1 -10 -9Z',
  cruz:'M-5 -16L5 -16L5 -5L16 -5L16 5L5 5L5 16L-5 16L-5 5L-16 5L-16 -5L-5 -5Z',
  laminas:'M-16 -17L-10 -16L12 9L16 8L10 16L4 17L6 13L-15 -11ZM16 -17L10 -16L2 -7L5 -3L15 -11ZM-3 1L-12 9L-16 8L-10 16L-4 17L-6 13L1 5Z',
  reacao:'M-7 -16A9 9 0 1 0 -7 2A9 9 0 0 0 -7 -16ZM8 -3A9 9 0 1 0 8 15A9 9 0 0 0 8 -3ZM7 -18L9 -13L14 -14L11 -10L14 -6L9 -7L7 -3L5 -7L1 -6L4 -10L1 -14L5 -13Z',
  espadinha:'M-3 5L-3 -14L0 -19L3 -14L3 5L10 5L10 9L3 9L3 17L-3 17L-3 9L-10 9L-10 5Z',
  zona:'M0 -13C11 -13 19 -7 19 0C19 7 11 13 0 13C-11 13 -19 7 -19 0C-19 -7 -11 -13 0 -13ZM0 -9C-9 -9 -15 -5 -15 0C-15 5 -9 9 0 9C9 9 15 5 15 0C15 -5 9 -9 0 -9ZM0 -5C5 -5 8 -3 8 0C8 3 5 5 0 5C-5 5 -8 3 -8 0C-8 -3 -5 -5 0 -5Z',
  ampulheta:'M-12 -17L12 -17L12 -13L9 -13C9 -5 3 -3 3 0C3 3 9 5 9 13L12 13L12 17L-12 17L-12 13L-9 13C-9 5 -3 3 -3 0C-3 -3 -9 -5 -9 -13L-12 -13ZM-4 13L4 13C4 8 0 6 0 6C0 6 -4 8 -4 13Z',
  eco:'M-16 -10L-4 -10L-4 -16L8 -6L-4 4L-4 -2L-16 -2ZM16 10L4 10L4 16L-8 6L4 -4L4 2L16 2Z',
  nota:'M-8 16C-18 14 -15 4 -8 3C-6 2 -5 3 -5 3L-5 -15L13 -18L13 5A6 5 0 1 1 9 2L9 -10L-1 -8L-1 9C-1 14 -4 17 -8 16Z',
  sino:'M-2 -18L2 -18L2 -14C9 -12 10 -5 11 2C12 6 14 8 15 10L-15 10C-14 8 -12 6 -11 2C-10 -5 -9 -12 -2 -14ZM-5 12L5 12C5 18 -5 18 -5 12Z',
  asa:'M-17 14C-16 -4 -4 -16 17 -16C14 -11 11 -8 6 -7L12 -5C9 -1 5 1 0 1L5 4C1 8 -4 8 -8 7Z',
  pesado:'M-4 17L-4 -4L-14 -4L-14 -16L14 -16L14 -4L4 -4L4 17Z',
  giro:'M0 -17A17 17 0 0 1 17 0L10 0A10 10 0 0 0 0 -10L0 -5L-9 -13L0 -21ZM0 17A17 17 0 0 1 -17 0L-10 0A10 10 0 0 0 0 10L0 5L9 13L0 21Z',
  punhal:'M-13 -16L-1 8L-5 10L0 17L4 8L1 7L-11 -17ZM13 -16L6 -2L9 1L14 -14Z',
  sangra:'M-14 -16L-4 14L-1 14L-9 -16ZM-4 -16L6 14L9 14L1 -16ZM6 -16L13 6L16 6L11 -16Z',
  combo:'M-12 8C-10 2 -10 -5 -7 -10C-4 -17 4 -17 7 -10C10 -5 10 2 12 8ZM-14 9L14 9L14 12L-14 12ZM-3 13L3 13L0 18Z',
  danca:'M-16 -14L2 4L-1 7L-18 -11ZM16 -14L-2 4L1 7L18 -11ZM-8 6L-2 12L-6 17L-13 10ZM8 6L2 12L6 17L13 10Z',
};
function glyph(c,s) { const W='#fffaf0', K=SIMB[s.id]?s.id:s.ic;
  if (SIMB[K]) { const p=new Path2D(SIMB[K]); c.lineJoin='round'; c.lineWidth=3; c.strokeStyle='rgba(50,26,40,.85)'; c.stroke(p); c.fillStyle=W; c.fill(p,'evenodd'); return; }
  if (s.t==='heal') { path(c,'M-5 -15L5 -15L5 -5L15 -5L15 5L5 5L5 15L-5 15L-5 5L-15 5L-15 -5L-5 -5Z',W); }
  else if (s.t==='pas') { star(c,0,0,16,W); }
  else if (s.t==='aura') { path(c,'M0 -17L15 -2L7 -2L7 5L-7 5L-7 -2L-15 -2Z',W); rr(c,-7,9,14,6,2,W); }
  else if (s.t==='nova') { ell(c,0,0,17,17,null,W); for (let i=0;i<8;i++) { const a=i*TAU/8; poly(c,[[Math.cos(a-.25)*7,Math.sin(a-.25)*7],[Math.cos(a)*16,Math.sin(a)*16],[Math.cos(a+.25)*7,Math.sin(a+.25)*7]],W); } }
  else if (s.t==='dash') { path(c,'M-16 12Q-8 -12 10 -8L6 -16L19 -4L7 7L9 -1Q-4 -3 -16 12Z',W); }
  else if (s.t==='ground') { ell(c,0,9,19,8,null,W); for (const [x,y] of [[-9,-3],[1,-10],[10,-1]]) path(c,`M${x} ${y+9}C${x-7} ${y+3} ${x-3} ${y-3} ${x} ${y-9}C${x+3} ${y-3} ${x+7} ${y+3} ${x} ${y+9}Z`,W); }
  else if (s.t==='area') { star(c,0,0,18,W); ell(c,0,0,5,5,ELEMENTS[s.el].c); }
  else if (s.t==='bolt') { path(c,'M-17 16L4 -2L-2 -7L17 -16L8 3L3 -2Z',W); }
  else { c.rotate(.75); c.translate(0,8); path(c,'M-4 0L-4 -22L0 -28L4 -22L4 0Z',W); rr(c,-10,0,20,5,2,W); rr(c,-2.500,5,5,9,2,W); } }
