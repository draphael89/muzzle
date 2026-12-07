// Input: keyboard and mouse to the action set of docs/design/combat.md. Presses latch until a fixed step takes them, so nothing pressed
// between two steps is lost; a press nobody takes dies after 7 steps. DOM is touched only in attach(). Audio is never touched here.
// Scripts and tests drive the same object through press()/release()/tap()/aimAt().
//
//   const input = createInput(); input.attach(window, canvas);
//   each step:  const i = input.sim(toWorld)   the sim's input (one reused object):
//               { mx, my, ax, ay, fire, swing, roll, shove, interact, fireHeld, swingHeld }   mx, my in -1, 0, 1; ax, ay = aim in room px
//               input.take('lab1')             any other action, once (the lab keys 1..4)

const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'fire', KeyK: 'swing', KeyF: 'swing', Space: 'roll', ShiftLeft: 'shove', ShiftRight: 'shove', KeyQ: 'shove', KeyE: 'interact',
  Digit1: 'lab1', Digit2: 'lab2', Digit3: 'lab3', Digit4: 'lab4', Escape: 'pause', KeyP: 'pause', KeyR: 'retry', KeyM: 'mute', // pause, retry, mute: read by the app in the frame path
};
const LIFE = 7, VERBS = ['fire', 'swing', 'roll', 'shove', 'interact'];

export function createInput() {
  const held = new Set(), edge = new Map(), mouse = { x: 0, y: 0, inside: false, down: 0 }, script = { aim: null, mx: null, my: 0 };
  const out = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false };
  let clock = 0;
  const I = {
    mouse, held, get clock() { return clock; },
    press(a) { if (!held.has(a)) { held.add(a); edge.set(a, clock); } },
    release(a) { held.delete(a); },
    tap(a) { edge.set(a, clock); },
    /** scripted aim (room px) and movement; null gives them back to the devices */
    aimAt(x, y) { script.aim = x === null ? null : { x, y }; },
    move(x, y) { script.mx = x; script.my = y || 0; },
    down: (a) => held.has(a),
    /** one press, once */
    take(a) { if (!edge.has(a)) return false; edge.delete(a); return true; },
    clear() { edge.clear(); held.clear(); },
    /** once per step, after the step has taken what it wants */
    tick() { clock++; for (const [k, t] of edge) if (clock - t > LIFE) edge.delete(k); },
    /** the sim's input for this step. toWorld(device px) -> room px; ox, oy: where the aim points when nothing does (the body) */
    sim(toWorld, ox = 0, oy = 0) {
      let x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      if (script.mx !== null) { x = Math.sign(script.mx); y = Math.sign(script.my); } out.mx = x; out.my = y;
      if (script.aim) { out.ax = script.aim.x; out.ay = script.aim.y; }
      else if (mouse.inside && toWorld) { const w = toWorld(mouse.x, mouse.y); out.ax = w.x; out.ay = w.y; }
      else { out.ax = ox; out.ay = oy; }
      for (const v of VERBS) out[v] = I.take(v);
      out.fireHeld = held.has('fire'); out.swingHeld = held.has('swing'); return out;
    },
    attach(win, canvas) {
      const at = (e) => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) * (canvas.width / r.width); mouse.y = (e.clientY - r.top) * (canvas.height / r.height); mouse.inside = true; };
      const codes = new Set();
      win.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const a = KEYS[e.code]; if (!a) return; e.preventDefault(); if (e.repeat) return; codes.add(e.code); I.press(a); });
      win.addEventListener('keyup', (e) => { const a = KEYS[e.code]; codes.delete(e.code); if (!a) return; for (const c of codes) if (KEYS[c] === a) return; I.release(a); }); // D and the right arrow are one action
      let mask = 0; const buttons = (m) => { const on = m & ~mask, off = mask & ~m; mask = m; mouse.down = m; if (on & 1) I.press('fire'); if (on & 2) I.press('swing'); if (off & 1) I.release('fire'); if (off & 2) I.release('swing'); };
      canvas.addEventListener('pointermove', (e) => { at(e); buttons(e.buttons & 3); });
      canvas.addEventListener('pointerdown', (e) => { at(e); if (canvas.setPointerCapture) try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } buttons(e.buttons & 3); e.preventDefault(); if (canvas.focus) canvas.focus({ preventScroll: true }); });
      win.addEventListener('pointerup', (e) => buttons(e.buttons & 3 & mask)); canvas.addEventListener('pointercancel', () => buttons(0));
      canvas.addEventListener('pointerleave', () => { mouse.inside = false; }); canvas.addEventListener('pointerenter', at);
      canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // the right button swings
      win.addEventListener('blur', () => { I.clear(); mask = 0; codes.clear(); });
    },
  };
  return I;
}
