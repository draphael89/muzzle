// Props of the Timberline: stumps with chalk numbers, survey stakes with ribbons, the sawpit (pit, log on trestles, the two-man saw),
// the site tent (canvas, poles, the lantern post), the trestle table (a rolled plan, an ink stamp), the kettle on its small fire, the
// chained log stack with stamped ends, the north fence and the gate. Each draw returns a Buf anchored at its ground point. Memoised.
import { Buf, PART, N_UP, N_SOUTH, N_BILL, nid, rng, seedOf, fromMap, leg, stampAt, hash, dsin, dcos, despeckle, vnoise, cluster, LEAF } from './kit.js';

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };

// a 3x5 chalk hand for stump numbers (drawn, not typeset: uneven on purpose)
const DIGITS = {
  0: ['##.', '#.#', '#.#', '.##'], 1: ['.#', '##', '.#', '.#'], 2: ['##.', '..#', '.#.', '###'], 3: ['##.', '.##', '..#', '##.'], 4: ['#.#', '#.#', '.##', '..#'],
  5: ['###', '##.', '..#', '##.'], 6: ['.#.', '#..', '###', '.##'], 7: ['###', '..#', '.#.', '.#.'], 8: ['.#.', '#.#', '.#.', '###'], 9: ['##.', '###', '..#', '.#.'],
};

// ---------------------------------------------------------------- stumps
const P_ = (n, z, part = PART.PROP) => ({ n, z: Math.max(0, Math.round(z)), em: 0, part });
// a crayon hand for the numbers on a cut face: 3 px wide, 4 tall, drawn quickly
const SLANT = { 0: ['.#.', '#.#', '#.#', '.#.'], 1: ['.#', '##', '.#', '.#'], 2: ['##.', '..#', '.#.', '###'], 3: ['##.', '.##', '..#', '##.'], 4: ['#.#', '###', '..#', '..#'], 5: ['###', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '.##'], 7: ['###', '..#', '.#.', '#..'], 8: ['.#.', '###', '#.#', '.#.'], 9: ['.##', '###', '..#', '.#.'] };

/**
 * One stump as the crew left it: girth class (r 5 / 9 / 14), its own height, a lean, the cut face (rings round an off-centre heart; old
 * ones weathered grey), a torn hinge where the tree broke away before the cut was through, bark stripped off one flank, the trunk section
 * lying beside it, and the Authority's mark on the face in teal crayon (a tally, a slanted number, a cross). Or, where two stumps would
 * have been alike, something else: a root plate, a brush pile, a cord of split wood. Anchor at the ground point.
 */
