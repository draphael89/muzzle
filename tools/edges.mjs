// Figure and ground, measured in lit frames: how well does the edge of each body read against what is behind it?
//
//   node tools/edges.mjs <out.json> [--from 15] [--n 6] [--every 20] [--limit 900] [--foes 3] [--bot circuit] [--onash 1] [--foeash 1] [--control 1] [--dump <dir> [--dumpon burnt|green|burning] [--dumpfrom tick]]
//
// The same seeded fights as the gate (tools/gate.mjs: the Briar Hollow, a bot on the real input, the real renderer). Every --every
// ticks, for Bram and for each live enemy in view, three views of the same tick are read back: 'object' (which pixel is whose body),
// 'final' (what the player sees) and 'fx' (what the effects overlay draws over the world). For each body:
//   edge pairs   a pixel of the body and a 4-neighbour that is not the body
//   covered      the share of pairs whose body pixel is under an effect (flame, smoke, a blast): the edge is hidden, not weak
//   contrast     the OKLab distance between the two pixels of an uncovered pair, as shown in 'final'; the body's median
//   lost         the share of uncovered pairs under 0.08: an edge the eye does not find at a glance
//   ground       what the body stands on, from the sim's grid under its feet: 'burnt' (half or more of the cells ash), 'burning'
//                (three in ten alight), else 'green'
// --onash 1: a fight seldom stays on burnt ground (3 bodies in 246 in the first run), so once the grass has burnt, Bram is set down on
// ash every 60 ticks (his place only: the bot, the enemies and the renderer carry on) and the fight follows him there.
// Palette values do not decide this: the floor is lit, shaded, tinted by fire and covered by decals, and a body is flashed and blinked.
//
// --dump <dir>: up to three 96 px crops of Bram per seed on the named ground, enlarged 5x: as shown, and with each lost edge pixel in magenta.
// THE MARK (written before the first run): on burnt ground Bram's lost share is at most 5 points above his lost share on green, and
// his median contrast at least 0.9 of it; the same for enemies. A floor that fails it is louder than the figures on it.
// THE CONTROL: --control 1 paints every outside pixel of a pair the colour of its body pixel before measuring. Lost must then be 100 %
// for every body; if it is not, the measure cannot see a lost edge and the run fails.
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './headless.mjs';
import { encodePng } from '../src/art/tools/png.mjs';

const argv = process.argv.slice(2), flag = {}, pos = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) flag[a.slice(2)] = argv[++i]; else pos.push(a); }
const out = pos[0]; if (!out) { console.error('usage: node tools/edges.mjs <out.json> [--from 15] [--n 6] [--every 20] [--limit 900] [--foes 3] [--bot circuit] [--control 1]'); process.exit(2); }
const FROM = +(flag.from || 15), N = +(flag.n || 6), EVERY = +(flag.every || 20), LIMIT = +(flag.limit || 900), FOES = +(flag.foes || 3), BOT = flag.bot || 'circuit', CONTROL = flag.control === '1', ONASH = flag.onash === '1', DUMP = flag.dump || '', DUMPON = flag.dumpon || 'burnt';
export const LOST = 0.08, MARK = { lostPoints: 5, contrastRatio: 0.9 };

