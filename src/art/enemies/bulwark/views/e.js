// The Bulwark facing E (profile): the whole boar behind a shield seen edge-on, a thin bar held out ahead of his snout (drawn over it)
// with its rivet heads proud.
// The near (right) arm reaches out and grips the bar; the far arm is through the straps behind it. Forward is +x.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD, TORSO } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
/** flick = the ear swung back flat; flat = the ear pinned down along the neck (the top of the plant) */
export const HEADS = {
  flick: rows(HEAD.E, { 0: '.................', 1: 'Hh...............', 2: 'kNhhHHH..........' }),
  flat: rows(HEAD.E, { 0: '.................', 1: '.................', 2: 'HNhhHHH..........', 3: 'hkhhHHHHHH.......' }),
  // blown: the ear hangs back and down over the neck
  droop: rows(HEAD.E, { 0: '.................', 1: '.................', 2: '.hhhHHH..........', 3: 'kNhhHHHHHH.......', 4: 'kNhhhhHHHHHHHH...' }),
};
/** sag = the belly hanging forward and down, blown */
export const TORSOS = { sag: rows(TORSO.E, { 11: '.khhhhhhhhhhhhhhk', 12: '.kkhhhhhhhhhhhhkk', 13: '..kkhhhhhhhhhhkk.', 14: '...kkkhhhhhhkkk..' }) };
TORSOS.sag.m = [...TORSOS.sag.m, '.....kkkkkkkk....'];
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

// carried: the bar held out ahead of his snout and drawn over it, so the snout tucks behind the iron; its top is level with his brow
const CARRY = [4, -3], OVER = { shield: 8.7 };
export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [CARRY[0], CARRY[1] + IDLE.sh[i]], hv: IDLE.hv[i], z: OVER }));

// the near leg lands on cel 0, the far one on cel 3; a planted trotter slides back (-x) 3 px a cel; the bar rocks fore and aft
export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph); return { ...step(l, a, u, b), kn: [l.kn[0] + a + (u ? 1 : 0), l.kn[1] + b + u], pl: u === 0 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [CARRY[0] + (WALK.rock[i][1] > 0 ? 1 : 0), CARRY[1] + WALK.sh[i]], st: EDGE({ shear: WALK.rock[i] }), legs: [leg(F0, 3), leg(N0, 0)], z: OVER });
});

const WIDE = (hy = -8) => [{ ...F0, hip: [-5, hy], kn: [-6, hy + 4], x: -8 }, { ...N0, hip: [0, hy], kn: [3, hy + 4], x: 2 }];
const TOP = { map: 'FACE_TOP' };
const UPE = { map: 'EDGE_UP', shear: [3, 1] }; // raised ahead of him, its top tipped toward the blow, the rim's lit top showing
export const plant = [
  // the gather: back on his hind trotters, set wide; the body sinks 2; the bar dips to the ground
  at(STAND, { body: [-1, 2], head: [-1, 1], sh: [0, 5], legs: WIDE(-8) }),
  // the heave: the bar up in front of his chest, both arms bent under it, the body rising
  at(STAND, { body: [-1, 0], sh: [-1, -5], st: EDGE({ shear: [9, -1] }), legs: WIDE(-10),
    arms: [FAR, near([0, -21], [3, -18], [7, -21])] }),
  // held high ahead of his face and chest, tipped toward the blow, its foot far off the ground, the snout tucked behind it; he rears
  // back on his hind trotters to hold it there, both arms reaching up and forward; the rim burns
  at(STAND, { body: [-2, -3], head: [-1, -2], sh: [0, -11], st: UPE, hot: true, legs: WIDE(-12), z: OVER,
    arms: [arm([-3, -24], [2, -27], [9, -25], { far: true, hand: 'side' }), near([-1, -24], [3, -23], [9, -21])] }),
  // held at the top two pixels higher; the ear pinned, the helmet thrown back a pixel late
  at(STAND, { body: [-2, -4], head: [-1, -2], helm: [-1, -1], hv: 'flat', sh: [0, -13], st: UPE, hot: true, legs: WIDE(-13), z: OVER,
    arms: [arm([-3, -25], [2, -29], [9, -27], { far: true, hand: 'side' }), near([-1, -25], [3, -25], [9, -23])] }),
];