export function stump(seed, st) {
  return once('stump-' + seed + JSON.stringify(st), () => {
    if (st.kind === 'rootplate') return rootPlate(seed, st);
    if (st.kind === 'brush') return brushPile(seed, st);
    if (st.kind === 'cord') return cordwood(seed, st);
    const r = rng(seedOf(seed, 'tstump', st.x, st.y)), R0 = st.r, ry = Math.max(3, Math.round(R0 * 0.55)), top = st.big ? 12 : st.top || 3 + Math.round(R0 * 0.45);
    const lean = st.lean || 0, sh = (k) => Math.round((lean * k) / 4), logL = st.log ? 12 + R0 : 0;
    const W = R0 * 2 + 14 + logL + 4, H = top + ry * 2 + 10, cx = (W >> 1) - (st.log || 0) * ((logL + 2) >> 1), fy = H - 3, b = new Buf(W, H, cx, fy);
    // the section lying beside: a short trunk on its side, bark on top, its sawn end toward the viewer's side pale
    if (st.log) {
      const lr = Math.max(3, Math.round(R0 * 0.62)), x0 = st.log > 0 ? cx + R0 + 2 : cx - R0 - 2 - logL, x1 = x0 + logL, yb = fy + 1;
      for (let x = x0; x <= x1; x++) for (let k = -lr; k <= lr; k++) { const u = k / lr; let s2 = u < -0.4 ? 4 : u < 0.3 ? 3 : 2; if ((x * 3 + k * 5) % 13 === 0) s2 = Math.max(1, s2 - 1); b.set('bark', s2, P_(nid(0, u, Math.sqrt(Math.max(0.05, 1 - u * u))), lr - k)).px(x, yb - lr + k); }
      const ex = st.log > 0 ? x1 : x0; for (let k = -lr; k <= lr; k++) for (let q = 0; q < 2; q++) { const d = Math.abs(k) / lr; b.set(d > 0.8 ? 'bark' : 'wood', d > 0.8 ? 3 : d < 0.3 ? 4 : 6, P_(nid(st.log, 0.2, 0.4), lr - k)).px(ex + st.log * q, yb - lr + k); }
    }
    // root flares at the foot
    const flares = st.big ? [[-2.8, 8], [-0.5, 7], [0.6, 9], [2.3, 7], [1.5, 6], [-1.6, 5]] : R0 > 10 ? [[-2.8, 5], [-0.3, 4 + r.int(0, 2)], [0.9, 5], [2.4, 4], [1.6, 3]] : R0 > 6 ? [[-2.7, 3], [0.4, 3 + r.int(0, 1)], [2.3, 3]] : [[-2.6, 2], [0.6, 2]];
    for (const [a, l] of flares) for (let k = 0; k < l; k++) {
      const x = Math.round(cx + dcos(a) * (R0 - 1 + k)), y = Math.round(fy + dsin(a) * (ry + k * 0.45)), wd = Math.max(1, (R0 > 10 ? 3 : 2) - (k >> 1));
      for (let q = 0; q < wd; q++) b.set('bark', q === 0 ? 4 : 3, P_(nid(dcos(a), dsin(a) + 0.4, 0.5), 2 - (k >> 2))).px(x, y - q);
    }
    // the side: a bark cylinder lit from the upper left, plates and grooves, dark where it meets the ground; a stripped flank shows wood
    const strip0 = st.stripped ? -0.15 + r() * 0.3 : 9, strip1 = strip0 + 0.45 + r() * 0.3, gap = R0 > 10 ? 5 : 4, g0 = r.int(0, gap - 1);
    for (let x = cx - R0; x <= cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0; if (Math.abs(u) > 1) continue; const dy = Math.round(Math.sqrt(1 - u * u) * ry), yTop = fy - top + dy, yFoot = fy + dy;
      const groove = (x - cx + 40 + g0) % gap === 0 && Math.abs(u) < 0.9, bare = u > strip0 && u < strip1;
      for (let y = yTop; y <= yFoot; y++) {
        const k = yFoot - y, X = x + sh(k);
        if (bare) { let s2 = u < 0.2 ? 5 : 4; if (y >= yFoot - 1) s2 = 3; if ((x * 7 + y * 3) % 11 === 0) s2 -= 1; b.set('wood', s2, P_(nid(u * 0.95, Math.sqrt(1 - u * u), 0.1), k)).px(X, y); continue; }
        let s2 = u < -0.45 ? 4 : u < 0.4 ? 3 : 2; if (groove && y > yTop + 1) s2 -= 1; if (y >= yFoot - 1) s2 = Math.min(s2, 2);
        b.set('bark', Math.max(1, s2), P_(nid(u * 0.95, Math.sqrt(1 - u * u), 0.1), k)).px(X, y);
      }
    }
    // the face, shifted by the lean: rings round an off-centre heart, a bark rim lit on its far edge
    const fcy = fy - top, fx = cx + sh(top), cu = (r() - 0.5) * 0.5, cv = (r() - 0.5) * 0.45, rings = st.big ? 9 : R0 > 10 ? 6 + r() * 3 : R0 > 6 ? 3.5 + r() * 2 : 2 + r();
    const old = st.old || (!st.big && hash(st.x, st.y, 77) < 0.34), [lo, hi] = old ? [4, 5] : [5, 6];
    // each face its own: fresh (a few broken growth lines), weathered (grey, checked from the heart, no rings), split (a crack across),
    // rotten (a dark soft heart). The outline is lumpy, the bark rim thick on one side and worn thin on the other.
    const styleH = hash(st.x, st.y, 913), style = old ? 'weathered' : styleH < 0.45 ? 'fresh' : styleH < 0.68 ? 'split' : styleH < 0.86 ? 'rot' : 'fresh';
    const lump = (a) => 1 - 0.09 * vnoise(a * 1.4, 0.5, st.x + st.y) - 0.05 * vnoise(a * 3.1, 2.5, st.y), rimA = r() * 6.2832, nChk = 2 + Math.floor(r() * 3), chk = Array.from({ length: nChk }, () => r() * 6.2832), crackA = r() * 3.1416, rotR = 0.22 + r() * 0.2;
    const showRing = Array.from({ length: 12 }, () => r() < 0.5);
    for (let y = fcy - ry; y <= fcy + ry; y++) for (let x = fx - R0; x <= fx + R0; x++) {
      const u = (x + 0.5 - fx) / R0, v = (y + 0.5 - fcy) / (ry + 0.3), a = Math.atan2(v, u) + 3.1416, d = Math.sqrt(u * u + v * v) / lump(a); if (d > 1) continue;
      const rimW = 0.1 + 0.1 * (1 + dcos(a - rimA)); let rp = 'wood', s2;
      if (d > 1 - rimW) { rp = 'bark'; s2 = u + v < -0.5 ? 5 : 3; }
      else {
        const du = u - cu, dv = v - cv, dh = Math.sqrt(du * du + dv * dv), ah = Math.atan2(dv, du) + 3.1416; s2 = hi;
        if (style === 'weathered') { rp = 'dun'; s2 = dh < 0.55 ? 5 : 6; for (const c of chk) { let da = Math.abs(ah - c); if (da > 3.1416) da = 6.2832 - da; if (da * dh * R0 < 0.6 && dh > 0.12 && dh < 0.8) s2 = 3; } } // silvered by a winter, checked open
        else {
          const t = dh * rings + (vnoise(u * 3, v * 3, st.x) - 0.5) * 0.6, k = Math.round(t), sector = Math.floor((ah / 6.2832) * 5 + k) % 5;
          if (k > 0 && Math.abs(t - k) < 0.16 && showRing[k % 12] && sector !== 0) s2 = lo;
          if (style === 'split') { const cr = Math.abs(du * dsin(crackA) - dv * dcos(crackA)); if (cr * R0 < 0.55 && dh < 0.9) s2 = lo - 2; }
          if (style === 'rot' && dh < rotR * (0.8 + 0.4 * vnoise(ah, 1, st.x))) s2 = dh < rotR * 0.5 ? 2 : 3, rp = dh < rotR * 0.5 ? 'loam' : 'wood';
        }
        if (dh < 0.1 && style !== 'rot') s2 = style === 'weathered' ? 3 : lo - 1;
      }
      b.set(rp, s2, P_(N_UP, top)).px(x, y);
    }
    if (st.big) for (let x = fx - R0 + 3; x <= fx + R0 - 3; x++) { const y = fcy + Math.round(ry * 0.35) + ((x * 7) % 11 === 0 ? 1 : 0); b.set('wood', 3, P_(N_SOUTH, top)).px(x, y); } // the felling step
    else if (R0 > 6 && !st.torn && r() < 0.55) { const y = fcy + Math.round(ry * (0.2 + r() * 0.3)); for (let x = fx - R0 + 2; x <= fx + R0 - 2; x++) if (r() < 0.85) b.set('wood', lo - 1, P_(N_SOUTH, top)).px(x, y); } // the back cut met the front a little off level
    if (st.torn) { // the holdback: splinters standing along the hinge where the tree tore away
      const x0 = fx - Math.round(R0 * (0.35 + r() * 0.25)), x1 = fx + Math.round(R0 * (0.15 + r() * 0.35));
      for (let x = x0; x <= x1; x++) { const hh = 2 + Math.floor(hash(x, st.x, st.y) * (R0 > 10 ? 5 : 3)); for (let k = 1; k <= hh; k++) b.set('wood', k === hh ? 6 : x < fx ? 5 : 3, P_(k === hh ? N_UP : N_SOUTH, top + k)).px(x, fcy - 1 - k); }
    }
    despeckle(b);
    // the Authority's mark, on the face, in teal crayon: never centred, never the same twice
    const ink = (x, y, k = 4) => b.set('patina', k, P_(N_UP, top, PART.PAPER)).px(x, y);
    const ox = fx + Math.round((cu - 0.1) * R0 * 0.5) + r.int(-1, 1), oy = fcy + Math.round(cv * ry * 0.4) - 1;
    if (st.mark === 'tally' && st.n !== undefined) { // strokes leaning right, 1 px apart; four and the slash for the fifth is never reached on one stump
      const n = st.tally || 1, x0 = ox - n + 1; for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) ink(x0 + k * 2 + (j === 0 ? 1 : 0), oy - 1 + j);
    } else if (st.mark === 'num' && st.n) {
      const ds = String(st.n).split('').map((c) => SLANT[c]); let x0 = ox - ds.length * 2; const slant = r() < 0.5 ? 1 : 0;
      for (let k = 0; k < ds.length; k++) { const d = ds[k], oyk = oy - 2 + (k === 1 ? r.int(0, 1) : 0); for (let j = 0; j < 4; j++) for (let q = 0; q < 3; q++) if (d[j][q] === '#') ink(x0 + q + (slant && j < 2 ? 1 : 0), oyk + j); x0 += 4; }
    } else if (st.mark === 'cross') { const s2 = R0 > 6 ? 2 : 1; for (let k = -s2; k <= s2; k++) { ink(ox + k, oy + k); ink(ox - k + 1, oy + k); } }
    return despeckle(b, (i) => b.part[i] === PART.PAPER);
  });
}

