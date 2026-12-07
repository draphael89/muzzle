# hound: the Cinder Bailiff

Agent: hound (painter). Owns `src/art/enemies/bailiff/`, its entry in `src/art/enemies/check.mjs`, and this log. Date: 2026-12-06.
Spec: `docs/design/combat.md`, "The Authority's ranks" and "The Cinder Bailiff: a hound".

## The written figure (before the first map)

**Who.** A lean lop-eared hound who serves the Authority's eviction notices and enjoys it. Loose, lazy, showy: a gunslinger's slouch
in a civil servant's coat. Everything on him trails (ears, coat tails, the whip tail, the whistle on its cord). The comedy is the
whistle: cheeks out, ears flung straight up. The threat is how still the two pistols stay while the rest of him sways.

**Known at 1x by:** (1) a long plum coat, tall and narrow, the collar up round a long tan muzzle; (2) two dark lop ears hanging past
the collar; (3) a small iron pistol in each paw, held low and still.

**Materials** (four ramps of body, two of trim; 15 colours at rest, 16 with the hot whistle, never more):
- fawn (tan fur: head, muzzle, paws, legs, tail): three tones, 6 lit crown and muzzle bridge (`u`), 4 body, 2 shade.
- hide (the dark saddle and the ears, the nose, the eyes, the pistol grips): 4 lit ear, 2 ear shade and grips, 1 eyes and nose.
- plum (the coat, the Bailiff's owned hue): three tones, 6 lit shoulder and lapel, 4 body, 2 skirt shade, folds and the belt.
- brass (Authority mark: badge on the left lapel, buttons, the whistle): two tones, kept on plum, never against fawn.
- patina (Authority mark: the armband on his left sleeve, and a tab on the back belt so the mark shows from behind): two tones.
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

**Sockets.** `muzzleL`, `muzzleR`: the mouths of the pistols in his left and right paw (on mirrored facings the drawing is mirrored,
so the names swap and each still names the paw it sits in). `whistle`, `head` (top of the crown), `feet` (both soles), and `tip`:
the muzzle of the pistol that fires on this cel (left on fire 0-1, right on 2-3, the right one on 4-5), else the right one.

## Pass log
