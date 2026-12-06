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