const CROUCH = (hy) => [{ ...F0, hip: [-5, hy], kn: [-7, hy + 3], x: -8 }, { ...N0, hip: [1, hy], kn: [5, hy + 2], x: 4 }];
export const slam = [
  // coming down edge first, its top tipped forward; the body thrown forward and down after it
  at(STAND, { body: [2, 2], head: [2, 1], helm: [0, -2], sh: [4, -3], st: EDGE({ shear: [2, 1] }), legs: CROUCH(-8), z: OVER,
    arms: [FAR, near([3, -20], [8, -23], [12, -26])] }),
  // the impact: driven into the ground ahead of him, leaning into the blow; the body crouched lowest behind it, the snout tucked behind
  // the iron, the ears and the bounced helmet over its top
  at(STAND, { body: [2, 8], head: [1, 3], helm: [0, -2], sh: [6, 6], st: EDGE({ bury: 1, shear: [6, 1] }), legs: CROUCH(-3), ground: [[-11, 1, 0], [14, 20, -1]], z: OVER,
    arms: [FAR, near([3, -14], [8, -12], [13, -15])] }),
  // held, buried; the recoil: the body up 2, the helmet landing
  at(STAND, { body: [2, 6], head: [1, 2], sh: [6, 6], st: EDGE({ bury: 1, shear: [6, 1] }), legs: CROUCH(-5), ground: [[-11, 1, 0], [14, 20, -1]], z: OVER,
    arms: [FAR, near([3, -16], [8, -14], [13, -16])] }),
];

// the plate leant against his far flank (his left), back out, mostly hidden by his body: its top over his back and its end behind his
// rump show. His front, from snout to belly, is open to anything east of him.
const BY = { map: 'BACK', shear: [9, 1] };
export const rest = [
  // blowing out: snout down, the ear hanging, the belly sagging; the near arm hangs
  at(STAND, { body: [1, 3], head: [2, 3], hv: 'droop', tv: 'sag', sh: [-21, -1], st: BY, shz: 'shieldBack', legs: [{ ...F0, hip: [-5, -8] }, { ...N0, hip: [0, -8] }],
    arms: [near([2, -18], [4, -13], [5, -9])] }),
  // drawing in: the shoulders up 2, the head up, the ear up
  at(STAND, { body: [1, 1], head: [1, 0], sh: [-21, -1], st: BY, shz: 'shieldBack', legs: [{ ...F0, hip: [-5, -9] }, { ...N0, hip: [0, -9] }],
    arms: [near([2, -20], [4, -15], [6, -11])] }),
];

export const hurt = [
  // the flash: thrown 2 back off the blow
  at(STAND, { body: [-2, 0], head: [-1, 0], sh: [CARRY[0] - 1, CARRY[1]], z: OVER }),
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
  // struck: rocked back, the bar loosening
  at(STAND, { body: [-2, -1], head: [-2, -1], sh: [CARRY[0] + 1, CARRY[1] + 1], st: EDGE({ shear: [9, 1] }), z: OVER }),
  // staggering: a step back on the near trotter, the head thrown back, the near arm flung up, the bar slipping off the far arm
  at(STAND, { body: [-3, -1], head: [-2, -2], helm: [-1, -1], sh: [3, 5], st: EDGE({ shear: [4, 1] }),
    legs: [F0, { ...N0, hip: [-1, -10], kn: [-3, -6], x: -4 }], arms: [FAR, near([-2, -22], [3, -25], [7, -28])] }),
  // knees going: the body 4 lower on knees bent forward, leaning back; the bar toppling forward
  at(STAND, { body: [-5, 4], head: [-2, 0], sh: [7, 7], st: EDGE({ shear: [2, 1], bury: 1 }),
    legs: [{ far: true, hip: [-8, -6], kn: [-3, -4], x: -6, y: 0 }, { hip: [-4, -6], kn: [2, -3], x: -1, y: 0 }], arms: [FAR, arm([-6, -17], [-5, -12], [-3, -8], { hand: 'side' })] }),
  // tipping: on a diagonal, mid-fall backwards; the helmet lifting off; the bar going over
  at(STAND, { whole: ['FALL', -17, -23], headAt: [-13, -23], helmAt: [-14, -24], sh: [5, 15], st: EDGE({ rows: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18], shear: [1, 1] }),
    ground: [[0, 7, 0], [13, 24, -1]] }),
  // down: on his side, the trotters coming up; the helmet off in the air; the plate a pixel off the ground
  at(STAND, { whole: ['TIP', -19, -15], headAt: [-16, -15], helmAt: [-24, -12], sh: [-1, 15], st: TOP, ground: [[-18, 3, 0]] }),
  // settled: the plate lands flat, last; he lies still
  at(STAND, { whole: ['LIE', -22, -11], headAt: [-19, -10], helmAt: [-26, -2], sh: [-1, 16], st: TOP, ground: [[-21, 4, 0], [7, 24, 0]] }),
];
