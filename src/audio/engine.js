// The mixer and the event path. One Engine per BaseAudioContext: the live game, the per-sound check renders and demo.wav all run
// through handle(), so the check measures what ships.
//
//   voices -> pan -> sfx bus ------\                                   (each voice also sends to the room)
//   room (convolver) -> room gain -+-> sum -> BAND GUARD -> hurt dip -> compressor -> trim -> parry duck -+-> ceiling -> master
//   breeze, birds, crackle -> amb bus/                                                        parry bus -/
//
// The band guard is a band-stop (1.5-3.6 kHz) on everything except the parry bus, which joins after the compressor so a
// simultaneous blunderbuss cannot pump the bell. The ceiling is a soft clipper that never exceeds CEIL (-1.4 dBFS).
import { rnd, Rng } from '../core/rng.js';
import { bank, Voice, db, clamp } from './kit.js';
import { SOUNDS } from './sounds.js';

export const MAX_VOICES = 24;
export const CEIL = 0.85;
const OPEN = 20000;
/** Bram's own sounds sit in the middle; everything else is panned by x from the listener. */
const CENTRED = new Set(['step', 'roll', 'swing', 'swing_active', 'mow', 'fire', 'dry', 'shell', 'shove', 'player_hurt', 'player_die', 'mote', 'parry', 'clear']);
/** per-type limits: [most voices started per window, window seconds, most alive at once] */
const LIMIT = {
  pellet_hit: [2, 0.035, 3], powder: [2, 0.04, 2], spark: [2, 0.03, 3], detonate: [3, 0.05, 5], cloud_blast: [2, 0.05, 3],
  ignite: [1, 0.1, 2], burnout: [1, 0.2, 1], shot: [3, 0.03, 5], shot_end: [2, 0.04, 3], step: [1, 0.06, 2], enemy_hurt: [2, 0.03, 3],
  enemy_fire: [2, 0.04, 3], swing_hit: [2, 0.03, 2], enemy_die: [2, 0.05, 3], slug_hit: [2, 0.03, 2], shell: [1, 0.03, 2], mow: [1, 0.06, 1],
  enemy_lock: [2, 0.03, 2], mote: [2, 0.03, 3], prop_hit: [2, 0.04, 2],
};
const DEFAULT_LIMIT = [3, 0.03, 4];
/** room send per type (the blunderbuss and blasts get the roomy tail) */
const SEND = { fire: 0.55, detonate: 0.45, cloud_blast: 0.4, slug_hit: 0.25, enemy_fire: 0.2, player_hurt: 0.15, enemy_die: 0.2, clear: 0.3, shove_hit: 0.2, swing_hit: 0.12 };
/** nominal loudness of a type, for choosing which voice to steal */
const LEVEL = { parry: 1, fire: 1, detonate: 0.9, slug_hit: 0.8, player_hurt: 0.8, player_die: 0.8, clear: 0.7, cloud_blast: 0.7, shove_hit: 0.7, swing_hit: 0.6, enemy_fire: 0.5, enemy_die: 0.5 };

