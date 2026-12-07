#!/usr/bin/env node
// Env preview: node tools/env-preview.mjs hollow [--out dir] [--seed n] [--crop x,y,w,h] [--scale k] [--check] [--seeds a,b,c]
// Writes: albedo 1x and 3x, -z, -normals, -part, floorAlt (cut, ash, bloom), -sil (1-bit walls and props), -solid (collision overlay),
// -first (480x270 first screen around the spawn, with a stand-in badger) at 1x and 3x, and -soft (a software look: LAYOUT, NEVER LIGHT).
import os from 'node:os';
import path from 'node:path';
import { Img } from '../src/art/tools/png.mjs';
import { NORMALS, Buf, lint } from '../src/art/buf.js';
import { RAMP_RGB, R } from '../src/art/palette.js';
import { hollow } from '../src/world/rooms/hollow.js';
import { timberline } from '../src/world/rooms/timberline.js';
import { TILE, SOLID } from '../src/world/room.js';
import { paintRoom } from '../src/art/env/paint.js';
import { PART, PART_NAME } from '../src/art/env/parts.js';
import { checkRoom, digest, propLint } from '../src/art/env/checks.js';
import { masks } from '../src/art/env/rooms.js';
import { curve } from '../src/world/rooms/shapes.js';
import { MAT, CELL } from '../src/world/room.js';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, flag = (k) => args.includes('--' + k);
const roomId = args[0] && !args[0].startsWith('--') ? args[0] : 'hollow';
const OUT = opt('out', path.join(os.tmpdir(), 'muzzle-env'));
const seed = +opt('seed', 1), tag = opt('tag', `${roomId}-s${seed}`);
const ROOMS = { hollow, timberline };
if (!ROOMS[roomId]) throw new Error('unknown room ' + roomId);
const room = ROOMS[roomId]();
const VIEW_W = 480, VIEW_H = 270;

/** the stand-in: a plain dark badger-sized silhouette, 20 wide, 30 tall, anchor at its feet */
export function standIn() {
  const b = new Buf(22, 32, 11, 31); b.set('fur', 1, { part: 250 });
  b.ellipse(11, 22, 10, 9); b.ellipse(11, 12, 8.5, 8); b.rect(4, 26, 5, 5); b.rect(13, 26, 5, 5); b.ellipse(11, 5, 6, 5);
  return b;
}
const cameraAt = (x, y) => ({ x: Math.max(0, Math.min(room.w - VIEW_W, Math.round(x - VIEW_W / 2))), y: Math.max(0, Math.min(room.h - VIEW_H, Math.round(y - VIEW_H / 2))) });

const t0 = Date.now();
const P = paintRoom(room, seed);
const ms = Date.now() - t0;

/** the frame as a list of draws: floor, sprites with actors sorted by gy, canopy */
function draws(floor = P.floor, actors = []) {
  const list = [...P.sprites.map((s) => ({ ...s })), ...actors].sort((a, b) => a.gy - b.gy || a.gx - b.gx);
  return [{ buf: floor, gx: 0, gy: 0, z: 0, floor: true }, ...list, ...P.canopy.map((c) => ({ ...c, canopy: true }))];
}
const bufOf = (d, tick = 0) => { if (d.buf) return d.buf; const a = d.anim; let t = tick % a.hold.reduce((s, v) => s + v, 0), k = 0; while (t >= a.hold[k]) { t -= a.hold[k]; k++; } return a.cels[k]; };

/** render to an Img region (cam x, y, w, h) at scale k in a given view */
function render(cam, k, view = 'albedo', actors = [], floor = P.floor, tick = 0) {
  const img = new Img(cam.w * k, cam.h * k, [20, 18, 24]);
  for (const d of draws(floor, actors)) {
    if (floor !== P.floor && d.kind === 'fringe') continue; // an alt floor means the patch was cut, burnt or regrown: its fringe is gone
    const b = bufOf(d, tick), x = d.gx - cam.x, y = d.gy - (d.z || 0) - cam.y;
    if (x - b.ox > cam.w || y - b.oy > cam.h || x - b.ox + b.w < 0 || y - b.oy + b.h < 0) continue;
    if (view === 'sil') {
      const isWall = (i) => [PART.WALL, PART.CAP, PART.ROOT, PART.BARK, PART.MOSS, PART.FOLIAGE].includes(b.part[i]) || (!d.floor && b.ramp[i]);
      for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) { const p = j * b.w + i; if (!b.ramp[p]) continue; img.rect((x + i - b.ox) * k, (y + j - b.oy) * k, k, k, isWall(p) || b.part[p] === 250 ? [0, 0, 0] : [255, 255, 255]); }
      continue;
    }
    img.buf(b, x * k, y * k, k, view, NORMALS);
  }
  return img;
}

