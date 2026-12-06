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
/** THE BLUNDERBUSS. Flint click, a noise crack, a low thump that falls, the body of the charge and a roomy tail (the engine's send). */
function fire(v, p) {
  const r = rate(p, 0.06);
  v.burst('white', 'highpass', 7000, 1, 0.12, 0.0005, 0.01); // flint
  v.burst('white', 'highpass', 4300, 0.6, 0.9, 0.001, 0.06, { at: 0.004 }); // crack
  v.burst('white', 'bandpass', 900 * r, 0.8, 0.55, 0.001, 0.09, { at: 0.004, sweep: 0.5 }); // the charge
  v.tone('sine', 88 * r, 1.0, 0.003, 0.32, { at: 0.004, glide: 0.5, gt: 0.08 }); // thump
  v.tone('sine', 62 * r, 0.6, 0.004, 0.45, { at: 0.004, glide: 0.65, gt: 0.15 });
  v.burst('brown', 'lowpass', 260, 0.8, 0.8, 0.002, 0.42, { at: 0.004, sweep: 0.4 }); // the shove of air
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
  v.tone('sine', 72, 0.8, 0.003, 0.32, { glide: 0.6 });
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
/** a powder detonation: bigger and lower with stacks; each chain depth steps up a whole tone, so a chain is a rising run */
function detonate(v, p) {
  const n = Math.max(1, Math.min(3, p.n)), up = Math.pow(2, (2 * (Math.max(1, p.d) - 1)) / 12), big = 0.7 + 0.15 * n, r = up * rate(p, 0.04);
  v.burst('white', 'highpass', 4500, 0.6, 0.45 * big, 0.001, 0.05);
  v.tone('sine', (92 - 12 * n) * r, 0.9 * big, 0.003, 0.25 + 0.08 * n, { glide: 0.5, gt: 0.08 });
  v.burst('brown', 'lowpass', 380 * r, 0.8, 0.7 * big, 0.002, 0.3 + 0.08 * n, { sweep: 0.4 });
  v.burst('pink', 'bandpass', 520 * r, 1.2, 0.35 * big, 0.003, 0.18); // the pitched body that carries the run
  v.tone('sine', 330 * r, 0.12 * big, 0.003, 0.2);
}
/** a smoke cloud going up: a soft whoomp (the low-pass opens) */
function cloudBlast(v, p) {
  const up = Math.pow(2, (2 * (Math.max(1, p.d) - 1)) / 12);
  const lp = v.burst('brown', 'lowpass', 120 * up, 1.2, 0.8, 0.04, 0.35, { sweep: 6 });
  lp.Q.value = 2;
  v.tone('sine', 55 * up, 0.5, 0.03, 0.3, { glide: 1.4 });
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
/** a bureaucrat goes down: a papery burst (forms in the wind) and a deflating sigh */
function enemyDie(v, p) {
  for (let i = 0; i < 7; i++) {
    const at = 0.015 * i + 0.03 * ((i * 7 + Math.floor(p.h * 13)) % 5) / 5;
    v.burst('white', 'highpass', 4600 + 300 * (i % 3), 1, 0.14 * (1 - i / 9), 0.002, 0.06, { at, off: 0.05 * i });
  }
  v.burst('pink', 'bandpass', 800 * rate(p), 0.9, 0.35, 0.003, 0.14);
  v.tone('sine', 310 * rate(p), 0.18, 0.01, 0.35, { glide: 0.5, at: 0.05 });
  v.burst('brown', 'lowpass', 260, 0.8, 0.4, 0.003, 0.18, { at: 0.02 });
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
/** THE PARRY. A6 bell, a soft octave, a little inharmonic shimmer, and a short crack below 400 Hz. The only voice in 1.5-3.6 kHz. */
function parry(v, p) {
  const f = PARRY_HZ;
  v.tone('sine', f, 0.5, 0.0015, 0.36);
  v.tone('sine', f * 2, 0.13, 0.0015, 0.2);
  v.tone('sine', f * 1.5, 0.05, 0.002, 0.12); // the fifth (E7 below: 2640 Hz, in band)
  v.tone('sine', 230, 0.22, 0.001, 0.035, { glide: 0.5 }); // crack
  v.burst('brown', 'lowpass', 340, 0.9, 0.3, 0.0008, 0.03);
}
/** the Reclamation Bloom: a warm rising A-major chord as the last bureaucrat falls */
function clear(v, p) {
  const notes = [110, 220, 277.18, 329.63, 440, 554.37, 659.26], lp = v.filt('lowpass', 1300, 0.5);
  notes.forEach((f, i) => {
    const at = 0.07 * i, dec = 1.5 - 0.08 * i, peak = i === 0 ? 0.16 : 0.1;
    v.tone('sine', f, peak, 0.08, dec, { at, to: lp });
    v.tone('sine', f * 1.004, peak * 0.6, 0.12, dec, { at, to: lp });
  });
  for (let i = 0; i < 4; i++) v.tone('sine', [5274, 5920, 6645, 7040][i], 0.025, 0.004, 0.3, { at: 0.5 + 0.09 * i });
}

/** event type -> sound. Types that make no sound on their own are absent (the engine reads freeze, slow, cloud, ... itself). */
export const SOUNDS = {
  step, roll, swing, swing_active: swingActive, swing_hit: swingHit, mow, fire, dry, shell, shove, shove_hit: shoveHit,
  player_hurt: playerHurt, player_die: playerDie,
  pellet_hit: pelletHit, powder, spark, detonate, cloud_blast: cloudBlast, ignite, burnout,
  shot, shot_end: shotEnd, slug_hit: slugHit, mote, enemy_tell: enemyTell, enemy_lock: enemyLock, enemy_fire: enemyFire,
  enemy_hurt: enemyHurt, enemy_stun: enemyStun, enemy_die: enemyDie, prop_hit: propHit, pitch, parry, scuff, clear,
};
