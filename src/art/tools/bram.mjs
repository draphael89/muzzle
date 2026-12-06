// Bram's look-and-fix tools, from the live module.
//   node src/art/tools/bram.mjs sheet <out.png> <scale> <rows>     rows: comma list of  stand | clip:facing[:aim]   (facing 0..7 = S SE E NE N NW W SW)
//   node src/art/tools/bram.mjs motion <rows> [pairs]               how much a clip moves, body only (the swing's smear is left out)
// A swing is drawn at its view's own aim unless a row names one. Write sheets outside the repo.
import { strip, stack, flatten } from './sheet.mjs';
import { RAMP_RGB, R } from '../palette.js';
import * as B from '../bram/index.js';

const AIM = [90, 45, 0, 315, 270, 225, 180, 135], [, , cmd, ...a] = process.argv;
const cels = (c, f, aim) => B.clips[c].cels.map((_, i) => B.frame(c, i, +f, aim === undefined ? (/^swing/.test(c) ? AIM[+f] : null) : +aim));
if (cmd === 'sheet') {
  const G = RAMP_RGB[R.grass][4], k = +(a[1] || 6), rows = [];
  for (const r of (a[2] || 'stand').split(',')) {
    if (r === 'stand') { rows.push(strip([0, 1, 2, 3, 4].map((f) => B.frame('idle', 0, f)), k, G), strip([0, 1, 2, 3, 4, 5, 6, 7].map((f) => B.frame('idle', 0, f)), 2, G)); continue; }
    const [c, f, aim] = r.split(':'); rows.push(strip(cels(c, f, aim), k, G));
  }
  console.log(stack(rows).save(a[0]));
} else if (cmd === 'motion') {
  const set = (b) => { const m = new Set(); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (b.ramp[j * b.w + i]) m.add((i - b.ox + 512) * 4096 + (j - b.oy + 512)); return m; };
  for (const r of a[0].split(',')) {
    const [c, f, aim] = r.split(':'), S = cels(c, f, aim).map((L) => set(flatten(L.filter((b) => b.tag !== 'smear')))), n = S.length, sil = [], cx = [], cy = [], hh = [];
    for (const s of S) { let x = 0, y = 0, t = 1e9, b = -1e9; for (const q of s) { const px = Math.floor(q / 4096) - 512, py = (q % 4096) - 512; x += px; y += py; t = Math.min(t, py); b = Math.max(b, py); } cx.push(x / s.size); cy.push(y / s.size); hh.push(b - t + 1); }
    for (let i = 0; i < (B.clips[c].loop ? n : n - 1); i++) { const p = S[i], q = S[(i + 1) % n]; let xor = 0, uni = 0; for (const e of p) { uni++; if (!q.has(e)) xor++; } for (const e of q) if (!p.has(e)) { xor++; uni++; } sil.push(xor / uni); }
    const H = Math.min(...hh), tr = Math.hypot(Math.max(...cx) - Math.min(...cx), Math.max(...cy) - Math.min(...cy));
    console.log(`${r.padEnd(12)} cels ${n}  silhouette change per cel ${(sil.reduce((x, y) => x + y, 0) / sil.length * 100).toFixed(0)}% (least ${(Math.min(...sil) * 100).toFixed(0)}%)  mass travel ${tr.toFixed(1)} px = ${(tr / H * 100).toFixed(0)}% of ${H} px` + (a.includes('pairs') ? '   pairs ' + sil.map((v) => (v * 100).toFixed(0)).join(' ') : ''));
  }
} else { console.error('usage: bram.mjs sheet <out.png> <scale> <rows> | motion <rows> [pairs]'); process.exit(2); }
