// Every sound in MUZZLE, as a small function that builds a graph on a Voice (kit.js): (v, p) => void.
//   v.t   start time on the context's clock      v.dest  where the sound goes (the engine's voice gain, then pan, then a bus)
//   p     { n, d, k, r, dir } from the event, plus h, h2 (0..1 deterministic variation) and hit (1..3, the swing string)
// Woody and warm: black powder, leather, paper, meadow. Nothing here is a square-wave beep.
// THE BAND RULE: 1.5-3.6 kHz belongs to the parry. Every sound except `parry` also passes the engine's band guard, but each is
// authored to keep out of the band on its own: pure sines below 1.45 kHz (watch the harmonics), noise low- or high-passed.
import { PARRY_HZ, SETUP_HZ } from './kit.js';

const rate = (p, spread = 0.12) => 1 - spread / 2 + spread * p.h; // a small deterministic pitch spread

/** step by floor material */
function step(v, p) {
  const r = rate(p, 0.2), q = p.n ? 1 : 0.92;
  switch (p.k) {
    case 'grass': v.burst('pink', 'bandpass', 800 * r, 1.2, 0.10, 0.004, 0.07); v.burst('white', 'highpass', 5600, 0.7, 0.05, 0.003, 0.09, { at: 0.006 }); break;
    case 'dirt': v.burst('brown', 'lowpass', 320 * r, 0.9, 0.22 * q, 0.003, 0.07); v.burst('pink', 'bandpass', 650 * r, 2, 0.05, 0.002, 0.04); break;
    case 'stone': v.tone('sine', 190 * r, 0.10, 0.002, 0.05, { glide: 0.7 }); v.burst('white', 'bandpass', 1100 * r, 5, 0.12, 0.001, 0.025); v.burst('white', 'highpass', 6500, 1, 0.04, 0.001, 0.02); break;
    case 'water': v.burst('pink', 'bandpass', 420 * r, 4, 0.18, 0.006, 0.09, { sweep: 2.2 }); v.burst('white', 'highpass', 5200, 0.7, 0.06, 0.004, 0.12, { at: 0.01 }); break;
    case 'void': break;
    default: v.burst('brown', 'lowpass', 420 * r, 0.8, 0.18 * q, 0.003, 0.06); v.burst('pink', 'bandpass', 900 * r, 1.5, 0.04, 0.002, 0.04); // turf
  }
}
/** roll: cloth and fur through grass */
function roll(v, p) {
  const r = rate(p);
  v.burst('pink', 'bandpass', 380 * r, 1.4, 0.32, 0.05, 0.22, { sweep: 3 });
  v.burst('white', 'highpass', 5800, 0.7, 0.07, 0.06, 0.2);
  v.burst('brown', 'lowpass', 160, 0.7, 0.25, 0.01, 0.12, { at: 0.17 }); // lands
}
/** swing wind-up: a leather creak in the grip */
function swing(v, p) { v.burst('pink', 'bandpass', (420 + 60 * p.n) * rate(p), 6, 0.14, 0.01, 0.05); }
/** the whoosh on the first active tick: three of them, the third longest and lowest */
function swingActive(v, p) {
  const third = p.n >= 3, r = rate(p, 0.1) * (p.n === 2 ? 1.12 : 1), dur = third ? 0.3 : 0.15;
  v.burst('pink', 'bandpass', (third ? 260 : 360) * r, 1.6, third ? 0.42 : 0.3, dur * 0.35, dur, { sweep: third ? 4.6 : 3.4 });
  v.burst('white', 'highpass', third ? 5000 : 6000, 0.8, third ? 0.09 : 0.06, dur * 0.4, dur * 0.8);
  if (third) v.burst('brown', 'lowpass', 220, 0.8, 0.18, 0.06, 0.2);
}
/** a blade striking a body: a woody thunk, a little higher on each hit of the string */
function swingHit(v, p) {
  const up = [1, 1, 1.12, 1.26][p.hit || 1], heavy = p.k === 'third', r = rate(p, 0.06) * up;
  v.tone('sine', 150 * r, heavy ? 0.6 : 0.42, 0.002, heavy ? 0.2 : 0.12, { glide: 0.5 });
  v.burst('brown', 'lowpass', 900 * r, 0.8, heavy ? 0.5 : 0.32, 0.001, heavy ? 0.1 : 0.06);
  v.burst('white', 'bandpass', 700 * r, 4, heavy ? 0.3 : 0.2, 0.001, 0.04); // the knock of wood
  v.burst('white', 'highpass', 6000, 0.7, 0.07, 0.001, 0.05);
}
/** cutting tall grass: a dry swish, a little fuller for more cells */
function mow(v, p) {
  const k = Math.min(1, 0.4 + p.n / 20);
  v.burst('white', 'highpass', 5200, 0.7, 0.10 * k, 0.01, 0.12, { at: 0.01 });
  v.burst('pink', 'bandpass', 1000 * rate(p), 1.2, 0.07 * k, 0.005, 0.07);
}
/** THE BLUNDERBUSS, the fattest thing in the mix. A beater click that drops 180 -> 54 Hz in ~10 ms (the hit the compressor cannot catch:
 *  it lands inside its 2 ms attack), flint, a noise crack, a falling thump, a sub and a floor under it, the shove of air, smoke and a roomy
 *  tail (the engine's send). Audio round 2: harder first transient and more below 120 Hz; see docs/agents/audio.md. */
