// paintTimberline(room, seed) -> Painted (the same shape as the Hollow's). Composes the clear-cut from the kit. DOM-free, deterministic.
// Order of paint: ground, grass body, hedges, slash, felled oak, dressing, sawdust, string, props, canopy, light data, alternates, sort.
import { Buf, PART, field, seedOf, dressTracker, smooth, clamp, vnoise } from './kit.js';
import { masks } from './rooms.js';
import { paintCutover, dressCutover, paintSawdust, paintBeyond, paintString } from './timber-ground.js';
import { paintHedges } from './hedge.js';
import { paintGrass, grassAlts } from './flora.js';
import { canopyMass } from './trees.js';
import { dapple } from './paint.js';
import * as T from './timber-props.js';
import { paintSlash, paintFelledOak, standingTree } from './timber-wood.js';
import { stakes } from '../../world/rooms/timberline.js';

export function paintTimberline(room, seed = 1) {
  const w = room.w, h = room.h, m = masks(room), fld = field(room, seed);
  const floor = new Buf(w, h, 0, 0);
  const ctx = { room, seed, w, h, m, fld, floor, dress: dressTracker(w, h), foot: dressTracker(w, h), sprites: [], canopy: [], lights: [], occluders: [], emitters: [], sway: [] };
  paintCutover(ctx);
  paintBeyond(ctx);
  paintGrass(ctx);
  paintHedges(ctx);
  paintSlash(ctx);
  paintFelledOak(ctx);
  dressCutover(ctx);
  paintSawdust(ctx);
  paintString(ctx);
  placeProps(ctx);
  paintCanopy(ctx);
  lightData(ctx);
  const floorAlt = grassAlts(ctx);
  ctx.sprites.sort((a, b) => a.gy - b.gy || a.gx - b.gx || (a.id < b.id ? -1 : 1));
  return { w, h, floor, floorAlt, sprites: ctx.sprites, canopy: ctx.canopy, lights: ctx.lights, occluders: ctx.occluders, occluderField: ctx.occluderField, dapple: dapple(seed), dappleCover: dappleCover(room),
    emitters: ctx.emitters, sway: ctx.sway, dress: ctx.dress.m, propFoot: ctx.foot.m, mood: room.mood };
}

function placeProps(ctx) {
  const { room, seed, floor, dress, m, w } = ctx, F = room.features, S = ctx.sprites;
  for (const st of room.stumps) S.push({ id: `stump-${st.n}`, kind: 'stump', buf: T.stump(seed, st), gx: st.x, gy: st.y + 1 });
  const os = F.oak.stump; S.push({ id: 'oak-stump', kind: 'stump', buf: T.stump(seed, { ...os, n: 0, big: true }), gx: os.x, gy: os.y + 1 });
  stakes(F).forEach(([x, y], k) => S.push({ id: `stake-${k}`, kind: 'stake', anim: T.stake(seed, k), gx: x, gy: y }));
  T.sawpitFloor(floor, F.sawpit, dress, m, w);
  for (const p of T.sawpit(seed, F.sawpit)) S.push(p);
  S.push({ id: 'tent', kind: 'tent', buf: T.tent(seed, F.tent), gx: F.tent.x, gy: F.tent.y });
  S.push({ id: 'tent-flap', kind: 'flap', anim: T.tentFlap(seed), gx: F.tent.x + (F.tent.w >> 1) - 6, gy: F.tent.y + 1, cast: false });
  S.push({ id: 'lantern', kind: 'lantern', anim: T.lanternAnim(), gx: F.tent.x + (F.tent.w >> 1) - 9, gy: F.tent.y + 2, z: 22, cast: false, blob: false });
  S.push({ id: 'table', kind: 'table', buf: T.table(seed), gx: F.table.x, gy: F.table.y });
  T.kettlePit(floor, F.kettle, dress);
  S.push({ id: 'kettle-fire', kind: 'flame', anim: T.smallFlame(), gx: F.kettle.x, gy: F.kettle.y + 1, cast: false, blob: false });
  S.push({ id: 'kettle', kind: 'kettle', buf: T.kettle(seed), gx: F.kettle.x, gy: F.kettle.y + 3, cast: false });
  S.push({ id: 'stack', kind: 'stack', buf: T.logStack(seed, F.stack), gx: F.stack.x, gy: F.stack.y });
  for (const p of T.fence(seed, room)) S.push(p);
  S.push({ id: 'tree', kind: 'tree', buf: standingTree(seed), gx: F.tree.x, gy: F.tree.y });
  for (const s of S) if (s.kind === 'stump' || s.kind === 'stake' || s.kind === 'table' || s.kind === 'kettle') { const b = s.buf || s.anim.cels[0]; dress.markBuf(b, s.gx, s.gy - (s.z || 0)); ctx.foot.markBuf(b, s.gx, s.gy - (s.z || 0)); } // a prop's foot is not dressing: the checks tell the two apart
}

