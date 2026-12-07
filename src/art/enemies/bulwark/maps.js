// The Bulwark's typed maps: one character per pixel, one map PER VIEW. His identity lives here. Checked at load.
// ax, ay = the anchor column and row (the neck point for a head, the top centre for a torso, the seat for a helmet).
import { checkMap } from '../../rig/index.js';
import { K } from './kit.js';

// ---- heads. A boar's head is a wedge that ends in a flat salmon disc. From the front the snout is end-on: a lit bridge down the middle
// widening into the disc, two beady eyes high and wide, pricked ears, the tusks hooking up and out from the corners of the mouth. In
// profile the snout is a long lit ridge to the disc, one ear laid back, one tusk curling up in front of the cheek. From behind there is
// no face: the crest runs down the middle and only the tusk tips show past the jowls.
export const HEAD = {
  S: { ax: 8, ay: 11, m: [
    '.Hh.....k.....hk.',
    '.HNh...kHk...hNk.',
    '..HNhhHHHHhhhNk..',
    '..hhhHHHHHHhhhk..',
    '.hhhHHhHHHhhhhkk.',
    '.hhhehhHHHhhhehk.',
    'hThhhhhHHHhhhhhkk',
    'hTthhhhHHHhhhhhTk',
    'khTthhNNNNNhhhtTk',
    '.khTtNNnNnNNhtTk.',
    '..khTNNNNNNNtTk..',
    '...kkknnnnnkkk...',
    '.....kkkkkkk.....',
  ] },
  SE: { ax: 6, ay: 10, m: [
    '.Hh.......Hk...',
    '.HNh.....HNk...',
    '..HNhHHHHhNk...',
    '..hhHHHHHHhkk..',
    '.hhhhHHHHHhhk..',
    '.hhehhhHHHHhek.',
    'hhhhhhhhHHHHhk.',
    'hThhhhhhhHHHHk.',
    'hTthhhhhhhNNNNT',
    'khTthhhhhNNnNnk',
    '.khTthhhkNNNNk.',
    '...kkkkkkknnk..',
  ] },
  E: { ax: 4, ay: 9, m: [
    '.Hh..............',
    '.HNh.............',
    '.hNhHHH..........',
    'hhhhHHHHHH.......',
    'hhhhhhHHHHHHHH...',
    'hhhhhheHHHHHHHHNN',
    'hhhhhhhhhhThhhhNN',
    'khhhhhhhhhTThhhnN',
    '.khhhhhhkkkTtkkkn',
    '..kkhhhkkk.......',
    '....kkkk.........',
  ] },
  NE: { ax: 7, ay: 10, m: [
    '..Hh......Hk...',
    '..HHh....HHk...',
    '...HhHHkHhhk...',
    '..hHHHHkHHhhk..',
    '.hhHHHHkHhhhhN.',
    '.hhhHHhkhhhhhNN',
    'hhhhhhhkhhhhhkn',
    'hhhhhhhkhhhhhkT',
    'khhhhhhhhhhhhk.',
    '.khhhhhhhhhhkk.',
    '..kkhhhhhhhkk..',
    '....kkkkkkk....',
  ] },
  N: { ax: 7, ay: 10, m: [
    '.Hh...k.k..Hk..',
    '.HHh..kHk.HHk..',
    '..HhhHHkHHhhk..',
    '..hHHHHkHHhhkk.',
    '.hhHHHHkHhhhhk.',
    '.hhhHHhkhhhhhk.',
    'hhhhhhhkhhhhhkk',
    'Thhhhhhkhhhhhkk',
    'Thhhhhhhhhhhhkt',
    '.khhhhhhhhhhkk.',
    '..kkhhhhhhhkk..',
    '....kkkkkkk....',
  ] },
};

// ---- the helmet: a small brass surveyor's pith helmet perched on the crown. The comedy is its size. ax, ay = the middle of the brim.
export const HELM = {
  S: { ax: 3, ay: 2, m: [
    '..BBb..',
    '.BBBbb.',
    'bbbbbbb',
  ] },
  SE: { ax: 3, ay: 2, m: [
    '..BBb...',
    '.BBBbbb.',
    'bbbbbbbb',
  ] },
  E: { ax: 3, ay: 2, m: [
    '..BBb...',
    '.BBBbb..',
    'bbbbbbbb',
  ] },
  NE: { ax: 3, ay: 2, m: [
    '..BBb..',
    '.BBbbbb',
    'bbbbbbb',
  ] },
  N: { ax: 3, ay: 2, m: [
    '..BBb..',
    '.BBbbb.',
    'bbbbbbb',
  ] },
};