/** a stump the crew pulled whole: its root plate standing on edge, earth still in it, roots broken off round the rim, the hole in front */
function rootPlate(seed, st) {
  const r = rng(seedOf(seed, 'rootplate', st.x, st.y)), R0 = st.r + 4, Hh = Math.round(R0 * 0.85), W = R0 * 2 + 10, H = Hh + 10, cx = W >> 1, fy = H - 4, b = new Buf(W, H, cx, fy);
  // the hole: a dark scoop in front of the plate
  for (let y = fy - 1; y <= fy + 3; y++) for (let x = cx - R0 + 2; x <= cx + R0 - 2; x++) { const u = (x - cx) / (R0 - 2), v = (y - fy - 1) / 2.6; if (u * u + v * v <= 1) b.set('mire', u * u + v * v < 0.4 ? 1 : 2, P_(N_UP, 0, PART.DIRT)).px(x, y); }
  // the plate: a ragged disc on edge, earth on it, lit from the upper left
  for (let y = fy - Hh * 2; y <= fy; y++) for (let x = cx - R0 - 2; x <= cx + R0 + 2; x++) {
    const u = (x + 0.5 - cx) / R0, v = (y + 0.5 - (fy - Hh)) / Hh, e = u * u + v * v + (vnoise(x / 3, y / 3, st.x) - 0.5) * 0.35; if (e > 1 || y > fy - 1) continue;
    const s2 = e > 0.8 ? 2 : u + v < -0.5 ? 5 : u + v < 0.3 ? 4 : 3; b.set('loam', s2, P_(nid(u * 0.4, 0.8, 0.4), fy - y)).px(x, y);
  }
  // roots: broken stubs radiating from the rim, and a few strands across the face
  for (let k = 0; k < 11; k++) { const a = -3.1 + k * 0.33 + (r() - 0.5) * 0.2, l = 3 + r.int(0, 4); for (let q = 0; q < l; q++) { const x = Math.round(cx + dcos(a) * (R0 - 1 + q)), y = Math.round(fy - Hh + dsin(a) * (Hh - 1 + q * 0.8)); if (y >= fy) continue; b.set('bark', q === l - 1 ? 5 : 3, P_(N_SOUTH, fy - y)).px(x, y); } }
  for (let k = 0; k < 4; k++) { const a = r() * 6.28; for (let q = 2; q < R0 - 2; q++) b.set('bark', 4, P_(N_SOUTH, Hh)).px(Math.round(cx + dcos(a) * q), Math.round(fy - Hh + dsin(a) * q * Hh / R0)); }
  return despeckle(b);
}
/** a heap of lopped brushwood: a few clear limbs laid crossways, twigs, leaves gone brown */
function brushPile(seed, st) {
  const r = rng(seedOf(seed, 'brush', st.x, st.y)), R0 = st.r + 6, W = R0 * 2 + 8, H = R0 + 12, cx = W >> 1, fy = H - 3, b = new Buf(W, H, cx, fy);
  for (let k = 0; k < 6; k++) {
    const a = (r() - 0.5) * 0.9 + (k % 2 ? 3.14 : 0), l = R0 + r.int(-3, 4), y0 = fy - 1 - r.int(0, Math.round(R0 * 0.55)), x0 = cx - Math.round(dcos(a) * l * 0.5);
    for (let q = 0; q < l; q++) { const x = Math.round(x0 + dcos(a) * q), y = Math.round(y0 + dsin(a) * q * 0.4); b.set('bark', 5, P_(nid(-0.3, -0.5, 0.8), fy - y + 3)).px(x, y); b.set('bark', 3, P_(N_SOUTH, fy - y + 2)).px(x, y + 1); if (q === l - 1) b.set('wood', 6, P_(N_UP, fy - y + 3)).px(x, y); }
    if (r() < 0.7) { const q0 = Math.round(l * 0.5), x = Math.round(x0 + dcos(a) * q0), y = Math.round(y0 + dsin(a) * q0 * 0.4); for (let f = 1; f < 5; f++) { b.set('bark', 4, P_(N_SOUTH, fy - y + 3 + f)).px(x + f * (k % 2 ? -1 : 1), y - f); } }
  }
  for (let k = 0; k < 5; k++) cluster(b, LEAF.small[k % 4], cx - R0 + r.int(2, R0 * 2 - 4), fy - r.int(3, Math.round(R0 * 0.7)), 'loam', 5 + (k % 2), P_(nid(-0.2, -0.3, 0.9), 6, PART.FOLIAGE), r() < 0.5);
  return despeckle(b);
}
/** a cord of split wood between two stakes: the ends toward the viewer, halves and quarters, bark on their backs */
function cordwood(seed, st) {
  const r = rng(seedOf(seed, 'cord', st.x, st.y)), Wd = st.r * 2 + 8, W = Wd + 6, H = 22, cx = W >> 1, fy = H - 3, b = new Buf(W, H, cx, fy), x0 = cx - (Wd >> 1);
  for (let row = 0; row < 3; row++) for (let x = x0 + (row % 2) * 2; x < x0 + Wd - 3; x += 5) {
    const y0 = fy - 1 - row * 4, kind = r.int(0, 2);
    for (let j = 0; j < 4; j++) for (let q = 0; q < 4; q++) { const edge = j === 0 || q === (kind === 1 ? 0 : 3); if (kind === 2 && j === 0 && q > 1) continue; b.set(edge ? 'bark' : 'wood', edge ? 3 : (q + j) % 3 ? 6 : 5, P_(N_SOUTH, row * 4 + 4 - j)).px(x + q, y0 - 3 + j); }
  }
  for (const sx of [x0 - 2, x0 + Wd - 2]) for (let k = 0; k < 15; k++) { b.set('wood', 4, P_(nid(-0.7, 0.6, 0.3), k)).px(sx, fy - k); b.set('wood', 2, P_(N_SOUTH, k)).px(sx + 1, fy - k); }
  return despeckle(b);
}

