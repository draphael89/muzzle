// Fixed pools, struct of arrays. take() reuses the oldest-started slot when full, so counts are bounded and nothing is allocated
// after construction. Every field is a Float32Array of n; `life` > 0 marks a live slot and `t` counts its ticks.
export class Pool {
  /** @param {number} n @param {string} fields space separated */
  constructor(n, fields) {
    this.n = n; this.next = 0; this.life = new Float32Array(n); this.t = new Float32Array(n); this.names = fields.split(' ');
    for (const f of this.names) { if (f in this) throw new Error('pool field clashes with the pool: ' + f); this[f] = new Float32Array(n); }
  }
  /** a slot for `life` ticks: a free one, else the next in turn (the oldest) */
  take(life) {
    let i = this.next;
    for (let k = 0; k < this.n; k++) { const j = (this.next + k) % this.n; if (this.life[j] <= 0) { i = j; break; } }
    this.next = (i + 1) % this.n; this.life[i] = life; this.t[i] = 0;
    for (let f = 0; f < this.names.length; f++) this[this.names[f]][i] = 0;
    return i;
  }
  /** a slot only if one is free, else -1 (ambient things never push others out) */
  spare(life) { for (let k = 0; k < this.n; k++) { const j = (this.next + k) % this.n; if (this.life[j] <= 0) { this.next = (j + 1) % this.n; this.life[j] = life; this.t[j] = 0; for (let f = 0; f < this.names.length; f++) this[this.names[f]][j] = 0; return j; } } return -1; }
  /** age every live slot by one tick; a slot whose t reaches life dies */
  age() { const L = this.life, T = this.t; for (let i = 0; i < this.n; i++) if (L[i] > 0) { T[i]++; if (T[i] >= L[i]) L[i] = 0; } }
  count() { let c = 0; for (let i = 0; i < this.n; i++) if (this.life[i] > 0) c++; return c; }
  clear() { this.life.fill(0); this.next = 0; }
}
