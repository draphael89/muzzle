// Feel table: per-entity hit-stop (ticks), camera trauma, knockback (px over ticks), flash (ticks). docs/design/combat.md "Feel table".
export default {
  hits: {
    light: { stop: 2, trauma: 0.12, knock: 6, knockT: 6, flash: 3 },
    third: { stop: 4, trauma: 0.25, knock: 18, knockT: 10, flash: 4 },
    shove: { stop: 6, trauma: 0.4, knock: 48, knockT: 12, flash: 5 },
    pellet: { stop: 0, trauma: 0.05, knock: 4, knockT: 4, flash: 2 },
    burn: { stop: 0, trauma: 0.05, knock: 0, knockT: 4, flash: 2 },
    blast: { stop: 0, trauma: 0.05, knock: 14, knockT: 6, flash: 2 },
    slug: { stop: 0, trauma: 0.05, knock: 4, knockT: 4, flash: 2 },
    detonation: { stop: 3, trauma: 0.3, knock: 14, knockT: 6, flash: 4 },
    parry: { stop: 4, trauma: 0.22, knock: 0, knockT: 0, flash: 3, world: 1 },
    kill: { stop: 5, trauma: 0.28, knock: 20, knockT: 6, flash: 4 }, // kill by Bram's own hand
  },
  stopGap: 4, // a new stop may begin at most every this many ticks, per entity
  playerHit: { freeze: 7, trauma: 0.35, flash: 6 },
  lastKill: { freeze: 8, slowTicks: 30, slowNum: 7, slowDen: 20 },
  traumaDecay: 0.025,
};
