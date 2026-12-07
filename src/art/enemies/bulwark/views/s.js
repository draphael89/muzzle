// The Bulwark facing S (toward the camera): the shield's whole face, the snout end-on over its rim, the trotters under it.
// x right, y DOWN, (0, 0) = the ground between his trotters. legs: his right leg first (screen left). His free right arm is on screen
// left, its trotter gripping the shield's near edge; the shield hangs on his left arm (screen right), which only shows at the shoulder.
// Toward the camera is DOWN the screen: a trotter stepping forward lands lower; thrown back is up the screen.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD, HELM } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
/** typed variants: flick = the near ear swung out; flat = both ears laid back (the top of the plant); askew = the helmet knocked crooked */
export const HEADS = {
  flick: rows(HEAD.S, { 0: '........k.....hk.', 1: '.......kHk...hNk.', 2: 'HHNhhhHHHHhhhNk..', 3: '.khhhHHHHHHhhhk..' }),
  flat: rows(HEAD.S, { 0: '........k........', 1: '.......kHk.......', 2: 'HNhhhHHHHHHhhhhNk', 3: '.khhhHHHHHHhhhkk.' }),
};
export const HELMS = { askew: { ax: 3, ay: 2, m: ['...BBb..', '.BBBbbbb', 'bbbb....'] } };
void HELM;

const L0 = { hip: [-5, -10], x: -6, y: 0 }, R0 = { hip: [4, -10], x: 5, y: 0, mirror: true };
const FREE = { p: [[-10, -21], [-13, -16], [-10, -13]], z: 'armFront', grip: true }, LEFT = { p: [[10, -21], [12, -17], [8, -15]], hand: 'none' };
export const STAND = {
  torso: [0, -25], head: [0, -23], helm: [0, -32],
  legs: [L0, R0], arms: [FREE, LEFT],
  shield: { at: [-8, -24], st: { map: 'FACE' } },
};
const FACE = (o = {}) => ({ map: 'FACE', ...o });
const arm = (sh, el, ha, o = {}) => ({ p: [sh, el, ha], ...o });

export const idle = IDLE.body.map((b, i) => at(STAND, { body: [0, b], head: [0, IDLE.head[i]], helm: [0, IDLE.helm[i]], sh: [0, IDLE.sh[i]], hv: IDLE.hv[i] }));

// walk toward the camera: a landing trotter is lower on the screen, a planted one slides up it 3 px a cel, a lifted one rises and is
// drawn in the far tone. The right leg (screen left) lands on cel 0, the left on cel 3.
export const walk = WALK.bob.map((b, i) => {
  const leg = (l, ph) => { const [a, u] = legAt(i, ph); return { ...step(l, 0, a + u, b), pl: u === 0, far: u < -1 }; };
  return at(STAND, { body: [0, b], head: [0, WALK.head[i]], helm: [0, WALK.helm[i]], sh: [WALK.rock[i][1], WALK.sh[i]], st: FACE({ shear: WALK.rock[i] }), legs: [leg(L0, 0), leg(R0, 3)] });
});

const WIDE = (hy = -8) => [{ hip: [-6, hy], x: -8, y: 0 }, { hip: [5, hy], x: 7, y: 0, mirror: true }];
const UP = FACE({ rows: [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17] }); // tilted back overhead: three rows lost to the tilt
export const plant = [
  // the gather: trotters set wide, the body sinks 2, the shield dips to the ground, his arm bent over its edge
  at(STAND, { body: [0, 2], head: [0, 1], sh: [0, 4], legs: WIDE(-8) }),
  // the heave: the shield up to his chest (the rim hides his chin), both arms bent under it, the body rising
  at(STAND, { body: [0, 0], sh: [0, -4], st: FACE({ rows: [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17] }), legs: WIDE(-10),
    arms: [arm([-10, -21], [-14, -17], [-10, -15], { z: 'armFront' }), arm([10, -21], [14, -17], [10, -15], { z: 'armFront' })] }),
  // over his head, tilted back, the body stretched tall and open; the rim burns
  at(STAND, { body: [0, -2], head: [0, -1], shield: undefined, sh: [0, -28], st: UP, hot: true, legs: WIDE(-12),
    arms: [arm([-10, -23], [-15, -30], [-10, -39], { z: 'armFront' }), arm([10, -22], [17, -28], [11, -39], { z: 'armFront' })] }),
  // held at the top, a pixel higher; the ears flat, the helmet thrown back a pixel late
  at(STAND, { body: [0, -3], head: [0, -1], helm: [0, -1], hv: 'flat', sh: [0, -30], st: UP, hot: true, legs: WIDE(-13),
    arms: [arm([-10, -24], [-14, -33], [-10, -41], { z: 'armFront' }), arm([10, -23], [17, -31], [11, -41], { z: 'armFront' })] }),
];

