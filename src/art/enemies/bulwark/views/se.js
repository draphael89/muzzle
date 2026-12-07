// The Bulwark facing SE: the shield's face turned, its near end's thickness on the left; the snout down-right over the rim, the near
// tusk large on the cheek and the far one a hook by the disc; his near (screen left) flank and the sash's shoulder end. Forward is
// down and right: a stepping trotter lands lower and further right; thrown back is up and left.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
export const HEADS = {
  flick: rows(HEAD.SE, { 0: '..........Hk...', 1: '.........HNk...', 2: 'HHNhhHHHHhNk...', 3: '.khhHHHHHHhkk..' }),
  flat: rows(HEAD.SE, { 0: '...............', 1: '...............', 2: 'HNhhhHHHHhhNk..', 3: '.khhHHHHHHhkk..' }),
};
export const HELMS = { askew: { ax: 3, ay: 2, m: ['...BBb..', '.BBBbbbb', 'bbbb....'] } };

const N0 = { hip: [-5, -10], x: -6, y: 0 }, F0 = { far: true, hip: [4, -11], x: 5, y: -1, mirror: true };
const FREE = { p: [[-9, -21], [-11, -16], [-5, -14]], z: 'armFront', grip: true };
export const STAND = {
  torso: [0, -25], head: [1, -24], helm: [1, -32],
  legs: [F0, N0], arms: [FREE],
  shield: { at: [-3, -23], st: { map: 'FACE_SE' } },
};
const FACE = (o = {}) => ({ map: 'FACE_SE', ...o });
const arm = (sh, el, ha, o = {}) => ({ p: [sh, el, ha], ...o });
const d23 = (a) => Math.sign(a) * Math.round((Math.abs(a) * 2) / 3); // 3 px along the diagonal is 2 across and 2 down

export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [0, IDLE.sh[i]], hv: IDLE.hv[i] }));

export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph), d = d23(a); return { ...step(l, d, d + u, b), pl: u === 0, far: l.far || u < -1 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [WALK.rock[i][1], WALK.sh[i]], st: FACE({ shear: WALK.rock[i] }), legs: [leg(F0, 3), leg(N0, 0)] });
});

const WIDE = (hy = -8) => [{ ...F0, hip: [5, hy - 1], x: 7 }, { ...N0, hip: [-6, hy], x: -8 }];
const UP = FACE({ rows: [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17] });
export const plant = [
  at(STAND, { body: [0, 2], head: [0, 1], sh: [0, 4], legs: WIDE(-8) }),
  at(STAND, { body: [0, 0], sh: [-1, -5], st: FACE({ rows: [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17] }), legs: WIDE(-10),
    arms: [arm([-9, -21], [-13, -17], [-7, -16], { z: 'armFront' }), arm([9, -21], [13, -18], [9, -17], { z: 'armFront' })] }),
  at(STAND, { body: [0, -2], head: [0, -1], sh: [-3, -29], st: UP, hot: true, legs: WIDE(-12),
    arms: [arm([-9, -23], [-14, -30], [-8, -39], { z: 'armFront' }), arm([9, -23], [14, -30], [9, -39], { z: 'armFront' })] }),
  at(STAND, { body: [0, -3], head: [0, -1], helm: [0, -1], hv: 'flat', sh: [-3, -31], st: UP, hot: true, legs: WIDE(-13),
    arms: [arm([-9, -24], [-14, -32], [-8, -41], { z: 'armFront' }), arm([9, -24], [14, -32], [9, -41], { z: 'armFront' })] }),
];

