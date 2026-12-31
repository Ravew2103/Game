// ===== Golpes com aviso no chão, poças e comportamentos próprios de monstros e chefes =====
// Aviso (warn): forma no chão que enche até o golpe sair. t negativo é atraso; d é o tempo para sair de dentro.
//   circ: círculo de raio r   |   linha: faixa de comprimento L e largura w, no ângulo a
//   cone: setor de raio r, ângulo a e abertura h   |   anel: entre os raios r0 e r (o centro é seguro)
// fim(w) roda quando o golpe sai. morto: o aviso vale mesmo com o dono já derrotado.
const SQ = 1.4; // o chão é visto inclinado: a distância vertical conta mais
let pocas = [];
const aviso = (k, m, o) => { const w={k,m,x:m.x,y:m.y,t:0,d:.95,dmg:m.T.atk*1.7,r:62,...o}; warns.push(w); return w; };
function dentro(w, p, folga=0) {
  const dx=p.x-w.x, dy=p.y-w.y, q=Math.hypot(dx,dy*SQ);
  if (w.k==='linha') { const c=Math.cos(w.a), s=Math.sin(w.a), u=dx*c+dy*s, v=-dx*s+dy*c; return u>-w.w/2-folga&&u<w.L+folga&&Math.abs(v)<w.w/2+folga; }
  if (w.k==='cone') { const e=Math.atan2(dy*SQ,dx)-w.a; return q<w.r+folga&&(q<18||Math.abs(Math.atan2(Math.sin(e),Math.cos(e)))<w.h+folga/80); }
  if (w.k==='anel') return q>w.r0-folga&&q<w.r+folga;
  return q<w.r+folga;
}
const cancelado = w => !w.morto && (w.m.hp<=0 || (w.m.T.boss ? w.m.broken>0 : w.m.st.stun>0));
function updateAvisos(dt) {
  for (const w of [...warns]) {
    if (cancelado(w)) { warns.splice(warns.indexOf(w),1); continue; }
    w.t+=dt; if (w.t<w.d) continue;
    warns.splice(warns.indexOf(w),1); SFX.slam();
    if (w.k==='linha') { const c=Math.cos(w.a), s=Math.sin(w.a); for (let i=0;i<5;i++) { const u=w.L*(i+.5)/5; puffs(w.x+c*u,w.y+s*u,4,w.w*.6,dustCol(),70); } quake(.25); }
    else if (w.k==='circ') { groundHit(w.x,w.y,w.r*.95); quake(w.m.T.boss?.36:.2); }
    else { quake(.4); fx('ring',{x:w.x,y:w.y,r:w.r,w:14,col:w.col||'#ff8a6a',d:.35}); }
    if (!P.dead&&dentro(w,P)) hurtP(w.dmg,w.m,{sure:true,sx:w.k==='linha'?P.x-Math.cos(w.a)*9:w.x,sy:w.k==='linha'?P.y-Math.sin(w.a)*9:w.y});
    if (w.fim) w.fim(w);
  }
  for (const z of [...pocas]) { z.t+=dt; z.q=(z.q||0)-dt; if (z.t>=z.d) { pocas.splice(pocas.indexOf(z),1); continue; }
    if (Math.random()<dt*7) part({x:z.x+rnd(-z.r,z.r)*.7,y:z.y+rnd(-z.r,z.r)*.45,vy:-30,col:z.col,d:.7,r:3.5,k:'bub'});
    if (z.q<=0&&z.t>.3&&!P.dead&&Math.hypot(P.x-z.x,(P.y-z.y)*SQ)<z.r) { z.q=.7; hurtP(z.dmg,z.m,{sure:true,leve:true,sx:z.x,sy:z.y}); } }
}
const poca = (m,x,y,r,col,k=.35,d=5) => { if (pocas.length<14) pocas.push({m,x,y,r,col,dmg:m.T.atk*k,t:0,d}); };

