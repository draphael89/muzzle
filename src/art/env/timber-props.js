// Props of the Timberline: stumps with chalk numbers, survey stakes with ribbons, the sawpit (pit, log on trestles, the two-man saw),
// the site tent (canvas, poles, the lantern post), the trestle table (a rolled plan, an ink stamp), the kettle on its small fire, the
// chained log stack with stamped ends, the north fence and the gate. Each draw returns a Buf anchored at its ground point. Memoised.
import { Buf, PART, N_UP, N_SOUTH, N_BILL, nid, rng, seedOf, fromMap, leg, stampAt, hash, dsin, dcos, despeckle, vnoise } from './kit.js';

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };

// a 3x5 chalk hand for stump numbers (drawn, not typeset: uneven on purpose)
const DIGITS = {
  0: ['##.', '#.#', '#.#', '.##'], 1: ['.#', '##', '.#', '.#'], 2: ['##.', '..#', '.#.', '###'], 3: ['##.', '.##', '..#', '##.'], 4: ['#.#', '#.#', '.##', '..#'],
  5: ['###', '##.', '..#', '##.'], 6: ['.#.', '#..', '###', '.##'], 7: ['###', '..#', '.#.', '.#.'], 8: ['.#.', '#.#', '.#.', '###'], 9: ['##.', '###', '..#', '.#.'],
};