function softLight(cam, k, actors) {
  // layout, never light: albedo x (ambient by normal + sun x shadow x dapple) + campfire glow
  const img = render(cam, 1, 'albedo', actors), nimg = render(cam, 1, 'normal', actors), zimg = render(cam, 1, 'z', actors);
  const W = room.w, H = room.h, sh = new Uint8Array(W * H), sx = 0.62, sy = 0.62; // ground offset per px of height, toward the SE
  for (const o of P.occluders) for (let t = 0; t <= o.height; t += 1) {
    const ox = Math.round(o.x + t * sx), oy = Math.round(o.y + t * sy);
    for (let y = Math.max(0, oy); y < Math.min(H, oy + o.h); y++) for (let x = Math.max(0, ox); x < Math.min(W, ox + o.w); x++) sh[y * W + x] = 1;
  }
  const out = new Img(cam.w * k, cam.h * k, [0, 0, 0]), S = [-0.48, -0.52, 0.7], Sl = Math.hypot(...S), D = P.dapple, C = P.dappleCover;
  for (let y = 0; y < cam.h; y++) for (let x = 0; x < cam.w; x++) {
    const p = (y * cam.w + x) * 4, c = [img.d[p], img.d[p + 1], img.d[p + 2]], n = [nimg.d[p] / 127 - 1, nimg.d[p + 1] / 127 - 1, nimg.d[p + 2] / 127 - 1], z = zimg.d[p];
    const gx = x + cam.x, gy = y + cam.y + z, ndl = Math.max(0, (n[0] * S[0] + n[1] * S[1] + n[2] * S[2]) / Sl);
    let sun = gx >= 0 && gy >= 0 && gx < W && gy < H && sh[gy * W + gx] && z < 6 ? 0 : 1;
    if (D && C && sun) { const cv = C.data[Math.min(C.h - 1, gy >> 3) * C.w + Math.min(C.w - 1, gx >> 3)] / 255, dv = D.data[((gy % D.h + D.h) % D.h) * D.w + ((gx % D.w + D.w) % D.w)] / 255; sun *= 1 - cv * (1 - dv) * 0.85; }
    let r = 0.42 + 0.12 * n[2], g = r, b = r + 0.06; r += sun * ndl * 0.85; g += sun * ndl * 0.8; b += sun * ndl * 0.6;
    for (const L of P.lights) { const d = Math.hypot(gx - L.x, gy - L.y) / L.r; if (d < 1) { const f = (1 - d) * (1 - d) * L.power; r += f * 1.0; g += f * 0.55; b += f * 0.2; } }
    out.rect(x * k, y * k, k, k, [Math.min(255, c[0] * r), Math.min(255, c[1] * g), Math.min(255, c[2] * b)]);
  }
  return out;
}

function crop(img, k) { return img; }
void crop;

