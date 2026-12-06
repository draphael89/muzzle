// Clip data: holds (ticks at 60 Hz) and, per cel, whole-pixel offsets per part, written in the facing's own frame
// (f = along the facing, s = to the instrument's left, u = up) and turned into screen px by each view's integer fwd / side vectors.
// Every number here is typed by hand; nothing is interpolated. Each view may override a cel (views/*.js `fix`).
const cels = (...h) => h.map((hold) => ({ hold }));
export const CLIPS = {
  idle: { loop: true, cels: cels(10, 10, 10, 10) },
  walk: { loop: true, cels: cels(5, 5, 5, 5, 5, 5) },
  plant: { loop: false, cels: cels(4, 4, 4) },
  aim: { loop: false, cels: cels(10, 10, 10, 9) },
  fire: { loop: false, cels: cels(2, 3, 6) },
  rest: { loop: true, cels: cels(25, 25) },
  hurt: { loop: false, cels: cels(3, 7) },
  stun: { loop: true, cels: cels(8, 8) },
  die: { loop: false, holdLast: true, cels: cels(6, 4, 4, 4, 5, 5) },
};

// ---- the clips in words, then in numbers ------------------------------------------------------------------------------------------
// hub: [f, s, u] moves plate, collar, hips and head together. head: extra on the housing and barrel. barrel: extra on the barrel only.
// out: feet pushed out along each leg's own radial (px). legs.<role>: { foot: [f, s, u], knee: [f, s, u] } extra per leg.
// tag: map, tagOff: screen px. bob: swing px (screen x). knees follow half of what the hub and the foot do, rounded toward zero.

// idle: c0 at rest. c1 the body settles 1 on its knees, tag still. c2 still low, the collar turns: the barrel looks 1 to its left,
// the tag starts to swing. c3 the body comes back up, the barrel back, the tag swings the other way and the bob catches up.
const IDLE = [
  {},
  { hub: [0, 0, -1] },
  { hub: [0, 0, -1], barrel: [0, 1, 0], tag: 'swing', bob: 1 },
  { barrel: [0, 0, 0], tag: 'swingB', bob: -1 },
];

// walk: a three-beat tripod gait, one leg in the air per cel. A planted foot slides back 4 px a cel (the body moves 0.8 px a tick,
// 5 ticks a cel), so it stays put in the world. The lifted leg swings 4 px a cel forward of that, high on its first cel and higher
// on its second, and lands 6 px ahead of its rest place. The body sinks 2 over the planted pair on each lift and comes back up;
// the head is rigid on its collar and rides with it; the tag and the bob trail the whole way.
// Diagonal views move along [1, +-1]: their planted slide is 3 px on each axis a cel (4.2 px, against the body's 4), so a planted foot
// drifts at most about 1.2 px in the world over a cycle (check.mjs measures it).
const GAIT = [[-2, 3], [2, 4], [6, 0], [2, 0], [-2, 0], [-6, 0]]; // [f, u] by cel since lift-off
const GAIT_DIAG = [[-1, 3], [2, 4], [5, 0], [2, 0], [-1, 0], [-4, 0]];
const LIFT = { rear: 0, right: 2, left: 4 };
const walk = (G) => [0, 1, 2, 3, 4, 5].map((c) => {
  const legs = {};
  for (const [role, l0] of Object.entries(LIFT)) { const [f, u] = G[(c - l0 + 6) % 6]; legs[role] = { foot: [f, 0, u], knee: [u ? 1 : 0, 0, u ? 2 : 0] }; }
  return { hub: [0, 0, c % 2 ? 0 : -2], legs, tag: c < 2 || c > 3 ? 'swingB' : 'back', bob: c % 2 ? -1 : 1 };
});
const WALK = walk(GAIT), WALK_DIAG = walk(GAIT_DIAG);
export { GAIT, GAIT_DIAG, LIFT };

// plant: c0 the feet lift and reach out, the body rises 1 (the breath before the stab). c1 the feet stab down further out and the body
// drops 2. c2 the body drops to 4 down, the head arrives a cel late, the feet at their widest. The silhouette widens every cel.
const PLANT = [
  { hub: [0, 0, 1], out: 2, all: { foot: [0, 0, 2] }, tag: 'swing' },
  { hub: [0, 0, -2], out: 3, head: [0, 0, 1], tag: 'swingB' },
  { hub: [0, 0, -3], out: 4, tag: 'hang' },
];
const STANCE = { hub: [0, 0, -3], out: 4 };

