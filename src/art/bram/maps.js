// Bram's drawn maps: one character per pixel, one map PER VIEW. This is where his identity lives. Validated at load.
import { checkMap } from '../rig/index.js';
import { K } from './kit.js';

// Heads. A badger's head is a white wedge with two black stripes that start narrow at the nose, widen through the eyes and end in the ears.
// From the front they converge DOWN to the nose; in three-quarter the near stripe is a long diagonal and the far one is nearly upright; in
// profile one stripe runs from the ear through the eye to the nose; from behind there is no face at all: a white crown stripe between the
// black ears, then grizzled fur down to the nape and a white ruff at each cheek.
// `ax` = the column of the neck axis, `ay` = the row that sits on the neck point.
export const HEAD = {
  S: { ax: 7, ay: 10, m: [
    '..wM.......wM..',
    '.wMMM.WWW.wMMM.',
    '.MMMMWWWWWMMMM.',
    '.WMMMMWWWMMMMw.',
    'WWwMMMWWWMMMwwm',
    'WwwwMeMWMeMwwwm',
    'WwwwwMMWMMwwwwm',
    '.wwwwwMWMwwwwm.',
    '.wwwwwwnwwwwwm.',
    '..wwwwnnnwwwm..',
    '...mwwwnwwmm...',
    '.....mmmmm.....',
  ] },
  SE: { ax: 7, ay: 10, m: [
    '..wM.....wM....',
    '.wMMM.WWWMMM...',
    '.MMMMWWWWWMMM..',
    '.WMMMMWWWWMMMw.',
    'WWwMMMMWWWWMMwm',
    'WwwwMMeMWWWMeMm',
    'WwwwwMMMWWWMMwm',
    '.wwwwwwMMWWMwm.',
    '.wwwwwwwwMnnwm.',
    '..wwwwwwwnnnm..',
    '...mwwwwwwnmm..',
    '.....mmmmmm....',
  ] },
  E: { ax: 5, ay: 10, m: [
    '..wMM..........',
    '.wMMMM.WWWW....',
    '.WMMMMWWWWWWW..',
    'WWWMMMMWWWWWWW.',
    'WWwwMMMMMWWWWWW',
    'WwwwwwMMMMMWWWW',
    'wwwwwwwMMeMMMWn',
    'wwwwwwwwwMMMMnn',
    'wwwwwwwwwwwwmmn',
    '.mwwwwwwwwwwmm.',
    '..mmwwwwwwmm...',
    '....mmmmmm.....',
  ] },
  NE: { ax: 7, ay: 10, m: [
    '...wM.....Mw...',
    '..wMMM.WWWMMw..',
    '..MMMMWWWWMMM..',
    '.MMMMMWWWWMMMW.',
    'wMMMFFFWWMMMMWW',
    'wwMFFFFFWMMeMWn',
    'wwFFFFffffMMMwn',
    '.wFFfffffffMwwm',
    '.wFfffffffkwwm.',
    '..ffffffffkkm..',
    '...ffffffkk....',
    '....kffffk.....',
  ] },
  N: { ax: 7, ay: 10, m: [
    '..wM.......Mw..',
    '.wMMM.WWW.MMMw.',
    '.MMMMWWWWWMMMM.',
    '.MMMMMWWWMMMMM.',
    'wMMMMFFWFFMMMMm',
    'wwMMFFFFFFFMMwm',
    'wwMFFFFfffffMwm',
    '.wwFFfffffffwm.',
    '.wwFfffffffkwm.',
    '..wfffffffkkm..',
    '...fffffffkk...',
    '....kffffkk....',
  ] },
};