function fire(v, p) {
  const r = rate(p, 0.06);
  v.tone('sine', 180 * r, 0.5, 0.0004, 0.022, { glide: 0.3, gt: 0.006, to: v.punch }); // the beater
  v.burst('white', 'highpass', 7000, 1, 0.16, 0.0003, 0.01); // flint
  v.burst('white', 'highpass', 4300, 0.6, 0.4, 0.0006, 0.06, { at: 0.002 }); // crack
  v.burst('white', 'bandpass', 900 * r, 0.8, 0.5, 0.001, 0.09, { at: 0.003, sweep: 0.5 }); // the charge
  // thump and sub glide by the same ratio on the same time constant, so they stay a fifth apart and never beat or cancel
  v.tone('sine', 96 * r, 0.62, 0.0015, 0.6, { at: 0.002, glide: 0.5, gt: 0.08, to: v.punch }); // thump
  v.tone('sine', 64 * r, 0.38, 0.015, 0.7, { at: 0.002, glide: 0.5, gt: 0.08, to: v.punch }); // sub
  // the shove of air. Audio round 3: it swells in over 12 ms from 6 ms (was 2 ms from 3 ms, right on the thump's first peak) and always reads
  // the same stretch of noise (seg). As it was, a shot peaked anywhere from -3.9 to -0.9 dBFS before the ceiling, by its grain and by where its
  // onset fell in the render (measured over 24 draws and sub-ms offsets); now -3.2 to -1.5, with more rms (-16.9 vs -17.5) and rms@80ms
  v.burst('brown', 'lowpass', 220, 0.9, 0.85, 0.012, 0.42, { at: 0.006, sweep: 0.4, seg: 1.1 });
  v.burst('pink', 'lowpass', 1200, 0.7, 0.25, 0.01, 0.5, { at: 0.03, sweep: 0.3 }); // smoke rolling out
  v.burst('white', 'highpass', 5000, 0.7, 0.06, 0.04, 0.35, { at: 0.06 }); // pellets through grass
}
/** fire with no shell: the hammer falls on nothing */
function dry(v, p) {
  v.burst('white', 'highpass', 5500, 1, 0.12, 0.0005, 0.012);
  v.burst('white', 'bandpass', 900 * rate(p), 7, 0.14, 0.0005, 0.03);
  v.burst('white', 'bandpass', 600, 7, 0.08, 0.0005, 0.03, { at: 0.07 });
}
/** a gold shot blocked too near the chest: steel on something soft. A dull clack and no bell, so the ear cannot take it for a parry */
function scuff(v, p) {
  v.burst('white', 'bandpass', 1400 * rate(p), 3, 0.14, 0.0005, 0.035);
  v.tone('triangle', 210, 0.1, 0.001, 0.07);
}
/** shells: a brass tick per third gained; a whole shell is a small rising figure (delayed after a parry so the bell is alone) */
function shell(v, p) {
  const at = p.k === 'parry' ? 0.2 : 0, whole = Math.floor(p.n / 3) > Math.floor((p.n - p.d) / 3);
  v.tone('sine', 5200, 0.05, 0.001, 0.06, { at }); v.tone('sine', 1240, 0.06, 0.001, 0.05, { at });
  if (whole) {
    v.tone('sine', 659.3, 0.16, 0.006, 0.16, { at: at + 0.05 });
    v.tone('sine', 880, 0.16, 0.006, 0.26, { at: at + 0.14 });
    v.tone('sine', 1318.5, 0.03, 0.006, 0.2, { at: at + 0.14 });
    v.tone('sine', 5600, 0.03, 0.002, 0.12, { at: at + 0.14 });
  }
}
/** Bram's shoulder: a leather grunt of movement */
function shove(v, p) {
  v.burst('brown', 'bandpass', 220, 1.2, 0.5, 0.03, 0.16, { sweep: 2 });
  v.burst('pink', 'bandpass', 600 * rate(p), 1.5, 0.12, 0.03, 0.12);
}
function shoveHit(v, p) {
  v.tone('sine', 95 * rate(p), 0.7, 0.002, 0.22, { glide: 0.5 });
  v.burst('brown', 'lowpass', 500, 0.8, 0.5, 0.002, 0.12);
  if (p.d) { v.tone('sine', 210, 0.4, 0.001, 0.12, { at: 0.05, glide: 0.6 }); v.burst('white', 'bandpass', 800, 3, 0.3, 0.001, 0.06, { at: 0.05 }); } // into a wall
}
function playerHurt(v, p) {
  v.tone('sine', 72, 0.62, 0.003, 0.32, { glide: 0.6 }); // audio round 2: 0.8 -> 0.62, so the blunderbuss stays the fattest sound
  v.burst('brown', 'lowpass', 300, 0.8, 0.6, 0.003, 0.2);
  v.burst('pink', 'bandpass', 520 * rate(p), 3, 0.15, 0.005, 0.12, { sweep: 0.6 }); // a grunt
}
function playerDie(v, p) {
  v.tone('sine', 220, 0.35, 0.01, 1.4, { glide: 0.25, gt: 0.5 });
  v.tone('sine', 110, 0.35, 0.01, 1.5, { glide: 0.5, gt: 0.6 });
  v.burst('brown', 'lowpass', 220, 0.7, 0.5, 0.02, 1.2);
  v.tone('sine', 60, 0.8, 0.003, 0.4, { at: 0.55, glide: 0.6 });
  v.burst('brown', 'lowpass', 400, 0.8, 0.5, 0.003, 0.25, { at: 0.55 });
}
// ---------------------------------------------------------------- powder and fire
function pelletHit(v, p) {
  v.burst('white', 'bandpass', 950 * rate(p, 0.3), 3, 0.2, 0.001, 0.03);
  v.tone('sine', 300 * rate(p, 0.2), 0.18, 0.001, 0.05, { glide: 0.6 });
}
/** powder settles: a hiss tick whose pitch rises with the stacks */
function powder(v, p) {
  const f = 520 + 230 * Math.min(3, p.n);
  v.burst('white', 'highpass', 5400, 0.7, 0.07, 0.003, 0.08);
  v.burst('white', 'bandpass', f * rate(p, 0.05), 8, 0.22, 0.002, 0.05);
}
function spark(v, p) {
  v.burst('white', 'highpass', 6200, 1, 0.14, 0.0005, 0.03);
  v.tone('sine', 4800 * rate(p, 0.2), 0.05, 0.001, 0.05, { glide: 1.2 });
}
/** a powder detonation: bigger and lower with stacks; each chain depth steps up a whole tone, so a chain is a rising run.
 *  Audio round 2: a beater click at the front and more sub, so a blast lands like the gun's cousin */
