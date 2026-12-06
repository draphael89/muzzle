// Bram's poses: whole pixels, typed by hand, one object per VIEW. Nothing here is rotated or derived from another view.
// head: the neck point (a third entry names a tilted head map). torso / collar: top centre (a third entry names a leaning torso map).
// legs: hip and where the sole lands (front, back; kn = an optional knee) or hip, knee, ankle and f = how the paw meets the ground (profile).
// armC = the cleaver arm: [shoulder, elbow, paw], and the angle its blade is carried at (screen degrees: 0 = east, 90 = south).
// gun = the gun arm: sh = shoulder, pv = the point the paw swings around as the aim turns. tails: two ribbons from the scarf knot.
// East-side views carry the gun in the near paw so it is never behind the body; the west side is the mirror.
export const VIEWS = ['S', 'SE', 'E', 'NE', 'N'];
export const BACK = new Set(['N', 'NE']);
/** the aim each view shows when nobody is aiming: the middle of its 45 degree slice */
export const AIM = { S: 90, SE: 45, E: 0, NE: 315, N: 270 };

// Second pass (2026-12-06): he stands 33 px, on legs 4 px longer than the first Bram, so a stride can be seen. Hips at y -11.
export const STAND = {
  S: {
    head: [0, -22], collar: [0, -23], torso: [0, -21],
    legs: [{ hip: [-4, -11], x: -5, y: 0 }, { hip: [3, -11], x: 4, y: 0, mirror: true }],
    armC: { p: [[7, -19], [9, -16], [9, -13]] }, cleaver: 58,
    gun: { sh: [-8, -19], pv: [-9, -17] },
    tails: [[[5, -23], [9, -25], [13, -23]], [[5, -22], [9, -21], [12, -18]]],
  },
  SE: {
    head: [1, -22], collar: [0, -23], torso: [0, -21],
    legs: [{ far: true, hip: [3, -11], x: 5, y: -1, mirror: true }, { hip: [-4, -11], x: -4, y: 0 }],
    armC: { p: [[7, -20], [9, -17], [9, -14]], far: true }, cleaver: 75,
    gun: { sh: [-7, -19], pv: [-6, -17] },
    tails: [[[-5, -23], [-9, -26], [-13, -25]], [[-5, -22], [-9, -22], [-12, -19]]],
  },
  E: {
    head: [1, -22], collar: [-1, -23], torso: [-1, -21],
    legs: [{ far: true, hip: [2, -11], k: [3, -7], a: [3, -3] }, { hip: [-2, -11], k: [-3, -7], a: [-4, -3] }],
    armC: { p: [[-3, -19], [-6, -16], [-7, -13]], far: true }, cleaver: 150,
    gun: { sh: [-1, -19], pv: [0, -16] },
    tails: [[[-6, -23], [-10, -25], [-14, -23]], [[-6, -22], [-10, -21], [-13, -18]]], stub: [-10, -14],
  },
  NE: {
    head: [1, -22], collar: [0, -23], torso: [0, -21],
    legs: [{ far: true, hip: [-4, -11], x: -5, y: -1 }, { hip: [3, -11], x: 4, y: 0, mirror: true }],
    armC: { p: [[-8, -20], [-10, -17], [-10, -14]], far: true }, cleaver: 118,
    gun: { sh: [7, -19], pv: [6, -18] },
    tails: [[[-2, -19], [-3, -16], [-6, -14]], [[-1, -19], [-1, -15], [-3, -12]]], stub: [-4, -12],
  },
  N: {
    head: [0, -22], collar: [0, -23], torso: [0, -21],
    legs: [{ hip: [-4, -11], x: -5, y: 0 }, { hip: [3, -11], x: 4, y: 0, mirror: true }],
    armC: { p: [[-8, -19], [-10, -16], [-10, -13]] }, cleaver: 122,
    gun: { sh: [7, -19], pv: [10, -19] },
    tails: [[[1, -19], [3, -16], [6, -14]], [[0, -19], [0, -15], [2, -12]]], stub: [-2, -12],
  },
};
