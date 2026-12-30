// ===== Base dos desenhos: peças com volume e quadros prontos em cache =====
const mk = (w,h) => { const q=document.createElement('canvas'); q.width=Math.max(1,Math.ceil(w)); q.height=Math.max(1,Math.ceil(h)); return q; };
function mix(a,b,k) { const n=parseInt(a.slice(1),16), m=parseInt(b.slice(1),16), f=s=>Math.round(((n>>s)&255)*(1-k)+((m>>s)&255)*k); return '#'+[f(16),f(8),f(0)].map(v=>v.toString(16).padStart(2,'0')).join(''); }
const lnc = col => mix(shade(col,-.5),INK,.5);            // contorno interno: tom escuro da própria cor
const PC=new Map(), pth = d => { if (typeof d!=='string') return d; let p=PC.get(d); if (!p) { p=new Path2D(d); if (PC.size<3000) PC.set(d,p); } return p; };
const off = (p,x,y) => { const q=new Path2D(); q.rect(-600,-600,1200,1200); q.addPath(p,{a:1,b:0,c:0,d:1,e:x,f:y}); return q; };

// Peça com sombra embaixo à direita e luz em cima à esquerda. o: s (sombra), h (luz), in (detalhes recortados), line, lw
function cel(c,d,col,o={}) {
  const p=pth(d), s=o.s??1.9, h=o.h??.9; c.fillStyle=col; c.fill(p); c.save(); c.clip(p);
  if (o.in) o.in(c); if (s) { c.fillStyle=o.sh||hexA(mix(shade(col,-.45),'#3a1f5a',.35),.42); c.fill(off(p,-s,-s*1.1),'evenodd'); } if (h) { c.fillStyle=o.hi||'rgba(255,252,235,.55)'; c.fill(off(p,h,h*1.15),'evenodd'); }
  c.restore(); if (o.line!==null) { c.strokeStyle=o.line||lnc(col); c.lineWidth=o.lw??1; c.lineJoin=c.lineCap='round'; c.stroke(p); }
}
const celE = (c,x,y,rx,ry,col,o={}) => { const p=new Path2D(); p.ellipse(x,y,rx,ry,o.rot||0,0,TAU); cel(c,p,col,o); };
const celP = (c,pts,col,o) => { const p=new Path2D(); pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1])); p.closePath(); cel(c,p,col,o); };
const celR = (c,x,y,w,h,r,col,o) => { const p=new Path2D(); p.roundRect(x,y,w,h,r); cel(c,p,col,o); };
const ln = (c,d,col,w=1,al=1) => { c.save(); c.globalAlpha*=al; c.strokeStyle=col; c.lineWidth=w; c.lineCap=c.lineJoin='round'; c.stroke(pth(d)); c.restore(); };
const dot = (c,x,y,r,col,al=1) => { c.save(); c.globalAlpha*=al; c.fillStyle=col; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill(); c.restore(); };
const fil = (c,d,col,al=1) => { c.save(); c.globalAlpha*=al; c.fillStyle=col; c.fill(pth(d)); c.restore(); };
const inT = (c,x,y,r,sx,sy,f) => { c.save(); c.translate(x,y); if (r) c.rotate(r); if (sx!==1||sy!==1) c.scale(sx,sy); f(c); c.restore(); };

// Membro (braço, perna, cauda): traço grosso com contorno, base, luz
function limb(c,pts,w,col,o={}) {
  const p=new Path2D(); pts.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1])); c.lineCap=o.cap||'round'; c.lineJoin='round';
  if (o.line!==null) { c.lineWidth=w+1.9; c.strokeStyle=o.line||lnc(col); c.stroke(p); } c.lineWidth=w; c.strokeStyle=mix(shade(col,-.22),'#3a1f5a',.1); c.stroke(p);
  c.save(); c.translate(-w*.13,-w*.1); c.lineWidth=w*.7; c.strokeStyle=col; c.stroke(p); c.translate(-w*.12,-w*.08); c.lineWidth=w*.2; c.globalAlpha*=.6; c.strokeStyle=shade(col,.45); c.stroke(p); c.restore();
}
// Articulação de duas partes: devolve o cotovelo ou joelho
function ik(ax,ay,bx,by,a,b,s) { const dx=bx-ax, dy=by-ay, d=clamp(Math.hypot(dx,dy),.01,a+b-.01), q=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)), t=Math.atan2(dy,dx)+q*s; return [ax+Math.cos(t)*a,ay+Math.sin(t)*a]; }

