// The Hedge-Cleaver: Bram's three-hit string, the parry and the spark motes. docs/design/combat.md "Swing" and "Parry".
// Each swing's clip (swing1..3) lasts wind + active + recover ticks.
export default {
  id: 'hedge_cleaver',
  swings: [
    { n: 1, wind: 4, active: 5, recover: 9, reach: 30, half: 65, dmg: 12, feel: 'light', nextFrom: 4, rollFrom: 2, step: 6, stepTicks: 3, motes: 0, clip: 'swing1' },
    { n: 2, wind: 4, active: 5, recover: 9, reach: 30, half: 65, dmg: 12, feel: 'light', nextFrom: 4, rollFrom: 2, step: 6, stepTicks: 3, motes: 0, clip: 'swing2' },
    { n: 3, wind: 6, active: 6, recover: 14, reach: 34, half: 105, dmg: 20, feel: 'third', nextFrom: 99, rollFrom: 4, step: 6, stepTicks: 3, motes: 3, clip: 'swing3' },
  ],
  // rollFrom: a roll (and only a roll) may cut a swing's recovery from this recover tick (1-based); a roll pressed earlier waits in the buffer
  lapse: 24, // a string lapses this many ticks after a swing ends
  shellThirdsPerHit: 1, // a melee hit on an enemy makes a third of a shell
  mowOn: 'swing', // 'swing': every swing mows its arc on its first active tick; 'hit': only swings that hit
  motes: { dist: 28, speed: 4, spread: 15, r: 3 }, // third swing: n motes fanned spread degrees apart, each a spark where it stops
  parry: {
    reachPad: 6, halfPad: 10, windTicks: 2, // gold shot centre inside (reach + pad, half + pad deg) on an active tick or the last windTicks wind ticks
    firstOnly: true, // [P6] only the first swing of a string strikes a gold shot back; the second and third only block it (a scuff). Mashed swings returned 3.1 orbs a run by accident (143 damage); a parry is now one deliberate opening stroke
    perfectTicks: 99, // perfect only in the first perfectTicks of the window (99: all of it; 4 and 3 were measured and moved the rush by under 3 points)
    sweet: 14, // [round 2] perfect only in the outer band: distance from the chest in [reach + reachPad - sweet, reach + reachPad]; nearer is a scuffed block
    scuffStop: 1, // hit-stop on Bram for a scuffed block (no slug, no shells, no stun, no world freeze)
    speedMul: 2.2, minSpeed: 4, turn: 3, cone: 60, dmg: 48, // 30 -> 48 (round 2: its own orb returned takes half a Surveyor's 96)
    pierce: 1, life: 120, r: 3,
    shellThirds: 3, stop: 4, worldStop: 1, // the stun from its own orb lives on the enemy (surveyor.stun)
  },
};
