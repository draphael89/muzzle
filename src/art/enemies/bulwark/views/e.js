// The Bulwark facing E (profile): the whole boar behind a shield seen edge-on, a thin bar held out in front with its rivet heads proud.
// The near (right) arm reaches out and grips the bar; the far arm is through the straps behind it. Forward is +x.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
/** flick = the ear swung back flat; flat = the ear pinned down along the neck (the top of the plant) */
export const HEADS = {
  flick: rows(HEAD.E, { 0: '.................', 1: 'Hh...............', 2: 'kNhhHHH..........' }),
  flat: rows(HEAD.E, { 0: '.................', 1: '.................', 2: 'HNhhHHH..........', 3: 'hkhhHHHHHH.......' }),
};
export const HELMS = { askew: { ax: 3, ay: 2, m: ['.BBb....', 'BBBbbb..', '..bbbbbb'] } };

const F0 = { far: true, hip: [-5, -10], kn: [-3, -6], x: -5, y: 0 }, N0 = { hip: [0, -10], kn: [2, -6], x: 0, y: 0 };
const NEAR = { p: [[1, -21], [4, -16], [8, -16]], hand: 'side', z: 'armFront', grip: true }, FAR = { far: true, p: [[-1, -21], [3, -17], [8, -18]], hand: 'none', grip: true };
export const STAND = {
  torso: [-2, -24], head: [4, -23], helm: [5, -30], tail: [-10, -15],
  legs: [F0, N0], arms: [FAR, NEAR],
  shield: { at: [8, -25], st: { map: "EDGE" } },
};
const EDGE = (o = {}) => ({ map: 'EDGE', ...o });
const arm = (sh, el, ha, o = {}) => ({ p: [sh, el, ha], ...o });
const near = (sh, el, ha, o = {}) => arm(sh, el, ha, { hand: 'side', z: 'armFront', ...o });

export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [0, IDLE.sh[i]], hv: IDLE.hv[i] }));

// the near leg lands on cel 0, the far one on cel 3; a planted trotter slides back (-x) 3 px a cel; the bar rocks fore and aft
export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph); return { ...step(l, a, u, b), kn: [l.kn[0] + a + (u ? 1 : 0), l.kn[1] + b + u], pl: u === 0 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [WALK.rock[i][1] > 0 ? 1 : 0, WALK.sh[i]], st: EDGE({ shear: WALK.rock[i] }), legs: [leg(F0, 3), leg(N0, 0)] });
});

const WIDE = (hy = -8) => [{ ...F0, hip: [-5, hy], kn: [-6, hy + 4], x: -8 }, { ...N0, hip: [0, hy], kn: [3, hy + 4], x: 2 }];
const TOP = { map: 'FACE_TOP' };
export const plant = [
  // the gather: back on his hind trotters, set wide; the body sinks 2; the bar dips to the ground
  at(STAND, { body: [-1, 2], head: [-1, 1], sh: [0, 5], legs: WIDE(-8) }),
  // the heave: the bar up in front of his chest, both arms bent under it, the body rising
  at(STAND, { body: [-1, 0], sh: [-1, -5], st: EDGE({ shear: [9, -1] }), legs: WIDE(-10),
    arms: [FAR, near([0, -21], [3, -18], [7, -21])] }),
  // over his head, tipped back flat: the face seen from above, the rim burning along its far edge
  at(STAND, { body: [-1, -2], head: [-1, -1], sh: [-17, -21], st: TOP, hot: true, legs: WIDE(-12),
    arms: [arm([-2, -23], [-5, -30], [-3, -38], { far: true, hand: 'side' }), near([0, -23], [5, -30], [3, -38])] }),
  // held at the top a pixel higher; the ear pinned, the helmet thrown back
  at(STAND, { body: [-1, -3], head: [-1, -1], helm: [-1, -1], hv: 'flat', sh: [-17, -23], st: TOP, hot: true, legs: WIDE(-13),
    arms: [arm([-2, -24], [-5, -32], [-3, -40], { far: true, hand: 'side' }), near([0, -24], [5, -32], [3, -40])] }),
];

