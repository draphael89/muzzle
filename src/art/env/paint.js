// paintRoom(room, seed) -> Painted. Composes the Briar Hollow from the kit. DOM-free, deterministic in (room, seed).
// Order of paint: ground, grass body, water, hedges, oak, ground dressing, drifts, props, canopy, light data, alternates, sort.
import { Buf, PART, field, seedOf, dressTracker, LEAF, smooth, clamp } from './kit.js';
import { masks } from '../../world/rooms/hollow.js';
import { paintGround, dressGround } from './ground.js';
import { paintWater } from './water.js';
import { paintHedges } from './hedge.js';
import { paintOak, paintCanopy } from './trees.js';
import { paintGrass, grassAlts, paintDrifts } from './flora.js';
import { flame, fireRing, firePit, runStump, sitLog, pitchBarrel, lantern, barricade, surveyStake } from './props.js';
import { inPoly } from '../../world/rooms/shapes.js';

/**
 * @typedef {{ id: string, kind: string, buf?: Buf, anim?: { cels: Buf[], hold: number[] }, gx: number, gy: number, z?: number, cell?: number, cells?: number[], cast?: boolean, blob?: boolean }} Sprite
 * @typedef {{ w: number, h: number, floor: Buf, floorAlt: { cut: Buf, ash: Buf, bloom: Buf }, sprites: Sprite[], canopy: Sprite[], lights: object[],
 *   occluders: object[], dapple: { w: number, h: number, data: Uint8Array, tile: true }, dappleCover: { w: number, h: number, data: Uint8Array }, emitters: object[], sway: object[] }} Painted
 */

/** @returns {Painted} */
export function paintRoom(room, seed = 1) {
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
  paintCanopy(ctx);
  lightData(ctx);
  const floorAlt = grassAlts(ctx);
  ctx.sprites.sort((a, b) => a.gy - b.gy || a.gx - b.gx || (a.id < b.id ? -1 : 1));
  return { w, h, floor, floorAlt, sprites: ctx.sprites, canopy: ctx.canopy, lights: ctx.lights, occluders: ctx.occluders, dapple: dapple(seed), dappleCover: dappleCover(room),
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
  S.push({ id: 'barricade', kind: 'barricade', buf: barricade(seed, F.barricade.w + 4), gx: F.barricade.x + F.barricade.w / 2, gy: F.barricade.y });
  S.push({ id: 'lantern', kind: 'lantern', buf: lantern(), gx: F.oak.lantern.x, gy: F.oak.lantern.y, z: F.oak.lantern.z, cast: false, blob: false });
  S.push({ id: 'stake', kind: 'stake', anim: surveyStake(), gx: F.stake.x, gy: F.stake.y });
  for (const s of S) if (s.kind !== 'reeds' && s.kind !== 'fringe' && s.kind !== 'hedge' && s.kind !== 'barricade') { const b = s.buf || s.anim.cels[0]; dress.markBuf(b, s.gx, s.gy - (s.z || 0)); }
}

function lightData(ctx) {
  const { room, m, w, h } = ctx, F = room.features;
  ctx.lights.push({ kind: 'fire', x: F.fire.x, y: F.fire.y, z: 8, r: 92, color: ['flame', 5], power: 1.25, flicker: 0.35, shadow: true });
  ctx.lights.push({ kind: 'lantern', x: F.oak.lantern.x, y: F.oak.lantern.y, z: F.oak.lantern.z, r: 48, color: ['petal', 6], power: 0.7, flicker: 0.08, shadow: false });
  // occluders: trunk, roots, hedges (in 32 px columns), props. Never the fire ring or the lantern (a light is not shadowed by its own stand).
  const O = ctx.occluders;
  // the trunk as 12 px columns that follow its round foot
  for (let x0 = 144; x0 < 340; x0 += 6) { let y1 = -1; for (let x = x0; x < x0 + 6; x++) for (let y = 0; y < h; y++) if (m.core[y * w + x]) y1 = Math.max(y1, y); if (y1 > 0) O.push({ x: x0, y: 0, w: 6, h: y1 + 1, height: 96 }); }
  for (const r of F.oak.roots) for (let k = 1; k < r.pts.length; k++) { const [ax, ay] = r.pts[k - 1], [bx, by] = r.pts[k], wd = r.widths[k]; O.push({ x: Math.round(Math.min(ax, bx) - wd / 3), y: Math.round(Math.min(ay, by) - wd / 3), w: Math.round(Math.abs(bx - ax) + wd * 0.66), h: Math.round(Math.abs(by - ay) + wd * 0.66), height: Math.round(4 + 30 * (1 - k / r.pts.length)) }); }
  // hedges: 12 px columns and 12 px rows over each hedge's footprint, trimmed to what it covers
  for (let x0 = 0; x0 < w; x0 += 16) for (let y0 = 0; y0 < h; y0 += 16) {
    let n = 0, id = 0, a = w, b = 0, c = h, d = 0;
    for (let y = y0; y < y0 + 16 && y < h; y++) for (let x = x0; x < x0 + 16 && x < w; x++) if (m.hedge[y * w + x]) { n++; id = m.hedgeId[y * w + x]; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
    const hz = (x, y) => x >= w || y >= h || m.hedge[y * w + x]; if (n > 110 && !(n === 256 && hz(x0 + 40, y0 + 40) && hz(x0 + 8, y0 + 36) && hz(x0 + 36, y0 + 8))) O.push({ x: a, y: c, w: b - a + 1, h: d - c + 1, height: F.hedges[id - 1].height });
  }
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
/** per 8 px cell, how strongly the oak's canopy shades the room: strong over the north and west, zero over the practice yard */
export function dappleCover(room) {
  const W = Math.ceil(room.w / 8), H = Math.ceil(room.h / 8), d = new Uint8Array(W * H), yard = room.features.yard;
  for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
    const x = cx * 8 + 4, y = cy * 8 + 4, dOak = Math.sqrt((x - 240) ** 2 + ((y - 30) * 0.9) ** 2);
    let v = Math.max(1 - smooth(150, 235, dOak), 1 - smooth(100, 190, x) * 0.9);
    v *= 1 - smooth(300, 390, x) * smooth(90, 150, y); // the yard and the east in full sun
    if (inPoly(yard, x, y)) v = 0;
    d[cy * W + cx] = Math.round(clamp(v, 0, 1) * 255);
  }
  return { w: W, h: H, data: d };
}