const save = (img, name) => { const p = `${OUT}/${tag}-${name}.png`; img.save(p); return p; };
const whole = { x: 0, y: 0, w: room.w, h: room.h };
const spawnActor = { buf: standIn(), gx: room.spawn.x, gy: room.spawn.y };
const written = [];
const only = opt('only', null), want = (n) => !only || only.split(',').includes(n);
if (want('albedo')) { written.push(save(render(whole, 1), 'albedo')); written.push(save(render(whole, 3), 'albedo-3x')); }
if (want('z')) written.push(save(render(whole, 1, 'z'), 'z'));
if (want('normals')) written.push(save(render(whole, 1, 'normal'), 'normals'));
if (want('part')) written.push(save(render(whole, 1, 'part'), 'part'));
if (want('sil')) written.push(save(render(whole, 1, 'sil'), 'sil'));
if (want('alt') && P.floorAlt) for (const k of Object.keys(P.floorAlt)) written.push(save(render(whole, 1, 'albedo', [], P.floorAlt[k]), 'alt-' + k));
if (want('solid')) {
  const img = render(whole, 2);
  for (let ty = 0; ty < room.th; ty++) for (let tx = 0; tx < room.tw; tx++) {
    const v = room.solid[ty * room.tw + tx]; if (!v) continue; const col = v === SOLID.WALL ? [255, 40, 40] : v === SOLID.LOW ? [255, 220, 0] : [0, 160, 255];
    for (let i = 0; i < TILE * 2; i++) { img.rect(tx * TILE * 2 + i, ty * TILE * 2, 1, 1, col); img.rect(tx * TILE * 2, ty * TILE * 2 + i, 1, 1, col); img.rect(tx * TILE * 2 + i, ty * TILE * 2 + i, 1, 1, col); }
  }
  written.push(save(img, 'solid'));
}
const cam = cameraAt(room.spawn.x, room.spawn.y), first = { ...cam, w: VIEW_W, h: VIEW_H };
if (want('first')) { written.push(save(render(first, 1, 'albedo', [spawnActor]), 'first')); written.push(save(render(first, 3, 'albedo', [spawnActor]), 'first-3x')); }
if (want('soft')) { written.push(save(softLight(whole, 1, [spawnActor]), 'soft')); written.push(save(softLight(first, 2, [spawnActor]), 'first-soft')); }
const c = opt('crop', null);
if (c) { const [x, y, w, h] = c.split(',').map(Number), k = +opt('scale', 3); written.push(save(render({ x, y, w, h }, k, 'albedo', [spawnActor]), `crop-${x}-${y}`)); if (flag('soft')) written.push(save(softLight({ x, y, w, h }, k, [spawnActor]), `crop-${x}-${y}-soft`)); }

