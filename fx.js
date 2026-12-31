// ===== Efeitos: impacto, partículas, números e som =====
let parts=[], texts=[], fxU=[], fxO=[], gibs=[], corpses=[];
let freeze=0, slowT=0, trauma=0, punch=0, kickX=0, kickY=0, flashA=0, flashC='#ffffff', hurtA=0;

const eOut = k => 1-(1-k)**3;
const hitstop = t => { freeze=Math.max(freeze,t); };                                   // congela a ação por um instante
const calmo = !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches===true); // quem pede menos movimento não recebe tremor nem clarão
const quake = (a,dx=0,dy=0) => { if (calmo) return; trauma=Math.min(1,trauma+a); kickX+=dx*a*16; kickY+=dy*a*16; }; // tremor, com empurrão na direção do golpe
const flash = (a,col='#ffffff') => { if (calmo) return; if (a>flashA) { flashA=a; flashC=col; } };

const mapaClaro = () => !!G&&(G.T.id==='pico'||G.T.id==='costa'||G.T.id==='dunas'); // neve e areia: os efeitos ganham um traço escuro
const FXU = new Set(['ring','crack','scorch','glyph','shock','puddle']); // estes ficam no chão, embaixo dos personagens
function fx(type,o) { const L=FXU.has(type)?fxU:fxO; if (L.length<150) L.push({type,t:0,d:.3,...o}); }

// ----- Peças de desenho -----
const glows={};
function glow(c,x,y,r,col,a=1,sq=1) {
  let g=glows[col]; if (!g) { g=glows[col]=document.createElement('canvas'); g.width=g.height=96; const q=g.getContext('2d'), k=q.createRadialGradient(48,48,0,48,48,48); k.addColorStop(0,col); k.addColorStop(.3,hexA(col,.6)); k.addColorStop(1,hexA(col,0)); q.fillStyle=k; q.fillRect(0,0,96,96); }
  const o=c.globalAlpha; c.globalAlpha=o*clamp(a,0,1); c.drawImage(g,x-r,y-r*sq,r*2,r*2*sq); c.globalAlpha=o;
}
function burstStar(c,n,R,r,fill,line) { c.beginPath(); for (let i=0;i<n*2;i++) { const a=i*Math.PI/n, k=i%2?r:R; c.lineTo(Math.cos(a)*k,Math.sin(a)*k); } c.closePath(); done(c,fill,line||null); }
// Meia-lua do golpe: grossa na ponta da arma e fina na cauda
function crescent(c,f,r,w,a0,a1,col,al) {
  const n=16; c.save(); c.translate(f.x,f.y); c.rotate(f.rot||0); c.scale(1,f.sq||.6); c.globalAlpha=clamp(al,0,1); c.beginPath();
  for (let i=0;i<=n;i++) { const a=lerp(a0,a1,i/n); c.lineTo(Math.cos(a)*r,Math.sin(a)*r); }
  for (let i=n;i>=0;i--) { const q=i/n, a=lerp(a0,a1,q), t=w*Math.pow(q,1.1)*Math.pow(1-q,.3)*1.45; c.lineTo(Math.cos(a)*(r-t),Math.sin(a)*(r-t)); }
  c.closePath(); c.fillStyle=col; c.fill(); c.restore();
}
function jag(x0,y0,x1,y1,n,amp) { const p=[[x0,y0]]; for (let i=1;i<n;i++) p.push([lerp(x0,x1,i/n)+rnd(-amp,amp),lerp(y0,y1,i/n)+rnd(-amp,amp)*.7]); p.push([x1,y1]); return p; }
function poll(c,p,w,col) { c.beginPath(); p.forEach((v,i)=>i?c.lineTo(v[0],v[1]):c.moveTo(v[0],v[1])); c.lineWidth=w; c.lineJoin=c.lineCap='round'; c.strokeStyle=col; c.stroke(); }

