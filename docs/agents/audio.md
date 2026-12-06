# Audio agent log

## 2026-12-06: the whole sound of MUZZLE, synthesised; the check; NOT WIRED to the shell yet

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

How it is enforced: every voice except the parry passes a **band guard** after it is summed: a low branch (two 1.2 kHz
low-passes), a high branch (two 4.6 kHz high-passes) and a -18 dB peaking cut at 2.3 kHz. The parry has its own bus that
skips the guard and the duck and joins **after** the compressor (so a blunderbuss on the same tick cannot pump the bell).
At a parry everything else ducks 6 dB (3 ms attack, 150 ms hold). `shot_end` reason 4 is silent, sparks within 40 ms of
a parry are dropped, and the `shell` figure from a parry waits 200 ms, so the bell is heard alone. The gold shot's spawn
tone D5 is a fifth below A5, so the parry's A resolves it.

Master chain: voices → pan → sfx bus (+ room convolver send) → sum (with ambience) → 28 Hz high-pass → band guard →
hurt dip (low-pass to 500 Hz for 300 ms on `player_hurt`) → compressor (-14 dB, 8:1, 2 ms) → trim → parry duck → (+ parry
bus) → soft ceiling (linear to 0.62, never above 0.85 = -1.4 dBFS) → master volume.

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

WAVs: `/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/audio/`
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
  visible: nothing in the final run reaches 0 dBFS before it (the worst is `burst_everything`, all 50 sounds on one tick, at -1.5).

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

### NOT WIRED
- **The shell does not create, unlock, feed or frame the audio at all.** Nothing plays in the game until the render agent
  (or the lead) adds the calls listed above to `src/shell/app.js`. `?mute=1` should be passed to `createAudio`.
- No settings UI for `setVolume` / `mute`.
- The debug handle (`window.__game`) does not expose `audio`.

### Notes for the lead
- Wiring is about six lines in `src/shell/app.js` (above). The lab scene has no sim: it will get the meadow ambience
  and birds after the first key, nothing else, until a combat scene passes `S.sim`.
- Tuning knobs: the levels are inline in `sounds.js` (peak arguments); the mix rules (`LIMIT`, `SEND`, `LEVEL`, voice
  cap) are at the top of `engine.js`. Keep running `node tools/audio-check.mjs` after any change: it is the band rule's guard.
- Please ask someone with ears to grade `demo.wav` against the brief (warm, woody, black powder; the parry alone in its band).