// ---- torsos. A barrel of bristle, the hump lit on top, the teal sash from his right shoulder to his left hip. ax = the centre column.
export const TORSO = {
  S: { ax: 12, m: [
    '......HHHHHHHHHHhh......',
    '...HHHHHHHHHHHHhhhhk....',
    '..HSSsHHHHHHHhhhhhhhk...',
    '.hhhSSshhhhhhhhhhhhhkk..',
    '.hhhhSSshhhhhhhhhhhhkk..',
    'hhhhhhSSshhhhhhhhhhhhkk.',
    'hhhhhhhSSshhhhhhhhhhhkk.',
    'hhhhhhhhSSshhhhhhhhhhkk.',
    'khhhhhhhhSSshhhhhhhhhkk.',
    'khhhhhhhhhSSshhhhhhhhkkk',
    'khhhhhhhhhhSSshhhhhhkkkk',
    'kkhhhhhhhhhhSSshhhhhkkkk',
    '.khhhhhhhhhhhSSshhhkkkk.',
    '.kkhhhhhhhhhhhSsshhkkk..',
    '..kkhhhhhhhhhhhsskkkk...',
    '...kkkhhhhhhhhhhkkkk....',
    '.....kkkkkkkkkkkkk......',
  ] },
  SE: { ax: 10, m: [
    '.....HHHHHHHHHh.......',
    '...HHHHHHHHHHHhhk.....',
    '..HSSsHHHHHHhhhhhk....',
    '.hhhSSshhhhhhhhhhkk...',
    '.hhhhSSshhhhhhhhhkk...',
    'hhhhhhSSshhhhhhhhhkk..',
    'hhhhhhhSSshhhhhhhhkk..',
    'hhhhhhhhSSshhhhhhhkk..',
    'khhhhhhhhSSshhhhhhkkk.',
    'khhhhhhhhhSSshhhhhkkk.',
    'khhhhhhhhhhSSshhhkkkk.',
    'kkhhhhhhhhhhSSshhkkkk.',
    '.khhhhhhhhhhhSsskkkk..',
    '.kkhhhhhhhhhhhsskkk...',
    '..kkhhhhhhhhhhhkkk....',
    '...kkkhhhhhhhhkkk.....',
    '.....kkkkkkkkkk.......',
  ] },
  E: { ax: 8, m: [
    '...k.k.HHHHH.....',
    '..kHkHHHHHHHHH...',
    '.kHHHHHHHHHHSSH..',
    'kHHHhhhhhhhhhSSh.',
    '.hhhhhhhhhhhhhSSh',
    'khhhhhhhhhhhhhhSs',
    'khhhhhhhhhhhhhhhs',
    'khhhhhhhhhhhhhhhk',
    'khhhhhhhhhhhhhhhk',
    'kkhhhhhhhhhhhhhhk',
    '.khhhhhhhhhhhhhkk',
    '.kkhhhhhhhhhhhkk.',
    '..kkhhhhhhhhhkk..',
    '...kkkhhhhhkkk...',
    '.....kkkkkkk.....',
  ] },
  NE: { ax: 11, m: [
    '.....HHHHkHHHHhh......',
    '...HHHHHHkHHHHhhhk....',
    '..hHHHHHHkHHhhhSSSk...',
    '.hhhHHHHHkhhhhSSshkk..',
    '.hhhhhHHHkhhhSSshhkk..',
    'hhhhhhhhhkhhSSshhhhkk.',
    'hhhhhhhhhkhSSshhhhhkk.',
    'hhhhhhhhhkSSshhhhhhkk.',
    'khhhhhhhhSSshhhhhhhkk.',
    'khhhhhhhSSshhhhhhhhkkk',
    'khhhhhhSSshhhhhhhhkkkk',
    'kkhhhhSSshhhhhhhhhkkkk',
    '.khhhSSshhhhhhhhhkkkk.',
    '.kkhsSshhhhhhhhhhkkk..',
    '..kkhsshhhhhhhhhkkkk..',
    '...kkkhhhhhhhhkkkk....',
    '.....kkkkkkkkkkk......',
  ] },
  N: { ax: 12, m: [
    '......HHHHHkHHHHhh......',
    '...HHHHHHHHkHHHHhhhk....',
    '..hHHHHHHHHkHHhhhSSSk...',
    '.hhhhHHHHHHkhhhhSSShkk..',
    '.hhhhhhHHHhkhhhSSshhkk..',
    'hhhhhhhhhhhkhhSSshhhhkk.',
    'hhhhhhhhhhhkhSSshhhhhkk.',
    'hhhhhhhhhhhkSSshhhhhhkk.',
    'khhhhhhhhhhSSshhhhhhhkk.',
    'khhhhhhhhhSSshhhhhhhhkkk',
    'khhhhhhhhSSshhhhhhhhkkkk',
    'kkhhhhhhSSshhhhhhhhhkkkk',
    '.khhhhhSSshhhhhhhhhkkkk.',
    '.kkhhhsSshhhhhhhhhhkkk..',
    '..kkhhsshhhhhhhhhhkkkk..',
    '...kkkhhhhhhhhhhkkkk....',
    '.....kkkkkkkkkkkkk......',
  ] },
};

