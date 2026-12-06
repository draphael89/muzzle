// Checks for the foes' art modules. Node only, no DOM.   node src/art/enemies/check.mjs
// For each module: every clip, cel and facing 0..7 bakes without throwing; baking twice (fresh module instances) gives identical bytes;
// for the Surveyor: colours <= 16, lone pixels < 2.5 % (thin-bone allowance: up to 4 % on cels where all three legs show),
// brass <= a third of opaque pixels, danger only in aim cels 2 and 3, nothing above L .78, fade-into-ground <= 10 % on all three grounds
// in every authored view of every cel. Planted faults (a danger pixel in idle, a white pixel, a brass flood) must each make a check fail.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lint } from '../buf.js';
import { R, RAMP_LCH } from '../palette.js';
import { flatten, groundLoss } from '../tools/sheet.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const MODS = { surveyor: 'surveyor/index.js', dummy: 'dummy.js', pitcher: 'pitcher.js' };
const fresh = (rel, n) => import(pathToFileURL(path.join(here, rel)).href + `?bake=${n}`);
let failed = 0; const fail = (m) => { failed++; console.log('FAIL', m); };

function hashAll(M) {
  const h = createHash('sha1');
  for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 8; f++) {
    for (const b of [...M.frame(c, i, f), ...(M.shadow ? [M.shadow(c, i, f)] : [])]) { h.update(b.ramp); h.update(b.step); h.update(b.n); h.update(b.em); h.update(Int32Array.of(b.w, b.h, b.ox, b.oy)); }
    h.update(JSON.stringify(M.sockets(c, i, f)));
  }
  return h.digest('hex');
}
/** the colour gates for one baked buffer; returns a list of problems */
export function colourGates(b, { dangerOk = false, brassMax = 1 / 3, lmax = 0.78 } = {}) {
  const out = []; let px = 0, brass = 0, danger = 0, hi = 0;
  for (let i = 0; i < b.ramp.length; i++) {
    const r = b.ramp[i]; if (!r) continue; px++;
    if (r === R.brass) brass++; if (r === R.danger) danger++; if (RAMP_LCH[r][b.step[i]][0] > lmax + 1e-9) hi++;
  }
  if (!dangerOk && danger) out.push(`danger ${danger} px`); if (hi) out.push(`${hi} px above L ${lmax}`);
  if (brass / (px || 1) > brassMax) out.push(`brass ${(100 * brass / px).toFixed(1)} % > ${(100 * brassMax).toFixed(0)} %`);
  return { out, px, brass, danger };
}

// ---- planted faults: each must trip a gate, or the gates prove nothing ------------------------------------------------------------
{
  const S = await fresh(MODS.surveyor, 'plant');
  const plant = (fn) => { const b = flatten(S.frame('idle', 0, 0)).clone(); fn(b); return colourGates(b).out.length > 0; };
  const firstPx = (b) => b.ramp.findIndex((r) => r);
  if (!plant((b) => { b.ramp[firstPx(b)] = R.danger; b.step[firstPx(b)] = 4; })) fail('planted danger pixel not caught');
  if (!plant((b) => { b.ramp[firstPx(b)] = R.blaze; b.step[firstPx(b)] = 7; })) fail('planted white pixel not caught');
  if (!plant((b) => { for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i]) b.ramp[i] = R.brass; })) fail('planted brass flood not caught');
  // a figure painted in the floor's own colour must fail the fade gate
  { const b = flatten(S.frame('idle', 0, 0)).clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i]) { b.ramp[i] = R.turf; b.step[i] = 4; }
    if (!(groundLoss(b).floor > 10)) fail('planted floor-coloured figure not caught by the fade gate'); }
  let threw = false; try { S.frame('idle', 9, 0); } catch { threw = true; } if (!threw) fail('a cel past the end did not throw');
}

