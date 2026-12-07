# The effects language

How every effect in the game is drawn. It binds `src/fx/`, the ground shader's fire and the burnt floor. Each rule
names the check that holds it; a rule with no check says so. The rules came out of blind reads of in-engine frames
(what a stranger said was wrong), not from taste alone, and each records the fault it answers.

The palette's reserved colours (`src/art/palette.js`, header) are part of this language: `danger` is hostile shots
and attack warnings, `gold` is "strike this back", `glim` is the hero's steel, `flame` is fire, `scarf` is the hero's
hurt, `ash` is burnt ground. An effect never borrows another's colour.

## 1. One mass

An effect is one shape with one outline, typed as cels. It is not a cluster of parts: no ring of puffs, no
four-point twinkle, no disc with sparks scattered round it.

- The blast is one low cloud of fire with flame points on its upper edge (`cels-boom.js` `MASS`, `blast.js`).
- The contact of a blow is one burst thrown out of the body along the cut (`paint.js` `hitStar`).
- Fault answered: readers called the old blast "white bubbles" and the old contact "a twinkle laid on him".
- Checks (`tools/fx-sheet.mjs`): `detonation not round`, `ring never filled`, `contact is one piece`.

## 2. Three flat tones

A mass has a hot inside, a body and a shade, each a flat cluster of a size the eye can count. The hot tone sits up and
left (the sun's side), the shade on the edges that face down and right. No gradient, no dither, no fourth tone.

- Check: `detonation not flat` (at least three flame steps each cover 12 % of the fireball on ticks 2 to 4).

## 3. Nothing thinner than 2 px

A ray, a ring, a crack or a scrap is at least 2 px thick for its whole length and ends blunt. A 1 px line reads as a
scratch on the screen, and a ray that tapers to a point is a hairline for half its length.

- Checks: `contact stroke` (every pixel of a contact burst lies in a 2 x 2 block of the burst, bar the stair corners
  of a slanted edge), `ranks pieces` (no typed piece under 3 px), `floor keeps it` (no scrap under 3 px).
- Exceptions, on purpose: an aim line (1 px, it is a sight line and must not hide what it crosses), and single
  sparks, flecks and embers, which are 1 px points, never lines, and capped in number (rule 8).

## 4. White is brief and stays inside a rim

White is the loudest thing on the screen and the hero's own colour, so an effect earns it for one or two ticks and
wears a rim of its own colour while it does: flame round a blast's white core, dark steel round a blow's white heart.
The rim is what keeps the shape when the thing behind it is also white (a body in its hit flash).

A body does not stay white for long either: one flat white tick at the blow, then two tones (white and a grey-mauve)
that keep its pose. And white is never laid on white: a body the blast killed, standing in the blast's white mass, is
cut out of it dark and drawn above it, and so is Bram for the two ticks of the core (he keeps his scarf and his
stripes). The dark cut-out means one thing, this died here; a body the blast only hurt is not cut out.

- Checks: `blast white first` (white on ticks 0 and 1 only; the first frame is the biggest), `gun flash` (near-white
  on the first tick, gone by tick 6), `contact rim` (a blow's white is ticks 0 and 1 only and never touches the
  outside), `blast cut-out` (who stands in the mass is named for its five white ticks, Bram for two; the shader that
  draws the cut-out has no check of its own).
- Fault answered: a fresh reader called the flat white held for 2 to 5 ticks "missing sprites or a debug fill", and
  three blind strips of a blast kill could not say who had died.

## 5. Things end by breaking or by leaving

An effect ends as pieces that part and travel, or by shrinking along its own shape. It never ends by losing pixels at
random and never by fading: nothing in this game is drawn half there.

- Checks: `gun cloud` (the cloud ends as 6 to 8 separate pieces), `gun smoke`, `smoke budget`. The contact ends as
  square dabs flying on along its rays (held by `contact stroke`).

## 6. Reach is told on the ground, and true

If an attack has a reach, the ground shows it at the size the rules use. The blast's ring ends at the splash radius;
the boar's slam warning is the arc the slam hits. Both are plain circles in the rules, so both are drawn as arcs of a
circle, not as spiky shapes whose reach has to be guessed.

- Checks: `ring ends at reach` (within 1.5 px of the splash radius), `scorch is ground`.
- The slam's warning has no measured check yet (it is drawn from the same numbers the rule reads).

## 7. A mass throws no halo; steel throws no light

Only fire and burning powder light the ground: a blast (for five ticks, out to 1.3 of its reach), a muzzle flash
(three ticks), standing fire, a parry's gold (briefly). A blow of steel, a shot in flight and a spark do not: a lamp
under each of them drew a pale disc on the floor that readers took for an engine's glow. An effect's own pixels glow
too little to raise a bloom ring around it.

- Checks: `blast lamp`, `steel casts no light`.
- A lamp on pale ground shows its falloff as a stepped disc. Keep lamps small and short: the parry's is 44 px, the
  muzzle's 64 px for one tick and 44 for two.

## 8. Nothing small over a mass, and nothing over the hero

While a mass is on screen, sparks, numbers and motes stay off it; the count of small things one event may throw is
capped. No effect covers the hero's body: smoke goes behind him or opens round him.

- Checks: `gun impact cap`, `number clear of smoke`, `hero box cover`, `ranks hero cover`.

## 9. The floor is quieter than the figures

The ground under a fight is big flat clusters with detail in a few chosen spots, and its values sit away from the
bodies that stand on it. Burnt ground is a cool pale grey (ash steps 6 and 7) with a few flat char marks: darker and
it swallowed the hero's dark fur, upright stubs on it caught the light as a second texture. Under a live fire the
same ground is drawn three steps darker (char), so flames keep a dark ground to burn against, and it pales as the
cell burns out.

- Check: `tools/edges.mjs` (in the engine, lit): on burnt ground the share of a body's outline lost to the floor is
  within 5 points of its share on grass, and its median edge contrast at least 0.9 of it, for the hero and for
  enemies; `--control 1` proves the measure can see a lost edge. Measured on 7 December on seeds the tuning did not
  use (41 to 46): hero 9.5 % lost on burnt against 10.7 % on grass, contrast 0.219 against 0.233; enemies 15.6 %
  against 15.6 %, 0.155 against 0.155.

## 10. The floor remembers

A blast leaves its scorch, a kill leaves its scraps where they fell, a shot leaves its casing. They are ground, drawn
under bodies, in clusters big enough to read, and they stay for the fight.

- Checks: `floor keeps it`, `gun casings`.