function drawAvisos(c) {
  for (const z of pocas) { const a=Math.min(1,z.t*4,(z.d-z.t)*2); c.globalAlpha=.42*a; ell(c,z.x,z.y,z.r,z.r/SQ,z.col,null); c.globalAlpha=.9*a; ell(c,z.x,z.y,z.r,z.r/SQ,null,shade(z.col,-.45)); c.globalAlpha=1; }
  for (const w of warns) { if (w.t<=0) continue; const k=w.t/w.d;
    const forma=q=>{ c.beginPath();
      if (w.k==='linha') { c.translate(w.x,w.y); c.rotate(w.a); c.roundRect(-w.w/2,-w.w/2,(w.L+w.w/2)*q,w.w,w.w*.3); }
      else { c.translate(w.x,w.y); c.scale(1,1/SQ); if (w.k==='cone') { c.moveTo(0,0); c.arc(0,0,w.r*q,w.a-w.h,w.a+w.h); c.closePath(); } else if (w.k==='anel') { c.arc(0,0,lerp(w.r0,w.r,q),0,TAU); c.moveTo(w.r0,0); c.arc(0,0,w.r0,0,TAU,true); } else c.arc(0,0,w.r*q,0,TAU); } };
    c.save(); forma(1); c.globalAlpha=map.id==='caldeira'?.5:.26; c.fillStyle='#e8402f'; c.fill(); c.globalAlpha=1; c.lineWidth=5.5; c.strokeStyle=map.id==='caldeira'?'#fff0d8':'rgba(70,12,20,.6)'; c.stroke(); c.lineWidth=2.8; c.strokeStyle=k>.75&&Math.sin(time*40)>0?'#ffffff':'#ff5a45'; c.stroke(); c.restore();
    c.save(); forma(Math.max(.02,k)); c.globalAlpha=.42; c.fillStyle='#e8402f'; c.fill(); c.restore(); }
}

// ----- Movimentos em comum -----
const angP = m => Math.atan2(P.y-m.y,P.x-m.x), angC = m => Math.atan2((P.y-m.y)*SQ,P.x-m.x); // reto na tela; no chão inclinado
const prepara = (m,d) => { m.wind=m.windD=d; m.semGolpe=true; m.face=P.x<m.x?-1:1; };             // pose de preparação, sem o golpe comum no fim
function arranca(m,a,L,d) { m.dash={x0:m.x,y0:m.y,x1:clamp(m.x+Math.cos(a)*L,40,WORLD-40),y1:clamp(m.y+Math.sin(a)*L,40,WORLD-40),t:0,d}; m.face=Math.cos(a)<0?-1:1; }
function investida(m,L,w,d,k,o={}) { const a=o.a??angP(m); if (!o.t) prepara(m,d); return aviso('linha',m,{a,L,w,d,dmg:m.T.atk*k,fim:q=>{ arranca(m,a,L,.22); if (o.fim) o.fim(q); },...(o.t?{t:o.t}:{})}); }
function leque(m,n,ab,sp=230) { const a=Math.atan2(P.y-26-(m.y-20*m.T.size),P.x-m.x); for (let i=0;i<n;i++) tiro(m,a+(n>1?(i/(n-1)-.5)*ab:0),sp); SFX.el(m.T.el); }
// Orbe inimigo: voa em linha reta, então dá para sair da frente
function tiro(m,a,sp=250) { shots.push({x:m.x+m.face*8,y:m.y-20*m.T.size,m:P,src:m,dmg:m.T.atk,col:ELEMENTS[m.T.el].c,sp,a,vida:1.5,vis:'orbe',big:!!m.T.boss,tr:[]}); }