// aim: anticipation AWAY from the target. The head draws back and rises off its collar on the spindle a little more each cel, the draw
// tube runs out on cel 1, the lens warms on cel 2 and is hot on cel 3. The tag swings forward as the head goes back.
const AIM = [
  { ...STANCE, head: [-1, 0, 2] },
  { ...STANCE, head: [-2, 0, 4], ext: true, tag: 'swing' },
  { ...STANCE, head: [-3, 0, 6], ext: true, lens: 'warm', tag: 'swing' },
  { ...STANCE, out: 5, hub: [0, 0, -4], head: [-3, 0, 8], ext: true, lens: 'hot', tag: 'swingB' },
];

// fire: c0 one huge jump: the head is already forward 4 and down on its collar, no in-between. c1 recoil: thrown back 3 and up, the hub
// shoved back 2, the near front foot skids. c2 settle into the stance with the tag still flying.
const FIRE = [
  { ...STANCE, hub: [1, 0, -3], head: [4, 0, -1], tag: 'swingB' },
  { ...STANCE, hub: [-2, 0, -2], head: [-3, 0, 2], ext: true, tag: 'swing', bob: 2 },
  { ...STANCE, head: [0, 0, 0], tag: 'hang', bob: -1 },
];

// rest: spent. The body slumps 5 down on slack knees, the head sinks into its collar and noses down, the lens has no glint.
// c1 only the hanging things move: the tag drifts, the bob settles. Nothing else happens, on purpose.
const REST = [
  { hub: [0, 0, -5], out: 6, head: [1, 0, -1], barrel: [0, 0, -1], lens: 'dead', tag: 'swing', bob: 1 },
  { hub: [0, 0, -5], out: 6, head: [1, 0, -1], barrel: [0, 0, -1], lens: 'dead', tag: 'hang', bob: 0 },
];

// hurt: snaps away from the blow (taken from the front): c0 the whole body thrown back 3 and lifted, the housing knocked askew and back,
// one front foot kicked off the ground. c1 the body lands 2 back and low, head still askew, the kicked leg down wide.
// It never looks like aim: aim is tall, level and still; hurt is low, tilted and off balance.
const HURT = [
  { hub: [-3, 0, 1], head: [-2, 1, -1], askew: true, legs: { right: { foot: [-1, 0, 4], knee: [0, 0, 3] }, rear: { foot: [-2, 0, 0] } }, tag: 'swing', bob: 3 },
  { hub: [-2, 0, -3], out: 2, head: [-1, 1, -1], askew: true, legs: { right: { foot: [-3, 1, 0] } }, tag: 'swingB', bob: -2 },
];

// stun: head askew and wobbling, the left knee buckled. c0 head tipped 2 to the left; c1 tipped back 1 and down 1.
const STUN = [
  { hub: [0, 0, -3], out: 2, head: [0, 2, 0], askew: true, legs: { left: { foot: [1, -2, 0], knee: [2, -1, -4] } }, tag: 'swing', bob: 2, lens: 'dead' },
  { hub: [0, 0, -4], out: 2, head: [0, -1, -1], askew: true, legs: { left: { foot: [1, -2, 0], knee: [2, -1, -5] } }, tag: 'swingB', bob: -2, lens: 'dead' },
];

export const TABLE = { idle: IDLE, walk: WALK, plant: PLANT, aim: AIM, fire: FIRE, rest: REST, hurt: HURT, stun: STUN };

// ---- resolving a cel into a pose ------------------------------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const half = (q) => [Math.trunc(q[0] / 2), Math.trunc(q[1] / 2)];
/** facing-frame offset [f, s, u] -> screen px, through the view's whole-pixel fwd and side vectors */
export const scr = (v, [f = 0, s = 0, u = 0] = []) => [f * v.fwd[0] + s * v.side[0], f * v.fwd[1] + s * v.side[1] - u];

