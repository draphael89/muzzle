// paintRoom(room, seed) -> Painted. Composes the Briar Hollow from the kit. DOM-free, deterministic in (room, seed).
// Order of paint: ground, grass body, water, hedges, oak, ground dressing, drifts, props, the threat and the home (hollow-threat.js), canopy,
// light data, alternates, sort.
import { Buf, PART, field, seedOf, dressTracker, LEAF, smooth, clamp, distTo, vnoise } from './kit.js';
import { masks } from './rooms.js';
import { paintGround, dressGround } from './ground.js';
import { paintWater } from './water.js';
import { paintHedges } from './hedge.js';
import { paintOak, paintCanopy } from './trees.js';
import { paintGrass, grassFringe, grassAlts, paintDrifts } from './flora.js';
import { flame, fireRing, firePit, runStump, sitLog, pitchBarrel, lantern, barricadeStates } from './props.js';
import { paintThreat } from './hollow-threat.js';
import { inPoly } from '../../world/rooms/shapes.js';
import { paintTimberline } from './paint-timberline.js';

/**
 * @typedef {{ id: string, kind: string, buf?: Buf, anim?: { cels: Buf[], hold: number[] }, gx: number, gy: number, z?: number, cell?: number, cells?: number[], cast?: boolean, blob?: boolean }} Sprite
 * @typedef {{ w: number, h: number, floor: Buf, floorAlt: { cut: Buf, ash: Buf, bloom: Buf }, sprites: Sprite[], canopy: Sprite[], lights: object[],
 *   occluders: object[], occluderField: { w: number, h: number, height: Uint8Array, id: Uint8Array }, dapple: { w: number, h: number, data: Uint8Array, tile: true }, dappleCover: { w: number, h: number, data: Uint8Array }, emitters: object[], sway: object[] }} Painted
 */

/** @returns {Painted} */
export function paintRoom(room, seed = 1) {
  if (room.id === 'timberline') return paintTimberline(room, seed);
  const w = room.w, h = room.h, m = masks(room), fld = field(room, seed);
  const floor = new Buf(w, h, 0, 0);
  const ctx = { room, seed, w, h, m, fld, floor, dress: dressTracker(w, h), sprites: [], canopy: [], lights: [], occluders: [], emitters: [], sway: [] };
  paintGround(ctx);
  paintGrass(ctx);
  paintWater(ctx);
  paintHedges(ctx);
  paintOak(ctx);
  dressGround(ctx);
  paintDrifts(ctx);
  placeProps(ctx);
  paintThreat(ctx);
  paintCanopy(ctx);
  lightData(ctx);
  grassFringe(ctx); // after everything that paints the floor: the fringe is a copy of it
  const floorAlt = grassAlts(ctx);
  ctx.sprites.sort((a, b) => a.gy - b.gy || a.gx - b.gx || (a.id < b.id ? -1 : 1));
  return { w, h, floor, floorAlt, sprites: ctx.sprites, canopy: ctx.canopy, lights: ctx.lights, occluders: ctx.occluders, occluderField: ctx.occluderField, dapple: dapple(seed), dappleCover: dappleCover(room),
    emitters: ctx.emitters, sway: ctx.sway, dress: ctx.dress.m };
}

function placeProps(ctx) {
  const { room, seed, floor, dress } = ctx, F = room.features, S = ctx.sprites;
  // campfire: pit baked into the floor, back stones, flames, front stones
  firePit(floor, F.fire.x, F.fire.y, dress);
  const ring = fireRing(seed), back = ring.back.clone(), front = ring.front.clone();
  back.oy -= 8; front.oy += 9; // re-anchor so each half sorts on its own ground line
  S.push({ id: 'fire-ring-back', kind: 'fire-ring', buf: back, gx: F.fire.x, gy: F.fire.y - 8, blob: false });
  S.push({ id: 'fire', kind: 'flame', anim: flame(), gx: F.fire.x, gy: F.fire.y + 2, cast: false, blob: false });
  S.push({ id: 'fire-ring-front', kind: 'fire-ring', buf: front, gx: F.fire.x, gy: F.fire.y + 9, blob: false });
  S.push({ id: 'run-stump', kind: 'stump', buf: runStump(seed), gx: F.stump.x, gy: F.stump.y + 4 });
  S.push({ id: 'log', kind: 'log', buf: sitLog(seed, F.log.len), gx: F.log.x, gy: F.log.y });
  S.push({ id: 'barrel', kind: 'barrel', buf: pitchBarrel(seed), gx: F.barrel.x, gy: F.barrel.y });
  { const st = barricadeStates(seed, F.barricade.w + 4); S.push({ id: 'barricade', kind: 'barricade', buf: st.shut, states: st, gx: F.barricade.x + F.barricade.w / 2, gy: F.barricade.y }); } // states: the lead switches shut -> torn -> open
  S.push({ id: 'lantern', kind: 'lantern', buf: lantern(), gx: F.oak.lantern.x, gy: F.oak.lantern.y, z: F.oak.lantern.z, cast: false, blob: false });
  for (const s of S) if (s.kind !== 'reeds' && s.kind !== 'fringe' && s.kind !== 'hedge' && s.kind !== 'barricade') { const b = s.buf || s.anim.cels[0]; dress.markBuf(b, s.gx, s.gy - (s.z || 0)); }
}