console.log(`paintRoom ${roomId} seed ${seed}: ${ms} ms, ${P.sprites.length} sprites, ${P.canopy.length} canopy, ${P.lights.length} lights, ${P.occluders.length} occluders; camera ${cam.x},${cam.y}`);
for (const p of written) console.log('  ' + p);
// planted faults: each must make one check fail (ground rule 11)
// a floor fault goes into the floor and all three alt floors alike, so only the check it targets trips
const floors = (P) => [P.floor, P.floorAlt.cut, P.floorAlt.ash, P.floorAlt.bloom];
const each = (fn) => (P, rm) => { for (const b of floors(P)) fn(b, P, rm); };
const PLANTS = {
  'tuft-on-path': each((b, P) => { const i = 90 * P.w + 470; P.dress[i] = 1; b.step[i] = 6; }),
  'flora-on-path': each((b, P) => { b.set('heather', 4, { part: PART.FLORA, n: 0, z: 0, em: 0 }).px(480, 100).px(481, 100); void P; }), // part tag only, no dress mark
  'straight-bank': each((b) => { for (let x = 30; x < 64; x++) { b.set('creek', 4, { part: PART.WATER, n: 0, z: 0, em: 0 }).px(x, 236); b.set('turf', 4, { part: PART.FLOOR, n: 0, z: 0, em: 0 }).px(x, 235); } }),
  'straight-turf': each((b) => { for (let y = 300; y < 304; y++) for (let x = 200; x < 232; x++) b.set('turf', 4, { part: PART.FLOOR, n: 0, z: 0, em: 0 }).px(x, y); for (let x = 200; x < 232; x++) b.set('turf', 3, { part: PART.FLOOR, n: 0, z: 0, em: 0 }).px(x, 304); }),
  'straight-dirt': each((b) => { for (let x = 300; x < 330; x++) b.set('loam', 4, { part: PART.DIRT, n: 0, z: 0, em: 0 }).px(x, 230); }),
  'turf-3-by-5': each((b, P) => { for (let y = 240; y < 244; y++) for (let x = 300; x < 310; x++) { b.set('turf', x < 305 ? 3 : 5, { part: PART.FLOOR, n: 0, z: 0, em: 0 }).px(x, y); P.dress[y * P.w + x] = 0; } }),
  'bare-slab': each((b, P) => { for (let y = 196; y < 300; y++) for (let x = 220; x < 345; x++) { const i = y * P.w + x; if (b.part[i] === PART.FLORA || b.part[i] === PART.FLOOR) { b.part[i] = PART.FLOOR; b.ramp[i] = R.turf; b.step[i] = 4; } P.dress[i] = 0; } }),
  'gold': each((b) => { b.set('gold', 5, { part: PART.FLORA, n: 0, z: 0, em: 0 }).px(100, 100); }),
  'canopy-centre': (P) => { const b = new Buf(20, 20, 0, 0); b.set('leaf', 4, { part: PART.FOLIAGE }).rect(0, 0, 20, 20); P.canopy.push({ id: 'x', buf: b, gx: 280, gy: 200, z: 0 }); },
  'alt-leak': (P) => { P.floorAlt.cut.set('ash', 3, { part: PART.ASH }).px(240, 240); },
  'chroma': each((b, P) => { for (let i = 0; i < P.w * P.h; i += 2) if (b.part[i] === PART.FLOOR) { b.ramp[i] = R.clover; b.step[i] = 6; } }),
  'flowers-everywhere': each((b, P) => { for (let i = 0; i < P.w * P.h; i += 3) if (b.part[i] === PART.FLOOR) { b.ramp[i] = R.heather; b.step[i] = 4; b.part[i] = PART.FLORA; } }),
  'speckle-prop': (P) => { const s = P.sprites.find((q) => q.id === 'barrel'); const b = s.buf.clone(); for (let k = 0; k < 14; k++) b.set('petal', 7, { part: PART.PROP }).px(2 + (k % 4) * 3, 3 + Math.floor(k / 4) * 4); s.buf = b; },
  'fringe-gone': (P) => { P.sprites = P.sprites.filter((s) => s.kind !== 'fringe'); },
  'wall-off-tile': each((b) => { b.set('hedge', 3, { part: PART.WALL, z: 20, n: 0, em: 0 }).rect(220, 240, 80, 30); }),
  'torn-is-shut': (P) => { const s = P.sprites.find((q) => q.id === 'barricade'); s.states = { ...s.states, torn: s.states.shut.clone() }; }, // a torn state nobody tore
  'white-notice': (P) => { const s = P.sprites.find((q) => q.id === 'barricade'), b = s.states.shut.clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] === R.paper && b.step[i] === 6) b.step[i] = 7; s.states = { ...s.states, shut: b }; s.buf = b; },
  'gold-on-open': (P) => { const s = P.sprites.find((q) => q.id === 'barricade'), b = s.states.open.clone(); for (let i = 0; i < 40; i++) if (b.ramp[i + b.w * 20]) b.ramp[i + b.w * 20] = R.gold; s.states = { ...s.states, open: b }; },
  'stake-off-line': (P) => { const s = P.sprites.find((q) => q.id === 'stake-h2'); s.gx += 6; },
  'stake-in-lane-mouth': (P) => { const s = P.sprites.find((q) => q.id === 'stake-h0'); s.gx = 490; s.gy = 70; },
};
// the Timberline's planted faults: one per check of its own, plus the shared checks its coordinates differ for
const TPLANTS = {
  'cut-the-lane': (P, rm) => { for (let tx = 0; tx < rm.tw; tx++) rm.solid[18 * rm.tw + tx] = SOLID.WALL; }, // a wall across the room north of the spawn
  'crew-on-stump': (P, rm) => { const st = rm.stumps[0]; rm.crew[0].at = [st.x, st.y]; },
  'crew-at-spawn': (P, rm) => { rm.crew[4].at = [rm.spawn.x + 20, rm.spawn.y - 60]; },
  'landmarks-away': (P) => { for (const s of P.sprites) if (/^(felled|oak-stump|stump|stack|sawpit|tree|tent|lantern|table|kettle|stake)/.test(s.id)) s.gy -= 400; },
  'speckle-floor': each((b, P) => { for (let y = 40; y < 320; y += 3) for (let x = 20; x < 620; x += 3) { const i = y * P.w + x; if (b.part[i] === PART.FLOOR && !P.dress[i]) { b.step[i] = b.step[i] === 5 ? 4 : 5; } } }),
  'red-ribbon': (P) => { for (const s of P.sprites) if (/^stake/.test(s.id)) s.anim = { ...s.anim, cels: s.anim.cels.map((c) => { const b = c.clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] === R.patina) b.ramp[i] = R.leather; return b; }) }; },
  'white-chalk': (P) => { const s = P.sprites.find((q) => q.id === 'tree'); const b = s.buf.clone(); for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i] === R.mist) b.step[i] = 7; s.buf = b; void 0; },
  'flora-on-lane': each((b) => { b.set('heather', 4, { part: PART.FLORA, n: 0, z: 0, em: 0 }).px(402, 330).px(403, 330); }),
  'straight-mud': each((b) => { for (let x = 120; x < 160; x++) b.set('mire', 4, { part: PART.DIRT, n: 0, z: 0, em: 0 }).px(x, 200); }),
  'gold': each((b) => { b.set('gold', 5, { part: PART.FLORA, n: 0, z: 0, em: 0 }).px(100, 100); }),
  'speckle-prop': (P) => { const s = P.sprites.find((q) => q.id === 'table'); const b = s.buf.clone(); for (let k = 0; k < 14; k++) b.set('petal', 7, { part: PART.PROP }).px(4 + (k % 7) * 4, 7 + Math.floor(k / 7) * 2); s.buf = b; },
  'stair-edge': each((b) => { for (let j = 0; j < 30; j++) for (let x = 470; x < 470 + 30 - j; x++) b.set('mire', 6, { part: PART.DIRT, n: 0, z: 0, em: 0 }).px(x, 260 + j); }), // a 45-degree patch edge, one pixel a step
  'alike-stumps': (P, rm) => { const S = rm.stumps.filter((q) => q.kind === 'stump'), A = S[0], B = S.slice(1).sort((p, q) => Math.hypot(p.x - A.x, p.y - A.y) - Math.hypot(q.x - A.x, q.y - A.y))[0]; Object.assign(B, { size: A.size, lean: A.lean, mark: A.mark }); },
  'even-lane': each((b, P, rm) => { const m = masks(rm); for (let i = 0; i < b.part.length; i++) if (m.path[i] || b.part[i] === PART.DIRT || b.part[i] === PART.WATER || b.part[i] === PART.SHORE) b.set('sedge', 5, { part: PART.STUBBLE, n: 0, z: 0, em: 0 }).px(i % P.w, (i / P.w) | 0);
    for (const [x, y] of [...curve(rm.features.lane.line, false, 12), ...curve(rm.features.ruts.line, false, 12)]) for (let dy = -15; dy <= 15; dy++) for (let dx = -15; dx <= 15; dx++) if (dx * dx + dy * dy <= 225) b.set('mire', 3, { part: PART.DIRT, n: 0, z: 0, em: 0 }).px(Math.round(x + dx), Math.round(y + dy)); }), // a track of one width
};
if (roomId === 'timberline') { for (const k of Object.keys(PLANTS)) delete PLANTS[k]; Object.assign(PLANTS, TPLANTS); }
if (flag('check') || opt('plant', null)) {
  const seeds = (opt('seeds', String(seed))).split(',').map(Number), plant = opt('plant', null);
  if (plant && !PLANTS[plant]) throw new Error('unknown plant ' + plant + '; one of ' + Object.keys(PLANTS).join(' '));
  let bad = 0;
  for (const s of seeds) {
    const r = checkRoom(room, s, { print: true, plant: plant && PLANTS[plant] }); bad += r.fail.length;
    if (!plant) {
      const a = digest(r.P), b = digest(paintRoom(room, s)), c = digest(paintRoom(room, s + 1));
      const ok = a === b && a !== c; console.log(`  ${ok ? 'ok  ' : 'FAIL'} deterministic: ${a.toString(16)} == ${b.toString(16)}, seed ${s + 1} differs (${c.toString(16)})`); if (!ok) bad++;
    }
    { // prop lint on this seed: lone pixels under 2.5% on every prop cel (planted: speckle-prop)
      const rows = propLint(r.P), over = rows.filter((l) => l.orphanPct >= 2.5);
      if (!plant && s === seeds[0]) { console.log('  -- prop lint table (seed ' + s + ')'); for (const l of rows) console.log(`    ${l.id.padEnd(18)} px ${String(l.px).padStart(5)}  colours ${String(l.colours).padStart(2)}  meanCluster ${String(l.meanCluster).padStart(5)}  orphans ${String(l.orphanPct).padStart(5)}%  spurs ${l.spurPct}%`); }
      console.log(`  ${over.length ? 'FAIL' : 'ok  '} prop lint: lone pixels < 2.5% on every cel: ${over.length ? over.map((l) => l.id + ' ' + l.orphanPct + '%').join(', ') : 'worst ' + Math.max(...rows.map((l) => l.orphanPct)) + '%'}`); if (over.length) bad++;
    }
  }
  if (bad) { console.log(`CHECK FAILED: ${bad} failures`); process.exitCode = 1; } else console.log('CHECK OK');
}
void RAMP_RGB; void PART_NAME; void lint; void MAT; void CELL;
