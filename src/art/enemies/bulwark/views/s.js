// The Bulwark facing S (toward the camera): the shield's whole face, the snout end-on over its rim, the trotters under it.
// x right, y DOWN, (0, 0) = the ground between his trotters. legs: his right leg first (screen left). His free right arm is on screen
// left, its trotter gripping the shield's near edge; the shield hangs on his left arm (screen right), which only shows at the shoulder.
// Toward the camera is DOWN the screen: a trotter stepping forward lands lower; thrown back is up the screen.
import { at, step, IDLE, WALK, legAt } from './beat.js';
import { HEAD, HELM, TORSO } from '../maps.js';

const rows = (m, r) => ({ ...m, m: m.m.map((x, j) => r[j] ?? x) });
/** typed variants: flick = the near ear swung out; flat = both ears laid back (the top of the plant); askew = the helmet knocked crooked */
export const HEADS = {
  flick: rows(HEAD.S, { 0: '........k.....hk.', 1: '.......kHk...hNk.', 2: 'HHNhhhHHHHhhhNk..', 3: '.khhhHHHHHHhhhk..' }),
  flat: rows(HEAD.S, { 0: '........k........', 1: '.......kHk.......', 2: 'HNhhhHHHHHHhhhhNk', 3: '.khhhHHHHHHhhhkk.' }),
  // blown: the ears hang out sideways and down, the brow sags over the eyes
  droop: rows(HEAD.S, { 0: '........k........', 1: '.......kHk.......', 2: '..hhhHHHHHHhhhk..', 3: 'HNhhhHHHHHHhhhhNk', 4: '.khhHHhHHHhhhhkk.' }),
};
/** sag = the belly hanging, blown (the rest's out-breath): the lower barrel one row deeper and a pixel wider each side */
export const TORSOS = { sag: rows(TORSO.S, { 13: '.kkhhhhhhhhhhhSsshhkkkk.', 14: '.kkhhhhhhhhhhhhsshhkkkk.', 15: '..kkkhhhhhhhhhhhhkkkkk..', 16: '...kkkkhhhhhhhhhkkkkk...' }) };
TORSOS.sag.m = [...TORSOS.sag.m, '.....kkkkkkkkkkkkk......'];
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
const UPF = { map: 'FACE_UP' }; // hauled up and tipped back square to the camera: the whole length of the plate in front of him
export const plant = [
  // the gather: trotters set wide, the body sinks 2, the shield dips to the ground, his arm bent over its edge
  at(STAND, { body: [0, 2], head: [0, 1], sh: [0, 4], legs: WIDE(-8) }),
  // the heave: the shield up to his chest (the rim hides his chin), both arms bent under it, the body rising
  at(STAND, { body: [0, 0], sh: [0, -4], st: FACE({ rows: [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17] }), legs: WIDE(-10),
    arms: [arm([-10, -21], [-14, -17], [-10, -15], { z: 'armFront' }), arm([10, -21], [14, -17], [10, -15], { z: 'armFront' })] }),
  // held high in front of him: reared up on long legs behind the plate, its foot well off the ground over his trotters, his elbows out
  // wide gripping its edges, the helmet's crown over its burning rim
  at(STAND, { body: [0, -4], head: [0, -1], sh: [0, -11], st: UPF, hot: true, legs: WIDE(-14),
    arms: [arm([-9, -26], [-13, -31], [-5, -33]), arm([9, -26], [14, -30], [6, -33])] }),
  // held at the top, reared up 3 more on his toes, the plate 2 higher; the ears flat, the helmet thrown back a pixel late
  at(STAND, { body: [0, -7], head: [0, -1], helm: [0, -1], hv: 'flat', sh: [0, -15], st: UPF, hot: true, legs: WIDE(-17),
    arms: [arm([-9, -29], [-14, -35], [-5, -37]), arm([9, -29], [15, -34], [6, -37])] }),
];

