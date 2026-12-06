// The gate's frames: seeded fights in the Briar Hollow, played by a bot through the real input, captured from the real renderer at the
// first tick a rule (written before any frame was seen) holds. Nothing is posed and no frame is chosen by eye.
//
//   node tools/gate.mjs <outdir> [--n 12] [--from 1] [--scale 3] [--limit 2400] [--foes 3] [--bot circuit]
//
// The rule (RULE below): Bram alive and inside the view; fire on screen; a hostile gold shot in flight 28-130 px from him; a live
// Surveyor in view. Seeds are tried in order; a seed that never meets the rule inside the limit is skipped and listed.
// Writes frame-01.png ... (the judge's files: no seed or tick in the name), frame-01-1x.png, and truth.json (what is where, for marking).
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './headless.mjs';
import { encodePng } from '../src/art/tools/png.mjs';

const argv = process.argv.slice(2), flag = {}, pos = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) flag[a.slice(2)] = argv[++i]; else pos.push(a); }
const out = pos[0]; if (!out) { console.error('usage: node tools/gate.mjs <outdir> [--n 12] [--from 1] [--scale 3] [--limit 2400] [--foes 3] [--bot circuit]'); process.exit(2); }
const N = +(flag.n || 12), FROM = +(flag.from || 1), K = +(flag.scale || 3), LIMIT = +(flag.limit || 2400), FOES = +(flag.foes || 3), BOT = flag.bot || 'circuit';
export const RULE = { after: 90, margin: 24, burnInView: 6, goldNear: 28, goldFar: 130, shotMargin: 12 };

/** runs in the page: play until the rule holds, return the facts of that tick (or null) */
const PAGE = async (o) => {
  const { BOTS, makeHuman } = await import('/tools/bots/index.mjs'); const { Rng } = await import('/src/core/rng.js');
  const G = window.__game; G.goto('hollow', { foes: 0 });
  const S = G.scene, sim = S.sim, seed = G.app.seed, r = new Rng(seed, 'gate'), RU = o.rule;
  // Surveyors stand around the dry grass, where the seed puts them
  const spots = r.shuffle([[352, 244], [430, 246], [450, 290], [396, 232], [330, 286], [404, 322], [468, 250], [310, 250]]).slice(0, o.foes);
  for (const [x, y] of spots) sim.spawn('surveyor', x + r.int(-6, 6), y + r.int(-6, 6));
  const H = makeHuman(seed, { name: o.bot }), st = { side: r.chance(0.5) ? 1 : -1, plan: {}, tried: {}, attempts: 0 }, bot = BOTS[o.bot];
  S.auto = (s) => bot(s, H, st);
  const CS = 4, g = sim.grid;
  for (let t = 0; t < o.limit; t++) {
    G.step(1); if (sim.over === 'dead' || sim.player.dead) return { seed, why: 'bram died at tick ' + sim.tick };
    if (sim.tick < RU.after || !g.burning) continue;
    const v = G.R.size, cam = S.cam, p = sim.player, bx = p.x - cam.x, by = p.y - 12 - cam.y;
    if (bx < RU.margin || by < RU.margin || bx > v.w - RU.margin || by > v.h - RU.margin) continue;
    let gold = null; for (const s of sim.shots) { if (!s.alive || s.friendly || s.kind !== 'gold') continue; const sx = s.x - cam.x, sy = s.y - cam.y, d = Math.hypot(s.x - p.x, s.y - (p.y - 12)); if (sx < RU.shotMargin || sy < RU.shotMargin || sx > v.w - RU.shotMargin || sy > v.h - RU.shotMargin || d < RU.goldNear || d > RU.goldFar) continue; gold = { x: sx, y: sy, d }; break; }
    if (!gold) continue;
    let burn = 0; const c0 = Math.max(0, Math.floor(cam.x / CS)), c1 = Math.min(g.cw - 1, Math.floor((cam.x + v.w) / CS)), r0 = Math.max(0, Math.floor(cam.y / CS)), r1 = Math.min(g.ch - 1, Math.floor((cam.y + v.h) / CS));
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) if (g.state[cy * g.cw + cx] >= 16) burn++;
    if (burn < RU.burnInView) continue;
    const foes = []; for (const e of sim.enemies) { if (!e.alive || e.kind !== 'surveyor' || e.state === 'die') continue; const ex = e.x - cam.x, ey = e.y - cam.y; if (ex > 8 && ey > 8 && ex < v.w - 8 && ey < v.h - 8) foes.push({ x: Math.round(ex), y: Math.round(ey - 14), state: e.state }); }
    if (!foes.length) continue;
    const hard = []; for (const s of sim.shots) if (s.alive && !s.friendly && s.kind === 'hard') { const sx = s.x - cam.x, sy = s.y - cam.y; if (sx > 0 && sy > 0 && sx < v.w && sy < v.h) hard.push({ x: Math.round(sx), y: Math.round(sy) }); }
    const px = G.pixels('final');
    return { seed, tick: sim.tick, view: { w: v.w, h: v.h }, bram: { x: Math.round(bx), y: Math.round(by), state: p.state, hp: p.hp }, gold: { x: Math.round(gold.x), y: Math.round(gold.y), d: Math.round(gold.d) }, hard, foes, burning: burn, errors: (window.__errors || []).slice(0, 5), px };
  }
  return { seed, why: 'the rule never held in ' + o.limit + ' ticks' };
};

