# lead log (2026-12-06)

## Bram (`src/art/bram/`)

**Written first.** A stocky badger pioneer, about 28 px tall. Known at 1x by three things: the white blaze down a dark mask, a red
scarf with two tails, and a brass-belled blunderbuss carried apart from the body. Five drawn views (S, SE, E, NE, N) mirrored to
eight. The gun arm is its own layer, drawn again for each of 32 aims; a swing's arm, cleaver and smear are drawn for the exact aim,
so one set of body cels serves every direction and the blow goes where the sim's arc goes.

**Look-and-fix passes (lead's eyes only; sheets in the scratchpad under `bram/p01..p08`).**

| Pass | Saw | Changed |
|---|---|---|
| 1 | a boxy human in a badger mask | pear torso, short legs, 28 px, wider head |
| 2 | E head read as a bird skull; N head read as a face | 15x12 profile head with a bold stripe; a back-of-head map with the crown stripe and grizzled fur |
| 3 | N scarf tails crossed like braces; the cleaver's point went under the ground line | both tails hang and lean one way; blade 11 px, new carry angles |
| 4 | gun at diagonal aims thin, the bell a 1 px line (`piece` shears wide shapes) | each gun part an oriented quad (`poly`), lit face and shade, checked at all 32 aims |
| 5 | barrel lost against fur and arm; gun hidden behind the head when aiming north | iron 6/4 barrel, warm wood stock; arm, then gun, then paw; east-side views carry the gun in the near paw; the layer goes behind the body for aims up the screen |
| 6 | the jaw's cast shadow darkened the scarf | lit parts skip the cast row |
| 7 | swings looked like a rotated arm | five cels per swing, uneven holds, lunge and dip, scarf whip, crescent smears (full, hollow, flecks) matched to the sim's arc |
| 8 | no shove, hurt or death | three more clips, the down map, gun recoil 0..3 px |

**Weak spots.** Limbs still a little tube-like. Hips and legs are one dark mass. The roll ball (15x13) is small beside the standing
figure. Run in S and N is subtle. The death map is a first pass. SE and NE rolls reuse the side ball. About 9-10% of the body fades
into the darkest ground. Proof (a), three sizes, was not run: he was drawn once at 28 px, inside the addendum's ruling.

## Decisions taken as lead

- **Combat from first principles** (`docs/design/combat.md`): no weapon swap, only gold diamonds can be struck back, shells come
  from melee and parries, own powder never hurts Bram.
- **After sim round 1:** the parry gets a sweet spot at the blade's outer band, and a late swing still destroys the orb (a scuffed
  block: safe, no reward); the Surveyor goes to 96 hp and its own orb returned takes half of that; grass fire spreads half as fast.
  Round 2 measures them.
- **HUD:** health as rosehips in scarf red (the HUD is Bram's; nothing in it wears danger or gold), powder as four paper cartridges
  that fill by thirds, the shove as a paw that rests dark.
- **Contracts settled at integration:** see `STATUS.md`.

## NOT WIRED (as of this entry)

- The game scene (`src/play/game.js`) is not registered with the shell: `src/shell/app.js` still boots the lab.
- `src/render/pack.js` does not read `buf.cls` yet; `src/shell/draw.js` does not forward the canopy or call the effects.
- `src/fx` and `src/audio` are not connected.