function base(v) {
  return {
    view: v.view, housing: 'rest', barrelMap: v.view, barrelBack: v.view === 'NE', lens: 'rest',
    plate: v.plate, collar: v.collar, head: v.head, barrel: v.barrel, tag: v.tag, tagMap: v.tagMap, tagFront: v.tagFront,
    bob: v.bob, bobLen: 3, bobSwing: 0, bobFront: v.bobFront,
    legs: v.legs.map((l) => ({ ...l })),
  };
}
export function celPose(v, clip, cel) {
  const p = base(v);
  if (clip === 'die') return diePose(v, p, cel);
  const tab = clip === 'walk' && v.fwd[0] && v.fwd[1] ? WALK_DIAG : TABLE[clip];
  const spec = { ...(tab?.[cel] ?? {}), ...(v.fix?.[clip]?.[cel] ?? {}) };
  const hub = scr(v, spec.hub), head = add(hub, scr(v, spec.head));
  p.plate = add(p.plate, hub); p.collar = add(p.collar, hub); p.head = add(p.head, head); p.bob = add(p.bob, hub);
  p.tag = add(add(p.tag, head), spec.tagOff ?? [0, 0]); if (spec.tag) p.tagMap = spec.tag === 'back' ? v.tagMap : spec.tag;
  p.barrel = add(p.barrel, scr(v, spec.barrel));
  if (spec.ext) p.barrelMap = v.view + '_ext';
  if (spec.askew) { p.housing = 'askew'; if (v.view === 'E') { p.barrelMap = 'E_up'; p.barrel = add(p.barrel, [0, 1]); } else if (v.view === 'S' || v.view === 'N') p.barrel = add(p.barrel, [1, 0]); else p.barrel = add(p.barrel, [1, 1]); }
  if (spec.lens) p.lens = spec.lens;
  p.bobSwing = spec.bob ?? 0;
  for (const l of p.legs) {
    const ex = spec.legs?.[l.role] ?? {}, all = spec.all ?? {}, out = spec.out ?? 0;
    const foot = add(add(add(l.foot, scr(v, ex.foot)), scr(v, all.foot)), [l.rad[0] * out, Math.trunc((l.rad[1] * out) / 2)]);
    const fd = [foot[0] - l.foot[0], foot[1] - l.foot[1]];
    l.hip = add(l.hip, hub);
    l.knee = add(add(add(l.knee, half(add(hub, fd))), scr(v, ex.knee)), [0, 0]);
    l.foot = foot;
  }
  return p;
}

