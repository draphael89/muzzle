// The Defoliant Intern's shared small maps: the valve, the gauge, the nozzle, the stars of a stun. One character per pixel.
// A map is { a: [ax, ay], m }: the anchor pixel lands on the point the pose gives. Checked at load.
import { checkMap } from '../../rig/index.js';
import { K } from './kit.js';

// The valve sits on the tank's crown (anchor = the stem, on the row just above the glass). rest: a brass cap. hot and hot2 alternate on
// the whistle's last four cels: a danger jet over the cap, five wide and four tall, so it reads at 1x from across the room.
export const VALVE = {
  rest: { a: [1, 1], m: ['BBb', '.bb'] },
  hot: { a: [2, 5], m: [
    '.X.X.',
    '..X..',
    '.XXX.',
    'XXXXX',
    '.BBb.',
    '..b..',
  ] },
  hot2: { a: [2, 5], m: [
    'X...X',
    '.XoX.',
    'XoooX',
    '.XoX.',
    '.BBb.',
    '..b..',
  ] },
  open: { a: [1, 1], m: ['...BB', '.bbb.'] }, // the cap knocked loose (hurt, stun): no warning, the brass cap tipped 2 px off the stem
};
// The gauge: a pale face in a brass ring, the needle in the eye's dark. side = seen face on (E), edge = turned away (SE, NE).
export const GAUGE = {
  side: {
    ok: { a: [0, 0], m: ['.bb.', 'beWb', 'bWWb', '.bb.'] },
    up: { a: [0, 0], m: ['.bb.', 'bWeb', 'bWWb', '.bb.'] },
    red: { a: [0, 0], m: ['.bb.', 'bWWb', 'bWeb', '.bb.'] },
  },
  edge: {
    ok: { a: [0, 0], m: ['bb', 'eW', 'WW', 'bb'] },
    up: { a: [0, 0], m: ['bb', 'We', 'WW', 'bb'] },
    red: { a: [0, 0], m: ['bb', 'WW', 'We', 'bb'] },
  },
};
// The spray wand's brass end, by the way it points. Anchor = the grip (under the paw)
export const NOZZLE = {
  r: { a: [0, 0], m: ['BBbb', '...b'] },
  l: { a: [3, 0], m: ['bbBB', 'b...'] },
  dr: { a: [0, 0], m: ['BB.', '.bb', '..b'] },
  dl: { a: [2, 0], m: ['bB.', 'bb.', 'b..'].map((r) => [...r].reverse().join('')) },
  d: { a: [0, 0], m: ['BB', 'bb'] },
};
// A stun's stars: two brass sparks that change places, so they wheel
export const STARS = {
  a: { a: [4, 2], m: ['.B......', 'BBB...b.', '.B...bbb', '......b.'] },
  b: { a: [4, 2], m: ['......B.', '.b...BBB', 'bbb...B.', '.b......'] },
};
for (const set of [VALVE, NOZZLE, STARS, GAUGE.side, GAUGE.edge]) for (const [k, q] of Object.entries(set)) checkMap(K, k, q.m);

// The fallen intern (die): whole-body maps, typed, shared by the views that lie him across the screen. Round 2: no global soot (round 1's
// two-steps-down soot turned him into a grey smear); his own fur, the pink ear, snout, feet and tail stay, with two typed soot patches
// (S). The tail is drawn apart, per cel.
export const DOWN = {
  // tumbling, curled: the apron wrapped round him, the paws tucked, the head out to the right with its round ear up and the snout and nose
  // out, so the ball reads as a rat at 1x and not a ball of fur (round 3)
  ball: { a: [7, 8], m: [
    '....ffff...pp...',
    '..ffFFFFf.pPPp..',
    '.fFFFFFFFfpPPp..',
    'fFAAAAFFFFFppf..',
    'fAAaAAAFFFFeFF..',
    'fAAAAAAfFFFFFFP.',
    'kfAAAAffkffff...',
    '.kfffffpp.pp....',
    '..kkkk..........',
  ] },
  // a quarter turn on: upside down, the feet up, the head down at the right with the ear under it
  ball2: { a: [7, 8], m: [
    '..pp.pp.........',
    '.fFFFFFff.......',
    'fFAAAAFFFFFff...',
    'fAAaAAAFFFFFFFP.',
    'fAAAAAAfFFFeFf..',
    'kfAAAAfffffppf..',
    '.kffffffkfpPPp..',
    '..kkkkkk..pPPp..',
    '..........pp....',
  ] },
  // landed: on his back, head to the right, the belly up under the grey apron; the hind legs bent up at the tail end with the big pink
  // feet at the top, the fore paws curled at the chest, the round ear up behind the skull, the eye shut (kk), the snout tapering to the
  // nose. Round 3: the outside read called round 2 'a slab with pegs', so the belly domes, the legs bend and the head tapers.
  flat: { a: [12, 8], m: [
    'pPPp...pPp.................',
    '.PPp...PPp........fpPf.....',
    '..fFk..fk....Pp..fpPPp.....',
    '...fFk.fFAAAAfk..fpPPpf....',
    '...ffFAAAAAAaAAFFfFFFFF....',
    '..fFAAAAaAAAAAAFFFFFFFkkF..',
    '.fFFAAAAAAAAFFFFFFFFFFFFFFP',
    '.kfffSSffffffffffffffffkk..',
    '..kkkk..kkkkkkkkkkkkkkk....',
  ] },
  // the twitch: the fore paws have dropped onto the belly, the hind feet sag, the ear flopped forward over the eye
  flat2: { a: [12, 8], m: [
    '...........................',
    'pPPp.......................',
    '.PPp...pPp.................',
    '..fFk..PPp.................',
    '...ffFAAAAAAafpFFfFfpPPf...',
    '..fFAAAAaAAAAAAFFFFFfpPPpF.',
    '.fFFAAAAAAAAFFFFFFFFFFFFFFP',
    '.kfffSSffffffffffffffffkk..',
    '..kkkk..kkkkkkkkkkkkkkk....',
  ] },
};
for (const [k, q] of Object.entries(DOWN)) checkMap(K, 'down ' + k, q.m);
// The burst tin: two halves, torn round the band (jagged edge), thrown clear and lying beside him. lid: the top half with the valve stub,
// on its side; cup: the base, open end up, its dark inside showing. Anchor = the bottom middle.
export const HALF = {
  lid: { a: [3, 4], m: [
    '..bB...',
    '.gggghq',
    'ggggghq',
    'tttttq.',
    'gg.tt..',
  ] },
  cup: { a: [3, 3], m: [
    'gg.ttqq',
    'gooooqq',
    'gggghhq',
    '.qqqqq.',
  ] },
};
for (const [k, q] of Object.entries(HALF)) checkMap(K, 'half ' + k, q.m);

// ---- pieces (index.js pieces()): what the blast throws besides the tin's two halves, which are cut from each view's own tank map.
// strap: a torn length of the black rubber strap, two px thick, curling, with its brass buckle; cap: the valve's brass screw cap, blown off
// its stem (the stem stays on the top half of the tin).
export const PIECE = {
  strap: ['.ooo.......', 'oo..oo.....', 'o.....ooo..', 'oo......oBB', '.ooo.....bb'],
  cap: ['.BBb.', 'BBBbb', '.bbb.', '..b..'],
};
for (const [k, q] of Object.entries(PIECE)) checkMap(K, 'piece ' + k, q);
