// The grey-box combat proof: seeded fights per bot against the dummy and 1, 2, 3 Surveyors, answering the six questions at the end of
// docs/design/combat.md with numbers and 95% intervals.
//   node tools/proof-combat.mjs [--n 200] [--seeds tune|held] [--content file.json] [--json out.json] [--only q1,q3]
//   node tools/proof-combat.mjs --perf                      step-time p50/p95/p99 for a three-Surveyor fight with fire on the floor
//   node tools/proof-combat.mjs --strip out.png --seed N --bot circuit [--foes 3]   a film strip of one fight
import fs from 'node:fs';
import { playFight, BOTS } from './bots/index.mjs';
import { Rng } from '../src/core/rng.js';
import { Img } from '../src/art/tools/png.mjs';
import { CS } from '../src/game/grid.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const has = (k) => process.argv.includes('--' + k);
const N = +arg('n', 200), SEEDS = arg('seeds', 'tune'), BASE = SEEDS === 'held' ? 500000 : 1000, ONLY = arg('only', null);
const CONTENT = arg('content', null) ? JSON.parse(fs.readFileSync(arg('content'), 'utf8')) : undefined;
const seedsFor = (salt) => Array.from({ length: N }, (_, i) => BASE + i * 13 + salt);

// --- statistics ---
const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
function ci(a) { const m = mean(a), n = a.length; if (n < 2) return [m, m, m]; const sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1)); const h = 1.96 * sd / Math.sqrt(n); return [m, m - h, m + h]; }
function wilson(k, n) { if (!n) return [0, 0, 0]; const p = k / n, z = 1.96, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; return [p, c - h, c + h]; }
/** ratio of two means with a seeded bootstrap interval */
function ratioCI(a, b, reps = 2000) {
  const r = new Rng(7, 'boot'), out = [];
  for (let k = 0; k < reps; k++) { let sa = 0, sb = 0; for (let i = 0; i < a.length; i++) sa += a[r.int(0, a.length - 1)]; for (let i = 0; i < b.length; i++) sb += b[r.int(0, b.length - 1)]; out.push((sa / a.length) / (sb / b.length)); }
  out.sort((x, y) => x - y); return [mean(a) / mean(b), out[Math.floor(reps * 0.025)], out[Math.floor(reps * 0.975)]];
}
/** pooled rate (sum num / sum den) with a bootstrap interval over fights */
function rateCI(num, den, reps = 2000) {
  const r = new Rng(9, 'boot'), out = [], n = num.length;
  for (let k = 0; k < reps; k++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const j = r.int(0, n - 1); a += num[j]; b += den[j]; } out.push(a / (b || 1)); }
  out.sort((x, y) => x - y); const s = num.reduce((x, y) => x + y, 0) / (den.reduce((x, y) => x + y, 0) || 1); return [s, out[Math.floor(reps * 0.025)], out[Math.floor(reps * 0.975)]];
}
const f = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '-');
const fci = (c, d = 2) => `${f(c[0], d)} [${f(c[1], d)}, ${f(c[2], d)}]`;
const pct = (c) => `${(c[0] * 100).toFixed(0)}% [${(c[1] * 100).toFixed(0)}, ${(c[2] * 100).toFixed(0)}]`;
const pad = (s, n) => (String(s) + ' '.repeat(n)).slice(0, n);
const strip = (r) => { const { sim, trace, ...rest } = r; return rest; };

function runSet(bot, foes, extra = {}) {
  const out = []; const seeds = seedsFor(foes * 101 + Object.keys(BOTS).indexOf(bot) * 7);
  for (const seed of seeds) out.push(strip(playFight({ seed, bot, foes, ticks: foes ? 5400 : 1200, content: CONTENT, ...extra })));
  return out;
}

