// The Bailiff facing NE (three-quarter away, turned to screen right): the back of the head turned so the cheek and the muzzle's side show
// past the near ear, the near shoulder turned to us and wider than the far one, the far foot higher on the ground (a three-quarter
// stance), the vent and the tail. His right side (the armband) is the near one, on screen right.
export const STAND = {
  head: [2, -28], collar: [1, -32], coat: [1, -28], skirt: [1, -17, 'rest'],
  legs: [{ far: true, hip: [-2, -12], foot: [-2, -4] }, { hip: [3, -12], foot: [4, -1], mirror: true }],
  arms: [
    { far: true, sh: [-4, -26], el: [-6, -21], wr: [-9, -18], gun: [-1, 1], side: 'L' },
    { sh: [6, -27], el: [10, -22], wr: [11, -26], gun: [0, -1], band: true, side: 'R' },
  ],
  ears: [{ far: true, p: [[-2, -36], [-4, -33], [-4, -29]] }, { p: [[2, -36], [3, -32], [3, -28]] }],
  tail: [[-1, -12], [-2, -9], [-5, -8], [-7, -10]],
  whistle: null,
};

// idle: the far (left) pistol twirls once
export const TWIRL = [null, { gun: [-1, 1] }, { gun: [0, -1], wr: [-8, -19] }, { gun: [-2, 1] }];

// whistle from three-quarter behind: 0 the breath, sunk, the near pistol hanging; 1 the whistle in his teeth showing past the muzzle tip
// against the ground, the near pistol thrown up by his shoulder, the ears out; 2 blowing, the ears flung up.
export const whistle = [
  { body: [0, 1], head: [0, 1], ear: [[0, 1, 0, 2]], arms: [null, { el: [8, -21], wr: [9, -17], gun: [0, 1] }], hem: [[1, 0], [-1, 0]], tail: 2 },
  { ears: [{ m: 'out', at: [-3, -36] }, { m: 'out', at: [3, -35], mirror: true }], hot: true, whistle: { at: [8, -35] },
    arms: [null, { el: [11, -21], wr: [13, -25], gun: [0, -1] }], tail: 0 },
  { body: [0, -1], ears: [{ m: 'up', at: [-3, -36] }, { m: 'up', at: [3, -35], mirror: true }], hot: true, whistle: { at: [8, -36] },
    arms: [null, { el: [11, -22], wr: [13, -27], gun: [0, -1] }], hem: [[0, -1], [0, -1]], tail: -2 },
];
// fire, up-right, each arm straight along the aim: 0 the far pistol out past his chest at shoulder height; 1 its kick; 2 the near one out
// higher, the far down, the ears and hem thrown by the first kick; 3 its kick; 4 both for the ball; 5 the long recoil.
export const fire = [
  { arms: [{ el: [3, -29], wr: [8, -31], gun: [1, -1], far: true }, { el: [8, -21], wr: [9, -18], gun: [1, 0] }], tail: 1 },
  { body: [-1, 1], arms: [{ el: [3, -31], wr: [6, -35], gun: [1, -2], far: true }, { el: [8, -21], wr: [9, -18], gun: [1, 0] }], tail: 1 },
  { arms: [{ el: [-7, -21], wr: [-8, -18], gun: [-1, 0] }, { el: [9, -29], wr: [12, -31], gun: [1, -1] }], ear: [[1, 1, 2, 2]], hem: [[1, 0], [0, 0]], tail: 3 },
  { body: [-1, 1], arms: [{ el: [-7, -21], wr: [-8, -18], gun: [-1, 0] }, { el: [9, -31], wr: [11, -34], gun: [1, -2] }], ear: [[0, 0, 1, 1]], hem: [[0, 0], [-1, 0]], tail: 1 },
  { arms: [{ el: [3, -29], wr: [8, -33], gun: [1, -1], far: true }, { el: [9, -27], wr: [12, -28], gun: [1, -1] }], ear: [[1, 1, 2, 2]], hem: [[1, 0], [0, 0]], tail: -1 },
  { body: [-2, 2], arms: [{ el: [1, -30], wr: [4, -33], gun: [0, -1], far: true }, { el: [9, -32], wr: [11, -35], gun: [0, -1] }], ears: [[[-3, -33], [-7, -31], [-8, -27]], [[3, -33], [7, -31], [8, -27]]], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
];
export const vault = [
  { body: [0, 3], ear: [[0, 1, 0, 2]], arms: [{ el: [-7, -18], wr: [-7, -15], gun: [-1, -1] }, { el: [7, -18], wr: [7, -15], gun: [1, -1] }], hem: [[-1, -2], [1, -2]], tail: -2 },
  { body: [1, -5], feet: [[-1, -2], [1, -3]], ear: [[0, 2, 0, 3]], arms: [{ el: [-8, -27], wr: [-10, -25], gun: [-1, -1] }, { el: [9, -27], wr: [11, -26], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 2 },
  { body: [2, -9], feet: [[1, -13], [3, -14]], ears: [{ m: 'up', at: [-3, -35] }, { m: 'up', at: [3, -35], mirror: true }], arms: [{ el: [-7, -31], wr: [-9, -29], gun: [-1, -1] }, { el: [10, -31], wr: [12, -30], gun: [1, -1] }], skirt2: 'flare', hem: [[0, 0], [0, 0]], tail: 3 },
  { body: [1, 4], feet: [[0, 0], [1, 0]], ear: [[0, 2, 1, 4]], arms: [{ el: [-7, -18], wr: [-7, -15], gun: [-1, -1] }, { el: [8, -18], wr: [8, -15], gun: [1, 0] }], hem: [[-2, -1], [2, -1]], tail: -1 },
];
export const rest = [
  { armsFront: true, arms: [null, { el: [8, -26], wr: [7, -31], gun: [0, -1] }], ear: [[0, 0, 1, 1]], tail: 1 },
  { head2: 'E', head: [1, -1], ear: [[1, 0, 2, 1]], hem: [[1, 0], [1, 0]], tail: -2 },
];
export const hurt = [
  { body: [-2, 2], ear: [[0, -2, 0, -3]], arms: [{ el: [-9, -25], wr: [-11, -26], gun: [-1, -1] }, { el: [9, -25], wr: [11, -26], gun: [1, -1] }], tail: 2 },
  { body: [-1, 1], head: [1, 1], head2: 'down', ears: [{ m: 'out', at: [-2, -35] }, { m: 'out', at: [4, -35], mirror: true }],
    arms: [{ el: [-7, -20], wr: [-7, -16], gun: [0, 1] }, { el: [8, -20], wr: [7, -16], gun: [1, 1] }], hem: [[1, -1], [1, -1]], tail: -2 },
];
