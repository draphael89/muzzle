# boar: the Eminent Domain Bulwark

Agent: boar. Owns `src/art/enemies/bulwark/`, its entry in `src/art/enemies/check.mjs`, and this log. Date: 2026-12-06.
Spec: `docs/design/combat.md`, "The Authority's ranks" and "The Eminent Domain Bulwark: a boar".

## The written figure (before the first map)

**Who:** a wild boar standing upright, the Authority's bailiff's heavy. Unhurried, certain, a little bored. He does not chase: he
walks at you behind a riveted iron door and lets the door do the arguing. All his weight is behind the shield. The comedy is the tiny
brass surveyor's helmet perched on a head the size of a bucket, and how little he needs to move. The threat is the heave of the plant
and the weight of the slam.

**Three things you know him by at 1x:**
1. A dark iron slab as wide as he is, with two pale stencil lines on it (NO / TRESPASSING, worn to marks).
2. Two ivory tusks curling up over the rim, and the long snout between them.
3. A tiny brass helmet on top, between two pricked ears. (Then: the teal sash, the stubby legs and dark cloven trotters.)

**Materials (15 colours at rest, 16 with the hot rim):**
- bristle (`hide`): three tones, 6 lit (the hump, the crest, the tops of the ears and arms), 4 the body, 2 the shade and the crest
  ridge's dark seam. Rust umber: he is the warm mid-value mass, Bram is the dark one.
- snout and inner ear (`flesh`): two tones, 4 and 2. The snout disc and the nostrils.
- tusks (`paper`): 6 lit and 4 shade. Paper 4 is also the stencil on the shield.
- iron (`iron`): the shield and the cloven hooves. 6 the lit top edge and the lit bevel, 4 the face, 2 the shaded foot, the shade
  bevel, the dent's hollow and the hooves.
- brass: 6 and 4. The helmet and the rivets. Far under a third of him.
- sash (`patina`): 6 and 4, one band from his right shoulder to his left hip (the Authority's mark).
- eyes: `hide` 1, one pixel each, deep in the bristle.
- danger, only on the rim, only on plant cels 2 and 3: the lit top edge swaps to `danger` 5.

**Height and width:** 34 px from sole to the helmet's crown, 26 to 28 px across (the flanks and the free arm stand out past an
18 px shield). Bram is 33 tall and 16 wide: the boar is the same height and nearly twice as broad.

**What each facing shows that the others do not:**
- **S:** the shield's whole face (rim, rivets, stencil, dent), the snout end-on as a salmon disc with two nostrils, both tusks
  curling up over the rim, two beady eyes, both pricked ears, the helmet's brim. The flanks and his free right arm show past the
  shield's left edge; his trotters under it. Nothing else of the body.
- **SE:** the shield's face narrowed to 13 columns and its right edge as a 2 px thickness; the snout pointing down-right over the
  rim with the near tusk large and the far tusk a hook; the near (left) flank of his body to the upper left; the sash's shoulder end.
- **E:** the shield is a thin edge (a 3 px bar) held out in front, with the rivet heads standing proud of it; the whole boar in
  profile behind it: the hump and the bristle crest down the back, the long snout reaching past the bar, one tusk, the near ear back,
  the sash across his side, the near arm out to the bar, a tufted tail, two stocky legs, the far one a tone darker.
- **NE:** his back and right side; the shield's BACK (plain iron, two straps, no stencil) narrowed, up and to the right past his right
  shoulder; the back of the head with a sliver of cheek, the snout tip and the far tusk's point past it.
- **N:** no shield face at all. His broad back, the bristle crest as a dark ridge down the spine, the sash crossing his back, the
  tail tuft, the backs of his ears and helmet, the heels of his trotters, and the shield's top rim and one corner past his left
  shoulder.
- The west side mirrors the east side (the shield changes arm in the mirror: accepted by the brief).

**The shield** is never stamped unchanged into a view it was not drawn for. One face is typed (front), one back (straps), one edge
(profile), and each state of each view is a whole-pixel re-drawing of those: columns and rows dropped from a typed list (foreshorten),
a shear on a clean slope (1 px per 9, 6 or 4 rows: the rock and the tilt), the lit top edge and the side thickness added as strips,
the foot buried into the ground for the slam. Nothing is rotated or sampled.

