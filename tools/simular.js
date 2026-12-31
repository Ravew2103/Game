// Mede o dano por segundo de cada classe final no nível 50, com um alvo e com um bando.
// Uso: node tools/simular.js [pasta do jogo]. Serve para comparar o equilíbrio antes e depois de uma mudança.
const path = require('node:path');
const { comHeroi } = require(path.join(path.resolve(require.main === module && process.argv[2] || path.join(__dirname, '..')), 'tools/carregar.js'));
const PREP = `
function montar(cls, op={}) {
  S.cls=cls; S.lv=50; S.job=30; S.spts=62; S.skills={}; S.inv=[]; S.eq={}; const C=CLASSES[cls], L=lineage(cls), novo=typeof MECANICA!=='undefined';
  for (const s of ['arma','corpo','cabeca','capa','botas','amuleto',...(typeof LINHAS!=='undefined'?['anel','mao']:[])]) { const id=s==='arma'?C.weap[0]+4:s==='anel'?(C.rec.int>=4?'anelB4':'anel4'):s==='mao'?({arco:'aljava',cajado:'livro',baralho:'aljava'}[C.weap[0]]||'escudo')+4:s+4; if (ITEMS[id]) { const it=makeEq(id,0); it.r=5; S.inv.push(it); S.eq[s]=it.u; } }
  S.pts=0; for (let l=2;l<=50;l++) S.pts+=pointsAt(l); S.pts+=12; for (const k in S.stats) S.stats[k]=3; autoStats();
  const sobe=(id,n)=>{ while (S.spts>0&&(S.skills[id]||0)<Math.min(n,SK[id].max)) { S.skills[id]=(S.skills[id]||0)+1; S.spts--; } };
  const t2=C.sk, t1=CLASSES[L[1]].sk, at=i=>SK[i].t!=='pas'&&SK[i].t!=='aura'&&SK[i].t!=='buff';
  sobe('golpe',1); t1.forEach(i=>sobe(i,i===t1[0]?3:1)); t2.forEach(i=>sobe(i,5));
  if (op.sem) for (const i of t2.concat(t1)) if (SK[i].t==='pas'&&SK[i].d&&S.skills[i]) { S.spts+=S.skills[i]; delete S.skills[i]; }
  t2.filter(at).forEach(i=>sobe(i,10)); t1.forEach(i=>sobe(i,5)); t2.forEach(i=>sobe(i,10)); 
  const todas=[...t2,...t1].filter(i=>at(i)&&S.skills[i]&&SK[i].t!=='heal');
  S.bar=todas.slice(0,5); while (S.bar.length<5) S.bar.push(null);
  if (novo) { S.aura=t2.concat(t1).find(i=>SK[i].t==='aura'&&S.skills[i])||null; S.runas={}; if (!op.sem) for (const i of S.bar) if (i&&RUNAS[i]) S.runas[i]=op.runa??0; }
  S.auto=false; P.buffs=[]; calc(); P.hp=D.hpM; P.sp=D.spM;
}
function luta(n, seg, op={}) {
  enterMap('ruinas'); mobs=[]; zones=[]; shots=[]; P.x=900; P.y=1000; let dano=0; map={...map,mobs:[]}; const T={...MOBS.engrenato,hp:1e9,atk:1,sp:0,ag:0,el:'neutro',wt:1e6,def:40};
  for (let i=0;i<n;i++) { const m=spawn('engrenato',P.x+50+(i%3)*30,P.y+(i-(n-1)/2)*34); m.T=T; m.hp=m.gh=1e9; } const alvo=[...mobs]; P.target=mobs[0]; P.cds={}; P.noPortal=1e9; let manaZero=0, usos={};
  for (let t=0;t<seg;t+=1/30) { P.target=alvo[0]; if (op.novaMana) P.sp=D.spM; tick(1/30); mobs=alvo; P.hp=D.hpM*.8; for (const m of alvo) { m.wind=0; m.at=9; }
    if (!P.cast&&!P.sw) { const novo=typeof MECANICA!=='undefined', L=S.bar.filter(i=>i&&!(P.cds[i]>0)), buffs=novo?[]:classSkills().filter(i=>SK[i].t==='buff'&&S.skills[i]&&!P.buffs.some(b=>b.id===i)&&!(P.cds[i]>0)); const ok=i=>novo?pronto(i):true; const id=buffs[0]||L.find(i=>SK[i].final&&ok(i))||L.find(i=>!SK[i].final); if (id) { if (P.sp<spCost(id,S.skills[id])) manaZero++; else { useSkill(id); usos[id]=(usos[id]||0)+1; } } } }
  for (const m of alvo) dano+=1e9-m.hp; return {dps:Math.round(dano/seg),manaZero:Math.round(manaZero/30/seg*100),usos,re:P.reacoes||0};
}`;
module.exports = { PREP };
if (require.main === module) {
  const { no } = comHeroi({ semente: 7 }); no(PREP);
  console.log('classe        alvo   bando');
  for (const c of no("Object.keys(CLASSES).filter(c=>CLASSES[c].tier===2)")) {
    const f = (op, n) => no(`(montar('${c}',${JSON.stringify(op)}),P.reacoes=0,luta(${n},60))`), L = [f({}, 1), f({}, 5)], nv = no("typeof MECANICA!=='undefined'");
    let extra = ''; if (nv) { const s1 = f({ sem: 1 }, 1), s5 = f({ sem: 1 }, 5), r1 = f({ runa: 1 }, 1), r5 = f({ runa: 1 }, 5); extra = `  sem passivas novas: ${s1.dps}/${s5.dps}  variação 2: ${r1.dps}/${r5.dps}  sem mana: ${L[0].manaZero}%  reações: ${L[1].re} ${JSON.stringify(L[0].usos)}`; }
    console.log(c.padEnd(12), String(L[0].dps).padStart(6), String(L[1].dps).padStart(7), extra);
  }
}
