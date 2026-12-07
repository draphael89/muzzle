// The intern facing N (away from the camera): his own maps and whole poses.
// From behind the tank covers almost all of him (it is nearer the camera, so it sits lower on screen than in the front view) and the
// read is tank, ear tips and tail.
export const view = 'N';
export const ORDER = ['head', 'armF', 'armN', 'legF', 'legN', 'torso', 'tail', 'hose', 'tank', 'strings', 'stars'];

export const HEAD = {
  rest: { a: [6, 9], m: [
    '.ppp....ppp..',
    'pPPpp..ppPPp.',
    'pPPpp..ppPPp.',
    'pPppfFFfpppp.',
    '.ppfFFFFfpp..',
    '.ffFFFFFFff..',
    '..FFFFFFffk..',
    '..fFFFFfffk..',
    '...ffffffk...',
    '....kkkkk....',
  ] },
  // looking over his right shoulder at the gauge: the snout and an eye come round past the tank's neck
  look: { a: [6, 9], m: [
    '..ppp..ppp...',
    '.pPPpp.pPPp..',
    '.pPPpfFfpPp..',
    '..ppFFFFFfeFP',
    '..fFFFFFFFfPP',
    '..fFFFFFFfkk.',
    '..fFFFFFffk..',
    '..fFFFFfffk..',
    '...ffffffk...',
    '....kkkkk....',
  ] },
  // ears pressed flat out to the sides (his paws over them)
  cover: { a: [6, 6], m: [
    'pp.......pp..',
    'pPpp...ppPp..',
    '.ppfFFFfpp...',
    '..fFFFFFff...',
    '..fFFFFfffk..',
    '...ffffffk...',
    '....kkkkk....',
  ] },
};
export const TORSO = {
  rest: { a: [4, 7], m: [
    '..fFFFf..',
    '.fFFFFFf.',
    'fFFFFFfff',
    'fFFFFFfff',
    'fFFFFffff',
    'fFFFfffkk',
    '.fffffkk.',
    '..kkkkk..',
  ] },
};
export const APRON = {};
export const TANK = {
  // round 2, from behind: the whole tin, no wider than his back plus a pixel each side, from his shoulders to his hips. The straps (o) come
  // up off its top over his shoulders; one wide teal band with a brass clasp (the one detail); the valve on the right shoulder; the hose
  // drops from the base on the right. sw1-sw3: the tin bulges round the band, which keeps its width.
  rest: { a: [4, 10], v: [5, 0], d: [7, 9], m: [
    '.o.....o.',
    '..ggghq..',
    '.gggggghq',
    'ggggggghq',
    'ttBBttttt',
    'ttbbttttt',
    'ggggggghq',
    'ggggggghq',
    'ggggggghq',
    '.gggggghq',
    '..qqqqq..',
  ] },
  sw1: { a: [6, 11], v: [10, 1], d: [10, 10], m: [
    '...o....o....',
    '..ogggggghq..',
    '.gogggggghhq.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.tttBBtttttt.',
    '.tttbbtttttt.',
    'ggggggggghhhq',
    'ggggggggghhhq',
    'ggggggggghhhq',
    '.gggggggghhq.',
    '...qqqqqqq...',
  ] },
  sw2: { a: [7, 13], v: [12, 1], d: [12, 12], m: [
    '....o....o.....',
    '...oggggggghq..',
    '.gogggggggghhq.',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '..tttBBtttttt..',
    '..tttbbtttttt..',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    'gggggggggghhhqq',
    '.gggggggggghhq.',
    '...gggggghhq...',
    '....qqqqqqq....',
  ] },
  sw3: { a: [8, 14], v: [13, 1], d: [14, 13], m: [
    '.....o....o......',
    '....oggggggghq...',
    '..gogggggggghhq..',
    '.ggggggggggghhhq.',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '...tttBBtttttt...',
    '...tttbbtttttt...',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    'gggggggggggghhhqq',
    '.ggggggggggghhhq.',
    '..gggggggggghhq..',
    '....qqqqqqqqq....',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['pPP', 'pP.'] },
  heel: { a: [1, 0], m: ['PP', 'pp'] },
};
export const PAW = { grip: { a: [0, 0], m: ['pp', 'pp'] } };

export const STAND = {
  head: [0, -11], torso: [0, -5],
  tank: [0, -3], valve: 'rest',
  legs: [{ hip: [-2, -6], knee: [-2, -4], ankle: [-3, -2], f: 'flat' }, { hip: [2, -6], knee: [2, -4], ankle: [2, -2], f: 'flat', mirror: true }],
  arms: [{ sh: [-4, -10], el: [-7, -8], paw: [-7, -5], f: 'grip' }, { sh: [4, -10], el: [7, -8], paw: [7, -5], f: 'grip' }],
  hose: [[4, -4], [6, -3], [7, -1]],
  tail: [[0, -5], [1, -2], [3, 1], [6, 2], [9, 1]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false, mirror = false) => ({ hip, knee, ankle, f, far, mirror });
const st = STAND;

// idle: 0 stand; 1 he hitches the pack up with a shrug: the tin and its straps jump 2 px; 2 the pack drops back, he looks back over his
// right shoulder at it (his snout comes round past his ear); 3 back, the tail flicks. Every move is 0 or 2+ px.
export const idle = [0, 1, 2, 3].map((i) => {
  const t = [0, -2, 0, 0][i];
  return {
    head: [0, -11, ['rest', 'rest', 'look', 'rest'][i]], tank: [0, -3 + t],
    tail: [[0, -5], [1, -2], [3, 1], [6 - [0, 0, 2, 0][i], 2 - [0, 2, 2, 0][i]], [9 + [0, -2, -4, 2][i], 1 - [0, 3, 2, 0][i]]],
  };
});

// run, away from the camera: heels flick up alternately (soles showing), the tank bounces a beat behind, the tail whips side to side.
// 0 contact (left foot down), 1 gather (lowest; the tank still up), 2 stretch (both feet 3-4 px clear of the ground; the tank lands),
// 3..5 the right foot. Each cel's ankles are typed: [left lift, right lift] above the standing ankle.
const RB = [0, 2, -2, 0, 2, -2], RT = [-2, 0, 2, -2, 0, 2], LIFT = [[0, 3], [0, 2], [3, 4], [3, 0], [2, 0], [4, 3]];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], [lf, rf] = LIFT[i], sw = [2, 3, 2, -2, -3, -2][i]; // never straight down: the tail swings out and lies along the ground
  const leg = (x, ax, lift, mirror) => ({ ...L([x, -5 + b], [x, Math.min(-3 - lift, -4 + b)], [ax, -2 - lift], lift ? 'heel' : 'flat', false, mirror), heel: lift > 0 });
  return {
    order: ['head', 'armF', 'armN', 'legF', 'legN', 'torso', 'tail', 'hose', 'tank', 'strings', 'heels'],
    head: [0, -11 + b], torso: [0, -5 + b], tank: [0, -3 + tb],
    legs: [leg(-2, -3, lf, false), leg(2, 2, rf, true)],
    arms: [{ sh: [-4, -10 + b], el: [-7, -8 + b - sw], paw: [-7, -6 + b - sw], f: 'grip' }, { sh: [4, -10 + b], el: [7, -8 + b + sw], paw: [7, -6 + b + sw], f: 'grip' }].map((a) => ({ ...a, el: [a.el[0], Math.min(a.el[1], -6 + b)], paw: [a.paw[0], Math.min(a.paw[1], -4 + b)] })),
    hose: [[4, -4 + tb], [6, -3 + b], [7, -1]],
    tail: [[0, -4], [sw >> 1, -1], [sw, 1], [sw * 2, 2], [sw * 3, 1]],
    shadow: [[-5, -1, 10, 2]],
  };
});

