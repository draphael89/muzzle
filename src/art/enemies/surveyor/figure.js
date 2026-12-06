// Assembly: one resolved pose (whole-pixel joints, map names, lens state) -> one Buf, back to front, then the clean-up passes.
import { layer, stamp, over, limb, turnEdge, trim, islands, declutter, put, tone } from '../../rig/index.js';
import { K, P, KEEP } from './kit.js';
import { HOUSING, HOUSING_ASKEW, HOUSING_FALLEN, BARREL, COLLAR, PLATE, CLAMP, SHOE, BOB, TAG, PIECE } from './maps.js';

const LENS_SWAP = { rest: null, warm: { e: 'h' }, hot: { e: 'H', E: 'h', g: 'H' }, dead: { g: 'e' } };
const stampAt = (t, m, x, y, o = {}) => { const ax = o.mirror ? m.m[0].length - 1 - m.a[0] : m.a[0]; stamp(K, t, m.m, x - ax, y - m.a[1], o); };

/** where the lens sits in a barrel map, relative to its anchor (the mean of the glass pixels, rounded once at load) */
export function lensOffset(m) {
  let sx = 0, sy = 0, n = 0;
  m.m.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'e' || c === 'g') { sx += i; sy += j; n++; } }));
  return n ? [Math.round(sx / n) - m.a[0], Math.round(sy / n) - m.a[1]] : [0, 0];
}

function drawLeg(t, l) {
  const far = l.far, part = far ? P.legFar : P.legNear, lit = far ? 'P' : 'T', sh = far ? 'p' : 'P';
  // thigh thicker than shin, uneven left and right: a tube that tapers to the shoe, never a capsule
  limb(K, t, [l.hip, l.knee], [1.5, 1.35], [1.3, 1.15], lit, sh, part, 0.3);
  limb(K, t, [l.knee, [l.foot[0], l.foot[1] - 1]], [1.35, 1.15], [1.15, 1.0], lit, sh, part, 0.3);
  turnEdge(K, t, new Set([part]));
  if (!l.bare) stampAt(t, CLAMP, l.knee[0] - 1, l.knee[1] - 1, { part: P.clamp, far });
  if (l.shoe) stampAt(t, SHOE[l.shoe], l.foot[0], l.foot[1], { part: P.foot });
}

export function drawBody(p) {
  const b = layer(K), v = p.view;
  const part = (fn, seam = false) => { const t = layer(K); fn(t); over(K, b, t, { seam }); };
  const legs = p.legs.slice().sort((a, c) => (c.far ? 1 : 0) - (a.far ? 1 : 0) || a.foot[1] - c.foot[1]);
  const bob = (t) => {
    tone(K, t, 'I', P.bob);
    for (let y = p.bob[1]; y < p.bob[1] + p.bobLen; y++) put(K, t, 'I', p.bob[0] + Math.trunc(((y - p.bob[1]) * p.bobSwing) / p.bobLen), y, P.bob);
    stampAt(t, BOB, p.bob[0] + p.bobSwing, p.bob[1] + p.bobLen);
  };
  const tag = (t) => stampAt(t, TAG[p.tagMap], p.tag[0], p.tag[1], { part: P.tag });
  for (const l of legs.filter((l) => l.far)) part((t) => drawLeg(t, l), true);
  if (p.pieces) for (const pc of p.pieces.filter((q) => q.back)) part((t) => stampAt(t, PIECE[pc.map], pc.at[0], pc.at[1], { part: P.piece, mirror: pc.mirror }));
  if (p.bob && !p.bobFront) part(bob);
  if (p.tag && !p.tagFront) part(tag);
  if (p.plate) part((t) => stampAt(t, PLATE[v], p.plate[0], p.plate[1], { part: P.plate }));
  if (p.bob && p.bobFront) part(bob);
  for (const l of legs.filter((l) => !l.far)) part((t) => drawLeg(t, l), true);
  if (p.collar) part((t) => stampAt(t, COLLAR[v], p.collar[0], p.collar[1], { part: P.collar }));
  // the spindle shows when the head rises off its collar (aim): two iron columns, never a 1 px stick
  if (!p.noSpindle && p.collar && p.head && p.head[1] < p.collar[1] - 3) part((t) => { for (let y = p.head[1] + 1; y <= p.collar[1] - 3; y++) { put(K, t, 'I', p.head[0] - 1, y, P.spindle); put(K, t, 'I', p.head[0], y, P.spindle); } });
  const barrelMap = p.barrelMap && BARREL[p.barrelMap], bx = p.head && p.head[0] + p.barrel[0], by = p.head && p.head[1] + p.barrel[1];
  const drawBarrel = (t) => stampAt(t, barrelMap, bx, by, { part: P.barrel, parts: { E: P.lens, e: P.lens, g: P.lens, H: P.lens, h: P.lens }, swap: LENS_SWAP[p.lens] });
  if (barrelMap && p.barrelBack) part(drawBarrel);
  const hm = p.housing === 'fallen' ? HOUSING_FALLEN : p.housing === 'askew' ? HOUSING_ASKEW[v] : HOUSING[v];
  if (p.head) part((t) => stampAt(t, hm, p.head[0], p.head[1], { part: P.housing, mirror: p.housingMirror, parts: { E: P.lens, e: P.lens, g: P.lens }, swap: LENS_SWAP[p.lens] }));
  if (barrelMap && !p.barrelBack) part(drawBarrel);
  if (p.tag && p.tagFront) part(tag);
  if (p.pieces) for (const pc of p.pieces.filter((q) => !q.back)) part((t) => stampAt(t, PIECE[pc.map], pc.at[0], pc.at[1], { part: P.piece, mirror: pc.mirror }));
  trim(b, new Set([P.legFar, P.legNear]));
  islands(b, 3);
  declutter(K, b, { max: 1, keep: KEEP });
  return b;
}
