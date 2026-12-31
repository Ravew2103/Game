// Um jogador mediano contra cada um dos dez chefes: esquiva parte dos avisos, bebe poção e usa a barra. Mostra vitórias e tempo.
// Uso: node tools/chefes.js [pasta do jogo] [classes separadas por vírgula] [tentativas] [mapas separados por vírgula]
const path = require('node:path'), RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const { comHeroi } = require(path.join(RAIZ, 'tools/carregar.js')), { PREP } = require(path.join(__dirname, 'simular.js'));
const { no } = comHeroi({ semente: 11 }); no(PREP);
no(`function chefao(cls,mp,lv,t,sorte) {
  const ch=MAPS[mp].boss; montar(cls); S.lv=lv; S.pts=12; for (let l=2;l<=lv;l++) S.pts+=pointsAt(l); for (const k in S.stats) S.stats[k]=3; autoStats();
  if (lv<26) { S.cls=CLASSES[cls].from; for (const i of CLASSES[cls].sk) delete S.skills[i]; if (S.aura&&!S.skills[S.aura]) S.aura=null; S.bar=classSkills().filter(i=>S.skills[i]&&!['pas','aura','heal'].includes(SK[i].t)).reverse().slice(0,4).concat([null,null,null]).slice(0,4); }
  for (const i in S.skills) S.skills[i]=Math.min(S.skills[i],Math.max(2,Math.round(lv/5))); for (const s in S.eq) { const it=eqItem(s); it.id=it.id.slice(0,-1)+t; it.r=lv<20?2:4; }
  S.map=mp; S.difMax=0; S.dif=0; S.kills.algodao=1; enterMap(mp); map={...map,mobs:[]}; mobs=[]; P.x=900; P.y=1000; const b=spawn(ch,980,1000); b.angry=5; calc(); P.dead=false; P.hp=D.hpM; P.sp=D.spM; P.cds={}; P.carga=0; P.esc=0; P.noPortal=1e9; S.use={p1:0,p2:lv<30?12:0,p3:lv<30?0:12,s1:0,s2:10};
  let vi=new Map(), seg=0; for (;seg<150&&!P.dead&&b.hp>0;seg+=1/30) { P.target=b; for (const w of warns) if (!vi.has(w)) vi.set(w,Math.random()<sorte);
    const q=warns.find(w=>w.t>.45*w.d&&vi.get(w)&&dentro(w,P,8)); if (q&&!P.roll) { if (!(P.cds.roll>0)) esquiva(); else { const a=Math.atan2(P.y-q.y,P.x-q.x)||.5; P.x+=Math.cos(a)*4.2; P.y+=Math.sin(a)*4.2; } }
    if (P.hp<D.hpM*.45&&!(P.cds.pot>0)) { const p=S.use.p3>0?'p3':'p2'; if (S.use[p]>0) usePotion(p); } if (P.sp<D.spM*.2&&!(P.cds.pot>0)&&S.use.s2>0) usePotion('s2');
    if (!P.cast&&!P.sw&&!P.roll&&!q) { const L=S.bar.filter(i=>i&&!(P.cds[i]>0)&&P.sp>=spCost(i,S.skills[i])&&!(SK[i].vida&&P.hp<D.hpM*.35)&&(SK[i].t!=='ally'||bando().filter(a=>a.id===i).length<1)), id=L.find(i=>SK[i].final&&pronto(i))||L.find(i=>!SK[i].final); if (id) useSkill(id); } tick(1/30); }
  return [b.hp<=0?1:0,seg,b.hp/b.T.hp]; }`);
const CL = process.argv[3] ? process.argv[3].split(',') : no("Object.keys(CLASSES).filter(c=>CLASSES[c].tier===2)"), N = +(process.argv[4] || 6), M = [['campos', 11, 1], ['bosque', 21, 2], ['costa', 31, 3], ['ruinas', 40, 4], ['pico', 50, 4], ['pomar', 16, 1], ['brejo', 26, 2], ['dunas', 36, 3], ['minas', 45, 4], ['caldeira', 50, 4]];
const SO = process.argv[5]; if (SO) M.splice(0, M.length, ...M.filter(m => SO.split(',').includes(m[0])));
for (const c of CL) { const s = M.map(([m, lv, t]) => { let v = 0, q = 0; for (let i = 0; i < N; i++) { const [a, b] = no(`chefao('${c}','${m}',${lv},${t},.8)`); v += a; q += b; } return `${v}/${N} ${Math.round(q / N)}s`.padStart(9); }); console.log(c.padEnd(14) + s.join('  ')); }
