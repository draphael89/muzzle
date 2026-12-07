// The intern facing N (away from the camera): his own maps and whole poses.
// From behind the tank covers almost all of him (it is nearer the camera, so it sits lower on screen than in the front view) and the
// read is tank, ear tips and tail.
export const view = 'N';
export const ORDER = ['head', 'armF', 'armN', 'legF', 'legN', 'torso', 'hose', 'tank', 'strings', 'tail', 'stars'];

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
  // back: the whole tank, a paper label (W) between the bands; the hose drops from the right of the base (d)
  rest: { a: [7, 14], sy: 8, v: [7, -1], d: [13, 12], m: [
    '....gGGgggh....',
    '..gGggggghhhh..',
    '.gGggggggghhh..',
    '.Gggggggggghhh.',
    'gGggggggggggghh',
    'BBBBBBBBBBBBBbb',
    'GgggWWWWWggghhh',
    'gGggWWWWWgghhhh',
    'ggggggggggggghh',
    'ggggggggggggghh',
    'BBBBBBBBBBBBBbb',
    'gggggggggggghhh',
    '.ggggggggggghh.',
    '..gggggggghhh..',
    '....hhhhhhh....',
  ] },
  sw1: { a: [8, 15], sy: 8, v: [8, -1], d: [15, 13], m: [
    '.....gGGgggh.....',
    '...gGgggggghhh...',
    '.gGgggggggggghh..',
    '.Gggggggggggghhh.',
    'gGggggggggggggghh',
    'ggggggggggggggghh',
    '.BBBBBBBBBBBBBbb.',
    'GggggWWWWWggghhhh',
    'gGgggWWWWWgghhhhh',
    'ggggggggggggggghh',
    'ggggggggggggggghh',
    '.BBBBBBBBBBBBBbb.',
    'gggggggggggggghhh',
    '.gggggggggggghhh.',
    '...gggggggghhh...',
    '.....hhhhhhh.....',
  ] },
  sw2: { a: [9, 16], sy: 8, v: [9, -1], d: [17, 14], m: [
    '......gGGgggh......',
    '...gGggggggghhhh...',
    '..gGggggggggghhhh..',
    '.gGgggggggggggghhh.',
    'gGggggggggggggggghh',
    'Gggggggggggggggghhh',
    '.BBBBBBBBBBBBBBBbb.',
    'GgggggWWWWWggggghhh',
    'gGggggWWWWWgggghhhh',
    'ggggggggggggggggghh',
    'ggggggggggggggggghh',
    'ggggggggggggggggghh',
    '.BBBBBBBBBBBBBBBbb.',
    'ggggggggggggggggghh',
    '.gggggggggggggghhh.',
    '...gggggggggghhh...',
    '......hhhhhhh......',
  ] },
  sw3: { a: [10, 17], sy: 9, v: [10, -1], d: [19, 15], m: [
    '.......gGGgggh.......',
    '....gGggggggghhhh....',
    '..gGggggggggggghhh...',
    '.gGgggggggggggggghh..',
    'gGgggggggggggggggggh.',
    'Gggggggggggggggggghhh',
    'gGggggggggggggggghhhh',
    '..BBBBBBBBBBBBBBBbb..',
    'GggggggWWWWWgggggghhh',
    'gGgggggWWWWWggggghhhh',
    'ggggggggggggggggggghh',
    'ggggggggggggggggggghh',
    'ggggggggggggggggggghh',
    '..BBBBBBBBBBBBBBBbb..',
    'ggggggggggggggggghhhh',
    '.ggggggggggggggggghh.',
    '...gggggggggggghhh...',
    '.......hhhhhhh.......',
  ] },
};
export const FOOT = {
  flat: { a: [1, 0], m: ['pPP', 'pP.'] },
  heel: { a: [1, 0], m: ['PP', 'pp'] },
};
export const PAW = { grip: { a: [0, 0], m: ['pp', 'pp'] } };

export const STAND = {
  head: [0, -11], torso: [0, -5],
  tank: [0, -4], level: 5, tilt: 0, valve: 'rest',
  legs: [{ hip: [-2, -6], knee: [-2, -4], ankle: [-3, -2], f: 'flat' }, { hip: [2, -6], knee: [2, -4], ankle: [2, -2], f: 'flat', mirror: true }],
  arms: [{ sh: [-4, -10], el: [-6, -8], paw: [-5, -6] }, { sh: [4, -10], el: [6, -8], paw: [5, -6] }],
  hose: [[6, -5], [8, -3], [7, -1]],
  tail: [[0, -5], [1, -2], [3, 1], [6, 2], [9, 1]],
};

// ---- the clips, cel by cel. Every number is typed; nothing interpolates between poses. ------------------------------------------------
import { DOWN } from '../maps.js';
const L = (hip, knee, ankle, f, far = false, mirror = false) => ({ hip, knee, ankle, f, far, mirror });
const st = STAND;

// idle: 0 stand; 1 he sinks a pixel, the tank has not followed (the liquid rocks), an ear dips; 2 the tank lands late, he looks back over
// his right shoulder at the gauge (his snout comes round past the tank's neck); 3 back, the tail flicks.
export const idle = [0, 1, 2, 3].map((i) => {
  const b = [0, 1, 0, 0][i], t = [0, 0, 1, 0][i];
  return {
    head: [0, -11 + b, ['rest', 'rest', 'look', 'rest'][i]], torso: [0, -5 + b], tank: [0, -4 + t], tilt: [0, -1, 1, 0][i],
    hose: [[6, -5 + t], [8, -3], [7, -1]],
    tail: [[0, -5], [1, -2], [3, 1], [6 - [0, 0, 1, 0][i], 2 - [0, 1, 1, 0][i]], [9 + [0, -1, -3, 2][i], 1 - [0, 2, 1, 0][i]]],
  };
});