// Cada efeito recebe (c, dados, progresso de 0 a 1)
const FXD = {
  arc(c,f,k) { const h=f.a+f.dir*f.span*(Math.min(1,eOut(k)*1.12)-.5), t=f.a+f.dir*f.span*(clamp((k-.18)/.82,0,1)**1.4-.5), al=k<.55?1:1-(k-.55)/.45;
    crescent(c,f,f.r+2,f.w*1.25,t,h,f.col,al*.55); crescent(c,f,f.r,f.w,t,h,f.col,al*.9); crescent(c,f,f.r-1,f.w*.5,t,h,'#ffffff',al); },
  cut(c,f,k) { const L=f.l*(.45+.55*eOut(Math.min(1,k*3))), w=f.w*Math.pow(1-k,1.3); c.save(); c.translate(f.x,f.y); c.rotate(f.a);
    for (const [m,col] of [[1.9,f.col],[1,'#ffffff']]) { c.beginPath(); c.moveTo(-L/2,0); c.quadraticCurveTo(0,-w*m,L/2,0); c.quadraticCurveTo(0,w*m,-L/2,0); c.fillStyle=col; c.fill(); } c.restore(); },
  spark(c,f,k) { const r=f.r*(k<.2?.45+k*2.75:1-(k-.2)*.55); c.save(); c.translate(f.x,f.y); c.globalCompositeOperation='lighter'; glow(c,0,0,r*1.5,f.col,.8*(1-k)); c.globalCompositeOperation='source-over'; c.rotate(f.a||0); c.globalAlpha=1-k*k; burstStar(c,f.n||6,r,r*.26,f.col); burstStar(c,f.n||6,r*.64,r*.2,'#ffffff'); c.restore(); },
  ring(c,f,k) { const r=f.r*eOut(k); c.globalAlpha=1-k; c.beginPath(); c.ellipse(f.x,f.y,r,r*.62,0,0,TAU); if (mapaClaro()) { c.lineWidth=(f.w||10)*(1-k)+4.5; c.strokeStyle='rgba(52,34,84,.55)'; c.stroke(); } c.lineWidth=(f.w||10)*(1-k)+1; c.strokeStyle=f.col; c.stroke(); c.lineWidth=(f.w||10)*.4*(1-k)+.5; c.strokeStyle='#ffffff'; c.stroke(); c.globalAlpha=1; },
  shock(c,f,k) { c.globalCompositeOperation='lighter'; glow(c,f.x,f.y,f.r*(.5+.7*eOut(k)),f.col,(1-k)*.9,.62); c.globalCompositeOperation='source-over'; },
  crack(c,f,k) { const g=Math.min(1,k*9), al=k<.6?1:1-(k-.6)/.4; c.save(); c.translate(f.x,f.y); c.scale(g,g*.6); c.globalAlpha=al; for (const l of f.ls) { poll(c,l,f.w||5,'rgba(48,28,36,.75)'); if (f.hot) poll(c,l,(f.w||5)*.45,f.hot); } c.restore(); },
  scorch(c,f,k) { c.globalAlpha=(1-k)*.55; ell(c,f.x,f.y,f.r,f.r*.6,'#2e1c22',null); c.globalAlpha=1; if (k<.5) { c.globalCompositeOperation='lighter'; glow(c,f.x,f.y,f.r*.9,f.col||'#ff7a2e',.6*(1-k*2),.6); c.globalCompositeOperation='source-over'; } },
  puddle(c,f,k) { c.globalAlpha=(1-k)*.5; ell(c,f.x,f.y,f.r,f.r*.6,f.col,null); c.globalAlpha=1; },
  glyph(c,f,k) { const al=Math.min(1,k*5,(1-k)*3); glyphRing(c,f.x,f.y,f.r*(.7+.3*eOut(Math.min(1,k*3))),f.col,al,f.t*1.6); },
  pillar(c,f,k) { const w=f.r*(k<.16?k/.16:1-(k-.16)*.95), al=k<.16?1:1-(k-.16)/.84; c.save(); c.globalCompositeOperation='lighter'; const g=c.createLinearGradient(f.x-w,0,f.x+w,0); g.addColorStop(0,hexA(f.col,0)); g.addColorStop(.3,hexA(f.col,.55*al)); g.addColorStop(.5,hexA('#ffffff',.95*al)); g.addColorStop(.7,hexA(f.col,.55*al)); g.addColorStop(1,hexA(f.col,0)); c.fillStyle=g; c.fillRect(f.x-w,f.y-460,w*2,460); glow(c,f.x,f.y,f.r*1.6,f.col,al,.55); c.restore(); },
  zap(c,f,k) { const s=Math.min(2,k*3|0); if (f.s!==s) { f.s=s; f.p=jag(f.x0,f.y0,f.x,f.y,f.n||9,f.amp||11); f.b=jag(...f.p[f.p.length>>1],f.x+rnd(-46,46),f.y+rnd(-26,20),4,8); } const al=1-k*.7; c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=al*.5; poll(c,f.p,11,f.col); c.globalAlpha=al; poll(c,f.p,4.5,f.col); poll(c,f.b,2.5,f.col); poll(c,f.p,2,'#ffffff'); glow(c,f.x,f.y,34,f.col,al); c.restore(); },
  fall(c,f,k) { const e=k*k, x=lerp(f.x0,f.x,e), y=lerp(f.y0,f.y,e), a=Math.atan2(f.y-f.y0,f.x-f.x0); c.save(); c.globalCompositeOperation='lighter'; for (let i=1;i<7;i++) glow(c,lerp(x,f.x0,i*.05),lerp(y,f.y0,i*.05),f.r*(1.5-i*.16),f.col,.5-i*.06); c.restore();
    c.save(); c.translate(x,y); if (f.k==='meteor') { c.rotate(f.t*9); poly(c,[[-f.r,-3],[-f.r*.4,-f.r],[f.r*.7,-f.r*.8],[f.r,1],[f.r*.4,f.r*.9],[-f.r*.6,f.r*.8]],'#7a3b2c'); poly(c,[[-f.r*.5,-2],[0,-f.r*.6],[f.r*.5,0],[0,f.r*.5]],'#ffb347',null); } else if (f.k==='star') { c.rotate(f.t*7); star(c,0,0,f.r*1.25,'#ffe27a'); } else if (f.k==='sword') { c.rotate(Math.PI); c.scale(f.r/16,f.r/16); path(c,'M-7 0L-7 -58L0 -72L7 -58L7 0Z','#fff6cf','#e0a52e'); rr(c,-20,-3,40,8,3,'#ffd23e','#b9791c'); rr(c,-3.5,5,7,18,3,'#e0a52e','#b9791c'); } else { c.rotate(a); c.beginPath(); c.moveTo(-20,0); c.lineTo(4,0); done(c,null,'#6b4430'); poly(c,[[2,-4],[12,0],[2,4]],'#e9eef2'); poly(c,[[-20,0],[-27,-4],[-23,0],[-27,4]],f.col); } c.restore(); },
  stuck(c,f,k) { c.globalAlpha=k>.7?1-(k-.7)/.3:1; c.save(); c.translate(f.x,f.y); c.rotate(1.25+f.a); c.beginPath(); c.moveTo(-20,0); c.lineTo(-2,0); done(c,null,'#6b4430'); poly(c,[[-20,0],[-27,-4],[-23,0],[-27,4]],f.col); c.restore(); c.globalAlpha=1; },
  lob(c,f,k) { const x=lerp(f.x0,f.x,k), y=lerp(f.y0,f.y,k)-Math.sin(k*Math.PI)*80; c.save(); c.translate(x,y); c.rotate(f.t*13); if (f.bomb) { ell(c,0,0,9,9,'#4a3540'); ell(c,-3,-3,2.5,2.5,'#fff',null); rr(c,-3,-13,6,5,1,'#8a5a36'); c.rotate(-f.t*13); glow(c,2,-14,9,'#ffb347',1); } else { path(c,'M-3 -10L-3 -5C-9 -3 -9 9 0 9C9 9 9 -3 3 -5L3 -10Z',f.col); rr(c,-4,-13,8,4,1.5,'#a8703f'); } c.restore(); },
  boom(c,f,k) { const r=f.r; if (k<.14) { c.globalAlpha=1; ell(c,f.x,f.y-r*.35,r*(.6+k*3),r*(.5+k*2.4),'#fffbe6',null); return; } for (const q of f.p) { const e=eOut(clamp((k-q.w)/(1-q.w),0,1)), s=q.s*r*(.35+.65*e), al=(1-k)*1.3; c.globalAlpha=clamp(al,0,1); const x=f.x+q.x*r*e, y=f.y-r*.3+q.y*r*.7*e-e*r*.4; ell(c,x,y,s,s*.92,k<.4?'#ffcf4a':k<.62?'#f0702e':'#5b4048',null); if (k<.55) ell(c,x-s*.2,y-s*.2,s*.55,s*.5,k<.35?'#fffbe6':'#ffb347',null); } c.globalAlpha=1; },
  spike(c,f,k) { const h=k<.18?eOut(k/.18):k<.7?1:1-(k-.7)/.3; for (const s of f.p) { c.save(); c.translate(f.x+s.x,f.y+s.y); c.rotate(s.a); c.scale(1,h); poly(c,[[-s.w,2],[-s.w*.55,-s.h*.6],[0,-s.h],[s.w*.7,-s.h*.45],[s.w,2]],f.col,shade(f.col,-.5)); poly(c,[[-s.w*.5,0],[-s.w*.25,-s.h*.55],[0,-s.h*.9],[0,0]],shade(f.col,.55),null); c.restore(); } },
  beam(c,f,k) { const w=f.w*Math.pow(1-k,1.2); c.save(); c.globalCompositeOperation='lighter'; poll(c,[[f.x0,f.y0],[f.x,f.y]],w*2.4,hexA(f.col,.35)); poll(c,[[f.x0,f.y0],[f.x,f.y]],w*1.3,f.col); c.restore(); poll(c,[[f.x0,f.y0],[f.x,f.y]],w*.6,'#ffffff'); },
  dome(c,f,k) { const r=f.r*(k<.2?eOut(k/.2):1), al=(1-k)*.9, x=P.x, y=P.y-26; c.save(); c.globalAlpha=al*.35; ell(c,x,y,r,r*1.08,f.col,null); c.globalAlpha=al; ell(c,x,y,r,r*1.08,null,f.col); c.beginPath(); c.ellipse(x,y,r*.78,r*.86,0,Math.PI*1.1,Math.PI*1.45); c.strokeStyle='#fff'; c.lineWidth=4; c.stroke(); c.restore(); },
  aim(c,f,k) { if (!f.m||f.m.hp<=0) return; const r=lerp(60,24,eOut(Math.min(1,k*2.4))), al=1-Math.max(0,k-.6)/.4; c.save(); c.translate(f.m.x,f.m.y-18); c.rotate(k*2.4); c.globalAlpha=al; c.strokeStyle=f.col; c.lineWidth=3.5; c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); for (let i=0;i<4;i++) { c.rotate(TAU/4); c.beginPath(); c.moveTo(r-8,0); c.lineTo(r+9,0); c.stroke(); } c.restore(); },
  stars(c,f,k) { const p=f.p, al=Math.min(1,k*4,(1-k)*2.5), n=clamp(k*3,0,1)*(p.length-1); c.save(); c.translate(P.x,P.y-30); c.globalAlpha=al; c.globalCompositeOperation='lighter'; for (let i=0;i<p.length;i++) { if (i<n) { const b=p[Math.min(i+1,p.length-1)], q=clamp(n-i,0,1); poll(c,[p[i],[lerp(p[i][0],b[0],q),lerp(p[i][1],b[1],q)]],1.6,'#ffe9a8'); } glow(c,p[i][0],p[i][1],11,'#ffe27a',1); } c.restore(); c.save(); c.translate(P.x,P.y-30); c.globalAlpha=al; for (const q of p) star(c,q[0],q[1],4.5,'#fff6cf',null); c.restore(); },
  bell(c,f,k) { const s=1+k*1.5, y=f.y-46-k*20; c.save(); c.globalAlpha=(1-k)*.85; c.translate(f.x,y); c.rotate(Math.sin(k*16)*.35*(1-k)); c.scale(s,s); path(c,'M-15 12C-13 6 -13 -3 -10 -10C-6 -18 6 -18 10 -10C13 -3 13 6 15 12Z','#f0bd3a','#8a5a1c'); rr(c,-17,11,34,5,2,'#d9992a','#8a5a1c'); ell(c,0,18,4,4,'#a8642a','#6b3c14'); c.restore(); },
  hole(c,f,k) { const r=f.r*Math.min(1,k*8,(1-k)*8); c.save(); c.translate(f.x,f.y-10); c.scale(1,.66); for (let i=0;i<3;i++) { c.globalAlpha=.75; c.beginPath(); for (let j=0;j<26;j++) { const a=f.t*(3+i)+i*2.1+j*.28, q=r*(1.35-j*.045); c.lineTo(Math.cos(a)*q,Math.sin(a)*q); } c.lineWidth=5-i; c.strokeStyle=i?'#c9a5ff':'#8d5bd6'; c.stroke(); } c.globalAlpha=1; ell(c,0,0,r*.62,r*.62,'#160d24',null); ell(c,0,0,r*.62,r*.62,null,'#e6d4ff'); c.restore(); },
  falcon(c,f,k) { const e=k*k, x=lerp(f.x0,f.x,e), y=lerp(f.y0,f.y,e); c.save(); c.globalCompositeOperation='lighter'; for (let i=1;i<8;i++) glow(c,lerp(x,f.x0,i*.05),lerp(y,f.y0,i*.05),24-i*2,'#7ff0d8',.45-i*.05); c.restore(); c.save(); c.translate(x,y); if (f.x<f.x0) c.scale(-1,1); c.rotate(.75); c.scale(1.7,1.7); falconArt(c,f.t*2.4); c.restore(); },
};
function glyphRing(c,x,y,r,col,al,spin) { // círculo mágico no chão
  c.save(); c.translate(x,y); c.scale(1,.6); if (mapaClaro()) { c.globalAlpha=al*.6; c.strokeStyle='#3a2560'; c.lineWidth=6; c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); col=shade(col,-.25); } else c.globalCompositeOperation='lighter'; glow(c,0,0,r*1.2,col,al*.5); c.globalAlpha=al; c.strokeStyle=col; c.lineWidth=2.4; c.beginPath(); c.arc(0,0,r,0,TAU); c.stroke(); c.lineWidth=1.3; c.beginPath(); c.arc(0,0,r*.84,0,TAU); c.stroke(); c.rotate(spin); c.beginPath(); for (let q=0;q<2;q++) for (let i=0;i<4;i++) { const a=i*TAU/3+q*Math.PI; i?c.lineTo(Math.cos(a)*r*.84,Math.sin(a)*r*.84):c.moveTo(Math.cos(a)*r*.84,Math.sin(a)*r*.84); } c.stroke(); for (let i=0;i<10;i++) { const a=-spin*2+i*TAU/10; c.beginPath(); c.arc(Math.cos(a)*r*.92,Math.sin(a)*r*.92,r*.035+1,0,TAU); c.fillStyle='#ffffff'; c.fill(); } c.restore();
}

