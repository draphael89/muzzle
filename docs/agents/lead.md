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

**Weak spots of the first pass** are superseded by the second pass below (the roll ball, the death map, the subtle S and N runs).

## Bram, second pass (2026-12-06): whole typed poses

The first Bram slid one standing pose per view by offset tables. Read blind beside FARSICK it scored 38-45 against 84-86; the cause
was the method, not the drawing. The second pass types a whole pose per cel per view.

- **Layout.** `views/beat.js` holds each clip's beat once (which cel is contact, coil, strike; bob and ribbon wave; the blade's angle
  per cel). `views/<s|se|e|ne|n>.js` hold only joints and that view's own tilted heads, leaning torsos and paws. `clips.js` keeps the
  holds and falls back to the old offset tables for any clip a view has not typed.
- **He grew.** 33 px, hips at y -11: on the old 4-7 px legs no stride could be seen. The fight plane (`chestLift`) went 10 -> 14.
- **The swings.** The sim's arc has no direction, so the art picks one that can be read: 1 chops down and ends low in front, 2 is the
  backhand up, 3 comes from high on the far side and ends low on the near side. West-side views are true mirrors (they used to turn
  the same way round on screen, which made the chop a chop up behind his head).
- **Measured** (silhouette change per cel, body only, S SE E NE N; `node src/art/tools/bram.mjs motion`): run 34, 36, 39, 36, 36
  (were 17-24; FARSICK's run facing the camera measures 35); swing one 32, 41, 49, 44, 38; swing two 37, 46, 44, 39, 43; swing three
  42, 50, 56, 52, 45; hurt 50, 47, 63, 55, 53; shove 47, 50, 62, 52, 43. The offset-table fallback gave 20-35 on the same clips. The
  number does not separate a good swing from a bad one (an arm alone moves it 20-40), so every sheet was also looked at.
- **Who typed what.** E and S run and first swing: the lead. Everything else: one Opus worker per view per round (round one SE, NE,
  N; round two all five), from a brief with finished views as examples, marks set first, at least six look-and-fix passes, one file
  each (`views/<view>.js`). Their sheets were read by the lead only.
- **Rules the workers' notes led to** (`index.js`, `clips.js`): the last flecks of a spent arc are dropped where they touch him (one
  sat on his heel); seen from behind the arc is drawn under him (over him it hid his head); a cel may name its swing arm's layer; the
  death opens on the view's own two hurt cels.
- **Still to do after this entry:** idle is still the offset-table breath; the roll's dive and rise are generic; the lying death is
  one drawing for every view; the shove's barge is the weakest pose in each view (it reads as a duck or a raised arm before a
  shoulder); nobody outside has scored the folded-in Bram against FARSICK.

## Decisions taken as lead

- **Combat from first principles** (`docs/design/combat.md`): no weapon swap, only one kind of shot can be struck back, shells come
  from melee and parries, own powder never hurts Bram.
- **The shot looks, turned round (2026-12-06, after gate 1):** the failure was polarity, not visibility: the reader found both
  kinds and gave them the opposite meanings. Three reasons, and a repaint had to beat all three: round and pink is the genre's
  parry ball; a point is a hazard; gold is the hue of fire. So the shot to dodge is a spiked burr with a dark heart, and the shot
  to strike is a clean pale ball, bigger, in a turning gold ring. I changed my own palette rule to do it: gold is the ring and the
  parry star, glim is the ball (it is the colour of the slug it becomes). The sim's kind is still `gold`.
- **Animals in the Authority's ranks (2026-12-06, David's word):** three of the four core enemies are animals; each wears a brass
  badge and one band of patina teal so the outfit reads at a glance; none wears red, orange or white. Species were picked for
  silhouette against a stocky badger: the widest body (boar), the smallest and fastest (rat), the tallest and narrowest (hound).
- **Smoke and scorch are typed, not computed (2026-12-06):** after three rounds of tuning a density field, I looked at how FARSICK
  does it: hand-typed cel sequences, "big, hollow, broken, specks", two flat tones. Effects round 4 follows that. The lesson for
  briefs: when a look swings between two faults under tuning, the machine is wrong, not its numbers.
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

## The juice pass (2026-12-06): rulings

- **`danger` is hostile shots and attack warnings, nothing else.** The hurt ring and shards are Bram's scarf red; the amendment that
  let the hurt shatter wear danger is withdrawn (two blind reads called it a collision with the shots).
- **White is the tick of a blow.** While Bram cannot be hurt he blinks by a lift of 0.6 that keeps his colours, three ticks on and
  three off. At 0.85 the blink was the white of a hit, and a blind read lost his aim on half the ticks.
- **A dead body is dark from its first tick**, dying or lying: its own colours, half way down to step 1 (`tint: ['own', 1, 0.5]`).
- **Draw-only tricks stay out of the sim:** the struck enemy's 1 px shudder, the hound's shot leaving his muzzle, the blink and the
  dark body live in `src/play/game.js` and `src/fx`. The feel numbers live in `src/content/rules/feel.js`; changing one moves every
  recorded fight, so the moments in `tools/feel-moments*.json` have to be found again by event type.
- **A warning never goes out.** The slam's ground outline pulses, and between pulses a thin outline stays.
- **One judge's absolute grade moves about 14 points between calls** (the same build: 70, 70, then 56 on other moments). Compare
  two builds inside one call, blind, and swap the order when the fights are on the same ticks.
- **Scripted edits:** a `//` comment appended in the middle of a line swallows the rest of it. It happened four times in this pass
  (an effect's puff, a `break`, a sheet row's fields, the heap probe's roll and shove). Comments go on their own line; `node --check`
  after every scripted edit.