// ---- trotters: dark cloven hooves. Front: the split shows at the toe. Back: the heel and its two dewclaws. Profile: a wedge forward.
// at = where the map's top-left sits from the sole point (x, y = -1 row is the sole).
export const TROT = {
  front: { at: [-2, -2], m: ['.vvv.', 'vv.vv'] },
  back: { at: [-2, -2], m: ['vvvvv', 'v.v.v'] },
  side: { at: [-1, -2], m: ['vvv.', 'vvvv'] },
};
/** forehand trotters, at the end of an arm (top-left from the paw point) */
export const HAND = {
  front: { at: [-1, 0], m: ['vvv', 'v.v'] },
  side: { at: [0, -1], m: ['vv', 'vv'] },
};
/** the tail: a short twist with a dark tuft. at = top-left from the root */
export const TAIL = {
  E: { at: [-3, 0], m: ['.kk', 'kk.', 'k..', 'kk.'] },
  N: { at: [-1, 0], m: ['.k.', 'kHk', '.kk', '..k'] },
};

for (const [n, set] of Object.entries({ HEAD, HELM, TORSO })) for (const [v, q] of Object.entries(set)) checkMap(K, `${n} ${v}`, q.m);
for (const [n, set] of Object.entries({ TROT, HAND, TAIL })) for (const [v, q] of Object.entries(set)) checkMap(K, `${n} ${v}`, q.m);

// ---- the fall: whole-body maps, used by every view (as Bram's are): he goes over to his left, the head ends low on the left.
// at = top-left from the pose's point. TIP = sat down and going over backwards, the trotters coming up; LIE = on his side, lower and
// flatter than he stood, the snout and a tusk on the ground at the left, the trotters stuck out under him.
export const WHOLE = {
  TIP: { m: [
    '...Hh.................',
    '..HNhh.k.k............',
    '.hNhHHHHHkHk..........',
    '.hhhHHHHHHHHHk........',
    '.hhehhHHHHHHHHk.......',
    'NhhhhhhhHHHHHHHk......',
    'NNThhhhhhhSSHHHhk.....',
    'nNTthhhhhhhSSHhhhk....',
    '.nkTthhhhhhhSShhhhk...',
    '...kkhhhhhhhhSShhhhkk.',
    '....kkhhhhhhhhSShhhhkk',
    '.....kkhhhhhhhhsshhhkk',
    '.......kkkhhhhhhhhhkkv',
    '.........kkkkhhhhkkkvv',
    '.............kkkkk.vv.',
  ] },
  LIE: { m: [
    '........k.k.k.k.k...........',
    '...Hh..kHHHHHHHHHHHHHh......',
    '..HNhhHHHHHHHHHHHHHHHHHh....',
    '.hhhhhhHHHHHSSHHHHHHHhhhk...',
    'NhheThhhhhhhhSShhhhhhhhhhk..',
    'NNhTthhhhhhhhhSShhhhhhhhhkk.',
    'nNThhhhhhhhhhhhSShhhhhhhhkk.',
    '.nkkhhhhhhhhhhhhssshhhhhkkk.',
    '...kkkhhhhhhhhhhhhhhhhkkk...',
    '....kkkhhhkk.hhhkkk.hhhk....',
    '......vvv....vvv.....vv.....',
  ] },
  // LIE_B: the same fall seen from behind (N, NE): his back and spine crest to the camera, the sash crossing it, the ear and the
  // back of the helmetless head low on the left, no face or tusk; the trotters' soles stick out under him, a tail curl on the right
  LIE_B: { m: [
    '...k.k.k.k.k.k.k............',
    '..hkHHHHHHHHHHHHHHHh........',
    '.hHHHHHHHHHHHHHHHHHHHh......',
    'hkHHHHHHSShhhhhhhhhhhhh.....',
    'hhhhhhhhhhSShhhhhhhhhhhk.k..',
    'hhhhhhhhhhhhSShhhhhhhhhkk.k.',
    '.hhhhhhhhhhhhhSShhhhhhhhkkk.',
    '..khhhhhhhhhhhhhsshhhhhhhkk.',
    '...kkhhhhhhhhhhhhhhhhhhkkk..',
    '.....kkkhhhkkk.kkhhhkkk.....',
    '.......vvv......vvv.........',
  ] },
};
for (const [v, q] of Object.entries(WHOLE)) checkMap(K, `WHOLE ${v}`, q.m);

