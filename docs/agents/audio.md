# Audio agent log

## 2026-12-07 (audio round 3): headroom, the punch path's high-pass, a voice cap per tick, the loop's four sounds

**Nobody has listened to this either.** Every claim is a measurement (`node tools/audio-check.mjs`, `--mix` for the mixes alone).

### What the mix is now (master chain, `src/audio/engine.js`)
```
voices -> family level x distance x pan law -> pan -> sfx bus -> 28 Hz HP -> band guard -> hurt dip -> comp -\
                                       \-> punch -> LP 1.2k x2 -> HP 40 -> punch comp -> HP 40 -> punch out +3 dB --+-> trim -3 dB -> pile dip -> parry duck -+-> ceiling
                                                                                                    parry bus -1.5 dB ---------------------------/
```
- **Bus levels** (after the compressors; a compressor already holding a sound answers a level change ahead of it by only 1/ratio, so the
  staging has to live after them): main trim **-1.5 -> -3 dB**, punch path out **0 -> +3 dB**, parry bus **0 -> -1.5 dB** (keeps the
  bell's place against the gun).
- **Family levels** (`FAMILIES`: player, gun, cue, blast, hit, cleaver, enemy, debris, step): a new stage; every family is at **0 dB** (before
  this round there was no family stage, so also 0). The levelling that mattered was on the buses, the pan law, the duck and the pile dip;
  the families carry the priority and the caps today and are where a later balance pass should turn things. Measured, solo cases, rms
  before -> after: everything on the main bus is 1.4-1.5 dB down (the trim): player_hurt -20.5 -> -21.9, warnings (enemy_tell, strain,
  kettle, pea) each -1.5, cleaver swing_hit_3 -23.3 -> -24.8, hits (shove_hit, enemy_die, slug_hit) -1.4 to -1.8, debris and steps -1.3 to
  -1.5, parry -19.1 -> -20.6; the gun **holds**, -17.1 -> -16.9 (rms@80 -9.9 -> -9.6), so it gained ~1.7 dB on everything else; blasts
  detonate_3 -19.6 -> -20.7, tank_blast -21.1 -> -23.5, cloud_blast -22.3 -> -22.8, slam -18.6 -> -19.9 (their peaks 2.7-3.7 dB lower:
  the high-pass and the re-voicing took their sub-40 peaks); enemy_fire -30.0 -> -32.8 (panned in its case: the pan law).
- **Pan law** (`panLaw`): the StereoPanner is equal-power, so a voice panned to 0.75 left its louder side 2.8 dB over its centred level; a
  slam off to one side outpeaked the centred gun. The louder side now stays at the centred level, for the loud families only (player, gun,
  blast, hit); the warnings and the small sounds keep their level wherever they are.
- **Punch path high-pass** (`PUNCH_HP` 40 Hz, `PUNCH_HP_STAGES` [1, 1]): one Butterworth stage before the punch compressor (rumble no longer
  drives it) and one after (the compressor's fixed make-up gain cannot bring the lows back). **Web Audio reads a lowpass/highpass `Q` in dB**:
  `Q = 0.707` is a linear Q of 1.09, a bump at the corner; a Butterworth stage is `Q = -3.01`. The first try with 0.707 barely moved the energy
  under the corner and made the punch path louder. The older 0.707 filters are left as they were.
  The first corner sweep (25-45 Hz) ran with the wrong Q and does not count. Re-swept with the shipped stages, after re-voicing the slam
  and the blasts above the corner: 30 / 35 / 40 Hz give fight pre-ceiling -1.10 / -1.24 / -1.38 dBFS and 42 / 36 / 29 ceiling ticks, and
  detonate_3 rms@80 -12.3 / -12.6 / -13.0, tank_blast -14.4 / -14.6 / -14.8. Lower corners buy the blasts 0.4-0.7 dB of body for more
  ceiling work; 40 Hz stays. **Re-voiced above it** (they glided to 18-28 Hz, under the corner, and lost 3-5 dB of body below 120 Hz to the
  first high-pass): the slam (84/56/42 Hz body), detonate (boom 110-12n Hz, glide 0.8, was 92-12n and 0.5), tank_blast (boom 80 Hz, glide
  0.75, was 70 and 0.5), cloud_blast (62 Hz, was 55). Body below 120 Hz before -> after (rms@80 / <120 Hz all): detonate_3 -11.4 / 26.0 ->
  -13.0 / 24.4, tank_blast -12.2 / 24.6 -> -14.8 / 22.0, cloud_blast -13.5 / 23.0 -> -15.1 / 22.0; about the 1.5 dB trim for detonate, 1 dB
  more for the tank and the cloud. The gun keeps its sub (64 -> 32 Hz glide; its first 80 ms are above the corner).
- **Per-tick cap** (`TICK_CAP` 10 voices on one 1/60 s tick, each family its `cap`): past a family's cap the newcomer is refused; past
  `TICK_CAP` it evicts the lowest-priority voice already started on the tick (silenced before its first sample) if it outranks it.
  Priority: player hurt/die, gun, cues, blasts, hits, cleaver, enemy, debris, footsteps. The parry and the warnings are outside it (as before:
  never dropped, never stolen). Fixed slots, nothing allocated per tick.
- **Same-tick duck** (`DUCK_DB` -4): loud families (player, gun, blast, hit) on one tick: the highest-ranked plays at its level, the others
  4 dB under. **Pile dip** (`PILE_DB` -2.5 / -4 / -5 for 2 / 3 / 4+ loud voices started within 100 ms, held 120 ms): the whole sfx mix after
  the compressors, the parry aside. It catches the commonest pile-up in the game, the gun and the kill its pellets make 4 ticks later.
- **Lessons**: (1) a solo case measures one draw. The gun's peak moved from -3.9 to -0.9 dBFS before the ceiling across noise grains and
  sub-millisecond onset positions (the brown "shove of air" landing on the thump's first peak); the shove now swells in later (6 ms, 12 ms
  attack) from a fixed noise segment (`seg` on `Voice.burst`): -3.2 to -1.5. Other noisy heavies still vary by 1-2 dB from draw to draw.
  `draws()` in audio-check.html measures it. (2) Chrome's offline renderer is not bit-exact run to run (~1e-6, -120 dBFS, from the first
  voice, with the room and both compressors cut): byte-identical renders cannot be a rule; the determinism rule compares the engine's
  decisions exactly and the samples within 2^-16.

### Before and after (seed 7003 fight, 13.5 s; demo 12.5 s; the demo script now opens with the loop's start tick and plays clear on the kill's tick, numbers for the new script both sides)
| | fight before | fight after | demo before | demo after |
|---|---|---|---|---|
| peak before the ceiling | **+1.61 dBFS** | **-1.38** | -0.47 | **-2.40** |
| loudness | -16.0 LUFS (rms -16.8) | -17.4 LUFS (rms -18.7) | -18.8 LUFS (rms -20.6) | -21.5 LUFS (rms -22.9) |
| crest | 18.4 dB | 17.3 | 20.2 | 20.5 |
| ticks the ceiling shaped (over 0.62) / past 0.85 | 59 / 12 of 809 | 29 / 1 | 21 / 4 of 750 | 7 / 0 |
| energy under 40 Hz | 34.6 dB, 21.5% | 27.4 dB, 6.3% | 27.6 dB, 11.4% | 20.8 dB, 4.0% |
Loudest five, fight before: +1.61 swing_hit+detonate+enemy_die+clear (one tick), +1.26 slam+player_hurt, +1.17 swing_hit+detonate+cloud_blast,
+0.79 slam, +0.57 tank_blast+enemy_die. After: -1.38 slam+swing (close, centred), -1.74 fire, -1.77 fire, -2.16
tank_blast+enemy_die, -2.23 fire. Demo after: -2.40 fire, -2.54 fire, -4.23 parry, -5.30 swing_hit+detonate, -6.17 detonate+enemy_die.
The punch path alone, carrying the heavies in a row (the `hp` rule): 1.1% of its energy under 40 Hz. Since the heavies are now voiced above
the corner they barely test the filter, so the rule also feeds a 25 Hz and an 80 Hz sine into the punch path: 25 Hz comes out 17.1 dB under
(0.3 dB with the corner let down to 10 Hz, the plant).

**The gun against the cleaver** (`swing_hit_3`, solo cases): rms 6.2 -> 7.9 dB ahead, rms@80 ms 4.7 -> 6.5, pre-ceiling peak 4.3 -> 5.1. The gun
still leads every sound at rms@80 (-9.6 vs detonate_3_d6 -11.9). Weak spot: in the fight the close slam's *moment* (slam+swing, -1.38) tops
every shot (-1.74) by 0.4 dB, though solo the slam (-5.1 pre-ceiling) is well under the gun (-2.1).

### The loop's four sounds (alone, through the chain; length from onset to 40 dB under its own peak, and from the event's tick to the last sample over -60 dBFS, room tail included)
| sound | length | tick to -60 dBFS | peak | centroid | built from |
|---|---|---|---|---|---|
| `notice_torn` | 259 ms | 0.35 s | -16.7 dBFS | 4.56 kHz | 26 high-passed noise grains (5.2-7 kHz) easing in and out over 210 ms, a 7.2 kHz hiss, a thin 900 Hz paper body; a 240 Hz knock with a 720 Hz click at 205 ms |
| `fight_start` | 356 ms | 0.74 s | -7.5 dBFS | 87 Hz | waits 180 ms (the rip); a struck timber: 120 Hz strike and 68 Hz body on the punch path, brown thud, 520 Hz knock; a swell of D2 + A2 sines and dark brown noise opening 220 -> 420 Hz, 220 ms up, cut; room send 0.06 |
| `prop_leave` | 145-183 ms | 0.06 s | -31 dBFS | 274 Hz (dummy), 416 Hz (pitcher) | three light knocks 18 ms apart (straw-pink for the dummy, wood-white for the pitcher) |
| `clear` (was 1.70 s, a seven-note chord) | 704 ms | 0.79 s | -11.6 dBFS | 214 Hz | D4 -> A3 -> D3, 150 ms apart, each a sine with a soft octave and a slow beat under 1.1 kHz, one 5.3 kHz glint; room send 0.12 (was 0.3) |
`fight_start` is under 600 ms by the 40 dB measure but its room tail reaches -60 dBFS 0.74 s after the tick (0.55 s after its own onset).
The rip and the drum on one tick: each loses 0.0 / 0.07 dB in its own band (4.6-12 kHz, 40-400 Hz) against itself alone, and the other sits -44.4 / -16.0 dB under it there. The cue family is not
"loud" (no duck, no pile) so the two never push each other down.

### New rules (each with a plant `--prove` confirms)
`mixceil` (no longer expected to fail; plant: main bus 4 dB hotter), `hp` (the heavies' share under 40 Hz, and a 25 Hz probe sine at least 12 dB under an 80 Hz one; plant: the high-pass at 10 Hz), `cap` (`burst_flood`: 30 events on one
tick, the gun and Bram hurt sent last; plant: the cap off), `cue` (plants `cue`: the rip made a long dull hum; `cuemask`: the drum lands with the
rip, over it), `determinism` (plant: state carried between renders). The brief said a determinism rule already existed; it did not, so this one is new. `budget` now has its own multi-tick burst (`burst_swarm`): with the cap,
`burst_everything` (one tick) no longer reaches 24 voices. `PENDING` in audio-check.mjs is empty.

### Listen first
`fight.wav` at 8.8 s (the slam close) and every shot: is the gun still the star at -3 dB less on the main bus? `demo.wav` 0.1-0.7 s: the rip, then
the drum; does the drum say "the room has changed" or just "thud"? `clear.wav`: warm and settled, or thin? The pile dip on gun + kill: does the
kill's pop vanish? Weak spot: a warning that sounds inside a pile-up (2+ loud voices in 100 ms) is pulled down with the rest of the sfx bus by
the pile dip (-2.5 dB for two, -4 for three, for 120 ms); the per-warning mask test (a single blunderbuss) does not catch that. WAVs: `$AUDIO_OUT`, else `<os tmp>/muzzle-audio`.

## 2026-12-06 (audio round 2): the Authority's animals get their sounds; weight under the gun, the kills and the blasts; an events check

**Nobody has listened to any of this.** I cannot hear. Every statement below about a sound is a measurement or a design intent;
whether the creak reads as a shield under strain, the kettle as a kettle, the pea whistle as a referee, or the gun as the star needs a
human pass over `fight.wav`, `demo.wav` and the per-sound WAVs (paths at the end of this section).

### What changed
- **Routing** (`src/audio/engine.js`): one pure resolver, `soundOf(ev, sim)`, maps an event to a sound key (or null). The engine and
  the check both use it. Rate limits, room sends, loudness and held voices hang off the key, not the event type.
  - `enemy_warn` k plant → `strain` (the Bulwark); k whistle → `pea` if `sim.enemies[id].kind` is bailiff, else `kettle` (kind unknown
    falls back to kettle).
  - `enemy_fire` from a Bailiff (kind, or k muzzleL / muzzleR / both) → `pistol`; the Surveyor keeps `enemy_fire`.
  - `shield` k swing or slug → `shield` (the clank). Shield k pellet or mote is silent there: the same pellet also emits `shot_end` n 6,
    which plays `shield_tick`, so one pellet never makes both sounds. `shot_end` n 6 with k slug is silent (its clank sounds).
  - `slam`, `oil`, `tank_blast`, `vault` play sounds of the same name.
- **Held warnings**: `strain`, `kettle` and `pea` rise for `d − tick` ticks (the time until the slam, the blast or the first shot), then
  hold their top for 250 ms so a blow delayed by hit-stop leaves no gap, exactly as the Surveyor's `enemy_tell` does. Each is stopped dead
  (3 ms) by its own enemy's `slam`, `tank_blast` or `enemy_fire`, by `enemy_die`, `enemy_stun`, or an `enemy_state` to move, hurt, stun or
  die (a tell cut short). `tankBlast` skips its `tank_blast` emit when the blast cap refuses it; `enemy_die` then still stops the kettle.
- **The warnings are protected** like the parry: `enemy_tell`, `strain`, `kettle` and `pea` are never dropped for the voice budget and
  never chosen to be stolen (they keep per-sound rate limits: 3 per 30 ms, 3 alive). Before this round `enemy_tell` had the default
  stealing priority, so a busy moment could steal the Surveyor's tell.
- **New sounds** (`src/audio/sounds.js`, measured from the WAVs; time from the event, energy shares by band of the band plan):
  | sound | what it is | envelope | spectrum |
  |---|---|---|---|
  | `strain` | sawtooth stick-slip, 17 → 44 Hz pulse rate with a 5.5 Hz wobble, through a band-pass rising 240 → 380 Hz; a groan sine 58 → 96 Hz under it | swells from 0 to its top at the landing tick (0.5 s in the case), holds 250 ms, cut; peak −12.8 dBFS, RMS −25.3 | 96% < 120 Hz (the groan), 4% 120-600 (the creak); nothing in the parry's band |
  | `slam` | a 150 → 52 Hz hit, a body of three phase-locked sines (76, 50.7, 38 Hz, gliding together), low brown noise, a wooden clap (780 Hz band-passed noise, a 205 Hz knock, a 1150 Hz click), dirt | peak at 80 ms (−8.4 dB RMS), −20 dB at 510 ms, −40 dB at 1.25 s; peak −2.0 dBFS | 95% < 120 Hz, centroid 51 Hz; the most energy below 120 Hz of any heavy one-shot (29.4 vs the gun's 28.6; `player_die`, 30.2, is a death sting, not in the rule) |
  | `shield` | thick plate: five inharmonic partials of 290 Hz (330 for a slug) up to 1.33 kHz, short; a low thud, a knock, grit above 5.6 kHz | peak at once, −20 dB at 90 ms, −40 dB at 260 ms; peak −5.4 dBFS (swing) | 90% in 120-600 Hz, centroid 363 Hz; band energy −65 dB vs the parry (windowed −61) |
  | `shield_tick` | a 1150 Hz blip, a 6 kHz tick, a faint 5.6 kHz glint | gone in 40 ms; peak −23 dBFS | 58% in 600-1450 Hz, 19% > 4.4 kHz |
  | `oil` | two rising bubbles (170 → 340 Hz, then 220 → 420 Hz 60 ms later) and a tiny plop | gone in 110 ms; peak −19 dBFS | 98% in 120-600 Hz |
  | `kettle` | two sines 27 Hz apart (a warble) rising 5.9 → 7.4 kHz until the blast; steam high-passed at 8.8 kHz | swells to the blast tick (0.55 s), holds, cut; peak −17.5 dBFS, RMS −31.4 | 100% > 4.4 kHz |
  | `pea` | two notes, 4.95 kHz (110 ms) then 5.48 kHz held to the first shot; a 31 Hz trill (amplitude and ±35 Hz pitch); a breath chiff on each | on at once, held, cut 250 ms after the shot tick; peak −19.2 dBFS, RMS −30.6 | 100% > 4.4 kHz, centroid 5.4 kHz |
  | `tank_blast` | a 150 Hz click, a crack, a boom (70 Hz and its locked fifth below), brown noise; the tank's ring (347, 563, 921, 1297 Hz and 5.3, 6.9 kHz, inharmonic, 0.35-0.9 s); a long hiss over 6.2 kHz | peak at 40 ms, −20 dB at 350 ms, −40 dB at 720 ms (longer than powder: the ring and the hiss) | 75% < 120, 21% 120-600, 2.8% > 4.4 kHz (powder: 0.6%) |
  | `vault` | a cloth whoosh (band-passed pink, sweeping up) over the jump, then two paw pats where he lands (`vault.to` = 15 ticks, read from `sim.C`) | quiet whoosh, loudest at the landing (250 ms); peak −18.4 dBFS | 46% 120-600, 23% 600-1450, 13% > 4.4 kHz |
  | `pistol` | a crack high-passed at 5.6 kHz, a small charge (1150 Hz band), a 150 → 82 Hz thump; almost no room. k both: two cracks 20 ms apart | −20 dB at 50 ms (blunderbuss: 320 ms); peak −8.0 dBFS | centroid 826 Hz (blunderbuss: 148) |
- **Weight** (gun, kills, blasts): a new **punch path** in the master chain. The blunderbuss's beater, thump and sub, the slam's body,
  the blasts' clicks and booms, and the kill's pop go to `v.punch` instead of the main bus. It is low-passed twice at 1.2 kHz (it cannot
  reach the parry's band), runs through its own gentle compressor (threshold −9 dB, 6:1) and joins after the main compressor and
  before the parry's duck (so the parry still ducks it). Why: the main compressor (−14 dB, 8:1) flattened every loud sound to one level,
  so adding low end to the gun only made it pump; and it pulled the warnings down 1.5-2.8 dB every time the gun fired. Two traps found on
  the way, both measured: (1) the compressor looks ahead about 6 ms, so a bypass path lands before the crack; the punch path's own
  compressor has the same look-ahead, so they line up (measured: the first sample of every sound is again at the same place). (2) Two sub
  sines gliding at different rates cross in pitch and cancel (detonate_3 dipped 7 dB from 20 to 80 ms). Every sub here glides on the same
  ratio and time constant as its partner (a fifth or an octave apart), so they stay phase-locked.
- The gun: a 180 → 54 Hz beater on the first ms; the thump (96 Hz) and its sub (64 Hz) on the punch path with a longer decay (0.6 s); the
  crack down from 0.95 to 0.4 (its peak was what hit the ceiling once the thump stopped driving the compressor). The sub fades in over
  15 ms instead of 1.5: beater, thump and sub all started in the same polarity within 2 ms, and their stacked first half-cycles drove the
  punch compressor. With the sub eased in the compressor clamps less, so the pre-ceiling peak fell 0.4 dB and the low end rose 0.6 dB;
  that headroom went into the thump (0.58 → 0.62) and the sub (0.34 → 0.38).
- The blasts: a click and the boom with a phase-locked sub on the punch path; detonate's brown noise 0.7 → 0.5 and the cloud's 0.85 →
  0.7, so a six-deep chain stays near full scale.
- The kill (`enemy_die`): a **pop** (260 → 70 Hz in about 25 ms, on the punch path, with a 5 kHz snap and a low knock), then a
  **scatter** of seven bits over 40-190 ms, each smaller: paper for the Surveyor (as before, with its sigh), duller cloth-and-buckle
  blips for an animal (`p.kind` from `sim.enemies[id].kind`).
- `player_hurt`'s thud 0.8 → 0.62, so the blunderbuss leads it.
- `kit.js`: `Voice` takes a `punch` destination (defaults to `dest`, so sounds still work on any voice).
- `cases.js`: `SIM.enemies` now carry `kind` (ids 3, 4, 5 are a Bulwark, an Intern, a Bailiff); 14 new cases; bursts `burst_shield`
  (a blunderbuss and seven pellets into the shield) and `burst_oil` (12 drips, 3 ticks apart).
- `tools/audio-check.mjs` writes WAVs to `$AUDIO_OUT`, else `<os tmp>/muzzle-audio` (it was hard-coded to another worker's scratchpad).

### Where the warnings live (the band decision)
The band guard removes about 1.2-4.6 kHz from every voice but the parry, so a warning can only live under it or over it. Four warnings,
four places, none in 1.5-3.6 kHz:
| warning | home band | why there |
|---|---|---|
| `strain` (Bulwark plants) | 50-420 Hz | a heavy body under load; the slam it promises lands in the same register |
| `enemy_tell` (Surveyor aims) | 430-1300 Hz | unchanged |
| `pea` (Bailiff whistles) | 4.8-5.7 kHz | the low air band. It shares the Surveyor's `aim` token (`tokens.aim: 1` in `src/content/rules/sim.js`), so today it can never sound with the tell; it would not mask it anyway |
| `kettle` (Intern whistles) | 5.8-8 kHz | the high air band; it can sound over anything, so it is the one furthest from the others |
Measured (each other warning in the owner's home band, dB under the owner): the strain sits −16.8 dB in the tell's band (the next
closest pair), the kettle −32.2 dB in the pea's; every other pair is under −47 dB. The birds also sing at 4.7-7 kHz, but during a
fight the meadow is down (ambience 0.45, birds at half level and 5-14 s apart), about 35 dB under the pea; I left them.

### Part 2 numbers (the check's measure: case rendered alone through the full chain; "80 ms" = the first 80 ms after the event)
| sound | peak dBFS | pre-ceiling | RMS | < 120 Hz, 80 ms | RMS, 80 ms | peak in first 10 ms |
|---|---|---|---|---|---|---|
| fire | −4.6 → **−2.0** | −4.6 → −1.4 | −20.1 → **−17.1** | −11.7 → **−10.3** | −11.5 → **−9.9** | −5.5 → **−2.0** |
| detonate_1 | −5.1 → −3.7 | −5.1 → −3.7 | −22.3 → −21.3 | −13.8 → −13.5 | −13.5 → −13.1 | −5.1 → −3.7 |
| detonate_3 | −4.4 → −2.4 | −4.4 → −2.1 | −19.5 → −19.6 | −12.2 → −11.9 | −12.0 → −11.4 | −4.4 → −2.4 |
| detonate_3_d6 | −4.4 → −2.6 | −4.4 → −2.5 | −19.9 → −19.6 | −13.3 → −12.1 | −13.1 → −11.6 | −4.4 → −2.6 |
| cloud_blast | −5.8 → −3.9 | −5.8 → −3.9 | −22.9 → −22.3 | −14.7 → −13.9 | −14.3 → −13.5 | −19.3 → −14.8 |
| enemy_die (kill) | −9.2 → −6.9 | −9.2 → −6.9 | −29.7 → −28.1 | −34.2 → −25.4 | −24.6 → **−20.9** | −19.7 → **−6.9** |
| player_hurt | −5.7 → −6.0 | | −19.8 → −20.5 | −11.4 → −12.1 | −11.3 → −12.0 | |
| burst_chain | −3.7 → −1.6 | −3.7 → **+0.1** | −16.9 → −14.6 | | | |
| burst_everything | −1.9 → −1.4 | −1.2 → **+2.8** | | | | |
| real fight (seed 7003) | | **+1.1** | −17.8 | | | |
| demo | −3.0 → −1.7 | −3.0 → −0.5 | −21.9 → −20.9 | | | |
The "first 10 ms" column is measured from the WAVs (from the first sample over −60 dBFS); the others are the check's table. A second
measure of the gun's low end from the WAVs (24 dB/oct low-pass at 120 Hz, a fixed 80 ms window from the event) reads −13.0 → −12.5:
the same direction, smaller, because the two place the 80 ms window differently.
- **The gun is the fattest sound**: it leads every case but the parry in RMS over its first 80 ms (−9.9 vs detonate_3 −11.4; before
  this round player_hurt, the parry and detonate_3 all matched or beat it). Its total RMS rose 3.0 dB and its first 10 ms 3.5 dB.
- **The ceiling (the lead's call).** The old gun peaked at −4.6 dBFS, under the soft ceiling's knee (0.62, about −4.2 dBFS). The new
  one reaches −1.4 before the ceiling, so every shot now passes through the ceiling's soft shoulder (shaped by about 0.6 dB). Nothing
  is held flat, but it is no longer "without touching the limiter": the real fight reaches +1.1 dBFS before the ceiling and
  `burst_everything` went from −1.2 to +2.8. Whether that shoulder is acceptable is for ears to decide.
- **The slam is the heaviest thud below 120 Hz**: the most sub energy over its whole length of all heavy one-shots (29.4 vs the gun 28.6
  vs detonate_3 26.0), while its first 80 ms stays under the gun's. Two exceptions: `player_die` (30.2) carries more and is left out of
  the rule (a death sting, not a hit); and in the first 80 ms below 120 Hz the slam (−12.5) sits under fire (−10.3), detonate_3 (−11.9),
  detonate_3_d6 (−12.1) and player_hurt (−12.1). The slam wins on length, not on its first hit. That is how I read "heaviest thud" against "the gun is the fattest":
  the gun wins the hit, the slam wins the weight. Both orderings are rules now.
- **The warnings are not buried**: a blunderbuss fired 100 ms into a warning now pulls it down at most 0.2 dB in its home band (tell −0.2,
  strain −0.1, kettle −0.1, pea −0.1). With the old gun the same test read tell −2.8, strain −1.5, kettle −1.6, pea −2.5.
- **The low end gain is modest.** Below 120 Hz in the first 80 ms the gun gained 1.4 dB (0.5 by the WAV measure) and the blasts 0.3-1.2 dB.
  The headroom is the soft ceiling (−1.4 dBFS), which the parry passes too, so I could not move it without changing the parry. The
  larger gains are the hit (first 10 ms, +3.5 dB) and the length of the weight, and the gun no longer pumps everything else.
- **Parry and Bloom untouched**: their sound functions and their path are unchanged. Their renders match the first audio round's WAVs to within
  1 LSB at 16 bits in 2 (parry) and 24 (Bloom) of 288,000 samples: rounding at the summing node the punch path joins.

### The check (`node tools/audio-check.mjs`, about 60 s now; `--prove` about 3 min)
New rules, each with a planted fault that `--prove` confirms (re-run on the final sounds, 2026-12-06: all 16 plants caught, exit 0):
- **events** (Node only): scans `src/game/*.js` for `emit(sim, '<type>'`; every type (52 today) must be handled by the engine
  (`handles()`: a sound, a routed sound, or a mix move: 43) or listed in `SILENT` in engine.js with a one-line reason (9: `blast_drop`,
  `cloud`, `cloud_end`, `exit`, `hurt_grace`, `interact`, `powder_clear`, `roll_end`, `slow`). It also fails on a type both handled and
  silent, and on a `SILENT` entry src/game no longer emits. On every run it plants `zz_planted_event` in memory (never in src/game) and
  fails if the scan does not catch it. Plant `event` does the same through the normal path.
- **fight**: runs seeded mixed fights (Bulwark, 2 Interns, Bailiff, grey-box yard, `tools/bots/roster.mjs`) until one reaches every new
  sound through `soundOf` (seeds 7000-7059 × masher/careful, 120 fights, about 1 s; 8 of them reach all ten; today: seed 7003, the masher bot, 558 ticks), then plays that fight's 873 real events through the engine
  (`fight.wav`) and fails unless the engine played a voice for each new sound. Plant `fight` pretends `vault` is never reached.
- **warnband**: every other warning ≥ 12 dB under the owner in the owner's home band (closest today: 16.8). Plant: the pea moved into the
  kettle's place.
- **mask**: a blunderbuss fired into a warning may pull it down at most 3 dB in its home band. Measured with the warning rendered at both
  polarities under the gun, halving the difference, which cancels the gun exactly; plain subtraction picked up gun leakage through the
  compressors and read the strain +12 dB. Plant: a gun with a heavy 300 Hz body (−3.8 dB on the tell, caught).
- **weight**: the gun leads every case but the parry in RMS over 80 ms by ≥ 0.5 dB (today 0.8); the slam leads the heavy one-shots in
  energy below 120 Hz by ≥ 0.5 dB (today 0.8; `player_die` is not a heavy one-shot here). Gun lead today 1.5. Plant: the gun's punch at a quarter.
- **preceil**: no sound reaches −1 dBFS before the ceiling; no burst (all-at-once aside) +0.5 dBFS. The burst limit is a trade-off:
  the six-deep chain (24 blasts in 0.4 s) sits at +0.1, and holding it under 0 meant taking the blasts' new sub back out. Plant: the
  slam's punch at 2.5x.
- coverage now counts sound keys (`soundOf` over the cases), not event types.

### Passes (by measurement)
1. First render: strain at RMS −17 (louder than the gun) and the kettle at −25; cut 11 and 5 dB. The gun's 80 ms RMS had gone *down*
   (−11.9): the compressor ate the new low end.
2. Punch path, first try: its 92 Hz beat against the compressed 96 Hz thump and cancelled. Moved the whole low end onto it.
3. Found the 6 ms look-ahead (the punch landed before the crack: the old WAVs have no sample in the first 6 ms) and the crossing subs.
4. Aligned, the gun went +2.5 dB into the ceiling: the crack now peaked once the thump left the compressor. Added the punch compressor
   (its make-up gain, which the Web Audio compressor applies, needed the input level at 0.8) and cut the crack.
5. Balanced the slam (longer, lower body) against the gun, the blasts against the chain, `player_hurt` under the gun.
6. The kettle's steam outweighed its tone (centroid 9.9 kHz); cut it 5 dB (centroid 8.4 kHz).
7. The gun's sub faded in over 15 ms (it stacked with beater and thump in the first half-cycle); the 0.4 dB of headroom it freed went
   into thump and sub. Low end 80 ms −11.1 → −10.3, pre-ceiling −1.2 → −1.4; the slam's lead fell 1.6 → 0.8, so I stopped there.
8. The `fight` rule searched 24 fights and only 2 reached all ten sounds; widened to 120 (8 reach them) so a sim change elsewhere does
   not break the rule by luck.

### Weak spots
- **Nobody has listened.** Character is unjudged: is the strain a creak or a buzz (it is a sawtooth through a band-pass; most of its
  energy is the groan under it)? Is the kettle shrill at 7 kHz? Does the pea read as a whistle at 5 kHz, where a real one sits near 3 kHz
  (the guard owns that)? Does the pistol pair sound like two shots?
- The mix is hotter: the real fight's loudest ticks (a tank blast, a detonation and a kill on one tick) reach +1.1 dBFS before the
  ceiling, which shapes them to −1.5. The demo went from −3.0 to −0.5 pre-ceiling. The ceiling is a soft clipper, so these moments get
  some harmonic distortion. Unheard.
- The punch path is a second compressor with make-up gain; its level (`PUNCH`) and threshold interact, and every sound on it moves
  together. Tuning one heavy sound needs a re-run of the whole table.
- 6 ms look-ahead alignment assumes the punch compressor and the main compressor delay alike (true in Chromium, where both are the same
  node type). Another engine with a different compressor could smear the gun's attack.
- Oil drips are rate-limited to one glug per 180 ms; an Intern running on a long trail glugs steadily (48 drips, 11 heard in the fight).
  The oil fire's `ignite`/`burnout` events are mostly dropped by their existing rate limits (247 and 196 in the fight): intended, unheard.
- `vault` is rare: 8 of 120 seeded fights reach all ten sounds; vault is the rarest (vaults need a LOW prop in the way). Hollow's hedges are WALL, so in
  Hollow it vaults only the fire pit, stump, barrel and log (sim round 4 notes).
- The kettle falls back to `kettle` when the enemy's kind is unknown; any future whistling kind needs its own case in `soundOf`.
- Birds share the air band with the pea and kettle (but sit about 35 dB under them during a fight).

### WAVs
`<scratch>/audio/`:
`fight.wav` (the real seed-7003 fight, 11.8 s, every new sound), `demo.wav` (the scripted fight), and one file per case: `strain.wav`,
`slam.wav`, `shield_swing.wav`, `shield_slug.wav`, `shield_tick.wav`, `oil.wav`, `kettle.wav`, `tank_blast.wav`, `pea.wav`,
`pistol_l.wav`, `pistol_both.wav`, `vault.wav`, `enemy_die_animal.wav`, `burst_shield.wav`, `burst_oil.wav`, and the reworked
`fire.wav`, `detonate_*.wav`, `cloud_blast.wav`, `enemy_die.wav`. The first audio round's WAVs for comparison are in `.../scratchpad/before/`.


## 2026-12-06 (audio round 1): the whole sound of MUZZLE, synthesised; the check (the shell has since been wired: see NOT WIRED below)

### What changed
- `src/audio/index.js`: `createAudio({ seed, mute })` → `{ unlock(), consume(sim), frame(sim, listener), setVolume({master, sfx, ambience}), mute(bool), ready, engine }`.
  Before `unlock()`, and wherever `AudioContext` does not exist (Node, a page without audio), every method is a silent no-op
  that never throws. Importing it in Node works (`node -e "import('./src/audio/index.js')"`).
- `src/audio/engine.js`: the mixer and the one event path (`Engine.handle(ev, t, listener, sim)`), over any `BaseAudioContext`.
  The live game, every check render and `demo.wav` all go through it, so the check measures what ships.
- `src/audio/sounds.js`: every sound as `(voice, params) => void`. `src/audio/kit.js`: deterministic noise, the room
  impulse, the crackle bed, the `Voice` graph helper, `BAND`, `PARRY_HZ`, `SETUP_HZ`. `src/audio/cases.js`: what the check
  renders, plus the scripted demo fight.
- `tools/audio-check.mjs` + `tools/audio-check.html`: the check (below).

### API: exactly where the shell must call it (owner: render agent, `src/shell/app.js`)
```js
import { createAudio } from '../audio/index.js';
// in boot(), after `app` exists:
const audio = createAudio({ seed, mute: app.mute });           // ?mute=1 keeps working
const unlock = () => audio.unlock();                            // idempotent; also resumes a suspended context
window.addEventListener('keydown', unlock); window.addEventListener('pointerdown', unlock);   // keep them: a cheap call
// in app.step(), right AFTER S.step(I, v), on EVERY step (also during hit-stop: the sim clears events each step):
audio.consume(S.sim);
// in app.draw(alpha), once per frame:
audio.frame(S.sim, S.sim && S.sim.player);                      // listener = Bram; fire crackle, enemies alive, birds
// debug handle: dbg.audio = audio  (so a test can read audio.engine.stats)
```
- `consume` reads `sim.events` only; it copies what it needs (it never keeps event objects) and never writes to the sim.
- Tick → audio time: the first tick seen is anchored 30 ms ahead of `currentTime`; later ticks land 1/60 s apart; the
  anchor resets whenever a tick would fall behind `now` or more than 120 ms ahead (a hitch, a hidden tab, a pause).
- The lab scene has no `sim` today: `consume(undefined)` and `frame(undefined)` are no-ops (birds and breeze still play
  once unlocked, because `frame` always schedules birds).

### The band plan (the one hard rule)
| Band | Who lives there |
|---|---|
| < 120 Hz | blunderbuss thump (88 → 44 Hz and 62 Hz), detonation booms (80-56 Hz, up a whole tone per chain depth), hurt thud (72 Hz), shove, cloud whoomp, fire roar bed |
| 120-600 Hz | woody thunks (swing hit 150-190 Hz, slug crack 190 Hz), the parry's crack (230 Hz + noise < 340 Hz), shot thup, stun wobble, the **gold setup D5 = 586.7 Hz** (pure sine) and D4 |
| 600-1450 Hz | the Bloom chord (A2-E5, low-passed at 1.3 kHz), shell figure E5 → A5, tell whine 430 → 1300 Hz (pure sine), enemy-lock tick 1240 Hz, powder ticks 750-1210 Hz, cloth and paper bodies |
| **1.5-3.6 kHz** | **the parry only**: A6 = 1760 Hz, octave 3520 Hz, fifth 2640 Hz. 98% of its energy is here |
| > 4.4 kHz | air: flint, cracks, hiss, sparks, paper flutter, brass glints (5.2 kHz), birds (4.7-7 kHz), leaves |

Audio round 2 added four warnings' homes to this plan (see that section): the Bulwark's `strain` 50-420 Hz, the Surveyor's tell
430-1300 Hz (unchanged), the Bailiff's `pea` 4.8-5.7 kHz, the Intern's `kettle` 5.8-8 kHz; `node tools/audio-check.mjs` (rule
`warnband`) keeps each other warning 12 dB under the owner there. The punch path (low-passed at 1.2 kHz) also skips the band guard.

How it is enforced: every voice except the parry passes a **band guard** after it is summed: a low branch (two 1.2 kHz
low-passes), a high branch (two 4.6 kHz high-passes) and a -18 dB peaking cut at 2.3 kHz. The parry has its own bus that
skips the guard and the duck and joins **after** the compressor (so a blunderbuss on the same tick cannot pump the bell).
At a parry everything else ducks 6 dB (3 ms attack, 150 ms hold). `shot_end` reason 4 is silent, sparks within 40 ms of
a parry are dropped, and the `shell` figure from a parry waits 200 ms, so the bell is heard alone. The gold shot's spawn
tone D5 is a fifth below A5, so the parry's A resolves it.

Master chain: voices → pan → sfx bus (+ room convolver send) → sum (with ambience) → 28 Hz high-pass → band guard →
hurt dip (low-pass to 500 Hz for 300 ms on `player_hurt`) → compressor (-14 dB, 8:1, 2 ms) → trim → parry duck → (+ parry
bus) → soft ceiling (linear to 0.62, never above 0.85 = -1.4 dBFS) → master volume. Since audio round 2 a punch path (chosen voices'
low end → low-pass 1.2 kHz ×2 → its own compressor, -9 dB, 6:1) joins after the trim and before the parry duck.

Other mix rules: voice budget 24 (when full, the voice with the lowest loudness × share of life left is stolen, and only if
the newcomer is louder; the parry is never rate-limited, dropped or chosen to be stolen); per-type rate limits (for example at most 2 `pellet_hit` voices per 35 ms, 1 `ignite` per 100 ms,
3 detonations per 50 ms), so 7 pellets or a 30-cell fire never clip. Panning: x relative to Bram over 200 px, clamped to
±0.75; distance: 1 / (1 + (d − 48) / 280). Bram's own sounds and the parry are centred; `enemy_lock`, `enemy_stun` and
`powder` take the enemy's position from `sim.enemies[id]`. `enemy_tell` is held per enemy and stops dead (3 ms) on
`enemy_lock`, `enemy_die` or `enemy_stun`; it rises for `(d - tick)` ticks (the time to the lock, not the `n` aim ticks), then holds its top pitch for 250 ms so a lock delayed by hit-stop leaves no silent gap. `powder` events with n = 0 (stacks cleared by a detonation) are silent. `freeze`
drops the room tail to 0.25 for the stop, so tails do not smear across a hit-stop. Variation: `rnd(tick, x, y, counter)`
from `src/core/rng.js`; birds use `Rng('audio-birds', seed)`; noise buffers are seeded. No `Math.random` (the check greps).

### The check
`node tools/audio-check.mjs` (about 6 s): chrome-headless-shell through `tools/headless.mjs` (Metal asserted), renders all 50
sound cases, 4 burst cases, the ambience, the fire bed and the 12.5 s demo through the real master chain in an
`OfflineAudioContext`; prints duration, peak, pre-ceiling peak, RMS, band energy relative to the parry (total and loudest
43 ms window), share of energy in the band, and voices; writes one WAV per row and `demo.wav`. It fails on: peak above
-1 dBFS; any non-parry sound's band energy within 18 dB of the parry's (total or windowed); under 70% of the parry's
energy in the band; any row that is silent (peak under -50 dBFS); a sound longer than 2.5 s (beds excepted); a burst holding
more than 24 voices; the parry duck measuring less than 4.5 dB on a blunderbuss (it measures -6.0); a sound type with no case; the live wrapper not unlocking or not playing; any console error or warning; `Math.random` in
`src/audio`; `createAudio()` not being a no-op in Node. Today all of it passes.

`node tools/audio-check.mjs --prove` plants each fault in the page (never in shipped code) and confirms its own rule
catches it. Run on 2026-12-06, every plant was caught:
peak (ceiling removed and the blunderbuss routed around the compressor: +10.7 dBFS), band (a 2.4 kHz tone on `swing_active` routed around the guard:
-10.4 dB), concentration (parry moved to 1 kHz: 0%), silent (`dry` emptied), long (`mow` with a 3.2 s tail),
budget (voice cap lifted: 43 voices), duck (duck disabled: 0.0 dB), live (no `AudioContext`), console-error, console-warn.

WAVs: written to `$AUDIO_OUT`, else `<os tmp>/muzzle-audio` (audio round 2; this round's were in another worker's scratchpad, now gone)
(`demo.wav` plus one file per sound).

### Decisions and why
- One band-stop guard on the summed bus instead of per-sound filters: one place keeps the rule, and new sounds cannot
  forget it. Sounds are still authored out of the band (pure sines below 1.45 kHz, noise low- or high-passed), so the guard
  is a backstop, not the whole job; the table shows most sounds 50-90 dB under the parry in the band.
- The guard leaves a hole in the presence band, so everything else is a little darker and more distant than an ordinary
  mix. That is the design: the hole is where the parry rings.
- The parry joins after the compressor so that a simultaneous blunderbuss cannot pump the bell down (a design reason; the other order was never built).
- The duck sits after the compressor too. With it before, the compressor gave back most of the 6 dB on loud content. It now measures -6.0 dB under a blunderbuss.
- Each burst starts at a different point in the noise (derived from the event's variation), so repeated steps and pellet hits do not share one grain.
- The ceiling is a soft clipper, not a brick wall. The check reports the pre-ceiling peak so the ceiling's work stays
  visible: in round 1 nothing reached 0 dBFS before it (the worst was `burst_everything`, all 50 sounds on one tick, at -1.5).
  Corrected in round 2: `burst_everything` is now +2.8, `burst_chain` +0.1 and the real fight +1.1 before the ceiling.

### Passes (ground rule 12, by measurement: no ears in the loop)
1. First render: ambience peaked at -6 dBFS (RMS -19, louder than the effects). Breeze cut about 12 dB (now RMS -31).
2. Demo envelope (0.1 s bins): the grass-fire bed held the mid-fight at -24 dB, as loud as the hits. Cut 8 dB. The swing
   wind-up creak was at -48 dBFS peak, effectively inaudible; raised 7 dB.
3. A review pass found the duck sitting before the compressor (fixed and now measured), the parry exposed to stealing (now exempt), the silent rule skipping the beds, and no case for every sound type (both are rules now).
4. Checked the parry's envelope: a steady 1760 Hz zero-crossing rate, -11 → -53 dB over 0.38 s. The blunderbuss: flint and
   crack at 0-20 ms, thump from 40 ms, tail out to about 0.6 s at -50 dB.

### Weak spots
- **Nobody has listened yet.** Every number above is measured; character (does the blunderbuss feel like the star, is the
  paper burst funny, do the birds sound like birds and not whistles) needs a human pass over `demo.wav` and the WAVs.
- Birds are sine chirps; whether they read as birds is unheard. The breeze is plain filtered noise with slow LFOs.
- The fire bed is centred; it does not follow where the fire is.
- The duck and the hurt dip are single automation lines: two parries 100 ms apart restart the duck instead of
  overlapping it (unheard; it may step).
- No music. No UI sounds (menus, pickups, the hub). No sounds for `cloud`, `cloud_end`, `blast_drop`, `slow`, `roll_end`,
  `hurt_grace` (a grace warning tick may be worth adding), `enemy_state`.
- Voice stealing ramps the stolen voice out in 8 ms; under heavy load that can sound abrupt.

### NOT WIRED (corrected in audio round 2: this was true when written and is not now)
- ~~The shell does not create, unlock, feed or frame the audio at all.~~ **Now wired**, checked by reading the code on 2026-12-06:
  `src/shell/app.js` creates it (`createAudio({ seed, mute })`, so `?mute=1` works) and unlocks it on every `keydown` and on the canvas's
  `pointerdown`; it hands it to the scene, and `src/play/game.js` calls `audio.consume(sim)` at the end of every sim step (not in
  `app.step`). `app.draw` calls `audio.frame(S.sim, S.sim.player)` once per frame, only when the scene has a sim.
- The lab scene (`?scene=lab`) has no sim and `createLab` ignores the audio, so after unlock it plays only the looping breeze and leaves
  (they start with the engine); no birds (they are scheduled by `frame`), no events.
- No settings UI for `setVolume` / `mute`.
- The debug handle has no `audio` field, but it reaches the audio as `window.__game.app.audio` (so a test can read
  `__game.app.audio.engine.stats`).

### Notes for the lead
- Wiring is about six lines in `src/shell/app.js` (above). The lab scene has no sim: it will get the meadow ambience
  and birds after the first key, nothing else, until a combat scene passes `S.sim`.
- Tuning knobs: the levels are inline in `sounds.js` (peak arguments); the mix rules (`LIMIT`, `SEND`, `LEVEL`, voice
  cap) are at the top of `engine.js`. Keep running `node tools/audio-check.mjs` after any change: it is the band rule's guard.
- Please ask someone with ears to grade `demo.wav` against the brief (warm, woody, black powder; the parry alone in its band).
