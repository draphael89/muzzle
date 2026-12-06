// MUZZLE audio: every sound synthesised with Web Audio, no files. Importing this module never touches the DOM or audio.
//
//   const audio = createAudio({ seed });
//   audio.unlock();              // in the first keydown / pointerdown handler (a user gesture); before it, everything is a no-op
//   audio.consume(sim);          // after every sim step: reads sim.events (never writes to the sim)
//   audio.frame(sim, listener);  // once per drawn frame: listener = {x, y} (default sim.player); fire crackle, ambience, birds
//   audio.setVolume({ master, sfx, ambience }); audio.mute(true); audio.ready  // true once unlocked and running
//
// Where AudioContext does not exist (Node, a page without audio) every method stays a silent no-op and never throws.
import { Engine } from './engine.js';

const TICK = 1 / 60, LEAD = 0.03, SLACK = 0.12;

export function createAudio(o = {}) {
  let eng = null, ctx = null, failed = false, anchorTick = 0, anchorT = -1, muted = !!o.mute, vol = null;
  const A = {
    ready: false,
    /** create and resume the AudioContext. Call from inside a user-gesture handler. Safe to call again. */
    unlock() {
      if (failed) return;
      try {
        if (!ctx) {
          const AC = typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext);
          if (!AC) { failed = true; return; }
          ctx = new AC({ latencyHint: 'interactive' });
          eng = new Engine(ctx, { seed: o.seed || 1 });
          if (vol) eng.setVolume(vol); eng.mute(muted);
        }
        if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.then) r.then(() => { A.ready = ctx.state === 'running'; }, () => {}); }
        A.ready = ctx.state === 'running';
      } catch { failed = true; eng = null; ctx = null; A.ready = false; }
    },
    /** schedule this step's events on the audio clock */
    consume(sim) {
      if (!eng || !sim || !sim.events || !sim.events.length || ctx.state !== 'running') return;
      try {
        const L = listenerOf(sim), now = ctx.currentTime;
        for (const ev of sim.events) eng.handle(ev, timeOf(ev.tick | 0, now), L, sim);
      } catch (e) { if (!A._warned) { A._warned = true; console.error('audio: ' + (e && e.stack || e)); } }
    },
    /** per drawn frame: listener, fire level, enemies alive, birds */
    frame(sim, listener) {
      if (!eng || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime, L = listener || listenerOf(sim);
        if (L) { eng.listener.x = L.x; eng.listener.y = L.y; }
        if (sim) { eng.setFire(sim.grid ? sim.grid.burning | 0 : 0, now); eng.setAlive(sim.alive | 0, now); }
        eng.birds(now, now + 1);
      } catch (e) { if (!A._warned) { A._warned = true; console.error('audio: ' + (e && e.stack || e)); } }
    },
    setVolume(v) { vol = { ...(vol || {}), ...(v || {}) }; if (eng) eng.setVolume(vol); },
    mute(on) { muted = !!on; if (eng) eng.mute(muted); },
    /** for tests and the debug handle */
    get engine() { return eng; },
  };
  /** ticks are 1/60 s apart on the audio clock; re-anchor when the mapping drifts out of [now, now + SLACK] */
  function timeOf(tick, now) {
    let t = anchorT + (tick - anchorTick) * TICK;
    if (anchorT < 0 || t < now || t > now + SLACK) { anchorTick = tick; anchorT = now + LEAD; t = anchorT; }
    return t;
  }
  return A;
}
const listenerOf = (sim) => (sim && sim.player ? sim.player : null);
export { Engine } from './engine.js';
export { SOUNDS } from './sounds.js';
