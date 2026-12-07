// Everything uploaded once per room: the floor G-buffer and its alternates (cut, ash, bloom), occluder grids, the dapple mask and its coverage.
import { texture } from './gl.js';
import { packRect } from './pack.js';
import { dappleMask, dappleCoverage } from './dapple.js';

export const FINE = 1, COARSE = 8;

/** occupancy grids from rects (a rect's shadow id is its index, or `gid` where several rects are one body). fine: RG = height, id (1 px cells: sun shadows land on whole pixels); coarse: max height (8 px cells). DOM-free. */
export function occupancy(w, h, occluders, field = null) {
  const fw = Math.ceil(w / FINE), fh = Math.ceil(h / FINE), cw = Math.ceil(w / COARSE), ch = Math.ceil(h / COARSE), fine = new Uint8Array(fw * fh * 2), coarse = new Uint8Array(cw * ch);
  occluders.forEach((o, k) => {
    const id = 1 + ((o.gid ?? k) % 253), ht = Math.min(255, o.height), x0 = Math.max(0, Math.floor(o.x / FINE)), y0 = Math.max(0, Math.floor(o.y / FINE)), x1 = Math.min(fw, Math.ceil((o.x + o.w) / FINE)), y1 = Math.min(fh, Math.ceil((o.y + o.h) / FINE));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const f = (y * fw + x) * 2, c = (((y * FINE) / COARSE) | 0) * cw + (((x * FINE) / COARSE) | 0);
      if (ht >= fine[f]) { fine[f] = ht; fine[f + 1] = id; } if (ht > coarse[c]) coarse[c] = ht;
    }
  });
  // a height field (trees, hedges: anything whose shadow should keep its own outline): a height and a body id per pixel. Ids count down from 253
  if (field) for (let y = 0; y < Math.min(fh, field.h); y++) for (let x = 0; x < Math.min(fw, field.w); x++) {
    const ht = field.height[y * field.w + x]; if (!ht) continue; const f = (y * fw + x) * 2, c = ((y / COARSE) | 0) * cw + ((x / COARSE) | 0);
    if (ht >= fine[f]) { fine[f] = ht; fine[f + 1] = 253 - ((field.id[y * field.w + x] - 1) % 100); } if (ht > coarse[c]) coarse[c] = ht;
  }
  /** the occluder a light stands on or hangs from: the nearest within 8 px that does not rise over it (a campfire's ring of stones). 254 = none */
  const ownId = (x, y, z) => { let best = 254, bh = 1e9; for (let k = 0; k < occluders.length; k++) { const o = occluders[k]; if (x < o.x - 8 || y < o.y - 8 || x > o.x + o.w + 8 || y > o.y + o.h + 8 || (o.height > z + 8 && (o.w > 40 || o.h > 24))) continue; const d = Math.max(0, o.x - x, x - o.x - o.w) + Math.max(0, o.y - y, y - o.y - o.h), q = d * 1000 + o.height; if (q >= bh) continue; bh = q; best = 1 + ((o.gid ?? k) % 253); } return best; };
  return { ownId, fine, coarse, fw, fh, cw, ch };
}

const pairTex = (gl, b) => { const r0 = new Uint8Array(b.w * b.h * 4), r1 = new Uint8Array(b.w * b.h * 4); packRect(b, 0, 0, b.w, b.h, r0, r1, true); return [texture(gl, 'RGBA8', b.w, b.h, r0), texture(gl, 'RGBA8', b.w, b.h, r1)]; };

/** GPU side of a room. P = Painted: floor, floorAlt {cut, ash, bloom}, occluders, occluderField {w, h, height, id}, dapple, dappleRects | dappleMap */
export function uploadRoom(gl, P) {
  const F = P.floor, [f0, f1] = pairTex(gl, F), all = [f0, f1], alt = { cut: null, ash: null, bloom: null };
  for (const k of ['cut', 'ash', 'bloom']) {
    const b = P.floorAlt && P.floorAlt[k]; if (!b) { alt[k] = [f0, f1]; continue; } // a missing alternate is the base floor
    if (b.w !== F.w || b.h !== F.h) throw new Error(`floorAlt.${k} is ${b.w}x${b.h}, the floor is ${F.w}x${F.h}`);
    alt[k] = pairTex(gl, b); all.push(...alt[k]);
  }
  const occ = occupancy(F.w, F.h, P.occluders || [], P.occluderField);
  const fine = texture(gl, 'RG8', occ.fw, occ.fh, occ.fine), coarse = texture(gl, 'R8', occ.cw, occ.ch, occ.coarse);
  const dm = P.dapple || dappleMask(1), cov = dappleCoverage(F.w, F.h, P);
  const dmask = texture(gl, 'R8', dm.w, dm.h, dm.data, 'NEAREST', dm.tile === false ? 'CLAMP_TO_EDGE' : 'REPEAT'), dcov = texture(gl, 'R8', cov.w, cov.h, cov.data, 'LINEAR');
  let hasDapple = false; for (let i = 0; i < cov.data.length; i++) if (cov.data[i]) { hasDapple = true; break; }
  all.push(fine, coarse, dmask, dcov);
  return {
    painted: P, w: F.w, h: F.h, f0, f1, alt, fine, coarse, occ, dmask, dcov, hasDapple, dappleMean: meanCover(dm),
    /** doors opened, props broken: rebuild the shadow grid in place */
    setOccluders(list) { const o = occupancy(F.w, F.h, list, P.occluderField); fine.update(o.fine); coarse.update(o.coarse); this.occ = o; },
    /** repaint a rect of the floor from the Buf (scorch, casings) */
    updateFloor(x, y, w, h) { const r0 = new Uint8Array(w * h * 4), r1 = new Uint8Array(w * h * 4); packRect(F, x, y, w, h, r0, r1, true); for (const [t, d] of [[f0, r0], [f1, r1]]) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); } },
    free() { for (const t of all) t.free(); },
  };
}
/** share of the mask that is leaf: what an actor gets instead of a speckle (bodies are lit at their feet, with one value) */
function meanCover(m) { let n = 0; for (let i = 0; i < m.data.length; i++) if (m.data[i]) n++; return n / m.data.length; }
