// Runs the bot over many seeds and sums up what happened.
//   npm run bot -- 200              → 200 crossings
//   npm run bot -- 1 tide-bone-417  → one seed in particular, with the end of its log
import { Game } from '../src/game/game.js';
import { playRun } from './botplayer.mjs';

const runs = Number(process.argv[2]) || 100;
const fixedSeed = process.argv[3];

const outcomes = {};
const stretches = new Array(11).fill(0);
const causes = {};
let turns = 0;
let snuffedRuns = 0;
let snuffs = 0;
const started = performance.now();

for (let i = 0; i < runs; i++) {
  const seed = fixedSeed || `bot-${i}`;
  const game = Game.create(seed);
  const { outcome } = playRun(game);
  outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  stretches[game.stretch]++;
  turns += game.turn;
  if (game.stats.snuffed) {
    snuffedRuns++;
    snuffs += game.stats.snuffed;
  }
  if (outcome === 'dead') causes[game.over.cause] = (causes[game.over.cause] || 0) + 1;
  if (outcome === 'stuck' || outcome === 'timeout') console.log(`! ${outcome}: seed ${seed}, stretch ${game.stretch}`);
  if (fixedSeed) {
    console.log(game.messages.slice(-25).map((m) => `  [${m.turn}] ${m.text}`).join('\n'));
    console.log(game.summary());
  }
}

const ms = performance.now() - started;
console.log(`\n${runs} ${runs === 1 ? 'crossing' : 'crossings'} in ${(ms / 1000).toFixed(1)} s (${Math.round(turns / runs)} turns on average)`);
console.log('Results:', outcomes);
console.log('Last stretch reached:');
stretches.forEach((n, s) => {
  if (s && n) console.log(`  ${String(s).padStart(2)}  ${'#'.repeat(Math.round((n / runs) * 60))} ${n}`);
});
const top = Object.entries(causes).sort((x, y) => y[1] - x[1]).slice(0, 12);
if (top.length) console.log('Causes of death:', top.map(([c, n]) => `${c} (${n})`).join(', '));
console.log(`Lamp snuffed by the man behind: in ${snuffedRuns} of ${runs} (${snuffs} times in all)`);