// whistle: 0 skid: heels dug in towards the camera, leaning back, the tank sagging down his back; 1 looks back over his shoulder at it;
// 2 swell 1, hot; 3 swell 2, strobe, he crouches; 4 swell 3, paws over his ears (they show at the tank's shoulders); 5 shaking, strobe.
const WB = [0, 0, 1, 2, 3, 3];
export const whistle = [0, 1, 2, 3, 4, 5].map((i) => {
  const d = WB[i], cover = i >= 4;
  return {
    order: cover ? ['head', 'legF', 'legN', 'torso', 'armF', 'armN', 'hose', 'tank', 'strings', 'tail'] : undefined,
    head: i === 0 ? [0, -10] : i <= 2 ? [0, -11 + d, 'look'] : i === 3 ? [0, -10] : [0, -11, 'cover'],
    torso: [0, -5 + d], tank: [[0, -1], [0, -3], [0, -3 + d], [0, -3 + d], [0, -3 + d], [-2, -3 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
    level: [6, 6, 6, 7, 8, 8][i], boil: [0, 1, 2, 1, 2, 1][i], valve: ['rest', 'rest', 'hot', 'hot2', 'hot', 'hot2'][i],
    legs: i === 0 ? [L([-2, -5], [-3, -3], [-4, -1], 'heel'), L([2, -5], [3, -3], [3, -1], 'heel', false, true)] : st.legs,
    arms: cover ? [{ sh: [-4, -12], el: [-8, -14], paw: [-7, -17], f: 'grip' }, { sh: [4, -12], el: [8, -14], paw: [6, -17], f: 'grip' }] : st.arms,
    hose: [[6, -5 + d], [8, -3], [7, -1]],
    tail: [[0, -5], [1 - (i & 1), -2], [3 - (i & 1) * 2, 1], [6 - (i & 1) * 3, 2], [9 - (i & 1) * 3, 1 + (i & 1)]],
  };
});

// hurt: 0 the flash: thrown back towards the camera, ears flung up; 1 bowled over backwards onto the tank, which lies nearer the camera:
// his head and ears over its neck, his feet kicking up beyond it.
export const hurt = [
  { head: [0, -9, 'cover'], torso: [0, -3], tank: [0, 0], tilt: 1, fx: 'flash',
    legs: [L([-2, -3], [-3, -2], [-4, 0], 'heel'), L([2, -3], [3, -2], [3, 0], 'heel', false, true)],
    hose: [[6, -2], [8, 0], [7, 2]], tail: [[0, -1], [2, 2], [5, 4], [8, 4], [10, 2]], shadow: [[-6, 1, 12, 2]] },
  { order: ['legF', 'legN', 'torso', 'hose', 'tank', 'head', 'tail'],
    head: [0, -10, 'look'], torso: [0, -6], tank: [0, 2], tilt: -2, valve: 'open',
    legs: [L([-2, -8], [-3, -11], [-4, -13], 'heel'), L([2, -8], [3, -11], [4, -12], 'heel', false, true)],
    hose: [[6, 0], [8, 2], [7, 3]], tail: [[2, 0], [5, 2], [9, 2], [12, 1], [14, -1]], shadow: [[-7, 0, 14, 3]] },
];

// stun: sat down facing away, the tank set down behind him (between him and the camera): ears, stars, the valve cap rattling.
export const stun = [0, 1].map((i) => ({
  order: ['head', 'torso', 'hose', 'tank', 'tail', 'stars'],
  head: [-1 + 2 * i, -9], torso: [0, -2], tank: [0, 1], tilt: i ? 1 : -1, valve: i ? 'open' : 'rest',
  hose: [[6, -1], [8, 1], [7, 2]], tail: [[2, 0], [5, 2], [9, 2], [12, 1], [14 - i * 2, -1]],
  stars: [0, -21, i ? 'b' : 'a'], shadow: [[-7, -1, 14, 3]],
}));

// die: thrown back down the screen (towards the camera). 0 in the air, limbs flung; 1 tumbling, curled; 2 a quarter turn on, about to
// land; 3 lands flat across the screen; 4 the ear flops: the twitch, held.
const NONE = { tank: null, hose: null, nozzle: null, strings: null, legs: [], arms: [] };
export const die = [
  { ...NONE, head: [0, -11, 'cover'], torso: [0, -5], bits: [[-11, -15, 'lid'], [10, -13, 'cup']], order: ['head', 'torso', 'armF', 'armN', 'legF', 'legN', 'tail', 'bits'],
    legs: [L([-2, -6], [-4, -4], [-5, -2], 'heel'), L([2, -6], [4, -4], [4, -2], 'heel', false, true)],
    arms: [{ sh: [-4, -10], el: [-7, -12], paw: [-8, -14], f: 'grip' }, { sh: [4, -10], el: [7, -12], paw: [8, -14], f: 'grip' }],
    tail: [[0, -4], [2, -1], [5, 0], [8, -1], [9, -4]], shadow: [[-4, 3, 8, 1]], sock: { head: [0, -19], feet: [[-5, -2], [4, -2]] } },
  { ...NONE, whole: { map: DOWN.ball, at: [0, -3], mirror: true }, bits: [[-8, -12, 'lid'], [11, -3, 'cup']], tail: [[3, -6], [6, -8], [9, -7], [11, -4]], order: ['bits', 'tail', 'whole'],
    shadow: [[-4, -1, 9, 1], [-10, 0, 4, 1], [9, 0, 5, 1]], sock: { head: [0, -10], feet: [[0, -3], [0, -3]] } },
  { ...NONE, whole: { map: DOWN.ball2, at: [-1, 2], mirror: true }, bits: [[-14, -2, 'lid'], [12, 4, 'cup']], tail: [[2, -1], [5, -3], [8, -2], [10, 1]], order: ['bits', 'tail', 'whole'],
    shadow: [[-5, 2, 9, 1], [-16, 3, 5, 1], [9, 5, 7, 1]], sock: { head: [1, 2], feet: [[-1, -5], [-1, -5]] } },
  { ...NONE, whole: { map: DOWN.flat, at: [0, 3] }, bits: [[-14, 8, 'lid'], [16, 3, 'cup']], tail: [[-8, 1], [-12, 1], [-15, 2], [-17, 0]], order: ['bits', 'tail', 'whole'],
    shadow: [[-12, 3, 24, 1], [-17, 9, 7, 1], [13, 4, 7, 1]], sock: { head: [4, -5], feet: [[-8, -4], [-2, -4]] } },
  { ...NONE, whole: { map: DOWN.flat2, at: [0, 3] }, bits: [[-14, 8, 'lid'], [16, 3, 'cup']], tail: [[-8, 1], [-12, 1], [-15, 2], [-17, 2]], order: ['bits', 'tail', 'whole'],
    shadow: [[-12, 3, 24, 1], [-17, 9, 7, 1], [13, 4, 7, 1]], sock: { head: [4, -5], feet: [[-8, -4], [-2, -4]] } },
];