for (const [name, rel] of Object.entries(MODS)) {
  let M; try { M = await fresh(rel, 1); } catch (e) { fail(`${name}: import ${e.message}`); continue; }
  let n = 0; try { for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 8; f++) { const l = M.frame(c, i, f); if (!l.length) throw new Error(`${c}:${i}:${f} empty`); if (M.shadow) M.shadow(c, i, f); M.sockets(c, i, f); n++; } }
  catch (e) { fail(`${name}: frame ${e.message}`); continue; }
  const h1 = hashAll(M), h2 = hashAll(await fresh(rel, 2));
  if (h1 !== h2) fail(`${name}: two bakes differ`);
  console.log(`${name}: ${n} frames baked, two bakes ${h1 === h2 ? 'identical' : 'DIFFER'} (${h1.slice(0, 12)})`);
  if (name !== 'surveyor') {
    let worst = { orphan: 0, loss: 0, cols: 0 };
    for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) {
      const b = flatten(M.frame(c, i, 0)), L = lint(b), g = groundLoss(b), cg = colourGates(b, { brassMax: 1 });
      if (cg.out.length) fail(`${name} ${c}:${i}: ${cg.out.join(', ')}`);
      worst = { orphan: Math.max(worst.orphan, L.orphanPct), loss: Math.max(worst.loss, g.floor, g.dark, g.light), cols: Math.max(worst.cols, L.colours) };
    }
    console.log(`${name}: worst colours ${worst.cols}, lone px ${worst.orphan} %, fade-into-ground ${worst.loss} %`);
    if (worst.loss > 10) fail(`${name}: fades into a ground`);
    continue;
  }
  // ---- the Surveyor's gates, every cel of every authored view ----
  const worst = { cols: 0, orphan: 0, orphanStand: 0, spur: 0, brass: 0, loss: 0, lossAt: '' }; let dangerCels = [];
  for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 5; f++) {
    const b = flatten(M.frame(c, i, f)), L = lint(b), g = groundLoss(b);
    const dangerOk = c === 'aim' && i >= 2, cg = colourGates(b, { dangerOk });
    if (cg.out.length) fail(`surveyor ${c}:${i}:${f}: ${cg.out.join(', ')}`);
    if (cg.danger) dangerCels.push(`${c}:${i}:${f}`);
    const standing = c !== 'die' || i === 0;
    worst.cols = Math.max(worst.cols, L.colours); worst.spur = Math.max(worst.spur, L.spurPct); worst.brass = Math.max(worst.brass, cg.brass / cg.px);
    if (standing) worst.orphanStand = Math.max(worst.orphanStand, L.orphanPct); else worst.orphan = Math.max(worst.orphan, L.orphanPct);
    const lmax = Math.max(g.floor, g.dark, g.light); if (lmax > worst.loss) { worst.loss = lmax; worst.lossAt = `${c}:${i}:${f}`; }
    if (L.colours > 16) fail(`surveyor ${c}:${i}:${f}: ${L.colours} colours`);
    if (standing && L.orphanPct >= 4) fail(`surveyor ${c}:${i}:${f}: lone px ${L.orphanPct} %`);
    if (lmax > 10) fail(`surveyor ${c}:${i}:${f}: fades ${lmax} % into a ground`);
  }
  const idleOrphan = Math.max(...[0, 1, 2, 3, 4].map((f) => lint(flatten(M.frame('idle', 0, f))).orphanPct));
  if (idleOrphan >= 2.5) fail(`surveyor idle lone px ${idleOrphan} % (standing figure must be under 2.5)`);
  const aimDanger = [2, 3].map((i) => [0, 1, 2, 3].filter((f) => colourGates(flatten(M.frame('aim', i, f)), { dangerOk: true }).danger > 0).length);
  if (aimDanger.some((k) => k === 0)) fail('surveyor: danger missing from an aim warning cel');
  console.log(`surveyor: worst colours ${worst.cols}; lone px: standing idle ${idleOrphan} %, posed cels ${worst.orphanStand} %, die debris ${worst.orphan} %; spurs ${worst.spur} %;`
    + ` brass ${(100 * worst.brass).toFixed(1)} %; fade-into-ground worst ${worst.loss} % (${worst.lossAt}); danger only in: ${[...new Set(dangerCels.map((s) => s.split(':').slice(0, 2).join(':')))].join(' ')}`);
}
// ---- walk: a planted foot may drift at most 2 px in the world over its planted span (body travels 0.8 px a tick, 5 ticks a cel) ----
{
  const { celPose, GAIT, GAIT_DIAG, LIFT } = await import('./surveyor/clips.js');
  const views = Object.values(await import('./surveyor/views/s.js')).concat(Object.values(await import('./surveyor/views/se.js')), Object.values(await import('./surveyor/views/e.js')), Object.values(await import('./surveyor/views/ne.js')), Object.values(await import('./surveyor/views/n.js')));
  let worst = 0;
  for (const v of views) {
    const G = v.fwd[0] && v.fwd[1] ? GAIT_DIAG : GAIT, len = Math.hypot(...v.fwd), step = [4 * v.fwd[0] / len, 4 * v.fwd[1] / len];
    const poses = [0, 1, 2, 3, 4, 5].map((c) => celPose(v, 'walk', c));
    for (const [j, l] of v.legs.entries()) {
      const k0 = G.findIndex((g, k) => g[1] === 0 && G[(k + 5) % 6][1] !== 0), k1 = G.findIndex((g, k) => g[1] === 0 && G[(k + 1) % 6][1] !== 0); // first and last planted cel since lift-off
      const a = (LIFT[l.role] + k0) % 6, b = (LIFT[l.role] + k1) % 6, n = (k1 - k0 + 6) % 6;
      const fa = poses[a].legs[j].foot, fb = poses[b].legs[j].foot, d = Math.hypot(fb[0] - fa[0] + step[0] * n, fb[1] - fa[1] + step[1] * n);
      worst = Math.max(worst, d); if (d > 2) fail(`walk ${v.view} ${l.role}: planted foot drifts ${d.toFixed(1)} px`);
    }
  }
  console.log(`walk: worst planted-foot drift ${worst.toFixed(2)} px over a planted span`);
  // idle: the feet never move
  const S = await fresh(MODS.surveyor, 'idle');
  for (let f = 0; f < 8; f++) { const k = (i) => JSON.stringify(S.sockets('idle', i, f).feet); if ([1, 2, 3].some((i) => k(i) !== k(0))) fail(`idle facing ${f}: feet move`); }
}
console.log(failed ? `${failed} FAILED` : 'all checks pass');
process.exitCode = failed ? 1 : 0;
