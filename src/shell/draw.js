// scene -> the renderer's frame. Writes no game logic and keeps nothing between frames but pools: sprite records, the frame object and
// the three overlays are reused, so a steady scene allocates nothing here.
//
//   scene = { room, painted, actors: [{kind, x, y, z, px?, py?, facing, clip, cel, flash, dissolve, cast, cell?, slot?}],
//             shots: [{kind, x, y, z, vx, vy, friendly, alive?}], zones: [{kind, x, y, r, life, alive?}]  (pooled: alive === false is skipped), grid, lights: [], cam: {x, y}, post: {},
//             mood?, bloomRing?, particles?, labels?: [{x, y, text}] }
//   painted.sprites  static sprite records {buf | cels, x, y, z, cast, cell, slot: 'prop'} drawn every frame (a record with cels animates at 7.5 Hz)
//   painted.lights   authored lights, drawn before the scene's
import { Overlay } from '../fx/overlay.js';
import { frameOf, isStandin } from './registry.js';
import { font } from './font.js';

const OVER = 2;
const SHADOW_STEP = 1;

export function createDraw(R) {
  const ground = new Overlay(484, 274), fx = new Overlay(484, 274), ui = new Overlay(480, 270);
  const sprites = [], pool = [], lights = [];
  const f = { t: 0, cam: { x: 0, y: 0 }, mood: null, post: null, ground, fx, ui, sprites, canopy: null, particles: null, lights, bloomRing: null, bleed: 0, ownFire: false };
  const layers = { ground, fx };
  let painted = null;
  const D = { ground, fx, ui, frame: f, labels: true, onUi: null, onShell: null, standinsShown: new Set() };

  function rec(k) { let r = pool[k]; if (!r) { r = pool[k] = { buf: null, x: 0, y: 0, gy: 0, z: 0, flash: 0, dissolve: 0, cast: true, cell: -1, slot: undefined, tint: null, blob: null, see: false }; } return r; }

  D.draw = function draw(scene, alpha = 1) {
    if (scene.pose) scene.pose(); // the scene's last word to its art modules (an aim, a recoil) before anybody asks them for a frame
    if (scene.painted !== painted) { painted = scene.painted; R.loadRoom(painted); }
    R.setGrid(scene.grid || null);
    const v = R.size, t = scene.t | 0; f.t = t; f.cam.x = scene.cam.x; f.cam.y = scene.cam.y; f.mood = scene.mood || null; f.canopy = painted.canopy || null; f.ownFire = !!scene.ownFire;
    ground.resize(v.w + OVER * 2, v.h + OVER * 2); fx.resize(v.w + OVER * 2, v.h + OVER * 2); ui.resize(v.w, v.h);
    const ox = Math.floor(f.cam.x) - OVER, oy = Math.floor(f.cam.y) - OVER; ground.begin(ox, oy); fx.begin(ox, oy); ui.begin(0, 0);
    // a scene with effects paints them itself (shots, clouds, fire, flashes) and fills the particles; without, the stand-ins below draw shots and zones
    const own = typeof scene.paint === 'function'; if (own) scene.paint(layers, alpha);
    f.post = scene.post || null; f.bloomRing = scene.bloomRing || null; f.particles = scene.particles || null;

    // sprites: the room's own, then the actors (the renderer sorts by feet)
    let k = 0; const ps = painted.sprites;
    if (ps) for (let i = 0; i < ps.length; i++) { const s = ps[i]; if (s.cels) { const r = rec(k); copy(r, s); r.buf = s.cels[((t / 8) | 0) % s.cels.length]; sprites[k++] = r; } else sprites[k++] = s; }
    const acts = scene.actors || [];
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i], bufs = frameOf(a), x = a.px === undefined ? a.x : a.px + (a.x - a.px) * alpha, y = a.py === undefined ? a.y : a.py + (a.y - a.py) * alpha;
      for (let b = 0; b < bufs.length; b++) {
        const r = rec(k); sprites[k++] = r; r.buf = bufs[b]; r.x = Math.round(x); r.y = Math.round(y); r.gy = r.y + b * 0.01; r.z = a.z | 0; r.flash = a.flash || 0; r.dissolve = a.dissolve || 0;
        r.cast = a.cast !== false; r.cell = a.cell === undefined ? -1 : a.cell; r.slot = a.slot !== undefined ? a.slot : 'a' + i; r.tint = a.tint || null; r.blob = a.blob || null; r.see = !!a.see;
      }
      if (D.labels && isStandin(a.kind)) { const s = upper(a.kind), lx = Math.round(x) - (font.width(s) >> 1), ly = Math.round(y) - (a.z | 0) - 27; fx.set('paper', 6, 40); font.draw(fx, s, lx, ly); }
    }
    if (sprites.length !== k) sprites.length = k;

    // shots: in the fx layer (unlit, over everything), their shadows on the ground
    const shots = own ? NONE : scene.shots || [];
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]; if (s.alive === false) continue; const x = Math.round(s.x), y = Math.round(s.y), sy = y - Math.round(s.z || 0);
      ground.set('soot', SHADOW_STEP).hline(x - 2, x + 1, y + 1).hline(x - 1, x, y + 2);
      // palette rules (STATUS.md): danger is for hostile shots only; gold means "strike this" (the sim's parryable 'gold' orb);
      // Bram's own shot (pellet, slug, mote, anything friendly) is grey lead shot, neither danger nor gold
      if (s.kind === 'gold') { fx.set('gold', 0, 0).disc(x, sy, 3); fx.set('gold', 5, 110).disc(x, sy, 2); fx.set('gold', 7, 230).rect(x - 1, sy - 1, 2, 2); }
      else if (s.friendly) { const r = s.kind === 'slug' ? 2 : 1; fx.set('iron', 2, 0).disc(x, sy, r); fx.set('steel', 6, 60).rect(x - (r > 1 ? 1 : 0), sy - (r > 1 ? 1 : 0), r, r); }
      else { fx.set('danger', 0, 0).disc(x, sy, 3); fx.set('danger', 4, 90).disc(x, sy, 2); fx.set('danger', 7, 230).rect(x - 1, sy - 1, 2, 2); }
    }
    // zones (the sim's smoke clouds): dashed smoke rings on the ground, marching. Never danger: that is for hostile shots only
    const zones = own ? NONE : scene.zones || [];
    for (let i = 0; i < zones.length; i++) { const z = zones[i]; if (z.alive === false) continue; ground.set('smoke', 4, 0).ring(Math.round(z.x), Math.round(z.y), Math.round(z.r), 3, 2, (t >> 2) & 7); }
    const labels = scene.labels; if (labels) for (let i = 0; i < labels.length; i++) { const l = labels[i]; fx.set('paper', 6, 40); font.draw(fx, l.text, l.x, l.y); }

    // lights: the room's, then the scene's
    let n = 0; const pl = painted.lights, sl = scene.lights;
    if (pl) for (let i = 0; i < pl.length; i++) lights[n++] = pl[i];
    if (sl) for (let i = 0; i < sl.length; i++) lights[n++] = sl[i];
    if (lights.length !== n) lights.length = n;
    if (scene.ui) scene.ui(ui); if (D.onUi) D.onUi(ui, scene); if (D.onShell) D.onShell(ui, scene); // onShell: the app's banners, over everything
    R.frame(f);
  };
  return D;
}

const NONE = [];
const UP = new Map(); const upper = (k) => { let u = UP.get(k); if (u === undefined) { u = k.toUpperCase(); UP.set(k, u); } return u; };
function copy(r, s) { r.x = s.x; r.y = s.y; r.gy = s.gy === undefined ? s.y : s.gy; r.z = s.z | 0; r.flash = 0; r.dissolve = 0; r.cast = !!s.cast; r.cell = s.cell === undefined ? -1 : s.cell; r.slot = s.slot === undefined ? 'prop' : s.slot; r.tint = s.tint || null; r.blob = s.blob || null; r.see = false; }
