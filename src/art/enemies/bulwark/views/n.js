// The Bulwark facing N (away): no shield face. His back, the crest, the sash across it, the tail; the shield carried square ahead of
// him, its rim and top corners over his shoulders, his elbows out. Forward is UP the screen: a stepping trotter lands higher, thrown back is down the screen.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
/** flick = his right ear (screen right) swung out; flat = both ears laid back */
export const HEADS = {
  flick: rows(HEAD.N, { 0: '.Hh...k.k......', 1: '.HHh..kHk......', 2: '..HhhHHkHHhhkHk' }),
  flat: rows(HEAD.N, { 0: '......k.k......', 1: '......kHk......', 2: 'HHhhhHHkHHhhkkk' }),
  // blown: both ears hang out sideways and down
  droop: rows(HEAD.N, { 0: '......k.k......', 1: '......kHk......', 2: '..hhhHHkHHhhk..', 3: 'HHhHHHHkHHhhhhk' }),
};
export const HELMS = { askew: { ax: 3, ay: 2, m: ['...BBb..', '.BBBbbbb', 'bbbb....'] } };

const L0 = { hip: [-5, -10], x: -6, y: 0 }, R0 = { hip: [4, -10], x: 5, y: 0, mirror: true };
const LEFT = { far: true, p: [[-10, -21], [-13, -18], [-11, -16]], hand: 'none', grip: true }, RIGHT = { p: [[10, -21], [13, -16], [11, -12]] };
export const STAND = {
  torso: [0, -25], head: [0, -24], helm: [0, -32], tail: [0, -11],
  legs: [L0, R0], arms: [LEFT, RIGHT],
  shield: { at: [-12, -27], st: { map: 'BACK' }, z: 'shieldBack' },
};
const BACK = (o = {}) => ({ map: 'BACK', ...o });
const arm = (sh, el, ha, o = {}) => ({ p: [sh, el, ha], ...o });

// carried: the plate held square ahead of him (higher on the screen than his shoulders), its rim and both top corners over his back
// both elbows out and bent forward, the hands hidden ahead of him on the plate: he holds it out in front, it is not slung on his back
const CARRY = [3, -6];
const hold = (b) => [arm([-10, -21 + b], [-15, -18 + b], [-10, -16 + b], { far: true, hand: 'none' }), arm([10, -21 + b], [15, -18 + b], [10, -16 + b], { far: true, hand: 'none' })];
export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [CARRY[0], CARRY[1] + IDLE.sh[i]], hv: IDLE.hv[i], arms: hold(b) }));

// walking away: a landing trotter is higher on the screen, a planted one slides down it 3 px a cel; the rim rocks past his shoulder
export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph); return { ...step(l, 0, -a + u, b), pl: u === 0, far: u < -1 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [CARRY[0] + WALK.rock[i][1], CARRY[1] + WALK.sh[i]], st: BACK({ shear: WALK.rock[i] }), legs: [leg(L0, 3), leg(R0, 0)], arms: hold(b) });
});

const WIDE = (hy = -8) => [{ hip: [-6, hy], x: -8, y: 0 }, { hip: [5, hy], x: 7, y: 0, mirror: true }];
const UP = BACK({ rows: [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17] });
export const plant = [
  // the gather: trotters wide, the body sinks 2, the rim drops below his shoulder
  at(STAND, { body: [0, 2], head: [0, 1], sh: [0, 4], legs: WIDE(-8) }),
  // the heave: the shield comes up behind his head, its rim over his ears, both elbows out
  at(STAND, { body: [0, 0], sh: [6, -9], legs: WIDE(-10),
    arms: [arm([-10, -21], [-14, -18], [-9, -21], { far: true, hand: 'none' }), arm([10, -21], [14, -18], [9, -21], { hand: 'none' })] }),
  // held high in front of him, beyond his head: we see its back and straps over his ears and its burning rim; his elbows out wide,
  // his hands on its lower corners
  at(STAND, { body: [0, -2], head: [0, -1], sh: [4, -15], st: UP, hot: true, legs: WIDE(-12),
    arms: [arm([-10, -23], [-15, -28], [-9, -32], { z: 'armFront' }), arm([10, -22], [16, -27], [10, -32], { z: 'armFront' })] }),
  at(STAND, { body: [0, -3], head: [0, -1], helm: [0, -1], hv: 'flat', sh: [4, -17], st: UP, hot: true, legs: WIDE(-13),
    arms: [arm([-10, -24], [-15, -30], [-9, -34], { z: 'armFront' }), arm([10, -23], [16, -29], [10, -34], { z: 'armFront' })] }),
];

const CROUCH = (hy) => [{ hip: [-6, hy], kn: [-9, -3], x: -8, y: 0 }, { hip: [5, hy], kn: [8, -3], x: 7, y: 0, mirror: true }];
const DOWN = BACK({ rows: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 14, 16, 17] });
const SPLAY = (hy) => [{ hip: [-6, hy], kn: [-11, -2], x: -10, y: 0 }, { hip: [5, hy], kn: [10, -2], x: 9, y: 0, mirror: true }];
export const slam = [
  // coming down edge first in front of him: its back over his head, tipped toward the ground ahead; his elbows up
  at(STAND, { body: [0, 1], head: [0, -1], helm: [0, -1], sh: [7, -15], st: DOWN, legs: CROUCH(-7),
    arms: [arm([-10, -19], [-14, -23], [-9, -27], { z: 'armFront' }), arm([10, -19], [14, -23], [9, -27], { z: 'armFront' })] }),
  // the impact: buried ahead of him (its rim just shows over his crouched shoulders); the helmet bounced up
  at(STAND, { body: [0, 8], head: [0, 6], helm: [0, -1], sh: [7, 1], st: BACK({ bury: 3 }), legs: SPLAY(-3), ground: [[-12, 11, 0], [-4, 10, -11]],
    arms: [arm([-10, -13], [-16, -16], [-7, -21], { z: 'armFront' }), arm([10, -13], [16, -16], [11, -21], { z: 'armFront' })] }),
  at(STAND, { body: [0, 6], head: [0, 3], sh: [7, 1], st: BACK({ bury: 3 }), legs: SPLAY(-5), ground: [[-12, 11, 0], [-4, 10, -11]],
    arms: [arm([-10, -15], [-16, -18], [-7, -22], { z: 'armFront' }), arm([10, -15], [16, -18], [11, -22], { z: 'armFront' })] }),
];