// ---------------------------------------------------------------- survey stakes
/** a sawn wooden peg with a teal ribbon tied under its head (3 cels: the ribbon lifts and falls) */
export function stake(seed, k) {
  return once(`stake-${k}`, () => {
    const hold = [[22, 16, 20], [18, 22, 16], [20, 18, 24]][k % 3];
    // each stake as it was driven: its own height and lean, the ribbon tied higher or lower, long, short or torn to a stub, some with a
    // painted top, one knocked askew
    const q0 = (i) => hash(k, i, 517), H = 14 + Math.floor(q0(1) * 6), lean = q0(2) < 0.25 ? -1 : q0(2) > 0.8 ? 1 : 0, knock = q0(3) < 0.15 ? 2 * (q0(4) < 0.5 ? -1 : 1) : 0;
    const tieZ = H - 5 - Math.floor(q0(5) * 4), tlen = q0(6) < 0.2 ? 2 : 4 + Math.floor(q0(7) * 4), cap = q0(8) < 0.35;
    const xs = (z) => 3 + Math.round(((lean + knock) * z) / 18);
    const cels = [0, 1, 2].map((c) => {
      const b = new Buf(16, 26, 4, 24);
      for (let z = 0; z <= H; z++) for (let q = 0; q < 2; q++) { if (z === H && q === 1) continue; const top = cap && z > H - 3; b.set(top ? 'patina' : 'wood', top ? (q === 0 ? 5 : 3) : q === 0 ? (z > H - 3 ? 6 : 5) : 3, { n: q === 0 ? nid(-0.8, 0.4, 0.3) : N_SOUTH, z, em: 0, part: PART.PROP }).px(xs(z) + q, 24 - z); }
      b.set('wood', 4, { n: N_UP, z: 0, em: 0, part: PART.PROP }).px(1, 24).px(2, 24); b.set('wood', 2, { n: N_UP, z: 0, em: 0, part: PART.PROP }).px(5, 24).px(6, 24); // driven in: the earth heaved round the foot
      const ty = 24 - tieZ, tx = xs(tieZ) + 2; b.set('wood', 3, { n: N_SOUTH, z: tieZ, em: 0, part: PART.PROP }).px(tx - 2, ty); // the knot the ribbon is tied over
      const sh = [[0, 0, 1, 1, 2, 2, 3, 3], [0, 0, 0, -1, -1, 0, 0, 1], [0, 1, 2, 2, 3, 4, 4, 5]][(c + k) % 3];
      const fade = q0(9) < 0.3, lost = q0(9) > 0.88; if (!lost) for (let i = 0; i < tlen; i++) { const x = tx + i, y = ty + sh[i]; b.set('patina', fade ? 5 : 6, { n: N_BILL, z: 24 - y, em: 0, part: PART.PROP }).px(x, y); b.set('patina', fade ? 3 : 4, { n: N_BILL, z: 23 - y, em: 0, part: PART.PROP }).px(x, y + 1); }
      return b;
    });
    return { cels, hold };
  });
}

// ---------------------------------------------------------------- the sawpit
/**
 * The pit, baked into the floor: a dark rectangular hole; its far wall shored with planks (three courses, lit on their top edges, two
 * posts holding them), the floor of the pit in its own shade, a heap of pale sawdust under the cut, a crumbling lip on the near edge.
 */
export function sawpitFloor(floor, K, dress, m, w) {
  const x0 = K.x - (K.w >> 1), y0 = K.y - (K.h >> 1), o = (part, n = N_UP, z = 0) => ({ n, z, em: 0, part }), kerf = Math.round(x0 + K.w * 0.62);
  for (let y = y0; y < y0 + K.h; y++) for (let x = x0; x < x0 + K.w; x++) {
    const i = y * w + x; if (!m.pit[i]) continue; const dy = y - y0;
    if (dy < 9) { const c = dy % 3; floor.set('wood', c === 2 ? 1 : c === 0 ? 4 : 3, o(PART.PROP, N_SOUTH, 9 - dy)).px(x, y); } // the shoring, facing the viewer
    else floor.set('mire', dy < 12 ? 1 : 2, o(PART.DIRT)).px(x, y); // the pit floor, darkest under the far wall
    dress.mark(x, y);
  }
  for (const px of [x0 + 4, x0 + K.w - 6]) for (let dy = 0; dy < 10; dy++) floor.set('wood', 2, o(PART.PROP, N_SOUTH, 9 - dy)).px(px, y0 + dy).px(px + 1, y0 + dy); // the posts
  // sawdust fallen through the cut: a pale cone on the pit floor under the kerf
  for (let y = y0 + K.h - 6; y < y0 + K.h - 1; y++) { const hw = 3 + (y - (y0 + K.h - 6)) * 2 + ((y * 5) % 3); for (let x = kerf - hw + 1; x <= kerf + hw + 2; x++) if (m.pit[y * w + x]) floor.set('wood', y === y0 + K.h - 6 || Math.abs(x - kerf) > hw - 2 ? 5 : 6, o(PART.LITTER)).px(x, y); }
  for (let x = x0 + 1; x < x0 + K.w - 1; x++) { const y = y0 + K.h - 1; if (m.pit[y * w + x] && (x * 7) % 5) floor.set('mire', 4, o(PART.DIRT)).px(x, y); } // the near lip
}
/** the log across the pit, resting low on two cross timbers; the long saw standing in its cut, the tiller handle on top, the box below */
export function sawpit(seed, K) {
  const parts = once('sawpit-' + seed, () => {
    const W = K.w + 24, F = 34, H = F + 18, b = new Buf(W, H, W >> 1, F), r0 = 4, LZ = 1 + r0, xL = 1, xR = W - 2, cy = F + 2 - LZ, ox = (W >> 1) - K.x;
    const put = (rp, st, n, z, x, y, part = PART.PROP) => b.set(rp, st, { n, z: Math.max(0, Math.round(z)), em: 0, part }).px(x, y);
    const x0 = K.x - (K.w >> 1) + ox, y0 = F - (K.h >> 1), kerf = Math.round(x0 + K.w * 0.62);
    // the cross timbers: two squared beams lying north-south over the hole, the log rests on them
    for (const tx of [x0 + 7, x0 + K.w - 10]) { for (let y = y0 - 2; y <= y0 + K.h + 1; y++) for (let q = 0; q < 4; q++) put('wood', q === 3 ? 2 : q === 0 ? 4 : 3, q === 3 ? nid(0.8, 0.2, 0.4) : N_UP, 1, tx + q, y - 1); for (let q = 0; q < 4; q++) put('wood', q === 3 ? 3 : 5, N_SOUTH, 1, tx + q, y0 + K.h + 1); } // flat beams, their sawn ends toward the viewer
    // the saw below the log, down in the pit, and its box handle
    for (let y = cy + r0 + 1; y <= F + 12; y++) { put('iron', 3, nid(-0.6, 0.6, 0.3), 2, kerf, y, PART.METAL); put('iron', 2, N_SOUTH, 2, kerf + 1, y, PART.METAL); }
    for (let q = -2; q <= 3; q++) put('wood', 3, N_SOUTH, 1, kerf + q, F + 13);
    // the log: bark lit along its top, darker on its belly, sawn ends pale, a pale kerf two thirds along where the saw stands
    for (let x = xL; x <= xR; x++) for (let k = -r0; k <= r0; k++) {
      const u = k / r0; let st = u < -0.45 ? 5 : u < 0.2 ? 4 : u < 0.7 ? 3 : 2; if ((x * 5 + Math.round(k * 3)) % 23 === 0) st = Math.max(1, st - 1);
      put('bark', st, nid(0, u, Math.sqrt(Math.max(0.05, 1 - u * u))), LZ - k, x, cy + k);
    }
    for (const ex of [xL, xR]) for (let k = -r0; k <= r0; k++) { const d = Math.abs(k) / r0; put(d > 0.8 ? 'bark' : 'wood', d > 0.8 ? 3 : d < 0.25 ? 4 : 6, nid(ex === xL ? -0.8 : 0.8, 0.3, 0.3), LZ - k, ex, cy + k); }
    for (let k = -r0 + 1; k <= r0; k++) put('wood', 6, N_SOUTH, LZ - k, kerf + 2, cy + k);
    // the saw above the log, and the tiller: a crossbar the top sawyer holds
    const yT = cy - r0 - 13;
    for (let y = yT; y < cy - r0 + 1; y++) { put('iron', y < yT + 3 ? 5 : 4, nid(-0.6, 0.6, 0.3), F - y, kerf, y, PART.METAL); put('iron', 2, N_SOUTH, F - y, kerf + 1, y, PART.METAL); }
    for (let q = -4; q <= 5; q++) { put('wood', 5, N_UP, F - yT + 2, kerf + q, yT - 2); put('wood', 3, N_SOUTH, F - yT + 1, kerf + q, yT - 1); }
    put('wood', 4, N_SOUTH, F - yT, kerf, yT); put('wood', 4, N_SOUTH, F - yT, kerf + 1, yT);
    return despeckle(b, (i) => b.part[i] === PART.METAL);
  });
  return [{ id: 'sawpit', kind: 'sawpit', buf: parts, gx: K.x, gy: K.y + 2 }];
}

