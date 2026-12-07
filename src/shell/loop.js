// Fixed 60 Hz loop. step() is called a whole number of times, then draw(alpha) once. A tick is stepped as soon as any of its time is owed and drawn back from its end (alpha = how much of it has passed): on a 60 Hz display the newest tick is on screen whole, with no tick of lag. A hidden tab stops both; a long hitch drops time instead of running away.
// manual(): no clock; tests call run(n). The clock never reaches the sim. onFrame(real dt, step ms, draw ms) after every frame, when somebody measures.
export const TICK = 1000 / 60;
const MAX_STEPS = 4;

export function createLoop({ step, draw, frameStart, onError }) {
  const L = { running: false, paused: false, ticks: 0, alpha: 0, frames: 0, drops: 0, fps: 0, cpu: { step: 0, draw: 0 }, worst: 0, onFrame: null };
  let last = 0, acc = 0, raf = 0, mark = 0, count = 0, seen = 0;
  const guard = (f, a) => { try { f(a); } catch (e) { L.stop(); if (onError) onError(e); else throw e; } };
  function frame(now) {
    if (!L.running) return; raf = requestAnimationFrame(frame);
    const wall = performance.now(), real = wall - seen; seen = wall; let dt = now - last, unit = 0; last = now; // the frame's own timestamp steps the game; the wall clock is what is measured (a late frame's timestamp can read early)
    if (dt > 250) dt = TICK; // came back from a hidden tab or a breakpoint
    if (dt < 0) dt = 0;
    // displays near 60 Hz: snap, so a step never lands twice in one frame and none in the next
    if (Math.abs(dt - TICK) < 1.2) dt = unit = TICK; else if (Math.abs(dt - TICK / 2) < 0.6) dt = unit = TICK / 2;
    if (frameStart) guard(frameStart);
    if (!L.paused) {
      acc += dt; let n = 0; const t0 = performance.now();
      while (acc > 0.01 && n < MAX_STEPS) { guard(step); L.ticks++; acc -= TICK; n++; if (!L.running) return; }
      if (acc > 0.01) { L.drops++; acc = 0; } if (unit) acc -= (acc - Math.ceil(acc / unit - 0.001) * unit) * 0.1; /* what one odd frame left over is worked off, so alpha does not differ from session to session */ L.cpu.step = performance.now() - t0;
    }
    L.alpha = L.paused ? 1 : Math.max(0, Math.min(1, 1 + acc / TICK)); const t1 = performance.now(); guard(draw, L.alpha); L.cpu.draw = performance.now() - t1; L.frames++;
    count++; if (now - mark >= 1000) { L.fps = Math.round((count * 1000) / (now - mark)); count = 0; mark = now; }
    const spent = performance.now() - now; if (spent > L.worst && L.frames > 120) L.worst = spent; if (L.onFrame) L.onFrame(real, L.cpu.step, L.cpu.draw);
  }
  L.start = () => { if (L.running) return; L.running = true; last = mark = seen = performance.now(); acc = 0; count = 0; raf = requestAnimationFrame(frame); };
  L.stop = () => { L.running = false; cancelAnimationFrame(raf); };
  /** tests and captures: n steps, then one frame exactly on the step */
  L.run = (n = 1) => { for (let i = 0; i < n; i++) { step(); L.ticks++; } L.alpha = 1; draw(1); };
  return L;
}
