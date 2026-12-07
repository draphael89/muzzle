# rat: the Defoliant Intern

Agent: rat (painter). Owns `src/art/enemies/intern/`, its entry in `src/art/enemies/check.mjs`, and this log. Date: 2026-12-06.
Local commits only. Nobody but the painter has looked at this figure.

## The written figure (written before the first map)

**Who.** A young rat in his first week at the Briarwood Land-Clearing & Zoning Authority. He is eager and overloaded, and terrified of
the thing on his back: a sloshing glass tank of defoliant that is always about to go. He is the smallest body in the game and the
fastest. The comedy is the look over his shoulder at the gauge. The threat is the whistle: the tank swells and the valve jets the
danger colour, and the player must see that from across the room.

**Known at 1x by three big shapes:** (1) two round ears with pink insides; (2) a dark glass tank bigger than his torso, with a green
liquid in it whose level you can see; (3) a long, bare pink tail. Detail (pencil, badge, gauge, apron string) is extra.

**Materials.**

| Part | Ramp and steps | Tones |
|---|---|---|
| Fur | `dun` 6, 4, 2 | 3 (the deep shade only on creases: it fades on the hedge-shade ground) |
| Ears, nose, paws, feet, tail | `flesh` 6, 4 | 2 |
| Rubber apron | `mist` 4, 2 | 2 |
| Authority teal (the apron string, one band) | `patina` 5 | 1 |
| Brass: two bands, valve, badge, nozzle, the liquid's amber surface | `brass` 6, 4 | 2 |
| Dark glass and the hose | `oil` 7 (sheen), 4, 2 | 3 |
| Liquid | `clover` 6 body under a `brass` 4 amber surface | 2 |
| Gauge face, pencil | `paper` 6 | 1 |
| Hot valve (whistle cels 2-5 only) | `danger` 5 | 1 |
| Soot (die only) | his own tones two steps down, plus `soot` 3 patches | |

No jade, flame or gold anywhere. Nothing above L .78. Brass is under a third of the body (worst 29 %).

**Height.** 24 px standing, with the tank. Bram is 33 px. He is about 15 px wide from the front and 30 px long from the side,
counting the tail.

**What each facing shows.**

- S: a small face between two big ears, the tank's crown and valve rising behind the head, its shoulders beside the cheeks, the
  apron's bib with a brass badge, the wand held low in his right paw. The tail curls out to his left on the ground.
- SE: the face turned right, with the snout pointing down the screen and the near ear the larger. The tank's far shoulder sits up
  and to the left with the gauge edge-on. The far foot is a pixel higher.
- E: the hunched back, the tank's whole profile with the gauge face-on and the hose running from its foot to the brass wand, and the
  tail's full length. The pencil is behind the ear.
- NE: the tank fills the lower left (it is on the camera side), with the head behind its top right: two ear backs and a sliver of
  snout. The gauge is edge-on at the right and the tail runs out to the lower left.
- N: the tank covers almost all of him. It sits lower on screen than in S because it is nearer the camera. You see ear tips at the
  tank's neck, heels, and the tail on the ground towards the camera.
- W, SW, NW mirror E, SE, NE. The pencil and the gauge change sides in the mirror; that is accepted.

**Clips in words** (holds from combat.md; the words are also above each clip in `clips.js` and each view file).

- `idle` 10/10/10/10: 0 stand. 1 he sinks a pixel; the tank has not followed, so the liquid tilts back; the tail tip lifts. 2 the tank
  lands a beat late; he looks back over his shoulder at the gauge (the needle has crept up); the hem swings. 3 face front again; the
  tail flicks.
- `run` 4 x 6: a scamper bent double. 0 contact: the near foot lands ahead. 1 gather: both feet under him, the body lowest, the tank
  still up. 2 stretch: pushing off, both feet off the ground, and the tank lands on his back. 3-5 the same on the other foot. The tail
  streams with a wave running down it, and the apron is blown back.
- `whistle` 6/6/6/5/5/5: 0 skid: heels dug in, leaning back, the tank thrown forward and the liquid slapped up its front. 1 he looks
  back at the tank; the liquid boils. 2 swell 1: the valve jets danger; his paws come up off the wand. 3 swell 2: the jet strobes; he
  crouches. 4 swell 3: paws clamped over his ears. 5 swell 3, the tank shaking 2 px, the jet strobing.
- `hurt` 3/7: 0 the flash: thrown 2-3 px back and a pixel up, chin up, in his lightest tones (marked `flash: true`, so a renderer that
  flashes on hit can drop it). 1 bowled over backwards onto the tank, feet in the air.