// ---------------------------------------------------------------- the site tent
/**
 * A ridge tent with its gable and door toward the viewer: the west slope in the light, the east slope a step down, seams down both,
 * the front pole in the doorway, the flaps tied back on a dark inside, short walls, guy lines to pegs, and a crooked lantern post at the
 * front east corner with an arm and a hook (the lantern itself is its own sprite, it flickers).
 */
export function tent(seed, T) {
  return once('tent-' + seed, () => {
    const half = (T.w >> 1) - 5, ridge = 40, eave = 9, D = T.d - 4, W = T.w + 10, H = ridge + D + 12, cx = W >> 1, F = H - 4, b = new Buf(W, H, cx, F);
    const c = (s, n, part = PART.PROP) => ({ n, z: -1, em: 0, part, s });
    const put = (rp, s, n, z, x, y, part = PART.PROP) => b.set(rp, s, { n, z: Math.max(0, Math.round(z)), em: 0, part }).px(x, y);
    void c;
    // the roof slopes, back to front: each slope is the set of ground points (gx in -half..half, gy in -D..0) raised to the roof height
    for (let gy = -D; gy <= 0; gy++) for (let gxx = -half; gxx <= half; gxx++) {
      const zr = eave + (ridge - eave) * (1 - Math.abs(gxx) / half), x = cx + gxx, y = F + gy - Math.round(zr), west = gxx < 0;
      const seam = (Math.abs(gxx) % 9 === 4) && Math.abs(gxx) < half - 2;
      let s = west ? 6 : 4; if (seam) s -= 1; if (Math.abs(gxx) <= 1) s = 6; // the ridge rope is lit
      if (gy === -D) s = west ? 5 : 3; // the back edge
      put('canvas', s, west ? nid(-0.55, -0.15, 0.82) : nid(0.55, -0.15, 0.82), zr, x, y);
      // the short walls under the eaves, seen at the sides
      if (Math.abs(gxx) === half) for (let z = 0; z < eave; z++) put('canvas', west ? 4 : 2, west ? nid(-0.9, 0.2, 0.3) : nid(0.9, 0.2, 0.3), z, x + (west ? -1 : 1), F + gy - z);
    }
    // the gable: a triangle facing south, the door split by the pole, flaps tied back
    for (let y = F - ridge; y <= F; y++) {
      const k = F - y, hw = k <= eave ? half : Math.round(half * (1 - (k - eave) / (ridge - eave)));
      for (let x = cx - hw; x <= cx + hw; x++) {
        const dx = x - cx, door = k < ridge - 9 && Math.abs(dx) < (ridge - 9 - k) * 0.55 + 2, flap = !door && k < ridge - 6 && Math.abs(dx) < (ridge - 6 - k) * 0.55 + 6;
        if (door) put(k < 3 ? 'mire' : 'canvas', k < 3 ? 1 : 1, N_SOUTH, k, x, y); // the dark inside
        else if (flap) put('canvas', (dx < 0 ? 5 : 4) - ((x + k) % 5 === 0 ? 1 : 0), N_SOUTH, k, x, y); // the tied-back flaps, folded
        else put('canvas', Math.abs(dx) > hw - 1 ? (dx < 0 ? 6 : 4) : dx < 0 ? 5 : 5, N_SOUTH, k, x, y);
      }
    }
    // inside the door: the ghost of a cot and a crate, two steps up from black, so it reads as a room and not a hole
    for (let x = cx - 9; x <= cx - 3; x++) put('canvas', 2, N_SOUTH, 3, x, F - 4);
    for (let x = cx + 4; x <= cx + 8; x++) for (let y = F - 7; y <= F - 2; y++) put('wood', y === F - 7 ? 3 : 2, N_SOUTH, F - y, x, y);
    // the front pole, apex to ground, and its ties
    for (let k = 0; k <= ridge + 2; k++) put('wood', k > ridge ? 5 : 4, nid(-0.7, 0.6, 0.3), k, cx, F - k), put('wood', 2, N_SOUTH, k, cx + 1, F - k);
    for (const dx of [-3, 3]) put('canvas', 3, N_SOUTH, 20, cx + dx, F - 20);
    // guy lines from the gable's corners to pegs out front and to the side
    const line = (xa, ya, za, xb, yb) => { const n = Math.max(Math.abs(xb - xa), Math.abs(yb - ya)); for (let q = 0; q <= n; q++) { const x = Math.round(xa + ((xb - xa) * q) / n), y = Math.round(ya + ((yb - ya) * q) / n); put('wood', 5, N_BILL, za * (1 - q / n), x, y); } put('wood', 3, N_UP, 0, xb, yb); put('wood', 3, N_UP, 1, xb, yb - 1); };
    line(cx - half, F - eave, eave, cx - half - 4, F + 2); line(cx, F - ridge - 1, ridge, cx - 2, F - ridge - 1 + 0); void line;
    // the lantern post at the front east corner: crooked, an arm toward the door, a hook
    const px = cx + half + 1;
    for (let k = 0; k <= 30; k++) { const x = px + (k > 18 ? 1 : 0); put('wood', 4, nid(-0.7, 0.6, 0.3), k, x, F + 1 - k); put('wood', 2, N_SOUTH, k, x + 1, F + 1 - k); }
    for (let q = 0; q < 6; q++) put('wood', q === 5 ? 3 : 4, N_SOUTH, 30, px + 1 - q, F + 1 - 30 + (q > 3 ? 1 : 0));
    put('iron', 3, N_SOUTH, 28, px - 4, F + 1 - 28); put('iron', 3, N_SOUTH, 27, px - 4, F + 1 - 27);
    // the Authority's board on the gable: a small plaque, smudge for letters
    stampAt(b, ['aaaaaaa', 'abcbcba', 'aaaaaaa'], leg({ a: 'patina 3', b: 'paper 6', c: 'soot 3' }, { n: N_SOUTH, z: 26, em: 0, part: PART.PAPER }), cx - 3 - 9, F - 28);
    return despeckle(b, (i) => b.part[i] === PART.PAPER || b.part[i] === PART.METAL);
  });
}
/** a loose corner of the east flap that lifts in the wind (3 cels) */
export function tentFlap(seed) {
  return once('flap-' + seed, () => {
    const shapes = [['aab', 'abb', 'bb.'], ['aabb', 'abb.', 'b...'], ['aab', 'abb', 'abb', '.b.']];
    const cels = shapes.map((m) => fromMap(m, leg({ a: 'canvas 4', b: 'canvas 3' }, { n: N_SOUTH, z: 6, em: 0, part: PART.PROP }), 1, m.length - 1));
    return { cels, hold: [40, 14, 26] };
  });
}
/** the oil lantern hanging from the hook: an iron frame, warm glass, the flame flickering by a pixel (3 cels) */
export function lanternAnim() {
  return once('lantern-anim', () => {
    const base = ['..a..', '.aaa.', 'abbba', '.cdc.', '.cec.', '.cdc.', 'abbba', '.aba.'];
    const flames = [['.cec.', '.cec.', '.cec.'], ['.ccc.', '.cec.', '.cec.'], ['.cec.', '.cec.', '.ccc.']]; // the wick's flame, a column that dips
    const lg = { a: ['iron', 2, { n: N_BILL, z: -1, em: 0, part: PART.METAL }], b: ['iron', 4, { n: N_BILL, z: -1, em: 0, part: PART.METAL }], c: ['petal', 6, { n: N_BILL, z: -1, em: 110, part: PART.GLOW }], d: ['petal', 7, { n: N_BILL, z: -1, em: 150, part: PART.GLOW }], e: ['flame', 6, { n: N_BILL, z: -1, em: 255, part: PART.FLAME }] };
    const cels = flames.map((f) => fromMap([...base.slice(0, 3), ...f, ...base.slice(6)], lg, 2, 7));
    return { cels, hold: [9, 7, 11] };
  });
}

