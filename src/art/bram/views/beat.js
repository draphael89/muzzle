// The beat of each clip, defined once for every view. A view file supplies where the joints are on each cel; it never changes how many
// cels a clip has, how long they are held (../clips.js), or what happens on which cel. Read this before typing a view.
//
// RUN, eight cels, two strides: 0 contact (a paw lands ahead), 1 down (the weight lands: the lowest cel), 2 passing (the other leg comes
// through under him), 3 up (pushing off: the highest cel), then 4..7 the same on the other leg. Cel 0 and cel 4 land different paws.
export const RUN = {
  bob: [0, 3, 1, -1, 0, 3, 1, -1], // how far the chest, head and shoulders sit below their standing height
  gun: [0, 2, 1, -1, 0, 2, 1, -1], // the gun paw's pivot follows the chest within a pixel, so the aim holds steady
  // the scarf's ribbons have five points. A wave runs out along them: wave[point][cel] px across the ribbon; lag[point] = how many cels
  // late that point feels the bob. The second ribbon runs the same wave two cels behind the first (shift its cel index by 6)
  wave: [[0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 1, 0, 0, -1, -1, 0], [-1, 0, 1, 1, 1, 0, -1, -1], [-1, -1, 0, 1, 1, 1, 0, -1], [-2, -1, 0, 1, 2, 1, 0, -1]],
  lag: [0, 0, 1, 1, 2],
};
/** a ribbon for run cel i: T = its five resting points, shift = 0 or 6, axis = 0 to wave in x, 1 to wave in y, dx = the body's sway */
export const runRibbon = (T, i, shift, axis, dx = 0) => T.map((q, j) => {
  const w = RUN.wave[j][(i + shift) % 8], b = RUN.bob[(i - RUN.lag[j] + 8) % 8];
  return [q[0] + dx + (axis ? 0 : w), q[1] + b + (axis ? w : 0)];
});

// SWING1, six cels, a chop from above his cleaver shoulder down across his front (the blade turns +dir round the aim):
//   0 coil (4 ticks, the sim's wind-up): weight back and down, the cleaver hauled up behind the shoulder, the ribbons slack
//   1 strike (2): the whole body thrown along the facing, head down, the back leg straight, the front paw landing ahead
//   2 impact (3, the pose that is held): the lowest cel; the blade is down in front of his paws
//   3 follow through (3): he starts to rise, the blade swings on, the ribbons arrive late and whip up
//   4 recover (3): still leaning, knees bent; the cleaver is back in its carrying paw (armC, no swing)
//   5 settle (3): a ready crouch a pixel under his stand
// The back paw never leaves its place: the lunge is a step, not a slide. The sim carries him 6 px more along the aim.
export const SWING1 = {
  fwd: [-3, 5, 6, 5, 2, 0], // how far the chest has gone along the facing, px
  dip: [2, 1, 2, 1, 1, 1], // how far it has dropped
  off: [-125, 60, 75, 100], reach: [8, 8, 8, 6], stage: [-1, 0, 1, 2], // cels 0..3: the blade's angle from the aim, the paw's throw, the smear
};

// The three swings chain. 1 chops down across his front and ends low. 2 is the backhand up from there. 3 is the heavy one, hauled from
// high on his far side round and down, finishing low on the near side. A west-side view is the east-side frame mirrored whole.
// In swings 2 and 3 cels 0..3 carry `swing` and the last cel carries the cleaver again (armC + cleaver).

// SWING2, five cels (4, 2, 3, 4, 5 ticks), the backhand: the blade turns -dir (anticlockwise on screen facing east), from low to high.
//   0 coil (the sim's wind-up): he is still low from the first blow, twisted down over the blade, which hangs low and back at +115
//   1 strike: the body unwinds and RISES; the blade has swept up through the aim to -60
//   2 impact (held): the tallest cel he has: up on his toes, chest open, head back, the blade high at -75
//   3 follow through: he starts to sink, the blade carries over to -95, the ribbons arrive late and overshoot
//   4 recover: the ready crouch, a pixel under his stand, cleaver carried
export const SWING2 = {
  fwd: [1, 4, 5, 3, 0], // how far the chest has gone along the facing, px
  dip: [2, -1, -2, 0, 1], // how far it has dropped (negative: he rises)
  off: [115, -60, -75, -95], reach: [6, 8, 8, 6], stage: [-1, 0, 1, 2],
};

// SWING3, five cels (6, 2, 4, 6, 8 ticks), the heavy third hit. Its wind-up is the longest thing he does, and the player must read it.
//   0 coil (6 ticks): wound far back and TALL, weight on the back paw, the front paw lifted, the cleaver hauled high over the far
//     shoulder at -150, the head turned to look down the blow
//   1 strike: the whole body thrown down and along the facing, further than in swing 1; the blade has come round and down to +100
//   2 impact (held 4): the lowest cel of all three swings: a deep crouch over the front paw, the blade low on the near side at +115
//   3 follow through (held 6): he stays low; the blade drags on to +130; the ribbons whip over his head and settle
//   4 recover (8): he rises to the ready crouch, cleaver carried
export const SWING3 = {
  fwd: [-4, 6, 7, 6, 1],
  dip: [-2, 2, 4, 3, 1],
  off: [-150, 100, 115, 130], reach: [5, 9, 9, 6], stage: [-1, 0, 1, 2],
};

// HURT, two cels (3, 7 ticks). The white flash is the renderer's; the pose must still be a different drawing from his stand.
//   0 the blow: thrown 3 px back against his facing and a pixel up, off his front paw, chin up (a tilted head map if the view has one),
//     the cleaver arm flung out, the ribbons left where he was (they point along the facing)
//   1 the stagger: weight on the back paw, knees bent, 1 px back and 2 down, the head coming forward again, the ribbons catching up
export const HURT = { back: [3, 1], dip: [-1, 2] };

// SHOVE, three cels (2, 4, 4 ticks): a shoulder barge that throws enemies back. The sim moves him; the pose is the lean.
//   0 dip: a pixel back and down, the shoulder dropped, the cleaver paw drawn in
//   1 barge: thrown 4 px along the facing behind the leading shoulder, head tucked behind it, the back leg straight, the cleaver paw
//     punched out ahead (the cleaver held flat, pommel first)
//   2 recover: 2 px along, rising, the paw coming back
export const SHOVE = { fwd: [-1, 4, 2], dip: [1, 1, 0] };