- `stun` 8/8: sat down, the tank set down behind him, stars wheeling, the valve cap rattling, the needle jumping, the liquid rocking.
- `die` 4/4/5/5/6 (the last held): the tank has gone up. 0 thrown up and back with limbs flung. 1 tumbling, curled. 2 a quarter turn
  on, about to land. 3 flat on his side, lower and flatter than he stood. 4 one ear flops: the twitch.

Sockets: `valve` (top of the tank), `drip` (the hose end), `head`, `feet`.

## Pass log

- **Pass 1** (S, E, N standing). The tank read as a wooden barrel. Amber liquid inside brass bands is a beer keg. Changed: the liquid
  went green with a pale sheen line, and the level was lowered from 7 rows to 5.
- **Pass 2** (beside Bram at 3x). The tank was a square box. In S the band crossed behind the ears and read as a hat brim. Changed:
  retyped the tanks with rounded shoulders and a sheen streak that follows the curve; the glass sheen was lifted to `oil` 7.
- **Pass 3.** In S the dark tank wrapped the head like a hood. Changed: the tank became a carboy with a narrow neck, so only the neck
  and the valve show between the ears. N now shows ear tips beside the neck. Wrote SE and NE as their own drawings.
- **Pass 4** (E clips). Mechanically all six clips work. The whistle's three swell steps and the danger jet read at once. The E body is
  cramped under the tank. Typed the lean tank for the run and the fallen-body maps for die.
- **Pass 5** (S, N clips). The S whistle is the strongest clip. In N, the tail whipping side to side carries the run.
- **Pass 6** (SE, NE clips and gates). The SE and NE clips read. The gates found lone pixels in feet, paws, the nozzle, the valve and
  the pencil, all single light pixels in two-tone maps. Changed: each became a pair, and the S standing figure dropped to 2.46 %.
  The flash cel fades into the bright dry grass; that is its purpose, so that one ground is exempt for that cel (stated in check.mjs).
- **Outside read after pass 6** (a reviewer with the transcript, not blind). The `lean` tank had been sketched with a rotation script.
  Swell made by repeating columns gives a flat-topped box. S and N, and SE and NE, stamped the same tank. The crown stepped at 45
  degrees like a cone. Bands, liquid and dregs read as stripes. No onion or 1x look at motion had been done yet.
- **Pass 7** (tank retyped, all views standing and whistling). Every tank map is typed by hand now. `swellMap` is gone. Each view
  has its own sw1, sw2 and sw3: the glass bulges past bands that keep their width, and the dome steps 4,3,2,1. Each band is one row.
  S shows shoulder straps (`a`), N a paper label (`W`), SE one strap over the front and NE the label. The liquid surface is the
  amber `brass` 4 meniscus with no dregs row, and the clover body under it is one shape. The swell now reads as three clear steps
  in every view. The danger valve shows from cel 2 and reads at 1x.
- **Pass 8** (gates). The N swell failed the grow gate (257 then 255 px) because the raised arms were drawn over the tank on the
  cover cels. Seen from behind, the arms are in front of his chest, so the tank hides them. Changed: the N cover order puts the arms
  before the tank. The gate's message now prints the per-cel pixel counts.
- **Pass 9** (sockets). In N and NE no nozzle shows, so drip fell back to the hose root at the tank. It is now the last hose point.
- **Pass 10** (runs, all facings at 6x). The E run's `lean` tank read as a striped ball at speed. Changed: the run uses the rest tank,
  which rides a beat late on its own offsets; `lean` stays only for the hurt knock-back. On N cels 0 and 3 the tail hung straight
  down like a post. Changed: the sway never passes zero, and the tail lies along the ground in a curve.
- **Pass 11** (beside Bram at 1x and 3x, three grounds, idle in five views plus the run and the whistle). He reads as a small brown
  animal under a dark glass tank with a green band of liquid, about two thirds of Bram's height. The tank's dark crown is weakest
  on the dark floor, but the brass bands and the liquid hold the shape. The pink jet reads on all three grounds.
- **Pass 12** (final sheets: every clip in S, E and N, plus SE and NE). Nothing was changed after this look.
  Weaknesses left: in E he is still cramped under the tank, and the hunched back hardly shows. The die moves the body
  10 to 20 px from the anchor (he is thrown), and I assume the actor does not re-centre on it. The S and N runs bob in place, as
  front and back runs do.