/** the wood's edge: boughs of the last trees leaning out over the hedge, the room's only leaf shade */
function paintCanopy(ctx) {
  const { seed } = ctx, s = seedOf(seed, 'tl-canopy'), Z = 64;
  const add = (id, x0, y0, b) => ctx.canopy.push({ id, kind: 'canopy', buf: b, gx: x0, gy: y0 + Z, z: Z, cast: true });
  add('sw', 0, 316, canopyMass(120, 54, [[26, 30, 32, 18], [70, 38, 30, 14], [104, 46, 18, 8]], [[0, 44, 54, 34, 6, 3]], s + 1, { strands: 3 }));
  add('s-mid', 196, 330, canopyMass(110, 40, [[30, 26, 30, 14], [74, 22, 30, 14], [52, 34, 20, 8]], [[0, 36, 40, 26, 5, 3]], s + 2, { strands: 2 }));
  add('se', 520, 310, canopyMass(120, 60, [[86, 30, 34, 20], [46, 40, 28, 14], [14, 50, 16, 8]], [[120, 44, 70, 34, 6, 3]], s + 3, { strands: 2 }));
}

function lightData(ctx) {
  const { room, m, w, h } = ctx, F = room.features, T0 = F.tent;
  ctx.lights.push({ kind: 'lantern', x: T0.x + (T0.w >> 1) - 9, y: T0.y + 2, z: 22, r: 60, color: ['flame', 6], power: 0.8, flicker: 0.1, shadow: true });
  ctx.lights.push({ kind: 'fire', x: F.kettle.x, y: F.kettle.y, z: 6, r: 50, color: ['flame', 5], power: 0.75, flicker: 0.35, shadow: true });
  // shade from the sculpted masses as a height field; props as boxes
  const fh = new Uint8Array(w * h), fid = new Uint8Array(w * h), HH = ctx.hedgeH, SH = ctx.slashH, OH = ctx.felledH;
  for (let i = 0; i < w * h; i++) {
    if (m.hedge[i]) { fh[i] = Math.max(6, Math.min(120, Math.round(HH[i]))); fid[i] = 1 + m.hedgeId[i]; }
    else if (m.slash[i] || m.crown[i]) { fh[i] = Math.max(4, Math.min(60, Math.round(SH[i]))); fid[i] = 8; }
    else if (OH && OH[i] > 2) { fh[i] = Math.min(60, Math.round(OH[i])); fid[i] = 9; }
  }
  ctx.occluderField = { w, h, height: fh, id: fid };
  const O = ctx.occluders;
  for (const st of room.stumps) O.push({ x: st.x - st.r, y: st.y - 3, w: st.r * 2, h: 5, height: 6 });
  O.push({ x: F.oak.stump.x - 18, y: F.oak.stump.y - 5, w: 36, h: 8, height: 10 });
  O.push({ x: T0.x - (T0.w >> 1) + 4, y: T0.y - T0.d, w: T0.w - 8, h: T0.d, height: 40 });
  O.push({ x: F.stack.x - (F.stack.w >> 1), y: F.stack.y - F.stack.d, w: F.stack.w, h: F.stack.d, height: 44 });
  O.push({ x: F.tree.x - 6, y: F.tree.y - 4, w: 12, h: 5, height: 70 });
  ctx.emitters.push({ kind: 'embers', x: F.kettle.x - 3, y: F.kettle.y - 2, w: 6, h: 4, rate: 3 });
  ctx.emitters.push({ kind: 'pollen', x: F.sawpit.x - 30, y: F.sawpit.y - 10, w: 90, h: 40, rate: 1.5 }); // sawdust in the air over the pit
  ctx.emitters.push({ kind: 'leaves', x: 20, y: 300, w: 600, h: 40, rate: 0.35 }); // the wood's edge sheds onto the clear-cut
  ctx.sway.push({ kind: 'grass', part: PART.GRASS });
}

/** per 8 px cell, how strongly leaves shade the room: only the strip under the wood's edge, thinning north into true zero */
export function dappleCover(room) {
  const W = Math.ceil(room.w / 8), H = Math.ceil(room.h / 8), d = new Uint8Array(W * H), s = seedOf(1, 'tl-crown');
  for (let cy8 = 0; cy8 < H; cy8++) for (let cx8 = 0; cx8 < W; cx8++) {
    const x = cx8 * 8 + 4, y = cy8 * 8 + 4, lane = 1 - 0.55 * (1 - smooth(18, 46, Math.abs(x - 400)));
    const v = 0.9 * smooth(300 + (vnoise(x / 30, 1, s) - 0.5) * 24, 344, y) * lane;
    d[cy8 * W + cx8] = Math.round(clamp(v, 0, 1) * 255);
  }
  return { w: W, h: H, data: d };
}
