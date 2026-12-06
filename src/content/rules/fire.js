// Fire on the 4 px cell floor. docs/design/combat.md "The floor".
export default {
  burnMin: 90, burnMax: 150, // ticks a cell burns before it turns to ash (rounded to even: the state byte holds ticks / 2)
  spreadMin: 4, spreadMax: 8, // ticks before a burning cell lights a burnable 4-neighbour. 2/4 -> 4/8 (round 2: a front you can read, not a flash)
  workCap: 256, // ignitions processed per tick; the rest wait and the tick is counted
  enemyDmg: 4, enemyDmgEvery: 10, enemySparkEvery: 20,
  playerGrace: 45, playerDmg: 1, // grace tuned 27 -> 45 (proof Q6: about a fifth of the masher's hits were its own fire)
  graceWarn: 9, // the hurt_grace event fires this many ticks before the grace runs out
  trappedR: 40,
};