function detonate(v, p) {
  const n = Math.max(1, Math.min(3, p.n)), up = Math.pow(2, (2 * (Math.max(1, p.d) - 1)) / 12), big = 0.7 + 0.15 * n, r = up * rate(p, 0.04);
  v.tone('sine', 160 * r, 0.32 * big, 0.0004, 0.025, { glide: 0.32, gt: 0.007, to: v.punch }); // the click
  v.burst('white', 'highpass', 4500, 0.6, 0.45 * big, 0.0008, 0.05);
  // audio round 3: the boom and its sub start higher and glide less (to 0.8, was 0.5: they fell to 18-28 Hz, under the punch path's 40 Hz high-pass)
  v.tone('sine', (110 - 12 * n) * r, 0.47 * big, 0.002, 0.3 + 0.08 * n, { glide: 0.8, gt: 0.08, to: v.punch }); // boom
  v.tone('sine', ((110 - 12 * n) * 2 / 3) * r, 0.33 - 0.03 * n, 0.002, 0.35 + 0.08 * n, { glide: 0.8, gt: 0.08, to: v.punch }); // sub: locked a fifth under
  v.burst('brown', 'lowpass', 380 * r, 0.8, 0.5 * big, 0.002, 0.3 + 0.08 * n, { sweep: 0.4 }); // audio round 2: 0.7 -> 0.5, the boom moved to the punch path
  v.burst('pink', 'bandpass', 520 * r, 1.2, 0.35 * big, 0.003, 0.18); // the pitched body that carries the run
  v.tone('sine', 330 * r, 0.12 * big, 0.003, 0.2);
}
/** a smoke cloud going up: a soft whoomp (the low-pass opens), with a little more floor under it (audio round 2) */
function cloudBlast(v, p) {
  const up = Math.pow(2, (2 * (Math.max(1, p.d) - 1)) / 12);
  const lp = v.burst('brown', 'lowpass', 120 * up, 1.2, 0.7, 0.03, 0.35, { sweep: 6 });
  lp.Q.value = 2;
  v.tone('sine', 62 * up, 0.45, 0.02, 0.36, { glide: 1.4, to: v.punch }); // audio round 3: 55 -> 62 Hz, off the 40 Hz high-pass's slope
  v.burst('white', 'highpass', 5000, 0.7, 0.05, 0.05, 0.25);
}
function ignite(v, p) {
  const k = Math.min(1, 0.35 + Math.sqrt(p.n) / 6);
  v.burst('pink', 'lowpass', 500, 1, 0.3 * k, 0.04, 0.25, { sweep: 2.4 });
  v.burst('white', 'highpass', 5500, 0.7, 0.06 * k, 0.02, 0.18);
}
function burnout(v, p) {
  const k = Math.min(1, 0.3 + Math.sqrt(p.n) / 8);
  v.burst('white', 'highpass', 5800, 0.7, 0.05 * k, 0.03, 0.3);
  v.burst('brown', 'lowpass', 200, 0.8, 0.15 * k, 0.02, 0.15);
}
// ---------------------------------------------------------------- shots and enemies
/** a hostile shot: hard = a dull thup; gold = the setup, D5, a pure tone the parry's A6 resolves */
function shot(v, p) {
  if (p.k === 'gold') {
    v.tone('sine', SETUP_HZ, 0.13, 0.012, 0.42);
    v.tone('sine', SETUP_HZ / 2, 0.06, 0.012, 0.3);
    v.tone('sine', 150, 0.15, 0.002, 0.04, { glide: 0.6 });
    return;
  }
  v.tone('sine', 165 * rate(p, 0.1), 0.26, 0.002, 0.06, { glide: 0.55 });
  v.burst('pink', 'bandpass', 480, 2, 0.12, 0.002, 0.04);
}
function shotEnd(v, p) {
  if (p.n === 0) v.burst('white', 'highpass', 5200, 0.7, 0.04, 0.005, 0.08); // spent: a puff
  else if (p.n === 1) { v.tone('sine', 300 * rate(p), 0.12, 0.001, 0.04, { glide: 0.7 }); v.burst('white', 'bandpass', 700, 3, 0.08, 0.001, 0.03); } // a wall
  // 2 struck a body (the hurt sounds), 3 left the room, 4 parried (the bell sounds alone): silent
}
/** a reflected slug lands: the satisfying one */
function slugHit(v, p) {
  v.burst('white', 'highpass', 4400, 0.6, 0.6, 0.0008, 0.05);
  v.tone('sine', 190 * rate(p, 0.05), 0.8, 0.002, 0.18, { glide: 0.45 });
  v.burst('white', 'bandpass', 1000, 1.8, 0.35, 0.001, 0.07);
  v.burst('brown', 'lowpass', 450, 0.8, 0.5, 0.002, 0.15);
}
function mote(v, p) {
  v.burst('white', 'highpass', 5600, 0.8, 0.08, 0.005, 0.12);
  v.tone('sine', 4700 * rate(p), 0.03, 0.002, 0.1, { glide: 1.3 });
}
/** the Surveyor's aim: a thin rising whine that reaches its top at the lock (p.dur seconds) and holds there; the engine stops it
 *  dead on enemy_lock. The hold (HOLD s) covers a lock delayed by hit-stop or a world freeze, so there is never a silent gap. */