// Trunks: a pear in a leather vest, widest at the belt. From the front the vest opens on a wedge of dark chest fur; from behind it is one
// panel with a centre seam. `ax` = the column of the body axis. Row 0 sits on the shoulder line.
export const TORSO = {
  S: { ax: 8, m: [
    '....llllllll....',
    '..LLllkkkklllj..',
    '.LLlllkkkkllljj.',
    '.Lllllkkkkllljj.',
    'LLlllllkklllljjj',
    'Lllllllkkllllljj',
    'Llllllllllllljjj',
    'jjgjjjjggjjjjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..ffffkkkkfffk..',
  ] },
  SE: { ax: 8, m: [
    '....llllllll....',
    '..LLlllkkkkllj..',
    '.LLllllkkkklljj.',
    '.Lllllllkkklljj.',
    'LLlllllllkklljjj',
    'Llllllllllkllljj',
    'Llllllllllllljjj',
    'jjjjgjjjjjggjjjj',
    'Fffffffffffffkkk',
    '.Ffffffffffffkk.',
    '..fffffkkkkffk..',
  ] },
  E: { ax: 6, m: [
    '...lllllll...',
    '.LLllllllkk..',
    'LLlllllllkkk.',
    'Llllllllllkk.',
    'Lllllllllllkk',
    'Llllllllllljj',
    'Llllllllllljj',
    'jjjjjjjjjjgjj',
    'Fffffffffffff',
    '.Fffffffffffk',
    '..ffffffffkk.',
  ] },
  NE: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.LLllllllllllljj',
    '.Llllljlllllllj.',
    'LLllllljlllllljj',
    'Llllllljlllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjgjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..fffkkkkffffk..',
  ] },
  N: { ax: 8, m: [
    '....llllllll....',
    '..LLlllllllllj..',
    '.LLllllllllllljj',
    '.Llllllljlllllj.',
    'LLlllllljllllljj',
    'Lllllllljllllljj',
    'Llllllllllllljjj',
    'jjjjjjjjjjjjjjjj',
    'FFffffffffffffkk',
    '.Fffffffffffkkk.',
    '..ffffkkkkfffk..',
  ] },
};

// The scarf where it wraps the neck. From the front the jaw sits over it and it shows as a V under the chin; from behind it is a whole
// band with the knot on the nape.
export const COLLAR = {
  S: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RRrrrrrrrrd.', '...Rrrrrdd...'] },
  SE: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RRrrrrrrrdd.', '....Rrrrrdd..'] },
  E: { ax: 5, m: ['.RRrrrrrrd.', 'RRRrrrrrrdd', '.Rrrrrrrdd.', '..rrrrdd...'] },
  NE: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RrRRrrrrrrd.', '...rRRrd.....'] },
  N: { ax: 6, m: ['.RRRrrrrrrrd.', 'RRRrrrrrrrrrd', '.RrrrRRrrrrd.', '....rRRrd....'] },
};

// Paws. Dark, broad. Front: toes toward the camera; back: a heel block; profile: a wedge pointing forward (right).
export const FOOT = { front: ['.Ffff.', 'kffffk'], back: ['.ffff.', '.kkkk.'], side: ['.Fff..', 'kfffff'] };
export const HAND = { near: ['Ff', 'fk'], far: ['fk', 'kk'] };
// The stub of a tail: profile and from behind. Grizzled, never white.
export const STUB = { E: ['Ff.', 'Fff', '.fk'], N: ['.FF.', 'Fffk', '.fk.'] };

