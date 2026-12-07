// Synthesis kit shared by the sounds and the engine. Works on any BaseAudioContext (live or offline).
// Every random number comes from src/core/rng.js, keyed by name: audio never touches the sim's streams and never uses the browser's random source.
import { Rng } from '../core/rng.js';

export const db = (d) => Math.pow(10, d / 20);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** The reserved band. Only the parry lives here; everything else passes the guard (see engine.js). */
export const BAND = Object.freeze({ lo: 1500, hi: 3600 });
/** The parry note and its setup: A6, and the gold shot's D5 a fifth below A5 so the parry resolves it. */
export const PARRY_HZ = 1760;
export const SETUP_HZ = (PARRY_HZ / 2) * (2 / 3); // 586.67 Hz

const cache = new WeakMap();
/** per-context shared buffers: built once, deterministic */
export function bank(ctx) {
  let b = cache.get(ctx); if (b) return b;
  const sr = ctx.sampleRate;
  b = { white: noise(ctx, 'white', 2, 1), pink: noise(ctx, 'pink', 2, 2), brown: noise(ctx, 'brown', 2, 3), breeze: noise(ctx, 'pink', 8, 4, true), crackle: crackle(ctx, 4), ir: impulse(ctx, 0.9), sr };
  cache.set(ctx, b); return b;
}

function noise(ctx, color, seconds, seed, loop = false) {
  const sr = ctx.sampleRate, n = Math.floor(seconds * sr), xf = loop ? Math.floor(sr * 0.4) : 0, r = new Rng('audio-noise', color, seed), d = new Float32Array(n + xf);
  let b0 = 0, b1 = 0, b2 = 0, br = 0;
  for (let i = 0; i < n + xf; i++) {
    const w = r.next() * 2 - 1;
    if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
    else if (color === 'brown') { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; }
    else d[i] = w * 0.5;
  }
  let o = d;
  if (loop) { o = d.subarray(0, n); for (let i = 0; i < xf; i++) { const a = (i / xf) * Math.PI / 2; o[i] = o[i] * Math.sin(a) + d[n + i] * Math.cos(a); } }
  const buf = ctx.createBuffer(1, o.length, sr); buf.copyToChannel(loop ? Float32Array.from(o) : d, 0); return buf;
}
/** a looped bed of grass-fire pops: sparse decaying clicks of random size, deterministic */
function crackle(ctx, seconds) {
  const sr = ctx.sampleRate, n = Math.floor(seconds * sr), d = new Float32Array(n), r = new Rng('audio-crackle');
  let t = 0;
  while (t < n) {
    const len = Math.floor(sr * (0.002 + 0.01 * r.next())), amp = 0.15 + 0.85 * r.next() ** 2, sgn = r.next() < 0.5 ? -1 : 1;
    for (let i = 0; i < len && t + i < n; i++) d[t + i] += sgn * amp * Math.exp((-6 * i) / len) * (r.next() * 2 - 1);
    t += Math.floor(sr * (0.006 + 0.07 * r.next() ** 2));
  }
  const buf = ctx.createBuffer(1, n, sr); buf.copyToChannel(d, 0); return buf;
}
/** the one room: noise x exp decay, darkening, short (a meadow, not a hall) */
function impulse(ctx, len) {
  const sr = ctx.sampleRate, pre = Math.floor(0.012 * sr), n = Math.floor(len * sr), b = ctx.createBuffer(2, pre + n, sr);
  for (let c = 0; c < 2; c++) {
    const r = new Rng('audio-ir', c), d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, f = 4000 * Math.pow(0.15, t / len), a = 1 - Math.exp((-2 * Math.PI * f) / sr);
      y += a * ((r.next() * 2 - 1) * Math.exp(-7 * t) * Math.min(1, t / 0.02) - y); d[pre + i] = y;
    }
  }
  return b;
}

/** A tiny node-graph helper bound to a context, destination and start time. Each sound gets one. */
export class Voice {
  // grain: where in the noise each burst starts. punch: the engine's post-compressor low path for a sound's weight (see engine.js); defaults to dest
  constructor(ctx, dest, t, B, grain = 0, punch = dest) { this.ctx = ctx; this.dest = dest; this.t = t; this.B = B; this.end = t; this.grain = grain * 1.7; this.punch = punch; }
  gain(v = 1, to = this.dest) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  filt(type, f, q = 0.707, to = this.dest, gainDb = 0) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gainDb; if (to) b.connect(to); return b; }
  /** envelope on a gain node: attack to peak, exponential decay to silence; returns the node */
  env(to, peak, att, dec, at = 0) {
    const g = this.gain(0, to), t0 = this.t + at, P = g.gain;
    P.setValueAtTime(0, t0); P.linearRampToValueAtTime(peak, t0 + att); P.setTargetAtTime(0, t0 + att, dec / 4.6); P.setValueAtTime(0, t0 + att + dec + 0.02);
    this.mark(at + att + dec + 0.03); return g;
  }
  osc(type, f, to, at = 0, dur = 0.5) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, this.t + at); o.connect(to); o.start(this.t + at); o.stop(this.t + at + dur + 0.05); this.mark(at + dur + 0.05); return o; }
  src(buf, to, at = 0, dur = 0.5, rate = 1, offset = 0, loop = true) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate; s.connect(to); s.start(this.t + at, offset % (buf.duration * 0.9)); s.stop(this.t + at + dur + 0.05); this.mark(at + dur + 0.05); return s; }
  /** a filtered noise burst: colour, filter, envelope */
  /** seg: a fixed place in the noise (seconds) instead of this voice's grain, for a burst whose peak must not move from shot to shot */
  burst(color, type, f, q, peak, att, dec, { at = 0, to = this.dest, rate = 1, sweep = 0, off = 0, seg } = {}) {
    const e = this.env(to, peak, att, dec, at), fl = this.filt(type, f, q, e);
    if (sweep) fl.frequency.setTargetAtTime(Math.max(20, f * sweep), this.t + at, (att + dec) / 3);
    this.grain += 0.137; this.src(this.B[color], fl, at, att + dec + 0.02, rate, off + (seg === undefined ? this.grain : seg)); return fl;
  }
  /** a pitched tone with an envelope, optional pitch glide (ratio) */
  tone(type, f, peak, att, dec, { at = 0, to = this.dest, glide = 0, gt = 0 } = {}) {
    const e = this.env(to, peak, att, dec, at), o = this.osc(type, f, e, at, att + dec + 0.02);
    if (glide) o.frequency.setTargetAtTime(f * glide, this.t + at, gt || (att + dec) / 3);
    return o;
  }
  mark(s) { if (this.t + s > this.end) this.end = this.t + s; }
}