// --- perf ---
if (has('perf')) {
  const { lightDisc } = await import('../src/game/grid.js');
  const times = []; let fights = 0;
  for (let s = 0; s < 40; s++) { // three Surveyors, fire set on both grass patches at tick 1, the circuit bot fighting through it; first 5 fights warm the JIT
    playFight({ seed: 9000 + s, bot: 'circuit', foes: 3, ticks: 1800, content: { ...(CONTENT || {}), bram: { hp: 999 }, surveyor: { hp: 100000 } }, time: s < 5 ? null : times,
      tamper: (q) => { if (q.tick === 0) { lightDisc(q, 232, 80, 40); lightDisc(q, 392, 216, 50); } } });
    fights++;
  }
  times.sort((a, b) => a - b); const q = (p) => times[Math.floor(times.length * p)] / 1000;
  console.log(`step time over ${times.length} steps (${fights} fights, three Surveyors that cannot die, 30 s each, fire lit on both patches): p50 ${q(0.5).toFixed(1)} us, p95 ${q(0.95).toFixed(1)} us, p99 ${q(0.99).toFixed(1)} us, max ${(times[times.length - 1] / 1000).toFixed(1)} us`);
  process.exit(0);
}

// --- film strip ---
if (arg('strip', null)) {
  const out = arg('strip'), seed = +arg('seed', 1), bot = arg('bot', 'circuit'), foes = +arg('foes', 3), every = 6, per = 12, k = 2; // half scale
  const frames = [];
  const r = playFight({ seed, bot, foes, ticks: +arg('ticks', 5400), content: CONTENT, strip: (sim) => { if (sim.tick % every === 0) frames.push(snap(sim)); } });
  const W = r.sim.room.w / k, Hh = r.sim.room.h / k, rows = Math.ceil(frames.length / per), img = new Img(per * (W + 2), rows * (Hh + 2), [20, 20, 24]);
  frames.forEach((fr, i) => drawFrame(img, fr, (i % per) * (W + 2), Math.floor(i / per) * (Hh + 2), k, r.sim.room));
  img.save(out);
  console.log(`${out}: ${frames.length} panels, one every ${every} ticks; ${bot} vs ${foes || 'dummy'}, seed ${seed}: ${r.cleared ? 'cleared' : r.dead ? 'died' : 'timeout'} in ${f(r.secs, 1)} s, ${r.hitsTaken} hits taken, ${r.parryOk}/${r.parryAttempts} parries, chain max ${r.chainMax}`);
  process.exit(0);
}
function snap(sim) {
  const p = sim.player;
  return { tick: sim.tick, p: { x: p.x, y: p.y, aim: p.aim, hp: p.hp, swing: p.swing ? { a: p.swing.angle, r: p.swing.reach, h: p.swing.half, ph: p.swing.phase } : null, roll: p.state === 'roll', immune: p.immune > 0 },
    e: sim.enemies.filter((e) => e.alive).map((e) => ({ x: e.x, y: e.y, lift: e.lift, powder: e.powder, state: e.state, kind: e.kind, aimX: e.aimX, aimY: e.aimY, flash: e.flash })),
    s: sim.shots.filter((s) => s.alive).map((s) => ({ x: s.x, y: s.y, kind: s.kind })), z: sim.zones.filter((z) => z.alive).map((z) => ({ x: z.x, y: z.y, r: z.r })),
    g: sim.grid.state.slice() };
}
function disc(img, cx, cy, r, c, hollow) { for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) { const d = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2; if (d <= r * r && (!hollow || d >= (r - 1) * (r - 1))) img.rect(x, y, 1, 1, c); } }
function line(img, x0, y0, x1, y1, c) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1; for (let i = 0; i <= n; i++) img.rect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1, c); }
function drawFrame(img, fr, ox, oy, k, room) {
  const T = 16;
  for (let ty = 0; ty < room.th; ty++) for (let tx = 0; tx < room.tw; tx++) { const v = room.solid[ty * room.tw + tx]; const c = v === 1 ? [40, 52, 40] : v === 2 ? [96, 80, 60] : v === 3 ? [60, 90, 140] : [118, 140, 96]; img.rect(ox + tx * T / k, oy + ty * T / k, T / k, T / k, c); }
  const cw = room.cw; for (let i = 0; i < fr.g.length; i++) { const m = room.mat[i], s = fr.g[i]; let c = null; if (s >= CS.BURN) c = [240, 130, 30]; else if (s === CS.ASH) c = [70, 70, 70]; else if (s === CS.CUT) c = [200, 210, 160]; else if (m === 1) c = [150, 150, 70]; else if (m === 2) c = [130, 110, 80]; if (c) img.rect(ox + (i % cw) * 2, oy + Math.floor(i / cw) * 2, 2, 2, c); }
  for (const z of fr.z) disc(img, ox + z.x / k, oy + z.y / k, z.r / k, [225, 228, 235], true);
  for (const e of fr.e) {
    const x = ox + e.x / k, y = oy + (e.y - e.lift) / k, c = e.kind === 'dummy' ? [150, 120, 90] : e.state === 'die' ? [60, 90, 90] : e.state === 'stun' ? [120, 200, 200] : e.flash ? [240, 255, 255] : [30, 150, 140];
    img.rect(Math.round(x - 3), Math.round(y - 3), 7, 7, c);
    for (let j = 0; j < e.powder; j++) img.rect(Math.round(x - 3 + j * 3), Math.round(y - 6), 2, 2, [235, 235, 245]);
    if (e.state === 'aim') line(img, x, y, ox + e.aimX / k, oy + e.aimY / k, [255, 40, 150]);
  }
  for (const s of fr.s) { const c = s.kind === 'hard' ? [255, 40, 140] : s.kind === 'gold' ? [255, 205, 40] : s.kind === 'slug' ? [255, 240, 120] : s.kind === 'mote' ? [255, 220, 120] : [40, 30, 30]; disc(img, ox + s.x / k, oy + s.y / k, s.kind === 'pellet' ? 0.6 : 1.4, c); }
  const p = fr.p, px = ox + p.x / k, py = oy + (p.y - 10) / k;
  if (p.swing) for (let a = -p.swing.h; a <= p.swing.h; a += 0.08) img.rect(Math.round(px + Math.cos(p.swing.a + a) * p.swing.r / k), Math.round(py + Math.sin(p.swing.a + a) * p.swing.r / k), 1, 1, p.swing.ph === 'active' ? [255, 255, 255] : [160, 160, 160]);
  disc(img, px, py, 2.5, p.roll ? [90, 60, 140] : p.immune ? [120, 40, 40] : [25, 20, 30]);
  line(img, px, py, px + Math.cos(p.aim) * 6, py + Math.sin(p.aim) * 6, [255, 255, 255]);
  for (let j = 0; j < p.hp; j++) img.rect(ox + 2 + j * 3, oy + 2, 2, 2, [220, 40, 40]);
}

