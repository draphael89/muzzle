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

// The fallen intern (die): whole-body maps, typed, shared by the views. Round 4 (the third blind read: the body on his back was "a long
// thin bar... a twig or a dead worm", the tumble "a ball-blob", the tin halves "bread"): he now ends on his SIDE, a pear of a body, the
// haunch high and round at the tail end, the shoulder lower, the head a wedge with its one round ear up and the nose at the ground, the eye
// a shut dash, the grey apron over his belly, one hind foot and one fore paw pink on the ground. The tail is drawn apart, per cel. Anchor
// = the bottom middle (the row he lies on). Lit from the upper left: the haunch's top is the light mass, the belly row the shade.
export const DOWN = {
  // turning over in the air (cel 1): on his back for a moment, the four pink feet up, the grey apron to the sky, the head thrown back to
  // the right with the nose up and the round ear hanging under it, so the head and ear read in every view
  turn: { a: [8, 8], m: [
    '.pPp.....pPp......',
    '..fk.....fk...PP..',
    '..fFAAAAAAAffFFFP.',
    '.fFFAAaAAAAAFFFFf.',
    'fFFFFFFFFFFFFFeFFf',
    'fFFFFFFFFFFFFFFFff',
    '.kffffffffffffppf.',
    '..kkkkkkkkk.fpPPpf',
    '.............fppf.',
  ] },
  // landed on his side (cel 2): the squash, a pixel lower and two longer than at rest, the ear knocked flat back along the skull
  land: { a: [10, 9], m: [
    '..fFFFFFFFFf.........',
    'fFFFFFFFFFf......ff..',
    'fFFFFFfFFFFf....fpPf.',
    'fFFFFFFfFFFFf...fpPPf',
    'ffFFFFFFkkfFff.fFfpf.',
    'kffFFFFfkkffffFFFFFf.',
    'kfffFFffkkfffffFFeeFf',
    'kfffffffkkAAAAffFFFfP',
    '.kfffffAAAAaAAffffpPP',
    '..kkkpPPppaaakpPpkk..',
  ] },
  // at rest on his side (cels 3 and 4): 11 px high at the haunch, 20 long. Round 5 (a blind read called round 4's body "loaf-like"): the
  // back slopes from the high haunch to the shoulder, the thigh is a crease (f) on the haunch with the hind foot under the knee, a notch
  // at the neck parts the shoulder from the head, the head a wedge under its ear with the shut eye and the nose at the
  // ground; the lit fur on the back and round the thigh, the flank in the body tone so he holds on bright grass (a read: 'a smudge' there)
  side: { a: [10, 10], m: [
    '...fFFFf............',
    '.fFFFFFFFf..........',
    'fFFFFFFFFf......ff..',
    'fFFFFFfFFFf....fpPf.',
    'fFFFFFFfFFFf...fpPPf',
    'ffFFFFFFkfFff.fFfpf.',
    'kffFFFFfkffffFFFFFf.',
    'kfffFFffkfffffFFeeFf',
    'kfffffffkAAAAffFFFfP',
    '.kfffffAAAaAAffffpPP',
    '..kkkpPPpaaakpPpkk..',
  ] },
};
for (const [k, q] of Object.entries(DOWN)) checkMap(K, 'down ' + k, q.m);
// The burst tin: two halves, torn round the band, thrown clear and lying beside him on their sides. Each is a hard open cylinder seen from
// the side: the cream body (lit top g, side h, under q), a brass band round it, and at the torn end the rim seen end-on as a ring of cream
// round the dark hollow (o), the rim's edge ragged (a tooth gone). lid: the top half, open to the left, the valve's stub out of its closed
// end; cup: the base, open to the right. Anchor = the bottom middle.
export const HALF = {
  lid: { a: [5, 4], m: [
    '.gg.gBggq..',
    'googqbhhhq.',
    'googqbhhhqB',
    'googqbhhhqb',
    '.g.gqbqqq..',
  ] },
  cup: { a: [4, 4], m: [
    '.qgBgg.gg.',
    'qhhbhgoogg',
    'qhhbhgooog',
    'qhhbhgoog.',
    '.qqbqqggg.',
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
