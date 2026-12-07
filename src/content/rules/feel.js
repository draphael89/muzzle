// Feel table: per-entity hit-stop (ticks), camera trauma, knockback (px over ticks), flash (ticks). docs/design/combat.md "Feel table".
export default {
  hits: {
    light: { stop: 2, trauma: 0.12, knock: 10, knockT: 6, flash: 3 }, // knock 6 -> 10 (juice pass B: a light hit barely moved its victim)
    third: { stop: 4, trauma: 0.25, knock: 24, knockT: 10, flash: 4 }, // knock 18 -> 24
    shove: { stop: 6, trauma: 0.4, knock: 48, knockT: 12, flash: 5 },
    pellet: { stop: 0, trauma: 0.05, knock: 5, knockT: 4, flash: 2 }, // knock 4 -> 5: a full pattern moves a body 35 px
    burn: { stop: 0, trauma: 0.05, knock: 0, knockT: 4, flash: 2 },
    blast: { stop: 0, trauma: 0.05, knock: 14, knockT: 6, flash: 2 },
    slug: { stop: 0, trauma: 0.05, knock: 10, knockT: 5, flash: 2 }, // knock 4 -> 10: a ball struck back lands like it
    detonation: { stop: 3, trauma: 0.3, knock: 14, knockT: 6, flash: 4 },
    parry: { stop: 4, trauma: 0.22, knock: 0, knockT: 0, flash: 3, world: 1 },
    // kill by Bram's own hand. knock 20 over 6 -> 28 over 8: the body is thrown. A kill by anything else throws it too: out of the blast that
    // killed it (blastKnock over blastKnockT, after a hold of farStop ticks) or along the shot (shotKnock over shotKnockT)
    kill: { stop: 5, trauma: 0.28, knock: 28, knockT: 8, flash: 4, farStop: 3, blastKnock: 44, blastKnockT: 14, shotKnock: 18, shotKnockT: 8 },
  },
  stopGap: 4, // a new stop may begin at most every this many ticks, per entity
  always: ['block', 'kill', 'parry'], // stops the gap never swallows (P3, combat.md "Frame contracts"): a blocked swing, a killing blow (on the body and on Bram), a parry (on Bram and the shot)
  // a swing met by a shield: Bram and the shield's bearer hold for `stop` ticks (the 4-tick gap may not swallow it) and Bram is pushed back `push` px over
  // `pushT` along the line from the bearer to him, after the stop. The swing does nothing more to the bearer (combat.md "Frame contracts")
  block: { stop: 3, push: 3, pushT: 3 },
  playerHit: { freeze: 4, trauma: 0.35, flash: 6, knock: 12, knockT: 8 }, // freeze 7 -> 4 (seven ticks of a still picture read as a dropped frame); Bram is knocked 12 px along the blow (none before). Fire does not knock
  lastKill: { freeze: 8, slowTicks: 30, slowNum: 7, slowDen: 20 },
  traumaDecay: 0.025,
};