// ---------------------------------------------------------------- the trestle table
export function table(seed) {
  return once('table-' + seed, () => {
    const b = new Buf(36, 22, 18, 19);
    for (const lx of [5, 30]) for (let k = 0; k <= 9; k++) { b.set('wood', 3, { n: N_SOUTH, z: k, em: 0, part: PART.PROP }).px(lx - 2 + Math.round(k * 0.4), 19 - k).px(lx + 2 - Math.round(k * 0.4), 19 - k); }
    b.set('wood', 6, { n: N_UP, z: 10, em: 0, part: PART.PROP }).rect(1, 6, 34, 4); b.set('wood', 5, { n: N_UP, z: 10, em: 0, part: PART.PROP }).rect(1, 8, 34, 1);
    b.set('wood', 3, { n: N_SOUTH, z: 9, em: 0, part: PART.PROP }).rect(1, 10, 34, 1); b.set('wood', 2, { n: N_SOUTH, z: 8, em: 0, part: PART.PROP }).rect(2, 11, 32, 1);
    // the rolled plan, its end showing the spiral, a weight on a loose sheet, the ink stamp and its pad
    stampAt(b, ['.aaaaaaaaaaab', 'abbbbbbbbbbcd', '.aaaaaaaaaaab'], leg({ a: 'paper 5', b: 'paper 6', c: 'paper 4', d: 'paper 3' }, { n: N_UP, z: 12, em: 0, part: PART.PAPER }), 3, 4);
    stampAt(b, ['aaaaa', 'abbba', 'aaaaa'], leg({ a: 'paper 6', b: 'paper 4' }, { n: N_UP, z: 11, em: 0, part: PART.PAPER }), 19, 6);
    stampAt(b, ['.a.', 'aba'], leg({ a: 'stone 3', b: 'stone 5' }, { n: N_UP, z: 12, em: 0, part: PART.STONE }), 21, 4);
    stampAt(b, ['.a.', '.a.', 'bbb', 'ccc'], leg({ a: 'wood 4', b: 'iron 4', c: 'soot 2' }, { n: N_BILL, z: 13, em: 0, part: PART.METAL }), 28, 3);
    stampAt(b, ['dddd', 'eeee'], leg({ d: 'soot 3', e: 'soot 1' }, { n: N_UP, z: 11, em: 0, part: PART.METAL }), 30, 7);
    return b;
  });
}

