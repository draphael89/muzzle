// The Flintlock Blunderbuss: shells, pellets, powder, the smoke cloud and the recoil. docs/design/combat.md "Fire".
export default {
  id: 'blunderbuss',
  shells: 4, // capacity; the economy counts in thirds of a shell
  pellets: 7, spread: 32, speed: 6, life: 18, dmg: 5, r: 2,
  muzzle: 8, // px from the chest along the aim where the pellets start
  powderPerBlast: 2, // most stacks one blast adds to one body
  cloud: { ahead: 14, r0: 16, r1: 22, grow: 30, life: 150 },
  recoil: { dist: 8, ticks: 4 },
  cooldown: 22,
  clipTicks: 8,
};