// ----- Partículas: k = forma -----
function part(o) { if (parts.length<420) parts.push({vx:0,vy:0,g:0,t:0,d:.5,r:3,k:'dot',...o}); }
function burst(x,y,col,n=8,sp=90,up=40) { for (let i=0;i<n;i++) { const a=rnd(0,TAU),v=rnd(.3,1)*sp; part({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-up,g:260,col,d:rnd(.3,.65),r:rnd(2,4.5)}); } }
function streaks(x,y,col,n,a,spread,sp) { for (let i=0;i<n;i++) { const q=a+rnd(-spread,spread), v=rnd(.45,1)*sp; part({x,y,vx:Math.cos(q)*v,vy:Math.sin(q)*v,g:300,col:i%3?col:'#ffffff',d:rnd(.16,.34),r:rnd(1.4,2.8),k:'ln',f:4}); } }
function puffs(x,y,n,r,col='#e8dcc8',sp=60) { for (let i=0;i<n;i++) { const a=i/n*TAU+rnd(-.3,.3); part({x:x+Math.cos(a)*r*.3,y:y+Math.sin(a)*r*.18,vx:Math.cos(a)*sp*rnd(.7,1.2),vy:Math.sin(a)*sp*.55-rnd(4,26),col,d:rnd(.35,.7),r:rnd(.22,.4)*r,k:'puff',f:3.4}); } }
function rise(x,y,col,n,w=20,k='dot') { for (let i=0;i<n;i++) part({x:x+rnd(-w,w),y:y+rnd(-6,8),vx:rnd(-8,8),vy:rnd(-150,-45),col:Array.isArray(col)?pick(col):col,d:rnd(.5,1.2),r:rnd(2,4.5),k}); }
function drawPart(c,p) {
  const q=1-p.t/p.d; c.globalAlpha=Math.min(1,q*1.6);
  if (p.k==='dot') ell(c,p.x,p.y,p.r*q+.5,p.r*q+.5,p.col,null);
  else if (p.k==='ln') { c.beginPath(); c.moveTo(p.x,p.y); c.lineTo(p.x-p.vx*.05,p.y-p.vy*.05); c.lineWidth=p.r*q+.6; c.lineCap='round'; c.strokeStyle=p.col; c.stroke(); }
  else if (p.k==='puff') { c.globalAlpha=q*.7; const r=p.r*(1.5-q*.7); ell(c,p.x,p.y,r,r*.88,p.col,null); c.globalAlpha=q*.45; ell(c,p.x-r*.25,p.y-r*.3,r*.55,r*.45,'#ffffff',null); }
  else if (p.k==='note') { c.save(); c.translate(p.x+Math.sin(p.t*7+p.r)*5,p.y); c.scale(p.r/3,p.r/3); ell(c,-3,4,3.6,2.8,p.col); c.beginPath(); c.moveTo(.4,3.500); c.lineTo(.4,-8); c.quadraticCurveTo(6,-6,5.500,-1); done(c,null,p.col); c.restore(); }
  else if (p.k==='bub') { ell(c,p.x+Math.sin(p.t*6+p.r)*3,p.y,p.r,p.r,null,p.col); ell(c,p.x-p.r*.35+Math.sin(p.t*6+p.r)*3,p.y-p.r*.35,p.r*.28,p.r*.28,'#ffffff',null); }
  else if (p.k==='pena') { c.save(); c.translate(p.x,p.y); c.rotate(Math.sin(p.t*5+p.r)*.9); path(c,'M0 -7C5 -4 4 4 0 8C-4 4 -5 -4 0 -7Z',p.col,'rgba(90,70,90,.5)'); c.restore(); }
  else if (p.k==='flame') { const r=p.r*(q*.9+.3); c.save(); c.globalCompositeOperation='lighter'; glow(c,p.x,p.y,r*2.4,p.col,q); c.restore(); ell(c,p.x,p.y,r*.55,r*.8,'#fff3b8',null); }
  else if (p.k==='cruz') { c.save(); c.translate(p.x,p.y); const r=p.r*1.4; c.fillStyle=p.col; c.fillRect(-r*.35,-r,r*.7,r*2); c.fillRect(-r,-r*.35,r*2,r*.7); c.restore(); }
  c.globalAlpha=1;
}

// ----- Pedaços que voam, quicam e ficam no chão -----
function chunks(m,n,a,sp) { const T=m.T; for (let i=0;i<n&&gibs.length<90;i++) { const q=a+rnd(-1,1), v=rnd(.35,1)*sp; gibs.push({x:m.x+rnd(-8,8)*T.size,y:m.y+rnd(-4,4),z:rnd(8,30)*T.size,vx:Math.cos(q)*v,vy:Math.sin(q)*v*.6,vz:rnd(70,210),rot:rnd(0,TAU),vr:rnd(-14,14),s:rnd(.7,1.25)*(T.boss?1.6:1),col:pick(T.gc),k:T.gib,t:0,d:rnd(.8,1.5)}); } }
function drawGib(c,g) {
  c.save(); c.globalAlpha=Math.min(1,(g.d-g.t)*3); c.translate(g.x,g.y-g.z); c.rotate(g.rot); c.scale(g.s,g.s); const l=shade(g.col.length>4?g.col:'#ffffff',-.5);
  if (g.k==='folha') path(c,'M0 -7C6 -3 5 4 0 7C-5 4 -6 -3 0 -7Z',g.col,l); else if (g.k==='caco') poly(c,[[-5,-3],[2,-6],[5,2],[-2,5]],g.col,l); else if (g.k==='papel') poly(c,[[-6,-4],[5,-5],[6,4],[-4,5]],g.col,l); else if (g.k==='mola') gear(c,0,0,6,7,g.col); else if (g.k==='gota') ell(c,0,0,4,4.6,g.col,l); else if (g.k==='pena') path(c,'M0 -8C5 -4 4 4 0 8C-4 4 -5 -4 0 -8Z',g.col,l); else poly(c,[[-5,-2],[-1,-5],[5,-3],[4,3],[-3,4]],g.col,l);
  c.restore(); c.globalAlpha=1;
}

