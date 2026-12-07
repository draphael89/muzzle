// The HUD: health as rosehips, powder as four paper cartridges that fill by thirds, the shove as a paw that goes dark while it rests.
// DOM-free. Draws into the shell's `ui` overlay (480x270, screen px, unlit). Icons are typed maps, baked to Bufs once.
// Colour law: scarf red is Bram's, so his health wears it. Nothing here may use danger or gold.
//   const hud = createHud();  D.onUi = (ui, scene) => hud.draw(ui, { hp, hpMax, ammo, ammoMax, shoveCd, shoveMax, tick });
import { Buf } from '../art/buf.js';
import { R } from '../art/palette.js';

const TONES = {
  R: ['scarf', 6], r: ['scarf', 4], d: ['scarf', 2], H: ['scarf', 7], j: ['hedge', 3], J: ['hedge', 1],
  x: ['soot', 2], X: ['soot', 4], k: ['soot', 0],
  P: ['paper', 7], p: ['paper', 5], q: ['paper', 2], G: ['brass', 6], g: ['brass', 4], b: ['brass', 2],
  W: ['blaze', 6], w: ['blaze', 4], m: ['mist', 4], F: ['fur', 4], f: ['fur', 2],
};
function icon(rows, swap = null) {
  const w = rows[0].length, b = new Buf(w, rows.length, 0, 0);
  rows.forEach((row, y) => { if (row.length !== w) throw new Error('hud map row ' + y + ' is ' + row.length + ' wide, not ' + w); for (let x = 0; x < w; x++) { let g = row[x]; if (g === '.') continue; if (swap && swap[g]) g = swap[g]; const t = TONES[g]; if (!t) throw new Error('hud tone "' + g + '"'); b.set(t[0], t[1], { n: 0, z: 0, em: 0, part: 0 }).px(x, y); } });
  return b;
}
/**
 * The silhouette grown by one pixel, 8 ways: the dark edge that holds an icon off the ground. It is stamped in the world's own ink (the
 * step 0 every ramp shares), not in soot's blacker black: an outside read of three opening views called the edge 'pure-black outlines'
 * on a world that has none. A thinner edge in each icon's own dark, with a cream paw, lost its blind pair: it sat better in the picture
 * and the reader would not ship it, because the paw and the cartridges faded on the Timberline's pale ground and the empty cartridges
 * on burnt ground.
 */
function edge(b) {
  const e = new Buf(b.w + 2, b.h + 2, 1, 1); e.set('soot', 0, { n: 0, z: 0, em: 0, part: 0 });
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.ramp[y * b.w + x]) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) e.px(x + i, y + j);
  return e;
}

// a rosehip from the briar: 7 x 8
const HIP = ['..j.j..', '..JjJ..', '.rRRrd.', 'rRHRrrd', 'rRRrrrd', 'rrrrrdd', '.rrrdd.', '..ddd..'];
const HIP_GONE = ['..x.x..', '...x...', '.xxxxx.', 'x.....x', 'x.....x', 'x.....x', '.x...x.', '..xxx..'];
const HIP_POP = ['..W.W..', '..WWW..', '.WWWWW.', 'WWWWWWW', 'WWWWWWW', 'WWWWWWW', '.WWWWW.', '..WWW..'];
// a paper cartridge, brass at the foot: 5 x 11. Rows from the top: crimp, six of paper, three of brass, the rim
const SHELL = ['.pPp.', 'pPPpq', 'pPPpq', 'pPPpq', 'pPPpq', 'pPPpq', 'pPPpq', 'GGGgb', 'gGGgb', 'gggbb', 'bbbbb'];
const EMPTY = { P: 'x', p: 'x', q: 'x', G: 'X', g: 'x', b: 'x' };
/** a cartridge with `n` thirds of powder in it: 0 a dark husk, 1 the brass lit, 2 half the paper, 3 whole */
function shell(n) {
  const lit = [11, 7, 4, 0][n]; // first lit row
  const rows = SHELL.map((row, y) => (y >= lit ? row : Array.from(row, (g) => (g === '.' ? '.' : EMPTY[g] || g)).join('')));
  if (n === 0) return icon(['.xxx.', 'x...x', 'x...x', 'x...x', 'x...x', 'x...x', 'x...x', 'xxxxx', 'x...x', 'x...x', 'xxxxx']);
  return icon(rows);
}
// the shoving paw: 7 x 7
const PAW = ['.W.W.W.', '.W.W.W.', '.......', '.WWWWW.', 'WWWWWWw', 'WWWWWww', '.wwwww.'];
const PAW_REST = { W: 'x', w: 'x' };