function enemyTell(v, p) {
  const HOLD = 0.25, dur = Math.max(0.05, p.dur || 0.38), end = dur + HOLD;
  for (const [f0, f1, a0, a1] of [[430, 1300, 0.05, 0.12], [433, 1306, 0, 0.04]]) {
    const g = v.gain(0), o = v.osc('sine', f0, g, 0, end);
    g.gain.setValueAtTime(a0 && 0, v.t); g.gain.linearRampToValueAtTime(a0, v.t + 0.04); g.gain.linearRampToValueAtTime(a1, v.t + dur);
    g.gain.setValueAtTime(a1, v.t + end - 0.003); g.gain.linearRampToValueAtTime(0, v.t + end);
    o.frequency.setValueAtTime(f0, v.t); o.frequency.exponentialRampToValueAtTime(f1, v.t + dur);
  }
  v.mark(end + 0.01);
}
function enemyLock(v, p) {
  v.burst('white', 'highpass', 5200, 1, 0.16, 0.0005, 0.012);
  v.tone('sine', 1240, 0.12, 0.0008, 0.025);
}
function enemyFire(v, p) {
  v.burst('white', 'highpass', 5000, 0.8, 0.18, 0.001, 0.03);
  v.burst('pink', 'bandpass', 640 * rate(p), 1.5, 0.35, 0.002, 0.08);
  v.tone('sine', 230 * rate(p), 0.45, 0.002, 0.12, { glide: 0.5 });
  v.burst('brown', 'lowpass', 300, 0.8, 0.3, 0.003, 0.14);
}
/** a bureaucrat struck: paper and serge */
function enemyHurt(v, p) {
  const k = p.k === 'third' || p.k === 'detonate' ? 1.3 : 1;
  v.burst('pink', 'bandpass', 1000 * rate(p, 0.2), 1, 0.16 * k, 0.002, 0.05);
  v.burst('white', 'highpass', 5000, 0.7, 0.08 * k, 0.003, 0.09);
}
/** stunned by its own orb: a wobble */
function enemyStun(v, p) {
  const dur = 0.55, g = v.env(v.dest, 0.16, 0.02, dur), o = v.osc('sine', 330, g, 0, dur), o2 = v.osc('sine', 495, v.env(v.dest, 0.07, 0.02, dur), 0, dur);
  const lfo = v.osc('sine', 9, v.gain(38, o.frequency), 0, dur); lfo.connect(v.gain(56, o2.frequency));
  o.frequency.setTargetAtTime(240, v.t, dur); o2.frequency.setTargetAtTime(360, v.t, dur);
}
/** a kill: a POP (a hard round knock that drops through the floor), then a short scatter of bits flying off. The Surveyor's bits are
 *  paper (forms in the wind) and it sighs; an animal's are duller (cloth, buckles, leather). p.kind = the enemy's kind */