// ----- Um truque por espécie. r: distância para usar; cd: espera entre usos -----
const TRUQUE = {
  nabo:{r:110,cd:6,f:m=>investida(m,120,34,.85,1.4)},
  pinha:{r:210,cd:5.5,f:m=>investida(m,240,36,.8,1.5)},
  bule:{r:80,cd:6,f:m=>{ prepara(m,.85); aviso('circ',m,{r:66,d:.85,dmg:m.T.atk*1.4}); }},
  engrenato:{r:170,cd:4.5,f:m=>investida(m,190,30,.55,1.2)},
  livro:{r:200,cd:5,f:m=>{ prepara(m,.5); later(.5,()=>{ if (m.hp>0&&!m.st.stun&&!P.dead) leque(m,3,.7,220); }); }},
  lencol:{r:230,cd:6.5,f:m=>{ m.some=.55; SFX.el('sombra'); }},
  pinguim:{r:230,cd:5,f:m=>investida(m,280,34,.7,1.4)},
  raposa:{r:200,cd:4,f:m=>{ const a=angP(m); investida(m,210,30,.5,1.3,{a}); }},
  sorvete:{r:110,cd:6,f:m=>{ prepara(m,1); aviso('circ',m,{r:98,d:1,dmg:m.T.atk*1.8}); }},
  // áreas paralelas
  abelha:{r:170,cd:5,f:m=>investida(m,180,26,.6,1.2)},
  lagarta:{r:190,cd:6,f:m=>{ prepara(m,.9); aviso('circ',m,{x:P.x,y:P.y,r:48,d:.9,dmg:m.T.atk*.8,fim:w=>poca(m,w.x,w.y,48,'#a8d84a',.25,4)}); }},
  pera:{r:105,cd:5,f:m=>{ prepara(m,.95); aviso('circ',m,{r:88,d:.95,dmg:m.T.atk*1.6}); }},
  sapo:{r:220,cd:5.5,f:m=>salta(m,60,1.4,.9)},
  pernilongo:{r:190,cd:4.5,f:m=>{ prepara(m,.5); later(.5,()=>{ if (m.hp>0&&!(m.st.stun>0)&&!P.dead) leque(m,4,1,210); }); }},
  carnivora:{r:125,cd:4.5,f:m=>{ prepara(m,.8); aviso('cone',m,{a:angC(m),h:.55,r:140,d:.8,dmg:m.T.atk*1.6}); }},
  cacto:{r:170,cd:6,f:m=>{ prepara(m,.7); later(.7,()=>{ if (m.hp<=0||m.st.stun>0||P.dead) return; for (let i=0;i<8;i++) tiro(m,i*TAU/8+.2,190); }); }},
  tatu:{r:250,cd:5.5,f:m=>investida(m,310,40,.8,1.5)},
  escorpiao:{r:150,cd:4.5,f:m=>{ const a=angP(m), L=150; prepara(m,.6); aviso('linha',m,{a,L,w:30,d:.6,dmg:m.T.atk*1.5,fim:w=>poca(m,w.x+Math.cos(a)*L*.9,w.y+Math.sin(a)*L*.9,38,'#c8d84a',.28,3.5)}); }},
  toupeira:{r:230,cd:6,f:m=>{ puffs(m.x,m.y,12,24,dustCol(),90); m.some=.8; later(.85,()=>{ if (m.hp>0&&!P.dead) aviso('circ',m,{r:66,d:.6,dmg:m.T.atk*1.5}); }); }},
  morcego:{r:180,cd:4.5,f:m=>{ prepara(m,.65); aviso('cone',m,{a:angC(m),h:.42,r:190,d:.65,dmg:m.T.atk*1.3}); }},
  caracol:{r:280,cd:6,f:m=>{ prepara(m,1.1); const a=angP(m); for (const e of [-.22,.22]) aviso('linha',m,{a:a+e,L:320,w:26,d:1.1,dmg:m.T.atk*1.5}); }},
  pimenta:{r:220,cd:4,f:m=>{ const a=angP(m); investida(m,240,32,.5,1.3,{a,fim:w=>later(.24,()=>poca(m,m.x,m.y,36,'#ff8a3a',.3,3))}); }},
  pipoca:{r:220,cd:5.5,f:m=>{ prepara(m,.9); for (let i=0;i<3;i++) aviso('circ',m,{x:P.x+(i?rnd(-95,95):0),y:P.y+(i?rnd(-65,65):0),r:46,t:-i*.18,d:.9,dmg:m.T.atk*1.3}); }},
  salamandra:{r:170,cd:5.5,f:m=>{ prepara(m,.9); const a=angC(m); aviso('cone',m,{a,h:.5,r:185,d:.9,dmg:m.T.atk*1.6,fim:w=>{ for (let i=0;i<18;i++) { const q=a+rnd(-.5,.5), v=rnd(160,340); part({x:w.x,y:w.y-18,vx:Math.cos(q)*v,vy:Math.sin(q)*v/SQ,col:pick(['#ffb03a','#ff6a3a','#ffe27a']),d:rnd(.3,.6),r:rnd(4,8),k:'flame'}); } poca(m,w.x+Math.cos(a)*110,w.y+Math.sin(a)*110/SQ,40,'#ff8a3a',.3,3.5); }}); }},
};
// Pulo com o lugar da queda marcado no chão
function salta(m,r,k,d,x=P.x,y=P.y) { prepara(m,d); aviso('circ',m,{x,y,r,d,dmg:m.T.atk*k}); later(d-.24,()=>{ if (m.hp<=0||(m.T.boss?m.broken>0:m.st.stun>0)) return; m.dash={x0:m.x,y0:m.y,x1:x,y1:y,t:0,d:.24}; }); }
// Ao cair: o baiacu estoura (e machuca os outros monstros também), o cogumim deixa esporos
function aoCair(m) {
  if (m.T.id==='baiacu'||m.T.explode) aviso('circ',m,{morto:true,r:74,d:.85,dmg:m.T.atk*1.5,fim:w=>{ for (const q of [...mobs]) if (q!==m&&q.hp>0&&!q.T.boss&&dentro(w,q)) hurtMob(q,{mult:2,sure:true,heavy:true,sx:w.x,sy:w.y}); }});
  if (m.T.id==='cogumim') poca(m,m.x,m.y,38,'#b9dc6a',.25,3.5);
}

