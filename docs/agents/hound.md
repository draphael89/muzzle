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
