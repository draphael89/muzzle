// SE: three-quarter front. The front face turns right, the instrument's right side (with the circle, foreshortened) faces down-left.
// The barrel points down-right with the lens on its end. Legs at 105, 345 and 225 degrees round the plate.
export const SE = {
  view: 'SE', fwd: [1, 1], side: [1, -1],
  plate: [0, -26], collar: [0, -27], head: [0, -30], barrel: [2, -4], tag: [5, -30], tagMap: 'back', tagFront: false,
  bob: [0, -23], bobFront: true,
  legs: [
    { role: 'rear', far: true, hip: [-2, -25], knee: [-7, -18], foot: [-10, -8], shoe: 'l', rad: [-1, -1] },
    { role: 'left', hip: [3, -24], knee: [9, -16], foot: [13, -5], shoe: 'r', rad: [1, 0] },
    { role: 'right', hip: [-1, -23], knee: [-3, -13], foot: [-4, -1], shoe: 'c', rad: [0, 1] },
  ],
};