**Clips in words (cel by cel; holds in ticks are the sim's):**
- `idle` 12, 12, 12, 12: 0 stand, the shield resting on its foot line. 1 the chest rises a pixel, the shield follows a cel later.
  2 the breath out: the head sinks, the shield sinks after it; the near ear flicks back. 3 the ear comes back, the helmet settles a
  cel late. Bored: the snout drops a pixel on the out-breath.
- `walk` 7 x 6: a heavy march, one leg per three cels. 0 near trotter lands, the body drops on it, the shield rocks to that side. 1
  the weight passes over, the body at its lowest, the shield bottoming out. 2 the far leg comes through, the body rises, the shield
  rocks back through upright. 3, 4, 5 the same on the other leg. The shield never lifts off the line of his body: it rocks on a clean
  slope and bobs 1 px a cel behind the chest; the helmet bobs a cel behind the head.
- `plant` 6, 7, 7, 7 (the tell): 0 he sets his hind trotters wide and sinks 2 px, the shield dips to the ground: the gather. 1 the
  heave: the shield goes up to his chest, his arms bent under it, the body rising. 2 the shield goes up over his head, top tilted
  back, the whole body stretched tall and open (belly, sash and both arms show), the rim hot. 3 held at the top, a pixel higher, the
  ears flattened, the helmet thrown back a pixel late, the rim hot.
- `slam` 2, 4, 8: 0 the shield comes down edge first, a smear of the rim's path, the body thrown forward and down. 1 the impact: the
  shield's foot buried in the ground in front of him, the body crouched low behind it, the helmet bouncing up off the head. 2 held
  low and buried, then a short recoil: the body up 2 px, the helmet landing.
- `rest` 20, 20: leaning on the grounded shield, which is tilted back towards him, low; his forearms hang over its top and his chest
  is open above it. 0 blowing out, the snout down, the belly sagging 1 px. 1 drawing in, the shoulders up 2 px, the ears up.
- `hurt` 3, 7: 0 the flash: the whole figure in its lightest tones, thrown 2 px back off the blow. 1 knocked back a step off the
  shield: the body leaning back 3 px, the shield left a step forward and tilted, one trotter lifted, the helmet knocked askew.
- `stun` 8, 8: the shield arm hanging, the shield dragging tilted at his side with its foot on the ground; the head rolling: 0 the
  head lolls to one side and down, the helmet slipping, 1 the head rolls the other way, the ears flop.
- `die` 6, 4, 4, 5, 5, 6: 0 the blow: he rocks back, the shield arm loosening. 1 the shield drops from his arm, toppling, its foot
  still on the ground. 2 he sits down hard (the body drops 7 px, the legs straight out), the shield half over. 3 he tips over
  backwards onto his side, the helmet coming off. 4 lying on his side, the helmet rolled off beside his head. 5 the shield lands flat
  last, in front of him, and he lies still: lower and flatter than he stood.

Sockets: `rim` (top middle of the shield, where the slam starts), `head`, `feet` (and `tip` = `rim` for the tools).

## Pass log

Each pass is a render looked at and a change made from it. Looks that changed nothing are noted but not counted.

1. First render of the five standing views: E read as a bear (small head, no snout), S tusks invisible at 1x, arms blobby, S stray pixels 4.2 %. Changed: E head redrawn with a long snout to a disc, E torso given a serrated crest, S tusks enlarged, knees in E, one row of cast shadow under the arms.
2. SE and NE typed as their own drawings; first look beside Bram at 1x and 3x. Style and scale match, but he still read as a bear: tusks and snout too small, low contrast on the head. Changed: carried into pass 3.
3. Bigger S and E heads with the tusks breaking the silhouette; a crest tuft on N; N shield moved so its rim shows past the shoulder.
4. All eight clips typed in all five views. The plant tell reads at 1x. The hurt flash faded into the light ground: flash shade moved to paper 2, and only true shade tones (L < .3) take it, so the N back still flashes.
5. All-views sheet: the side shield read as a pole. EDGE redrawn 6 wide with the bevelled rim proud at top and foot (a slab profile); the E slam wind-up redrawn so the shield falls forward in front of the snout instead of showing as a fragment over the head.
6. Beside Bram on floor, dark and light grounds at 1x and 3x: raised-shield cels in S, SE, N and NE had a 1-3 px gap between hands and shield. Hands raised 2; N and NE shields lowered 2 and re-centred over the hands.
7. S clips: the slam impact looked like the idle. Body and head dropped so only brow and tusk tips clear the rim, trotters splayed, elbows thrown out over the corners (first try read as flat planks, so the elbows were dropped into a V), helmet bounced clear of the head.
8. N clips: the slam impact was a squat with the shield hidden. Body dropped further so the shield rim shows over his shoulders, trotters splayed, elbows out.
9. SE and NE clips: the NE overhead shield was still off his left hand. Shield moved 2 left, left hand brought in.
10. The raised arms in S and N plant cels 2-3 were exact mirrors. One elbow set lower and wider and one hand 1 px off in each view, so the two sides differ.
11. Die in N and NE: the lie poses showed his face from behind. Typed LIE_B, the fall seen from behind (back, crest, sash, soles, no face), used for N and NE cels 4-5; its back toned down to the standing back's mid tone.
12. Widths: S 28, SE 25, E 30 (snout and tail), NE 25, N 30. The N back shield pulled in 3 px; N is now 29 (body and free arm), E stays 30 because the side view is long by nature.

Final look (no change): all sheets regenerated, beside Bram at 1x on three grounds. He reads on all three, is bigger than Bram, and the plant tell and hurt flash both carry at 1x.

### Still weak

- S and SE free arms are flipper-like; no hand shape at 1x.
- Idle is quiet: the breath and ear flick read at 3x, barely at 1x.
- Slam has no smear or dust; the impact relies on the pose and the ground spans.
- From behind (N, NE) the slam impact hides most of the shield; he reads as squatting.
- TIP (die cel 3) is one map for every view, so NE and N show the snout as he goes over.
- N tail barely shows. In N, die cel 2 (sitting) shows no legs.
- N stands 29 wide and E 30, against a spec of 26-28.
- Nobody but the painter has looked at it.
