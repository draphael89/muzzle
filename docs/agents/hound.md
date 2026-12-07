# hound: the Cinder Bailiff

Agent: hound (painter). Owns `src/art/enemies/bailiff/`, its entry in `src/art/enemies/check.mjs`, and this log. Date: 2026-12-06.
Spec: `docs/design/combat.md`, "The Authority's ranks" and "The Cinder Bailiff: a hound".

## The written figure (before the first map)

**Who.** A lean lop-eared hound who serves the Authority's eviction notices and enjoys it. Loose, lazy, showy: a gunslinger's slouch
in a civil servant's coat. Everything on him trails (ears, coat tails, the whip tail, the whistle on its cord). The comedy is the
whistle: cheeks out, ears flung straight up. The threat is how still the two pistols stay while the rest of him sways.

**Known at 1x by:** (1) a long plum coat, tall and narrow, the collar up round a long tan muzzle; (2) two dark lop ears hanging past
the collar; (3) a small iron pistol in each paw, held low and still.

**Materials** (four ramps of body, two of trim; 14 colours at rest, 15 with the hot whistle, never more; as built after pass 8):
- fawn (tan fur: head, muzzle, paws, legs, tail): three tones, 6 lit crown and muzzle bridge (`u`), 4 body, 2 shade.
- hide (the dark saddle and the ears, the nose, the eyes, the pistol grips): 3 lit ear, 1 ear shade, grips, eyes and nose.
- plum (the coat, the Bailiff's owned hue): three tones, 6 lit shoulder and lapel, 4 body, 2 skirt shade, folds and the belt.
- brass (Authority mark: badge on the left lapel, buttons, the whistle): two tones, kept on plum, never against fawn.
- patina (Authority mark: the armband on his right sleeve, the near one in E, and a tab on the back belt so it shows from behind): two tones.
- iron (the pistols: barrel and lock): two tones, the light one high enough to read on the dark ground.
- danger only on the whistle, only in the `whistle` clip's cels (a glyph swap, never typed into a map). No gold anywhere.

**Size.** 38 px standing (ear-crown at y -38, soles at y -1), 13 px across the shoulders, 15-17 px across the hem. Head 11 rows.
Coat from the collar points at y -30 to an uneven hem at y -8 / -6; 6-7 px of tan leg and a dark paw below it.

**What each facing shows that the others do not.**
- S: the muzzle pointing at the camera, foreshortened into a pale wedge with a big dark nose at the bottom, between two hanging ears;
  the lapels opening in a V on a tan chest with the whistle on its cord; the brass badge; the skirt open at the front over the legs;
  both pistols held low and out from the hips, muzzles at the ground ahead.
- SE: the near cheek and the muzzle angled to screen right; the near (left) lapel wide and the far one a sliver; the skirt's front
  edge swung across; the far ear shows only its tip.
- E: the muzzle's whole length to the right, one ear hanging from the back of the skull, the coat's long back line ending in a tail
  flap, the whip tail out of the vent behind, the near pistol forward at the hip, the far one a dark stub behind.
- NE: the back of the head with a sliver of cheek and the muzzle tip past it, the raised collar's back, the vent and the tail.
- N: no face. The collar up to the ears, the ears hanging either side, the long back with the belt and its teal tab, the back vent
  and the whip tail out of it, the pistols' grips at the elbows.

**Clips in words** (holds are sim ticks and are the spec's).
- `idle` 10,10,10,10: c0 weight on his right hip (screen left in S), easy; c1 the ears lift (head up 1), the left pistol starts to
  turn in his paw; c2 the chest sinks, the ears drop past rest, the pistol is upside down mid-twirl (barrel up); c3 the pistol is back
  level, the ears come to rest a cel late, the tail swings the other way.
- `walk` 5x6: a loose lope. 0 contact (near paw lands), 1 down (weight, lowest), 2 passing/up, 3 contact other paw, 4 down, 5 up.
  Coat tails swing a cel behind the hips, ears trail and bounce 2 px a cel late of the head, the tail swings opposite the hips.
  The pistols ride level, still: they move only with the chest.
- `vault` 4,5,6,4: 0 gather: a deep crouch, coat pooled, ears forward, pistols tucked; 1 spring: stretched tall, feet leaving the
  ground, coat spread like wings behind; 2 clear: the apex, knees tucked, highest cel, coat flared out, ears flung up behind;
  3 land: a crouch lower than the gather, coat still settling, ears flopping down late. The contact shadow stays on the ground and
  shrinks as he rises.
- `whistle` 6,6,6 (the tell): 0 the pistols cross at his chest, the head tips back; 1 paw to mouth, cheeks puffed, ears start up,
  the whistle hot; 2 blowing: ears flung straight up, whistle hot, the whole head back. One clear change of silhouette: the ears up.
- `fire` 2,6,2,6,2,8: 0 left pistol snaps out at the target (2 ticks, a jump); 1 its recoil, the left arm up, the right still;
  2 right pistol out; 3 its recoil; 4 both level together for the ball; 5 the long recoil: arms up, the coat thrown back behind,
  ears flipped back, held.
- `rest` 22,23: 0 a pistol raised to the muzzle, blowing the smoke off; 1 head turned away, glancing for the next hedge, the pistol
  dropped back to his hip, ears swinging.
- `hurt` 3,7: 0 the flash: the whole figure in its lightest tones, already thrown 2 px back; 1 folded over the hit, head down,
  ears flung up, coat swung forward.
- `stun` 8,8: swaying 2 px left and right, head lolling the other way, pistols hanging muzzle-down, ears swinging late.
- `die` 6,4,4,5,5,6: 0 hit, spins on one heel (drawn turned a quarter); 1 turned half (seen from behind), the coat flaring; 2 the coat
  wraps him, a narrow plum column, knees going; 3 toppling onto his side; 4 down in a heap of plum, bounced 1; 5 the heap flat on
  the ground with one ear out and one pistol beside him. Ends lower and flatter than he stood.

**Sockets.** `muzzleL`, `muzzleR`: the mouths of the pistols in his left and right paw as drawn on the east side; on facings 5-7
the drawing and the points are mirrored and the names are NOT swapped, so `muzzleL` is always the pistol that fires first. `whistle`, `head` (top of the crown), `feet` (both soles), and `tip`:
the muzzle of the pistol that fires on this cel (left on fire 0-1, right on 2-3, the right one on 4-5), else the right one.

## Pass log

```
pass 1  S, E, N standing. Silhouette: S head a bag with the ears glued to its sides; pistols unreadable (a dark grip block and a
        1 px tip); coat front cluttered with five brass dots; N back yoke a flat horizontal stripe that read as a strap. E reads.
        Changed: retyped HEAD.S 11 wide with a pale muzzle wedge; ears rooted at the crown corners and hung outside the cheeks;
        coat front cut to a badge and two buttons; N yoke as a lit wedge narrowing to one fold; E skirt's back starts under the
        torso's back so the coat's long back line runs on.
pass 2  Pistols still sticks. Changed: pistols are typed maps per clean angle class (level, 2:1, 1:1, 1:2, down, up, up 1:1, up
        1:2), each with paw, hammer, grip and a two-row barrel; the west-pointing ones are the east ones mirrored. Arms bent out.
pass 3  SE and NE drawn as their own views: a turned head with the muzzle to the lower right, the near lapel wide, the far ear's
        tip only; NE the back of the head. NE's snout on the crown read as a horn: moved down to poke past the cheek.
pass 4  Beside Bram at 1x on the three grounds (first time). His head is a bold shape; mine small and soft, the coat fussy.
        Changed: ears broader (half widths up to 2.3), the S lapel a single lit mass, the skirt's right half one dark plane.
pass 5  All nine clips baked. The hem swing tore the skirt into strips (row bands sheared 3-4 px apart). Changed: a hem may swing
        2 px at most and never drop (figure.js throws otherwise); anything bigger is a typed `flare` skirt (S, E, N).
pass 6  Vault apex legs hung straight: the feet were lifted with the body, so no knee showed. Tucked them (soles 13-14 px up, knees
        out). Whistle cel 1's ears lay flat like a hat brim: angled up. From behind the hot whistle was under the paw: drawn after
        the arms. S fire's arms hung at the hips like the idle: paws brought in front of the chest, pistols at the camera.
pass 7  The gates: 17 colours in the whistle (15 + two danger tones) -> one danger tone; the hurt's flash melted 20 % into the
        sunlit grass (fawn 6 is the grass's value and hue) -> fur flashes to paper 6, coat to plum 7, both under L .78; paws flat
        two-tone blocks were lone pixels -> one tone.
pass 8  Beside Bram at 1x again. In greyscale the ears were the coat's value (hide 4 = plum 4 = L .40): no dark mass. Ears to hide
        3 / 1 (L .34 / .23): a dark frame round the face, as the mask is on Bram. 14 colours at rest, 15 with the hot whistle.
pass 9  Clip sheets S, E, N and the vault onion: the head path is a clean arch, the shadow stays down and shrinks, the apex
        silhouette (tucked, arms out, ears up) breaks the stand. Idle and rest read.
pass 10 First look at the eight-facing 1x sheet since pass 1, the SE and NE clip strips and stun. Mirrors hold; S, E and N
        silhouettes are three different shapes. Stun swayed 1 px in E (a halving left in the code): now 2 px in every view.
        Idle's hem moved 1 px (a one-pixel wobble): now 2. The danger gate now also checks the danger pixels sit on the whistle.
pass 11 7x standing and idle: the hanging pistols (the 1:1 and 1:2 maps, S and N at the hips) were single-pixel staircases, a grey
        scratch at 1x. Retyped both with a two-pixel barrel the whole way down; they now read as a bar beside each leg.
pass 12 Rest strips S, SE, E, N: in S and SE cel 0 the paw sat on his face with the barrel straight up behind it (a paw at the face).
        Wrist dropped below the chin and out, barrel at 1:2 up to the muzzle, so the pistol shows beside the snout.
```

### Notes for whoever wires him in

- Socket names: `muzzleL` / `muzzleR` are the pistols in his left / right paw as drawn on the east side. On facings 5-7 the frame
  and the points are mirrored and the names are not swapped (index.js header): `muzzleL` is the pistol drawn extended on fire 0 in
  all eight facings. `tip` is the pistol that fires on the cel (left on fire 0-1, right on 2-5). While he lies dead (die 2-5) the
  muzzles are null and `tip` is the head. `whistle` is the whistle's pixel (beside his head from behind, where it shows as the tell).
- Walk: each planted sole travels 6 px back over a 6-cel, 30-tick cycle (two steps), so about 0.4 px a tick keeps the feet still.
  The spec gives no walk speed; nothing gates foot drift.
- `hurt` cel 0 is painted as a flash and marked `flash: true`; a renderer that already flashes on hit can drop it.
- Danger shows only on the whistle in `whistle` cels 1-2 (a swap, never typed). No gold. Brass under 3 %.

### What is still weak (nobody but me has looked at it)

- The pistols are small and read at 1x only when held out level (E, SE, fire); hanging at his hips (S and N idle) they are a grey
  scratch, even with the two-pixel diagonal barrels of pass 11.
- SE and NE have no flare skirt of their own: they borrow S's and N's in the vault and the long recoil.
- The fighting clips are typed per view as whole joints over the standing maps; the coat top and the skirt are the same maps in
  every cel, so a fold never moves with the body. The coat cannot bend at the waist: the hurt's "folded over" is a head drop.
- The 12-tick recoil holds are single still cels: the coat and ears move between cels, not inside the hold.
- Walk: offset tables, not typed poses; the E far leg is dark and thin against the near one.
- Rest c0 (smoke off the barrel): S and SE now show the barrel beside the snout, but it is small; E and N still put the paw at the
  face, and there is no smoke drawn (the fx layer would own it).
- The death heap and topple are shared by every view; the wrap's ears are a few pixels and barely read.
- Beside Bram he reads as the same game and palette, but lankier and softer in value: Bram's dark legs and white head give a
  stronger three-value read than the plum coat does.

## Round 2

Painter: hound2. Date: 2026-12-06. A blind outside reader scored round 1 at 38/100 (Bram 76, the boar 66): it read a dog, but the
pistols as "twin knives", NE as N, the whistle ears as rabbit ears, the whistle's warning lost in the purple coat, the death as "a
turtle or beetle", the whole "murky". This round answers those, in the order silhouette, value, colour, detail.

### What changed in the written figure

**Known at 1x by:** (1) a long indigo coat with an iron stand-up collar round a tan muzzle; (2) a brass pistol held up by his right
shoulder, barrel up, and the other out from the hip; (3) two dark lop ears that fly up as soft flaps when he whistles.

**Materials** (14 colours at rest, 15 with the hot whistle):
- fawn 6 / 4 / 2: head, muzzle, the tail, the paws (tan points).
- hide 3 / 1: the ears, and now the legs (the dark saddle colour). The legs are his dark base, as Bram's are. Eyes, nose, grips and locks are hide 1.
- indigo 5 / 3 / 1 (`C c p` = steps 5, 3, 1; L .46 / .33 / .22): the coat. A new ramp, `indigo`, appended to `palette.js`.
- iron 2 / 1: collar, cuffs (the last pixels of each sleeve before the paw), belt.
- paper 5: the armband on the right sleeve, with one brass 3 badge pixel on it.
- brass 5 / 2: the pistol barrels and flared muzzles, the badge, the buckle, the cold whistle.
- danger 4: only the whistle's 3x3 block in `whistle` cels 1-2, reached by a swap.

**Colour choice: indigo, not creek.** I painted both onto the round-1 figure and set them beside the Surveyor and the hot whistle on grass,
burnt ground and straw at 1x and 4x (`coat-candidates.png`, listed in the hand-back). Creek (hue 205-245) is the Surveyor's own teal: at
1x the two read as one faction colour, so creek fails the first test. Indigo (hue 270-288) sits about 70 degrees from the Surveyor's
patina and about 70 degrees from danger. The magenta whistle is loudest on it of the three coats. Pass 7 moved the coat from steps
6/4/2 to 5/3/1, so the tan head is the one light mass. Note: `palette.js`'s header and its `plum` line still call plum "the Bailiff's coat";
I may not edit existing ramps, so the lead should update those comments. Plum is now unused by him.

**Measured, not guessed** (OKLab distance, 0.08 = the sheet's fade threshold): brass 4 is fawn 4 (0.012), so a barrel must never lie on fur.
Each pistol has a dark lock between paw and barrel, and the barrel's dark row is brass 2 (straw 0.24 away; brass 5 alone is 0.10).
Every dark tone (hide 1/2, iron 2, indigo 1-2) is within 0.08 of burnt ground (ash 3).

### The pistols

All eight angle classes are redrawn as typed maps (`maps.js GUN`): a 2x2 paw, a dark lock and hammer, a brass barrel two pixels thick and
at least seven long, lit on its upper edge, with a mouth one pixel wider each side, and a dark grip under the paw. The west-pointing ones
are mirrors. A far pistol keeps its lit brass. Darkened, as the far rule did at first, it read as a brown stick.

Standing in every view: the right pistol up beside the shoulder, barrel up (`0,-1`), elbow dropped, with at least a pixel of air between
the mouth and the ear. The left one out from the hip: level outward in S, E and N, `2,1` in SE, hanging muzzle-down in NE (see pass 8).

### Pass log

```
pass 1  Five standing views with the new tones, the raised right pistol and the hip pistol. Silhouette: the raised pistols read at 1x
        as brass bars with a mouth; the S hip pistol reads as a gun. Faults: the far hip pistols drawn a tone darker were brown sticks;
        N's idle cel 0 had a twirl key (gun -1,-2) that drew a diagonal stick that read as a tail; NE still used round 1's back of head.
        Changed: the far rule no longer darkens G; N's TWIRL starts at rest; every TWIRL redone for the new hip pistol.
pass 2  NE head redrawn with the muzzle out past the cheek. First try put the muzzle on the crown: it read as a horn. Moved down to the
        cheek rows. The near ear hung down the middle of the face as a dark stripe: moved to the skull's side.
pass 3  Whistle, all views. Wrote it again in words: 0 the breath (sunk, pistols hanging, ears forward); 1 up, the whistle in his
        teeth, both pistols thrown up, the ears out; 2 on his toes, the ears flung up. The whistle is a 3x3 block (figure.js draws
        it, no cord, when hot) placed per view on the fur under the nose (S), past the nose tip (SE, E), past the cheek (N, NE).
        The danger now reads at once. Faults: the flung ears (typed maps, `EAR.up` / `EAR.out`, since a three-point taper can only
        make a spike) were two-pixel arcs and read as ram's horns; the death lay with its legs under it and read as a short-legged
        animal standing. Death redrawn whole as `DIE.lie`, a hound on his side with the pistol and badge on the ground in front.
pass 4  Ears: filled flaps, dark rim, the tan inside showing (a lop ear flung up shows its lining), arching over with the tip hanging
        down. They read as ears. The raised pistols beside the flung ears made a harp shape: in the whistle the arms now spread wide
        with the pistols angled up and out (`-1,-1` / `-1,-2`), clear of the ears.
pass 5  Fire, all views, written again: every arm straight from shoulder through elbow to paw along the view's aim (S down-and-out,
        SE 1:1, E level, NE 1:1 up, N foreshortened up); on each recoil cel the arm kicks up a class and he rocks back; the ears and hem
        move on the cel after the kick, not on it (cels 2, 4 and 5); the coat takes a typed fold variant (`COAT['S.back']`,
        `['E.back']`, `['*.lift']`) on those cels instead of the rest map. E, S, SE and N read. NE cels 0-1 did not: the near pistol
        stayed up by the shoulder, so the far pistol's shot was lost.
pass 6  NE fire: the near arm drops to the hip for cels 0-1 and the far barrel is pushed out past the head. Rest cel 0 hid the barrel
        against the fawn face (brass on fur, as measured): the barrel now goes up beside the cheek (S, SE) or in front of the
        nose (E). E hurt cel 1's hanging pistols crossed in front of the legs like a basket: now straight down. Walk, stun: hold.
pass 7  Beside Bram and the Surveyor on grass, burnt and straw at 1x and 4x, and in greyscale. The silhouette read is good; the value
        read is not: the fawn head (L .52) sat on the lit coat (L .52), so there was no light mass, just a mid-value body. Coat
        down to indigo 5/3/1, legs to hide 3/1 (dark), paws tan. Greyscale now: light head, middle coat, dark ears, collar and legs.
pass 8  New gates in bailiffGates (each with a planted fault): 3x3 danger block; no danger pixel touching indigo; the death at least
        26 px long with pistol and badge; at least 20 px of brass barrel in every standing view; NE's silhouette at least 20 %
        different from N's. They caught two real faults: SE's block touched one coat pixel (moved 1 px right), and NE differed
        from N by 16 %. NE fixes: the far pistol hangs muzzle-down, the head turns 1 px to the aim, the near ear moves behind the
        cheek so the muzzle shows. Now 20 % +.
pass 9  In the room: seed 21, 900 ticks, two Bailiffs and a Surveyor, lossless, cut into strips (whistle, fire, die, vault, hurt).
        The indigo coat reads strongly on straw and grass; the 3x3 magenta whistle shows at his head on whistle cels 1-2 at 1x;
        the fire kicks read; the hurt flash is clear. On straw the brass pistols are faint (as measured). The first death was
        buried in fire; the later one showed a tan head and a pistol, but the body was a domed blue mound.
pass 10 Death: longer and flatter (34 px), the tail out behind, the coat spread on the ground. Legs pointing down the screen read as
        a low animal standing; diagonal legs read as a gallop; legs stretched flat along the ground in front of him read as lying.
        Kept those.
pass 11 Detail at 4x and 8x: the eight-facing sheet, the mirrors (hold), the pistol maps on indigo, grass, straw and burnt.
        The 2:1 and 1:2 maps kink at the lock; at 1x the kink does not show. Left as is at first.
pass 12 Pistol maps retyped, all eight: even step runs (2:1 runs of two, 1:2 runs of two rows), the lock where the slope starts,
        the muzzle flare on a brass pixel. The kinks are gone at 8x.
pass 13 Wrap and topple recoloured to the round 2 figure: dark legs with tan paws, the iron collar, no buttons. They had kept round
        1's colours and flashed a different dog for two cels.
pass 14 NE body. With the pistols removed NE differed from N by only 13.1 %: the pistols had carried the gate. Redrew NE as a
        three-quarter: the coat map retyped narrower on the far side with the near shoulder turned to us, body and head 1 px
        toward the aim, the far foot 3 px higher on the ground (the stance seen at three-quarters), and the far pistol back out
        from the hip (2,1 down-out, not hanging). Body only now 22.9 %, with pistols 27.9 %.
pass 15 Silhouettes of whistle cel 2, vault cel 2 and the lying death at 1x: the whistle ears read as flaps beside the head; the
        vault apex from the front still leans towards horns (logged); the death is a long low animal with a head.
```

Checks at the end: `node src/art/enemies/check.mjs`, `node tools/smoke-play.mjs` and `node tools/verify.mjs` each exit 0. Bailiff:
worst colours 15, body lone px 1.31 % standing / 2.54 % posed, brass 10.6 %, worst fade 5.3 % (die:4:0).

### Facings drawn

S, SE, E, NE and N are each drawn as their own view for every clip; NW, W and SW are mirrors (the armband changes arms in the mirror,
accepted in round 1). The death's last three cels (wrap, topple, lie) are still one drawing shared by every view, mirrored on the west side.

### What is still weak (I painted it, so I am its worst judge)

- No outside eye has seen round 2. Every judgement above is mine.
- Burnt ground: 12-25 % of him fades into ash 3 (dark legs, ear shade, coat shade, iron trim). Bram fades 28-34 % on the same ground,
  so it is the game's dark palette on that floor, but on burnt ground he is mainly a tan head, brass and a blue coat. The gates do not cover burnt ground.
- On straw the brass barrels are faint at 1x: only their brass 2 row reads. A darker barrel would read better on straw but stop
  looking like brass.
- The coat uses indigo 1 as a broad shade plane, though the palette header keeps step 1 for creases.
- iron 2 / 1 (the trim the brief asked for) sit only 0.05 apart in L: the collar and belt are one flat dark, not two tones.
- The flung-up ears read as ears at 4x and in the room. In the vault's apex seen from the front they still lean towards horns.
- NE now differs from N by 22.9 % in body alone (27.9 % with pistols); the gate still measures with the pistols. The near ear, a dark band
  behind the cheek, is the weakest part of that head, and the tan patch on the coat's near shoulder is the cheek fur, which reads as a patch at 1x.
- The death is a dog lying down at 1x, but its legs stretched flat in front are a choice made for readability. The wrap cel (a narrow
  column) is still round 1's.
- Fold variants exist only for S, SE (lift), E and N (lift). NE (its own rest map now) and the walk use the rest coat; the walk's folds are still the hem offsets.
- Rest cel 0 has no smoke (the fx layer owns it); the pistol beside the cheek reads as "pistol raised", not yet as "blowing it".