function enemyDie(v, p) {
  const r = rate(p, 0.08), paper = !p.kind || p.kind === 'surveyor';
  v.tone('sine', 260 * r, 0.42, 0.0004, 0.11, { glide: 0.27, gt: 0.012, to: v.punch }); // the pop: 260 Hz falling to 70 in ~25 ms
  v.burst('white', 'highpass', 5200, 0.8, 0.3, 0.0003, 0.018);
  v.burst('brown', 'lowpass', 420, 0.8, 0.55, 0.001, 0.08);
  for (let i = 0; i < 7; i++) { // the scatter, ~40-190 ms, each bit smaller
    const at = 0.04 + 0.02 * i + 0.022 * (((i * 7 + Math.floor(p.h * 13)) % 5) / 5), k = 1 - i / 9;
    if (paper) v.burst('white', 'highpass', 4600 + 300 * (i % 3), 1, 0.15 * k, 0.002, 0.06, { at, off: 0.05 * i });
    else { v.burst('pink', 'bandpass', (520 + 160 * ((i * 5) % 4)) * r, 3, 0.16 * k, 0.001, 0.035, { at, off: 0.05 * i }); v.burst('white', 'highpass', 5600, 1, 0.05 * k, 0.0005, 0.015, { at }); }
  }
  if (paper) { v.burst('pink', 'bandpass', 800 * r, 0.9, 0.25, 0.003, 0.14, { at: 0.03 }); v.tone('sine', 310 * r, 0.14, 0.01, 0.35, { glide: 0.5, at: 0.08 }); } // the sigh
  else v.burst('brown', 'lowpass', 260, 0.8, 0.35, 0.004, 0.2, { at: 0.06 }); // the body settling
}
/** the practice dummy: a straw thud */
function propHit(v, p) {
  v.burst('brown', 'lowpass', 500, 0.8, 0.35, 0.002, 0.09);
  v.burst('pink', 'bandpass', 700 * rate(p), 2, 0.12, 0.002, 0.06);
}
function pitch(v, p) {
  v.burst('pink', 'bandpass', 480, 1.5, 0.18, 0.04, 0.16, { sweep: 1.8 });
  v.tone('sine', 260, 0.18, 0.002, 0.06, { glide: 0.7 });
}
// ---------------------------------------------------------------- audio round 2: the Authority's animals
// Where the warnings live (the decision, docs/agents/audio.md): strain (Bulwark) low, 60-450 Hz; the Surveyor's whine 430-1300 Hz as before;
// pea (Bailiff) in the low air band, 4.9-5.5 kHz; kettle (Intern) in the high air band, 5.9-7.6 kHz with its steam above 8 kHz. Nothing here
// touches 1.5-3.6 kHz on purpose; the guard is the backstop.

/** a warning's gain line: rises from a0 to a1 over dur, holds `hold` s (so a blow delayed by hit-stop leaves no gap), then a 3 ms cut */
function warnLine(v, g, a0, a1, dur, hold, att = 0.04) {
  const P = g.gain, end = dur + hold;
  P.setValueAtTime(0, v.t); P.linearRampToValueAtTime(a0, v.t + att); P.linearRampToValueAtTime(a1, v.t + dur);
  P.setValueAtTime(a1, v.t + end - 0.003); P.linearRampToValueAtTime(0, v.t + end);
  return end;
}
/** the Bulwark plants: leather and wood creaking under strain, a stick-slip whose rate and pitch rise until the slam lands (p.dur s), then held */
function strain(v, p) {
  const dur = Math.max(0.1, p.dur || 0.5), end = dur + 0.25, r = rate(p, 0.06);
  const g = v.gain(0), bp = v.filt('bandpass', 240 * r, 3.2, g), lp = v.filt('lowpass', 900, 0.7, bp);
  warnLine(v, g, 0.035, 0.16, dur, 0.25, 0.05);
  const saw = v.osc('sawtooth', 17 * r, lp, 0, end); saw.frequency.exponentialRampToValueAtTime(44 * r, v.t + dur);
  v.osc('sine', 5.5, v.gain(3, saw.frequency), 0, end); // the slip is not regular
  bp.frequency.setValueAtTime(240 * r, v.t); bp.frequency.exponentialRampToValueAtTime(380 * r, v.t + dur);
  const gg = v.gain(0); warnLine(v, gg, 0.01, 0.1, dur, 0.25, 0.08); // the groan under it: a strained body, rising
  const o = v.osc('sine', 58 * r, gg, 0, end); o.frequency.exponentialRampToValueAtTime(96 * r, v.t + dur);
  v.mark(end + 0.01);
}
/** the shield hits the ground: the heaviest thud in the game below 120 Hz, a wooden clap on top (a door slammed flat), dirt thrown up.
 *  Audio round 3: the punch path is high-passed at 40 Hz now (24 dB/oct), so the body barely glides (84 : 56 : 42 Hz -> 81 : 54 : 41, still
 *  phase-locked) instead of falling to 0.6 (down to 23 Hz, rumble the filter now takes); it is longer and its lower partials swell in
 *  (10 and 50 ms) so the weight is in its length, not in its first peak: a close slam no longer outpeaks the gun. */
function slam(v, p) {
  const r = rate(p, 0.05);
  v.tone('sine', 150 * r, 0.3, 0.0004, 0.02, { glide: 0.35, gt: 0.006, to: v.punch }); // the hit
  // the door's body: lower and longer than the gun's thump; the three glide together (1 : 2/3 : 1/2), so they never cancel
  v.tone('sine', 84 * r, 0.22, 0.0015, 0.9, { glide: 0.97, gt: 0.12, to: v.punch });
  v.tone('sine', 56 * r, 0.5, 0.01, 1.6, { glide: 0.97, gt: 0.12, to: v.punch });
  v.tone('sine', 42 * r, 0.6, 0.05, 1.8, { glide: 0.97, gt: 0.12, to: v.punch }); // the ground answering
  v.burst('brown', 'lowpass', 150, 1.0, 0.4, 0.002, 0.7, { sweep: 0.5 });
  v.burst('white', 'bandpass', 780 * r, 3, 0.6, 0.0004, 0.035); // the clap: two boards meeting
  v.tone('sine', 205 * r, 0.5, 0.0006, 0.07, { glide: 0.75 });
  v.burst('white', 'bandpass', 1150 * r, 5, 0.22, 0.0004, 0.02, { at: 0.004 });
  v.burst('pink', 'lowpass', 600, 0.8, 0.22, 0.01, 0.3, { at: 0.02, sweep: 0.5 }); // dirt
  v.burst('white', 'highpass', 5200, 0.7, 0.07, 0.01, 0.25, { at: 0.03 });
}
/** Bram's steel (or a slug) meets the shield: a dull clank of thick plate, inharmonic and short, all of it under 1.45 kHz and over 5 kHz,
 *  no ring that lasts: it must never be taken for the parry's bell */