export class Engine {
  constructor(ctx, o = {}) {
    this.ctx = ctx; this.B = bank(ctx); this.sounds = o.sounds || SOUNDS; this.seed = o.seed || 1;
    this.voices = []; this.recent = {}; this.held = new Map(); this.counter = 0; this.hit = 1; this.parryT = -9;
    this.listener = { x: 0, y: 0 }; this.stats = { played: 0, dropped: 0, stolen: 0, maxVoices: 0 };
    this.birdR = new Rng('audio-birds', this.seed); this.nextBird = 1.5; this.alive = 0; this.vol = 1; this.muted = false; this.maxVoices = MAX_VOICES;
    this.build(o.ambience !== false);
  }
  g(v, to) { const n = this.ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }
  bq(type, f, q, to, gainDb = 0) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gainDb; if (to) b.connect(to); return b; }
  build(withAmbience) {
    const c = this.ctx, N = (this.nodes = {});
    N.master = this.g(1, c.destination);
    N.ceiling = c.createWaveShaper(); N.ceiling.curve = ceilingCurve(0.62, CEIL); N.ceiling.oversample = 'none'; N.ceiling.connect(N.master);
    N.pre = this.g(0.25, N.ceiling); // the curve spans -4..4
    N.duck = this.g(1, N.pre); // after the compressor, so the compressor cannot undo the parry's duck
    N.trim = this.g(db(-1.5), N.duck);
    N.comp = c.createDynamicsCompressor(); N.comp.threshold.value = -14; N.comp.knee.value = 6; N.comp.ratio.value = 8; N.comp.attack.value = 0.002; N.comp.release.value = 0.15; N.comp.connect(N.trim);
    N.dip = this.bq('lowpass', OPEN, 0.6, N.comp);
    // the band guard: low branch (LR4 at 1.2 kHz) + high branch (LR4 at 4.6 kHz), then a deep notch at the band's middle
    N.guardOut = this.bq('peaking', 2300, 0.8, N.dip, -18);
    const lo2 = this.bq('lowpass', 1200, 0.707, N.guardOut), lo1 = this.bq('lowpass', 1200, 0.707, lo2);
    const hi2 = this.bq('highpass', 4600, 0.707, N.guardOut), hi1 = this.bq('highpass', 4600, 0.707, hi2);
    N.sum = this.g(1); N.sum.connect(lo1); N.sum.connect(hi1);
    N.hp = this.bq('highpass', 28, 0.6, N.sum); // nothing below hearing eats headroom
    N.sfx = this.g(1, N.hp); N.amb = this.g(0.8, N.hp);
    N.room = c.createConvolver(); N.room.buffer = this.B.ir; N.roomGain = this.g(0.7, N.sfx); N.room.connect(N.roomGain);
    // the parry bus skips the guard and the duck, and joins after the compressor
    N.parry = this.g(1, N.pre);
    N.ambLevel = this.g(1, N.amb); N.birds = this.g(1, N.ambLevel); N.fire = this.g(0, N.sfx);
    if (withAmbience) this.ambience();
    this.fireBed();
  }
  fireBed() {
    const c = this.ctx, N = this.nodes;
    // grass fire: a crackle bed whose level follows the burning cells
    const cr = c.createBufferSource(); cr.buffer = this.B.crackle; cr.loop = true; const cf = this.bq('bandpass', 900, 0.4, N.fire); cr.connect(cf);
    const roar = c.createBufferSource(); roar.buffer = this.B.brown; roar.loop = true; const rf = this.bq('lowpass', 240, 0.7, null), rg = this.g(0.5, N.fire); rf.connect(rg); roar.connect(rf);
    cr.start(0); roar.start(0);
  }
  ambience() {
    const c = this.ctx, N = this.nodes;
    // ambience: a breeze of filtered noise, slow gusts, far leaves; birds are scheduled one by one into ambBirds
    const breeze = c.createBufferSource(); breeze.buffer = this.B.breeze; breeze.loop = true;
    const bf = this.bq('bandpass', 420, 0.55, null), bg = this.g(0.06, N.ambLevel); bf.connect(bg); breeze.connect(bf);
    const lf = this.bq('lowpass', 260, 0.7, null), lg = this.g(0.09, N.ambLevel); lf.connect(lg); breeze.connect(lf);
    const lfo = (f, depth, param) => { const o = c.createOscillator(), g = this.g(depth, param); o.frequency.value = f; o.connect(g); o.start(0); };
    lfo(0.07, 160, bf.frequency); lfo(0.043, 0.035, bg.gain); lfo(0.11, 0.025, lg.gain);
    const leaves = c.createBufferSource(); leaves.buffer = this.B.breeze; leaves.loop = true; leaves.playbackRate.value = 1.13;
    const vf = this.bq('highpass', 6000, 0.6, null), vg = this.g(0.012, N.ambLevel); vf.connect(vg); leaves.connect(vf); lfo(0.09, 0.01, vg.gain);
    breeze.start(0); leaves.start(0, 3.1);
  }

  // ---------------------------------------------------------------- the event path
  /** play one sim event at context time t. listener = {x, y} (Bram). sim (optional) supplies enemy positions. */
  handle(ev, t, listener, sim) {
    if (listener) { this.listener.x = listener.x; this.listener.y = listener.y; }
    const type = ev.type;
    switch (type) {
      case 'freeze': this.freeze(t, ev.n / 60); return;
      case 'swing': this.hit = ev.n || 1; break;
      case 'parry': this.parryT = t; this.duckFor(t, db(-6), 0.15); break;
      case 'player_hurt': this.dipFor(t, 0.3); break;
      case 'enemy_lock': case 'enemy_die': case 'enemy_stun': this.stopHeld('tell' + ev.id, t); break;
      case 'shot_end': if (ev.n >= 2) return; break;
      case 'powder': if (ev.n <= 0) return; break; // stacks cleared by a detonation, which sounds instead
      case 'spark': if (t - this.parryT < 0.04) return; break; // the bell stands alone
    }
    const fn = this.sounds[type]; if (!fn) return;
    let x = ev.x, y = ev.y, centred = CENTRED.has(type);
    if (type === 'enemy_lock' || type === 'enemy_stun' || type === 'powder') { const e = sim && sim.enemies && sim.enemies[ev.id]; if (e) { x = e.x; y = e.y; } else if (type === 'enemy_lock') centred = true; }
    if (!centred && !x && !y) centred = true; // no position given
    const p = { n: ev.n, d: ev.d, k: ev.k, r: ev.r, dir: ev.dir, hit: this.hit, h: rnd(ev.tick | 0, x | 0, y | 0, this.counter, 1), h2: rnd(ev.tick | 0, this.counter, 2) };
    this.counter++;
    if (type === 'enemy_tell') p.dur = Math.max(0.05, ((ev.d || 0) - (ev.tick || 0)) / 60) || 0.38;
    const v = this.play(type, fn, t, p, centred ? null : x, centred ? null : y);
    if (v && type === 'enemy_tell') this.held.set('tell' + ev.id, v);
  }
  /** start a voice if the type's rate limit and the voice budget allow; returns the voice record or null */
  play(type, fn, t, p, x, y) {
    const now = this.ctx.currentTime; t = Math.max(t, now);
    this.prune(t);
    const L = LIMIT[type] || DEFAULT_LIMIT, rec = (this.recent[type] ||= []);
    while (rec.length && rec[0] < t - L[1]) rec.shift();
    let alive = 0; for (const v of this.voices) if (v.type === type) alive++;
    const isParry = type === 'parry'; // the parry is never rate-limited, dropped or stolen
    if (!isParry && (rec.length >= L[0] || alive >= L[2])) { this.stats.dropped++; return null; }
    let gain = 1, pan = 0;
    if (x !== null && x !== undefined) {
      const dx = x - this.listener.x, dy = y - this.listener.y, dist = Math.sqrt(dx * dx + dy * dy);
      pan = clamp(dx / 200, -0.75, 0.75); gain = 1 / (1 + Math.max(0, dist - 48) / 280);
    }
    const level = (LEVEL[type] || 0.3) * gain;
    if (this.voices.length >= this.maxVoices) {
      let worst = null, ws = Infinity; // oldest and quietest: lowest loudness x share of life left
      for (const v of this.voices) { if (v.type === 'parry') continue; const left = clamp((v.end - t) / Math.max(0.01, v.end - v.t0), 0, 1), s = v.level * (0.25 + left); if (s < ws) { ws = s; worst = v; } }
      if (!worst || (!isParry && ws > level * 1.25)) { if (!isParry) { this.stats.dropped++; return null; } } else { this.kill(worst, t); this.stats.stolen++; }
    }
    rec.push(t);
    const out = this.g(gain);
    if (isParry) out.connect(this.nodes.parry);
    else {
      const pn = this.ctx.createStereoPanner(); pn.pan.value = pan; out.connect(pn); pn.connect(this.nodes.sfx);
      const s = SEND[type]; if (s) out.connect(this.g(s, this.nodes.room));
    }
    const vo = new Voice(this.ctx, out, t, this.B, p.h2); fn(vo, p);
    const v = { type, t0: t, end: vo.end, level, out, gain };
    this.voices.push(v); this.stats.played++; if (this.voices.length > this.stats.maxVoices) this.stats.maxVoices = this.voices.length;
    return v;
  }
  prune(t) { this.voices = this.voices.filter((v) => v.end > t); }
  kill(v, t) { const G = v.out.gain; G.cancelScheduledValues(t); G.setValueAtTime(G.value, t); G.linearRampToValueAtTime(0, t + 0.008); v.end = t + 0.01; this.voices.splice(this.voices.indexOf(v), 1); }
  stopHeld(key, t) { const v = this.held.get(key); if (!v) return; this.held.delete(key); if (v.end > t) { const G = v.out.gain; G.cancelScheduledValues(t); G.setValueAtTime(v.gain, t); G.linearRampToValueAtTime(0, t + 0.003); v.end = t + 0.005; } }

  // ---------------------------------------------------------------- the mix moves
  /** the parry: everything else down 6 dB for ~150 ms */
  duckFor(t, g, hold) { const P = this.nodes.duck.gain; P.cancelScheduledValues(t); P.setTargetAtTime(g, t, 0.003); P.setTargetAtTime(1, t + hold, 0.03); }
  /** Bram hurt: a 300 ms low-pass dip on everything but the parry */
  dipFor(t, hold) { const F = this.nodes.dip.frequency; F.cancelScheduledValues(t); F.setTargetAtTime(500, t, 0.01); F.setTargetAtTime(OPEN, t + hold, 0.08); }
  /** a hit-stop: the room tail drops while the world holds, so tails do not smear across the stop */
  freeze(t, s) { const P = this.nodes.roomGain.gain; P.cancelScheduledValues(t); P.setTargetAtTime(0.25, t, 0.01); P.setTargetAtTime(0.7, t + s, 0.05); }
  /** the grass-fire bed follows the number of burning cells */
  setFire(count, t) { const k = count > 0 ? Math.min(1, Math.sqrt(count / 60)) : 0; this.nodes.fire.gain.setTargetAtTime(0.2 * k, Math.max(t, this.ctx.currentTime), 0.25); }
  /** enemies alive: the meadow goes quieter and the birds sparser */
  setAlive(n, t) { if ((n > 0) === (this.alive > 0)) { this.alive = n; return; } this.alive = n; this.nodes.ambLevel.gain.setTargetAtTime(n > 0 ? 0.45 : 1, Math.max(t, this.ctx.currentTime), 1.2); }
  setVolume({ master, sfx, ambience } = {}) {
    const t = this.ctx.currentTime, N = this.nodes;
    if (master !== undefined) this.vol = clamp(+master || 0, 0, 1);
    if (sfx !== undefined) { N.sfx.gain.setTargetAtTime(clamp(+sfx || 0, 0, 1), t, 0.02); N.parry.gain.setTargetAtTime(clamp(+sfx || 0, 0, 1), t, 0.02); }
    if (ambience !== undefined) N.amb.gain.setTargetAtTime(0.8 * clamp(+ambience || 0, 0, 1), t, 0.05);
    this.applyMaster();
  }
  mute(on) { this.muted = !!on; this.applyMaster(); }
  applyMaster() { this.nodes.master.gain.setTargetAtTime(this.muted ? 0 : this.vol ?? 1, this.ctx.currentTime, 0.02); }

  // ---------------------------------------------------------------- birds
  /** schedule birdsong whose start falls in [t0, t1). Deterministic from the seed. */
  birds(t0, t1) {
    if (this.nextBird < t0) this.nextBird = t0 + 0.5 + this.birdR.next();
    while (this.nextBird < t1) {
      const t = this.nextBird, r = this.birdR, which = Math.floor(r.next() * 3), pan = r.range(-0.7, 0.7), lvl = this.alive > 0 ? 0.5 : 1, pitch = r.range(0.94, 1.06);
      const pn = this.ctx.createStereoPanner(); pn.pan.value = pan; pn.connect(this.nodes.birds);
      const v = new Voice(this.ctx, this.g(lvl * 0.35, pn), t, this.B);
      PHRASES[which](v, pitch);
      this.nextBird = t + (v.end - t) + (this.alive > 0 ? 5 : 2) + r.next() * (this.alive > 0 ? 9 : 5);
    }
  }
}

