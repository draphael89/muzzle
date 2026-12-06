// Bram the Badger Pioneer: the module the game and the art tools read.
// facing 0..7 = S SE E NE N NW W SW. Views 0..4 are drawn; 5..7 mirror 3, 2, 1 (the weapons change paws in the mirror: accepted).
// hold is in sim TICKS (60 per second), never milliseconds.
// frame(clip, cel, facing, aim) -> layers back to front. aim = screen degrees (0 east, 90 south), snapped to AIMS steps; leave it out
// and he aims where the view faces. The gun arm is its own layer: behind the body when he aims up the screen, over it otherwise. In a
// swing the cleaver arm and its smear are layers too, drawn for the same aim, so the blow goes exactly where the sim's arc goes.
// A west-side swing is the true mirror of its east-side one (a chop down stays a chop down; it used to turn the same way round on
// screen, which made it a chop UP behind his head when he faced west). The sim's arc has no direction, so either is honest.
// The swing arm goes behind the body when the blade points up the screen; a cel may say otherwise (`swing.layer: 'back' | 'front'`).
// kick = 0..3: how far the gun is thrown back along the aim by its recoil, in px.
import { K, P } from './kit.js';
import { VIEWS, AIM } from './pose.js';
import { clips, DATA } from './clips.js';
import { drawBody, drawGunArm, drawSwing } from './figure.js';
import { CLASS, classTable } from '../parts.js';

export const id = 'bram';
export const kit = K;
export const AIMS = 32;
export { clips };
/** part ids a renderer may want: the smear is light, not a lit surface */
export const PARTS = P;
/** part -> surface class for the renderer: a body, with the cleaver and the gun as metal and the smear shown as painted */
export const classes = classTable({ [P.blade]: CLASS.METAL, [P.gun]: CLASS.METAL, [P.smear]: CLASS.UNLIT }, CLASS.ACTOR);

const cache = new Map();
const snap = (deg) => (((Math.round((deg / 360) * AIMS) % AIMS) + AIMS) % AIMS) * (360 / AIMS);
const away = (deg) => { const d = ((deg % 360) + 360) % 360; return d > 180 && d < 360; };
const pose = (clip, cel, facing) => { const mirror = facing > 4, v = VIEWS[mirror ? 8 - facing : facing]; return { mirror, v, p: DATA[clip][v][cel] }; };
const aimOf = (aim, mirror, v) => snap(aim === null ? (mirror ? 180 - AIM[v] : AIM[v]) : aim);
/** the facing 0..7 whose 45 degree slice holds an aim */
export const facingOf = (deg) => [2, 1, 0, 7, 6, 5, 4, 3][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

function build(clip, cel, facing, deg, kick) {
  const { mirror, v, p } = pose(clip, cel, facing), local = mirror ? (540 - deg) % 360 : deg, back = [], front = [], flip = (b) => (mirror ? b.mirror() : b), fx = (q) => (mirror ? [-q[0], q[1]] : q);
  const sockets = { head: fx([p.head[0], p.head[1] - 5]), feet: p.legs.map((l) => fx(l.a ? l.a : [l.x, l.y - 1])), tip: p.armC ? fx(p.armC.p[2]) : null, muzzle: null };
  if (p.gun) { const r = (local * Math.PI) / 180, k = [Math.round(-kick * Math.cos(r)), Math.round(-kick * Math.sin(r))], g = drawGunArm(kick ? { sh: p.gun.sh, pv: [p.gun.pv[0] + k[0], p.gun.pv[1] + k[1]] } : p.gun, local); (away(local) ? back : front).push(g.buf); sockets.muzzle = fx(g.muzzle); }
  if (p.swing) { const s = drawSwing(p.swing, local); ((p.swing.layer ? p.swing.layer === 'back' : away(s.deg)) ? back : front).push(s.arm); if (s.smear) { s.smear.tag = 'smear'; front.push(s.smear); } sockets.tip = fx(s.tip); }
  return { layers: [...back, drawBody(p, v), ...front].map((b) => { const o = flip(b); if (b.tag) o.tag = b.tag; return o; }), sockets };
}
const get = (clip, cel, facing, aim, kick) => {
  const { mirror, v } = pose(clip, cel, facing), deg = aimOf(aim, mirror, v), k = kick > 0 ? Math.min(3, kick | 0) : 0, key = `${clip}:${cel}:${facing}:${deg}:${k}`;
  if (!cache.has(key)) cache.set(key, build(clip, cel, facing, deg, k)); return cache.get(key);
};
export const frame = (clip, cel, facing, aim = null, kick = 0) => get(clip, cel, facing, aim, kick).layers;
/** head, feet, the cleaver's point or paw (tip) and the muzzle, in local pixels */
export const sockets = (clip, cel, facing, aim = null, kick = 0) => get(clip, cel, facing, aim, kick).sockets;