function shield(v, p) {
  const r = rate(p, 0.08), k = p.k === 'swing' ? 1 : 0.8, f = (p.k === 'slug' ? 330 : 290) * r;
  [[1, 0.3, 0.16], [1.58, 0.2, 0.11], [2.33, 0.14, 0.08], [3.71, 0.08, 0.05], [4.6, 0.05, 0.04]].forEach(([m, a, d]) => v.tone('sine', f * m, a * k, 0.0006, d));
  v.burst('brown', 'lowpass', 320, 0.8, 0.45 * k, 0.001, 0.07); // the weight behind the plate
  v.burst('white', 'bandpass', 900 * r, 2, 0.3 * k, 0.0004, 0.025); // the knock
  v.burst('white', 'highpass', 5600, 0.9, 0.08 * k, 0.0004, 0.03); // a scrape of grit
}
/** a pellet or mote stopped by the shield: a quiet tick (rate-limited by the engine, so a spread of seven is a patter, not a buzz) */
function shieldTick(v, p) {
  const r = rate(p, 0.3);
  v.tone('sine', 1150 * r, 0.05, 0.0005, 0.025);
  v.burst('white', 'highpass', 6000, 1, 0.05, 0.0003, 0.012);
  v.tone('sine', 5600 * r, 0.018, 0.0005, 0.02);
}
/** the Intern's tank drips oil: a small glug, two bubbles that rise */
function oil(v, p) {
  const r = rate(p, 0.25);
  v.tone('sine', 170 * r, 0.12, 0.004, 0.05, { glide: 2.0, gt: 0.02 });
  v.tone('sine', 220 * r, 0.07, 0.004, 0.04, { at: 0.06, glide: 1.9, gt: 0.015 });
  v.burst('brown', 'lowpass', 300, 0.8, 0.07, 0.002, 0.03);
}
/** the Intern whistles: a kettle coming to the boil. Two jets a little apart beat (a warble), both rising until the blast (p.dur s); steam
 *  breathes over them, high-passed above the hound's whistle */
function kettle(v, p) {
  const dur = Math.max(0.1, p.dur || 0.55), end = dur + 0.25;
  for (const [f0, f1, a0, a1] of [[5900, 7400, 0.008, 0.042], [5927, 7436, 0.0, 0.025]]) {
    const g = v.gain(0), o = v.osc('sine', f0, g, 0, end); warnLine(v, g, a0, a1, dur, 0.25, 0.06);
    o.frequency.setValueAtTime(f0, v.t); o.frequency.exponentialRampToValueAtTime(f1, v.t + dur);
  }
  const sg = v.gain(0), hp = v.filt('highpass', 8800, 0.7, sg); warnLine(v, sg, 0.025, 0.05, dur, 0.25, 0.03);
  v.src(v.B.white, hp, 0, end, 1, v.grain + 0.3);
  v.mark(end + 0.01);
}
/** the Bailiff whistles: a referee's pea whistle, two notes (short, then held until his first shot at p.dur s), the pea's rattle a 31 Hz trill */
function pea(v, p) {
  const dur = Math.max(0.1, p.dur || 0.3), end = dur + 0.25, n1 = Math.min(0.11, dur * 0.36), gap = 0.025;
  const note = (f, at, len, peak) => {
    const env = v.gain(0), am = v.gain(0.6, env), o = v.osc('sine', f, am, at, len);
    const lfo = v.osc('sine', 31, v.gain(0.4, am.gain), at, len); lfo.connect(v.gain(35, o.frequency)); // the pea rattling: amplitude and a little pitch
    const P = env.gain, t0 = v.t + at; P.setValueAtTime(0, t0); P.linearRampToValueAtTime(peak, t0 + 0.008); P.setValueAtTime(peak, t0 + len - 0.004); P.linearRampToValueAtTime(0, t0 + len);
    v.burst('white', 'bandpass', f, 6, peak * 0.5, 0.002, 0.02, { at }); // the chiff of breath
  };
  note(4950, 0, n1, 0.11);
  note(5480, n1 + gap, end - n1 - gap, 0.11);
  v.mark(end + 0.01);
}
/** the tank goes up: a boom, the tank's metal ringing (inharmonic, under 1.45 kHz and over 5 kHz) and the hiss of the rest of the pressure.
 *  Distinct from powder: it rings and hisses, and its boom sits a little lower */
