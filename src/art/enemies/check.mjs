// Checks for the foes' art modules. Node only, no DOM.   node src/art/enemies/check.mjs
// For each module: every clip, cel and facing 0..7 bakes without throwing; baking twice (fresh module instances) gives identical bytes;
// for the Bailiff (bailiffGates below): colours <= 16, lone px on the body (the pistols, eyes, nose, brass and whistle are thin detail
// and left out) under 2.5 % standing and 4 % posed, brass <= a third, nothing above L .78, no gold anywhere, danger only on the whistle
// in whistle cels 1 and 2 and there in every authored view, fade-into-ground <= 10 % (on the three grounds and the shaded oak floor), idle feet still, the hurt's first cel a flash,
// the death's last cel lower and flatter than he stood (his body: the pistols lying by him are left out of the box), and the vault's apex off the ground with its shadow on the ground and smaller.
// for the Surveyor: colours <= 16, lone pixels < 2.5 % (thin-bone allowance: up to 4 % on cels where all three legs show),
// brass <= a third of opaque pixels, danger only in aim cels 2 and 3, nothing above L .78, fade-into-ground <= 10 % on all three grounds
// in every authored view of every cel. Planted faults (a danger pixel in idle, a white pixel, a brass flood) must each make a check fail.
// For the Defoliant Intern (a rat under a tank): the same colour, lone-pixel and fade gates in all five views; danger only on whistle cels
// 2..5 and present on each of them in every view (the jet over the valve faces the camera from all sides); the tank grows on every swell
// cel (whistle 1 -> 2 -> 3 -> 4) in every view; the hurt opens on a flash cel (every pixel at its ramp's lightest allowed step); the feet
// never move in the idle. Each of those has a planted fault. Where his gates differ from the Surveyor's, and why:
//   lone px < 4 % on posed cels (2.5 % on the standing idle): a small creature with thin limbs, ear tips and a string; the die is free.
//   the flash cel is exempt from the light-ground fade gate only: a flash at L .78 on bright dry grass is the point of the cel.
//   no planted-foot drift gate: he is quick (4-tick run cels) and his feet are typed per cel, not planted across a span.
//   spurs (~13 %) are reported, not gated: they are the tail, the hose and the string, which are one pixel wide at their ends.
// For the Bulwark (bulwarkGates below): the same colour, L and fade gates in all five authored views; danger only in plant cels 2 and 3
// and in every view of both; lone pixels outside the parts that are 1 px by design (eyes, rivets, stencil marks) under 2.5 % standing
// and 4 % posed; a planted trotter drifts at most 2 px in the world over its planted span (0.45 px a tick, 7 ticks a cel); the idle
// trotters never move; the hurt opens on a flash cel (a lighter figure than the cel after it); the death ends lower and flatter than he
// stood; the shield's rule as drawn, from the front (S): in the rest cels the plate hides at most a fifth of his body, in plant cels 2
// and 3 at least half (the body baked without the plate; the share of those pixels the full bake shows as plate). Each of those has a
// planted fault that must trip it.
// pieces() (Bailiff, intern, Surveyor: the things a kill throws, for the effects layer): the same ids in every facing, two bakes identical,
// no forbidden colour, at least 12 opaque px a piece, a whole-pixel `at`; planted: a missing piece, a 5 px piece, a danger pixel, a drift.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Buf, lint } from '../buf.js';
import { R, RAMP_LCH, rgb, toOklab } from '../palette.js';
import { flatten, groundLoss } from '../tools/sheet.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const MODS = { surveyor: 'surveyor/index.js', bulwark: 'bulwark/index.js', intern: 'intern/index.js', bailiff: 'bailiff/index.js', dummy: 'dummy.js', pitcher: 'pitcher.js' };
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

/** the shaded oak floor (bark 2 and 3, turf 2): the ground under the oaks. The percentage of a figure that fades into it at 1x, measured as
 *  groundLoss does (a pixel within OKLab .08 of a shade tone whose neighbours inside the figure are as close too), against all three
 *  tones at once, since the shade floor is a mix of them. palette.js GROUNDS has no shade ground, so the measure lives here. */
const SHADE = [['bark', 2], ['bark', 3], ['turf', 2]].map(([r, s]) => toOklab(rgb(r, s)));
export function shadeLoss(b, near = 0.08) {
  let px = 0; const col = new Map(), d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (let i = 0; i < b.w * b.h; i++) if (b.ramp[i]) { px++; col.set(i, toOklab(rgb(b.ramp[i], b.step[i]))); }
  const n1 = (i) => col.has(i) && SHADE.some((g) => d(col.get(i), g) < near); let lost = 0;
  for (const i of col.keys()) { if (!n1(i)) continue; const x = i % b.w, y = (i / b.w) | 0;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => !b.at(x + dx, y + dy) || n1((y + dy) * b.w + x + dx))) lost++; }
  return +((100 * lost) / (px || 1)).toFixed(1);
}

