// Camera: stepped at 60 Hz, drawn between steps. Top-left of the view in world px, float; the renderer carries the fraction as device pixels.
// Dead zone 8 px, aim look-ahead 28 px, clamp to the room (a room smaller than the view is centred), authored pulls, a kick and a shake on top.
// The shake and the kick are whole pixels: they move the picture, never smear it. Both may show up to 8 px past a room's edge: the renderer mirrors the finished picture there (post.js).
// Lock: she is drawn on whole pixels, the camera on device pixels. While the camera goes with her, that difference would be a wobble of her on the screen, so the camera takes on her rounding
// (lx, ly = how much, 0..1, by how far its speed is hers). Standing still or held by the room's edge it does not.
import { clamp } from '../core/math.js';


export const CAM = { dead: 8, look: 28, lookRate: 0.06, follow: 0.12, pullRate: 0.05, kickDecay: 0.72, shake: 6, every: 3, lock: 0.15, eye: 18 };

export function createCamera(seed = 1) {
  let s = seed >>> 0 || 1; const rnd = () => ((s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0) / 4294967296) * 2 - 1; // look only: never part of the sim's stream
  const C = {
    x: 0, y: 0, px: 0, py: 0, fx: 0, fy: 0, lx: 0, ly: 0, kx: 0, ky: 0, sx: 0, sy: 0, st: 0, tr: 0, gx: 0, gy: 0, vw: 480, vh: 270, w: 480, h: 270, pull: null, out: { x: 0, y: 0 }, /** the same without kick and shake: what the mouse points at does not jump with the picture */ still: { x: 0, y: 0 },
    /** new room or a resize: no glide */
    bounds(w, h, vw, vh) { C.w = w; C.h = h; C.vw = vw; C.vh = vh; },
    snap(x, y) { C.fx = x; C.fy = y - CAM.eye; C.lx = C.ly = 0; C.kx = C.ky = C.sx = C.sy = C.gx = C.gy = C.tr = 0; place(); C.px = C.x; C.py = C.y; },
    /** glide to a point and hold there (vignettes, boss entrances); null returns to the player */
    look(p) { C.pull = p; },
    /** one fixed step. who {x, y} feet; aim {x, y} world or null; fx {trauma, kickX, kickY} from the sim; her = the body to go with (x, y, px, py) */
    step(who, aim, fx, calm, her = null) {
      C.px = C.x; C.py = C.y;
      let gx = who.x, gy = who.y - CAM.eye;
      if (C.pull) { const k = C.pull.rate || CAM.pullRate; C.fx += (C.pull.x - C.fx) * k; C.fy += (C.pull.y - C.fy) * k; C.lx *= 0.9; C.ly *= 0.9; }
      else {
        const dx = gx - C.fx, dy = gy - C.fy, over = (d) => (d > CAM.dead ? d - CAM.dead : d < -CAM.dead ? d + CAM.dead : 0); C.fx += over(dx) * CAM.follow * 1.6; C.fy += over(dy) * CAM.follow * 1.6;
        C.fx += dx * 0.012; C.fy += dy * 0.012; // the dead zone closes slowly when she stands still
        let tx = 0, ty = 0; if (aim && !calm) { const ax = aim.x - who.x, ay = aim.y - gy, l = Math.sqrt(ax * ax + ay * ay) || 1, k = Math.min(1, l / 150) * CAM.look; tx = (ax / l) * k; ty = (ay / l) * k; }
        C.lx += (tx - C.lx) * CAM.lookRate; C.ly += (ty - C.ly) * CAM.lookRate;
      }
      if (fx) {
        if (fx.kickX || fx.kickY) { C.kx = fx.kickX; C.ky = fx.kickY; } else { C.kx *= CAM.kickDecay; C.ky *= CAM.kickDecay; }
        const t = fx.trauma || 0, a = t * t * CAM.shake; if (t > C.tr || ++C.st >= CAM.every) { C.st = 0; const w = rnd() * Math.PI; C.sx = a > 0.2 ? Math.floor(Math.cos(w) * a + 0.5 + rnd() * 0.5) : 0; C.sy = a > 0.2 ? Math.floor(Math.sin(w) * a * 0.8 + 0.5 + rnd() * 0.5) : 0; } C.tr = t; // a new place three ticks apart, at once when a blow lands; the parts of a pixel are dithered, so a small shake is a rare pixel and not none
      }
      place(); C.gx = lock(C.gx, C.x - C.px, her ? her.x - her.px : 0, her); C.gy = lock(C.gy, C.y - C.py, her ? her.y - her.py : 0, her);
    },
    /** the view's top-left for this frame (reused object). her = where she stands between two ticks, unrounded, or null */
    at(alpha, shake = 1, her = null) {
      let x = C.px + (C.x - C.px) * alpha, y = C.py + (C.y - C.py) * alpha; if (her) { if (C.w > C.vw) x = clamp(x + (Math.round(her.x) - her.x) * C.gx, 0, C.w - C.vw); if (C.h > C.vh) y = clamp(y + (Math.round(her.y) - her.y) * C.gy, 0, C.h - C.vh); }
      C.still.x = tidy(x); C.still.y = tidy(y); C.out.x = C.still.x + Math.round(C.kx * shake) + Math.round(C.sx * shake); C.out.y = C.still.y + Math.round(C.ky * shake) + Math.round(C.sy * shake); return C.out;
    },
  };
  const tidy = (v) => Math.round(v * 1024) / 1024 + 1 / 4096; // a fraction that stands still must not flicker over a device pixel's edge
  const lock = (g, v, hv, her) => (!her || C.pull ? g * 0.9 : Math.abs(hv) < 0.05 ? g : g + (clamp(v / hv, 0, 1) - g) * CAM.lock);
  function place() {
    const x = C.fx + C.lx - C.vw / 2, y = C.fy + C.ly - C.vh / 2;
    C.x = C.w <= C.vw ? (C.w - C.vw) / 2 : clamp(x, 0, C.w - C.vw); C.y = C.h <= C.vh ? (C.h - C.vh) / 2 : clamp(y, 0, C.h - C.vh);
  }
  return C;
}