// ---------------------------------------------------------------- stumps
/** a sawn stump: a short bark cylinder with root flares, a pale ringed face, a chalk number on the side toward the viewer */
export function stump(seed, st) {
  return once(`stump-${seed}-${st.x}-${st.y}-${st.r}-${st.n}-${!!st.big}`, () => {
    const r = rng(seedOf(seed, 'tstump', st.x, st.y)), R0 = st.r, ry = Math.max(3, Math.round(R0 * 0.55)), top = st.big ? 12 : 3 + Math.round(R0 * 0.45);
    const W = R0 * 2 + 12, H = top + ry * 2 + 8, cx = W >> 1, fy = H - 3, b = new Buf(W, H, cx, fy);
    // root flares at the foot, toward the viewer's side and the flanks
    const flares = st.big ? [[-2.8, 8], [-0.5, 7], [0.6, 9], [2.3, 7], [1.5, 6], [-1.6, 5]] : [[-2.7, 3], [0.5, 4], [2.3, 3], [1.4, 2 + r.int(0, 2)]];
    for (const [a, l] of flares) for (let k = 0; k < l; k++) {
      const x = Math.round(cx + dcos(a) * (R0 - 1 + k)), y = Math.round(fy + dsin(a) * (ry + k * 0.45)), wd = Math.max(1, (st.big ? 3 : 2) - (k >> 1));
      for (let q = 0; q < wd; q++) b.set('bark', q === 0 ? 4 : 3, { n: nid(dcos(a), dsin(a) + 0.4, 0.5), z: Math.max(0, 2 - (k >> 2)), em: 0, part: PART.PROP }).px(x, y - q);
    }
    // the side: a cylinder lit from the upper left, bark plates (a groove every 4-5 px), dark where it meets the ground
    for (let x = cx - R0; x <= cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0; if (Math.abs(u) > 1) continue; const dy = Math.round(Math.sqrt(1 - u * u) * ry), yTop = fy - top + dy, yFoot = fy + dy;
      const groove = (x - cx + 41) % (st.big ? 5 : 4) === 0 && Math.abs(u) < 0.9;
      for (let y = yTop; y <= yFoot; y++) { let s = u < -0.45 ? 4 : u < 0.4 ? 3 : 2; if (groove && y > yTop + 1) s -= 1; if (y >= yFoot - 1) s = Math.min(s, 2); b.set('bark', Math.max(1, s), { n: nid(u * 0.95, Math.sqrt(1 - u * u), 0.1), z: yFoot - y, em: 0, part: PART.PROP }).px(x, y); }
    }
    // the face: fresh-sawn, pale, rings round a darker heart, a bark rim lit on its far (north-west) edge
    const fcy = fy - top;
    // each tree grew its own way: the heart off centre, its own count of rings, some faces weathered grey, some torn where the hinge broke
    const cu = (r() - 0.5) * 0.45, cv = (r() - 0.5) * 0.45, rings = st.big ? 9 : 3.2 + r() * 2.8, kind = st.big ? 'clean' : r() < 0.28 ? 'torn' : r() < 0.35 ? 'old' : 'clean';
    const [lo, hi] = kind === 'old' ? [4, 5] : [5, 6];
    for (let y = fcy - ry; y <= fcy + ry; y++) for (let x = cx - R0; x <= cx + R0; x++) {
      const u = (x + 0.5 - cx) / R0, v = (y + 0.5 - fcy) / (ry + 0.3), d = Math.sqrt(u * u + v * v); if (d > 1) continue;
      let rp = 'wood', s;
      if (d > 0.84) { rp = 'bark'; s = u + v < -0.5 ? 5 : 3; }
      else { const dh = Math.sqrt((u - cu) ** 2 + (v - cv) ** 2); const ring = Math.floor(dh * rings + (hash(Math.round(u * 6), Math.round(v * 6), st.n) < 0.12 ? 1 : 0)); s = ring % 2 ? lo : hi; if (dh < 0.14) s = lo - 1; }
      b.set(rp, s, { n: N_UP, z: top, em: 0, part: PART.PROP }).px(x, y);
    }
    if (st.big) { // the felling cut: the face steps down along a hinge line toward the viewer, a dark strip of the back cut
      for (let x = cx - R0 + 3; x <= cx + R0 - 3; x++) { const y = fcy + Math.round(ry * 0.35) + ((x * 7) % 11 === 0 ? 1 : 0); b.set('wood', 3, { n: N_SOUTH, z: top, em: 0, part: PART.PROP }).px(x, y); }
    } else if (R0 >= 7 && r() < 0.5) { const a = r() * 6.283; for (let k = 1; k < R0 - 2; k++) b.set('wood', 3, { n: N_UP, z: top, em: 0, part: PART.PROP }).px(cx + Math.round(dcos(a) * k), fcy + Math.round(dsin(a) * k * 0.55)).px(cx + Math.round(dcos(a) * k) + 1, fcy + Math.round(dsin(a) * k * 0.55)); } // a drying check across the face
    if (kind === 'torn') { // the holdback: splinters left standing along the hinge where the tree tore away
      const x0 = cx - Math.round(R0 * (0.3 + r() * 0.3)), x1 = cx + Math.round(R0 * (0.2 + r() * 0.3));
      for (let x = x0; x <= x1; x++) { const hh = 2 + Math.floor(hash(x, st.x, st.y) * 3); for (let k = 1; k <= hh; k++) b.set('wood', k === hh ? 6 : x < cx ? 5 : 3, { n: k === hh ? N_UP : N_SOUTH, z: top + k, em: 0, part: PART.PROP }).px(x, fcy - k); }
    }
    despeckle(b); // lone ring and bark pixels go to their neighbours' tone before the chalk goes on
    // the chalk number on the side, a little off centre, mist 6 on the dark bark
    //   written by a hand in a hurry: the digits climb to the right, the second one a pixel off its line, some underscored; the
    //   smallest stumps get only a tick (the tally counts them, the number is in the book)
    if (st.n && R0 >= 7) {
      const ds = String(st.n).split('').map((c) => DIGITS[c]), wds = ds.map((d) => d[0].length), tw = wds.reduce((a, v) => a + v, 0) + ds.length - 1;
      let x0 = cx - (tw >> 1) - 2 + r.int(0, 3); const y0 = fy - top + ry + 1 + Math.max(0, ((top - 5) >> 1)), climb = r() < 0.6 ? -1 : 0, under = r() < 0.4;
      const ch = (x, y) => b.set('mist', 6, { n: N_SOUTH, z: Math.max(1, fy + ry - y - ry), em: 0, part: PART.PAPER }).px(x, y);
      const xs = x0;
      for (let k = 0; k < ds.length; k++) { const d = ds[k], oy = k * climb + (k === 1 && st.n % 3 === 0 ? 1 : 0); for (let j = 0; j < d.length; j++) for (let q = 0; q < d[j].length; q++) if (d[j][q] === '#') ch(x0 + q, y0 + j + oy); x0 += wds[k] + 1; }
      if (under) for (let x = xs - 1; x < x0; x++) ch(x, y0 + 6 + (ds.length - 1) * climb + (x > (xs + x0) / 2 ? climb : 0));
    } else if (st.n) { const tx = cx - 1 + r.int(-1, 1), ty = fy - top + ry + 2 + ((top - 3) >> 1); for (let k = 0; k < 3; k++) b.set('mist', 6, { n: N_SOUTH, z: 2, em: 0, part: PART.PAPER }).px(tx + k, ty + (k < 1 ? 0 : 1 - k + 1)).px(tx + k, ty + 1 + (k < 1 ? 0 : 1 - k + 1)); }
    return b;
  });
}