// the plate stood on its foot at his left flank (screen left), edge on with its face out, leaning in under his draped shield arm; his
// back is to us, the plate beside him, nothing in front of him
const BY = { map: 'EDGE', shear: [6, 1] };
export const rest = [
  // blowing out: the head hung low past the shoulders, the ears hanging, the right arm limp
  at(STAND, { body: [0, 3], head: [0, 4], hv: 'droop', sh: [-7, 8], st: BY, shm: true, legs: [{ ...L0, hip: [-5, -8] }, { ...R0, hip: [4, -8] }],
    arms: [arm([-10, -18], [-14, -19], [-16, -15], { z: 'armFront', hand: 'none' }), arm([10, -18], [12, -13], [11, -9])] }),
  // drawing in: the shoulders up 2, the head up, the ears up
  at(STAND, { body: [0, 1], head: [0, 1], sh: [-7, 8], st: BY, shm: true, legs: [{ ...L0, hip: [-5, -9] }, { ...R0, hip: [4, -9] }],
    arms: [arm([-10, -20], [-14, -20], [-16, -16], { z: 'armFront', hand: 'none' }), arm([10, -20], [12, -15], [11, -11])] }),
];

export const hurt = [
  // the flash: thrown 2 back, toward the camera
  at(STAND, { body: [0, 2], head: [0, 1], sh: [CARRY[0], CARRY[1] + 1], arms: hold(2) }),
  // knocked back a step: the body sagging back toward us, the shield left ahead and tipped, his right trotter up, the helmet crooked
  at(STAND, { body: [1, 3], head: [1, 2], lv: 'askew', helm: [1, 0], sh: [1, -2], st: BACK({ shear: [6, -1] }), legs: [L0, { ...step(R0, 0, -2), far: true }] }),
];

const HANG = BACK({ shear: [4, -1] });
export const stun = [
  at(STAND, { body: [0, 1], head: [-2, 2], helm: [2, 0], sh: [-2, 7], st: HANG, z: { shieldBack: 9 },
    arms: [arm([-10, -20], [-13, -16], [-13, -12], { z: 'armFront' }), arm([10, -20], [12, -15], [11, -11])] }),
  at(STAND, { body: [0, 1], head: [2, 1], helm: [-2, 0], sh: [-2, 7], st: HANG, z: { shieldBack: 9 },
    arms: [arm([-10, -20], [-13, -16], [-13, -12], { z: 'armFront' }), arm([10, -20], [12, -15], [11, -11])] }),
];

export const die = [
  // struck: rocked back toward us, the shield arm loosening
  at(STAND, { body: [0, 2], head: [0, 2], sh: [CARRY[0] - 1, CARRY[1] + 1], st: BACK({ shear: [9, -1] }), arms: hold(2) }),
  // staggering: a step back (his right trotter down the screen), the head thrown back, the plate slipping off his arm to his right
  at(STAND, { body: [-1, 2], head: [-1, 1], helm: [1, -1], sh: [16, 6], st: BACK({ shear: [4, 1] }), z: { shieldBack: 9 },
    legs: [L0, { ...step(R0, 0, 2) }], arms: [arm([-11, -20], [-16, -21], [-19, -18]), arm([9, -20], [13, -16], [14, -12])] }),
  // knees going: the body 4 lower on knees bent out, leaning to his left, the head lolling; the plate toppling away
  at(STAND, { body: [-3, 4], head: [-2, 1], sh: [20, 10], st: BACK({ shear: [2, 1], bury: 1 }), z: { shieldBack: 9 },
    legs: [{ hip: [-9, -7], kn: [-16, -4], x: -12, y: 0 }, { hip: [2, -7], kn: [10, -4], x: 6, y: 0, mirror: true }],
    arms: [arm([-13, -17], [-16, -13], [-16, -9]), arm([7, -17], [11, -13], [12, -9])] }),
  // tipping: on a diagonal, mid-fall; the helmet lifting off; the plate going over
  at(STAND, { whole: ['FALL_B', -15, -23], headAt: [-11, -23], helmAt: [-12, -24], sh: [24, 13], st: BACK({ rows: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17], shear: [3, 1] }), z: { shieldBack: 9 },
    ground: [[2, 9, 0], [12, 30, -1]] }),
  // down: on his side, the trotters coming up; the helmet off in the air; the plate a pixel off the ground
  at(STAND, { whole: ['TIP_B', -18, -15], headAt: [-15, -15], helmAt: [-22, -12], sh: [25, 15], st: BACK({ rows: [0, 1, 4, 6, 8, 10, 13, 16, 17] }), z: { shieldBack: 9 }, ground: [[-17, 4, 0]] }),
  // settled: the plate lands flat, last; he lies still
  at(STAND, { whole: ['LIE_B', -20, -11], headAt: [-17, -10], helmAt: [-24, -2], sh: [25, 18], st: BACK({ rows: [0, 1, 4, 7, 10, 13, 16, 17] }), z: { shieldBack: 9 }, ground: [[-19, 6, 0], [13, 30, 0]] }),
];