const CROUCH = (hy) => [{ ...F0, hip: [5, hy - 1], kn: [8, -4], x: 7 }, { ...N0, hip: [-6, hy], kn: [-9, -3], x: -8 }];
export const slam = [
  at(STAND, { body: [1, 3], head: [1, 2], helm: [0, -1], sh: [0, -9], st: FACE({ rows: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 14, 16, 17] }), legs: CROUCH(-7),
    arms: [arm([-9, -18], [-13, -22], [-8, -29], { z: 'armFront' }), arm([9, -18], [13, -22], [9, -29], { z: 'armFront' })] }),
  at(STAND, { body: [2, 6], head: [2, 1], helm: [0, -2], sh: [2, 10], st: FACE({ bury: 3 }), legs: CROUCH(-4), ground: [[-1, 14, 0], [-11, -5, 0]],
    arms: [arm([-8, -15], [-11, -13], [-1, -14], { z: 'armFront' }), arm([10, -15], [12, -13], [9, -15], { z: 'armFront' })] }),
  at(STAND, { body: [1, 4], head: [1, 0], sh: [2, 10], st: FACE({ bury: 3 }), legs: CROUCH(-6), ground: [[-1, 14, 0], [-11, -5, 0]],
    arms: [arm([-8, -17], [-11, -14], [-1, -14], { z: 'armFront' }), arm([10, -17], [12, -14], [9, -15], { z: 'armFront' })] }),
];

const LOW = FACE({ rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17] });
export const rest = [
  at(STAND, { body: [1, 3], head: [1, 2], sh: [0, 7], st: LOW, legs: [{ ...F0, hip: [4, -9] }, { ...N0, hip: [-5, -8] }],
    arms: [arm([-8, -18], [-10, -16], [-2, -17], { z: 'armFront' }), arm([10, -18], [12, -16], [7, -17], { z: 'armFront' })] }),
  at(STAND, { body: [1, 1], head: [0, -1], sh: [0, 7], st: LOW, legs: [{ ...F0, hip: [4, -10] }, { ...N0, hip: [-5, -9] }],
    arms: [arm([-8, -20], [-11, -17], [-2, -17], { z: 'armFront' }), arm([10, -20], [13, -17], [7, -17], { z: 'armFront' })] }),
];

export const hurt = [
  at(STAND, { body: [-2, -2], head: [-1, -1], sh: [-1, -1] }),
  at(STAND, { body: [-3, -3], head: [-1, -1], lv: 'askew', helm: [1, 0], sh: [1, 2], st: FACE({ shear: [6, 1] }), legs: [{ ...F0, y: -4, hip: [4, -12] }, N0],
    arms: [arm([-12, -24], [-15, -20], [-3, -13], { z: 'armFront' })] }),
];

const HANG = FACE({ shear: [4, 1] });
export const stun = [
  at(STAND, { body: [0, 1], head: [-2, 2], helm: [2, 0], sh: [5, 5], st: HANG,
    arms: [arm([-9, -20], [-11, -15], [-10, -11]), arm([9, -20], [12, -16], [11, -12], { z: 'armFront' })] }),
  at(STAND, { body: [0, 1], head: [2, 1], helm: [-2, 0], sh: [5, 5], st: HANG,
    arms: [arm([-9, -20], [-11, -15], [-10, -11]), arm([9, -20], [12, -16], [11, -12], { z: 'armFront' })] }),
];

export const die = [
  at(STAND, { body: [-1, -2], head: [-1, -2], sh: [1, 1], st: FACE({ shear: [9, 1] }) }),
  at(STAND, { body: [-1, -1], head: [-1, 0], sh: [4, 5], st: FACE({ shear: [3, 1] }), arms: [arm([-9, -22], [-13, -19], [-13, -15])] }),
  at(STAND, { body: [0, 7], head: [0, 1], helm: [0, -1], sh: [7, 7], st: FACE({ shear: [2, 1], bury: 1 }),
    legs: [{ far: true, hip: [4, -3], x: 7, y: 1, mirror: true }, { hip: [-5, -3], x: -5, y: 2 }], arms: [arm([-9, -15], [-13, -11], [-13, -7])] }),
  at(STAND, { whole: ['TIP', -16, -15], helmAt: [-15, -20], sh: [7, 9], st: FACE({ rows: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17], shear: [3, 1] }), ground: [[-15, 5, 0], [4, 18, -1]] }),
  at(STAND, { whole: ['LIE', -20, -11], helmAt: [-22, -2], sh: [9, 11], st: FACE({ rows: [0, 1, 4, 6, 8, 10, 13, 16, 17] }), ground: [[-19, 6, 0]] }),
  at(STAND, { whole: ['LIE', -20, -11], helmAt: [-23, -2], sh: [9, 14], st: FACE({ rows: [0, 1, 4, 7, 10, 13, 16, 17] }), ground: [[-19, 6, 0], [6, 20, 0]] }),
];
