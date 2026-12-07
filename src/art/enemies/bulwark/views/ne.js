// The Bulwark facing NE: his back and right side; the shield's back turned, up and right past his right shoulder, straps and rivet
// tails; the back of the head with the snout tip and the far tusk's point past the cheek. Forward is up and right.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
export const HEADS = {
  flick: rows(HEAD.NE, { 0: '..Hh...........', 1: '..HHh..........', 2: '...HhHHkHhhkHHk' }),
  flat: rows(HEAD.NE, { 0: '...............', 1: '...............', 2: 'HHhhhHHkHhhhkkk' }),
  droop: rows(HEAD.NE, { 0: '...............', 1: '...............', 2: '...hhHHkHhhk...', 3: 'HHhHHHHkHHhhhk.' }),
};
export const HELMS = { askew: { ax: 3, ay: 2, m: ['...BBb..', '.BBBbbbb', 'bbbb....'] } };

const F0 = { far: true, hip: [-5, -11], x: -6, y: -1 }, N0 = { hip: [4, -10], x: 5, y: 0, mirror: true };
const RIGHT = { p: [[9, -21], [12, -16], [10, -12]] };
export const STAND = {
  torso: [0, -25], head: [0, -24], helm: [1, -32], tail: [-1, -11],
  legs: [F0, N0], arms: [RIGHT],
  shield: { at: [-1, -27], st: { map: 'BACK_NE' }, z: 'shieldBack' },
};
const BACK = (o = {}) => ({ map: 'BACK_NE', ...o });
const arm = (sh, el, ha, o = {}) => ({ p: [sh, el, ha], ...o });
const d23 = (a) => Math.sign(a) * Math.round((Math.abs(a) * 2) / 3);

export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [0, IDLE.sh[i]], hv: IDLE.hv[i] }));

export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph), d = d23(a); return { ...step(l, d, -d + u, b), pl: u === 0, far: l.far || u < -1 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [WALK.rock[i][1], WALK.sh[i]], st: BACK({ shear: WALK.rock[i] }), legs: [leg(F0, 3), leg(N0, 0)] });
});

const WIDE = (hy = -8) => [{ ...F0, hip: [-6, hy - 1], x: -8 }, { ...N0, hip: [5, hy], x: 7 }];
const UP = BACK({ rows: [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17] });
export const plant = [
  at(STAND, { body: [0, 2], head: [0, 1], sh: [0, 4], legs: WIDE(-8) }),
  at(STAND, { body: [0, 0], sh: [-2, -8], legs: WIDE(-10),
    arms: [arm([-9, -21], [-13, -18], [-8, -21], { far: true, hand: 'none' }), arm([9, -21], [13, -18], [8, -21], { hand: 'none' })] }),
  // held high in front of him, beyond his head: its back and straps over his ears, its rim burning; elbows out, hands on its corners
  at(STAND, { body: [0, -2], head: [0, -1], sh: [-4, -19], st: UP, hot: true, legs: WIDE(-12),
    arms: [arm([-9, -23], [-14, -29], [-6, -35], { z: 'armFront' }), arm([9, -23], [15, -28], [8, -35], { z: 'armFront' })] }),
  at(STAND, { body: [0, -3], head: [0, -1], helm: [0, -1], hv: 'flat', sh: [-4, -21], st: UP, hot: true, legs: WIDE(-13),
    arms: [arm([-9, -24], [-14, -31], [-6, -37], { z: 'armFront' }), arm([9, -24], [15, -30], [8, -37], { z: 'armFront' })] }),
];

const CROUCH = (hy) => [{ ...F0, hip: [-6, hy - 1], kn: [-9, -4], x: -8 }, { ...N0, hip: [5, hy], kn: [8, -3], x: 7 }];
const DOWN = BACK({ rows: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 14, 16, 17] });
export const slam = [
  at(STAND, { body: [1, 1], head: [1, -1], helm: [0, -1], sh: [-4, -14], st: DOWN, legs: CROUCH(-7),
    arms: [arm([-9, -19], [-13, -23], [-8, -27], { z: 'armFront' }), arm([9, -19], [13, -23], [9, -27], { z: 'armFront' })] }),
  at(STAND, { body: [2, 5], head: [2, 1], helm: [0, -2], sh: [1, 4], st: BACK({ bury: 3 }), legs: CROUCH(-4), ground: [[-11, 13, 0]],
    arms: [arm([-8, -16], [-12, -13], [-9, -11]), arm([10, -16], [14, -13], [12, -11])] }),
  at(STAND, { body: [1, 3], head: [1, 0], sh: [1, 4], st: BACK({ bury: 3 }), legs: CROUCH(-6), ground: [[-11, 13, 0]],
    arms: [arm([-8, -18], [-12, -15], [-9, -13]), arm([10, -18], [14, -15], [12, -13])] }),
];