/** runs in the page: play the gate's fight and measure every body every o.every ticks */
const PAGE = async (o) => {
  const { BOTS, makeHuman } = await import('/tools/bots/index.mjs'); const { Rng } = await import('/src/core/rng.js');
  const G = window.__game; G.goto('hollow', { foes: 0, lesson: false });
  const S = G.scene, sim = S.sim, seed = G.app.seed, r = new Rng(seed, 'gate'), R = G.R, rows = [], dumps = [];
  const spots = r.shuffle([[352, 244], [430, 246], [450, 290], [396, 232], [330, 286], [404, 322], [468, 250], [310, 250]]).slice(0, o.foes);
  for (const [x, y] of spots) sim.spawn('surveyor', x + r.int(-6, 6), y + r.int(-6, 6));
  const H = makeHuman(seed, { name: o.bot }), st = { side: r.chance(0.5) ? 1 : -1, plan: {}, tried: {}, attempts: 0 }, bot = BOTS[o.bot];
  S.auto = (s) => bot(s, H, st);
  const read = (view) => { R.setView(view); G.app.draw(1); const z = R.readPixels(); R.setView('final'); return z; };
  const lin = (u) => { u /= 255; return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4); };
  const lab = (d, i, o3) => { const r0 = lin(d[i]), g0 = lin(d[i + 1]), b0 = lin(d[i + 2]); const l = Math.cbrt(0.4122214708 * r0 + 0.5363325363 * g0 + 0.0514459929 * b0), m = Math.cbrt(0.2119034982 * r0 + 0.6806995451 * g0 + 0.1073969566 * b0), s = Math.cbrt(0.0883024619 * r0 + 0.2817188376 * g0 + 0.6299787005 * b0);
    o3[0] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s; o3[1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s; o3[2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; };
  const A = [0, 0, 0], B = [0, 0, 0], g = sim.grid;
  const ground = (x, y) => { let n = 0, ash = 0, burn = 0; for (let dy = -6; dy <= 4; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { const cx = Math.floor((x + dx) / g.cell), cy = Math.floor((y + dy) / g.cell); if (cx < 0 || cy < 0 || cx >= g.cw || cy >= g.ch) continue; const s = g.state[cy * g.cw + cx]; n++; if (s === 2) ash++; else if (s >= 16) burn++; } return !n ? 'green' : burn / n >= 0.3 ? 'burning' : ash / n >= 0.5 ? 'burnt' : 'green'; };
  const key = (d, i) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
  for (let t = 0; t < o.limit; t++) {
    G.step(1); if (sim.over === 'dead' || sim.player.dead) break;
    if (o.onash && sim.tick >= 100 && sim.tick % 60 === 58) { // two ticks before a sample: he is set down, then the world steps
      const spots = []; for (let cy = 2; cy < g.ch - 2; cy += 2) for (let cx = 3; cx < g.cw - 3; cx += 2) { const x = (cx + 0.5) * g.cell, y = (cy + 0.5) * g.cell; let n = 0, ash = 0; for (let dy = -6; dy <= 4; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { n++; if (g.state[Math.floor((y + dy) / g.cell) * g.cw + Math.floor((x + dx) / g.cell)] === 2) ash++; } if (ash / n >= 0.8) spots.push([x, y]); }
      if (spots.length) { const q = spots[r.int(0, spots.length - 1)]; sim.player.x = q[0]; sim.player.y = q[1]; }
      /* --foeash 1: the enemies are set down on ash too (their places only), at least 40 px from him, so their edges are measured there */
      if (o.foeash && spots.length) for (const e of sim.enemies) { if (!e.alive || e.state === 'die') continue; for (let k = 0; k < 12; k++) { const q = spots[r.int(0, spots.length - 1)]; if (Math.hypot(q[0] - sim.player.x, q[1] - sim.player.y) < 40) continue; e.x = q[0]; e.y = q[1]; break; } }
    }
    if (sim.tick < 100 || sim.tick % o.every) continue;
    const obj = read('object'), fxv = read('fx'), fin = read('final'), w = fin.w, h = fin.h, cam = S.cam, O = obj.data, F = fin.data, X = fxv.data;
    const who = [{ kind: 'bram', x: sim.player.x, y: sim.player.y, up: 12, state: sim.player.state }];
    for (const e of sim.enemies) if (e.alive && e.state !== 'die') who.push({ kind: e.kind, x: e.x, y: e.y, up: 12, state: e.state });
    const floorKey = key(O, ((h >> 1) * w + 4) * 4);
    for (const a of who) {
      const sx = Math.round(a.x - cam.x), sy = Math.round(a.y - cam.y); if (sx < 30 || sy < 40 || sx > w - 30 || sy > h - 20) continue;
      // whose pixels: the commonest object colour in a small box on the body that is not the floor's
      const cnt = new Map(); for (let dy = -22; dy <= -2; dy++) for (let dx = -6; dx <= 6; dx++) { const k = key(O, ((sy + dy) * w + sx + dx) * 4); cnt.set(k, (cnt.get(k) || 0) + 1); }
      let id = -1, best = 0; for (const [k, c] of cnt) if (c > best) { best = c; id = k; } if (id < 0 || best < 30) continue;
      if (a.kind !== 'bram' && id === who[0].id) continue; a.id = id;
      let pairs = 0, covered = 0, lost = 0, px = 0; const ds = [];
      for (let y = Math.max(1, sy - 60); y < Math.min(h - 1, sy + 20); y++) for (let x = Math.max(1, sx - 40); x < Math.min(w - 1, sx + 40); x++) {
        const i = (y * w + x) * 4; if (key(O, i) !== id) continue; px++;
        for (let n = 0; n < 4; n++) { const j = ((y + (n === 2 ? 1 : n === 3 ? -1 : 0)) * w + x + (n === 0 ? 1 : n === 1 ? -1 : 0)) * 4; if (key(O, j) === id) continue; pairs++;
          if (X[i] | X[i + 1] | X[i + 2]) { covered++; continue; }
          lab(F, i, A); if (o.control) { B[0] = A[0]; B[1] = A[1]; B[2] = A[2]; } else lab(F, j, B); const d = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); ds.push(d); if (d < o.lost) lost++; }
      }
      if (pairs < 20) continue; ds.sort((p, q) => p - q);
      if (o.dump && a.kind === 'bram' && dumps.length < 3 && sim.tick >= o.dumpfrom && ground(a.x, a.y) === o.dump) { // a 96 px crop of 'final', and the same with every lost pair's body pixel marked
        const C = 96, x0 = Math.max(0, Math.min(w - C, sx - 48)), y0 = Math.max(0, Math.min(h - C, sy - 64)), plain = new Uint8Array(C * C * 4), mark = new Uint8Array(C * C * 4);
        for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = ((y0 + y) * w + x0 + x) * 4, k = (y * C + x) * 4; for (let c = 0; c < 4; c++) plain[k + c] = mark[k + c] = c === 3 ? 255 : F[i + c];
          if (key(O, i) !== id || (X[i] | X[i + 1] | X[i + 2])) continue;
          for (let n = 0; n < 4; n++) { const j = ((y0 + y + (n === 2 ? 1 : n === 3 ? -1 : 0)) * w + x0 + x + (n === 0 ? 1 : n === 1 ? -1 : 0)) * 4; if (key(O, j) === id) continue; lab(F, i, A); lab(F, j, B); if (Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) < o.lost) { mark[k] = 255; mark[k + 1] = 0; mark[k + 2] = 255; } } }
        const b64 = (u) => { let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b); };
        dumps.push({ tick: sim.tick, w: C, plain: b64(plain), mark: b64(mark) });
      }
      rows.push({ seed, tick: sim.tick, kind: a.kind, state: a.state, ground: ground(a.x, a.y), px, pairs, covered: covered / pairs, lost: ds.length ? lost / ds.length : 0, contrast: ds.length ? ds[ds.length >> 1] : 0, open: ds.length });
    }
  }
  return { seed, rows, dumps, end: sim.tick, dead: !!sim.player.dead };
};