function png(px, file, k) {
  const src = Buffer.from(px.b64, 'base64'), W = px.w * k, Hh = px.h * k, o = new Uint8Array(W * Hh * 4);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const s = (((y / k) | 0) * px.w + ((x / k) | 0)) * 4, d = (y * W + x) * 4; o[d] = src[s]; o[d + 1] = src[s + 1]; o[d + 2] = src[s + 2]; o[d + 3] = 255; }
  fs.writeFileSync(file, encodePng(W, Hh, o));
}

fs.mkdirSync(out, { recursive: true });
const truth = { rule: RULE, bot: BOT, foes: FOES, scale: K, frames: [], skipped: [] };
const h = await launch();
try {
  for (let seed = FROM; truth.frames.length < N && seed < FROM + N * 6; seed++) {
    const p = await h.open(`/index.html?seed=${seed}&paused=1&scene=hollow&mute=1`);
    try {
      await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
      const res = await p.eval(`(${PAGE.toString()})(${JSON.stringify({ rule: RULE, limit: LIMIT, foes: FOES, bot: BOT })})`);
      const bad = [...p.errors, ...p.warnings];
      if (!res || res.why) { truth.skipped.push({ seed, why: res ? res.why : 'no result' }); console.log(`seed ${seed}: skipped (${res ? res.why : 'no result'})`); continue; }
      const i = truth.frames.length + 1, name = `frame-${String(i).padStart(2, '0')}`; const { px, ...facts } = res;
      png(px, path.join(out, name + '.png'), K); png(px, path.join(out, name + '-1x.png'), 1);
      truth.frames.push({ file: name + '.png', ...facts, problems: bad.slice(0, 5) });
      console.log(`${name}: seed ${seed} tick ${facts.tick} bram ${facts.bram.x},${facts.bram.y} gold ${facts.gold.x},${facts.gold.y} burning ${facts.burning} foes ${facts.foes.length}${bad.length ? '  PROBLEMS ' + bad.length : ''}`);
    } finally { await p.close(); }
  }
} finally { await h.close(); }
fs.writeFileSync(path.join(out, 'truth.json'), JSON.stringify(truth, null, 1));
console.log(`${truth.frames.length} frames in ${out}; skipped seeds: ${truth.skipped.map((s) => s.seed).join(', ') || 'none'}`);
if (truth.frames.length < N) process.exitCode = 1;
