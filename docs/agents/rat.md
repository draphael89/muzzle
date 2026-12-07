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

## Round 2

The blind reader scored round 1 at 48/100 (Bram 76). In round 1 the dark glass tank sat over his head like a hood, he was
cramped under it in E, the dead body flew 10 to 20 px from the anchor, and the idle wobbled by 1 px.

**Plan, written before drawing.** He is a small brown rat in a slate apron. On his back he wears a cream tin can, low like a
school pack, with two dark straps and a dark hose to a brass nozzle in his paw. He has three value masses: the tin is the light
mass (paper 6 with a cool mist shade), the fur and apron are the middle, and the straps, hose, eyes and apron shadow are the dark.
The tin has one wide teal band and one brass gauge or valve per view; no liquid shows. The whistle swells the tin in three typed
steps and opens the valve on the danger jet. The death bursts the tin into a lid and a cup, and he lies flat beside them.

Passes, in order (silhouette, then value, colour, detail):

- **Pass 1** (round-1 baseline on the sheets, grounds and beside Bram). The head was lost under the tank in S. In N the back view
  read as a jar with legs. The tank was darker than the fur. The death was thrown far from the anchor.
- **Pass 2** (value). The tank tones became `paper` 6 with `mist` 6 and 4 shade, so the tin is the lightest mass. The liquid and
  glass tones were removed. Every tank was lowered to sit on the back. Kept the brass to the bands, gauge and nozzle (10.8 %).
- **Pass 3** (silhouette: E, S and N). E: the tin went to 7 px wide behind the shoulder, so the body has room. S: the 1 px dark
  gap where tin meets head (`gap()` in figure.js) at first ate the whole visible sliver; the tin is offset to his left shoulder
  so a cream edge shows. N: the tin first read as a shirt with a belt. Changed: 9 px wide with a dome, the tail drawn before it,
  and both arms out at the sides with paws, so fur shows all round it.
- **Pass 4** (SE, NE and the N dome). SE got the valve on the far shoulder and a gauge on the edge. NE got the domed tin with
  straps and clasp. Each has its own sw1 to sw3.
- **Pass 5** (detail that carries the read). The straps are typed per torso map (`STRAP` in each view: rest, hunch, back, sit),
  so they follow the hunch. The hose starts at the tin's own root (`d` in the tank map). `declutter` was eating single strap pixels,
  so the strap part is kept.
- **Pass 6** (run). The feet did not leave the ground. The S, SE and E runs were retyped with an airborne cel 2 or 3 px up. The
  apron, paws and nozzle were raised so nothing drags below the soles. In N and NE the lifted feet hid behind the tin; the `heels`
  order key stamps their soles last.
- **Pass 7** (idle, stun, hurt). Idle and stun moves are now 2 px: the tin hitches 2 px, the tail shifts 2 px or more, and the
  stunned head sways by 2. The E hurt hose made a black bar until its root moved.
- **Pass 8** (whistle, all views). The three swell steps and the pink jet read at 1x. The valve cap tips 2 px when it opens
  instead of rattling 1 px.
- **Pass 9** (death). Rewritten in every view. Cel 0 keeps the flung pose. Cels 1 to 4 curl (`ball`, `ball2`) and then lie flat
  (`flat`, `flat2`): 17 px long, ear flopped, eye shut, soot on the fur. The lid and cup halves lie within 12 px of the anchor.
- **Pass 10** (room clip, seed 21). The runners read as rats with cream cans, the whistle reads, and the bodies read as lying rats
  with their halves, including on scorched ground.
- **Pass 11** (S tin, hose, grounds). The S tin moved 4 px to his left so it clears the shoulder. The hose was thinned. Checked turf,
  dark, straw and ash: standing, nothing fades more than 0.5 % on any ground; the worst cel is the death's die:1 at 3 %.
- **Pass 12** (gates). Added round-2 gates to `internGates`: the dark gap in S and SE idle, the N tin no wider than the S body + 2,
  the death (at least 14 px long, flatter than standing, halves within 12 px), an airborne run cel in S, SE and E, and no part that
  slides by exactly 1 px in idle or stun. Each gate has a planted fault that must fail. Stray pixels in the halves were removed.
- **Pass 13** (final strips for every clip, N and NE rows). A late edit had replaced every N and NE hose with one fixed path up
  the tin's side. On the strips it moved the drip socket to shoulder height and cut the hurt and stun hoses loose from their
  lowered tins. Reverted to the per-clip hoses typed in pass 7, which trail low beside him to the nozzle point. Nothing else changed.

**Facings drawn.** S, SE, E, NE and N are each typed. NW, W and SW mirror NE, E and SE; nothing on him is handed except the
nozzle paw, so the gauge and valve change sides in the mirror.

**Still weak.**
- In S the tin shows only as a cream sliver at his left shoulder plus the straps and hose; from the front he reads as "a rat with
  a pack" more than "a rat with a tank".
- In N the tin is as wide as his body, so the silhouette alone does not separate tin from rat; the value and the band do.
- In NE the airborne feet show only as soles over the tin.
- The pink tail is weak on straw.
- Seen top-down, the halves can read as floating above the body rather than beside it.
- Stray pixels on the death cels are near 4 % (the standing figure is under 1.5 %).
- In the E hunch the straps merge into one dark mass.
- The worst spur reading is 14.4 % (thin tail and strap ends).

**Doubts.** Nobody but the painter has looked at round 2; the blind read has not been rerun. The seed-21 room clip was shot at
pass 10; the pass-11 S tin shift and later changes were checked on the sheets only, not re-shot in the room. The 12 px limit for the halves is
measured from each half's centroid, not its farthest pixel.
