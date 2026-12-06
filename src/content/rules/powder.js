// Powder, sparks, detonations, cloud blasts and the chain's safety caps. docs/design/combat.md "Powder, spark, fire".
export default {
  maxStacks: 3,
  det: { dmgPerStack: 20, // tuned 22 -> 20 (proof Q1: circuit / melee 3.09x -> 2.99x, band 1.6-3)
         r0: 26, rPerStack: 6, splashPerStack: 10, push: 14, pushTicks: 6 },
  cloudBlast: { dmg: 18, pad: 8, push: 14, pushTicks: 6 },
  chainDelay: 4, // ticks from a blast to the sparks it passes on
  maxDepth: 6, // a blast at this depth passes nothing on
  maxBlastsPerTick: 64, // the 65th is dropped and counted
  maxClouds: 24,
  selfHarm: false, // powder blasts skip Bram
  sparkQueue: 512,
};