export function createHud() {
  const hip = icon(HIP), gone = icon(HIP_GONE), pop = icon(HIP_POP), hipEdge = edge(hip);
  const shells = [0, 1, 2, 3].map(shell), shellEdge = edge(icon(SHELL)), shellPop = icon(SHELL, { P: 'W', p: 'W', q: 'w', G: 'W', g: 'W', b: 'w' });
  const paw = icon(PAW), pawRest = icon(PAW, PAW_REST), pawEdge = edge(paw);
  const soot = R.soot, ink = R.bark;
  let hp = -1, ammo = -1, hpT = -999, ammoT = -999, ammoAt = 0, dryT = -999, readyT = -999, wasReady = true, hpFrom = 0; // hpFrom: health before the last loss
  return {
    /** a dry click: the cartridges shake for a moment */
    dry(tick) { dryT = tick; },
    reset() { hp = -1; ammo = -1; hpT = ammoT = dryT = readyT = -999; wasReady = true; hpFrom = 0; },
    draw(ui, s) {
      const t = s.tick | 0, hpMax = s.hpMax || 6, per = 3, nShell = Math.ceil((s.ammoMax || 12) / per);
      if (hp >= 0 && s.hp < hp) { hpT = t; hpFrom = hp; } hp = s.hp;
      if (ammo >= 0 && s.ammo !== ammo) { ammoT = t; ammoAt = Math.min(nShell - 1, Math.floor((Math.max(s.ammo, ammo) - 1) / per)); } ammo = s.ammo;
      const ready = !(s.shoveCd > 0); if (ready && !wasReady) readyT = t; wasReady = ready;
      // health
      const X = 7, Y = 6, lost = t - hpT;
      for (let i = 0; i < hpMax; i++) {
        const x = X + i * 9, jolt = lost < 3 && i >= hp && i < hpFrom ? 1 : 0; // a hip just lost drops a pixel for its first three ticks
        ui.set(ink, 0); ui.stamp(hipEdge, x, Y + jolt, false, ink);
        if (i < hp) ui.stamp(hip, x, Y);
        else if (i === hp && lost < 5) ui.stamp(pop, x, Y + jolt); // the hip just lost goes white for five ticks, then leaves its husk
        else ui.stamp(gone, x, Y + jolt);
      }
      // powder
      const SY = Y + 12, shake = t - dryT < 8 ? ((t - dryT) & 2 ? 1 : -1) : 0, gain = t - ammoT;
      for (let i = 0; i < nShell; i++) {
        const n = Math.max(0, Math.min(per, s.ammo - i * per)), x = X + i * 8 + shake, y = SY - (i === ammoAt && gain < 4 ? 1 : 0);
        ui.set(ink, 0); ui.stamp(shellEdge, x, y, false, ink);
        if (i === ammoAt && gain < 3 && n > 0) ui.stamp(shellPop, x, y); else ui.stamp(shells[n], x, y);
      }
      // the shove: a paw that rests dark and fills from the left as the cooldown runs out
      const PX = X + nShell * 8 + 4, PY = SY + 3, max = s.shoveMax || 270, done = ready ? 1 : 1 - s.shoveCd / max;
      ui.set(ink, 0); ui.stamp(pawEdge, PX, PY, false, ink);
      ui.stamp(ready ? paw : pawRest, PX, PY);
      if (!ready) { const w = Math.floor(done * 7); ui.set(soot, 0).rect(PX - 1, PY + 8, 9, 3); ui.set('soot', 4).hline(PX, PX + 6, PY + 9); if (w > 0) ui.set('blaze', 4).hline(PX, PX + w - 1, PY + 9); }
      else if (t - readyT < 6) { ui.set('blaze', 6); ui.frame(PX - 2, PY - 2, 11, 11); }
    },
  };
}