function tankBlast(v, p) {
  const r = rate(p, 0.04);
  v.tone('sine', 150 * r, 0.32, 0.0004, 0.022, { glide: 0.33, gt: 0.006, to: v.punch }); // the click
  v.burst('white', 'highpass', 4500, 0.6, 0.55, 0.0008, 0.06);
  v.tone('sine', 80 * r, 0.37, 0.002, 0.55, { glide: 0.75, gt: 0.09, to: v.punch }); // boom (audio round 3: 70 -> 80 Hz, glide 0.5 -> 0.75, above the 40 Hz high-pass)
  v.tone('sine', (80 * 2 / 3) * r, 0.24, 0.002, 0.65, { glide: 0.75, gt: 0.09, to: v.punch }); // locked a fifth under
  v.burst('brown', 'lowpass', 300 * r, 0.8, 0.8, 0.002, 0.45, { sweep: 0.4 });
  [[347, 0.16, 0.9], [563, 0.12, 0.75], [921, 0.08, 0.55], [1297, 0.045, 0.4], [5310, 0.03, 0.45], [6890, 0.02, 0.35]].forEach(([f, a, d]) => v.tone('sine', f * r, a, 0.001, d, { at: 0.005 })); // the ring
  v.burst('white', 'highpass', 6200, 0.7, 0.15, 0.03, 0.75, { at: 0.04 }); // the hiss
  v.burst('pink', 'lowpass', 700, 0.7, 0.16, 0.02, 0.5, { at: 0.03, sweep: 0.6 });
}
/** the Bailiff vaults a low prop: a cloth whoosh on take-off and a two-paw pat where he lands (p.land s later) */
function vault(v, p) {
  const r = rate(p, 0.1), land = p.land || 0.25;
  v.burst('pink', 'bandpass', 460 * r, 1.4, 0.26, land * 0.45, land * 0.6, { sweep: 2.6 });
  v.burst('white', 'highpass', 5600, 0.7, 0.05, land * 0.4, land * 0.5);
  v.burst('brown', 'lowpass', 280, 0.8, 0.32, 0.002, 0.06, { at: land });
  v.burst('pink', 'bandpass', 720 * r, 2, 0.09, 0.002, 0.03, { at: land });
  v.burst('brown', 'lowpass', 300, 0.8, 0.2, 0.002, 0.05, { at: land + 0.035 });
}
/** the Bailiff's pistols: smaller, higher and drier than the blunderbuss (a crack, a small charge, a little thump). k = both: two cracks 20 ms apart */
function pistol(v, p) {
  const r = rate(p, 0.08);
  const crack = (at, k) => {
    v.burst('white', 'highpass', 5600, 0.9, 0.5 * k, 0.0003, 0.022, { at });
    v.burst('white', 'bandpass', 1150 * r, 1.4, 0.3 * k, 0.0005, 0.03, { at });
    v.tone('sine', 150 * r, 0.4 * k, 0.0008, 0.07, { at, glide: 0.55 });
  };
  crack(0, 1); if (p.k === 'both') crack(0.02, 0.9);
}
/** THE PARRY. A6 bell, a soft octave, a little inharmonic shimmer, and a short crack below 400 Hz. The only voice in 1.5-3.6 kHz. */
function parry(v, p) {
  const f = PARRY_HZ;
  v.tone('sine', f, 0.5, 0.0015, 0.36);
  v.tone('sine', f * 2, 0.13, 0.0015, 0.2);
  v.tone('sine', f * 1.5, 0.05, 0.002, 0.12); // the fifth (E7 below: 2640 Hz, in band)
  v.tone('sine', 230, 0.22, 0.001, 0.035, { glide: 0.5 }); // crack
  v.burst('brown', 'lowpass', 340, 0.9, 0.3, 0.0008, 0.03);
}
/** the Reclamation Bloom, the last bureaucrat down (audio round 3: was a 1.7 s seven-note chord). A short warm settling phrase: three notes
 *  falling to rest, D4 -> A3 -> D3 (a fifth, then the octave home), each a sine with a soft octave and a slow bloom, low-passed under the
 *  band, and one quiet glint over the last. Pitched and gentle where the kill is a knock and a scatter, and where Bram hurt is a thud. */
function clear(v, p) {
  const lp = v.filt('lowpass', 1100, 0.5);
  [[293.66, 0, 0.12, 0.34], [220, 0.15, 0.12, 0.36], [146.83, 0.3, 0.15, 0.36]].forEach(([f, at, peak, dec]) => {
    v.tone('sine', f, peak, 0.025, dec, { at, to: lp });
    v.tone('sine', f * 2, peak * 0.28, 0.02, dec * 0.7, { at, to: lp }); // the soft octave: warmth, not brightness
    v.tone('sine', f * 1.003, peak * 0.5, 0.05, dec, { at, to: lp }); // a slow beat: the phrase breathes
  });
  v.tone('sine', 5274, 0.018, 0.004, 0.22, { at: 0.31 }); // the glint
}
// ---------------------------------------------------------------- audio round 3: the loop's start (src/game/sim.js, one tick: notice_torn,
// prop_leave per yard prop, fight_start). The rip is bright (over the band guard, 4.6-9 kHz) and done by ~240 ms; the drum and swell sit
// low (under 400 Hz) and their first hit waits 180 ms, near the rip's knock, so neither masks the other; the props leave far under both.