// ----- Chefes: cada um com os próprios golpes. f2: segunda metade da vida -----
const CHEFE = {
  reinabo:(m,f2)=>{ // raízes em leque na direção do herói
    const a=angP(m), L=Math.max(250,dist(m,P)+70); prepara(m,1.05); for (const e of f2?[-.42,0,.42]:[-.16,.16]) aviso('linha',m,{a:a+e,L,w:40,d:1.05,fim:w=>{ for (let i=1;i<6;i++) spikes(w.x+Math.cos(w.a)*L*i/5.5,w.y+Math.sin(w.a)*L*i/5.5,14,3,'#8fbf5a',30); }}); },
  micelia:(m,f2)=>{ // anel de esporos em volta dela, ou poças sob o herói
    if ((m.n&1)===0) { prepara(m,1.15); aviso('anel',m,{r0:78,r:f2?250:210,d:1.15,col:'#d9a5ff'}); }
    else for (let i=0;i<(f2?4:2);i++) aviso('circ',m,{x:P.x+(i?rnd(-120,120):0),y:P.y+(i?rnd(-80,80):0),r:52,t:-i*.2,d:1,fim:w=>poca(m,w.x,w.y,52,'#c08ae0',.3,5)}); },
  melina:(m,f2)=>{ // cartas em fila dupla, ou mel que gruda no chão
    if ((m.n&1)===0) { const a=angP(m), L=Math.max(300,dist(m,P)+90), nx=-Math.sin(a), ny=Math.cos(a); prepara(m,1); for (const e of f2?[-2,0,2]:[-1,1]) aviso('linha',m,{x:m.x+nx*e*36,y:m.y+ny*e*36,a,L,w:34,d:1,dmg:m.T.atk*1.5}); if (f2) for (const e of [-1,1]) aviso('linha',m,{x:m.x+nx*e*36,y:m.y+ny*e*36,a,L,w:34,t:-.75,d:1,dmg:m.T.atk*1.5}); }
    else for (let i=0;i<(f2?5:3);i++) aviso('circ',m,{x:P.x+(i?rnd(-130,130):0),y:P.y+(i?rnd(-85,85):0),r:54,t:-i*.2,d:1,dmg:m.T.atk*1.2,fim:w=>poca(m,w.x,w.y,54,'#f2b53a',.28,6)}); },
  jacare:(m,f2)=>{ // mordida em cone e rabada em volta, ou barrigada em cima de você
    if ((m.n&1)===0) { prepara(m,1.05); aviso('cone',m,{a:angC(m),h:.6,r:Math.max(220,Math.min(300,dist(m,P)+70)),d:1.05,dmg:m.T.atk*2}); if (f2) aviso('anel',m,{r0:86,r:235,t:-1.1,d:.95,col:'#8fd0b0'}); }
    else { salta(m,92,1.9,1.05); if (f2) for (const i of [1,2]) later(i*1.35,()=>{ if (m.hp>0&&!P.dead&&!(m.broken>0)) salta(m,92,1.7,.95); }); } },
  farao:(m,f2)=>{ // cruz de canela que gira, ou sarcófagos que caem seguindo você
    if ((m.n&1)===0) { const b=Math.random()*1.5, n=f2?6:4; prepara(m,1.1); for (let i=0;i<n;i++) aviso('linha',m,{a:b+i*TAU/n,L:300,w:44,d:1.1}); if (f2) for (let i=0;i<n;i++) aviso('linha',m,{a:b+(i+.5)*TAU/n,L:300,w:44,t:-1,d:1.1}); }
    else for (let i=0;i<(f2?6:4);i++) later(i*.45,()=>{ if (m.hp>0&&!P.dead&&!(m.broken>0)) aviso('circ',m,{x:P.x,y:P.y,r:56,d:.9,dmg:m.T.atk*1.6}); }); },
  minhocao:(m,f2)=>{ // broca em linha reta, ou mergulha e sobe três vezes
    if ((m.n&1)===0) { const vai=()=>{ if (m.hp>0&&!P.dead&&!(m.broken>0)) investida(m,Math.max(320,dist(m,P)+120),76,.95,2); }; vai(); if (f2) { later(1.45,vai); later(2.9,vai); } }
    else for (let i=0;i<(f2?5:3);i++) later(i*.7,()=>{ if (m.hp<=0||P.dead||m.broken>0) return; const x=P.x, y=P.y; aviso('circ',m,{x,y,r:78,d:.95,dmg:m.T.atk*1.8,fim:w=>{ spikes(w.x,w.y,60,10,'#c98a5a',44); if (i===(f2?4:2)) { m.x=x; m.y=y; collide(m,8); } }}); }); },
  caldeirao:(m,f2)=>{ // chuva de sopa fervendo, ou a tampa que varre de fora para dentro
    if ((m.n&1)===0) for (let i=0;i<(f2?8:5);i++) aviso('circ',m,{x:P.x+(i?rnd(-190,190):0),y:P.y+(i?rnd(-125,125):0),r:56,t:-i*.17,d:1,fim:w=>poca(m,w.x,w.y,50,'#ff8a3a',.32,5)});
    else { prepara(m,1.1); aviso('anel',m,{r0:120,r:310,d:1.1,col:'#ffb03a',dmg:m.T.atk*1.8}); aviso('circ',m,{r:135,t:f2?-.55:-1.1,d:1.1,dmg:m.T.atk*1.9}); if (f2) aviso('anel',m,{r0:120,r:310,t:-1.8,d:1.1,col:'#ffb03a',dmg:m.T.atk*1.8}); } },
  casco:(m,f2)=>{ // investida que atravessa a arena; na fase 2 volta logo em seguida
    const vai=()=>{ if (m.hp<=0||P.dead||m.broken>0) return; investida(m,Math.max(280,dist(m,P)+90),64,.9,2); }; vai(); if (f2) later(1.5,vai); },
  cuco:(m,f2)=>{ // o ponteiro varre a arena, setor por setor; na fase 2 são dois ponteiros
    const a=angC(m)-.75, g=Math.random()<.5?1:-1, r=Math.max(230,Math.min(340,Math.hypot(P.x-m.x,(P.y-m.y)*SQ)+50)); prepara(m,1); for (let i=0;i<5;i++) for (const o of f2?[0,Math.PI]:[0]) aviso('cone',m,{a:a+(g>0?0:1.5)+o+g*i*.52,h:.27,r,t:-i*.3,d:.85,dmg:m.T.atk*1.6}); },
  algodao:(m,f2)=>{ // sopro em cone; na fase 2 alterna com chuva de plumas
    if (f2&&(m.n&1)) for (let i=0;i<7;i++) aviso('circ',m,{x:P.x+(i?rnd(-170,170):0),y:P.y+(i?rnd(-110,110):0),r:58,t:-i*.16,d:1});
    else { prepara(m,1.1); aviso('cone',m,{a:angC(m),h:f2?.72:.52,r:Math.max(260,Math.min(360,Math.hypot(P.x-m.x,(P.y-m.y)*SQ)+60)),d:1.1,dmg:m.T.atk*2.1,fim:w=>{ for (let i=0;i<26;i++) { const a=w.a+rnd(-w.h,w.h), v=rnd(200,420); part({x:w.x,y:w.y-40,vx:Math.cos(a)*v,vy:Math.sin(a)*v/SQ,col:pick(['#ffffff','#ffd3e4','#e6d4ff']),d:rnd(.4,.8),r:rnd(5,10),k:'puff',f:2}); } }}); } },
};