// ---------------------------------------------------------------- the kettle on its small fire
/** the pit: a ring of ash, a few stones round it, charred sticks with ember ends. Baked into the floor (flat). */
export function kettlePit(floor, K, dress) {
  const o = (part, em = 0, n = N_UP, z = 0) => ({ n, z, em, part });
  for (let y = K.y - 6; y <= K.y + 6; y++) for (let x = K.x - 8; x <= K.x + 8; x++) { const u = (x + 0.5 - K.x) / 8, v = (y + 0.5 - K.y) / 6; if (u * u + v * v > 1) continue; floor.set('ash', u * u + v * v < 0.4 ? 3 : 4, o(PART.ASH)).px(x, y); dress.mark(x, y); }
  for (const [dx, dy] of [[-8, -1], [-6, 4], [0, 6], [6, 4], [8, -2], [3, -6], [-4, -6]]) { const x = K.x + dx, y = K.y + dy; floor.set('stone', 5, o(PART.STONE, 0, N_UP, 2)).px(x, y - 1).px(x + 1, y - 1); floor.set('stone', 3, o(PART.STONE, 0, N_SOUTH, 1)).px(x, y).px(x + 1, y); dress.mark(x, y); }
  for (const [[x0, y0], [x1, y1]] of [[[K.x - 5, K.y + 2], [K.x + 4, K.y - 1]], [[K.x - 4, K.y - 2], [K.x + 5, K.y + 2]]]) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let q = 0; q <= n; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / n), y = Math.round(y0 + ((y1 - y0) * q) / n); floor.set('soot', 2, o(PART.PROP)).px(x, y); if (q === 0 || q === n) floor.set('flame', 2, o(PART.FLAME, 110)).px(x, y); }
  }
}
/** small ragged flames for the kettle fire (4 cels), three flat tones, emissive */
export function smallFlame() {
  return once('small-flame', () => {
    const C = [
      ['...a....', '..aa..a.', '..ab.aa.', '.abb.ab.', '.abcbbba', 'abccccba', 'abcccbba', '.abbbba.'],
      ['.....a..', '.a..aa..', '.aa.ab..', '.ab.abb.', 'aabbcbba', 'abccccba', 'abccccba', '.abbbba.'],
      ['..a.....', '..aa.a..', '.aab.aa.', '.abbaab.', '.abccbba', 'abcccbba', 'abccccba', '.aabbba.'],
      ['....a...', '.a..aa..', '.aa.aba.', 'aab.abb.', 'abbcbbba', 'abccccba', 'abcccbba', '.abbbaa.'],
    ];
    const lg = leg({ a: 'flame 3 170', b: 'flame 5 220', c: 'flame 7 255' }, { n: N_BILL, z: -1, em: 0, part: PART.FLAME });
    return { cels: C.map((m) => fromMap(m, lg, 4, 7)), hold: [6, 7, 5, 7] };
  });
}
/** the kettle hung over the fire from a tripod of three sticks: iron body, a spout, a lid knob, a bail handle */
export function kettle(seed) {
  return once('kettle-' + seed, () => {
    const b = new Buf(28, 34, 14, 31), o = (part, n = N_BILL) => ({ n, z: -1, em: 0, part });
    // the tripod: two legs seen, a third behind, meeting at the top
    for (const [x0, x1] of [[2, 13], [26, 15], [18, 14]]) { const n = 30; for (let q = 0; q <= n; q++) { const x = Math.round(x0 + ((x1 - x0) * q) / n), y = 31 - q; b.set('wood', x0 === 18 ? 2 : 4, o(PART.PROP, N_SOUTH)).px(x, y); if (x0 !== 18 && q < n - 2) b.set('wood', 2, o(PART.PROP, N_SOUTH)).px(x + (x0 < x1 ? 1 : -1), y); } }
    b.set('wood', 5, o(PART.PROP, N_UP)).rect(12, 0, 4, 2);
    for (let y = 2; y <= 13; y++) b.set('iron', (y >> 1) % 2 ? 3 : 5, o(PART.METAL)).px(14, y); // the chain, two pixels a link
    stampAt(b, ['..aaaa...', '.a....a..', '..bccb...', '.bccccb..', 'bccdcccbe', 'bcccccbbe', 'bbcccbbb.', '.bbbbbb..'], leg({ a: 'iron 4', b: 'iron 2', c: 'iron 3', d: 'iron 5', e: 'iron 4' }, o(PART.METAL)), 10, 13);
    return despeckle(b, (i) => b.part[i] === PART.METAL);
  });
}

// ---------------------------------------------------------------- the log stack
/**
 * Sawn trunks piled with their ends toward the viewer (four, three, two), chained over, each end ringed and stamped with the
 * Authority's mark. The bark of each log shows above its end, running back north. Chocks at the foot.
 */
