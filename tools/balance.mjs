// Measures the difficulty curve with the bot: in what shape it reaches each stretch, where it
// dies, and what the man in the black slicker costs it.
//   node tools/balance.mjs 100                 → 100 crossings (seeds bal-0 … bal-99)
//   node tools/balance.mjs 100 --ignore-chase  → the same, with a bot that does not run from him
//   node tools/balance.mjs 100 --flee-at=4     → with a bot that runs only when he is 4 steps behind
import { Game } from '../src/game/game.js';
import { STALKED_STRETCHES, LAST_STRETCH } from '../src/data/biomes.js';
import { botTurn } from './botplayer.mjs';

const args = process.argv.slice(2);
const ignoreChase = args.includes('--ignore-chase');
const fleeAt = args.find((a) => a.startsWith('--flee-at='));
const pressedAt = fleeAt ? Number(fleeAt.slice('--flee-at='.length)) : undefined;
const runs = Number(args.find((a) => !a.startsWith('--'))) || 60;
const MAX_ACTIONS = 40000;
const policy = ignoreChase ? ', bot ignoring the man behind' : pressedAt !== undefined ? `, bot running when he is ${pressedAt} steps behind` : '';

const blank = () => ({
  n: 0, hp: 0, hpMax: 0, level: 0, lead: 0, salt: 0, oil: 0, poultices: 0, turns: 0, shots: 0, hurt: 0, deaths: 0,
  // The same stretch, split by whether he doubled back on it in that crossing.
  stalked: { n: 0, deaths: 0, turns: 0, came: 0, caught: 0 },
  free: { n: 0, deaths: 0, turns: 0 },
});
const rows = Array.from({ length: LAST_STRETCH + 1 }, blank);
const outcomes = {};
const causes = {};
const stalls = [];
let reached = 0;
let snuffedRuns = 0;
let snuffs = 0;
let turnsTotal = 0;
const started = performance.now();

for (let i = 0; i < runs; i++) {
  const seed = `bal-${i}`;
  const game = Game.create(seed);
  const memo = { ignoreChase, pressedAt };
  let stretch = 0;
  let mark = { turn: 0, shots: 0, hurt: 0, snuffed: 0 };
  let came = false;
  let actions = 0;
  const side = () => (game.chase.stalked.includes(stretch) ? rows[stretch].stalked : rows[stretch].free);
  const close = () => {
    if (!stretch) return;
    const r = rows[stretch];
    const spent = game.turn - mark.turn;
    r.turns += spent;
    r.shots += game.stats.shots - mark.shots;
    r.hurt += game.stats.damageTaken - mark.hurt;
    const half = side();
    half.turns += spent;
    if (half === r.stalked) {
      if (came) half.came++;
      half.caught += (game.stats.snuffed || 0) - mark.snuffed;
    }
  };
  for (;;) {
    if (game.stretch !== stretch) {
      close();
      stretch = game.stretch;
      came = false;
      mark = { turn: game.turn, shots: game.stats.shots, hurt: game.stats.damageTaken, snuffed: game.stats.snuffed || 0 };
      const p = game.player;
      const r = rows[stretch];
      r.n++;
      r.hp += p.hp;
      r.hpMax += p.hpMax;
      r.level += p.level;
      r.lead += p.lead + p.guns.reduce((s, g) => s + (g ? g.loaded : 0), 0);
      r.salt += p.salt;
      r.oil += p.oil + p.belt.oil * 200;
      r.poultices += p.belt.poultice;
      side().n++;
    }
    const s = game.stalker;
    if (s && s.mode === 'behind' && s.here) came = true;
    if (actions++ > MAX_ACTIONS || !botTurn(game, memo)) break;
  }
  close();
  const outcome = game.over ? game.over.type : actions > MAX_ACTIONS ? 'timeout' : 'stuck';
  outcomes[outcome] = (outcomes[outcome] || 0) + 1;
  reached += game.stretch;
  turnsTotal += game.turn;
  if (game.stats.snuffed) {
    snuffedRuns++;
    snuffs += game.stats.snuffed;
  }
  if (outcome === 'dead') {
    rows[game.stretch].deaths++;
    side().deaths++;
    causes[game.over.cause] = (causes[game.over.cause] || 0) + 1;
  }
  if (outcome === 'stuck' || outcome === 'timeout') {
    stalls.push(`${seed} (${outcome}, stretch ${game.stretch}, turn ${game.turn})`);
    console.log(`! ${outcome}: ${seed}, stretch ${game.stretch}`);
  }
}

