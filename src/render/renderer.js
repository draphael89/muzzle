// MUZZLE renderer (ported from FARSICK's, turned to daylight). Pure in (room, grid, frame arguments): nothing that shows survives from one frame
// to the next except the grid texture, which mirrors the sim's grid. API: docs/agents/render.md.
import { createGL, initGL, texture } from './gl.js';
import { createAtlas } from './atlas.js';
import { buildGpu, cpuArrays, MAX } from './gpu.js';
import { uploadRoom } from './room.js';
import { MF, MOOD_SIZE, mixMood, moodOf } from './moods.js';
import { HUE, rampId, stepped } from './pack.js';
import { gone } from './grid.js';
import { benchRun } from './bench.js';

export const VIEWS = ['final', 'albedo', 'normals', 'light', 'emissive', 'z', 'shadow', 'bloom', 'resolve', 'class', 'object', 'occluders', 'ghost', 'fx', 'lamps', 'noedge']; // index = uDebug. noedge = final without the mirror past the room's edge (the check's control)
export const ALL_VIEWS = [...VIEWS, 'ground', 'ui', 'atlas'];
/** look parameters, all changeable at runtime with setParam; art direction lives here and in moods.js */
export const DEFAULTS = {
  wrap: 0.1, wallWrap: 0.5, rim: 0.6, soft: 0.9, fall: 5, flat: 0.62, core: 0.85, lightGain: 30, coolGain: 1.6, bloom: 1, wash: 0.94, adapt: 0.6, knee: 6, skirt: 0.7, cream: 1, amber: 0.74,
  key: 1, keyFoe: 0.55, heroFill: 0.16, actorFill: 0.06, exposure: 1, sunWrap: 0.08, faceSun: 1, shadows: 1, dapple: 1, wind: 1,
};
const MIN_W = 480, MIN_H = 270, MAX_W = 640, MAX_H = 360, OVER = 2, SHADOWS = 6;
// light kinds: [profile (1 hot, 0 soft), gain (0 = warm fire, 1 = cool, 2 = friendly glow)]. An unknown kind throws: a default profile once drew a beige disc
// The third number: 0 = a smooth pool; n = the falloff in n hard bands. What flashes (a shot, a spark, a blast) is banded: a smooth glow round a flash read as engine bloom, not as pixel art
const KIND = { campfire: [1, 0, 0], fire: [1, 0, 0], flame: [1, 0, 0], lamp: [1, 0, 0], ember: [0.6, 0, 0], glow: [0, 1, 0], water: [0, 1, 0], muzzle: [0.15, 2, 3], shot: [0.15, 2, 2], spark: [0.6, 2, 2], bloom: [0, 1, 0], blast: [1, 0, 3] };
const RGB = new Float64Array(3), DOFF = new Int32Array(4);
const hash3 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (((h ^ (h >>> 16)) >>> 0) / 4294967296 * 3) | 0; };