/** the Bailiff's gates over a module (or a module with a planted fault); returns { fails, stats } */
export function bailiffGates(M) {
  const fails = [], st = { cols: 0, orphanStand: 0, orphanPosed: 0, brass: 0, loss: 0, lossAt: '', shade: 0, shadeAt: '' }, danger = new Set();
  const THIN = new Set([16, 30, 31, 32, 34]); // gun, eye, nose, brass, whistle (bailiff/kit.js P)
  const bodyOrphan = (b) => { let n = 0, px = 0; const W = b.w; for (let i = 0; i < b.ramp.length; i++) { if (!b.ramp[i]) continue; px++; if (THIN.has(b.part[i])) continue; const k = b.ramp[i] * 8 + b.step[i]; if (![1, -1, W, -W].some((d) => b.ramp[i + d] && b.ramp[i + d] * 8 + b.step[i + d] === k)) n++; } return (100 * n) / (px || 1); };
  for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 5; f++) {
    const b = flatten(M.frame(c, i, f)), L = lint(b), g = { ...groundLoss(b), shade: shadeLoss(b) }, cg = colourGates(b, { dangerOk: c === 'whistle' && i >= 1 });
    let gold = 0; for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j] === R.gold) gold++;
    if (gold) cg.out.push(`gold ${gold} px`);
    if (cg.out.length) fails.push(`bailiff ${c}:${i}:${f}: ${cg.out.join(', ')}`);
    if (cg.danger) { danger.add(`${c}:${i}:${f}`); let off = 0; for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j] === R.danger && b.part[j] !== 34) off++; if (off) fails.push(`bailiff ${c}:${i}:${f}: ${off} danger px off the whistle`); }
    if (L.colours > 16) fails.push(`bailiff ${c}:${i}:${f}: ${L.colours} colours`);
    const o = bodyOrphan(b), standing = c === 'idle' || c === 'walk';
    if (standing) st.orphanStand = Math.max(st.orphanStand, o); else if (c !== 'die') st.orphanPosed = Math.max(st.orphanPosed, o);
    if (standing && o >= 2.5) fails.push(`bailiff ${c}:${i}:${f}: body lone px ${o.toFixed(2)} %`);
    if (!standing && c !== 'die' && o >= 4) fails.push(`bailiff ${c}:${i}:${f}: body lone px ${o.toFixed(2)} %`);
    const lmax = Math.max(g.floor, g.dark, g.light, g.shade); if (lmax > st.loss) { st.loss = lmax; st.lossAt = `${c}:${i}:${f}`; }
    if (g.shade > st.shade) { st.shade = g.shade; st.shadeAt = `${c}:${i}:${f}`; }
    if (lmax > 10) fails.push(`bailiff ${c}:${i}:${f}: fades ${lmax} % into a ground`);
    st.cols = Math.max(st.cols, L.colours); st.brass = Math.max(st.brass, cg.brass / cg.px);
  }
  for (const i of [1, 2]) for (let f = 0; f < 5; f++) if (!danger.has(`whistle:${i}:${f}`)) fails.push(`bailiff: no hot whistle on whistle:${i}:${f}`);
  for (let f = 0; f < 8; f++) { const k = (i) => JSON.stringify(M.sockets('idle', i, f).feet); if ([1, 2, 3].some((i) => k(i) !== k(0))) fails.push(`bailiff idle facing ${f}: feet move`); }
  const meanL = (b) => { let s = 0, n = 0; for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j]) { s += RAMP_LCH[b.ramp[j]][b.step[j]][0]; n++; } return s / (n || 1); };
  const box = (b) => b.bounds();
  const bodyBox = (b) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let j = 0; j < b.ramp.length; j++) { if (!b.ramp[j] || b.part[j] === 16 || b.part[j] === 32) continue; const x = j % b.w, y = (j / b.w) | 0;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; };
  for (let f = 0; f < 5; f++) {
    const stand = flatten(M.frame('idle', 0, f)), last = flatten(M.frame('die', M.clips.die.cels.length - 1, f)), hit = flatten(M.frame('hurt', 0, f));
    if (!(M.clips.hurt.cels[0].flash && meanL(hit) > meanL(stand) + 0.06)) fails.push(`bailiff hurt:0:${f}: not a flash`);
    // the body's own box: what he dropped (the pistols lying flat in front of him, part gun 16; and brass, part 32) is left out,
    // since round 4 lays them on the ground below him, where they are not the body ending flat
    const a = box(stand), z = bodyBox(last);
    if (!(z.h * 2 < a.h && z.w > z.h && z.y + z.h - last.oy >= -1)) fails.push(`bailiff die facing ${f}: does not end lower and flatter than he stood (${z.w}x${z.h} vs ${a.w}x${a.h})`);
    const lift = -1 - Math.max(...M.sockets('vault', 2, f).feet.map((q) => q[1]));
    if (lift < 8) fails.push(`bailiff vault:2:${f}: feet only ${lift} px off the ground`);
    const sh = (i) => { const b = M.shadow('vault', i, f), q = b.bounds(); return { w: q.w, top: q.y - b.oy, bot: q.y + q.h - b.oy }; };
    const s0 = sh(0), s2 = sh(2);
    if (s2.top < -3 || s2.bot > 1 || s0.top < -3) fails.push(`bailiff vault facing ${f}: the shadow leaves the ground`);
    if (!(s2.w < s0.w)) fails.push(`bailiff vault facing ${f}: the shadow does not shrink at the apex`);
  }
  // round 2: the whistle's danger is a block of at least 3x3 and touches no coat (indigo) pixel; the death ends at least 26 px long with a
  // pistol (gun part) on the ground beside him and brass on him (round 4: the belt's buckle; the loose badge is gone); NE is its own drawing, not N's; each standing view shows two
  // pistols' worth of brass barrel (2 px thick, 7 or more long: 14 px a pistol, 20 for the pair since the far one may be cut)
  for (const i of [1, 2]) for (let f = 0; f < 5; f++) {
    const b = flatten(M.frame('whistle', i, f)), W = b.w, D = (j) => b.ramp[j] === R.danger; let sq = false, coat = 0;
    for (let j = 0; j < b.ramp.length; j++) { if (!D(j)) continue; if ([1, 2, W, W + 1, W + 2, 2 * W, 2 * W + 1, 2 * W + 2].every((d) => D(j + d))) sq = true;
      for (const d of [1, -1, W, -W]) if (b.ramp[j + d] === R.indigo) coat++; }
    if (!sq) fails.push(`bailiff whistle:${i}:${f}: the danger is not a 3x3 block`);
    if (coat) fails.push(`bailiff whistle:${i}:${f}: the danger touches the coat (${coat} edges)`);
  }
  const sil = (b) => { const m = new Set(); for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j]) m.add(`${(j % b.w) - b.ox},${((j / b.w) | 0) - b.oy}`); return m; };
  for (let f = 0; f < 5; f++) {
    const last = flatten(M.frame('die', M.clips.die.cels.length - 1, f)), z = last.bounds(); let gun = 0, badge = 0;
    for (let j = 0; j < last.ramp.length; j++) { if (last.part[j] === 16) gun++; if (last.part[j] === 32) badge++; }
    if (z.w < 26) fails.push(`bailiff die facing ${f}: lies only ${z.w} px long`);
    if (gun < 10 || !badge) fails.push(`bailiff die facing ${f}: no pistol (${gun} px) or no badge (${badge} px) beside him`);
    const st0 = flatten(M.frame('idle', 0, f)); let barrel = 0; for (let j = 0; j < st0.ramp.length; j++) if (st0.part[j] === 16 && st0.ramp[j] === R.brass) barrel++;
    if (barrel < 20) fails.push(`bailiff idle:0:${f}: only ${barrel} px of brass barrel`);
  }
  { const a = sil(flatten(M.frame('idle', 0, 3))), n = sil(flatten(M.frame('idle', 0, 4))); let x = 0; for (const q of a) if (!n.has(q)) x++; for (const q of n) if (!a.has(q)) x++;
    const u = new Set([...a, ...n]).size; if (x / u < 0.2) fails.push(`bailiff: NE is N's silhouette (${(100 * x / u).toFixed(0)} % differs)`); }
  return { fails, st, danger: [...new Set([...danger].map((s) => s.split(':').slice(0, 2).join(':')))] };
}

