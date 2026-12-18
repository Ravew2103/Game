// Roda o bot em várias sementes e resume os resultados.
//   npm run bot -- 200            → 200 descidas
//   npm run bot -- 1 mare-osso-417 → uma semente específica, com o diário final
import { Game } from '../src/game/game.js';
import { playRun } from './botplayer.mjs';

const runs = Number(process.argv[2]) || 100;
const fixedSeed = process.argv[3];

const outcomes = {};
const depths = new Array(11).fill(0);
const causes = {};
let turns = 0;
const started = performance.now();

for (let i = 0; i < runs; i++) {
  const seed = fixedSeed || `bot-${i}`;
  const game = Game.create(seed);
  const { outcome } = playRun(game);
  outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  depths[game.depth]++;
  turns += game.turn;
  if (outcome === 'dead') causes[game.over.cause] = (causes[game.over.cause] || 0) + 1;
  if (outcome === 'stuck' || outcome === 'timeout') console.log(`! ${outcome}: semente ${seed}, descida ${game.depth}`);
  if (fixedSeed) {
    console.log(game.messages.slice(-25).map((m) => `  [${m.turn}] ${m.text}`).join('\n'));
    console.log(game.summary());
  }
}

const ms = performance.now() - started;
console.log(`\n${runs} descidas em ${(ms / 1000).toFixed(1)} s (${Math.round(turns / runs)} turnos em média)`);
console.log('Resultados:', outcomes);
console.log('Descida final:');
depths.forEach((n, d) => {
  if (d && n) console.log(`  ${String(d).padStart(2)}  ${'#'.repeat(Math.round((n / runs) * 60))} ${n}`);
});
const top = Object.entries(causes).sort((x, y) => y[1] - x[1]).slice(0, 12);
if (top.length) console.log('Causas de morte:', top.map(([c, n]) => `${c} (${n})`).join(', '));
