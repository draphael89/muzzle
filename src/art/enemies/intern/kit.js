// The Defoliant Intern's tone table and part ids. Every pixel of him goes through these glyphs.
// Glance read at 1x: two round pink-lined ears, a dark glass tank bigger than his body with amber-green liquid in it, a long pink tail.
// Value plan: the tank is the dark mass, the liquid and the head the light, fur and apron the middle. Nothing above L .78.
// Local coordinates: x right, y DOWN, (0, 0) = the ground point between his feet. A sole row is y = -1. He stands 24 px with the tank.
import { makeKit } from '../../rig/index.js';

export const K = makeKit({
  tones: {
    // dun fur: lit crown and back, body, deep shade (L .60 / .46 / .33). The deep shade fades on the hedge-shade ground, so it is kept
    // to turned edges and creases, never a mass.
    F: ['dun', 6, 'u'], f: ['dun', 4, 'f'], k: ['dun', 2, 'r'],
    // flesh: ears, nose, paws, feet, tail. Two tones, the lit one warm (L .69 / .56)
    P: ['flesh', 6, 'l'], p: ['flesh', 4, 'f'],
    // the eye and the nostril: the darkest glass tone, own glyph so clean-up never eats it
    e: ['oil', 2, 'f'],
    // the rubber apron: a cool grey a long way from the warm fur (L .52 / .38). Two tones, as cloth gets
    A: ['mist', 4, 'f'], a: ['mist', 2, 'r'],
    // the Authority's teal band: the apron string, one tone
    t: ['patina', 5, 'f'],
    // brass: the tank's two bands, the valve, the badge, the nozzle (L .65 / .51)
    B: ['brass', 6, 'u'], b: ['brass', 4, 'f'],
    // dark glass and the hose's rubber: sheen streak, glass, deep glass (L .52 / .22 / .16)
    G: ['oil', 7, 'l'], g: ['oil', 4, 'f'], h: ['oil', 2, 'r'],
    // the liquid, amber-green: a green body (clover 6) under a sheen line in the glass's own light (oil 7, so the frame stays at 16 colours), the amber dregs at the bottom (brass 4 seen
    // through glass). Glyphs of their own, never typed in a map: the level is laid into the glass per cel (figure.js)
    L: ['oil', 7, 'u'], l: ['clover', 6, 'f'], m: ['brass', 4, 'f'],
    // the gauge face and the pencil behind his ear: paper, capped under white
    W: ['paper', 6, 'u'],
    // the hot valve: whistle cels 2..5 only, reached by a swap, never typed in a body map
    X: ['danger', 5, 'f'],
    // soot (die only): the blast's black on his fur
    S: ['soot', 3, 'f'], s: ['soot', 1, 'r'],
  },
  shade: ['FfkS', 'Pp', 'Aa', 'Bb', 'Ggh', 'Llm'],
  far: { F: 'f', f: 'k', P: 'p', A: 'a', B: 'b' },
  size: [64, 56, 32, 44],
});

export const P = {
  tail: 1, legF: 2, legN: 3, armF: 4, armN: 5, torso: 6, apron: 7, tank: 8, hose: 9, head: 10, string: 11, liquid: 12,
  eye: 30, nose: 31, badge: 32, valve: 33, gauge: 34, nozzle: 35, pencil: 36, foot: 37, paw: 38, band: 39, star: 40,
};
/** parts clean-up must never touch: the few spots where the detail lives */
export const KEEP = new Set([P.eye, P.nose, P.badge, P.valve, P.gauge, P.nozzle, P.pencil, P.foot, P.paw, P.star, P.liquid, P.band]);
/** glyphs that carry their own part id wherever they are stamped */
export const GP = { e: P.eye, W: P.pencil, X: P.valve };
