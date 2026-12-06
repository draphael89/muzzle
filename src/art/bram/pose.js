// Bram's poses: whole pixels, typed by hand, one object per VIEW. Nothing here is rotated or derived from another view.
// head: the neck point. torso / collar: top centre. legs: hip and where the sole lands (front, back) or hip, knee, ankle (profile).
// armC = the cleaver arm: [shoulder, elbow, paw], and the angle its blade is carried at (screen degrees: 0 = east, 90 = south).
// gun = the gun arm: sh = shoulder, pv = the point the paw swings around as the aim turns. tails: two ribbons from the scarf knot.
// East-side views carry the gun in the near paw so it is never behind the body; the west side is the mirror.
export const VIEWS = ['S', 'SE', 'E', 'NE', 'N'];
export const BACK = new Set(['N', 'NE']);
/** the aim each view shows when nobody is aiming: the middle of its 45 degree slice */
export const AIM = { S: 90, SE: 45, E: 0, NE: 315, N: 270 };

export const STAND = {
  S: {
    head: [0, -18], collar: [0, -19], torso: [0, -17],
    legs: [{ hip: [-4, -7], x: -5, y: 0 }, { hip: [3, -7], x: 4, y: 0, mirror: true }],
    armC: { p: [[7, -15], [9, -12], [9, -9]] }, cleaver: 58,
    gun: { sh: [-8, -15], pv: [-9, -13] },
    tails: [[[5, -19], [9, -21], [13, -19]], [[5, -18], [9, -17], [12, -14]]],
  },
  SE: {
    head: [1, -18], collar: [0, -19], torso: [0, -17],
    legs: [{ far: true, hip: [3, -7], x: 5, y: -1, mirror: true }, { hip: [-4, -7], x: -4, y: 0 }],
    armC: { p: [[7, -16], [9, -13], [9, -10]], far: true }, cleaver: 75,
    gun: { sh: [-7, -15], pv: [-6, -13] },
    tails: [[[-5, -19], [-9, -22], [-13, -21]], [[-5, -18], [-9, -18], [-12, -15]]],
  },
  E: {
    head: [1, -18], collar: [-1, -19], torso: [-1, -17],
    legs: [{ far: true, hip: [2, -7], k: [3, -5], a: [3, -3] }, { hip: [-3, -7], k: [-4, -5], a: [-5, -3] }],
    armC: { p: [[-3, -15], [-6, -12], [-7, -9]], far: true }, cleaver: 150,
    gun: { sh: [-1, -15], pv: [0, -12] },
    tails: [[[-6, -19], [-10, -21], [-14, -19]], [[-6, -18], [-10, -17], [-13, -14]]], stub: [-10, -10],
  },
  NE: {
    head: [1, -18], collar: [0, -19], torso: [0, -17],
    legs: [{ far: true, hip: [-4, -7], x: -5, y: -1 }, { hip: [3, -7], x: 4, y: 0, mirror: true }],
    armC: { p: [[-8, -16], [-10, -13], [-10, -10]], far: true }, cleaver: 118,
    gun: { sh: [7, -15], pv: [6, -14] },
    tails: [[[-2, -15], [-3, -12], [-6, -10]], [[-1, -15], [-1, -11], [-3, -8]]], stub: [-4, -8],
  },
  N: {
    head: [0, -18], collar: [0, -19], torso: [0, -17],
    legs: [{ hip: [-4, -7], x: -5, y: 0 }, { hip: [3, -7], x: 4, y: 0, mirror: true }],
    armC: { p: [[-8, -15], [-10, -12], [-10, -9]] }, cleaver: 122,
    gun: { sh: [7, -15], pv: [10, -15] },
    tails: [[[1, -15], [3, -12], [6, -10]], [[0, -15], [0, -11], [2, -8]]], stub: [-2, -8],
  },
};
