// Bram the badger: body, health, move, roll, shove and his clips. Ticks at 60 Hz, ground px. docs/design/combat.md "Bram".
// A move is cels: [[clip, cel, hold]] plus phases (one letter per tick). The art checks itself against these tables.
export default {
  id: 'bram',
  hp: 6,
  bodyR: 5, // wall circle at the feet
  hurtR: 4, hurtLift: 10, // hurt circle, centred this far above the feet
  chestLift: 10, // swings and aim start at the chest
  move: { speed: 1.6, accelTicks: 3, stopTicks: 2, swingMul: 0.35, waterMul: 0.6 },
  hurt: { immune: 60, ordinary: 1, heavy: 2 },
  buffer: 7, // one press slot, newest wins, held this many ticks
  roll: { ticks: 16, immune: 11, speed: 3.25, cancelFrom: 12 },
  shove: { ticks: 10, dist: 44, hitPad: 6, push: 48, pushTicks: 12, wallBonus: 20, cooldown: 270, parryCut: 60 },
  push: { self: 0.25 }, // share of a body overlap Bram takes when he meets an enemy (the enemy takes the rest)
  clips: {
    idle: { loop: true, cels: [['idle', 0, 20], ['idle', 1, 20], ['idle', 2, 20], ['idle', 3, 20]] },
    run: { loop: true, cels: [['run', 0, 5], ['run', 1, 5], ['run', 2, 5], ['run', 3, 5], ['run', 4, 5], ['run', 5, 5]] },
    roll: { cels: [['roll', 0, 2], ['roll', 1, 3], ['roll', 2, 3], ['roll', 3, 3], ['roll', 4, 3], ['roll', 5, 2]], phases: 'iiiiiiiiiiirrrrr' },
    fire: { cels: [['fire', 0, 2], ['fire', 1, 3], ['fire', 2, 3]], phases: 'aaaarrrr' },
    shove: { cels: [['shove', 0, 3], ['shove', 1, 4], ['shove', 2, 3]], phases: 'aaaaaaaaaa' },
    hurt: { cels: [['hurt', 0, 4], ['hurt', 1, 6]], phases: 'hhhhhhhhhh' },
    die: { cels: [['die', 0, 6], ['die', 1, 8], ['die', 2, 30]], phases: 'd'.repeat(44) },
  },
};