/** three birds, all above 4.4 kHz (out of the parry's band): a falling three-note call, a trill, a two-note whistle */
const chirp = (v, f0, f1, at, dur, peak) => { const o = v.tone('sine', f0, peak, 0.006, dur, { at }); o.frequency.setValueAtTime(f0, v.t + at); o.frequency.exponentialRampToValueAtTime(f1, v.t + at + dur); };
const PHRASES = [
  (v, k) => { chirp(v, 6400 * k, 5600 * k, 0, 0.07, 0.05); chirp(v, 6400 * k, 5600 * k, 0.13, 0.07, 0.05); chirp(v, 5600 * k, 4700 * k, 0.27, 0.16, 0.06); },
  (v, k) => { for (let i = 0; i < 9; i++) chirp(v, (i & 1 ? 5700 : 5100) * k, (i & 1 ? 5500 : 5000) * k, i * 0.045, 0.03, 0.035 * (1 - i / 14)); },
  (v, k) => { chirp(v, 6100 * k, 6050 * k, 0, 0.24, 0.045); chirp(v, 5300 * k, 5200 * k, 0.32, 0.3, 0.045); },
];

/** soft clipper: linear to `knee`, then a smooth shoulder that never exceeds `ceil`. Input spans -4..4 (the pre gain is 1/4). */
export function ceilingCurve(knee, ceil) {
  const n = 4097, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 8 - 4, a = Math.abs(x), s = Math.sign(x);
    c[i] = a <= knee ? x : s * (knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee)));
  }
  return c;
}
