// The Hedge-Cleaver: Bram's three-hit string, the parry and the spark motes. docs/design/combat.md "Swing" and "Parry".
// phases: w wind, a active, r recover. Each swing's cels must sum to wind + active + recover.
export default {
  id: 'hedge_cleaver',
  swings: [
    { n: 1, wind: 4, active: 5, recover: 9, reach: 30, half: 65, dmg: 12, feel: 'light', nextFrom: 4, step: 6, stepTicks: 3, motes: 0, clip: 'swing1',
      cels: [['swing1', 0, 2], ['swing1', 1, 2], ['swing1', 2, 2], ['swing1', 3, 3], ['swing1', 4, 4], ['swing1', 5, 5]], phases: 'wwwwaaaaarrrrrrrrr' },
    { n: 2, wind: 4, active: 5, recover: 9, reach: 30, half: 65, dmg: 12, feel: 'light', nextFrom: 4, step: 6, stepTicks: 3, motes: 0, clip: 'swing2',
      cels: [['swing2', 0, 2], ['swing2', 1, 2], ['swing2', 2, 2], ['swing2', 3, 3], ['swing2', 4, 4], ['swing2', 5, 5]], phases: 'wwwwaaaaarrrrrrrrr' },
    { n: 3, wind: 6, active: 6, recover: 14, reach: 34, half: 105, dmg: 20, feel: 'third', nextFrom: 99, step: 6, stepTicks: 3, motes: 3, clip: 'swing3',
      cels: [['swing3', 0, 3], ['swing3', 1, 3], ['swing3', 2, 3], ['swing3', 3, 3], ['swing3', 4, 6], ['swing3', 5, 8]], phases: 'wwwwwwaaaaaarrrrrrrrrrrrrr' },
  ],
  lapse: 24, // a string lapses this many ticks after a swing ends
  shellThirdsPerHit: 1, // a melee hit on an enemy makes a third of a shell
  mowOn: 'swing', // 'swing': every swing mows its arc on its first active tick; 'hit': only swings that hit
  motes: { dist: 28, speed: 4, spread: 15, r: 3 }, // third swing: n motes fanned spread degrees apart, each a spark where it stops
  parry: {
    reachPad: 6, halfPad: 10, windTicks: 2, // gold shot centre inside (reach + pad, half + pad deg) on an active tick or the last windTicks wind ticks
    speedMul: 2.2, minSpeed: 4, turn: 3, cone: 60, dmg: 30, pierce: 1, life: 120, r: 3,
    shellThirds: 3, stop: 4, worldStop: 1, // the stun from its own orb lives on the enemy (surveyor.stun)
  },
};