// die: c0 (6) the held pose: struck, stiff, lifted 1, housing askew. c1 (4) it comes apart: the housing jumps up off its collar, the legs
// burst outward, a spring pops out of the plate and a page flies out of the housing. c2 (4) the housing is falling, the plate drops,
// the legs topple outward on their own, the spring at the top of its arc, the page higher. c3 (4) the housing lands on its side, the
// legs lie on the ground, the spring lands, the page flutters. c4 (5) the housing bounces 1, the legs break into short pieces, the
// page nearly down. c5 (5, held) only the housing is left on its side on the ground, dead lens, tag still on it.
function diePose(v, p, cel) {
  const S = (q) => scr(v, q), g = (x, y) => [x, y];
  const legsAt = (fn) => p.legs.map((l) => ({ ...l, ...fn(l) }));
  const pieces = [];
  p.lens = 'dead'; p.noSpindle = true;
  if (cel === 0) {
    const hub = S([-1, 0, 1]);
    p.plate = add(p.plate, hub); p.collar = add(p.collar, hub); p.head = add(p.head, add(hub, S([-1, 1, 0]))); p.bob = add(p.bob, hub); p.tag = add(p.tag, hub);
    p.housing = 'askew'; if (v.view === 'E') { p.barrelMap = 'E_up'; p.barrel = add(p.barrel, [0, 1]); } else p.barrel = add(p.barrel, [1, 0]);
    p.legs = legsAt((l) => ({ hip: add(l.hip, hub), knee: add(add(l.knee, hub), [l.rad[0], 0]), foot: add(l.foot, [l.rad[0] * 2, l.rad[1] * 2]) }));
    p.tagMap = 'swing'; p.bobSwing = 2;
  } else if (cel === 1) {
    const hub = [0, 6];
    p.plate = add(p.plate, hub); p.collar = add(p.collar, hub); p.bob = null;
    p.head = add(p.head, add([0, 4], S([-1, 1, 0]))); p.housing = 'askew'; p.barrel = add(p.barrel, [1, 0]); if (v.view === 'E') { p.barrelMap = 'E_up'; p.barrel = add(p.barrel, [-1, 1]); }
    p.tag = add(p.tag, add([0, 4], S([-1, 1, 0]))); p.tagMap = 'swingB';
    p.legs = legsAt((l) => ({ hip: add(add(l.hip, hub), [l.rad[0], 0]), knee: add(l.knee, [l.rad[0] * 4, 4]), foot: add(l.foot, [l.rad[0] * 5, Math.trunc(l.rad[1] * 3 / 2)]) }));
    pieces.push({ map: 'spring', at: add(p.plate, [6, -5]) }, { map: 'page', at: add(p.head, [-4, -13]) });
  } else if (cel === 2) {
    const hub = [0, 14];
    p.plate = add(p.plate, hub); p.collar = add(p.collar, hub); p.bob = null;
    p.head = add(p.head, add([0, 12], S([-2, 2, 0]))); p.housing = 'askew'; p.barrelMap = v.view === 'E' ? 'E_up' : v.view; p.barrel = add(p.barrel, v.view === 'E' ? [-1, 1] : [1, 0]);
    p.tag = add(p.tag, add([0, 12], S([-2, 2, 0]))); p.tagMap = 'swing';
    p.legs = legsAt((l) => ({ hip: add(add(l.hip, hub), [l.rad[0] * 3, 0]), knee: add(l.knee, [l.rad[0] * 8, 9]), foot: add(l.foot, [l.rad[0] * 8, Math.trunc(l.rad[1] * 3 / 2)]) }));
    pieces.push({ map: 'spring', at: [9, -24] }, { map: 'pageTilt', at: add(v.head, [-7, -12]) });
  } else if (cel === 3) {
    p.collar = null; p.bob = null; p.tag = null; p.plate = [0, -3];
    p.head = [S([-3, 3, 0])[0], -9]; p.housing = 'askew'; p.barrelMap = v.view === 'E' ? 'E_up' : v.view; p.barrel = add(p.barrel, v.view === 'E' ? [-1, 1] : [1, 0]);
    p.legs = legsAt((l) => ({ hip: g(l.rad[0] * 4, -2 + l.rad[1]), knee: g(l.rad[0] * 10, -2 + l.rad[1]), foot: g(l.rad[0] * 15, -1 + l.rad[1] * 2), bare: true }));
    pieces.push({ map: 'springLo', at: [10, -2] }, { map: 'pageTilt', at: [-8, -14] });
  } else if (cel === 4) {
    p.plate = null; p.collar = null; p.bob = null; p.barrelMap = null; p.tag = null;
    p.head = [v.view === 'N' || v.view === 'NE' ? 2 : -2, -1]; p.housing = 'fallen'; p.housingMirror = v.view === 'N' || v.view === 'NE';
    p.legs = legsAt((l) => ({ hip: g(l.rad[0] * 9, -2 + l.rad[1]), knee: g(l.rad[0] * 12, -2 + l.rad[1]), foot: g(l.rad[0] * 15, -1 + l.rad[1] * 2), bare: true, shoe: null }));
    pieces.push({ map: 'pageFlat', at: [-10, -6] }, { map: 'plate', at: [0, -2], back: true });
  } else {
    p.plate = null; p.collar = null; p.bob = null; p.barrelMap = null; p.tag = null; p.legs = [];
    p.head = [v.view === 'N' || v.view === 'NE' ? 1 : -1, -2]; p.housing = 'fallen'; p.housingMirror = v.view === 'N' || v.view === 'NE';
  }
  p.pieces = pieces;
  p.headAt = [p.head[0], p.head[1] - (p.housing === 'fallen' ? 7 : 9)];
  if (!p.barrelMap) p.lensAt = add(p.head, p.housingMirror ? [-7, -3] : [7, -3]);
  return p;
}