// ----- Números e avisos sobre a cena -----
function text(x,y,s,col,big) { if (texts.length>60) texts.shift(); texts.push({x:x+rnd(-8,8),y,s,col,big,t:0,d:.95,k:'info'}); }
function dmgNum(x,y,v,o={}) { // salta do alvo na direção do golpe e cai
  if (texts.length>60) texts.shift(); const n={x:x+rnd(-6,6),y,s:v.toLocaleString('pt-BR'),col:o.col||'#ffffff',t:0,d:o.crit?.95:.75,k:'num',crit:o.crit,size:clamp(13.5+(o.w||0)*11,13,21)*(o.crit?1.22:1)*(o.lite?.86:1),vx:(o.dx||0)*46+rnd(-26,26),vy:o.crit?-150:-190}; texts.push(n); return n; }
function drawText(c,t) {
  if (t.k==='info') { const k=t.t/t.d, s=(t.big?21:14.5)*(k<.12?.6+k*4:1); c.globalAlpha=k>.65?1-(k-.65)/.35:1; label(c,t.s,t.x,t.y-8-k*34,t.col,s,900); c.globalAlpha=1; return; }
  const k=t.t/t.d, pop=t.t<.09?lerp(1.55,1,t.t/.09):1; c.save(); c.translate(t.x,t.y); c.globalAlpha=k>.7?1-(k-.7)/.3:1; c.scale(pop,pop);
  if (t.k==='tot') { label(c,'Total '+t.s,0,0,'#ffd23e',17,900); c.restore(); return; }
  if (t.crit) { c.save(); c.rotate(t.t*.8); burstStar(c,11,t.size*(.95+t.s.length*.2),t.size*(.62+t.s.length*.15),'#e8402f','#5b1d1a'); c.restore(); }
  c.font=`800 ${t.size}px "Baloo 2", Nunito, sans-serif`; c.textAlign='center'; c.textBaseline='middle'; c.lineJoin='round'; c.lineWidth=t.size*.3; c.strokeStyle=t.crit?'#5b1d1a':'rgba(54,30,36,.95)'; c.strokeText(t.s,0,1); c.fillStyle=t.crit?'#ffe27a':t.col; c.fillText(t.s,0,1); c.textBaseline='alphabetic'; c.restore();
}

// ----- Relógio dos efeitos -----
function updateFx(dt) {
  trauma=Math.max(0,trauma-dt*1.9); punch=Math.max(0,punch-dt*5); flashA=Math.max(0,flashA-dt*3.4); hurtA=Math.max(0,hurtA-dt*1.8); const f=Math.exp(-13*dt); kickX*=f; kickY*=f;
  for (const L of [fxU,fxO]) for (let i=L.length-1;i>=0;i--) { const e=L[i]; e.t+=dt; if (e.t>=e.d) { L.splice(i,1); if (e.on) e.on(); } }
  for (let i=parts.length-1;i>=0;i--) { const p=parts[i]; p.t+=dt; if (p.t>=p.d) { parts.splice(i,1); continue; } p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=p.g*dt; if (p.f) { const q=Math.exp(-p.f*dt); p.vx*=q; p.vy*=q; } }
  for (let i=texts.length-1;i>=0;i--) { const t=texts[i]; t.t+=dt; if (t.t>=t.d) { texts.splice(i,1); continue; } if (t.k==='num') { t.x+=t.vx*dt; t.y+=t.vy*dt; t.vy+=(t.crit?300:520)*dt; t.vx*=Math.exp(-2*dt); } }
  for (let i=gibs.length-1;i>=0;i--) { const g=gibs[i]; g.t+=dt; if (g.t>=g.d) { gibs.splice(i,1); continue; } g.x+=g.vx*dt; g.y+=g.vy*dt; g.z+=g.vz*dt; g.vz-=560*dt; if (g.z>0) g.rot+=g.vr*dt; else { g.z=0; if (g.vz<-60) g.vz*=-.38; else g.vz=0; g.vx*=.55; g.vy*=.55; g.vr*=.4; } }
  for (let i=corpses.length-1;i>=0;i--) { const m=corpses[i]; m.t+=dt; m.x+=m.vx*dt; m.y+=m.vy*dt; m.z+=m.vz*dt; m.vz-=620*dt; if (m.z<0) { m.z=0; m.vz*=-.35; m.vx*=.5; m.vy*=.5; } m.rot+=m.vr*dt; if (m.t>=m.d) { corpses.splice(i,1); puffs(m.x,m.y-8,m.T.boss?16:8,m.T.boss?60:26,'#fff6e6',m.T.boss?150:70); } }
}

// ----- Pacotes de impacto usados pelo combate -----
const dustCol = () => map && map.dust || '#e8dcc0';
function groundHit(x,y,r,hot) { // pancada no chão: rachadura, poeira e pedras
  const ls=[], n=r>70?9:6; for (let i=0;i<n;i++) { const a=i/n*TAU+rnd(-.3,.3), L=r*rnd(.6,1.05); ls.push(jag(Math.cos(a)*r*.12,Math.sin(a)*r*.12,Math.cos(a)*L,Math.sin(a)*L,4,r*.09)); }
  fx('crack',{x,y,ls,d:r>70?2.4:1.4,w:clamp(r*.07,3,8),hot}); fx('ring',{x,y,r:r*1.25,w:r*.16,col:'#fff0cf',d:.32}); puffs(x,y,r>70?14:8,r*.55,dustCol(),r*1.5);
  for (let i=0;i<r/9;i++) part({x:x+rnd(-r,r)*.5,y:y+rnd(-r,r)*.3,vx:rnd(-70,70),vy:rnd(-230,-90),g:620,col:shade(dustCol(),-.35),d:rnd(.35,.7),r:rnd(2,5)});
}
function boom(x,y,r,col) { const p=[]; for (let i=0;i<11;i++) { const a=rnd(0,TAU), q=Math.sqrt(Math.random()); p.push({x:Math.cos(a)*q,y:Math.sin(a)*q,s:rnd(.3,.55),w:rnd(0,.22)}); } fx('boom',{x,y,r,p,d:.62}); fx('scorch',{x,y,r:r*.85,col,d:2.6}); fx('ring',{x,y,r:r*1.35,w:14,col,d:.36}); fx('shock',{x,y,r:r*1.3,col,d:.3}); streaks(x,y-12,col,14,-Math.PI/2,1.5,360); }
function spikes(x,y,r,n,col,h=34) { const p=[]; for (let i=0;i<n;i++) { const a=i/n*TAU+rnd(-.3,.3), q=i?r*rnd(.45,1):0; p.push({x:Math.cos(a)*q,y:Math.sin(a)*q*.6,a:Math.cos(a)*.35,w:rnd(5,9)*h/34,h:h*rnd(.7,1.2)}); } p.sort((a,b)=>a.y-b.y); fx('spike',{x,y,p,col,d:.75}); }
// Arco da arma saindo do herói na direção do alvo. c = 0, 1 ou 2 (o terceiro golpe é de cima para baixo)
function swingArc(m,c,col,k=1) {
  const x=P.x, y=P.y-24, sq=.62, dx=m.x-P.x, dy=(m.y-P.y)/sq, a=Math.atan2(dy,dx), r=(D.range+8+(m.T.size-1)*14)*k, w=(D.wtype==='adaga'?17:26)*k, fc=P.face;
  if (c===2) fx('arc',{x:x+fc*4,y:y-2,a:fc>0?-.25:Math.PI+.25,span:3,dir:fc,r:r*.92,w:w*1.35,sq:.98,col,d:.24}); else fx('arc',{x,y,a,span:2.5,dir:(c?-1:1)*fc,r,w,sq,col,d:.19});
}
function hitMark(m,o) { // marca do golpe no corpo do alvo
  const h=mobHeight(m)*.48, x=m.x-o.dx*8*m.T.size, y=m.y-h, col=o.col, big=o.heavy?1.5:1, z=.7+m.T.size*.3;
  if (!o.lite||Math.random()<.5) fx('spark',{x:x+rnd(-4,4),y:y+rnd(-5,5),r:(o.crit?40:24)*big*z,col,a:rnd(0,1),n:o.crit?9:6,d:o.crit?.26:.17});
  if (!o.mag) fx('cut',{x,y,a:rnd(-.9,.9)+(o.heavy?.9*Math.sign(o.dx||1):0),l:(o.crit?104:66)*big*z,w:(o.crit?6:4)*big,col,d:.18});
  const a=Math.atan2(o.dy*.6-.35,o.dx); streaks(x,y,col,o.lite?3:o.crit?14:o.heavy?10:6,a,.75,o.crit?430:310);
}