const CROUCH = (hy) => [{ hip: [-6, hy], kn: [-9, -3], x: -8, y: 0 }, { hip: [5, hy], kn: [8, -3], x: 7, y: 0, mirror: true }];
const SPLAY = (hy) => [{ hip: [-6, hy], kn: [-11, -2], x: -10, y: 0 }, { hip: [5, hy], kn: [10, -2], x: 9, y: 0, mirror: true }];
export const slam = [
  // coming down edge first from the top of the plant: the top tipped toward the camera (rows lost), still in front of his chest, the body
  // thrown forward and down behind it, the elbows out past its edges
  at(STAND, { body: [0, 3], head: [0, 2], helm: [0, -1], sh: [0, -4], st: FACE({ rows: [0, 1, 3, 4, 6, 7, 8, 10, 11, 13, 14, 16, 17] }), legs: CROUCH(-7),
    arms: [arm([-10, -18], [-15, -22], [-9, -26]), arm([10, -18], [15, -22], [10, -26])] }),
  // the impact: the foot buried, the body dropped lowest behind it so only the brow and tusk tips clear the rim, trotters splayed,
  // elbows thrown out over the corners; the helmet bounced clear of the head (the gap is the joke)
  at(STAND, { body: [0, 7], head: [0, 6], helm: [0, -1], sh: [0, 9], st: FACE({ bury: 3 }), legs: SPLAY(-3), ground: [[-11, 11, -1], [-12, -6, 0], [6, 11, 0]],
    arms: [arm([-10, -15], [-15, -11], [-9, -16], { z: 'armFront' }), arm([10, -15], [16, -12], [9, -16], { z: 'armFront' })] }),
  // held, buried; the short recoil: the body up 2, the head up 3 (it follows late), the helmet landing back on
  at(STAND, { body: [0, 5], head: [0, 3], sh: [0, 9], st: FACE({ bury: 3 }), legs: SPLAY(-5), ground: [[-11, 11, -1], [-12, -6, 0], [6, 11, 0]],
    arms: [arm([-10, -16], [-14, -15], [-9, -16], { z: 'armFront' }), arm([10, -16], [14, -15], [9, -16], { z: 'armFront' })] }),
];

// the plate stood on its foot at his left flank (screen right), edge on, leaning in against him under his draped shield arm; his chest,
// belly and head open to the front
const BY = { map: 'EDGE', shear: [6, -1] };
export const rest = [
  // blowing out: snout down, ears hanging, the belly sagging; the free arm hangs, the shield arm lies over the plate's top
  at(STAND, { body: [0, 3], head: [0, 2], hv: 'droop', tv: 'sag', sh: [20, 5], st: BY, shz: 'shieldBack', legs: [{ ...L0, hip: [-5, -8] }, { ...R0, hip: [4, -8] }],
    arms: [arm([-10, -18], [-12, -13], [-11, -9]), arm([10, -18], [14, -19], [16, -15], { z: 'armFront', hand: 'none' })] }),
  // drawing in: the shoulders up 2, the ears up, the belly in
  at(STAND, { body: [0, 1], head: [0, -1], sh: [20, 5], st: BY, shz: 'shieldBack', legs: [{ ...L0, hip: [-5, -9] }, { ...R0, hip: [4, -9] }],
    arms: [arm([-10, -20], [-12, -15], [-11, -11]), arm([10, -20], [14, -20], [16, -16], { z: 'armFront', hand: 'none' })] }),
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
  // struck: rocked back, the shield arm loosening
  at(STAND, { body: [0, -2], head: [0, -2], sh: [2, 1], st: FACE({ shear: [9, 1] }) }),
  // staggering: a step back (his right trotter up the screen), the head thrown back to his right, the free arm flung, the plate slipping
  // down his arm
  at(STAND, { body: [-1, -1], head: [-1, -2], helm: [1, -1], sh: [5, 5], st: FACE({ shear: [4, 1] }), legs: [{ ...step(L0, -1, -3), far: true }, R0],
    arms: [arm([-11, -22], [-16, -23], [-19, -20]), arm([9, -22], [13, -18], [15, -13], { z: 'armFront' })] }),
  // knees going: the body 4 lower on knees bent out, leaning to his right, the head lolling; the plate toppling away
  at(STAND, { body: [-3, 4], head: [-2, 0], sh: [9, 8], st: FACE({ shear: [2, 1], bury: 1 }),
    legs: [{ hip: [-9, -7], kn: [-16, -4], x: -12, y: 0 }, { hip: [2, -7], kn: [10, -4], x: 6, y: 0, mirror: true }],
    arms: [arm([-13, -17], [-16, -13], [-16, -9]), arm([7, -17], [11, -13], [12, -9])] }),
  // tipping: on a diagonal, mid-fall, nothing upright; the helmet lifting off; the plate going over
  at(STAND, { whole: ['FALL', -15, -23], headAt: [-11, -23], helmAt: [-12, -24], sh: [12, 10], st: FACE({ rows: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 16, 17], shear: [3, 1] }),
    ground: [[2, 9, 0], [12, 22, -1]] }),
  // down: on his side, the trotters coming up; the helmet off in the air; the plate a pixel off the ground
  at(STAND, { whole: ['TIP', -18, -15], headAt: [-15, -15], helmAt: [-22, -12], sh: [13, 12], st: FACE({ rows: [0, 1, 4, 6, 8, 10, 13, 16, 17] }), ground: [[-17, 4, 0]] }),
  // settled: the plate lands flat, last; he lies still, lower and flatter than he stood
  at(STAND, { whole: ['LIE', -20, -11], headAt: [-17, -10], helmAt: [-24, -2], sh: [13, 15], st: FACE({ rows: [0, 1, 4, 7, 10, 13, 16, 17] }), ground: [[-19, 6, 0], [5, 22, 0]] }),
];
