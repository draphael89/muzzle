// The Bailiff facing N (away from the camera): no face. His right side is on screen right (the armband).
export const STAND = {
  head: [0, -28], collar: [0, -32], coat: [0, -28], skirt: [0, -17, 'rest'],
  legs: [{ hip: [-3, -12], foot: [-3, -1] }, { hip: [2, -12], foot: [3, -1], mirror: true }],
  arms: [
    { sh: [-5, -27], el: [-7, -22], wr: [-9, -18], gun: [-1, 0], side: 'L' },
    { sh: [5, -27], el: [9, -22], wr: [10, -26], gun: [0, -1], band: true, side: 'R' },
  ],
  ears: [{ p: [[-3, -35], [-5, -32], [-5, -28]] }, { p: [[3, -35], [5, -32], [5, -28]] }],
  tail: [[0, -12], [1, -9], [3, -7], [5, -8]],
  whistle: null,
};

// idle: the left pistol (screen left) twirls once round the trigger finger
export const TWIRL = [null, { gun: [-1, 1] }, { gun: [0, -1], wr: [-9, -19] }, { gun: [-2, 1] }];

// whistle, from behind: 0 the breath, sunk, both pistols hanging; 1 the head tipped back, the whistle in his teeth sticking out past his
// cheek (it shows against the ground beside the head), both pistols up by his shoulders, the ears out; 2 blowing, the ears flung up.
export const whistle = [
  { body: [0, 1], head: [0, 1], ear: [[0, 1, 0, 2]], arms: [{ el: [-7, -21], wr: [-8, -17], gun: [0, 1] }, { el: [7, -21], wr: [7, -17], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: 2 },
  { head: [0, 1], ears: [{ m: 'out', at: [-3, -35] }, { m: 'out', at: [3, -35], mirror: true }], hot: true, whistle: { at: [6, -32] }, coat2: 'lift',
    arms: [{ el: [-9, -23], wr: [-12, -24], gun: [-1, -1] }, { el: [9, -23], wr: [11, -24], gun: [1, -1] }], tail: 0 },
  { body: [0, -1], head: [0, 1], ears: [{ m: 'up', at: [-3, -35] }, { m: 'up', at: [3, -35], mirror: true }], hot: true, whistle: { at: [6, -33] }, coat2: 'lift',
    arms: [{ el: [-9, -25], wr: [-12, -27], gun: [-1, -2] }, { el: [9, -25], wr: [11, -27], gun: [1, -2] }], hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, up the screen (the pistols point away, past his shoulders): 0 left out; 1 its recoil, rocked back towards the camera; 2 right
// out, left down; 3 its recoil; 4 both out for the ball; 5 the long recoil, both barrels kicked up and out, the coat thrown back at us.
export const fire = [
  { arms: [{ el: [-6, -24], wr: [-5, -27], gun: [0, -1], far: true }, null], ear: [[0, 0, -1, 0]], tail: 1 },
  { body: [0, 1], arms: [{ el: [-7, -25], wr: [-7, -29], gun: [-1, -1], far: true }, null], ear: [[-1, 1, -2, 2]], hem: [[0, 0], [0, 0]], tail: 3 },
  { arms: [{ el: [-6, -22], wr: [-7, -19], gun: [-1, -2] }, { el: [6, -24], wr: [4, -27], gun: [0, -1], far: true }], ear: [[0, 0, 1, 0]], tail: 1 },
  { body: [0, 1], arms: [{ el: [-6, -22], wr: [-7, -19], gun: [-1, -2] }, { el: [7, -25], wr: [6, -29], gun: [1, -1], far: true }], ear: [[1, 1, 2, 2]], hem: [[0, 0], [0, 0]], tail: -1 },
  { arms: [{ el: [-6, -24], wr: [-5, -27], gun: [0, -1], far: true }, { el: [6, -24], wr: [4, -27], gun: [0, -1], far: true }], tail: 0 },
  { body: [0, 2], arms: [{ el: [-8, -26], wr: [-8, -30], gun: [-1, -2] }, { el: [8, -26], wr: [7, -30], gun: [1, -2] }], ears: [[[-3, -33], [-7, -31], [-8, -27]], [[3, -33], [7, -31], [8, -27]]], hem: [[-2, 0], [2, 0]], tail: 3 },
];
export const vault = [
  { body: [0, 3], ear: [[0, 1, 0, 2]], arms: [{ el: [-7, -18], wr: [-7, -15], gun: [-1, -1] }, { el: [7, -18], wr: [6, -15], gun: [1, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [0, -5], feet: [[-1, -2], [1, -2]], ear: [[0, 2, 0, 3]], arms: [{ el: [-9, -27], wr: [-11, -25], gun: [-1, -1] }, { el: [8, -27], wr: [10, -25], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [0, -9], feet: [[1, -13], [-1, -13]], ears: [{ m: 'up', at: [-3, -35] }, { m: 'up', at: [3, -35], mirror: true }], arms: [{ el: [-9, -31], wr: [-11, -29], gun: [-1, -1] }, { el: [8, -31], wr: [10, -29], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [0, 4], feet: [[-1, 0], [1, 0]], ear: [[0, 2, 1, 4]], arms: [{ el: [-8, -18], wr: [-8, -15], gun: [-1, -1] }, { el: [7, -18], wr: [7, -15], gun: [1, -1] }], hem: [[-2, -1], [2, -1]], tail: -1 },
];
export const rest = [
  { arms: [null, { el: [7, -26], wr: [5, -31], gun: [0, -1] }], ear: [[0, 0, 1, 1]], tail: 1 },
  { head2: 'NE', ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
// hurt (from in front of him, so he is thrown towards the camera): 0 the flash, 2 px down the screen, arms flung; 1 folded over, the
// crown down, the ears flung up, the coat swung away from us.
export const hurt = [
  { body: [0, 2], ear: [[0, -2, 0, -3]], arms: [{ el: [-9, -25], wr: [-11, -26], gun: [-1, -1] }, { el: [8, -25], wr: [10, -26], gun: [1, -1] }], tail: 2 },
  { body: [0, 1], head: [0, 1], head2: 'down', ears: [{ m: 'out', at: [-3, -35] }, { m: 'out', at: [3, -35], mirror: true }],
    arms: [{ el: [-7, -20], wr: [-7, -16], gun: [0, 1] }, { el: [7, -20], wr: [6, -16], gun: [0, 1] }], hem: [[1, -1], [-1, -1]], tail: -2 },
];