const CROUCH = (hy) => [{ ...F0, hip: [-5, hy], kn: [-7, hy + 3], x: -8 }, { ...N0, hip: [1, hy], kn: [5, hy + 2], x: 4 }];
export const slam = [
  // coming down edge first, its top tipped forward; the body thrown forward and down after it
  at(STAND, { body: [2, 2], head: [2, 1], helm: [0, -2], sh: [4, -3], st: EDGE({ shear: [2, 1] }), legs: CROUCH(-8),
    arms: [FAR, near([3, -20], [8, -23], [12, -26])] }),
  // the impact: buried ahead of him, leaning into the blow; the body crouched lowest; the helmet bounced up
  at(STAND, { body: [3, 5], head: [2, 2], helm: [0, -2], sh: [4, 9], st: EDGE({ bury: 3, shear: [6, 1] }), legs: CROUCH(-5), ground: [[-11, 1, 0], [10, 16, -1]],
    arms: [FAR, near([4, -17], [8, -15], [11, -17])] }),
  // held, buried; the recoil: the body up 2, the helmet landing
  at(STAND, { body: [2, 3], head: [1, 1], sh: [4, 9], st: EDGE({ bury: 3, shear: [6, 1] }), legs: CROUCH(-7), ground: [[-11, 1, 0], [10, 16, -1]],
    arms: [FAR, near([3, -18], [7, -16], [11, -17])] }),
];

export const rest = [
  // slumped over the grounded bar, its top tipped back toward him, forearm hung over it, snout down
  at(STAND, { body: [1, 3], head: [2, 3], sh: [-1, 6], st: EDGE({ shear: [6, -1] }), legs: [{ ...F0, hip: [-5, -8] }, { ...N0, hip: [0, -8] }],
    arms: [FAR, near([2, -18], [5, -17], [8, -21])] }),
  // drawing in: the shoulders up 2, the head up
  at(STAND, { body: [1, 1], head: [1, 0], sh: [-1, 6], st: EDGE({ shear: [6, -1] }), legs: [{ ...F0, hip: [-5, -9] }, { ...N0, hip: [0, -9] }],
    arms: [FAR, near([2, -20], [5, -18], [8, -21])] }),
];

export const hurt = [
  // the flash: thrown 2 back off the blow
  at(STAND, { body: [-2, 0], head: [-1, 0], sh: [-1, 0] }),
  // knocked back a step: leaning back 3, the bar left forward and tipped, the near trotter up, the helmet crooked
  at(STAND, { body: [-3, -1], head: [-2, -1], lv: 'askew', helm: [-1, 0], sh: [1, 1], st: EDGE({ shear: [6, 1] }),
    legs: [F0, { ...N0, kn: [3, -8], x: 3, y: -3, hip: [0, -11] }], arms: [FAR, near([-2, -22], [1, -18], [7, -18])] }),
];

export const stun = [
  at(STAND, { body: [0, 1], head: [-1, 2], helm: [1, 0], sh: [0, 6], st: EDGE({ shear: [4, 1], bury: 1 }),
    arms: [FAR, near([1, -20], [3, -15], [7, -13])] }),
  at(STAND, { body: [0, 1], head: [1, 1], helm: [-1, 0], sh: [0, 6], st: EDGE({ shear: [4, 1], bury: 1 }),
    arms: [FAR, near([1, -20], [3, -15], [7, -13])] }),
];

export const die = [
  at(STAND, { body: [-2, -1], head: [-2, -1], sh: [1, 1], st: EDGE({ shear: [9, 1] }) }),
  at(STAND, { body: [-1, 0], head: [-1, 1], sh: [3, 5], st: EDGE({ shear: [3, 1] }), arms: [FAR, arm([1, -21], [3, -16], [2, -12], { hand: 'side' })] }),
  at(STAND, { body: [-2, 7], head: [-1, 1], helm: [0, -1], sh: [6, 7], st: EDGE({ shear: [2, 1], bury: 1 }),
    legs: [{ far: true, hip: [-6, -3], x: -1, y: 0 }, { hip: [-2, -3], x: 3, y: 0 }], arms: [FAR, arm([-1, -14], [1, -9], [2, -5], { hand: 'side' })] }),
  at(STAND, { whole: ['TIP', -18, -15], helmAt: [-17, -20], sh: [-2, 11], st: TOP, ground: [[-17, 3, 0], [7, 24, 0]] }),
  at(STAND, { whole: ['LIE', -22, -11], helmAt: [-24, -2], sh: [-1, 15], st: TOP, ground: [[-21, 4, 0], [8, 25, 0]] }),
  at(STAND, { whole: ['LIE', -22, -11], helmAt: [-25, -2], sh: [-1, 17], st: TOP, ground: [[-21, 4, 0], [8, 25, 0]] }),
];