export function createRenderer(canvas) {
  const gl = createGL(canvas), lose = gl.getExtension('WEBGL_lose_context'), A = cpuArrays(), atlas = createAtlas(gl), P = { ...DEFAULTS };
  // the GPU side reads parameters from a Float32Array mirror (P.v at P.i[name]): a double read from an object and handed on is boxed every frame
  const PK = Object.keys(DEFAULTS), PV = new Float32Array(PK.length); PK.forEach((k, i) => { PV[i] = P[k]; }); Object.defineProperty(P, 'v', { value: PV }); Object.defineProperty(P, 'i', { value: Object.fromEntries(PK.map((k, i) => [k, i])) });
  let gpu = null, room = null, occOverride = null, view = 'final', page = 0, lost = false, frameNo = 0, last = null;
  const M = new Float32Array(MOOD_SIZE), dev = { w: 0, h: 0, scale: 1, x: 0, y: 0 };
  const F = { t: 0, wt: 0, camX: 0, camY: 0, ox: 0, oy: 0, sx: 0, sy: 0, par: 0, parY: 0, iw: MIN_W, ih: MIN_H, wind: 1, draws: 0, bleed: 0, ringX: 0, ringY: 0, ringR: 0, ringOn: 0 };
  const post = new Float32Array(4); // hurt vignette, danger, flash, freeze
  const stats = { drawCalls: 0, sprites: 0, culled: 0, skippedCells: 0, lights: 0, lightsDropped: 0, missing: 0, shadows: 0, casters: 0, particles: 0, ghosts: 0, cpuMs: 0, overlayMs: 0, overlayPx: 0, gridPx: 0, atlas: atlas.stats, view: { w: MIN_W, h: MIN_H, scale: 1 }, restores: 0 };
  const order = new Int32Array(MAX.sprites), keys = new Float64Array(MAX.sprites), slots = new Map();
  const hero = { on: false, x: 0, y: 0 }, topI = new Int32Array(SHADOWS + 1), topD = new Float64Array(SHADOWS + 1), slotIds = { next: 3 };
  const overlays = { ground: null, fx: null, ui: null };
  const G = { src: null, tex: null, cw: 0, ch: 0, full: true }; // the grid mirror

  // ---------------------------------------------------------------- size
  function layout() {
    const w = canvas.width, h = canvas.height; if (w === dev.w && h === dev.h && gpu.T) return; dev.w = w; dev.h = h;
    const k = Math.max(1, Math.floor(Math.min(w / MIN_W, h / MIN_H))); F.iw = Math.max(MIN_W, Math.min(MAX_W, Math.ceil(w / k))); F.ih = Math.max(MIN_H, Math.min(MAX_H, Math.ceil(h / k)));
    dev.scale = k; dev.x = Math.floor((w - F.iw * k) / 2); dev.y = Math.floor((h - F.ih * k) / 2); stats.view.w = F.iw; stats.view.h = F.ih; stats.view.scale = k;
    gpu.resize(F.iw + OVER * 2, F.ih + OVER * 2); gl.viewport(0, 0, w, h);
  }

  // ---------------------------------------------------------------- build and context loss
  function build() {
    atlas.evictAll(true); gpu = buildGpu(gl, A); overlays.ground = overlays.fx = overlays.ui = null; dev.w = 0; layout();
    if (G.tex) { G.tex = null; G.full = true; } if (room) { const P0 = room.painted; room = uploadRoom(gl, P0); if (occOverride) room.setOccluders(occOverride); }
  }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { try { initGL(gl); build(); lost = false; stats.restores++; if (api.onrestore) api.onrestore(); } catch (e) { console.error('context restore failed: ' + e.message); } });
  atlas.init(); build();

  // ---------------------------------------------------------------- the living floor: one R8 texture of cell states, dirty rect only
  function syncGrid() {
    const g = G.src; if (!g) return null;
    if (!G.tex || G.cw !== g.cw || G.ch !== g.ch) { if (G.tex) G.tex.free(); G.tex = texture(gl, 'R8', g.cw, g.ch); G.cw = g.cw; G.ch = g.ch; G.full = true; }
    const d = g.dirty;
    if (G.full) { G.tex.update(g.state); stats.gridPx += g.cw * g.ch; G.full = false; }
    else if (d && d.x1 >= d.x0 && d.y1 >= d.y0) { const x0 = Math.max(0, d.x0), y0 = Math.max(0, d.y0), x1 = Math.min(g.cw - 1, d.x1), y1 = Math.min(g.ch - 1, d.y1); if (x1 >= x0 && y1 >= y0) { G.tex.updateRect(g.state, x0, y0, x1 - x0 + 1, y1 - y0 + 1); stats.gridPx += (x1 - x0 + 1) * (y1 - y0 + 1); } } // inclusive rect
    if (d) { d.x0 = g.cw; d.y0 = g.ch; d.x1 = -1; d.y1 = -1; } // emptied in place, as the sim's grid.clean() does: nobody allocates a rect
    return G.tex;
  }

  // ---------------------------------------------------------------- overlays: three R8 textures each, dirty rect only, no copies
  function overlay(name, o) {
    if (!o) return null; let s = overlays[name];
    if (!s || s.w !== o.w || s.h !== o.h || s.src !== o || s.seen < frameNo - 1) { // new, or not shown last frame: its dirty rect says nothing about this texture
      if (s && (s.w !== o.w || s.h !== o.h)) { s.r.free(); s.s.free(); s.e.free(); s = null; }
      if (!s) s = overlays[name] = { w: o.w, h: o.h, src: o, r: texture(gl, 'R8', o.w, o.h), s: texture(gl, 'R8', o.w, o.h), e: texture(gl, 'R8', o.w, o.h), ox: 0, oy: 0, seen: 0 };
      s.src = o; s.r.update(o.ramp); s.s.update(o.step); s.e.update(o.em); stats.overlayPx += o.w * o.h; if (typeof o.dirty === 'function') o.dirty();
    } else {
      const d = o.dirty(); let x = d.x, y = d.y, w = d.w, h = d.h; x = Math.max(0, x); y = Math.max(0, y); w = Math.min(o.w - x, w); h = Math.min(o.h - y, h);
      if (w > 0 && h > 0) { s.r.updateRect(o.ramp, x, y, w, h); s.s.updateRect(o.step, x, y, w, h); s.e.updateRect(o.em, x, y, w, h); stats.overlayPx += w * h; }
    }
    s.seen = frameNo;
    // world layers say which world pixel their (0,0) is (cx, cy); the UI layer's (0,0) is the view's top-left pixel
    if (name !== 'ui') { s.ox = o.cx - F.ox; s.oy = o.cy - F.oy; } else { s.ox = OVER; s.oy = OVER; } return s;
  }

  // ---------------------------------------------------------------- sprites
  const n = { spr: 0, ghost: 0, blob: 0, cast: 0 };
  function sortSprites(list) { // shell sort by (ground row, index): stable, in place, no garbage
    const c = Math.min(list.length, MAX.sprites); for (let i = 0; i < c; i++) { order[i] = i; const d = list[i]; keys[i] = (d.gy === undefined ? d.y : d.gy) * 4096 + i; }
    let g = 1; while (g < c / 3) g = g * 3 + 1;
    for (; g >= 1; g = (g / 3) | 0) for (let i = g; i < c; i++) { const o = order[i], k = keys[o]; let j = i; while (j >= g && keys[order[j - g]] > k) { order[j] = order[j - g]; j -= g; } order[j] = o; }
    return c;
  }
  function objId(d, i) {
    const s = d.slot; if (s === 'hero') return 2;
    if (s !== undefined && s !== 'prop') { let e = slots.get(s); if (e === undefined) { e = { v: 0, f: -1 }; slots.set(s, e); } if (e.f !== frameNo) { e.f = frameNo; e.v = slotIds.next < 199 ? slotIds.next++ : 199; } return e.v; } // stamped, never cleared: Map.clear() reallocates its table every frame
    return d.cast && slotIds.next < 199 ? slotIds.next++ : 200 + (i % 50);
  }
  function put(arr, k, h, x, y, id, d, flags) {
    const o = k * 16; arr[o] = x; arr[o + 1] = y; arr[o + 2] = h.w; arr[o + 3] = h.h; arr[o + 4] = h.x; arr[o + 5] = h.y; arr[o + 6] = h.page; arr[o + 7] = id;
    arr[o + 8] = d.z | 0; arr[o + 9] = flags; arr[o + 10] = d.flash || 0; arr[o + 11] = d.dissolve || 0;
    const t = d.tint; if (t) { arr[o + 12] = t[0] === 'own' ? 255 : rampId(t[0]); arr[o + 13] = t[1]; arr[o + 14] = t[2] === undefined ? 1 : t[2]; } else arr[o + 12] = arr[o + 13] = arr[o + 14] = 0;
    arr[o + 15] = h.sway ? h.oy : 0;
  }
  function drawOne(d, i, canopy) {
    if (d.cell !== undefined && d.cell >= 0 && G.src && gone(G.src.state[d.cell])) { stats.skippedCells++; return; } // cut, ash or burning: the fringe is gone, and so is its shadow
    const h = d.h || atlas.handle(d.buf); if (!h.w) return; const gx = Math.round(d.x), gy = Math.round(d.y), z = d.z | 0, x = gx - h.ox - F.ox, y = gy - z - h.oy - F.oy, vw = gpu.vw, vh = gpu.vh;
    const on = x < vw + 2 && y < vh + 2 && x + h.w > -2 && y + h.h > -2, near = d.cast && x < vw + 120 && y < vh + 120 && x + h.w > -120 && y + h.h > -120;
    if (!on && !near && !d.blob) { stats.culled++; return; } if (!atlas.ensure(h)) { stats.missing++; return; }
    const actor = d.slot !== undefined && d.slot !== 'prop', id = canopy ? 254 : objId(d, i);
    if (near && n.cast < MAX.casters && !(d.dissolve > 0.6)) {
      const o = n.cast++ * 4, ox = h.x + h.ox, oy = h.y + h.oy; A.c0[o] = gx; A.c0[o + 1] = gy; A.c0[o + 2] = z; A.c0[o + 3] = id; A.c1[o] = ox; A.c1[o + 1] = oy; A.c1[o + 2] = h.page; A.c2[o] = h.x; A.c2[o + 1] = h.y; A.c2[o + 2] = h.x + h.w; A.c2[o + 3] = h.y + h.h;
    }
    if (!on) return;
    if (d.blob && n.blob < MAX.blobs) { const o = n.blob++ * 4, k = z > 0 ? Math.max(0.4, 1 - z / 60) : 1; A.blob[o] = gx - F.ox; A.blob[o + 1] = gy - F.oy; A.blob[o + 2] = Math.max(2, d.blob.rx * k) + 0.5; A.blob[o + 3] = Math.max(1, d.blob.ry * k) + 0.5; }
    if (n.spr < MAX.sprites) { put(A.spr, n.spr++, h, x, y, id, d, actor ? 1 : 0); stats.sprites++; }
    if (d.see && n.ghost < MAX.ghost) put(A.ghost, n.ghost++, h, x, y, id, d, 1);
  }
  function gather(f) {
    n.spr = n.ghost = n.blob = n.cast = 0; if (slots.size > 4096) slots.clear(); slotIds.next = 3; hero.on = false;
    const list = f.sprites; if (list) { const c = sortSprites(list); for (let k = 0; k < c; k++) { const d = list[order[k]]; if (d.slot === 'hero' && !hero.on) { hero.on = true; hero.x = d.x; hero.y = d.y; } drawOne(d, order[k], false); } }
    const can = f.canopy; if (can) for (let k = 0; k < can.length; k++) drawOne(can[k], k, true);
    stats.casters = n.cast; stats.ghosts = n.ghost;
  }
  function particles(p) {
    if (!p || !p.n) return 0; const D = A.part; let k = 0; const vw = gpu.vw, vh = gpu.vh;
    for (let i = 0; i < p.n && k < MAX.particles; i++) {
      const z = p.z[i], x = Math.round(p.x[i]) - F.ox, y = Math.round(p.y[i] - z) - F.oy, s = p.size[i]; if (x <= -s || y <= -s || x >= vw || y >= vh || !p.ramp[i]) continue;
      const o = k++ * 8; D[o] = x; D[o + 1] = y; D[o + 2] = s; D[o + 3] = z; D[o + 4] = p.ramp[i]; D[o + 5] = p.step[i]; D[o + 6] = p.em[i];
    }
    return k;
  }

  // ---------------------------------------------------------------- lights
  function reach(l) { return l.x + l.r > F.ox && l.x - l.r < F.ox + gpu.vw && l.y - l.z + l.r * 1.42 > F.oy && l.y - l.z - l.r * 1.42 < F.oy + gpu.vh; }
  function pickShadows(list) { // the nearest to the hero, with the next one's distance kept so the last shadow fades instead of popping
    const hx = hero.on ? hero.x : F.ox + gpu.vw / 2, hy = hero.on ? hero.y : F.oy + gpu.vh / 2; let c = 0;
    for (let i = 0; i < list.length; i++) {
      const l = list[i]; if (!l.shadow || !reach(l)) continue; const dx = l.x - hx, dy = l.y - hy, d = Math.sqrt(dx * dx + dy * dy); if (c > SHADOWS && d >= topD[SHADOWS]) continue;
      let j = Math.min(c, SHADOWS); while (j > 0 && topD[j - 1] > d) { if (j <= SHADOWS) { topD[j] = topD[j - 1]; topI[j] = topI[j - 1]; } j--; } topD[j] = d; topI[j] = i; if (c <= SHADOWS) c++;
    }
    return c;
  }
  function lights(list) {
    if (!list) return 0; const D = A.light, c = pickShadows(list), cut = c > SHADOWS ? topD[SHADOWS] : 1e9; let k = 0; stats.shadows = Math.min(c, SHADOWS); stats.lightsDropped = 0;
    for (let i = 0; i < list.length; i++) {
      const l = list[i], q = KIND[l.kind]; if (!q) throw new Error('unknown light kind ' + l.kind); if (!reach(l) || !(l.power > 0)) continue; if (k >= MAX.lights) { stats.lightsDropped++; continue; }
      let pw = l.power * (q[1] === 0 ? P.lightGain * M[MF.warm] : q[1] === 1 ? P.coolGain : 4);
      if (l.flicker) { const b = Math.floor(F.t / 5.5 + (l.x * 3 + l.y) % 7) | 0; pw *= 1 + l.flicker * 0.5 * (hash3(b, (l.x * 31 + l.y * 17) | 0) - 1); }
      const o = k++ * 12, col = l.color; if (col.length === 2) { const h = (rampId(col[0]) * 8 + col[1]) * 3; RGB[0] = HUE[h]; RGB[1] = HUE[h + 1]; RGB[2] = HUE[h + 2]; } else { RGB[0] = col[0]; RGB[1] = col[1]; RGB[2] = col[2]; } let r = RGB[0], g = RGB[1], b = RGB[2];
      if (q[0] === 1) { const m = Math.max(r, g, b) || 1; r = r / m; g = Math.max(0.36, Math.min(0.42, g / m)); b = Math.min(0.03, b / m); } // amber, never salmon or rust: enough green, hardly any blue. The resolve runs the middle to cream gold
      let sh = 0; if (l.shadow) for (let j = 0; j < Math.min(c, SHADOWS); j++) if (topI[j] === i) sh = Math.max(0, Math.min(1, (cut - topD[j]) / 32));
      let bits = 0; if (sh > 0) { const rr = (l.r + 24) * (l.r + 24); for (let j = 0; j < n.cast; j++) { const dx = A.c0[j * 4] - l.x, dy = A.c0[j * 4 + 1] - l.y, dd = dx * dx + dy * dy; if (dd < rr && dd > 49) bits |= 1 << j; } }
      D[o] = l.x; D[o + 1] = l.y; D[o + 2] = l.z; D[o + 3] = l.r; D[o + 4] = r * pw; D[o + 5] = g * pw; D[o + 6] = b * pw; D[o + 7] = sh; D[o + 8] = bits; D[o + 9] = sh > 0 ? room.occ.ownId(l.x, l.y, l.z) : 254; D[o + 10] = q[0]; D[o + 11] = q[2];
    }
    return k;
  }

  // ---------------------------------------------------------------- frame
  function setMood(m) { if (Array.isArray(m)) mixMood(moodOf(m[0]), moodOf(m[1]), m[2], M); else if (m && m.a !== undefined && m.b !== undefined) mixMood(moodOf(m.a), moodOf(m.b), m.k, M); else M.set(moodOf(m || room.painted.mood || 'noon')); }
  function setPost(p) { post[0] = p && p.vignette ? Math.min(1, p.vignette / 18) : 0; post[1] = (p && p.danger) || 0; post[2] = (p && p.flash) || 0; post[3] = (p && p.freezeTint) || 0; }
  /** the canopy's flutter: two sets of leaves, each nudged by whole pixels, on a 7.5 Hz step */
  function dappleOffsets(t) { const k = Math.floor(t / 8); DOFF[0] = Math.round(1.3 * Math.sin(k * 0.83) + 0.7 * Math.sin(k * 2.17)); DOFF[1] = Math.round(0.8 * Math.sin(k * 0.61 + 1.3)); DOFF[2] = Math.round(1.3 * Math.sin(k * 0.71 + 2.1) + 0.7 * Math.sin(k * 1.93 + 0.4)); DOFF[3] = Math.round(0.8 * Math.sin(k * 0.53 + 4.2)); return DOFF; }
  function frame(f) {
    if (lost || !room) return; const tm = api.timing, t0 = tm ? performance.now() : 0; last = f; frameNo++; layout(); atlas.begin(frameNo);
    F.t = f.t; F.wt = stepped(f.t); F.bleed = f.bleed | 0; F.camX = Math.floor(f.cam.x) | 0; F.camY = Math.floor(f.cam.y) | 0; F.ox = F.camX - OVER; F.oy = F.camY - OVER;
    F.sx = Math.floor((f.cam.x - F.camX) * dev.scale) | 0; F.sy = Math.floor((f.cam.y - F.camY) * dev.scale) | 0; F.par = ((F.ox % 8) + 8) % 8; F.parY = ((F.oy % 8) + 8) % 8; F.wind = P.wind; F.draws = 0;
    F.fire = f.ownFire ? 0 : 1;
    const br = f.bloomRing; if (br) { F.ringX = br.x; F.ringY = br.y; F.ringR = br.r; F.ringOn = 1; } else F.ringOn = 0;
    stats.sprites = stats.culled = stats.skippedCells = 0; stats.overlayPx = 0; stats.gridPx = 0;
    setMood(f.mood); setPost(f.post);
    const t1 = tm ? performance.now() : 0, og = overlay('ground', f.ground), ofx = overlay('fx', f.fx), oui = overlay('ui', f.ui), gt = syncGrid(); if (tm) stats.overlayMs = performance.now() - t1;
    gather(f); const np = view === 'albedo' ? 0 : particles(f.particles); stats.particles = np;
    gpu.floor(room, F, gt); if (og) gpu.ground(og, room, F); gpu.sprites(room, F, atlas, n.blob, n.spr, np); gpu.ghost(F, atlas, n.ghost);
    gpu.sun(room, F, atlas, A, n.cast, P, M, dappleOffsets(f.t));
    const nl = lights(f.lights); stats.lights = nl; gpu.lights(room, F, atlas, A, nl, n.cast, P); gpu.bloom(F, ofx);
    const dbgOv = view === 'ground' ? og : view === 'ui' ? oui : null, dbg = view === 'ground' || view === 'ui' ? 13 : Math.max(0, VIEWS.indexOf(view));
    if (view === 'atlas') gpu.atlasView(atlas, page); else gpu.resolve(room, F, dbg === 13 && view !== 'fx' ? dbgOv : ofx, P, M, post, dbg);
    gpu.present(F, view === 'final' ? oui : null, M, dev, false); stats.drawCalls = F.draws; if (tm) stats.cpuMs = performance.now() - t0;
  }

  const one = new Uint8Array(4);
  const api = {
    gl, P, stats, views: ALL_VIEWS, atlas, onrestore: null, mood: M,
    /** stats.cpuMs and stats.overlayMs: three performance.now() calls a frame, which box a double each (~50 B). false: no timings, no garbage */
    timing: true,
    get lost() { return lost; }, get room() { return room; }, get view() { return view; },
    /** view size in world px and its integer scale: clamp the camera with this, not with 480x270 */
    get size() { if (!lost) layout(); return stats.view; },
    loadRoom(painted) { if (room) room.free(); occOverride = null; room = null; G.full = true; if (lost) { room = { painted }; return; } room = uploadRoom(gl, painted); },
    /** the sim's living-floor grid; a new object (or a room change, or a context restore) is uploaded whole, then only its dirty rect. null: no grid */
    setGrid(grid) { if (grid !== G.src) G.full = true; G.src = grid; },
    sprite(buf) { return atlas.handle(buf); },
    /** a Buf that was repainted in place */
    touch(buf) { atlas.touch(buf); },
    setOccluders(list) { occOverride = list; if (!lost) room.setOccluders(list); },
    updateFloor(x, y, w, h) { if (!lost) room.updateFloor(x, y, w, h); },
    frame,
    setView(v, pg = 0) { if (!ALL_VIEWS.includes(v)) throw new Error('unknown view ' + v); view = v; page = pg; },
    setParam(k, v) { if (!(k in DEFAULTS)) throw new Error('unknown param ' + k); P[k] = v; P.v[P.i[k]] = v; },
    /** device pixels -> world pixels (cursor). cam = the frame's camera */
    toWorld(dx, dy, cam, out = { x: 0, y: 0 }) { out.x = (dx - dev.x) / dev.scale + cam.x; out.y = (dy - dev.y) / dev.scale + cam.y; return out; },
    /** redraw the last frame's present and return what the screen shows at 1x (no sub-pixel shift, UI included) */
    readPixels() {
      if (lost || !last) throw new Error('nothing to read'); const w = F.iw, h = F.ih, d = new Uint8ClampedArray(w * h * 4); gpu.present(F, view === 'final' && overlays.ui && last.ui ? overlays.ui : null, M, dev, true);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(d.buffer)); return { w, h, data: d };
    },
    /** waits for the GPU (dev only) */
    sync() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); },
    /** benching is true while a bench runs: a wrapper that times frames itself (shell/debug.js) must stand aside, since timer queries cannot nest */
    bench(count = 300, amplify = 4, frameAt = null) { const base = last; api.benching = true; return benchRun(api, count, amplify, frameAt || ((t) => { base.t = t; return base; })).finally(() => { api.benching = false; }); },
    /** test hooks for context loss */
    lose() { if (!lose) throw new Error('WEBGL_lose_context missing'); lose.loseContext(); }, restore() { lose.restoreContext(); },
    evictAll() { atlas.evictAll(); },
    destroy() { if (room && room.free) room.free(); if (lose && !lost) lose.loseContext(); },
  };
  return api;
}