// FALL = the missing cel of the death: mid-fall on a diagonal, nothing upright. The trotters still on the ground at the lower right (the
// near one planted, the far one kicked up), the barrel of him slanting up and left at 45 degrees, the head at the top left turned to
// the camera, its snout and near tusk leading the fall. FALL_B is the same fall seen from behind (no face: the crest, the ears, the sash
// across his back). TIP_B is TIP from behind. 22 rows, the trotters' sole on the last.
const pad = (w, rows) => rows.map((r) => r.padEnd(w, '.'));
WHOLE.FALL = { m: pad(28, [
  '....Hh',
  '...HNhh.k.k',
  '..hhNhHHHHHk',
  '.hhhhHHHHHHHk',
  '.hhehhHHHHHHHk',
  'NhhhhhhhHHHHHHk',
  'NNThhhhhhHHHHHHk',
  'nNTthhhhhhHHHHHHk',
  '.nkTthhhhhhSSHHHHk',
  '..kkTthhhhhhSSHHHHk',
  '..kkkhhhhhhhhSSHHHHk',
  '...kkhhhhhhhhhSSHHHHk',
  '...kkhhhhhhhhhhSShHHHk',
  '....kkhhhhhhhhhhSShhHHk',
  '.....kkhhhhhhhhhhSShhhhk',
  '......kkhhhhhhhhhhsshhhhk.kv',
  '.......kkhhhhhhhhhhhhhhhkkkv',
  '........kkkhhhhhhhhhhhhkkhk',
  '..........kkkhhhhhhhhkkkhhk',
  '............kkkkkkkkk.khhk',
  '......................khhk',
  '......................khk',
  '.....................vvv',
]) };
WHOLE.FALL_B = { m: pad(28, [
  '....Hh',
  '...HHhh.k.k',
  '..hhHhHHHHHk',
  '.hhhhHHHHHHHk',
  '.hhhhhHHHHHHHk',
  'hhhhhhhhHHHHHHk',
  'hhhhhhhhhkHHHHHk',
  'khhhhhhhhhkHHHHHk',
  '.khhhhhhhhhkSSHHHk',
  '..kkhhhhhhhhkSSHHHk',
  '..kkkhhhhhhhhkSSHHHk',
  '...kkhhhhhhhhhkSSHHHk',
  '...kkhhhhhhhhhhkSShHHk',
  '....kkhhhhhhhhhhkSShhHk',
  '.....kkhhhhhhhhhhkSShhhk',
  '......kkhhhhhhhhhhkss.hhk.kv',
  '.......kkhhhhhhhhhhhhhhhkkkv',
  '........kkkhhhhhhhhhhhhkkhk',
  '..........kkkhhhhhhhhkkkhhk',
  '............kkkkkkkkk.khhk',
  '......................khhk',
  '......................khk',
  '.....................vvv',
]) };
WHOLE.TIP_B = { m: [
  '...Hh.................',
  '..HHhh.k.k............',
  '.hHhHHHHHkHk..........',
  '.hhhHHHHHHHHHk........',
  '.hhhhhHHHHHHHHk.......',
  'hhhhhhhhHHHHHHHk......',
  'hhhhhhhhhkSSHHHhk.....',
  'khhhhhhhhhkSSHhhhk....',
  '.kkhhhhhhhhkSShhhhk...',
  '...kkhhhhhhhkSShhhhkk.',
  '....kkhhhhhhhkSShhhhkk',
  '.....kkhhhhhhhkssshhkk',
  '.......kkkhhhhhhhhhkkv',
  '.........kkkkhhhhkkkvv',
  '.............kkkkk.vv.',
] };
for (const v of ['FALL', 'FALL_B', 'TIP_B']) checkMap(K, `WHOLE ${v}`, WHOLE[v].m);
