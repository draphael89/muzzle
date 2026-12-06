// NE: three-quarter back. The back face turns left, the instrument's right side (with the circle) faces down-right. The barrel
// points up-right and its objective end shows past the housing's top corner. Legs at 135 (near), 15 and 255 (far) degrees.
export const NE = {
  view: 'NE', fwd: [1, -1], side: [-1, -1],
  plate: [0, -26], collar: [0, -27], head: [0, -30], barrel: [1, -5], tag: [-6, -30], tagMap: 'hang', tagFront: true,
  bob: [0, -23], bobFront: false,
  fix: { aim: [{ head: [0, 0, 2] }, { head: [-1, 0, 4] }, { head: [-1, 0, 7] }, { head: [-1, 0, 9] }] },
  legs: [
    { role: 'left', far: true, hip: [0, -25], knee: [-2, -18], foot: [-3, -9], shoe: 'c', rad: [0, -1] },
    { role: 'right', hip: [3, -24], knee: [9, -16], foot: [13, -3], shoe: 'r', rad: [1, 0] },
    { role: 'rear', hip: [-2, -24], knee: [-7, -15], foot: [-10, -1], shoe: 'l', rad: [-1, 1] },
  ],
};