const CROUCH = (hy) => [{ hip: [-6, hy], kn: [-9, -3], x: -8, y: 0 }, { hip: [5, hy], kn: [8, -3], x: 7, y: 0, mirror: true }];
const SPLAY = (hy) => [{ hip: [-6, hy], kn: [-11, -2], x: -10, y: 0 }, { hip: [5, hy], kn: [10, -2], x: 9, y: 0, mirror: true }];
export const slam = [
  // coming down edge first: the top tipped toward the camera (rows lost), the body thrown forward and down
  at(STAND, { body: [0, 3], head: [0, 2], helm: [0, -1], sh: [0, -8], st: FACE({ rows: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 14, 16, 17] }), legs: CROUCH(-7),
    arms: [arm([-10, -18], [-14, -22], [-10, -30], { z: 'armFront' }), arm([10, -18], [14, -22], [10, -30], { z: 'armFront' })] }),
  // the impact: the foot buried, the body dropped lowest behind it so only the brow and tusk tips clear the rim, trotters splayed,
  // elbows thrown out over the corners; the helmet bounced clear of the head (the gap is the joke)
  at(STAND, { body: [0, 7], head: [0, 6], helm: [0, -1], sh: [0, 9], st: FACE({ bury: 3 }), legs: SPLAY(-3), ground: [[-11, 11, -1], [-12, -6, 0], [6, 11, 0]],
    arms: [arm([-10, -15], [-15, -11], [-9, -16], { z: 'armFront' }), arm([10, -15], [16, -12], [9, -16], { z: 'armFront' })] }),
  // held, buried; the short recoil: the body up 2, the head up 3 (it follows late), the helmet landing back on
  at(STAND, { body: [0, 5], head: [0, 3], sh: [0, 9], st: FACE({ bury: 3 }), legs: SPLAY(-5), ground: [[-11, 11, -1], [-12, -6, 0], [6, 11, 0]],
    arms: [arm([-10, -16], [-14, -15], [-9, -16], { z: 'armFront' }), arm([10, -16], [14, -15], [9, -16], { z: 'armFront' })] }),
];

const LOW = FACE({ rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 16, 17] }); // grounded, its top tipped back toward him
export const rest = [
  // blowing out: slumped over the rim, snout down, forearms hanging over the top
  at(STAND, { body: [0, 3], head: [0, 2], sh: [0, 7], st: LOW, legs: [{ ...L0, hip: [-5, -8] }, { ...R0, hip: [4, -8] }],
    arms: [arm([-10, -18], [-12, -16], [-7, -17], { z: 'armFront' }), arm([10, -18], [12, -16], [7, -17], { z: 'armFront' })] }),
  // drawing in: the shoulders up 2, the ears up
  at(STAND, { body: [0, 1], head: [0, -1], helm: [0, 0], sh: [0, 7], st: LOW, legs: [{ ...L0, hip: [-5, -9] }, { ...R0, hip: [4, -9] }],
    arms: [arm([-10, -20], [-13, -17], [-7, -17], { z: 'armFront' }), arm([10, -20], [13, -17], [7, -17], { z: 'armFront' })] }),
];

export const hurt = [
  // the flash: thrown 2 back (up the screen) off the blow
  at(STAND, { body: [0, -2], head: [0, -1], sh: [0, -1] }),
  // knocked back a step: the body leaning back 3, the shield left forward and tipped, his left trotter lifted, the helmet knocked crooked
  at(STAND, { body: [-1, -3], head: [-1, -1], lv: 'askew', helm: [1, 0], sh: [1, 2], st: FACE({ shear: [6, 1] }), legs: [L0, { ...step(R0, 0, -3), far: true }] }),
];

const HANG = FACE({ shear: [4, 1] }); // hanging off his arm at his side, the top falling outward
export const stun = [
  at(STAND, { body: [0, 1], head: [-2, 2], helm: [2, 0], sh: [8, 5], st: HANG,
    arms: [arm([-10, -20], [-12, -15], [-11, -11]), arm([10, -20], [13, -16], [14, -12], { z: 'armFront' })] }),
  at(STAND, { body: [0, 1], head: [2, 1], helm: [-2, 0], sh: [8, 5], st: HANG,
    arms: [arm([-10, -20], [-12, -15], [-11, -11]), arm([10, -20], [13, -16], [14, -12], { z: 'armFront' })] }),
];

export const die = [
  // the blow: rocked back, the shield arm loosening
  at(STAND, { body: [0, -2], head: [0, -2], sh: [2, 1], st: FACE({ shear: [9, 1] }) }),
  // the shield drops off his arm, toppling, its foot still down
  at(STAND, { body: [0, -1], head: [-1, 0], sh: [6, 5], st: FACE({ shear: [3, 1] }),
    arms: [arm([-10, -22], [-14, -19], [-14, -15]), arm([10, -22], [14, -19], [15, -15])] }),
  // he sits down hard: the body 7 lower, the legs out toward the camera, the shield half over
  at(STAND, { body: [0, 7], head: [0, 1], helm: [0, -1], sh: [10, 7], st: FACE({ shear: [2, 1], bury: 1 }),
    legs: [{ hip: [-5, -3], x: -7, y: 2 }, { hip: [4, -3], x: 6, y: 2, mirror: true }],
    arms: [arm([-10, -15], [-14, -11], [-14, -7]), arm([10, -15], [14, -11], [14, -7])] }),  // going over backwards to his left, the trotters coming up; the helmet comes off; the shield tips toward flat
  at(STAND, { whole: ['TIP', -16, -15], helmAt: [-15, -20], sh: [12, 10], st: FACE({ rows: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17], shear: [3, 1] }),
    ground: [[-15, 5, 0], [4, 18, -1]] }),
  // on his side; the helmet rolled off beside his head; the shield still a pixel off the ground
  at(STAND, { whole: ['LIE', -20, -11], helmAt: [-22, -2], sh: [13, 12], st: FACE({ rows: [0, 1, 4, 6, 8, 10, 13, 16, 17] }), ground: [[-19, 6, 0]] }),
  // the shield lands flat, last, in front of him; he lies still
  at(STAND, { whole: ['LIE', -20, -11], helmAt: [-23, -2], sh: [13, 15], st: FACE({ rows: [0, 1, 4, 7, 10, 13, 16, 17] }), ground: [[-19, 6, 0], [5, 22, 0]] }),
];