// The roll: Bram curled into a wheel. Going round the rim: head, scarf, vest, rump, feet. Four quarter turns, typed, never rotated.
// SIDE rolls to the right (clockwise on screen). FRONT rolls toward the camera: what was on top comes down the face of the wheel.
export const BALL = {
  side: [[
    '.....lllRR.....',
    '...LLlllRRRr...',
    '..LLllllrRRrW..',
    '.FLlllljrrrWWM.',
    '.FFllljjkrWMMW.',
    'FFFfljjkkkWMeMw',
    'FFffffkkkkwMMwn',
    'Fffffffkkkwwwnn',
    '.fffffffkkkwwm.',
    '.ffffffkkkkkmm.',
    '..ffffkkkkkkk..',
    '...fkkkkkkkk...',
    '.....kkkkk.....',
  ], [
    '.....FFFll.....',
    '...FFFFfllll...',
    '..FFFfffllllL..',
    '.kFFffffjlllll.',
    '.kkffffkjjllll.',
    'kkkkffkkkjjlllj',
    'kkkkkkkkkrrjjjj',
    'kkkwwkkkrRRrrjj',
    '.wwMMwkkrRRRrd.',
    '.wMeMMwwrrRRrd.',
    '..nMMWWwwrrrd..',
    '...nnwWWWmm....',
    '.....mmmm......',
  ], [
    '.....nwkkk.....',
    '...nnWWwkkkk...',
    '..wMMWWwkkkkk..',
    '.WMeMMwwkkkkkf.',
    '.WWMMwwkkkkkff.',
    'RRwwwwkkkkkffff',
    'RRRrwkkkkkfffFf',
    'rRRrrkkkjjffffk',
    '.rrrrjjjjllfff.',
    '.drrjjlllllffk.',
    '..djjllllllfk..',
    '...jjlllllkk...',
    '.....jjjjj.....',
  ], [
    '.....RRWWn.....',
    '...RRRrWWMnn...',
    '..RRRrrwMMeMw..',
    '.LlRrrwwWMMWWw.',
    '.Llllrkkwwwwwm.',
    'LLllljkkkkwwmmk',
    'Llllljjkkkkkkkk',
    'lllljjfkkkkkkkk',
    '.lljjfffkkkkkk.',
    '.jjffffffkkkkk.',
    '..fFffffffkkk..',
    '...ffffffffk...',
    '.....fffkk.....',
  ]],
  front: [[
    '.....RRRRr.....',
    '...RRRRRRrrr...',
    '..wMFFFWFFFMw..',
    '.wMMMFWWWFMMMw.',
    '.MMMMMWWWMMMMM.',
    'wMMMMWWWWWMMMMm',
    'wwMMMWWWWWMMMwm',
    'wwwMMMWWWMMMwwm',
    '.wwwMMWWWMMwwm.',
    '.wwwwMMWMMwwwm.',
    '..wwwwMnMwwwm..',
    '...mwwnnnwmm...',
    '.....mmmmm.....',
  ], [
    '.....lllll.....',
    '...LLlllllll...',
    '..LLllllllllj..',
    '.LLllllljlllljj',
    '.Lllllljjllllj.',
    'RRRrrrrrrrrrrrd',
    'RRRRrrrrrrrrrdd',
    'rRRrrrrrrrrrrdd',
    '.rFFFFFWFFfffd.',
    '.MMMFFWWWFfMMM.',
    '..MMMMWWWMMMM..',
    '...wMMWWWMMw...',
    '.....MWWWM.....',
  ], [
    '.....FFFFf.....',
    '...FFFFFffff...',
    '..FFFffffffkk..',
    '.jjjjjjjjjjjjj.',
    '.Llllllljllljj.',
    'LLlllllljlllljj',
    'Lllllllljlllljj',
    'Llllllllllllljj',
    '.Llllllllllljj.',
    '.RRRrrrrrrrrrd.',
    '..RRrrrrrrrdd..',
    '...rrrrrrddd...',
    '.....rrrdd.....',
  ], [
    '.....kkkkk.....',
    '...kkfkkkfkk...',
    '..kkkkkkkkkkk..',
    '.kkFFffkffffkk.',
    '.FFFffffffffkk.',
    'FFFfffFFfffffkk',
    'FFfffFffkffffkk',
    'Fffffffkkfffkkk',
    '.fffffffffffkk.',
    '.jjjjjjjjjjjjj.',
    '..llllljllljj..',
    '...lllljlljj...',
    '.....lljjj.....',
  ]],
};

// Down: face first in the grass, head toward the way he was facing (right), eyes shut. One drawing, mirrored for the west side.
export const DOWN = [
  '..........lll......M..M.',
  '.......LLlllllj...wMMwMM',
  '.....LLlllllllljRRWMMWMM',
  '...FFflllllllljjRRWWMWWM',
  '..FfffjjjjjjjjjrRwwMMMww',
  '.kffffffffffffkrrwwwMwwn',
  'kkkfffffffffkkkdrmwwwwnn',
  'kk..kkkkkkkkk....mmwwmm.',
];

for (const [n, set] of Object.entries({ HEAD, TORSO, COLLAR })) for (const [v, o] of Object.entries(set)) checkMap(K, `${n}.${v}`, o.m);
for (const [n, set] of Object.entries({ FOOT, HAND, STUB })) for (const [v, m] of Object.entries(set)) checkMap(K, `${n}.${v}`, m);
for (const [v, set] of Object.entries(BALL)) set.forEach((m, i) => checkMap(K, `BALL.${v}.${i}`, m));
checkMap(K, 'DOWN', DOWN);