/** pieces(f), the things a kill throws (Bailiff, intern, Surveyor): the same ids in every facing, each a Buf of 12 or more opaque px with
 *  an integer `at`, no forbidden colour on it (danger, gold, scarf, blaze, nothing above L .78). Returns a list of problems. */
const PIECE_BANNED = new Set([R.danger, R.gold, R.scarf, R.blaze]);
export function piecesGates(M, name) {
  const fails = [], ids0 = M.pieces(0).map((q) => q.id).join(',');
  if (!ids0) fails.push(`${name}: pieces(0) is empty`);
  for (let f = 0; f < 8; f++) {
    const ps = M.pieces(f), ids = ps.map((q) => q.id).join(',');
    if (ids !== ids0) fails.push(`${name} pieces(${f}): ids ${ids} != ${ids0}`);
    for (const q of ps) {
      let n = 0, bad = 0; for (let i = 0; i < q.buf.ramp.length; i++) { const r = q.buf.ramp[i]; if (!r) continue; n++; if (PIECE_BANNED.has(r)) bad++; }
      if (n < 12) fails.push(`${name} pieces(${f}) ${q.id}: only ${n} opaque px`);
      if (bad) fails.push(`${name} pieces(${f}) ${q.id}: ${bad} px of a forbidden colour`);
      const cg = colourGates(q.buf, { brassMax: 1 }); if (cg.out.length) fails.push(`${name} pieces(${f}) ${q.id}: ${cg.out.join(', ')}`);
      if (!(Array.isArray(q.at) && q.at.length === 2 && q.at.every(Number.isInteger))) fails.push(`${name} pieces(${f}) ${q.id}: at ${JSON.stringify(q.at)} is not a whole-pixel point`);
      if (typeof q.heavy !== 'boolean') fails.push(`${name} pieces(${f}) ${q.id}: heavy is not a boolean`);
    }
  }
  return fails;
}
function piecesHash(M) {
  const h = createHash('sha1');
  for (let f = 0; f < 8; f++) for (const q of M.pieces(f)) { const b = q.buf; h.update(q.id); h.update(b.ramp); h.update(b.step); h.update(b.n); h.update(b.part); h.update(Int32Array.of(b.w, b.h, b.ox, b.oy, ...q.at)); }
  return h.digest('hex');
}
const PIECED = ['bailiff', 'intern', 'surveyor'];
for (const name of PIECED) {
  let M1, M2; try { M1 = await fresh(MODS[name], 'pieces1'); M2 = await fresh(MODS[name], 'pieces2'); } catch (e) { fail(`${name}: import ${e.message}`); continue; }
  if (typeof M1.pieces !== 'function') { fail(`${name}: no pieces() export`); continue; }
  for (const m of piecesGates(M1, name)) fail(m);
  const h1 = piecesHash(M1), h2 = piecesHash(M2); if (h1 !== h2) fail(`${name}: pieces bake twice to different bytes`);
  console.log(`${name} pieces: ${M1.pieces(0).map((q) => q.id).join(', ')}; two bakes ${h1 === h2 ? 'identical' : 'DIFFER'} (${h1.slice(0, 12)})`);
}
{ // planted faults for the pieces gates: a facing with a piece missing, a piece of 5 px, a danger pixel on a piece; and two bakes that differ
  const B = await fresh(MODS.bailiff, 'pieces-plant');
  const tripsP = (pf, what) => { if (!piecesGates({ ...B, pieces: pf }, 'plant').length) fail(`pieces: planted ${what} not caught`); };
  tripsP((f) => (f === 6 ? B.pieces(f).slice(1) : B.pieces(f)), 'missing piece in one facing');
  tripsP((f) => B.pieces(f).map((q, k) => { if (f !== 2 || k) return q; const b = q.buf.clone(); let n = 0; for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] && ++n > 5) b.ramp[i] = 0; return { ...q, buf: b }; }), 'five-pixel piece');
  tripsP((f) => B.pieces(f).map((q, k) => { if (f !== 1 || k !== 1) return q; const b = q.buf.clone(), i = b.ramp.findIndex((r) => r); b.ramp[i] = R.danger; b.step[i] = 4; return { ...q, buf: b }; }), 'danger pixel on a piece');
  let n = 0; const drift = { pieces: (f) => B.pieces(f).map((q) => ({ ...q, at: [q.at[0] + (n++ > 5 ? 1 : 0), q.at[1]] })) };
  if (piecesHash(drift) === piecesHash(B)) fail('pieces: planted bake that differs not caught');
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
{ // the Bailiff's own gates, each with a planted fault
  const B = await fresh(MODS.bailiff, 'plant');
  const wrap = (frameFn, extra = {}) => ({ ...B, frame: frameFn, ...extra });
  const paint = (fn) => (c, i, f) => { const b = flatten(B.frame(c, i, f)).clone(); fn(b, c, i); return [b]; };
  const firstPx = (b) => b.ramp.findIndex((r) => r);
  const trips = (M, what) => { if (!bailiffGates(M).fails.length) fail(`bailiff: planted ${what} not caught`); };
  trips(wrap(paint((b, c, i) => { if (c === 'idle' && i === 0) { b.ramp[firstPx(b)] = R.danger; b.step[firstPx(b)] = 4; } })), 'danger pixel in idle');
  trips(wrap(paint((b, c, i) => { if (c === 'rest') { b.ramp[firstPx(b)] = R.gold; b.step[firstPx(b)] = 2; } })), 'gold pixel');
  trips(wrap(paint((b, c) => { if (c === 'stun') { b.ramp[firstPx(b)] = R.fawn; b.step[firstPx(b)] = 7; for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j] === R.fawn && b.step[j] === 6) b.step[j] = 7; b.ramp[firstPx(b)] = R.blaze; } })), 'white / too light');
  trips(wrap(paint((b, c) => { if (c === 'walk') for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j]) b.ramp[j] = R.brass; })), 'brass flood');
  trips(wrap((c, i, f) => (c === 'whistle' ? B.frame('idle', 0, f) : B.frame(c, i, f))), 'whistle with no hot whistle');
  trips(wrap(paint((b, c, i) => { if (c === 'whistle' && i === 2) { const j = firstPx(b); b.ramp[j] = R.danger; b.step[j] = 5; b.part[j] = 9; } })), 'danger on the coat in a whistle cel');
  trips(wrap((c, i, f) => (c === 'hurt' && i === 0 ? B.frame('idle', 0, f) : B.frame(c, i, f))), 'hurt with no flash');
  trips(wrap((c, i, f) => (c === 'die' ? B.frame('idle', 0, f) : B.frame(c, i, f))), 'death that ends standing');
  trips({ ...B, shadow: (c, i, f) => { const s = B.shadow(c, i, f); if (c !== 'vault' || i !== 2) return s; const o = s.clone(); o.ramp.fill(0); o.rect(o.ox - 6, o.oy - 12, 12, 3); return o; } }, 'shadow lifted with him');
  trips({ ...B, sockets: (c, i, f) => (c === 'vault' ? B.sockets('idle', 0, f) : B.sockets(c, i, f)) }, 'vault that never leaves the ground');
  trips({ ...B, sockets: (c, i, f) => { const s = B.sockets(c, i, f); return c === 'idle' && i === 2 ? { ...s, feet: s.feet.map((q) => [q[0] + 1, q[1]]) } : s; } }, 'idle feet that move');
  trips(wrap(paint((b, c, i) => { if (c === 'whistle') { let n = 0; for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j] === R.danger && n++ % 2) { b.ramp[j] = R.brass; b.step[j] = 5; } } })), 'a danger speck, not a block');
  trips(wrap(paint((b, c, i) => { if (c === 'whistle' && i === 1) for (let j = 0; j < b.ramp.length; j++) if (b.ramp[j] === R.danger) { b.ramp[j + 3] = R.indigo; b.step[j + 3] = 3; } })), 'danger against the coat');
  trips(wrap(paint((b, c, i) => { if (c === 'die' && i === 5) for (let j = 0; j < b.ramp.length; j++) if (Math.abs((j % b.w) - b.ox) > 10) b.ramp[j] = 0; })), 'a death that lies short');
  trips(wrap(paint((b, c, i) => { if (c === 'die' && i === 5) for (let j = 0; j < b.ramp.length; j++) if (b.part[j] === 16 || b.part[j] === 32) b.ramp[j] = 0; })), 'a death with no pistol or badge');
  trips(wrap((c, i, f) => B.frame(c, i, f === 3 ? 4 : f)), 'NE drawn as N');
  // the coat and legs as they were before the hound-rat pass (indigo 1/3/5, hide 1/3): they sank into the oak shade, so the shade gate must trip
  trips(wrap(paint((b, c) => { if (c === 'idle') for (let j = 0; j < b.ramp.length; j++) { if (b.ramp[j] === R.indigo) b.step[j] -= 2; else if (b.ramp[j] === R.hide) b.step[j] = Math.max(1, b.step[j] - 1); } })), 'coat stepped back into the oak shade');
  trips(wrap(paint((b, c) => { if (c === 'idle') for (let j = 0; j < b.ramp.length; j++) if (b.part[j] === 16) b.ramp[j] = 0; })), 'pistols with no barrel');
  { // the hold table is checked at load: doctor one hold in the shared clip table and a fresh load must throw
    const { CLIPS } = await import('./bailiff/clips.js'), keep = CLIPS.fire.cels[1].hold; CLIPS.fire.cels[1].hold = 6;
    let threw = false; try { await fresh(MODS.bailiff, 'doctored'); } catch { threw = true; }
    CLIPS.fire.cels[1].hold = keep; if (!threw) fail('bailiff: a hold that disagrees with the sim did not throw at load'); }
}