function lightData(ctx) {
  const { room, m, w, h } = ctx, F = room.features;
  /* no shadows from the campfire: its own ring of stones cut the pool into spokes, and the stump and the bench threw wedges across the dirt (three blind readers: "hard, straight-edged wedges ... a renderer artefact, not firelight") */
  ctx.lights.push({ kind: 'fire', x: F.fire.x, y: F.fire.y, z: 8, r: 92, color: ['flame', 5], power: 1.25, flicker: 0.35, shadow: false });
  ctx.lights.push({ kind: 'lantern', x: F.oak.lantern.x, y: F.oak.lantern.y, z: F.oak.lantern.z, r: 48, color: ['petal', 6], power: 0.7, flicker: 0.08, shadow: false });
  // occluders: props as boxes; trunk, roots and hedges as a height field. Never the fire ring or the lantern (a light is not shadowed by its own stand).
  const O = ctx.occluders;
  // The oak and the hedges shade the ground through their own sculpted heights, one byte a pixel, so a shadow's edge is the thing's own
  // edge: a trunk's two straight sides and a round end, a hedge's leafy top. (Boxes gave ruled edges and staircases in the first frame.)
  const fh = new Uint8Array(w * h), fid = new Uint8Array(w * h), core = distTo(w, h, (i) => !m.core[i]), OH = ctx.oak.H, HH = ctx.hedgeH;
  for (let i = 0; i < w * h; i++) {
    if (m.core[i]) { fh[i] = Math.round(18 + 78 * smooth(0, 34, core[i])); fid[i] = 1; } // the trunk's flanks fall away, so its shadow ends round
    else if (m.oak[i] && OH[i] > 3) { fh[i] = Math.min(60, Math.round(OH[i])); fid[i] = 1; }
    else if (m.hedge[i]) { fh[i] = Math.max(6, Math.min(120, Math.round(HH[i]))); fid[i] = 1 + m.hedgeId[i]; }
  }
  ctx.occluderField = { w, h, height: fh, id: fid };
  O.push({ x: F.stump.x - 13, y: F.stump.y - 8, w: 26, h: 14, height: 10 }, { x: F.log.x - 17, y: F.log.y - 5, w: 34, h: 7, height: 8 }, { x: F.barrel.x - 7, y: F.barrel.y - 4, w: 14, h: 6, height: 17 });
  O.push({ x: F.barricade.x, y: F.barricade.y - 6, w: F.barricade.w, h: 6, height: 30 });
  ctx.emitters.push({ kind: 'embers', x: F.fire.x - 6, y: F.fire.y - 4, w: 12, h: 8, rate: 6 });
  ctx.emitters.push({ kind: 'pollen', x: 352, y: 110, w: 190, h: 200, rate: 3 });
  ctx.emitters.push({ kind: 'leaves', x: 60, y: 60, w: 340, h: 150, rate: 0.6 });
  ctx.sway.push({ kind: 'grass', part: PART.GRASS }, { kind: 'reeds', ids: ctx.sprites.filter((s) => s.kind === 'reeds').map((s) => s.id) });
}

/** a tileable leaf-shadow mask: 255 = sun gets through. Hand-cut leaf clusters in three sizes stamped with wrap-around. */
const dmemo = new Map();
export function dapple(seed) {
  if (dmemo.has(seed)) return dmemo.get(seed);
  const W = 128, H = 128, d = new Uint8Array(W * H).fill(255), s = seedOf(seed, 'dapple');
  let st = s; const rnd = () => { st = (Math.imul(st ^ (st >>> 15), 2246822519) + 0x6d2b79f5) >>> 0; return st / 4294967296; };
  const sets = [LEAF.big, LEAF.mid, LEAF.small];
  for (let k = 0; k < 150; k++) {
    const set = sets[k < 40 ? 0 : k < 95 ? 1 : 2], mp = set[Math.floor(rnd() * set.length)], x0 = Math.floor(rnd() * W), y0 = Math.floor(rnd() * H), mir = rnd() < 0.5;
    for (let j = 0; j < mp.length; j++) for (let i = 0; i < mp[0].length; i++) { const c = mp[j][mir ? mp[0].length - 1 - i : i]; if (c === '.') continue; d[((y0 + j) % H) * W + ((x0 + i) % W)] = 0; }
  }
  const out = { w: W, h: H, data: d, tile: true }; dmemo.set(seed, out); return out;
}
/**
 * per 8 px cell, how strongly the oak's canopy shades the room: the crown's shadow, a lobed outline over the north and west that
 * holds the hearth, thinning over ~50 px into true zero. Nothing outside it: no faint cover left over the open meadow, which made
 * the leaf mask drop out in scattered single clusters (dark blotches on lit turf). Inside, cover sits just under full so the mask's
 * own sun pools open here and there; at the rim the mask's drifts break the shade up into the meadow.
 */
export function dappleCover(room) {
  const W = Math.ceil(room.w / 8), H = Math.ceil(room.h / 8), d = new Uint8Array(W * H), yard = room.features.yard, s = seedOf(1, 'crown');
  const cx = 192, cy = 18;
  for (let cy8 = 0; cy8 < H; cy8++) for (let cx8 = 0; cx8 < W; cx8++) {
    const x = cx8 * 8 + 4, y = cy8 * 8 + 4, dx = (x - cx) / (x > cx ? 172 : 214), dy = (y - cy) / 196, th = Math.atan2(dy, dx);
    const rim = 1 + 0.07 * Math.sin(5 * th + 0.8) + 0.05 * Math.sin(9 * th + 2.1) + (vnoise(x / 40, y / 40, s) - 0.5) * 0.12;
    const e = Math.sqrt(dx * dx + dy * dy) / rim;
    let v = 0.94 * (1 - smooth(0.8, 1.12, e));
    v = Math.max(v, 0.9 * (1 - smooth(54, 118, x + (vnoise(x / 24, y / 30, s + 1) - 0.5) * 30)) * (1 - smooth(300, 352, y))); // the west hedge and the alder over the brook
    if (inPoly(yard, x, y)) v = 0;
    d[cy8 * W + cx8] = Math.round(clamp(v, 0, 1) * 255);
  }
  return { w: W, h: H, data: d };
}