// Finaliza um desenho: contorno externo, banho de luz e friso claro na borda iluminada
// w,h: tamanho; ox,oy: onde fica o ponto (0,0); s: escala; o.box: [x0,y0,x1,y1] da figura, para orientar a luz
const SCR=[0,1,2].map(()=>document.createElement('canvas')); // rascunhos reaproveitados, para não encher a memória do celular
function scratch(i,W,H) { const q=SCR[i]; if (q.width<W||q.height<H) { q.width=Math.max(q.width,W); q.height=Math.max(q.height,H); } const c=q.getContext('2d'); c.setTransform(1,0,0,1,0,0); c.globalAlpha=1; c.globalCompositeOperation='source-over'; c.clearRect(0,0,q.width,q.height); return c; }
function bake(w,h,ox,oy,s,draw,o={}) {
  const W=Math.ceil(w*s), H=Math.ceil(h*s), c=scratch(0,W,H), a=SCR[0]; c.save(); c.scale(s,s); c.translate(ox,oy); draw(c); c.restore();
  const q=scratch(1,W,H), sil=SCR[1]; q.drawImage(a,0,0,W,H,0,0,W,H); q.globalCompositeOperation='source-in'; q.fillStyle=o.ink||'#33202b'; q.fillRect(0,0,W,H);
  c.setTransform(s,0,0,s,ox*s,oy*s); c.globalAlpha=1; c.globalCompositeOperation='source-atop'; const [x0,y0,x1,y1]=o.box||[-ox,-oy,w-ox,h-oy], g=c.createLinearGradient(x0,y0,x1,y1), k=o.k??1;
  g.addColorStop(0,`rgba(255,240,196,${.26*k})`); g.addColorStop(.42,'rgba(255,240,196,0)'); g.addColorStop(.6,'rgba(58,26,96,0)'); g.addColorStop(1,`rgba(58,26,96,${.34*k})`); c.fillStyle=g; c.fillRect(-ox,-oy,w,h);
  if (o.rim!==0) { const z=scratch(2,W,H), e=(o.rim??1.1)*s; z.drawImage(sil,0,0,W,H,0,0,W,H); z.globalCompositeOperation='destination-out'; z.drawImage(sil,0,0,W,H,e,e*1.15,W,H); z.globalCompositeOperation='source-in'; z.fillStyle='#fff8e0'; z.fillRect(0,0,W,H); c.setTransform(1,0,0,1,0,0); c.globalAlpha=.5; c.drawImage(SCR[2],0,0,W,H,0,0,W,H); }
  const out=mk(W,H), t=(o.line??1.05)*s, u=out.getContext('2d'); if (o.halo) { const z=scratch(2,W,H); z.drawImage(sil,0,0,W,H,0,0,W,H); z.globalCompositeOperation='source-in'; z.fillStyle='#fffbe8'; z.fillRect(0,0,W,H); const e=t+o.halo*s; u.globalAlpha=.9; for (let i=0;i<12;i++) u.drawImage(SCR[2],0,0,W,H,Math.cos(i*TAU/12)*e,Math.sin(i*TAU/12)*e,W,H); u.globalAlpha=1; } if (t) for (let i=0;i<8;i++) u.drawImage(sil,0,0,W,H,Math.cos(i*Math.PI/4)*t,Math.sin(i*Math.PI/4)*t,W,H); u.drawImage(a,0,0,W,H,0,0,W,H); return out;
}
// Cache de quadros: guarda os prontos e descarta os menos usados ao passar do limite de memória
const FR=new Map(); let FRB=0, frameScale=2; const FRMAX=110e6, drop=f=>{ FRB-=f.width*f.height*4; f.width=f.height=0; };
function frame2(key,make) { let f=FR.get(key); if (f) { FR.delete(key); FR.set(key,f); return f; } f=make(); FR.set(key,f); FRB+=f.width*f.height*4; while (FRB>FRMAX&&FR.size>8) { const k=FR.keys().next().value; drop(FR.get(k)); FR.delete(k); } return f; }
function clearFrames() { for (const f of FR.values()) drop(f); FR.clear(); FRB=0; }
// Fila de aquecimento: prepara quadros aos poucos, sem travar o jogo
let warmQ=[]; function warm(ms) { const t=performance.now(); while (warmQ.length&&performance.now()-t<ms) { try { warmQ.shift()(); } catch(e) {} } }
