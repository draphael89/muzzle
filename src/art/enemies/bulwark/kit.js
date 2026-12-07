// The Eminent Domain Bulwark (a boar behind an iron shield): tone table and part ids. Every pixel of him goes through these glyphs.
// Glance read at 1x: an iron slab with two pale stencil lines, ivory tusks over its rim, a tiny brass helmet. Value plan: the shield is
// the dark mass, the bristle the warm middle, tusks, helmet and stencil the few lights. Nothing above L .78; brass far under a third.
// Local coordinates: x right, y DOWN, (0, 0) = the ground point between the trotters. A sole row is y = -1. He stands 34 px.
import { makeKit } from '../../rig/index.js';

export const K = makeKit({
  tones: {
    // bristle (hide): lit hump, crest and tops of things / the body / the shade and the crest's seam. e = the eye and v = the hoof: one
    // deep dark (hide 1), own glyphs so clean-up never eats them
    H: ['hide', 6, 'u'], h: ['hide', 4, 'f'], k: ['hide', 2, 'r'], e: ['hide', 1, 'f'], v: ['hide', 1, 'r'],
    // snout disc and inner ear (flesh): the disc and its shade, the nostrils
    N: ['flesh', 4, 'f'], n: ['flesh', 2, 'r'],
    // tusks: ivory lit / shade. w = the shield's stencil, the same paper as the tusk's shade, its own glyph
    T: ['paper', 6, 'u'], t: ['paper', 4, 'f'], w: ['paper', 4, 'f'],
    // cast iron: the lit top edge and bevel / the face / the shaded foot, the shade bevel and the dent's hollow
    I: ['iron', 6, 'u'], i: ['iron', 4, 'f'], j: ['iron', 2, 'r'],
    // brass: helmet lit / shade. R and r = rivets (lit, shaded), the same two brasses, their own glyphs so they survive clean-up
    B: ['brass', 5, 'u'], b: ['brass', 3, 'f'], R: ['brass', 5, 'f'], r: ['brass', 3, 'r'],
    // the Authority's teal sash
    S: ['patina', 6, 'u'], s: ['patina', 4, 'f'],
    // the hot rim: plant cels 2 and 3 only, reached by a swap on the shield's lit edge, never typed in a map
    X: ['danger', 5, 'u'], x: ['danger', 3, 'f'],
  },
  shade: ['Hhkv', 'Nn', 'Tt', 'Iij', 'Bb', 'Ss'],
  far: { H: 'h', h: 'k', N: 'n', T: 't', S: 's', B: 'b' },
  size: [104, 104, 52, 76],
});

export const P = {
  legF: 1, legN: 2, armF: 3, armN: 4, torso: 5, head: 6, shield: 7, helm: 8, tail: 9, ground: 10,
  eye: 30, tusk: 31, rivet: 32, stencil: 33, snout: 34, hoof: 35, hand: 36, rim: 37,
};
/** parts clean-up never touches: the spots where the detail lives */
export const KEEP = new Set([P.eye, P.tusk, P.rivet, P.stencil, P.snout, P.hoof, P.hand, P.helm, P.rim]);
/** glyphs that carry their own part id wherever they are stamped */
export const GP = { e: P.eye, v: P.hoof, T: P.tusk, t: P.tusk, R: P.rivet, r: P.rivet, w: P.stencil, N: P.snout, n: P.snout };
/** the flash cel: every lit pixel to the palest tone under L .78 (ivory), the shaded ones to ivory's deep shade, so the flash keeps its
 *  silhouette on sunlit dry grass (ivory's middle shade melts into it) */
export const FLASH = { lit: ['paper', 6], shade: ['paper', 2] };