const f = (v, n, w = 6) => (n ? (v / n).toFixed(0) : '-').padStart(w);
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');
const secs = ((performance.now() - started) / 1000).toFixed(1);

console.log(`${runs} crossings in ${secs} s (${Math.round(turnsTotal / runs)} turns on average)${policy}`);
console.log('\nstr  arrive  health   lvl   lead   salt    oil  pltc   turns  shots  hurt  deaths');
rows.forEach((r, s) => {
  if (!s || !r.n) return;
  console.log(
    `${String(s).padStart(3)}  ${String(r.n).padStart(6)}  ${f(r.hp, r.n, 3)}/${f(r.hpMax, r.n, 3)} ${f(r.level, r.n, 4)} ${f(r.lead, r.n)} ${f(r.salt, r.n)} ${f(r.oil, r.n)} ${(r.poultices / r.n).toFixed(1).padStart(5)} ${f(r.turns, r.n, 7)} ${f(r.shots, r.n)} ${f(r.hurt, r.n, 5)} ${String(r.deaths).padStart(6)}`,
  );
});

const won = outcomes.won || 0;
console.log('\nResults:', outcomes);
console.log(`Wins: ${won} of ${runs} (${pct(won, runs)})`);
console.log(`Stalls: ${stalls.length}${stalls.length ? `: ${stalls.join('; ')}` : ''}`);
console.log(`Average stretch reached: ${(reached / runs).toFixed(2)}`);
console.log('Deaths by cause:', Object.entries(causes).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([c, n]) => `${c} (${n})`).join(', '));
console.log('Deaths by stretch:', rows.map((r, s) => (s && r.n ? `${s}: ${r.deaths}` : null)).filter(Boolean).join(', '));

console.log('\nThe man in the black slicker');
console.log(`  lamp snuffed at least once: ${snuffedRuns} of ${runs} crossings (${pct(snuffedRuns, runs)})`);
console.log(`  times snuffed: ${snuffs} in all, ${(snuffs / runs).toFixed(2)} a crossing, ${snuffedRuns ? (snuffs / snuffedRuns).toFixed(2) : '-'} a crossing among those he caught`);
console.log('  stretch by stretch, with him behind and without (deaths / arrivals, turns spent):');
console.log('  str   behind: arrive  deaths   rate  turns  came in  caught  |  ahead: arrive  deaths   rate  turns');
const sum = { stalked: { n: 0, deaths: 0, turns: 0, came: 0, caught: 0 }, free: { n: 0, deaths: 0, turns: 0 } };
for (const s of STALKED_STRETCHES) {
  const { stalked: a, free: b } = rows[s];
  for (const k of Object.keys(sum.stalked)) sum.stalked[k] += a[k];
  for (const k of Object.keys(sum.free)) sum.free[k] += b[k];
  console.log(
    `  ${String(s).padStart(3)}  ${String(a.n).padStart(15)}  ${String(a.deaths).padStart(6)}  ${pct(a.deaths, a.n).padStart(5)} ${f(a.turns, a.n)}  ${String(a.came).padStart(7)}  ${String(a.caught).padStart(6)}  |  ${String(b.n).padStart(13)}  ${String(b.deaths).padStart(6)}  ${pct(b.deaths, b.n).padStart(5)} ${f(b.turns, b.n)}`,
  );
}
{
  const { stalked: a, free: b } = sum;
  console.log(
    `  all  ${String(a.n).padStart(15)}  ${String(a.deaths).padStart(6)}  ${pct(a.deaths, a.n).padStart(5)} ${f(a.turns, a.n)}  ${String(a.came).padStart(7)}  ${String(a.caught).padStart(6)}  |  ${String(b.n).padStart(13)}  ${String(b.deaths).padStart(6)}  ${pct(b.deaths, b.n).padStart(5)} ${f(b.turns, b.n)}`,
  );
}