// ---------------------------------------------------------------- survey stakes
/** a sawn wooden peg with a teal ribbon tied under its head (3 cels: the ribbon lifts and falls) */
export function stake(seed, k) {
  return once(`stake-${k}`, () => {
    const hold = [[22, 16, 20], [18, 22, 16], [20, 18, 24]][k % 3];
    const cels = [0, 1, 2].map((c) => {
      const b = new Buf(16, 26, 4, 24);
      for (let z = 0; z <= 18; z++) for (let q = 0; q < 2; q++) { if (z === 18 && q === 1) continue; b.set('wood', q === 0 ? (z > 15 ? 6 : 5) : 3, { n: q === 0 ? nid(-0.8, 0.4, 0.3) : N_SOUTH, z, em: 0, part: PART.PROP }).px(3 + q, 24 - z); }
      b.set('wood', 4, { n: N_UP, z: 0, em: 0, part: PART.PROP }).px(1, 24).px(2, 24); b.set('wood', 2, { n: N_UP, z: 0, em: 0, part: PART.PROP }).px(5, 24).px(6, 24); // driven in: the earth heaved round the foot
      b.set('wood', 3, { n: N_SOUTH, z: 12, em: 0, part: PART.PROP }).px(3, 12); // the knot the ribbon is tied over
      const tails = [[[5, 9], [6, 9], [7, 10], [8, 10], [9, 11], [10, 11], [11, 12]], [[5, 9], [6, 9], [7, 9], [8, 8], [9, 8], [10, 9], [11, 9]], [[5, 9], [6, 10], [7, 11], [8, 11], [9, 12], [10, 13], [11, 13]]][(c + k) % 3];
      for (const [x, y] of tails) { b.set('patina', 6, { n: N_BILL, z: 24 - y, em: 0, part: PART.PROP }).px(x, y); b.set('patina', 4, { n: N_BILL, z: 23 - y, em: 0, part: PART.PROP }).px(x, y + 1); }
      return b;
    });
    return { cels, hold };
  });
}