// ---- second pass: a pose is a choice of maps, never a rotation. Heads carry a tilt, torsos a lean, paws an angle. Typed by hand.
/** tilted heads by view. Ed = nose down (a lunge, a landing), Eu = nose up (a coil, a blow taken). ax, ay = the neck point */
export const HEADV = { E: {
  Ed: { ax: 5, ay: 11, m: [
    '..wMM..........',
    '.wMMMM.........',
    '.WMMMMWWWW.....',
    'WWWMMMMWWWWW...',
    'WWwwMMMMWWWWWW.',
    'WwwwwMMMMMWWWWW',
    'wwwwwwwMMMMWWWW',
    'wwwwwwwwMMeMMWW',
    'wwwwwwwwwwMMMMn',
    '.mwwwwwwwwwMMnn',
    '..mmwwwwwwwwmmn',
    '....mmwwwwwmm..',
    '......mmmmm....',
  ] },
  Eu: { ax: 5, ay: 10, m: [
    '...wM....WWW...',
    '..wMMM.WWWWWWW.',
    '.wMMMMWWWWWWWWW',
    '.WMMMMMWWWWWWWW',
    'WWWwMMMMMMWWWWn',
    'WWwwwwMMMMeMMnn',
    'WwwwwwwwwMMMmmn',
    'wwwwwwwwwwwwmm.',
    'wwwwwwwwwwwmm..',
    '.mwwwwwwwwmm...',
    '..mmwwwwwmm....',
    '....mmmmm......',
  ] },
} };
/** leaning torsos by view, 15 wide so each is stamped from the same column (ax 7 = the spine at the belt). l1, l2 = leaning 1, 2 px into the
 *  run; b1 = leaning back; lo = crouched (a row shorter, the rump a pixel wider) */
export const TORSOV = { E: {
  l1: { ax: 7, m: [
    '.....lllllll...',
    '...LLllllllkk..',
    '..LLlllllllkkk.',
    '..Llllllllllkk.',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  l2: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Llllllllllkk.',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  b1: { ax: 7, m: [
    '...lllllll.....',
    '.LLllllllkk....',
    'LLlllllllkkk...',
    'Llllllllllkk...',
    '.Lllllllllllkk.',
    '.Llllllllllljj.',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    '.Fffffffffffff.',
    '..Fffffffffffk.',
    '...ffffffffkk..',
  ] },
  lo: { ax: 7, m: [
    '......lllllll..',
    '....LLllllllkk.',
    '...LLlllllllkkk',
    '..Lllllllllllkk',
    '..Llllllllllljj',
    '.Llllllllllljj.',
    '.jjjjjjjjjjgjj.',
    'FFfffffffffffff',
    '.Fffffffffffffk',
    '..fffffffffkkk.',
  ] },
} };
/** side paws by how the foot meets the ground. at = where the map's top-left sits from the ankle. flat: the sole row is ankle + 2 */
export const FOOTS = {
  flat: { at: [-2, 1], m: ['.Fff..', 'kfffff'] },
  heel: { at: [-2, 0], m: ['....Ff', '.Ffff.', 'kff...'] }, // heel strike: toe up
  toe: { at: [-2, 0], m: ['kF....', '.fff..', '..ffff'] }, // push off: heel up, toes down
  air: { at: [-1, 0], m: ['kF.', 'ff.', '.ff', '..f'] }, // kicked up behind: the sole faces back
  tuck: { at: [-2, 1], m: ['.Fff.', 'kffff'] }, // swinging through, level and small
};
for (const v of Object.values(HEADV)) for (const [k, q] of Object.entries(v)) checkMap(K, 'head ' + k, q.m);
for (const v of Object.values(TORSOV)) for (const [k, q] of Object.entries(v)) checkMap(K, 'torso ' + k, q.m);
for (const [k, q] of Object.entries(FOOTS)) checkMap(K, 'foot ' + k, q.m);
