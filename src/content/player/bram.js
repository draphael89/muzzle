// Bram the badger: body, health, move, roll, shove and his clips. Ticks at 60 Hz, ground px. docs/design/combat.md "Bram".
// clips: the clip name the glue asks the art for in each state, and how long the fixed ones last (ticks). The art owns its cels and holds;
// the sim reports only anim = { clip, t } (t: 1-based ticks into the clip; for loops, ticks since the clip began, not wrapped).
export default {
  id: 'bram',
  hp: 6,
  bodyR: 5, // wall circle at the feet
  hurtR: 4, hurtLift: 14, // hurt circle, centred this far above the feet
  chestLift: 14, // swings and aim start at the chest, and every shot flies at this height (10 -> 14 when he grew to 33 px: the plane still crosses his chest)
  move: { speed: 1.6, accelTicks: 3, stopTicks: 2, swingMul: 0.35, waterMul: 0.6 },
  hurt: { immune: 12, ordinary: 1, heavy: 2 }, // immune 60 -> 12 (P3, the duel pass): at 60 a rush that never dodged traded through everything (combat.md "The duel pass")
  buffer: 7, // one press slot, newest wins, held this many ticks
  // again: after a roll ends (run out or cut into a swing or a shot), no new roll may begin for this many ticks; a press in the tail waits in the
  // buffer (its usual 7 ticks) and begins on the first free tick. 11 immune of 16 + 12 = 39% of a mashed roll, where it was 69% (combat.md "Frame contracts")
  roll: { ticks: 16, immune: 11, speed: 3.25, cancelFrom: 12, again: 12 },
  shove: { ticks: 10, dist: 44, hitPad: 6, push: 48, pushTicks: 12, wallBonus: 20, cooldown: 270, parryCut: 60 },
  push: { self: 0.25 }, // share of a body overlap Bram takes when he meets an enemy (the enemy takes the rest)
  run: { cycle: 24, stepAt: [1, 13] }, // a footfall (the step event) on these ticks of each 24-tick run cycle; the foot alternates
  clips: {
    idle: { loop: true }, run: { loop: true },
    roll: { ticks: 16 }, shove: { ticks: 10 }, die: { ticks: 44 }, // roll = roll.ticks, shove = shove.ticks; swing1..3 are the swings' own lengths
  },
};