// the plate stood on its foot at his left flank (screen left, behind him), edge on with its face out, his far arm draped over it
const BY = { map: 'EDGE', shear: [6, 1] };
export const rest = [
  at(STAND, { body: [1, 3], head: [1, 4], hv: 'droop', sh: [-15, 7], st: BY, shm: true, legs: [{ ...F0, hip: [-5, -9] }, { ...N0, hip: [4, -8] }],
    arms: [arm([-8, -18], [-12, -19], [-14, -15], { far: true, hand: 'none' }), arm([10, -18], [12, -13], [11, -9])] }),
  at(STAND, { body: [1, 1], head: [1, 2], sh: [-15, 7], st: BY, shm: true, legs: [{ ...F0, hip: [-5, -10] }, { ...N0, hip: [4, -9] }],
    arms: [arm([-8, -20], [-12, -20], [-14, -16], { far: true, hand: 'none' }), arm([10, -20], [12, -15], [11, -11])] }),
];

export const hurt = [
  at(STAND, { body: [-2, 2], head: [-1, 1], sh: [-1, 1] }),
  at(STAND, { body: [-2, 3], head: [-1, 2], lv: 'askew', helm: [1, 0], sh: [2, -2], st: BACK({ shear: [6, 1] }), legs: [F0, { ...N0, y: -3, hip: [4, -11], far: true }] }),
];

const HANG = BACK({ shear: [4, -1] });
export const stun = [
  at(STAND, { body: [0, 1], head: [-2, 2], helm: [2, 0], sh: [-10, 8], st: HANG,
    arms: [arm([-9, -20], [-12, -16], [-12, -12], { z: 'armFront' }), arm([9, -20], [11, -15], [10, -11])] }),
  at(STAND, { body: [0, 1], head: [2, 1], helm: [-2, 0], sh: [-10, 8], st: HANG,
    arms: [arm([-9, -20], [-12, -16], [-12, -12], { z: 'armFront' }), arm([9, -20], [11, -15], [10, -11])] }),
];

export const die = [
  // struck: rocked back, the shield arm loosening
  at(STAND, { body: [-1, 2], head: [-1, 2], sh: [1, 1], st: BACK({ shear: [9, 1] }) }),
  // staggering: a step back (the near trotter down the screen), the head thrown back, the plate slipping off his arm to his right
  at(STAND, { body: [-1, 2], head: [-1, 1], helm: [1, -1], sh: [10, 6], st: BACK({ shear: [4, 1] }), z: { shieldBack: 9 },
    legs: [F0, step(N0, 0, 2)], arms: [arm([9, -20], [13, -16], [14, -12])] }),
  // knees going: the body 4 lower on knees bent out, leaning to his left; the plate toppling away
  at(STAND, { body: [-3, 4], head: [-2, 1], sh: [14, 10], st: BACK({ shear: [2, 1], bury: 1 }), z: { shieldBack: 9 },
    legs: [{ far: true, hip: [-9, -7], kn: [-15, -4], x: -11, y: 0 }, { hip: [2, -7], kn: [9, -4], x: 6, y: 0, mirror: true }],
    arms: [arm([7, -17], [11, -13], [12, -9])] }),
  at(STAND, { whole: ['FALL_B', -15, -23], headAt: [-11, -23], helmAt: [-12, -24], sh: [17, 13], st: BACK({ rows: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17], shear: [3, 1] }), z: { shieldBack: 9 }, ground: [[2, 9, 0], [12, 28, -1]] }),
  at(STAND, { whole: ['TIP_B', -18, -15], headAt: [-15, -15], helmAt: [-22, -12], sh: [18, 16], st: BACK({ rows: [0, 1, 4, 6, 8, 10, 13, 16, 17] }), z: { shieldBack: 9 }, ground: [[-17, 4, 0]] }),
  at(STAND, { whole: ['LIE_B', -20, -11], headAt: [-17, -10], helmAt: [-24, -2], sh: [18, 19], st: BACK({ rows: [0, 1, 4, 7, 10, 13, 16, 17] }), z: { shieldBack: 9 }, ground: [[-19, 6, 0], [13, 29, 0]] }),
];