/** Bram tears the Authority's notice off the barricade: a fast dry rip, paper fibres giving way in a burst of small cracks over 210 ms
 *  (bright: high-passed noise grains, densest in the middle), a thin paper body under them, and a small wooden knock where the last nail lets go */
function noticeTorn(v, p) {
  const N = 26, len = 0.21;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), at = len * (0.5 - 0.5 * Math.cos(Math.PI * u)) * 0.92 + 0.004 * (((i * 7 + Math.floor(p.h * 11)) % 5) / 5); // eases in and out: the tear runs fast in the middle
    const k = 0.55 + 0.45 * Math.sin(Math.PI * u);
    v.burst('white', 'highpass', 5200 + 900 * (i % 3), 0.9, 0.2 * k, 0.0005, 0.012, { at, off: 0.031 * i });
  }
  v.burst('white', 'highpass', 7200, 0.7, 0.06, 0.03, 0.17, { at: 0.01 }); // the hiss of the sheet coming away
  v.burst('pink', 'bandpass', 900, 1.4, 0.05, 0.02, 0.16, { at: 0.01 }); // the paper's body
  v.tone('sine', 240, 0.16, 0.001, 0.05, { at: 0.205, glide: 0.7 }); // the knock: a nail and the board
  v.burst('white', 'bandpass', 720, 4, 0.12, 0.0005, 0.03, { at: 0.205 });
}
/** the fight is on: one struck timber (a low drum: a falling thump, its skin, a dry knock) and a short swell under it that says the room has
 *  changed: two low sines a fifth apart (D2, A2) and a dark breath, rising over 220 ms and cut short. Not music, no brass. It waits 180 ms
 *  for the rip (notice_torn, the same tick) to tear through; nearly dry, so it is over within 600 ms of the tick */
function fightStart(v, p) {
  const at = 0.18;
  v.tone('sine', 120, 0.26, 0.0008, 0.03, { at, glide: 0.4, gt: 0.008, to: v.punch }); // the strike
  v.tone('sine', 68, 0.3, 0.002, 0.24, { at, glide: 0.8, gt: 0.1, to: v.punch }); // the timber's body, above the punch path's corner
  v.burst('brown', 'lowpass', 260, 0.8, 0.25, 0.002, 0.12, { at });
  v.burst('white', 'bandpass', 520, 3, 0.16, 0.0005, 0.03, { at }); // the dry knock of the wood
  const sw = v.gain(0), P = sw.gain, t0 = v.t + at; // the swell
  P.setValueAtTime(0, t0); P.linearRampToValueAtTime(1, t0 + 0.22); P.setValueAtTime(1, t0 + 0.24); P.linearRampToValueAtTime(0, t0 + 0.32);
  v.osc('sine', 73.42, v.gain(0.09, sw), at, 0.33); v.osc('sine', 110, v.gain(0.06, sw), at, 0.33);
  const br = v.filt('lowpass', 300, 0.6, v.gain(0.12, sw)); br.frequency.setValueAtTime(220, t0); br.frequency.linearRampToValueAtTime(420, t0 + 0.24);
  v.src(v.B.brown, br, at, 0.33, 1, v.grain + 0.5);
  v.mark(at + 0.36);
}
/** a yard prop leaves (the dummy, the pitcher): a small quick wooden clatter, three light knocks a few ms apart; straw-duller for the dummy */
function propLeave(v, p) {
  const r = rate(p, 0.1), straw = p.k === 'dummy';
  for (let i = 0; i < 3; i++) {
    const at = 0.018 * i + 0.006 * (((i * 3 + Math.floor(p.h * 7)) % 4) / 4), k = 1 - i * 0.25;
    v.tone('sine', (straw ? 260 : 380 + 70 * i) * r, 0.043 * k, 0.0008, 0.03, { at, glide: 0.8 });
    v.burst(straw ? 'pink' : 'white', 'bandpass', (straw ? 600 : 820 + 120 * i) * r, straw ? 2 : 4, 0.043 * k, 0.0005, 0.02, { at });
  }
}

/** sound key -> sound. Most keys are event types; engine.js soundOf maps each event to its key. Silent types are listed in engine.js SILENT. */
export const SOUNDS = {
  step, roll, swing, swing_active: swingActive, swing_hit: swingHit, mow, fire, dry, shell, shove, shove_hit: shoveHit,
  player_hurt: playerHurt, player_die: playerDie,
  pellet_hit: pelletHit, powder, spark, detonate, cloud_blast: cloudBlast, ignite, burnout,
  shot, shot_end: shotEnd, slug_hit: slugHit, mote, enemy_tell: enemyTell, enemy_lock: enemyLock, enemy_fire: enemyFire,
  enemy_hurt: enemyHurt, enemy_stun: enemyStun, enemy_die: enemyDie, prop_hit: propHit, pitch, parry, scuff, clear,
  // audio round 2: the animals (strain, kettle, pea, pistol and shield_tick are routed from other event types by engine.js soundOf)
  strain, slam, shield, shield_tick: shieldTick, oil, kettle, pea, tank_blast: tankBlast, vault, pistol,
  // audio round 3: the loop's start
  notice_torn: noticeTorn, fight_start: fightStart, prop_leave: propLeave,
};