// ----- Esquiva: um rolamento curto, sem tomar dano no caminho -----
const ROLA = { d:.24, dist:132, cd:2.2 };
function esquiva() {
  if (P.dead||paused||P.roll||(P.cds.roll||0)>0) return; let x=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0), y=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if (!x&&!y&&hold&&!hold.lock) { const w=toWorld(hold.x,hold.y); x=w.x-P.x; y=w.y-P.y; }
  if (!x&&!y) { // sem direção: sai do perigo pelo lado mais curto; sem perigo, se afasta do alvo
    const ruim=p=>warns.filter(w=>dentro(w,p,10)).length+pocas.filter(z=>Math.hypot(p.x-z.x,(p.y-z.y)*SQ)<z.r).length, m=P.target||nearest(160), base=m?Math.atan2(P.y-m.y,P.x-m.x):P.face<0?Math.PI:0; let bv=1e9;
    for (const e of [0,.785,-.785,1.571,-1.571,2.356,-2.356,3.142]) { const a=base+e, v=ruim({x:P.x+Math.cos(a)*ROLA.dist,y:P.y+Math.sin(a)*ROLA.dist})+Math.abs(e)*.01; if (v<bv) { bv=v; x=Math.cos(a); y=Math.sin(a); } } }
  const L=Math.hypot(x,y)||1; P.roll={x:x/L,y:y/L,t:0}; P.cds.roll=ROLA.cd*recargaRola(); rolou(); P.cast=null; P.sw=null; P.queue=null; P.tx=null; P.sit=false; if (Math.abs(x)>.1) P.face=x<0?-1:1; SFX.swing('adaga',2); puffs(P.x,P.y,5,18,dustCol(),60);
}
function updateRoll(dt) { // devolve true enquanto rola
  const r=P.roll; if (!r) return false; const v=ROLA.dist/ROLA.d*dt; P.x+=r.x*v; P.y+=r.y*v; collide(P,9); if ((r.t*60|0)%3===0) ghost(P,.2,'#bfe8ff'); r.t+=dt; if (r.t>=ROLA.d) { P.roll=null; P.retirada=time+4; } return true;
}
