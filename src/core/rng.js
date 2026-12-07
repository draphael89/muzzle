// Seeded randomness. Derive every stream from the run seed and a salt; never Math.random or the clock in the sim or in art.
export function hash32(...ints) {
  let h = 0x811c9dc5;
  for (let v of ints) {
    if (typeof v === 'string') { for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 0x01000193); continue; }
    v |= 0; for (let k = 0; k < 4; k++) h = Math.imul(h ^ ((v >>> (k * 8)) & 255), 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16; return h >>> 0;
}
/** stateless 0..1 from integers: the right tool for per-tile variety */
export const rnd = (...ints) => hash32(...ints) / 4294967296;
export class Rng {
  constructor(...seed) { this.s = hash32(...seed) || 1; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); } // inclusive
  chance(p) { return this.next() < p; }
  pick(a) { return a[Math.floor(this.next() * a.length)]; }
  weighted(items, w) { let t = 0; for (const i of items) t += w(i); let r = this.next() * t; for (const i of items) { r -= w(i); if (r <= 0) return i; } return items[items.length - 1]; }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