for (const [name, rel] of Object.entries(MODS)) {
  let M; try { M = await fresh(rel, 1); } catch (e) { fail(`${name}: import ${e.message}`); continue; }
  let n = 0; try { for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 8; f++) { const l = M.frame(c, i, f); if (!l.length) throw new Error(`${c}:${i}:${f} empty`); if (M.shadow) M.shadow(c, i, f); M.sockets(c, i, f); n++; } }
  catch (e) { fail(`${name}: frame ${e.message}`); continue; }
  const h1 = hashAll(M), h2 = hashAll(await fresh(rel, 2));
  if (h1 !== h2) fail(`${name}: two bakes differ`);
  console.log(`${name}: ${n} frames baked, two bakes ${h1 === h2 ? 'identical' : 'DIFFER'} (${h1.slice(0, 12)})`);
  if (name === 'intern') { internGates(M); continue; }
  if (name === 'bailiff') {
    const { fails, st, danger } = bailiffGates(M); for (const m of fails) fail(m);
    console.log(`bailiff: worst colours ${st.cols}; body lone px: standing ${st.orphanStand.toFixed(2)} %, posed ${st.orphanPosed.toFixed(2)} %; brass ${(100 * st.brass).toFixed(1)} %;`
      + ` fade-into-ground worst ${st.loss} % (${st.lossAt}), oak shade worst ${st.shade} % (${st.shadeAt}); danger only in: ${danger.join(' ')}`);
    continue;
  }
  if (name === 'bulwark') { bulwarkGates(M); continue; }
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
// ---- the intern's gates -----------------------------------------------------------------------------------------------------------------
function tankPx(M, cel, f) { const b = flatten(M.frame('whistle', cel, f)); let n = 0; for (let i = 0; i < b.part.length; i++) if (b.ramp[i] && (b.part[i] === 8 || b.part[i] === 12 || b.part[i] === 39)) n++; return n; }
/** the tank must grow on each swell cel; returns the views where it does not */
export function swellFaults(px) { return [0, 1, 2, 3, 4].filter((f) => !(px[f][1] < px[f][2] && px[f][2] < px[f][3] && px[f][3] < px[f][4])); }
/** a flash cel paints every pixel at its ramp's lightest step under L .78 (danger aside); returns how many do not */
export function unflashed(b) {
  let n = 0; for (let i = 0; i < b.ramp.length; i++) { const r = b.ramp[i]; if (!r || r === R.danger) continue; let s = 7; while (s > 0 && RAMP_LCH[r][s][0] > 0.78) s--; if (b.step[i] !== s) n++; }
  return n;
}
function internGates(M) {
  // round 2 helpers (part ids from intern/kit.js P: 1 tail, 6 torso, 7 apron, 8 tank, 10 head, 11 strap, 39 band)
  function itank(p) { return p === 8 || p === 39; }
  function ipx(b, fn) { for (let k = 0; k < b.ramp.length; k++) if (b.ramp[k]) fn(k % b.w - b.ox, ((k / b.w) | 0) - b.oy, b.part[k], k); }
  /** true when a tank pixel is 4-adjacent to a head pixel */
  function internGap(b) { let hit = false; ipx(b, (x, y, p, k) => { if (itank(p) && [1, -1, b.w, -b.w].some((d) => b.ramp[k + d] && b.part[k + d] === 10)) hit = true; }); return hit; }
  /** widths of the tin and of the torso (part 6) in one view */
  function internBack(b) { const r = { tank: [1e9, -1e9], torso: [1e9, -1e9] }; ipx(b, (x, y, p) => { const q = p === 6 || p === 7 ? r.torso : itank(p) ? r.tank : null; if (q) { q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); } }); return { tank: r.tank[1] - r.tank[0] + 1, torso: r.torso[1] - r.torso[0] + 1 }; }
  function internLowest(b) { let lo = -99; ipx(b, (x, y, p) => { if (p !== 1) lo = Math.max(lo, y); }); return lo; }
  /** the death's last cel (or the named clip's, for the planted fault): '' when it holds */
  function internDeath(M, f, clip = 'die') {
    const box = (b, keep) => { const q = [1e9, -1e9, 1e9, -1e9]; ipx(b, (x, y, p) => { if (!keep(p)) return; q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); q[2] = Math.min(q[2], y); q[3] = Math.max(q[3], y); }); return { w: q[1] - q[0] + 1, h: q[3] - q[2] + 1, q }; };
    const last = flatten(M.frame(clip, M.clips[clip].cels.length - 1, f)), stand = flatten(M.frame('idle', 0, f));
    const body = (p) => p !== 1 && !itank(p) && p !== 11, d = box(last, body), s = box(stand, (p) => p !== 1);
    if (d.w < 14) return `the body is ${d.w} px long`;
    if (d.h >= s.h || d.h >= d.w) return `not lower and flatter (${d.w}x${d.h}, stood ${s.h} high)`;
    const half = [[0, 0, 0], [0, 0, 0]]; ipx(last, (x, y, p) => { if (itank(p)) { const h = half[x < 0 ? 0 : 1]; h[0] += x; h[1] += y; h[2]++; } });
    if (half.some((h) => !h[2])) return 'a half of the tin is missing';
    // beside him: each half's centre within 9 px of the ends of his body, and within 6 px of the ground he lies on (not flung away)
    const off = half.map((h) => { const x = h[0] / h[2], y = h[1] / h[2]; return Math.max(d.q[0] - x, x - d.q[1], 0) + Math.max(Math.abs(y - d.q[3]) - 6, 0); });
    if (off.some((r) => r > 9)) return `a half lies ${off.map((r) => r.toFixed(1)).join(' / ')} px past the reach beside him`;
    return '';
  }
  /** a pose change of exactly 1 px in a resting clip: a part whose pixels keep their shape from one cel to the next but slide by 1 px
   *  (a map swap, such as the head turning, is a new drawing, not a slide, and is not judged here) */
  function internWobble(M, c, f) {
    const at = (b) => { const m = new Map(); ipx(b, (x, y, p) => { if (!m.has(p)) m.set(p, []); m.get(p).push([x, y]); }); for (const [p, l] of m) { const x0 = Math.min(...l.map((q) => q[0])), y0 = Math.min(...l.map((q) => q[1])); m.set(p, { x0, y0, n: l.length, shape: l.map((q) => `${q[0] - x0},${q[1] - y0}`).sort().join(' ') }); } return m; };
    const cels = M.clips[c].cels.map((_, i) => at(flatten(M.frame(c, i, f)))), n = cels.length, out = [];
    for (let i = 0; i < n; i++) for (const [p, a] of cels[i]) { const b = cels[(i + 1) % n].get(p); if (!b || a.shape !== b.shape || a.n < 3) continue; /* a 1-2 px spot (the eye) moves with its head map, not on its own */ const dx = Math.abs(a.x0 - b.x0), dy = Math.abs(a.y0 - b.y0); if (dx === 1 || dy === 1) out.push(`part ${p} ${i}->${(i + 1) % n}`); }
    return out.join(', ');
  }
  const worst = { cols: 0, orphanStand: 0, orphan: 0, spur: 0, brass: 0, loss: 0, lossAt: '' }, dangerCels = new Set();
  for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 5; f++) {
    const b = flatten(M.frame(c, i, f)), L = lint(b), g = groundLoss(b), dangerOk = c === 'whistle' && i >= 2, cg = colourGates(b, { dangerOk });
    if (cg.out.length) fail(`intern ${c}:${i}:${f}: ${cg.out.join(', ')}`);
    if (cg.danger) dangerCels.add(`${c}:${i}`);
    if (dangerOk && !cg.danger) fail(`intern: no danger on whistle ${i} facing ${f}`);
    const standing = c !== 'die';
    worst.cols = Math.max(worst.cols, L.colours); worst.spur = Math.max(worst.spur, L.spurPct); worst.brass = Math.max(worst.brass, cg.brass / cg.px);
    if (standing) worst.orphanStand = Math.max(worst.orphanStand, L.orphanPct); else worst.orphan = Math.max(worst.orphan, L.orphanPct);
    const lmax = v.cels[i].flash ? Math.max(g.floor, g.dark) : Math.max(g.floor, g.dark, g.light); if (lmax > worst.loss) { worst.loss = lmax; worst.lossAt = `${c}:${i}:${f}`; }
    if (L.colours > 16) fail(`intern ${c}:${i}:${f}: ${L.colours} colours`);
    if (standing && L.orphanPct >= 4) fail(`intern ${c}:${i}:${f}: lone px ${L.orphanPct} %`);
    // the hurt's flash cel is his lightest tones on purpose: on the bright dry grass it is meant to blaze, so that ground is not gated there
    const lgate = v.cels[i].flash ? Math.max(g.floor, g.dark) : lmax;
    if (lgate > 10) fail(`intern ${c}:${i}:${f}: fades ${lgate} % into a ground`);
  }
  const idleOrphan = Math.max(...[0, 1, 2, 3, 4].map((f) => lint(flatten(M.frame('idle', 0, f))).orphanPct));
  if (idleOrphan >= 2.5) fail(`intern idle lone px ${idleOrphan} % (standing figure must be under 2.5)`);
  const px = [0, 1, 2, 3, 4].map((f) => [0, 1, 2, 3, 4, 5].map((i) => tankPx(M, i, f)));
  const sw = swellFaults(px); if (sw.length) fail(`intern: the tank does not grow on every swell cel in facings ${sw.map((f) => `${f} (${px[f].join('/')})`).join(', ')}`);
  const fl = [0, 1, 2, 3, 4].map((f) => unflashed(flatten(M.frame('hurt', 0, f)))); if (fl.some((n) => n)) fail(`intern: hurt 0 is not a flash (${fl.join(',')} px off)`);
  for (let f = 0; f < 8; f++) { const k = (i) => JSON.stringify(M.sockets('idle', i, f).feet); if ([1, 2, 3].some((i) => k(i) !== k(0))) fail(`intern idle facing ${f}: feet move`); }
  for (let f = 0; f < 8; f++) { const s = M.sockets('whistle', 2, f); if (!s.valve || !s.drip || !s.head || !s.feet.length) fail(`intern facing ${f}: a socket is missing`); }
  // round 2 (the outside read: tank as a hat from the front, a pot from behind, the death a smear). Part ids from intern/kit.js P.
  //   gap: in S and SE no tank pixel touches the head (a 1 px dark seam between them); back: in N the tin is no wider than his back + 2;
  //   death: the last cel is a body at least 14 px long, lower and flatter than he stood, with both halves of the tin beside him (each
  //   centre within 9 px of his body's ends, and within 6 px of the ground he lies on; a half flung 16 px out is planted); run: in S, SE and E a cel has his lowest pixel (tail aside) 2+ px off the ground; rest: idle and stun change no part's
  //   place by exactly 1 px.
  for (const f of [0, 1]) if (internGap(flatten(M.frame('idle', 0, f)))) fail(`intern idle facing ${f}: the tank touches the head`);
  { const w = internBack(flatten(M.frame('idle', 0, 4))).tank, back = internBack(flatten(M.frame('idle', 0, 0))).torso; /* the S torso under its apron (parts 6 and 7) */ if (w > back + 2) fail(`intern N: the tin is ${w} px wide, his back (the S torso) ${back}`); }
  for (let f = 0; f < 5; f++) { const d = internDeath(M, f); if (d) fail(`intern die facing ${f}: ${d}`); }
  for (const f of [0, 1, 2]) if (!M.clips.run.cels.some((_, i) => internLowest(flatten(M.frame('run', i, f))) <= -3)) fail(`intern run facing ${f}: the feet never leave the ground`);
  for (let f = 0; f < 5; f++) for (const c of ['idle', 'stun']) { const w = internWobble(M, c, f); if (w) fail(`intern ${c} facing ${f}: ${w}`); }
  // planted faults: each must trip its gate
  if (!swellFaults(px.map((r) => [r[0], r[1], r[3], r[2], r[4], r[5]])).length) fail('intern: planted shrinking swell not caught');
  if (!unflashed(flatten(M.frame('idle', 0, 0)))) fail('intern: planted unflashed hurt (the idle cel) not caught');
  { const b = flatten(M.frame('idle', 0, 2)).clone(), i = b.ramp.findIndex((r) => r); b.ramp[i] = R.danger; b.step[i] = 4; if (!colourGates(b).out.length) fail('intern: planted danger pixel not caught'); }
  { const b = flatten(M.frame('idle', 0, 0)).clone(); for (let i = 0; i < b.part.length; i++) if (b.part[i] === 11) b.part[i] = 8; if (!internGap(b)) fail('intern: planted tank touching the head not caught'); }
  if (internDeath(M, 0, 'idle')) {} else fail('intern: planted standing death not caught');
  { // planted: the half on his right flung 16 px further out along the ground
    const n = M.clips.die.cels.length - 1, fling = { ...M, frame: (c, i, f) => { const b = flatten(M.frame(c, i, f)); if (c !== 'die' || i !== n) return [b];
      const o = new Buf(b.w + 32, b.h, b.ox + 16, b.oy); o.blit(b, o.ox, o.oy); for (let y = 0; y < b.h; y++) for (let x = b.w - 1; x >= 0; x--) { const k = y * b.w + x;
        if (!b.ramp[k] || !itank(b.part[k]) || x - b.ox < 0) continue; const s = y * o.w + x + 16, d = s + 16; for (const q of ['ramp', 'step', 'n', 'z', 'em', 'part']) { o[q][d] = o[q][s]; } o.ramp[s] = 0; }
      return [o]; } };
    if (!internDeath(fling, 0)) fail('intern: planted flung half not caught'); }
  if (internLowest(flatten(M.frame('idle', 0, 0))) <= -3) fail('intern: planted grounded run not caught');
  console.log(`intern: worst colours ${worst.cols}; lone px: standing idle ${idleOrphan} %, posed cels ${worst.orphanStand} %, die ${worst.orphan} %; spurs ${worst.spur} %;`
    + ` brass ${(100 * worst.brass).toFixed(1)} %; fade-into-ground worst ${worst.loss} % (${worst.lossAt}); danger only in: ${[...dangerCels].join(' ')}; tank px per whistle cel (S) ${px[0].join('/')}`);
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
// ---- the Bulwark ------------------------------------------------------------------------------------------------------------------
/** lone pixels (no same-colour 8-neighbour) as a % of the body, leaving out the parts that are single pixels by design */
export function lonePct(b, skip = new Set([30, 32, 33])) {
  let n = 0, lone = 0; const key = (i) => b.ramp[i] * 8 + b.step[i];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const i = y * b.w + x; if (!b.ramp[i]) continue; n++; if (skip.has(b.part[i])) continue; let same = false;
    for (let j = -1; j <= 1 && !same; j++) for (let k = -1; k <= 1; k++) if ((j || k) && b.at(x + k, y + j) && key((y + j) * b.w + x + k) === key(i)) { same = true; break; }
    if (!same) lone++;
  }
  return +((100 * lone) / (n || 1)).toFixed(2);
}
function meanL(b) { let s = 0, n = 0; for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i]) { s += RAMP_LCH[b.ramp[i]][b.step[i]][0]; n++; } return s / (n || 1); }
function boxOf(b) { return b.bounds(); }
// the Bulwark's gates as predicates, so each planted fault below runs through the very test the real cels do
function hasHotRim(b) { return colourGates(b, { dangerOk: true }).danger > 0; }
function feetStill(feet) { return feet.every((f) => JSON.stringify(f) === JSON.stringify(feet[0])); }
function isFlash(a, b) { return meanL(a) > meanL(b) + 0.15; }
function endsFlat(stand, dead) { const s = boxOf(stand), d = boxOf(dead); return d.h < s.h * 0.6 && d.w > d.h; }
function tooManyColours(b) { return lint(b).colours > 16; }
/** the share of his body the plate hides in one pose: the body baked without the plate, against the full bake's plate parts */
const PLATE = new Set([7, 32, 33, 37]); // bulwark/kit.js P: shield, rivet, stencil, rim
function plateCover(drawBody, p, view) {
  const full = drawBody(p, view), body = drawBody({ ...p, shield: null }, view); let n = 0, hid = 0;
  for (let i = 0; i < body.ramp.length; i++) if (body.ramp[i]) { n++; if (PLATE.has(full.part[i])) hid++; }
  return hid / (n || 1);
}
const restOpen = (c) => c <= 0.2, plantShut = (c) => c >= 0.5;
/** world drift of planted trotters: cels = walk poses of one view, fwd = the view's unit step on screen, per = px a cel */
export function plantedDrift(cels, fwd, per = 0.45 * 7) {
  let worst = 0; const n = cels.length;
  for (let j = 0; j < cels[0].legs.length; j++) for (let c = 0; c < n; c++) {
    const a = cels[c].legs[j], b = cels[(c + 1) % n].legs[j]; if (!a.pl || !b.pl) continue;
    worst = Math.max(worst, Math.hypot(b.x - a.x + fwd[0] * per, b.y - a.y + fwd[1] * per)); // per cel; a span of k cels drifts k times this at most
  }
  return worst;
}
function bulwarkGates(M) {
  const worst = { cols: 0, loneStand: 0, lonePosed: 0, brass: 0, loss: 0, lossAt: '' }, dangerCels = new Set();
  for (const [c, v] of Object.entries(M.clips)) for (let i = 0; i < v.cels.length; i++) for (let f = 0; f < 5; f++) {
    const b = flatten(M.frame(c, i, f)), L = lint(b), g = groundLoss(b), dangerOk = c === 'plant' && i >= 2, cg = colourGates(b, { dangerOk });
    if (cg.out.length) fail(`bulwark ${c}:${i}:${f}: ${cg.out.join(', ')}`);
    if (cg.danger) dangerCels.add(`${c}:${i}`);
    if (tooManyColours(b)) fail(`bulwark ${c}:${i}:${f}: ${L.colours} colours`);
    const lone = lonePct(b), standing = c === 'idle' || c === 'walk';
    if (standing) worst.loneStand = Math.max(worst.loneStand, lone); else worst.lonePosed = Math.max(worst.lonePosed, lone);
    if (lone >= (standing ? 2.5 : 4)) fail(`bulwark ${c}:${i}:${f}: lone px ${lone} %`);
    const lmax = Math.max(g.floor, g.dark, g.light); if (lmax > worst.loss) { worst.loss = lmax; worst.lossAt = `${c}:${i}:${f}`; }
    if (lmax > 10) fail(`bulwark ${c}:${i}:${f}: fades ${lmax} % into a ground`);
    worst.cols = Math.max(worst.cols, L.colours); worst.brass = Math.max(worst.brass, cg.brass / cg.px);
  }
  for (const i of [2, 3]) for (let f = 0; f < 5; f++) if (!hasHotRim(flatten(M.frame('plant', i, f)))) fail(`bulwark: no hot rim on plant:${i} facing ${f}`);
  for (let f = 0; f < 8; f++) if (!feetStill(M.clips.idle.cels.map((_, i) => M.sockets('idle', i, f).feet))) fail(`bulwark idle facing ${f}: trotters move`);
  for (let f = 0; f < 5; f++) {
    const a = flatten(M.frame('hurt', 0, f)), b = flatten(M.frame('hurt', 1, f)); if (!isFlash(a, b)) fail(`bulwark hurt facing ${f}: cel 0 is not a flash`);
    const st = flatten(M.frame('idle', 0, f)), dd = flatten(M.frame('die', M.clips.die.cels.length - 1, f)), s = boxOf(st), d = boxOf(dd);
    if (!endsFlat(st, dd)) fail(`bulwark die facing ${f}: does not end lower and flatter (${d.w}x${d.h} vs ${s.w}x${s.h})`);
  }
  console.log(`bulwark: worst colours ${worst.cols}; lone px (eyes, rivets, stencil left out): idle and walk ${worst.loneStand} %, posed ${worst.lonePosed} %;`
    + ` brass ${(100 * worst.brass).toFixed(1)} %; fade-into-ground worst ${worst.loss} % (${worst.lossAt}); danger only in: ${[...dangerCels].join(' ')}`);
}
{
  const { DATA } = await import('./bulwark/clips.js'), FWD = { S: [0, 1], SE: [Math.SQRT1_2, Math.SQRT1_2], E: [1, 0], NE: [Math.SQRT1_2, -Math.SQRT1_2], N: [0, -1] };
  let worst = 0; for (const [v, d] of Object.entries(FWD)) { const w = plantedDrift(DATA.walk[v], d); worst = Math.max(worst, w); if (w > 1) fail(`bulwark walk ${v}: a planted trotter drifts ${w.toFixed(2)} px a cel`); }
  console.log(`bulwark walk: worst planted-trotter drift ${worst.toFixed(2)} px a cel (a span is two cels: at most ${(2 * worst).toFixed(2)} px)`);
  // the shield's rule as drawn, from the front
  const { drawBody } = await import('./bulwark/figure.js'), cov = (c, i) => plateCover(drawBody, DATA[c].S[i], 'S');
  const rc = DATA.rest.S.map((_, i) => cov('rest', i)), pc = [2, 3].map((i) => cov('plant', i));
  rc.forEach((c, i) => { if (!restOpen(c)) fail(`bulwark rest:${i} S: the plate hides ${(100 * c).toFixed(0)} % of him (at most 20 %)`); });
  pc.forEach((c, i) => { if (!plantShut(c)) fail(`bulwark plant:${i + 2} S: the plate hides only ${(100 * c).toFixed(0)} % of him (at least 50 %)`); });
  console.log(`bulwark from the front: the plate hides ${rc.map((c) => (100 * c).toFixed(0) + ' %').join(', ')} of him in the rest, ${pc.map((c) => (100 * c).toFixed(0) + ' %').join(', ')} in plant 2 and 3`);
  if (restOpen(plateCover(drawBody, DATA.walk.S[0], 'S'))) fail('planted rest drawn behind the plate (the walk pose) not caught by the open-rest gate');
  if (plantShut(plateCover(drawBody, DATA.rest.S[0], 'S'))) fail('planted open plant (the rest pose) not caught by the shut-plant gate');
  // planted faults for the Bulwark's own gates
  const fake = DATA.walk.E.map((p, c) => ({ ...p, legs: p.legs.map((l) => ({ ...l, x: l.x + (l.pl ? c * 3 : 0) })) }));
  if (!(plantedDrift(fake, FWD.E) > 1)) fail('planted sliding trotter not caught by the drift gate');
  const B = await fresh(MODS.bulwark, 'plant'), idle = flatten(B.frame('idle', 0, 0)).clone();
  { const i = idle.ramp.findIndex((r, j) => r && idle.part[j] === 5); const b = idle.clone(); b.ramp[i] = R.flame; b.step[i] = 3; b.ramp[i + 1] = R.turf; b.step[i + 1] = 6;
    if (!(lonePct(b) > lonePct(idle))) fail('planted stray pixel not caught by the lone-pixel count'); }
  if (isFlash(idle, flatten(B.frame('hurt', 1, 0)))) fail('a figure in its own colours passes for a flash');
  if (endsFlat(idle, flatten(B.frame('idle', 0, 0)))) fail('a standing figure passes for a death');
  { const b = idle.clone(); b.ramp[b.ramp.findIndex((r) => r)] = R.danger; if (!colourGates(b).out.length) fail('planted danger pixel in the Bulwark idle not caught'); }
  { const b = idle.clone(); b.ramp[b.ramp.findIndex((r) => r)] = R.blaze; b.step[b.ramp.findIndex((r) => r)] = 7; if (!colourGates(b).out.length) fail('planted pixel above L .78 in the Bulwark idle not caught'); }
  { const b = idle.clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] === R.hide) b.ramp[i] = R.brass; if (!colourGates(b).out.length) fail('planted brass body on the Bulwark not caught'); }
  { const b = flatten(B.frame('plant', 2, 0)).clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] === R.danger) b.ramp[i] = R.iron; if (hasHotRim(b)) fail('planted cold rim on plant:2 not caught'); }
  { const f = B.clips.idle.cels.map((_, i) => B.sockets('idle', i, 0).feet); f[2] = f[2].map(([x, y]) => [x + 2, y]); if (feetStill(f)) fail('planted moving idle trotter not caught'); }
  { const b = idle.clone(); let k = 0; const want = 18;
    for (let i = 0; i < b.ramp.length && k < want * 4; i++) if (b.ramp[i]) { const t = Math.floor(k / 4); b.ramp[i] = [R.hide, R.iron, R.paper][t % 3]; b.step[i] = t % 8; k++; }
    if (!tooManyColours(b)) fail('planted 17+ colour figure not caught by the colour cap'); }
}
console.log(failed ? `${failed} FAILED` : 'all checks pass');
process.exitCode = failed ? 1 : 0;
