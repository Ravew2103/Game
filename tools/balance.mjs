// Mede a curva de dificuldade com o bot: como ele chega a cada descida e onde morre.
//   node tools/balance.mjs 100
import { Game } from '../src/game/game.js';
import { botTurn } from './botplayer.mjs';

const runs = Number(process.argv[2]) || 60;
const rows = Array.from({ length: 11 }, () => ({ n: 0, hp: 0, hpMax: 0, level: 0, chumbo: 0, sal: 0, oil: 0, plasters: 0, turns: 0, shots: 0, hurt: 0, deaths: 0 }));
const outcomes = {};
const causes = {};

for (let i = 0; i < runs; i++) {
  const game = Game.create(`bal-${i}`);
  const memo = {};
  let depth = 0;
  let mark = { turn: 0, shots: 0, hurt: 0 };
  let actions = 0;
  const close = () => {
    if (!depth) return;
    const r = rows[depth];
    r.turns += game.turn - mark.turn;
    r.shots += game.stats.shots - mark.shots;
    r.hurt += game.stats.damageTaken - mark.hurt;
  };
  for (;;) {
    if (game.depth !== depth) {
      close();
      depth = game.depth;
      mark = { turn: game.turn, shots: game.stats.shots, hurt: game.stats.damageTaken };
      const p = game.player;
      const r = rows[depth];
      r.n++;
      r.hp += p.hp;
      r.hpMax += p.hpMax;
      r.level += p.level;
      r.chumbo += p.chumbo + p.guns.reduce((s, g) => s + (g ? g.loaded : 0), 0);
      r.sal += p.sal;
      r.oil += p.oil + p.belt.oleo * 200;
      r.plasters += p.belt.emplastro;
    }
    if (actions++ > 40000 || !botTurn(game, memo)) break;
  }
  close();
  const outcome = game.over ? game.over.type : actions > 40000 ? 'timeout' : 'stuck';
  outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  if (outcome === 'dead') {
    rows[game.depth].deaths++;
    causes[game.over.cause] = (causes[game.over.cause] || 0) + 1;
  }
  if (outcome === 'stuck' || outcome === 'timeout') console.log(`! ${outcome}: bal-${i}, descida ${game.depth}`);
}

const f = (v, n, w = 6) => (n ? (v / n).toFixed(0) : '-').padStart(w);
console.log('desc  chegam  vida    nv  chumbo   sal   óleo  empl  turnos  tiros  dano  mortes');
rows.forEach((r, d) => {
  if (!d || !r.n) return;
  console.log(
    `${String(d).padStart(3)}  ${String(r.n).padStart(6)}  ${f(r.hp, r.n, 3)}/${f(r.hpMax, r.n, 3)} ${f(r.level, r.n, 4)} ${f(r.chumbo, r.n)} ${f(r.sal, r.n)} ${f(r.oil, r.n)} ${(r.plasters / r.n).toFixed(1).padStart(5)} ${f(r.turns, r.n, 7)} ${f(r.shots, r.n)} ${f(r.hurt, r.n, 5)} ${String(r.deaths).padStart(6)}`,
  );
});
console.log('Resultados:', outcomes);
console.log('Causas:', Object.entries(causes).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([c, n]) => `${c} (${n})`).join(', '));
