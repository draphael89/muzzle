// window.__game: the game without a watcher. Everything here drives the same step() and draw() the player's loop does.
//   step(n)  press('right:30 lab2 .:20 right+down:10 aim 300 200')  state()  capture(view, {k})  hash()  simHash()  goto(scene, opts)  spawn(kind, x, y)  perf()  errors
//   pause() unpause(): the tools' hold (no banner); the player's pause is Esc or P, read by the app (src/shell/app.js)
import { standins as missingKinds } from './registry.js';

const fnv = (d) => { let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
const pct = (a, p) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(3); };
/** what stands in for finished work in the lab scene, besides actor kinds nobody registered. Any other scene lists its own in scene.standins (the Hollow: none) */
const LAB_STANDINS = ['fire: flat flame tongues from the floor shader (no authored flame cels)', 'lab room: flat fills from src/shell/labroom.js (not env art)', 'bram: the lab box (src/art/bram not wired)', 'campfire: lab painter cels'];

export function installDebug({ app, R, loop, input, errors }) {
  const log = { dt: [], step: [], draw: [], gpu: [], cpu: [], ov: [] };
  loop.onFrame = (dt, s, d) => { if (log.dt.length >= 7200) for (const k of ['dt', 'step', 'draw', 'cpu', 'ov']) log[k].splice(0, 1800); log.dt.push(dt); log.step.push(s); log.draw.push(d); log.cpu.push(R.stats.cpuMs); log.ov.push(R.stats.overlayMs); };
  // GPU time, one frame in four
  const gl = R.gl, pend = []; let ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), seen = 0, qn = 0; const draw0 = R.frame;
  R.frame = (f) => {
    if (R.stats.restores !== seen) { seen = R.stats.restores; ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); pend.length = 0; } // a restored context has new extension objects
    // drain finished queries every frame, not only on timed ones: once 9 were pending the timer used to stop for good (seen as gpuMs n 0
    // in perf's unthrottled phase, after the tight benches had filled the queue)
    if (ext && !R.lost) while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) { const z = pend.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { if (log.gpu.length > 4000) log.gpu.splice(0, 1000); log.gpu.push(gl.getQueryParameter(z, gl.QUERY_RESULT) / 1e6); } gl.deleteQuery(z); }
    if (!ext || R.lost || R.benching || (qn++ & 3) || pend.length > 8) return draw0(f); // never nest inside the bench's own query
    const id = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, id); draw0(f); gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(id);
  };
  const ACTIONS = new Set(['up', 'down', 'left', 'right', 'fire', 'swing', 'roll', 'shove', 'interact', 'lab1', 'lab2', 'lab3', 'lab4', 'pause', 'retry', 'mute']);
  const api = {
    errors, R, input, get app() { return app; }, get scene() { return app.scene; },
    /** n ticks, then one frame exactly on the tick */
    step(n = 1) { loop.run(n); return api.state(); },
    /** 'lab2' taps (3 ticks); 'right:30' holds; 'right+down:10' together; '.:20' waits; 'aim 300 200' points the aim at room px */
    press(seq) {
      for (const w of String(seq).trim().split(/\s*[,;]\s*|\s+(?=[a-z.])/i)) {
        if (!w) continue; const m = /^aim\s+(-?[\d.]+)\s+(-?[\d.]+)$/.exec(w); if (m) { input.aimAt(+m[1], +m[2]); continue; }
        const [names, n] = w.split(':'), keys = names === '.' ? [] : names.split('+'), ticks = n === undefined ? 3 : +n;
        for (const k of keys) { if (!ACTIONS.has(k)) throw new Error('unknown action ' + k); input.press(k); }
        loop.run(Math.max(1, ticks)); for (const k of keys) input.release(k); loop.run(1);
      }
      return api.state();
    },
    state() {
      const S = app.scene, h = S.hero, r1 = (v) => Math.round(v * 10) / 10, st = S.grid.state; let cut = 0, ash = 0, bloom = 0, burn = 0;
      for (let i = 0; i < st.length; i++) { const s = st[i]; if (s === 1) cut++; else if (s === 2) ash++; else if (s === 3) bloom++; else if (s >= 16) burn++; }
      return {
        tick: S.t, scene: app.sceneName, seed: app.seed, paused: loop.paused, hold: { ...app.hold }, banner: app.banner, muted: app.muted, stress: S.stress,
        over: S.sim ? S.sim.over : null, fight: S.sim && S.sim.fight ? S.sim.fight.on : false, hp: S.sim ? S.sim.player.hp : 0, simHash: S.sim ? S.sim.hash() : 0, mood: S.mood ? (typeof S.mood === 'string' ? S.mood : `${S.mood.a}>${S.mood.b}:${S.mood.k.toFixed(2)}`) : 'noon',
        hero: { x: r1(h.x), y: r1(h.y), clip: h.clip, cel: h.cel, facing: h.facing }, cam: [r1(S.cam.x), r1(S.cam.y)], grid: { cut, ash, bloom, burn }, ring: S.bloomRing ? S.bloomRing.r : 0,
        actors: S.actors.length, shots: S.shots.length, lights: R.stats.lights, view: { ...R.stats.view }, viewName: R.view,
        standins: [...[...missingKinds.keys()].map((k) => `${k}: no actor module registered (stand-in box)`), ...(app.sceneName === 'lab' ? LAB_STANDINS : S.standins || [])],
        stats: { drawCalls: R.stats.drawCalls, sprites: R.stats.sprites, skippedCells: R.stats.skippedCells, casters: R.stats.casters, shadows: R.stats.shadows, cpuMs: +R.stats.cpuMs.toFixed(3), overlayPx: R.stats.overlayPx, gridPx: R.stats.gridPx, restores: R.stats.restores },
        fps: loop.fps, drops: loop.drops, errors: errors.length,
      };
    },
    /** PNG data URL of the frame: internal pixels times k */
    capture(view = 'final', { k = 4, crop = null } = {}) {
      R.setView(view); app.draw(1); const z = R.readPixels(); R.setView('final');
      const a = document.createElement('canvas'); a.width = z.w; a.height = z.h; a.getContext('2d').putImageData(new ImageData(z.data, z.w, z.h), 0, 0);
      const [cx, cy, cw, ch] = crop || [0, 0, z.w, z.h]; if (k === 1 && !crop) return a.toDataURL('image/png');
      const b = document.createElement('canvas'); b.width = cw * k; b.height = ch * k; const c = b.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(a, cx, cy, cw, ch, 0, 0, b.width, b.height); return b.toDataURL('image/png');
    },
    /** the frame's internal pixels (top-down RGBA) as base64, for tools that encode PNGs in node (tools/play.mjs via src/art/tools/png.mjs) */
    pixels(view = 'final') { R.setView(view); app.draw(1); const z = R.readPixels(); R.setView('final'); let b = ''; const d = z.data; for (let i = 0; i < d.length; i += 0x8000) b += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000)); return { w: z.w, h: z.h, b64: btoa(b) }; },
    /** FNV-1a of the final frame's pixels */
    hash() { app.draw(1); return fnv(R.readPixels().data); },
    goto(scene = 'lab', o = {}) { app.goto(scene, o); loop.run(1); return api.state(); },
    spawn(kind, x, y) { app.scene.spawn(kind, x, y); loop.run(1); return api.state(); },
    perf() {
      return { fps: loop.fps, drops: loop.drops, worst: +loop.worst.toFixed(2), frames: log.dt.length, dt: { p50: pct(log.dt, 0.5), p95: pct(log.dt, 0.95) }, stepMs: { p50: pct(log.step, 0.5), p95: pct(log.step, 0.95) },
        drawMs: { p50: pct(log.draw, 0.5), p95: pct(log.draw, 0.95) }, renderCpuMs: { p50: pct(log.cpu, 0.5), p95: pct(log.cpu, 0.95) }, overlayMs: { p50: pct(log.ov, 0.5), p95: pct(log.ov, 0.95) }, gpuMs: { p50: pct(log.gpu, 0.5), p95: pct(log.gpu, 0.95), n: log.gpu.length }, stats: api.state().stats };
    },
    pause() { app.setHold('tool', true); return true; }, unpause() { app.setHold('tool', false); return true; }, loopFrames: () => loop.frames, // the tools' hold: no banner
    /** the sim's state hash (__game.hash() is the frame's pixels) */
    simHash() { return app.scene.sim ? app.scene.sim.hash() : 0; },
    /** CPU cost of n step+draw pairs, unthrottled, in ms: render (R.frame), step, overlay upload */
    cpuProbe(n = 400) {
      const r = [], s = [], o = []; for (let i = 0; i < n; i++) { const a = performance.now(); app.step(); const b = performance.now(); app.draw(1); r.push(R.stats.cpuMs); s.push(b - a); o.push(R.stats.overlayMs); }
      const q = (x) => ({ p50: pct(x, 0.5), p95: pct(x, 0.95) }); return { n, renderMs: q(r), stepMs: q(s), overlayMs: q(o) };
    },
    /** forget timings (after warm-up) */
    resetPerf() { for (const k of Object.keys(log)) log[k].length = 0; loop.worst = 0; },
  };
  return api;
}