const all = [], h = await launch();
try {
  for (let seed = FROM; seed < FROM + N; seed++) {
    const p = await h.open(`/index.html?seed=${seed}&paused=1&scene=hollow&mute=1`);
    try {
      await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
      const res = await p.eval(`(${PAGE.toString()})(${JSON.stringify({ every: EVERY, limit: LIMIT, foes: FOES, bot: BOT, lost: LOST, control: CONTROL, onash: ONASH, foeash: flag.foeash === '1', dump: DUMP ? DUMPON : '', dumpfrom: +(flag.dumpfrom || 0) })})`);
      if (DUMP) for (const d of res.dumps) for (const k of ['plain', 'mark']) { const src = Buffer.from(d[k], 'base64'), Z = 5, W = d.w * Z, px = new Uint8Array(W * W * 4); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = (((y / Z) | 0) * d.w + ((x / Z) | 0)) * 4, b = (y * W + x) * 4; px[b] = src[a]; px[b + 1] = src[a + 1]; px[b + 2] = src[a + 2]; px[b + 3] = 255; } fs.mkdirSync(DUMP, { recursive: true }); fs.writeFileSync(path.join(DUMP, `seed${seed}-t${d.tick}-${k}.png`), encodePng(W, W, px)); }
      if (p.errors.length) { console.log(`seed ${seed}: page errors: ${p.errors.slice(0, 2).join(' | ')}`); process.exitCode = 1; }
      all.push(...res.rows); console.log(`seed ${seed}: ${res.rows.length} bodies measured to tick ${res.end}${res.dead ? ' (Bram died)' : ''}`);
    } finally { await p.close(); }
  }
} finally { await h.close(); }

const med = (a) => { if (!a.length) return 0; const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; }, mean = (a) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0);
const table = {};
for (const who of ['bram', 'enemy']) for (const gr of ['green', 'burnt', 'burning']) {
  const R = all.filter((r) => (who === 'bram' ? r.kind === 'bram' : r.kind !== 'bram') && r.ground === gr && r.open >= 20);
  table[who + ' on ' + gr] = { n: R.length, contrast: +med(R.map((r) => r.contrast)).toFixed(3), lost: +(mean(R.map((r) => r.lost)) * 100).toFixed(1), covered: +(mean(all.filter((r) => (who === 'bram' ? r.kind === 'bram' : r.kind !== 'bram') && r.ground === gr).map((r) => r.covered)) * 100).toFixed(1) };
}
const verdict = [];
if (CONTROL) { const worst = Math.min(...all.filter((r) => r.open).map((r) => r.lost)); verdict.push(worst >= 0.999 ? 'ok   control: with every outside pixel painted as its body, every edge is lost' : `FAIL control: an edge survived the planted fault (lost ${(worst * 100).toFixed(0)} %)`); if (worst < 0.999) process.exitCode = 1; }
else for (const who of ['bram', 'enemy']) {
  const g0 = table[who + ' on green'], b = table[who + ' on burnt']; if (g0.n < 8 || b.n < 8) { verdict.push(`--   ${who}: too few bodies to judge (green ${g0.n}, burnt ${b.n})`); continue; }
  const ok = b.lost <= g0.lost + MARK.lostPoints && b.contrast >= g0.contrast * MARK.contrastRatio;
  verdict.push(`${ok ? 'ok  ' : 'FAIL'} ${who} on burnt ground: lost ${b.lost} % (green ${g0.lost} %, mark: within ${MARK.lostPoints} points), contrast ${b.contrast} (green ${g0.contrast}, mark: ${MARK.contrastRatio} of it)`); if (!ok) process.exitCode = 1;
}
fs.writeFileSync(out, JSON.stringify({ lost: LOST, mark: MARK, control: CONTROL, onash: ONASH, seeds: [FROM, FROM + N - 1], every: EVERY, table, verdict, rows: all }, null, 1));
for (const k of Object.keys(table)) console.log(k.padEnd(18), JSON.stringify(table[k]));
for (const v of verdict) console.log(v);