// ---------------------------------------------------------------- the sawpit
/** the pit, baked into the floor: a dark hole, its far wall faced with planks (lit, so it reads as a drop), spoil heaped on the north lip */
export function sawpitFloor(floor, K, dress, m, w) {
  const x0 = K.x - (K.w >> 1), y0 = K.y - (K.h >> 1), o = (part, n = N_UP, z = 0) => ({ n, z, em: 0, part });
  // spoil: a low ridge of dug mud along the north lip, two values
  for (let y = y0 - 12; y < y0; y++) for (let x = x0 - 4; x < x0 + K.w + 5; x++) {
    const u = (x - (K.x)) / (K.w / 2 + 5), v = (y - (y0 - 4) + (vnoise(x / 6, 0.5, 33) - 0.5) * 6) / 4.5, d = u * u * 0.7 + v * v; // the heap's crest rises and dips along its length
    if (d > 1 + (vnoise(x / 5, y / 4, 31) - 0.5) * 0.5) continue;
    floor.set('mire', d < 0.35 && u < 0.2 ? 5 : 4, o(PART.DIRT, d < 0.4 ? nid(-0.2, -0.3, 0.9) : N_UP, 2)).px(x, y); dress.mark(x, y);
  }
  for (let y = y0; y < y0 + K.h; y++) for (let x = x0; x < x0 + K.w; x++) {
    const i = y * w + x; if (!m.pit[i]) continue; const dy = y - y0;
    if (dy < 8) { const plank = dy % 3 === 2; floor.set('wood', plank ? 1 : dy < 3 ? 3 : 2, o(PART.PROP, N_SOUTH, 8 - dy)).px(x, y); } // the far wall's planks, facing the viewer
    else floor.set('mire', dy > K.h - 4 ? 3 : 2, o(PART.DIRT)).px(x, y); // the pit floor in its own shade, a lit lip at the near edge
    dress.mark(x, y);
  }
  // the near lip: a bright crumb edge where the cut ground breaks
  for (let x = x0 + 1; x < x0 + K.w - 1; x++) { const y = y0 + K.h - 1; if (m.pit[y * w + x]) floor.set('mire', 4, o(PART.DIRT)).px(x, y); }
}
/** the log across the pit on two trestles, sawn half through; the two-man saw standing in the cut. -> sprites */
export function sawpit(seed, K) {
  const parts = once('sawpit-' + seed, () => {
    const W = K.w + 22, F = 46, H = F + 4, b = new Buf(W, H, W >> 1, F), r0 = 5, TZ = 14, LZ = TZ + r0, x0 = 4, x1 = W - 5, cy = F - LZ - 6;
    const put = (rp, st, n, z, x, y, part = PART.PROP) => b.set(rp, st, { n, z: Math.max(0, Math.round(z)), em: 0, part }).px(x, y);
    // trestles on the pit's two ends, standing back on the far lip: an X of legs and a cap
    for (const tx of [x0 + 5, x1 - 6]) {
      for (let k = 0; k <= TZ; k++) { put('wood', 3, N_SOUTH, k, tx - 3 + Math.round(k * 0.4), F - 6 - k); put('wood', 3, N_SOUTH, k, tx + 3 - Math.round(k * 0.4), F - 6 - k); }
      for (let q = -3; q <= 3; q++) { put('wood', 5, N_UP, TZ, tx + q, F - 6 - TZ - 1); put('wood', 2, N_SOUTH, TZ, tx + q, F - 6 - TZ); }
    }
    // the log: a bark cylinder lying east-west on the trestles, lit along its top, sawn ends pale, a pale kerf two thirds along
    const kerf = Math.round(x0 + (x1 - x0) * 0.62);
    for (let x = x0; x <= x1; x++) for (let k = -r0; k <= r0; k++) {
      const u = k / r0; let st = u < -0.45 ? 5 : u < 0.2 ? 4 : u < 0.7 ? 3 : 2; if ((x * 5 + Math.round(k * 3)) % 23 === 0) st = Math.max(1, st - 1);
      put('bark', st, nid(0, u, Math.sqrt(Math.max(0.05, 1 - u * u))), LZ - k, x, cy + k);
    }
    for (const ex of [x0, x1]) for (let k = -r0; k <= r0; k++) { const d = Math.abs(k) / r0; put(d > 0.8 ? 'bark' : 'wood', d > 0.8 ? 3 : d < 0.25 ? 4 : 6, nid(ex === x0 ? -0.8 : 0.8, 0.3, 0.3), LZ - k, ex, cy + k); }
    for (let k = -r0 + 1; k <= r0; k++) put('wood', 6, N_SOUTH, LZ - k, kerf + 1, cy + k);
    // the saw: a narrow iron blade standing in the kerf, the tiller handle across its top, the box handle down in the pit
    const yT = cy - 16, yB = F - 4;
    for (let y = yT; y <= yB; y++) { const z = F - y; put('iron', y < yT + 4 ? 5 : 4, nid(-0.6, 0.6, 0.3), z, kerf, y, PART.METAL); put('iron', 2, N_SOUTH, z, kerf + 1, y, PART.METAL); }
    for (let q = -5; q <= 6; q++) { put('wood', 5, N_UP, F - yT + 1, kerf + q, yT - 1); put('wood', 3, N_SOUTH, F - yT, kerf + q, yT); }
    for (let q = -3; q <= 4; q++) put('wood', 4, N_UP, 3, kerf + q, yB);
    return despeckle(b, (i) => b.part[i] === PART.METAL);
  });
  return [{ id: 'sawpit', kind: 'sawpit', buf: parts, gx: K.x, gy: K.y + (K.h >> 1) + 4 }];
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
    const lg = { a: ['iron', 2, { n: N_BILL, z: -1, em: 0, part: PART.METAL }], b: ['iron', 4, { n: N_BILL, z: -1, em: 0, part: PART.METAL }], c: ['petal', 6, { n: N_BILL, z: -1, em: 200, part: PART.GLOW }], d: ['petal', 7, { n: N_BILL, z: -1, em: 235, part: PART.GLOW }], e: ['flame', 6, { n: N_BILL, z: -1, em: 255, part: PART.FLAME }] };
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
    logs.forEach(([lx, lz], k) => {
      for (let j = -R0; j <= R0; j++) for (let q = -R0; q <= R0; q++) {
        const d = Math.sqrt(q * q + j * j) / (R0 + 0.3); if (d > 1) continue; const x = lx + q, y = F - lz + j;
        let rp = 'wood', s; if (d > 0.84) { rp = 'bark'; s = q + j < -6 ? 4 : 2; } else { const ring = Math.floor(d * 5 + (hash(q, j, k) < 0.1 ? 1 : 0)); s = ring % 2 ? 5 : 6; if (d < 0.16) s = 4; }
        b.set(rp, s, { n: N_SOUTH, z: lz - j, em: 0, part: PART.PROP }).px(x, y);
      }
      // the stamp: the Authority's mark burnt in, a small square with a bar, a little off centre
      const sx = lx - 2 + (k % 2), sy = F - lz - 1 + ((k >> 1) % 2);
      stampAt(b, ['aaa', 'a.a', 'aaa'], leg({ a: 'soot 3' }, { n: N_SOUTH, z: lz, em: 0, part: PART.PAPER }), sx, sy); // burnt in: a brand, not paint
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