export function logStack(seed, S) {
  return once('stack-' + seed, () => {
    const r = rng(seedOf(seed, 'stack')), R0 = 9, D = S.d - 6, W = S.w + 6, H = 3 * R0 * 2 + D + 10, cx = W >> 1, F = H - 3, b = new Buf(W, H, cx, F);
    const logs = []; // [x, z of centre]
    for (let k = 0; k < 4; k++) logs.push([cx - 27 + k * 18 + r.int(-1, 1), R0]);
    for (let k = 0; k < 3; k++) logs.push([cx - 18 + k * 18 + r.int(-1, 1), R0 + 15]);
    for (let k = 0; k < 2; k++) logs.push([cx - 9 + k * 18 + r.int(-1, 1), R0 + 30]);
    // back to front by height: the bodies first (their bark running north), then the ends
    for (const [lx, lz] of logs) for (let gy = -D; gy <= 0; gy++) for (let q = -R0; q <= R0; q++) {
      const u = q / R0, zt = lz + R0 * Math.sqrt(Math.max(0, 1 - u * u)), x = lx + q, y = F + gy - Math.round(zt); let s = u < -0.4 ? 5 : u < 0.3 ? 4 : 3; if ((q + 40) % 5 === 0 && Math.abs(u) < 0.8) s--; if (gy === -D) s = Math.min(s, 3);
      b.set('bark', s, { n: nid(u * 0.8, -0.2, 0.6), z: Math.round(zt), em: 0, part: PART.PROP }).px(x, y);
    }
    // every end its own log: its own girth, its heart off centre, a few broken growth lines, some greyed where they lay longest, a split
    logs.forEach(([lx, lz], k) => {
      const Rk = R0 - (r() < 0.5 ? 1 : 0) - (r() < 0.2 ? 1 : 0), cu = (r() - 0.5) * 0.5, cv = (r() - 0.5) * 0.5, rings = 2.5 + r() * 3, grey = r() < 0.3, [lo, hi] = grey ? [4, 5] : [5, 6], split = r() < 0.3 ? r() * 3.1416 : -1;
      for (let j = -Rk; j <= Rk; j++) for (let q = -Rk; q <= Rk; q++) {
        const d = Math.sqrt(q * q + j * j) / (Rk + 0.3); if (d > 1) continue; const x = lx + q, y = F - lz + j;
        let rp = grey ? 'dun' : 'wood', s = hi;
        if (d > 0.84) { rp = 'bark'; s = q + j < -6 ? 4 : 2; }
        else { const u = q / Rk - cu, v = j / Rk - cv, dh = Math.sqrt(u * u + v * v), t = dh * rings, kk = Math.round(t); if (kk > 0 && Math.abs(t - kk) < 0.17 && hash(kk, k, Math.floor(Math.atan2(v, u) * 1.6)) < 0.7) s = lo; if (dh < 0.13) s = lo - 1;
          if (split >= 0 && Math.abs(u * Math.sin(split) - v * Math.cos(split)) * Rk < 0.55 && dh < 0.85) s = lo - 2; }
        b.set(rp, s, { n: N_SOUTH, z: lz - j, em: 0, part: PART.PROP }).px(x, y);
      }
      // the stamp: the Authority's mark burnt in, a small square, on most ends and never in the same place
      if (r() < 0.45) { const sx = lx - 3 + r.int(0, 3), sy = F - lz - 3 + r.int(0, 3); stampAt(b, ['aaa', 'a.a', 'aaa'], leg({ a: 'soot 3' }, { n: N_SOUTH, z: lz, em: 0, part: PART.PAPER }), sx, sy); } // burnt in: a brand, not paint
    });
    // the chain: links over the front, from the foot at each side up to the top log, iron 2 and 5 alternating
    const chain = (xa, za, xb, zb) => { const n = Math.max(Math.abs(xb - xa), Math.abs(zb - za)); for (let q = 0; q <= n; q++) { const x = Math.round(xa + ((xb - xa) * q) / n), z = Math.round(za + ((zb - za) * q) / n); b.set('iron', q % 3 === 0 ? 2 : 5, { n: N_SOUTH, z: z + 1, em: 0, part: PART.METAL }).px(x, F - z); } };
    chain(cx - 36, 2, cx - 10, R0 * 2 + 30); chain(cx + 36, 2, cx + 10, R0 * 2 + 30); chain(cx - 10, R0 * 2 + 30, cx + 10, R0 * 2 + 30);
    // chocks
    for (const x of [cx - 38, cx + 35]) stampAt(b, ['.a', 'ab', 'bb'], leg({ a: 'wood 5', b: 'wood 3' }, { n: N_SOUTH, z: 1, em: 0, part: PART.PROP }), x, F - 2);
    return despeckle(b, (i) => b.part[i] === PART.METAL || b.part[i] === PART.PAPER);
  });
}

// ---------------------------------------------------------------- the north fence and the gate
/** stake-and-rope fence along the north foot line, cut into 64 px sprites; the gate: two tall posts on the east edge, a notice. -> sprites */
export function fence(seed, room) {
  const F = room.features, y0 = F.fenceY, out = [], r = rng(seedOf(seed, 'fence')), posts = [];
  for (let x = 6; x < 596; x += 26 + r.int(-3, 3)) posts.push([x, y0 + r.int(-1, 1), 14 + r.int(0, 3)]);
  for (let c = 0; c * 64 < 600; c++) {
    const xa = c * 64, xb = xa + 64, b = new Buf(70, 26, 0, 22); b.ox = 0; b.oy = 22;
    const put = (rp, s, n, z, x, y, part = PART.PROP) => { const X = x - xa, Y = y - y0 + 22; if (X < 0 || X >= 70 || Y < 0 || Y >= 26) return; b.set(rp, s, { n, z, em: 0, part }).px(X, Y); };
    for (let k = 0; k < posts.length; k++) {
      const [px, py, ph] = posts[k]; if (px < xa - 30 || px > xb + 30) continue;
      if (px >= xa && px < xb) for (let z = 0; z <= ph; z++) { put('wood', z > ph - 1 ? 6 : 4, nid(-0.7, 0.6, 0.3), z, px, py - z); put('wood', z < 2 ? 1 : 2, N_SOUTH, z, px + 1, py - z); }
      if (k + 1 < posts.length) { // the rope to the next post, sagging, pale hemp with a dark underside
        const [qx, qy] = posts[k + 1], n = qx - px;
        for (let q = 1; q < n; q++) { const t = q / n, x = px + q; if (x < xa || x >= xb) continue; const sag = Math.round(4 * t * (1 - t) * 2), y = Math.round(py + (qy - py) * t) - 11 + sag; put('wood', 6, N_BILL, 11 - sag, x, y); put('wood', 3, N_BILL, 10 - sag, x, y + 1); }
      }
    }
    out.push({ id: `fence-${c}`, kind: 'fence', buf: despeckle(b), gx: xa, gy: y0 + 1 });
  }
  // the gate: two tall posts either side of the ruts' way out, the south one carrying a notice that faces the field
  const g = F.gate;
  for (const [id, gy, sign] of [['gate-n', g.y0, false], ['gate-s', g.y1, true]]) {
    const b = new Buf(26, 40, 5, 37);
    for (let z = 0; z <= 32; z++) { b.set('wood', z > 31 ? 6 : 4, { n: nid(-0.7, 0.6, 0.3), z, em: 0, part: PART.PROP }).px(5, 37 - z).px(6, 37 - z); b.set('wood', 2, { n: N_SOUTH, z, em: 0, part: PART.PROP }).px(7, 37 - z); }
    if (sign) stampAt(b, ['aaaaaaaaaaaaa', 'abbbbbbbbbbba', 'abcbccbcbbbba', 'abbbbbbbbcbba', 'abccbcbbcccba', 'abbbbbbbbcbba', 'aaaaaaaaaaaaa'], leg({ a: 'wood 3', b: 'paper 6', c: 'soot 3' }, { n: N_SOUTH, z: 24, em: 0, part: PART.PAPER }), 8, 10);
    else for (let q = 0; q < 7; q++) b.set('wood', 6, { n: N_BILL, z: 14 - q, em: 0, part: PART.PROP }).px(8 + q, 23 + q); // the rope gate, unhooked and hanging
    out.push({ id, kind: 'gate', buf: despeckle(b, (i) => b.part[i] === PART.PAPER), gx: g.x, gy });
  }
  return out;
}

export const TPROPS = { stump, stake, sawpitFloor, sawpit, tent, tentFlap, lanternAnim, table, kettlePit, smallFlame, kettle, logStack, fence };
void dsin; void hash;