// =====================================================================================================================
const t0 = Date.now(), bots = Object.keys(BOTS), R = {};
const want = (q) => !ONLY || ONLY.split(',').includes(q);
console.log(`MUZZLE grey-box proof: ${N} fights per bot per set, ${SEEDS} seeds (base ${BASE})${CONTENT ? ', content override' : ''}\n`);
for (const b of bots) for (const foes of [0, 1, 2, 3]) R[b + foes] = runSet(b, foes);

// Q1: damage per second on the dummy and time to kill one Surveyor
const dps = (b) => R[b + 0].map((r) => r.dummyDps);
console.log('Q1  prime-then-spark vs the single tools (dummy, 20 s; one Surveyor)');
console.log('    ' + pad('bot', 12) + pad('dummy DPS', 26) + pad('kill one Surveyor (s)', 26) + 'damage by source on the dummy (share)');
for (const b of bots) {
  const kill = R[b + 1].filter((r) => r.firstKill).map((r) => r.firstKill / 60), by = {}; let tot = 0; for (const r of R[b + 0]) for (const [k, v] of Object.entries(r.dmgBy)) { by[k] = (by[k] || 0) + v; tot += v; }
  console.log('    ' + pad(b, 12) + pad(fci(ci(dps(b)), 1), 26) + pad(fci(ci(kill), 2) + ` n=${kill.length}`, 26) + Object.entries(by).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${(v / tot * 100).toFixed(0)}%`).join(', '));
}
const better = mean(dps('melee_only')) >= mean(dps('ranged_only')) ? 'melee_only' : 'ranged_only', q1 = ratioCI(dps('circuit'), dps(better));
console.log(`    circuit / ${better} = ${fci(q1)}   band 1.6-3.0: ${q1[1] >= 1.6 && q1[2] <= 3 ? 'INSIDE' : q1[0] >= 1.6 && q1[0] <= 3 ? 'INSIDE (point), interval crosses' : 'OUTSIDE'}`);
const qm = ratioCI(dps('masher'), dps(better)); console.log(`    masher / ${better} = ${fci(qm)}`);
R.q1 = { ratio: q1, masher: qm };

// Q2 and Q6: clear rate, hits taken per minute
console.log('\nQ2/Q6  clear rate and hits taken per minute');
console.log('    ' + pad('bot', 12) + [1, 2, 3].map((n) => pad(`clear vs ${n}`, 20) + pad(`hits/min vs ${n}`, 22)).join('') + 'time to clear 3 (s)');
for (const b of bots) {
  const cells = [1, 2, 3].map((n) => { const a = R[b + n]; return pad(pct(wilson(a.filter((r) => r.cleared).length, a.length)), 20) + pad(fci(rateCI(a.map((r) => r.hitsTaken), a.map((r) => r.secs / 60)), 1), 22); });
  const t3 = R[b + 3].filter((r) => r.cleared).map((r) => r.secs);
  console.log('    ' + pad(b, 12) + cells.join('') + fci(ci(t3), 1));
}
for (const b of bots) { const by = {}, stt = {}; for (const r of R[b + 3]) { for (const [k, v] of Object.entries(r.hurtBy)) by[k] = (by[k] || 0) + v; for (const [k, v] of Object.entries(r.hurtState)) stt[k] = (stt[k] || 0) + v; } console.log(`    ${pad(b, 12)} hurt by (vs three): ${JSON.stringify(by)}  while: ${JSON.stringify(stt)}`); }
const hm = rateCI(R.masher3.map((r) => r.hitsTaken), R.masher3.map((r) => r.secs / 60)), hr = rateCI(R.reader3.map((r) => r.hitsTaken), R.reader3.map((r) => r.secs / 60));
console.log(`    Q6 vs three: masher ${fci(hm, 1)} (band 4-8), reader ${fci(hr, 1)} (band < 1.5)`);
const m3 = wilson(R.melee_only3.filter((r) => r.cleared).length, N), r3 = wilson(R.ranged_only3.filter((r) => r.cleared).length, N);
console.log(`    Q2 melee only clears three: ${pct(m3)}; ranged only clears three: ${pct(r3)}; ranged only, ticks below one shell vs three: ${pct([mean(R.ranged_only3.map((r) => r.shellAt0)), 0, 0]).split(' ')[0]}`);

// Q3: parry
if (want('q3') || !ONLY) {
  console.log('\nQ3  parry: attempts and success vs reaction delay (reader vs the pitcher drill and vs three Surveyors)');
  { // the press tolerance the numbers allow: the orb sits inside the parry reach from reach+pad down to the hurt circle
    const S = (CONTENT && CONTENT.hedge_cleaver && CONTENT.hedge_cleaver.parry) || {}, D = { reachPad: 6, windTicks: 2, ...S }, v = (CONTENT && CONTENT.surveyor && CONTENT.surveyor.orbs && CONTENT.surveyor.orbs.speed) || 1.7, dwell = (30 + D.reachPad - 8) / v, win = D.windTicks + 5;
    console.log(`    press tolerance: orb dwell in reach ${dwell.toFixed(1)} ticks + window ${win} ticks -> about ${(dwell + win - 1).toFixed(0)} ticks (+-${((dwell + win - 1) / 2 * 16.7).toFixed(0)} ms)`);
  }
  for (const jitter of [0, 3, 8]) {
    console.log(`    motor jitter sd ${jitter} ticks`);
    console.log('    ' + pad('delay', 8) + pad('drill: attempts', 18) + pad('drill: success', 22) + pad('3 Surveyors: attempts', 24) + 'success');
    for (let d = 6; d <= 20; d += 2) {
      const drill = seedsFor(77 + d).slice(0, Math.max(20, N / 4)).map((seed) => strip(playFight({ seed, bot: 'reader', foes: 0, pitch: true, ticks: 2400, delay: d, spread: 0, jitter, content: CONTENT })));
      const fight = seedsFor(91 + d).slice(0, Math.max(20, N / 4)).map((seed) => strip(playFight({ seed, bot: 'reader', foes: 3, ticks: 5400, delay: d, spread: 0, jitter, content: CONTENT })));
      const da = drill.reduce((s, r) => s + r.parryAttempts, 0), dk = drill.reduce((s, r) => s + r.parryOk, 0), fa = fight.reduce((s, r) => s + r.parryAttempts, 0), fk = fight.reduce((s, r) => s + r.parryOk, 0);
      console.log('    ' + pad(d, 8) + pad(da, 18) + pad(pct(wilson(dk, da)), 22) + pad(fa, 24) + pct(wilson(fk, fa)));
    }
  }
  const all = R.circuit3.concat(R.reader3), a = all.reduce((s, r) => s + r.parryAttempts, 0), k = all.reduce((s, r) => s + r.parryOk, 0);
  console.log(`    at the default delay 12 +- 4 (circuit and reader vs three): ${k}/${a} = ${pct(wilson(k, a))}   band 60-85%`);
}

// Q4: shells
console.log('\nQ4  shell economy (circuit): share of ticks by shells held, and runs below one shell longer than 4 s');
for (const [label, set] of [['dummy 20 s', R.circuit0], ['vs three', R.circuit3]]) {
  const hist = new Array(13).fill(0); let tk = 0; for (const r of set) { r.shellHist.forEach((v, i) => (hist[i] += v)); tk += r.ticks; }
  const by = [0, 1, 2, 3, 4].map((s) => hist.slice(s * 3, s * 3 + 3).reduce((x, y) => x + y, 0) / tk);
  const at0 = ci(set.map((r) => r.shellAt0)), atMax = ci(set.map((r) => r.shellAtMax)), long = set.reduce((s, r) => s + r.over4s, 0), mins = set.reduce((s, r) => s + r.secs, 0) / 60;
  console.log(`    ${pad(label, 12)} 0: ${(by[0] * 100).toFixed(0)}%  1: ${(by[1] * 100).toFixed(0)}%  2: ${(by[2] * 100).toFixed(0)}%  3: ${(by[3] * 100).toFixed(0)}%  4 (full): ${(by[4] * 100).toFixed(0)}%   ` +
    `below one ${fci(at0)}, full ${fci(atMax)}, >4 s runs below one: ${long} in ${mins.toFixed(0)} min`);
}
{ // over time: the dummy fights, by 5-second slice
  const slices = [0, 1, 2, 3].map(() => ({ z: 0, m: 0, n: 0 }));
  // re-run a few dummy fights with a per-tick probe for the time profile
  for (const seed of seedsFor(5).slice(0, 40)) { playFight({ seed, bot: 'circuit', foes: 0, ticks: 1200, content: CONTENT, strip: (sim) => { const s = slices[Math.min(3, Math.floor((sim.tick - 1) / 300))]; s.n++; if (sim.player.ammo < 3) s.z++; if (sim.player.ammo === 12) s.m++; } }); }
  console.log('    over time on the dummy (5 s slices): ' + slices.map((s, i) => `${i * 5}-${i * 5 + 5}s below one ${(s.z / s.n * 100).toFixed(0)}% full ${(s.m / s.n * 100).toFixed(0)}%`).join('; '));
}

// Q5: chains
console.log('\nQ5  chains (all bots, all fights)');
{
  const by = []; let longest = 0, maxTick = 0, over = 0, cap = 0, drop = 0, blasts = 0;
  for (const k of Object.keys(R)) if (Array.isArray(R[k])) for (const r of R[k]) { r.chainLen.forEach((v, i) => { if (v) by[i] = (by[i] || 0) + v; }); longest = Math.max(longest, r.chainMax); maxTick = Math.max(maxTick, r.maxBlastsTick); over += r.overBlastTicks; cap += r.fireCapTicks; drop += r.blastDrop; blasts += r.blasts; }
  console.log(`    blasts by depth: ${by.map((v, i) => (v ? `d${i} ${v}` : '')).filter(Boolean).join(', ')}; deepest ${longest}; most blasts in one tick ${maxTick}; total blasts ${blasts}`);
  console.log(`    ticks over 64 blasts: ${over}; blasts dropped by the cap: ${drop}; ticks the fire queue hit its cap: ${cap}`);
  R.q5 = { by, longest, maxTick, over, cap };
}
// fairness
{ let u = 0, t = 0; for (const k of Object.keys(R)) if (Array.isArray(R[k])) for (const r of R[k]) { u += r.unfair; t += r.trapped; } console.log(`\nfairness: unfair ${u}, trapped ${t} (both must be 0)`); }
console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (arg('json', null)) fs.writeFileSync(arg('json'), JSON.stringify(R, null, 0));