// ===== Som: tudo sintetizado na hora, sem arquivos =====
let AC=null, BUS=null, NOISE=null, muted=false; try { muted = localStorage.getItem('avela_mudo')==='1'; } catch(e) {}
function audioOn() {
  if (!AC) try { AC=new (window.AudioContext||window.webkitAudioContext)(); const k=AC.createDynamicsCompressor(); k.threshold.value=-18; k.ratio.value=5; k.attack.value=.002; k.release.value=.14; BUS=AC.createGain(); BUS.gain.value=.62; BUS.connect(k); k.connect(AC.destination);
    NOISE=AC.createBuffer(1,AC.sampleRate,AC.sampleRate); const d=NOISE.getChannelData(0); for (let i=0;i<d.length;i++) d[i]=Math.random()*2-1; } catch(e) {}
  if (AC&&AC.state!=='running') AC.resume().catch(()=>{});
}
const canPlay = () => !muted&&AC&&BUS&&AC.state==='running';
function tone(type,f0,f1,d,v,at=0) { if (!canPlay()) return; try { const n=AC.currentTime+at, o=AC.createOscillator(), g=AC.createGain(), p=rnd(.95,1.06); o.type=type; o.frequency.setValueAtTime(f0*p,n); o.frequency.exponentialRampToValueAtTime(Math.max(18,f1*p),n+d); g.gain.setValueAtTime(v,n); g.gain.exponentialRampToValueAtTime(.0005,n+d); o.connect(g).connect(BUS); o.start(n); o.stop(n+d+.03); } catch(e) {} }
function hiss(type,f0,f1,q,d,v,at=0,att=.002) { if (!canPlay()) return; try { const n=AC.currentTime+at, s=AC.createBufferSource(), b=AC.createBiquadFilter(), g=AC.createGain(), p=rnd(.92,1.1); s.buffer=NOISE; s.loop=true; b.type=type; b.Q.value=q; b.frequency.setValueAtTime(f0*p,n); b.frequency.exponentialRampToValueAtTime(Math.max(40,f1*p),n+d); g.gain.setValueAtTime(.0005,n); g.gain.exponentialRampToValueAtTime(v,n+att); g.gain.exponentialRampToValueAtTime(.0005,n+d); s.connect(b).connect(g).connect(BUS); s.start(n,Math.random()*.8); s.stop(n+d+.03); } catch(e) {} }
const gates={}, gate=(k,ms)=>{ const n=performance.now(); if (n-(gates[k]||0)<ms) return false; gates[k]=n; return true; };
const jingle = (ns,gap=.09,v=.16) => ns.forEach((f,i)=>{ tone('triangle',f,f,.2,v,i*gap); tone('sine',f*2,f*2,.12,v*.35,i*gap); });
const MATS = { // o corpo do som muda com o material do monstro
  mole:h=>{ hiss('lowpass',1100,160,.8,.11,.75*h); tone('sine',185,48,.14,.85*h); },
  duro:h=>{ hiss('bandpass',1700,480,1.1,.07,.8*h); tone('triangle',250,66,.12,.7*h); tone('sine',150,45,.12,.55*h); },
  metal:h=>{ tone('square',1240,1190,.1,.05*h); tone('sine',2370,2330,.2,.09*h); hiss('highpass',3400,2300,.8,.06,.4*h); tone('sine',190,52,.12,.75*h); },
  louca:h=>{ tone('sine',2680,2620,.15,.12*h); tone('sine',3960,3880,.1,.07*h); hiss('highpass',4400,2800,.9,.08,.45*h); tone('sine',180,50,.11,.7*h); },
  papel:h=>{ hiss('bandpass',2700,1000,.6,.1,.85*h); tone('sine',160,50,.11,.7*h); },
  gelo:h=>{ tone('triangle',3150,2450,.12,.1*h); hiss('highpass',5200,3200,.8,.08,.45*h); tone('sine',200,50,.12,.75*h); } };
const ELS = { // magias
  neutro:()=>{ hiss('bandpass',500,1800,.8,.2,.3,0,.03); }, fogo:()=>{ hiss('lowpass',1700,220,.7,.38,.7,0,.03); tone('sawtooth',130,48,.3,.16); }, agua:()=>{ tone('sine',2100,2600,.2,.1); tone('sine',3150,2800,.26,.07,.04); hiss('highpass',4200,6500,.8,.22,.18); },
  terra:()=>{ tone('sine',92,28,.42,.95); hiss('lowpass',520,90,.9,.45,.8); }, vento:()=>{ hiss('highpass',2600,900,.8,.14,.7); tone('sawtooth',1900,110,.16,.16); hiss('bandpass',900,240,1,.3,.4,.05); },
  sagrado:()=>{ [880,1318,1760].forEach((f,i)=>tone('sine',f,f*.995,.6,.09,i*.025)); hiss('highpass',5200,7000,.7,.25,.08); }, sombra:()=>{ tone('sawtooth',170,46,.38,.2); tone('sawtooth',176,49,.38,.2); hiss('bandpass',300,1300,1.4,.3,.3,0,.12); } };
const SFX = {
  swing:(w,c)=>{ if (!gate('sw',45)) return; const h=c===2?1.4:1; if (w==='arco') { tone('triangle',560,170,.08,.2); hiss('highpass',1700,3300,.7,.08,.16,.02); } else if (w==='cajado') { tone('sine',420,880,.15,.1); hiss('bandpass',800,2200,1,.15,.14,0,.03); } else hiss('bandpass',w==='adaga'?1500:w==='maca'?420:680,w==='adaga'?3900:w==='maca'?1300:2400,.85,.13*h,.42*h,0,.035); },
  impact:(mat,h,crit,lite)=>{ if (!gate('im',lite?48:30)) return; (MATS[mat]||MATS.mole)(lite?.55:h); if (h>1&&!lite) { tone('sine',105,30,.24,.95); hiss('lowpass',420,70,.8,.2,.7); } if (crit) { tone('square',1480,1400,.1,.05); tone('sine',2960,2900,.24,.09); hiss('highpass',2600,5600,.8,.1,.35); } },
  kill:boss=>{ tone('sine',boss?130:320,boss?24:58,boss?.8:.16,.95); hiss('lowpass',boss?900:1600,120,.7,boss?.9:.18,.8); tone('triangle',620,1240,.09,.12,.05); },
  hurt:h=>{ if (!gate('hu',70)) return; tone('sine',120,40,.18,.95*h); hiss('lowpass',760,140,.8,.13,.7*h); tone('square',230,120,.1,.05); },
  slam:()=>{ tone('sine',86,24,.5,1); hiss('lowpass',420,60,.9,.55,1); }, broke:()=>{ tone('sine',2100,900,.3,.16); hiss('highpass',3000,1200,.9,.3,.6); tone('sine',140,30,.4,.95); jingle([988,1318],.06,.1); },
  el:e=>{ if (gate('el'+e,70)) (ELS[e]||ELS.neutro)(); }, roar:()=>{ tone('sawtooth',98,52,.7,.24); tone('sawtooth',103,50,.7,.24); hiss('lowpass',600,160,1,.7,.5,0,.08); },
  pick:()=>{ tone('triangle',988,988,.06,.13); tone('triangle',1318,1318,.12,.13,.055); }, cast:()=>{ tone('sine',360,820,.26,.1); hiss('bandpass',700,2400,1.2,.26,.12,0,.08); },
  up:()=>jingle([523,659,784,1047]), card:()=>jingle([784,988,1175,1568,1976],.1), no:()=>tone('square',165,120,.12,.07), mile:()=>jingle([659,988,1318],.07,.14),
  hit:()=>SFX.impact('mole',1), crit:()=>SFX.impact('metal',1.3,true),
};

