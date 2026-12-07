// Fire on the 4 px cell floor. docs/design/combat.md "The floor".
export default {
  burnMin: 90, burnMax: 150, // ticks a cell burns before it turns to ash (rounded to even: the state byte holds ticks / 2)
  spreadMin: 8, spreadMax: 15, // ticks before a burning cell lights a burnable 4-neighbour. 2/4 -> 4/8 (round 2) -> 8/15 (round 3: the patch front takes 2-4.5 s). The wheel holds up to 15
  workCap: 256, // ignitions processed per tick; the rest wait and the tick is counted
  enemyDmg: 4, enemyDmgEvery: 10, enemySparkEvery: 20,
  playerGrace: 90, playerDmg: 1, // grace 27 -> 45 (round 1) -> 90 (round 3, Q6: the last lever after tokenHold 90). Keep it <= burnMin, or one burning cell can never hurt
  graceWarn: 9, // the hurt_grace event fires this many ticks before the grace runs out
  trappedR: 40,
  oil: { burnMin: 100, burnMax: 140, spreadMin: 2, spreadMax: 4, dmgMul: 2 }, // [new] an oiled cell (the Intern's trail) burns on any floor but water and puts its fire out only after 100-140 ticks (longer than playerGrace, so it can hurt Bram); fire passes into or out of it in 2-4 ticks; bodies on it burn for twice the damage
};