// run, away from the camera: heels flick up alternately (soles showing), the tank bounces a beat behind, the tail whips side to side.
// 0 contact (left foot down), 1 gather (lowest; the tank still up), 2 stretch (both feet up; the tank lands), 3..5 the right foot.
const RB = [0, 2, -1, 0, 2, -1], RT = [-2, 1, 2, -2, 1, 2], LIFT = [0, 0, -2, -3, -3, -1];
export const run = [0, 1, 2, 3, 4, 5].map((i) => {
  const b = RB[i], tb = RT[i], lf = LIFT[i], rf = LIFT[(i + 3) % 6], sw = [2, 3, 2, -2, -3, -2][i]; // never straight down: the tail swings out and lies along the ground
  return {
    head: [0, -10 + [-1, 0, 2, -1, 0, 2][i]], torso: [0, -4 + b], tank: [0, -4 + tb], tilt: [1, 0, -1, -1, 0, 1][i],
    legs: [L([-2, -5 + b], [-2, -4 + lf], [-3, -2 + lf], lf ? 'heel' : 'flat'), L([2, -5 + b], [2, -4 + rf], [2, -2 + rf], rf ? 'heel' : 'flat', false, true)],
    hose: [[6, -5 + tb], [8, -3 + b], [7, -1]],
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
    torso: [0, -5 + d], tank: [[0, -2], [0, -4], [0, -4 + d], [0, -4 + d], [0, -4 + d], [-2, -4 + d]][i].concat(['rest', [0, 0, 1, 2, 3, 3][i]]),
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
  { head: [0, -9, 'cover'], torso: [0, -3], tank: [0, -1], tilt: 1, fx: 'flash',
    legs: [L([-2, -3], [-3, -2], [-4, 0], 'heel'), L([2, -3], [3, -2], [3, 0], 'heel', false, true)],
    hose: [[6, -2], [8, 0], [7, 2]], tail: [[0, -1], [2, 2], [5, 4], [8, 4], [10, 2]], shadow: [[-6, 1, 12, 2]] },
  { order: ['legF', 'legN', 'torso', 'hose', 'tank', 'head', 'tail'],
    head: [0, -10, 'look'], torso: [0, -6], tank: [0, 1], tilt: -2, valve: 'open',
    legs: [L([-2, -8], [-3, -11], [-4, -13], 'heel'), L([2, -8], [3, -11], [4, -12], 'heel', false, true)],
    hose: [[6, 0], [8, 2], [7, 3]], tail: [[2, 0], [5, 2], [9, 2], [12, 1], [14, -1]], shadow: [[-7, 0, 14, 3]] },
];

// stun: sat down facing away, the tank set down behind him (between him and the camera): ears, stars, the valve cap rattling.
export const stun = [0, 1].map((i) => ({
  order: ['head', 'torso', 'hose', 'tank', 'tail', 'stars'],
  head: [0, -9 + i], torso: [0, -2], tank: [0, 0], tilt: i ? 1 : -1, valve: i ? 'open' : 'rest',
  hose: [[6, -1], [8, 1], [7, 2]], tail: [[2, 0], [5, 2], [9, 2], [12, 1], [14 - i * 2, -1]],
  stars: [0, -21, i ? 'b' : 'a'], shadow: [[-7, -1, 14, 3]],
}));

// die: thrown back down the screen (towards the camera). 0 in the air, limbs flung; 1 tumbling, curled; 2 a quarter turn on, about to
// land; 3 lands flat across the screen; 4 the ear flops: the twitch, held.
const NONE = { tank: null, hose: null, nozzle: null, legs: [], arms: [], fx: 'soot' };
export const die = [
  { ...NONE, head: [0, -11, 'cover'], torso: [0, -5], order: ['head', 'torso', 'armF', 'armN', 'legF', 'legN', 'tail'],
    legs: [L([-2, -6], [-4, -4], [-5, -2], 'heel'), L([2, -6], [4, -4], [4, -2], 'heel', false, true)],
    arms: [{ sh: [-4, -10], el: [-7, -12], paw: [-8, -14], f: 'grip' }, { sh: [4, -10], el: [7, -12], paw: [8, -14], f: 'grip' }],
    tail: [[0, -4], [2, -1], [5, 0], [8, -1], [9, -4]], shadow: [[-4, 3, 8, 1]], sock: { head: [0, -19], feet: [[-5, -2], [4, -2]] } },
  { ...NONE, whole: { map: DOWN.ball, at: [0, 0], mirror: true }, tail: [[3, -3], [6, -5], [9, -4], [11, -1]], order: ['whole', 'tail'],
    shadow: [[-3, 6, 7, 1]], sock: { head: [0, -7], feet: [[0, 6]] } },
  { ...NONE, whole: { map: DOWN.ball2, at: [-1, 6], mirror: true }, tail: [[-4, 4], [-7, 2], [-10, 3], [-12, 6]], order: ['whole', 'tail'],
    shadow: [[-5, 7, 9, 2]], sock: { head: [-3, 6], feet: [[-1, -1]] } },
  { ...NONE, whole: { map: DOWN.flat, at: [0, 8] }, tail: [[-7, 6], [-11, 6], [-14, 7], [-16, 5]], order: ['tail', 'whole'],
    shadow: [[-8, 8, 18, 1]], sock: { head: [6, 3], feet: [[-3, 8], [1, 8]] } },
  { ...NONE, whole: { map: DOWN.flat2, at: [0, 8] }, tail: [[-7, 6], [-11, 7], [-14, 7], [-16, 7]], order: ['tail', 'whole'],
    shadow: [[-8, 8, 18, 1]], sock: { head: [6, 4], feet: [[-3, 8], [1, 8]] } },
];