// ===== Visual de cada habilidade =====
// swing: a cada golpe no alvo; land: quando a área atinge o chão; tick: a cada pulso da zona; cast: ao usar; dl: atraso até o dano
const at = (m,h=.5) => [m.x,m.y-mobHeight(m)*h];
const around = (n,f) => { for (let i=0;i<n;i++) f(i,i/n*TAU); };
const notes = (x,y,n,w=40) => rise(x,y-14,['#ff8fc0','#ffe27a','#9fe3ff','#c9a5ff'],n,w,'note');
const rain = (x,y,r,n,k,col,size,sp=.34) => { for (let i=0;i<n;i++) { const a=rnd(0,TAU), q=Math.sqrt(Math.random())*r*.9, X=x+Math.cos(a)*q, Y=y+Math.sin(a)*q*.62; later(i*.022,()=>fx('fall',{x0:X-90,y0:Y-330,x:X,y:Y,r:size,k,col,d:sp,on:()=>{ puffs(X,Y,3,12,dustCol(),40); if (k==='arrow') fx('stuck',{x:X,y:Y,a:rnd(-.15,.15),col,d:.8}); }})); } };
const SKV = {
  golpe:{ swing:m=>swingArc(m,2,'#ffc766',1.1) },
  pesado:{ swing:m=>{ swingArc(m,2,'#ff9a4a',1.3); groundHit(m.x,m.y,46); quake(.25); } },
  giro:{ land:(x,y,r)=>{ around(3,i=>fx('arc',{x,y:y-18,a:i*2.1,span:6.1,dir:P.face,r:r-i*15,w:30-i*5,sq:.62,col:i?'#ffe9b8':'#ff9a4a',d:.34+i*.07})); puffs(x,y,12,50,dustCol(),170); } },
  brado:{ cast:()=>{ around(3,i=>later(i*.1,()=>fx('ring',{x:P.x,y:P.y,r:90+i*20,w:12,col:'#ff8a4a',d:.45}))); rise(P.x,P.y,['#ff8a4a','#ffd23e'],16,24,'flame'); tone('sawtooth',150,210,.32,.2); } },
  socorro:{ cast:()=>rise(P.x,P.y-6,'#8ff0a0',10,20,'cruz') },
  dfogo:{ shot:'fogo', hit:m=>{ const [x,y]=at(m); burst(x,y,'#ff9a3a',9,170,30); around(4,()=>part({x,y,vx:rnd(-60,60),vy:rnd(-90,-20),col:'#ff7a2e',d:.4,r:6,k:'flame'})); } },
  gelo:{ shot:'gelo', hit:m=>{ spikes(m.x,m.y,22*m.T.size,6,'#8fd4f5',36); fx('puddle',{x:m.x,y:m.y,r:40,col:'#c9ecfb',d:1.6}); burst(m.x,m.y-20,'#e6f8ff',12,190,50); } },
  faisca:{ dl:.05, land:(x,y,r)=>{ let a={x:P.x,y:P.y-34}; const l=mobs.filter(q=>Math.hypot(q.x-x,q.y-y)<r+20).slice(0,6); for (const q of l) { const b={x:q.x,y:q.y-mobHeight(q)*.5}; fx('zap',{x0:a.x,y0:a.y,x:b.x,y:b.y,col:'#7ff0d8',d:.28}); a=b; } fx('shock',{x,y,r,col:'#7ff0d8',d:.3}); flash(.18,'#d8fff6'); } },
  dupla:{ shot:'flecha' },
  chuva:{ dl:.4, cast:(x,y,r)=>rain(x,y,r,16,'arrow','#e2574c',7), land:(x,y,r)=>fx('ring',{x,y,r,w:9,col:'#ffe9b8',d:.35}) },
  passo:{ cast:()=>{ around(2,i=>fx('arc',{x:P.x,y:P.y-4-i*14,a:i*3,span:5.6,dir:1,r:34-i*6,w:12,sq:.4,col:'#8ff0c8',d:.5})); rise(P.x,P.y,'#d8fff0',10,22,'pena'); } },
  punhal:{ swing:(m,i)=>{ const [x,y]=at(m); fx('cut',{x,y,a:P.face*(i?-.5:.4),l:92,w:6,col:'#b8e05a',d:.18}); swingArc(m,i,'#cfe88a',.9); } },
  leque:{ land:(x,y,r)=>{ around(14,(i,a)=>part({x,y:y-20,vx:Math.cos(a)*r*3.4,vy:Math.sin(a)*r*2.1,col:'#e9eef2',d:.3,r:4,k:'ln'})); fx('arc',{x,y:y-18,a:0,span:6.2,dir:P.face,r:r*.6,w:16,sq:.62,col:'#d9cfe2',d:.26}); fx('ring',{x,y,r,w:8,col:'#d9cfe2',d:.3}); } },
  luz:{ cast:()=>{ fx('pillar',{x:P.x,y:P.y,r:30,col:'#a8f5b0',d:.6}); rise(P.x,P.y,['#8ff0a0','#fff6b8'],14,22,'cruz'); } },
  centelha:{ shot:'luz', hit:m=>{ const [x,y]=at(m); fx('spark',{x,y,r:52,n:4,a:0,col:'#ffe27a',d:.3}); burst(x,y,'#fff3b8',10,180,30); } },
  bencao:{ cast:()=>{ fx('pillar',{x:P.x,y:P.y,r:34,col:'#ffe9a8',d:.8}); rise(P.x,P.y-40,'#ffffff',12,30,'pena'); fx('glyph',{x:P.x,y:P.y,r:54,col:'#ffd98a',d:.9}); } },
  lsol:{ shot:'lanca', hit:m=>{ const [x,y]=at(m); fx('spark',{x,y,r:74,n:12,a:.2,col:'#ffcf4a',d:.32}); fx('ring',{x:m.x,y:m.y,r:70,w:14,col:'#ffcf4a',d:.36}); quake(.2); } },
  radiante:{ cast:()=>{ fx('dome',{r:40,col:'#ffe27a',d:1.1}); fx('glyph',{x:P.x,y:P.y,r:52,col:'#ffcf4a',d:1}); } },
  julga:{ dl:.34, cast:(x,y,r)=>{ fx('glyph',{x,y,r,col:'#ffcf4a',d:.9}); fx('fall',{x0:x,y0:y-420,x,y:y-6,r:20,k:'sword',col:'#ffe27a',d:.32}); }, land:(x,y,r)=>{ fx('pillar',{x,y,r:r*.7,col:'#ffd23e',d:.55}); groundHit(x,y,r*.85,'#ffe27a'); flash(.35,'#fff3c4'); quake(.45); } },
  sangra:{ swing:(m,i)=>{ const [x,y]=at(m); fx('cut',{x:x+rnd(-8,8),y:y+rnd(-8,8),a:[-.7,.7,0][i%3],l:128,w:9,col:'#e8303a',d:.22}); swingArc(m,i%2,'#ff5a4d',1.2); burst(x,y,'#e8303a',5,170,30); } },
  furia:{ cast:()=>{ fx('shock',{x:P.x,y:P.y,r:90,col:'#ff3a2e',d:.5}); rise(P.x,P.y,['#ff4a2e','#ff9a3a'],30,26,'flame'); quake(.3); SFX.roar(); } },
  terremoto:{ land:(x,y,r)=>{ groundHit(x,y,r); spikes(x,y,r*.8,11,'#a98a5e',44); quake(.7); SFX.slam(); } },
  nevasca:{ tick:(z)=>{ spikes(z.x+rnd(-.6,.6)*z.r,z.y+rnd(-.4,.4)*z.r,18,3,'#a5dff7',30); }, amb:z=>{ const a=rnd(0,TAU), q=Math.sqrt(Math.random())*z.r; part({x:z.x+Math.cos(a)*q+40,y:z.y+Math.sin(a)*q*.6-120,vx:-170,vy:300,col:'#ffffff',d:.4,r:rnd(2,4)}); } },
  tormenta:{ tick:(z,l)=>{ const t=l.length?l.slice(0,4).map(m=>({x:m.x,y:m.y-10})):[{x:z.x+rnd(-.7,.7)*z.r,y:z.y+rnd(-.4,.4)*z.r}]; t.forEach(p=>fx('zap',{x0:p.x+rnd(-40,40),y0:p.y-330,x:p.x,y:p.y,n:12,amp:17,col:'#8ff5ff',d:.26})); flash(.14,'#d8f6ff'); quake(.1); }, amb:z=>{ const a=rnd(0,TAU); part({x:z.x+Math.cos(a)*z.r*.9,y:z.y+Math.sin(a)*z.r*.55-70,vx:-Math.sin(a)*150,vy:Math.cos(a)*80,col:'#5f7f9a',d:.5,r:9,k:'puff'}); } },
  meteoro:{ tick:(z,l)=>{ around(2,()=>{ const m=l.length&&Math.random()<.6?pick(l):null, x=m?m.x:z.x+rnd(-.75,.75)*z.r, y=m?m.y:z.y+rnd(-.45,.45)*z.r; fx('fall',{x0:x+150,y0:y-340,x,y,r:15,k:'meteor',col:'#ff8a3a',d:.3,on:()=>{ boom(x,y,42,'#ff8a3a'); quake(.16); SFX.el('fogo'); }}); }); }, amb:z=>{ const a=rnd(0,TAU), q=Math.sqrt(Math.random())*z.r; part({x:z.x+Math.cos(a)*q,y:z.y+Math.sin(a)*q*.6,vy:-70,col:'#ff8a3a',d:.6,r:4,k:'flame'}); } },
  cadente:{ dl:.36, fall:m=>fx('fall',{x0:m.x-P.face*210,y0:m.y-390,x:m.x,y:m.y-10,r:20,k:'star',col:'#ffe27a',d:.35}), hit:m=>{ fx('spark',{x:m.x,y:m.y-20,r:92,n:5,a:.3,col:'#ffe27a',d:.36}); groundHit(m.x,m.y,62,'#ffe9a8'); around(8,()=>part({x:m.x,y:m.y-20,vx:rnd(-170,170),vy:rnd(-230,-60),g:420,col:'#ffe27a',d:.7,r:4})); quake(.4); flash(.25,'#fff6cf'); } },
  constel:{ cast:()=>fx('stars',{p:[[-34,6],[-26,-22],[-6,-40],[16,-28],[34,-38],[30,-6],[12,14]],d:1.5}) },
  buraco:{ begin:z=>fx('hole',{x:z.x,y:z.y,r:46,d:z.d}), amb:z=>{ const a=rnd(0,TAU); part({x:z.x+Math.cos(a)*z.r,y:z.y+Math.sin(a)*z.r*.6,vx:-Math.cos(a)*z.r*1.9,vy:-Math.sin(a)*z.r*1.15,col:'#c9a5ff',d:.5,r:3,k:'ln'}); } },
  orbita:{}, mergulho:{ dl:.32, fall:m=>fx('falcon',{x0:P.x-P.face*70,y0:P.y-300,x:m.x,y:m.y-18,d:.31}), hit:m=>{ const [x,y]=at(m); fx('spark',{x,y,r:66,n:7,col:'#7ff0d8',d:.28}); fx('cut',{x,y,a:P.face*.8,l:150,w:10,col:'#7ff0d8',d:.24}); around(9,()=>part({x,y,vx:rnd(-130,130),vy:rnd(-160,-20),g:130,col:pick(['#8a5a2c','#fff3d3']),d:1,r:3,k:'pena',f:2})); quake(.25); } },
  marcado:{ cast:()=>{ const m=P.target||nearest(420); if (m) fx('aim',{m,col:'#ff5a4d',d:1.1}); } },
  perfura:{ dl:.06, land:(x,y,r)=>{ const a=Math.atan2(y-P.y,x-P.x), L=dist({x,y},P)+r*.9; fx('beam',{x0:P.x,y0:P.y-26,x:P.x+Math.cos(a)*L,y:P.y+Math.sin(a)*L-20,w:15,col:'#ffd98a',d:.3}); fx('ring',{x,y,r,w:12,col:'#ffd98a',d:.34}); streaks(x,y-20,'#ffd98a',14,a,.3,520); quake(.22,Math.cos(a),Math.sin(a)); } },
  acorde:{ dl:.16, cast:(x,y)=>{ const a=Math.atan2(y-P.y,x-P.x); around(3,i=>later(i*.05,()=>fx('arc',{x:lerp(P.x,x,.35+i*.3),y:lerp(P.y,y,.35+i*.3)-20,a:Math.atan2(Math.sin(a)/.62,Math.cos(a)),span:2,dir:i%2?1:-1,r:40+i*16,w:16,sq:.62,col:['#ff8fc0','#ffe27a','#9fe3ff'][i],d:.28}))); }, land:(x,y,r)=>{ notes(x,y,9,r*.6); fx('ring',{x,y,r,w:10,col:'#ff8fc0',d:.36}); jingle([784,1175],.05,.14); } },
  balada:{ cast:()=>{ notes(P.x,P.y,16,46); around(2,i=>fx('ring',{x:P.x,y:P.y,r:80+i*40,w:9,col:i?'#ffe27a':'#ff8fc0',d:.6+i*.15})); jingle([523,659,784,1047,1318],.08); } },
  ninar:{ land:(x,y,r)=>{ notes(x,y,14,r*.8); around(3,i=>later(i*.09,()=>fx('ring',{x,y,r:r*(.6+i*.2),w:11,col:['#c9a5ff','#9fe3ff','#ff8fc0'][i],d:.5}))); jingle([784,659,523],.11); } },
  sombrio:{ hit:m=>{ const [x,y]=at(m); fx('cut',{x,y,a:.8,l:150,w:10,col:'#9a5bff',d:.26}); fx('cut',{x,y,a:-.8,l:150,w:10,col:'#e8406a',d:.3}); quake(.25); } },
  manto:{ cast:()=>{ around(14,(i,a)=>part({x:P.x+Math.cos(a)*24,y:P.y-18+Math.sin(a)*16,vx:-Math.sin(a)*70,vy:Math.cos(a)*40-20,col:'#3a2f55',d:.9,r:13,k:'puff',f:2})); SFX.el('sombra'); } },
  danca:{ swing:(m,i)=>{ const [x,y]=at(m); fx('cut',{x:x+rnd(-12,12),y:y+rnd(-14,14),a:rnd(0,Math.PI),l:134,w:8,col:i%2?'#9a5bff':'#e8406a',d:.22}); ghost(P,.28,'#7a4fb0'); P.gx=rnd(-26,26); P.gy=rnd(-12,12); } },
  frasco:{ lob:'#9fd84a', amb:z=>{ const a=rnd(0,TAU), q=Math.sqrt(Math.random())*z.r; part({x:z.x+Math.cos(a)*q,y:z.y+Math.sin(a)*q*.6,vy:-42,col:'#a8d84a',d:.8,r:rnd(3,7),k:'bub'}); if (Math.random()<.4) part({x:z.x+Math.cos(a)*q,y:z.y+Math.sin(a)*q*.6,vy:-16,col:'#8fbf4a',d:1,r:13,k:'puff'}); } },
  tonico:{ cast:()=>{ rise(P.x,P.y,['#ff5a7a','#ff9ab0'],18,20,'bub'); fx('shock',{x:P.x,y:P.y,r:60,col:'#ff5a7a',d:.5}); } },
  bomba:{ dl:.42, cast:(x,y)=>fx('lob',{x0:P.x+P.face*8,y0:P.y-34,x,y,bomb:1,d:.4}), land:(x,y,r)=>{ boom(x,y,r*.85,'#ff8a3a'); quake(.55); flash(.3,'#ffe9b8'); SFX.slam(); } },
  coluna:{ dl:.12, land:(x,y,r)=>{ fx('pillar',{x,y,r:r*.62,col:'#ffe27a',d:.6}); fx('glyph',{x,y,r:r*.9,col:'#ffd23e',d:.8}); fx('ring',{x,y,r:r*1.05,w:13,col:'#ffe27a',d:.4}); flash(.22,'#fff6cf'); quake(.25); } },
  santuario:{ begin:z=>fx('glyph',{x:z.x,y:z.y,r:z.r*.96,col:'#ffd98a',d:z.d}), tick:z=>fx('ring',{x:z.x,y:z.y,r:z.r,w:7,col:'#ffe9a8',d:.45}), amb:z=>{ const a=rnd(0,TAU), q=Math.sqrt(Math.random())*z.r; part({x:z.x+Math.cos(a)*q,y:z.y+Math.sin(a)*q*.6,vy:-85,col:pick(['#fff3b8','#a8f5b0']),d:.8,r:3,k:Math.random()<.3?'cruz':'dot'}); } },
  graca:{ cast:()=>{ fx('pillar',{x:P.x,y:P.y,r:42,col:'#bfe0ff',d:.9}); rise(P.x,P.y-30,'#ffffff',18,40,'pena'); fx('dome',{r:42,col:'#bfe0ff',d:1}); } },
  combo:{ swing:(m,i)=>{ const [x,y]=at(m); swingArc(m,i%3,'#ffcf4a',1.1); fx('ring',{x:m.x,y:m.y,r:46+i*8,w:10,col:'#ffcf4a',d:.3}); fx('spark',{x,y,r:34+i*5,n:8,col:'#ffcf4a',d:.18}); tone('sine',[880,988,1175,1568][i%4],870,.3,.13); } },
  bronze:{ cast:()=>{ fx('dome',{r:38,col:'#e0944a',d:.9}); rise(P.x,P.y,['#e0944a','#ffd98a'],14,22); tone('sine',420,412,.8,.2); tone('sine',1130,1120,.5,.1); } },
  // golpes finais
  aurora:{ land:(x,y,r)=>{ around(3,i=>later(i*.07,()=>fx('ring',{x,y,r:r*(.55+i*.25),w:18-i*4,col:i?'#ffe27a':'#ffffff',d:.45}))); around(7,(i,a)=>fx('pillar',{x:x+Math.cos(a)*r*.62,y:y+Math.sin(a)*r*.4,r:22,col:'#ffd23e',d:.5+i*.04})); fx('dome',{r:52,col:'#ffe27a',d:.7}); flash(.4,'#fff3c4'); quake(.6); SFX.slam(); } },
  dilacera:{ swing:m=>{ const [x,y]=at(m); around(4,i=>later(i*.04,()=>fx('cut',{x:x+rnd(-10,10),y:y+rnd(-10,10),a:-1.1+i*.7,l:170,w:13,col:i%2?'#ff5a4d':'#e8303a',d:.3}))); burst(x,y,'#e8303a',26,260,60); quake(.5); SFX.roar(); } },
  furacao:{ land:(x,y,r)=>{ around(4,i=>fx('arc',{x,y:y-14-i*13,a:i*1.7,span:6,dir:1,r:r*(1-i*.17),w:24-i*3,sq:.5,col:i%2?'#8ff5ff':'#d8f6ff',d:.5+i*.06})); around(7,(i,a)=>fx('zap',{x0:x+Math.cos(a)*r*.6,y0:y-320,x:x+Math.cos(a)*r*.7,y:y+Math.sin(a)*r*.45,n:12,amp:18,col:'#8ff5ff',d:.3})); flash(.4,'#d8f6ff'); quake(.8); SFX.slam(); } },
  supernova:{ dl:.42, cast:(x,y,r)=>{ fx('glyph',{x,y,r,col:'#ffe27a',d:.9}); around(5,(i,a)=>fx('fall',{x0:x+Math.cos(a)*220,y0:y-380,x:x+Math.cos(a)*r*.5,y:y+Math.sin(a)*r*.3,r:17,k:'star',col:'#ffe27a',d:.3+i*.03})); }, land:(x,y,r)=>{ fx('spark',{x,y:y-20,r:r*1.1,n:10,a:.3,col:'#ffe27a',d:.45}); around(2,i=>fx('ring',{x,y,r:r*(.8+i*.3),w:20-i*6,col:i?'#c9a5ff':'#ffffff',d:.5})); groundHit(x,y,r*.8,'#ffe9a8'); flash(.5,'#fff6cf'); quake(.8); SFX.slam(); } },
  revoada:{ dl:.4, cast:(x,y,r)=>around(6,(i,a)=>later(i*.05,()=>fx('falcon',{x0:P.x-P.face*(60+i*20),y0:P.y-300,x:x+Math.cos(a)*r*.55,y:y-18+Math.sin(a)*r*.35,d:.28}))), land:(x,y,r)=>{ around(6,(i,a)=>fx('cut',{x:x+Math.cos(a)*r*.45,y:y-20+Math.sin(a)*r*.3,a:P.face*.8,l:130,w:10,col:'#7ff0d8',d:.28})); fx('ring',{x,y,r,w:14,col:'#7ff0d8',d:.4}); quake(.45); } },
  finale:{ land:(x,y,r)=>{ notes(x,y,26,r*.8); around(4,i=>later(i*.08,()=>fx('ring',{x,y,r:r*(.45+i*.2),w:15,col:['#ff8fc0','#ffe27a','#9fe3ff','#c9a5ff'][i],d:.5}))); flash(.3,'#ffe3f0'); quake(.5); jingle([523,659,784,1047,1318,1568],.06); } },
  ceifar:{ hit:m=>{ const [x,y]=at(m); fx('arc',{x:P.x,y:P.y-20,a:0,span:6.1,dir:P.face,r:92,w:34,sq:.62,col:'#9a5bff',d:.34}); around(3,i=>fx('cut',{x,y,a:-.9+i*.9,l:180,w:12,col:i%2?'#e8406a':'#9a5bff',d:.3})); quake(.5); flash(.25,'#2a1a4a'); } },
  coquetel:{ dl:.44, cast:(x,y)=>around(3,i=>fx('lob',{x0:P.x+P.face*8,y0:P.y-34,x:x+(i-1)*46,y:y+(i%2)*22,col:['#9fd84a','#ff5a7a','#ffb04a'][i],d:.38+i*.03})), land:(x,y,r)=>{ around(3,i=>later(i*.06,()=>boom(x+(i-1)*52,y+(i%2)*18,r*.55,['#a8e04a','#ff8a3a','#ff5a7a'][i]))); flash(.35,'#ffe9b8'); quake(.7); SFX.slam(); } },
  apoteose:{ land:(x,y,r)=>{ fx('pillar',{x,y,r:r*.45,col:'#ffffff',d:.8}); fx('glyph',{x,y,r,col:'#ffe27a',d:1}); around(6,(i,a)=>fx('pillar',{x:x+Math.cos(a)*r*.65,y:y+Math.sin(a)*r*.42,r:18,col:'#ffe27a',d:.55})); rise(x,y-20,'#ffffff',24,r*.6,'pena'); flash(.45,'#fffbe6'); quake(.5); SFX.el('sagrado'); } },
  badalada:{ land:(x,y,r)=>{ fx('bell',{x,y,d:.9}); around(5,i=>later(i*.07,()=>fx('ring',{x,y,r:r*(.4+i*.17),w:20-i*2,col:i%2?'#ffe9a8':'#ffb04a',d:.5}))); groundHit(x,y,r*.7,'#ffcf4a'); quake(.9); SFX.slam(); [196,392,784].forEach(f=>tone('sine',f,f*.99,1.6,.24)); } },
  onda:{ land:(x,y,r)=>{ fx('bell',{x,y,d:.75}); around(3,i=>later(i*.08,()=>fx('ring',{x,y,r:r*(.7+i*.2),w:17-i*3,col:'#ffcf4a',d:.45}))); puffs(x,y,12,50,dustCol(),190); quake(.45); [392,784,1176].forEach(f=>tone('sine',f,f*.99,1.1,.2)); } },
};
// Imagem residual do herói (usada em golpes rápidos e avanços)
function ghost(o,d,col) { if (fxU.length<150) fxU.push({type:'after',t:0,d,x:o.x,y:o.y,face:o.face,img:heroImg(o)[0],col}); }
FXD.after = (c,f,k) => { if (f.img.width) tinted(c,f.x,f.y,HW,HH,HX,HY,f.col,(1-k)*.55,q=>{ q.scale(f.face,1); q.drawImage(f.img,-HX,-HY,HW,HH); }); };
