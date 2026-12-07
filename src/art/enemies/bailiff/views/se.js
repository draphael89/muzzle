// The Bailiff facing SE (three-quarter towards the camera, turned to screen right): his own drawing, not the front view nudged.
// His right side (the armband) is the near one, on screen left; the far arm and leg are a tone darker and a pixel higher.
export const STAND = {
  head: [0, -28], coat: [0, -30], skirt: [0, -17, 'rest'],
  legs: [{ far: true, hip: [3, -12], foot: [5, -2], mirror: true }, { hip: [-3, -12], foot: [-3, -1] }],
  arms: [
    { far: true, sh: [5, -27], el: [7, -22], wr: [8, -19], gun: [2, 1], side: 'L' },
    { sh: [-5, -27], el: [-9, -22], wr: [-11, -26], gun: [0, -1], band: true, side: 'R' },
  ],
  ears: [{ far: true, p: [[3, -37], [5, -34], [5, -30]] }, { p: [[-4, -37], [-6, -33], [-6, -28]] }],
  tail: [[-3, -13], [-7, -12], [-10, -14], [-11, -17]],
  whistle: { root: [0, -27], at: [-2, -23] },
};

// idle: the far (left) pistol twirls once
export const TWIRL = [null, { gun: [1, 1] }, { gun: [0, -1], wr: [8, -20] }, { gun: [1, 0] }];

// whistle: 0 the breath, sunk, both pistols hanging; 1 the whistle in his teeth past the nose tip (on the ground beside the muzzle, never
// the coat), both pistols up, the ears out; 2 blowing on his toes, the ears flung up.
export const whistle = [
  { body: [0, 1], head: [0, 1], ear: [[0, 1, 0, 2]], arms: [{ el: [7, -21], wr: [8, -17], gun: [0, 1] }, { el: [-7, -21], wr: [-8, -17], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: 2 },
  { head2: 'puff', ears: [{ m: 'out', at: [3, -36], mirror: true }, { m: 'out', at: [-4, -36] }], whistleFront: true, hot: true, whistle: { at: [7, -31] }, coat2: 'lift',
    arms: [{ el: [9, -23], wr: [11, -25], gun: [1, -1] }, { el: [-9, -23], wr: [-12, -24], gun: [-1, -1] }], tail: 0 },
  { body: [0, -1], head2: 'puff', ears: [{ m: 'up', at: [3, -36], mirror: true }, { m: 'up', at: [-4, -36] }], whistleFront: true, hot: true, whistle: { at: [7, -32] }, coat2: 'lift',
    arms: [{ el: [9, -25], wr: [11, -27], gun: [1, -2] }, { el: [-9, -25], wr: [-12, -27], gun: [-1, -2] }], hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, down-right, each arm straight along the aim: 0 the far pistol out; 1 its kick (arm up, the barrel level), ears not yet; 2 the near
// one out across his chest, the ears and hem thrown by the first kick; 3 its kick; 4 both straight for the ball; 5 the long recoil.
export const fire = [
  { arms: [{ el: [8, -24], wr: [11, -21], gun: [1, 1] }, null], tail: 1 },
  { body: [-1, -1], arms: [{ el: [8, -27], wr: [11, -27], gun: [1, -1] }, null], tail: 1 },
  { arms: [{ el: [7, -23], wr: [8, -20], gun: [2, 1] }, { el: [-2, -24], wr: [1, -21], gun: [1, 1] }], ear: [[-1, -1, -2, -3]], hem: [[-1, 0], [-2, 0]], tail: 3 },
  { body: [-1, -1], arms: [{ el: [7, -23], wr: [8, -20], gun: [2, 1] }, { el: [-2, -27], wr: [1, -27], gun: [1, -1] }], ear: [[0, 0, -1, -1]], hem: [[0, 0], [-1, 0]], tail: 1 },
  { arms: [{ el: [8, -24], wr: [11, -21], gun: [1, 1] }, { el: [-2, -24], wr: [1, -21], gun: [1, 1] }], ear: [[-1, -1, -2, -3]], hem: [[-2, 0], [-1, 0]], tail: -1 },
  { body: [-2, -2], arms: [{ el: [8, -28], wr: [10, -30], gun: [1, -2] }, { el: [-3, -28], wr: [0, -30], gun: [1, -2] }], ear: [[-2, -2, -3, -4]], coat2: 'lift', skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
export const vault = [
  { body: [0, 3], ear: [[1, 1, 1, 2]], arms: [{ el: [7, -18], wr: [7, -14], gun: [1, -1] }, { el: [-7, -18], wr: [-6, -14], gun: [1, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [1, -5], feet: [[1, -2], [-1, -3]], ear: [[-1, 2, -1, 3]], arms: [{ el: [9, -27], wr: [11, -25], gun: [1, 1] }, { el: [-8, -27], wr: [-10, -25], gun: [-1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [2, -9], feet: [[3, -13], [1, -14]], ears: [{ m: 'up', at: [3, -37], mirror: true }, { m: 'up', at: [-4, -37] }], arms: [{ el: [10, -31], wr: [12, -29], gun: [1, 1] }, { el: [-7, -31], wr: [-9, -29], gun: [-1, 1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [1, 4], feet: [[1, 0], [0, 0]], ear: [[1, 2, 1, 4]], arms: [{ el: [8, -18], wr: [9, -15], gun: [2, 1] }, { el: [-7, -18], wr: [-7, -14], gun: [-1, 2] }], hem: [[-2, -2], [2, -2]], tail: -1 },
];
export const rest = [
  { head2: 'puff', armsFront: true, arms: [null, { el: [-9, -23], wr: [-11, -28], gun: [0, -1] }], ear: [[0, 0, -1, 1]], tail: 1 },
  { head2: 'S', ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
export const hurt = [
  { body: [-2, -2], head: [0, -1], ear: [[-1, -2, -1, -3]], arms: [{ el: [8, -25], wr: [10, -25], gun: [1, -1] }, { el: [-8, -25], wr: [-10, -24], gun: [-1, -1] }], tail: 2 },
  { body: [-1, 1], head: [1, 3], head2: 'down', ears: [{ m: 'out', at: [4, -36], mirror: true }, { m: 'out', at: [-3, -36] }],
    arms: [{ el: [7, -20], wr: [7, -16], gun: [1, 2] }, { el: [-6, -20], wr: [-5, -15], gun: [0, 1] }], hem: [[1, 0], [1, 0]], tail: -2 },
];
