// The audio check: renders every sound in MUZZLE through the real master chain (OfflineAudioContext in chrome-headless-shell),
// measures it, writes WAVs a human can listen to, and fails on the rules below. Node 22+, no dependencies.
//
//   node tools/audio-check.mjs            the check: prints the table, writes WAVs + demo.wav, exit 1 on any failure
//   node tools/audio-check.mjs --prove    plants each fault in turn and confirms its own rule catches it (exit 1 if one is missed)
//   node tools/audio-check.mjs --plant band   one planted fault (peak|band|concentration|silent|long|budget|duck|live|warnband|mask|weight|preceil|
//                                             mixceil|hp|cap|cue|cuemask|determinism|console-error|console-warn|event|fight)
//   node tools/audio-check.mjs --mix      the two mixes alone (demo, the real fight) and their report: pre-ceiling peak, loudness, crest,
//                                         ticks the ceiling worked, energy under 40 Hz, the loudest five moments; no rules, ~12 s
//
// Rules (a sound = one case in src/audio/cases.js, rendered alone, plus burst cases through the same event path):
//   peak           every sound and burst peaks at or under -1 dBFS through the master chain
//   band           every non-parry sound's energy in 1.5-3.6 kHz is at least 18 dB under the parry's, both summed over the
//                  render and in the loudest 43 ms window
//   concentration  at least 70% of the parry's own energy is in the band
//   silent / long  every row peaks above -50 dBFS; every sound is quiet (under -60 dBFS) within 2.5 s (beds excepted)
//   budget         no burst ever holds more than MAX_VOICES voices
//   duck           at a parry everything else drops about 6 dB (measured on a blunderbuss, 20-150 ms after; must be <= -4.5)
//   coverage       every sound type in SOUNDS has a case
//   console        the page logged no error and no warning
//   live           createAudio() on a real AudioContext unlocks, consumes events and plays voices
//   random         no Math.random in src/audio
//   (audio round 2)
//   events         every type src/game emits (emit(sim, '<type>')) is handled by the engine or listed in engine.js SILENT with a reason;
//                  no SILENT entry is handled or stale. A planted unhandled type is caught on every run (it never touches src/game)
//   fight          a seeded mixed fight against the animals reaches every new sound through soundOf, and the engine plays each one (fight.wav)
//   warnband       each warning (tell, strain, kettle, pea) owns a home band; every other warning sits >= WARN_GAP dB under it there
//   mask           a blunderbuss fired into a warning pulls it down at most MASK_DB in its band (the compressor pumping)
//   weight         the blunderbuss leads every sound but the parry in rms over its first 80 ms; the slam leads the heavy one-shots below 120 Hz
//   preceil        no sound reaches PRE_CEIL_DB before the ceiling, no burst (all-at-once aside) PRE_CEIL_BURST_DB: the ceiling shapes, never holds
//   (the audit plan, 7 December)
//   mixceil        the demo and the real fight (the mixes) stay at or under MIX_CEIL_DB before the ceiling
//   (audio round 3)
//   cap            no burst starts more than TICK_CAP voices on one tick, nor more of a family than its cap (engine.js FAMILIES); in burst_flood
//                  (a blast that kills three, 30 events on one tick) player_hurt and fire, sent last, still play: the priority order evicts
//   hp             the punch path alone, carrying the heavies (gun, slam, detonation, tank, cloud) one after another, keeps at most HP_SHARE of
//                  its energy under PUNCH_HP (its high-pass corner); and a 25 Hz sine fed into the punch path comes out at least HP_PROBE_DB
//                  under an 80 Hz one (the filter itself, since the heavies are now voiced above the corner and barely test it)
//   cue            notice_torn, fight_start, prop_leave (both props) and clear each sound, within the length (onset to 40 dB under its own peak), peak and centroid
//                  bands in CUES; each prop_leave sits PROP_UNDER dB under the rip and the drum; with the rip and the drum on one tick,
//                  neither loses more than CUE_MASK_DB in its own band (notice_torn 4.6-12 kHz, fight_start 40-400 Hz) against itself alone,
//                  and the other sits at least CUE_MASK_DB under it there
//   determinism    the scripted demo rendered twice through the shipped chain: the engine's decisions (every voice played, dropped,
//                  stolen, its time, variation, level and gain) are identical, and the samples agree within 2^-16 (Chrome's offline
//                  renderer jitters by ~1e-6 on its own; see determinism() in audio-check.html)
//
// A rule in XFAIL is a bar a later pass must meet: its failures are reported as xfail and do not fail the run, but if it HOLDS the run
// fails until the mark is removed. Its planted fault waits for the mark to go.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { withBrowser, ROOT } from './headless.mjs';
import { soundOf, handles, SILENT, FAMILIES, TICK_CAP, PUNCH_HP } from '../src/audio/engine.js';
import { rosterFight } from './bots/roster.mjs';
import { BURSTS } from '../src/audio/cases.js';
const BURST_FLOOD_N = BURSTS.burst_flood.length;

// WAVs go outside the repo: $AUDIO_OUT, else <os tmp>/muzzle-audio
const OUT = process.env.AUDIO_OUT || path.join(os.tmpdir(), 'muzzle-audio');
const SR = 48000, BAND_GAP = 18, SHARE = 0.7, CEIL_DB = -1, MAX_DUR = 2.5, SILENT_DB = -50;
const PLANTS = { peak: 'peak', band: 'band', concentration: 'concentration', silent: 'silent', long: 'long', budget: 'budget', duck: 'duck', live: 'live', warnband: 'warnband', mask: 'mask', weight: 'weight', preceil: 'preceil', mixceil: 'mixceil', hp: 'hp', cue: 'cue', cuemask: 'cue', determinism: 'determinism', cap: 'cap', 'console-error': 'console', 'console-warn': 'console' };
// audio round 2 rules (the numbers are set from the first measurement; see docs/agents/audio.md)
const WARN_GAP = 12, MASK_DB = -3, PRE_CEIL_DB = -1, PRE_CEIL_BURST_DB = 0.5, GUN_MARGIN = 0.5, SLAM_MARGIN = 0.5;
const CEIL_LIN = 0.85; // engine.js CEIL
const MIX_CEIL_DB = -0.5; // the audit plan P5: a fight at most -0.5 dB before the ceiling (+1.1 at eb6a6c9, +1.61 at 6b5d0f9)
const HP_PROBE_DB = 12; // audio round 3: the filter itself: two Butterworth stages at 40 Hz put 25 Hz about 17 dB under 80 Hz; a corner let down to 10 Hz, about 0
const HP_SHARE = 0.06; // audio round 3: the punch path under its corner (40 Hz): 39.6% with no high-pass (and the old slam); 1.1% with it now that the slam and the blasts are voiced above it
/** the cues of audio round 3: length (s, from onset until it stays 40 dB under its own peak), peak (dBFS) and spectral centroid (Hz) bands, set from the brief and the first render */
const CUES = {
  notice_torn: { len: [0.2, 0.32], peak: [-22, -6], centroid: [4000, 9000] }, // a fast dry rip, ~250 ms, bright, a knock at its end
  fight_start: { len: [0.3, 0.6], peak: [-18, -3], centroid: [40, 400] }, // a struck timber and a short swell, under 600 ms
  prop_leave_dummy: { len: [0.02, 0.25], peak: [-60, -10], centroid: [200, 2500] }, prop_leave_pitcher: { len: [0.02, 0.25], peak: [-60, -10], centroid: [200, 2500] },
  clear: { len: [0.4, 0.9], peak: [-20, -4], centroid: [120, 700] }, // a short warm settling phrase under 900 ms
};
const PROP_UNDER = 12, CUE_MASK_DB = 6;
const XFAIL = {}; // rule -> the pass that must make it hold (audio round 3 met P5's mixceil: none wait now)
/** the heavy one-shots the slam's sub is weighed against (player_die is a 1.5 s death phrase, not a thud) */
const HEAVIES = ['fire', 'detonate_1', 'detonate_3', 'detonate_3_d6', 'cloud_blast', 'tank_blast', 'player_hurt', 'shove_hit', 'shove_hit_wall', 'swing_hit_3', 'slug_hit', 'enemy_die', 'enemy_die_animal'];

function wavFile(file, b64) {
  const data = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}
function grepRandom() {
  const dir = path.join(ROOT, 'src/audio'), hits = [];
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.js')) fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => { if (/Math\.random/.test(l)) hits.push(`${f}:${i + 1}`); });
  return hits;
}
async function nodeSafe() {
  const m = await import('../src/audio/index.js'), a = m.createAudio();
  a.unlock(); a.consume({ events: [{ type: 'fire', tick: 1 }] }); a.consume(null); a.frame(null); a.frame({}, { x: 0, y: 0 }); a.setVolume({ master: 0.5 }); a.mute(true);
  return a.ready === false && a.engine === null;
}

// ---- events: every type src/game emits is handled by the engine or listed in SILENT with a reason (Node only, no browser)
/** emit(sim, '<type>' ...) call sites in src/game/*.js: type -> first file */
function emittedTypes(extra = []) {
  const dir = path.join(ROOT, 'src/game'), types = new Map();
  for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.js')) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bemit\(\s*sim\s*,\s*'([a-z_]+)'/g)) if (!types.has(m[1])) types.set(m[1], f);
  for (const t of extra) types.set(t, '(planted)');
  return types;
}
// the loop pass (7 December) added these events; src/audio is the audio agent's, so until engine.js handles each or lists it in SILENT
// it waits here with its reason (a pending entry the engine has taken up, or src/game no longer emits, fails)
// audio round 3 gave notice_torn, fight_start and prop_leave their sounds; enemy_wake came after it
const PENDING = { enemy_wake: 'one of a crew at its work notices Bram (added 7 December, after audio round 3): it has no sound yet' };
function eventCoverage(extra = []) {
  const types = emittedTypes(extra), fails = [];
  if (types.size < 40) fails.push({ rule: 'events', name: 'src/game', msg: `the scan found only ${types.size} emitted types; it is broken` });
  for (const t of Object.keys(PENDING)) { if (!types.has(t)) fails.push({ rule: 'events', name: t, msg: 'listed in PENDING (audio-check.mjs) but src/game no longer emits it' }); else if (handles(t) || Object.prototype.hasOwnProperty.call(SILENT, t)) fails.push({ rule: 'events', name: t, msg: 'the engine now handles it or lists it in SILENT: take it off PENDING' }); }
  for (const [t, f] of types) {
    if (Object.prototype.hasOwnProperty.call(PENDING, t)) continue;
    const h = handles(t), q = Object.prototype.hasOwnProperty.call(SILENT, t);
    if (!h && !q) fails.push({ rule: 'events', name: t, msg: `emitted in ${f}, but the engine neither handles it nor lists it in SILENT (engine.js)` });
    if (h && q) fails.push({ rule: 'events', name: t, msg: 'handled by the engine and also listed in SILENT' });
  }
  for (const t of Object.keys(SILENT)) if (!types.has(t)) fails.push({ rule: 'events', name: t, msg: 'listed in SILENT but src/game no longer emits it' });
  return { types, fails };
}
/** the scan must catch a type nobody handles: plant one in memory (src/game is never touched) */
function eventSelfTest() { const { fails } = eventCoverage(['zz_planted_event']); return fails.some((x) => x.name === 'zz_planted_event'); }

// ---- the real engine path: a seeded fight against the animals, every event resolved by soundOf, each new sound reached
const NEW_SOUNDS = ['strain', 'slam', 'shield', 'shield_tick', 'oil', 'kettle', 'tank_blast', 'pea', 'pistol', 'vault'];
/** runs mixed fights (Bulwark, 2 Interns, Bailiff in the grey-box yard) until one reaches every new sound. drop: a key to pretend is never reached (a plant) */
function realFight(drop = null) {
  const tried = [];
  for (let seed = 7000; seed < 7060; seed++) for (const bot of ['masher', 'careful']) {
    const events = [], world = [], seen = {}; let C = null;
    const r = rosterFight({ seed, fight: 'mixed', bot, tamper: (sim) => {
      if (sim.__audio) return; sim.__audio = true; C = sim.C; const step = sim.step;
      sim.step = (inp) => {
        const ev = step.call(sim, inp);
        for (const e of ev) {
          const k = soundOf(e, sim); if (k && k !== drop) seen[k] = (seen[k] || 0) + 1;
          const en = e.id >= 0 && sim.enemies[e.id] ? { x: sim.enemies[e.id].x, y: sim.enemies[e.id].y, kind: sim.enemies[e.id].kind } : null;
          events.push({ t: e.tick / 60, ev: { ...e }, L: { x: sim.player.x, y: sim.player.y }, en });
        }
        if (sim.tick % 6 === 0) world.push([sim.tick / 60, sim.grid ? sim.grid.burning | 0 : 0, sim.alive | 0]);
        return ev;
      };
    } });
    const missing = NEW_SOUNDS.filter((k) => !seen[k]);
    tried.push(`${seed}/${bot}: missing ${missing.join(',') || '-'}`);
    if (!missing.length) return { ok: true, seed, bot, ticks: r.ticks, seen, events, world, vaultTo: C.bailiff.vault.to, tried };
  }
  return { ok: false, tried };
}

/** one full pass in a fresh page. Returns { rows, fails: [{rule, name, msg}] } */
let cueInfo = null, hpInfo = null, capInfo = null, detInfo = null, liveInfo = null, duckDb = 0, warnInfo = null, weightInfo = null, fightInfo = null;
async function runCheck(h, plant, write, fight = null) {
  const p = await h.open('/tools/audio-check.html'), fails = [], fail = (rule, name, msg) => fails.push({ rule, name, msg });
  try {
    await p.waitFor('window.ready === true');
    if (plant) await p.eval(`setPlant(${JSON.stringify(plant)})`);
    const names = await p.eval('cases()'), rows = [];
    for (let i = 0; i < names.length; i++) rows.push({ kind: 'sound', ...(await p.eval(`renderCase(${i}, ${write})`, { timeout: 60000 })) });
    for (const b of await p.eval('bursts()')) rows.push({ kind: 'burst', ...(await p.eval(`renderBurst(${JSON.stringify(b)}, ${write})`, { timeout: 60000 })) });
    rows.push({ kind: 'bed', ...(await p.eval(`renderAmbience(${write})`, { timeout: 60000 })) });
    rows.push({ kind: 'bed', ...(await p.eval(`renderFireBed(${write})`, { timeout: 60000 })) });
    const maxV = await p.eval('MAX_VOICES'), lv = await p.eval('live()'), duck = await p.eval('duckTest()'), missing = await p.eval('coverage()');
    const wb = await p.eval('warnBands()', { timeout: 60000 }), mk = await p.eval('maskTest()', { timeout: 60000 }); warnInfo = { wb, mk };
    for (const own in wb) for (const o in wb[own]) if (wb[own][o] > -WARN_GAP) fail('warnband', own, `${o} is ${wb[own][o].toFixed(1)} dB against ${own} in ${own}'s home band; must be <= -${WARN_GAP}`);
    for (const k in mk) if (!(mk[k] >= MASK_DB)) fail('mask', k, `a blunderbuss pulls ${k} down ${mk[k].toFixed(1)} dB in its home band; must stay above ${MASK_DB}`);
    const cq = await p.eval('cueTest()', { timeout: 60000 }); cueInfo = cq;
    for (const [name, b] of Object.entries(CUES)) {
      const c = cq.cues[name]; if (!c) continue;
      if (!(c.peakDb > SILENT_DB)) fail('cue', name, `silent (peak ${c.peakDb.toFixed(1)} dBFS)`);
      if (!(c.len >= b.len[0] && c.len <= b.len[1])) fail('cue', name, `${(c.len * 1000).toFixed(0)} ms long; must be ${b.len[0] * 1000}-${b.len[1] * 1000} ms`);
      if (!(c.peakDb >= b.peak[0] && c.peakDb <= b.peak[1])) fail('cue', name, `peak ${c.peakDb.toFixed(1)} dBFS; must be ${b.peak[0]} to ${b.peak[1]}`);
      if (!(c.centroid >= b.centroid[0] && c.centroid <= b.centroid[1])) fail('cue', name, `centroid ${c.centroid.toFixed(0)} Hz; must be ${b.centroid[0]}-${b.centroid[1]} Hz`);
    }
    for (const k of ['prop_leave_dummy', 'prop_leave_pitcher']) for (const o of ['notice_torn', 'fight_start']) if (!(cq.cues[k].peakDb <= cq.cues[o].peakDb - PROP_UNDER)) fail('cue', k, `peak ${cq.cues[k].peakDb.toFixed(1)} vs ${o} ${cq.cues[o].peakDb.toFixed(1)}; must sit ${PROP_UNDER} dB under`);
    for (const [k, d] of Object.entries(cq.over)) if (!(d <= -CUE_MASK_DB)) fail('cue', k, `the other cue sits ${d.toFixed(1)} dB against ${k} in ${k}'s band; must be <= -${CUE_MASK_DB} (it would mask it)`);
    for (const [k, d] of Object.entries(cq.mask)) if (!(d >= -CUE_MASK_DB)) fail('cue', k, `on one tick with the other, ${k} loses ${(-d).toFixed(1)} dB in its band; at most ${CUE_MASK_DB}`);
    const hp = await p.eval('punchLow()', { timeout: 60000 }); hpInfo = hp;
    if (!(hp.underShare <= HP_SHARE)) fail('hp', 'punch', `${(hp.underShare * 100).toFixed(1)}% of the punch path's energy is under ${hp.corner} Hz (the heavies in a row); must be <= ${HP_SHARE * 100}%`);
    if (!(hp.probeDb >= HP_PROBE_DB)) fail('hp', 'punch', `a 25 Hz sine comes through the punch path only ${hp.probeDb.toFixed(1)} dB under an 80 Hz one; must be >= ${HP_PROBE_DB} dB`);
    const det = await p.eval('determinism()', { timeout: 60000 }); detInfo = det;
    if (!det.ok) fail('determinism', 'demo', `the same script rendered twice: decisions ${det.decisions ? 'identical' : 'DIFFER'}, samples differ by up to ${det.maxDiff.toExponential(2)} at ${det.at.toFixed(3)} s (bar: under 2^-16)`);
    duckDb = duck; if (!(duck <= -4.5)) fail('duck', 'parry', `everything else moves ${duck.toFixed(1)} dB at a parry; must be about -6 (<= -4.5)`);
    if (missing.length) fail('coverage', 'cases.js', 'sound types with no case: ' + missing.join(', '));
    if (!lv.ready || lv.played < 10) fail('live', 'createAudio', `live wrapper: ${JSON.stringify(lv)}`); else liveInfo = lv;
    if (write || plant === 'mixceil') { const d = await p.eval('renderDemo()', { timeout: 120000 }); rows.push({ kind: 'demo', ...d }); }
    if (write && fight && fight.ok) {
      const d = await p.eval(`renderFight(${JSON.stringify({ events: fight.events, world: fight.world, vaultTo: fight.vaultTo })})`, { timeout: 180000 });
      rows.push({ kind: 'demo', ...d }); fightInfo = { ...d.stats, keys: d.keys, drops: d.drops };
      for (const k of NEW_SOUNDS) if (!d.keys[k]) fail('fight', k, `reached by the sim (seed ${fight.seed}) but the engine played no ${k} voice for it`);
    }
    const par = rows.find((r) => r.name === 'parry'), byName = Object.fromEntries(rows.map((r) => [r.name, r]));
    { // weight: the gun is the fattest sound in its first 80 ms (the parry, on its own bus, aside); the slam is the heaviest thud below 120 Hz
      const gun = byName.fire, rival = rows.filter((r) => r.kind === 'sound' && r.name !== 'fire' && r.name !== 'parry').sort((a, b) => b.rms80Db - a.rms80Db)[0];
      if (!(gun.rms80Db >= rival.rms80Db + GUN_MARGIN)) fail('weight', 'fire', `rms in the first 80 ms ${gun.rms80Db.toFixed(1)} dB vs ${rival.name} ${rival.rms80Db.toFixed(1)}; the gun must lead by ${GUN_MARGIN}`);
      const sl = byName.slam, heavy = HEAVIES.map((n) => byName[n]).sort((a, b) => b.lowAllDb - a.lowAllDb)[0];
      if (!(sl.lowAllDb >= heavy.lowAllDb + SLAM_MARGIN)) fail('weight', 'slam', `energy below 120 Hz ${sl.lowAllDb.toFixed(1)} vs ${heavy.name} ${heavy.lowAllDb.toFixed(1)}; the slam must lead by ${SLAM_MARGIN}`);
      weightInfo = { gun: gun.rms80Db, rival: rival.name, rivalDb: rival.rms80Db, slam: sl.lowAllDb, heavy: heavy.name, heavyDb: heavy.lowAllDb };
    }
    for (const r of rows) {
      r.relBand = r.bandDb - par.bandDb; r.relWin = r.winDb - par.winDb;
      if (r.peakDb > CEIL_DB) fail('peak', r.name, `peak ${r.peakDb.toFixed(2)} dBFS > ${CEIL_DB}`);
      // the ceiling may shape a peak a little, never hold one up: sounds reach it at most PRE_CEIL_DB, bursts PRE_CEIL_BURST_DB (all-at-once aside)
      if (r.kind === 'sound' && r.preDb > PRE_CEIL_DB) fail('preceil', r.name, `pre-ceiling peak ${r.preDb.toFixed(2)} dBFS > ${PRE_CEIL_DB}`);
      if (r.kind === 'burst' && r.name !== 'burst_everything' && r.preDb > PRE_CEIL_BURST_DB) fail('preceil', r.name, `pre-ceiling peak ${r.preDb.toFixed(2)} dBFS > ${PRE_CEIL_BURST_DB}`);
      if (r.kind === 'burst' && r.stats.maxVoices > maxV) fail('budget', r.name, `${r.stats.maxVoices} voices > ${maxV}`);
      if (r.kind === 'burst') { // the per-tick cap holds in every burst; the flood keeps Bram hurt and the gun though they arrive last
        if (r.stats.maxTick > TICK_CAP) fail('cap', r.name, `${r.stats.maxTick} voices started on one tick > ${TICK_CAP}`);
        for (const [f, n] of Object.entries(r.stats.famMax || {})) if (n > FAMILIES[f].cap) fail('cap', r.name, `${n} ${f} voices on one tick > its cap ${FAMILIES[f].cap}`);
        if (r.name === 'burst_flood') { capInfo = r; for (const k of ['player_hurt', 'fire']) if (!r.keys[k]) fail('cap', r.name, `${k} arrived last on a crowded tick and did not play: the priority order failed`); }
      }
      if (r.kind === 'demo' && r.preDb > MIX_CEIL_DB) fail('mixceil', r.name, `the mix reaches ${r.preDb.toFixed(2)} dBFS before the ceiling > ${MIX_CEIL_DB}`);
      if (r.name === 'parry') { if (r.share < SHARE) fail('concentration', r.name, `only ${(r.share * 100).toFixed(1)}% of the parry's energy is in the band`); continue; }
      if (r.kind === 'demo' || r.name === 'burst_everything') continue; // these mixes contain a parry (fight.wav too)
      if (r.relBand > -BAND_GAP || r.relWin > -BAND_GAP) fail('band', r.name, `band energy ${r.relBand.toFixed(1)} dB (window ${r.relWin.toFixed(1)} dB) vs the parry; must be <= -${BAND_GAP}`);
      if (r.peakDb < SILENT_DB) fail('silent', r.name, `peak ${r.peakDb.toFixed(1)} dBFS: silent`);
      if (r.kind === 'sound') {
        if (r.dur > MAX_DUR) fail('long', r.name, `${r.dur.toFixed(2)} s > ${MAX_DUR} s`);
      }
    }
    await p.wait(100);
    for (const e of p.errors) fail('console', 'page', 'error: ' + e);
    for (const w of p.warnings) fail('console', 'page', 'warning: ' + w);
    if (write) {
      fs.mkdirSync(OUT, { recursive: true });
      for (const r of rows) if (r.wav) { wavFile(path.join(OUT, r.name + '.wav'), r.wav); delete r.wav; }
    }
    return { rows, fails };
  } finally { await p.close(); }
}

function table(rows) {
  const f = (v, d = 1) => (v <= -299 ? '-inf' : v.toFixed(d)), pad = (s, n) => String(s).padStart(n);
  const lines = ['name                  kind    dur s  peak  pre-ceil   rms   band dB  win dB  in-band  voices  <120Hz@80ms  rms@80ms  <120Hz all'];
  for (const r of rows) lines.push(`${r.name.padEnd(22)}${r.kind.padEnd(6)}${pad(r.dur.toFixed(2), 7)}${pad(f(r.peakDb), 6)}${pad(f(r.preDb), 9)}${pad(f(r.rmsDb), 7)}${pad(r.name === 'parry' ? 'ref' : f(r.relBand), 9)}${pad(r.name === 'parry' ? 'ref' : f(r.relWin), 8)}${pad((r.share * 100).toFixed(1) + '%', 9)}${pad(r.kind === 'sound' ? '' : r.stats.maxVoices, 8)}${pad(f(r.low80Db), 13)}${pad(f(r.rms80Db), 10)}${pad(f(r.lowAllDb), 12)}`);
  return lines.join('\n');
}

/** the mix report: per mix, the peak before the ceiling, loudness, crest, how often the ceiling worked, the low end, the loudest moments */
function mixTable(rows) {
  const out = [];
  for (const r of rows) {
    const m = r.mix; if (!m) continue;
    out.push(`${r.name}: pre-ceiling ${m.preDb.toFixed(2)} dBFS, rms ${m.rmsDb.toFixed(1)} dB, ${m.lufs.toFixed(1)} LUFS (${m.lufsPost.toFixed(1)} after the ceiling), crest ${m.crest.toFixed(1)} dB, ` +
      `ceiling worked on ${m.kneeTicks} of ${m.ticks} ticks (${m.overTicks} past ${CEIL_LIN}), under 40 Hz ${m.sub40Db.toFixed(1)} dB (${(m.sub40Share * 100).toFixed(1)}% of the energy)`);
    for (const q of m.top) out.push(`    ${q.t.toFixed(2).padStart(6)} s  ${q.peakDb.toFixed(2).padStart(6)} dBFS  ${q.events}`);
  }
  return out.join('\n');
}

async function main(argv) {
  const prove = argv.includes('--prove'), pi = argv.indexOf('--plant'), plant = pi >= 0 ? argv[pi + 1] : null;
  const deadline = setTimeout(() => { console.error('deadline reached'); process.exit(2); }, 600000); deadline.unref();
  const pre = [];
  const rnd = grepRandom(); if (rnd.length) pre.push({ rule: 'random', name: 'src/audio', msg: 'Math.random at ' + rnd.join(', ') });
  if (!(await nodeSafe())) pre.push({ rule: 'node', name: 'index.js', msg: 'createAudio() is not a silent no-op in Node' });
  const evc = eventCoverage(plant === 'event' ? ['zz_planted_event'] : []); pre.push(...evc.fails);
  if (!eventSelfTest()) pre.push({ rule: 'events', name: 'scan', msg: 'a planted unhandled type was not caught: the events rule is blind' });
  const fight = realFight(plant === 'fight' ? 'vault' : null);
  if (!fight.ok) pre.push({ rule: 'fight', name: 'mixed', msg: 'no seeded fight reached every new sound: ' + fight.tried.slice(-3).join('; ') });
  return withBrowser(async (h) => {
    if (prove) {
      let missed = 0;
      for (const [name, rule, run] of [['event', 'events', () => eventCoverage(['zz_planted_event']).fails], ['fight', 'fight', () => { const f = realFight('vault'); return f.ok ? [] : [{ rule: 'fight', name: 'vault', msg: 'no fight reached vault (planted: vault dropped)' }]; }]]) {
        const own = run().filter((x) => x.rule === rule), ok = own.length > 0; if (!ok) missed++;
        console.log(`plant ${name.padEnd(14)} -> ${ok ? 'CAUGHT' : 'MISSED'} by "${rule}"${own[0] ? ': ' + own[0].name + ', ' + own[0].msg : ''}`);
      }
      for (const [name, rule] of Object.entries(PLANTS)) {
        if (XFAIL[rule]) { console.log(`plant ${name.padEnd(14)} -> waits: "${rule}" is expected to fail until ${XFAIL[rule]}`); continue; }
        const { fails } = await runCheck(h, name, false), own = fails.filter((x) => x.rule === rule), other = fails.filter((x) => x.rule !== rule);
        const ok = own.length > 0; if (!ok) missed++;
        console.log(`plant ${name.padEnd(14)} -> ${ok ? 'CAUGHT' : 'MISSED'} by "${rule}"${own[0] ? ': ' + own[0].name + ', ' + own[0].msg : ''}${other.length ? `   (also: ${[...new Set(other.map((x) => x.rule + ':' + x.name))].join(' ')})` : ''}`);
      }
      return missed ? 1 : 0;
    }
    if (argv.includes('--mix')) { // the mixes alone (demo and the real fight) and their report; no rules. --dump <file>: the fight's events as JSON
      const di = argv.indexOf('--dump'); if (di >= 0) fs.writeFileSync(argv[di + 1], JSON.stringify({ events: fight.events, world: fight.world, vaultTo: fight.vaultTo }));
      const p = await h.open('/tools/audio-check.html');
      try {
        await p.waitFor('window.ready === true');
        const d = await p.eval('renderDemo()', { timeout: 120000 }), f = await p.eval(`renderFight(${JSON.stringify({ events: fight.events, world: fight.world, vaultTo: fight.vaultTo })})`, { timeout: 180000 });
        console.log(mixTable([{ name: 'demo', ...d }, { name: 'fight', ...f }]));
      } finally { await p.close(); }
      return 0;
    }
    const { rows, fails } = await runCheck(h, PLANTS[plant] ? plant : null, !plant, fight);
    fails.unshift(...pre);
    console.log(table(rows));
    const demo = rows.find((r) => r.kind === 'demo');
    console.log('\n' + mixTable(rows.filter((r) => r.kind === 'demo')));
    if (demo) console.log(`\ndemo: ${demo.dur.toFixed(1)} s, peak ${demo.peakDb.toFixed(2)} dBFS, most voices ${demo.stats.maxVoices}, played ${demo.stats.played}, dropped ${demo.stats.dropped}, stolen ${demo.stats.stolen}`);
    if (!plant) console.log(`WAVs: ${OUT}/ (demo.wav, one file per row)`);
    console.log(`events: ${evc.types.size} types emitted in src/game; ${[...evc.types.keys()].filter((t) => handles(t)).length} handled, ${Object.keys(SILENT).length} silent on purpose; a planted unhandled type is caught: ${eventSelfTest()}`);
    if (fight.ok) console.log(`real fight: mixed seed ${fight.seed} (${fight.bot}), ${fight.ticks} ticks, ${fight.events.length} events; new sounds reached by the sim: ${NEW_SOUNDS.map((k) => k + ' ' + fight.seen[k]).join(', ')}` + (fightInfo ? `; engine played ${fightInfo.played}, dropped ${fightInfo.dropped} by rate limits (${Object.entries(fightInfo.drops).map(([k, v]) => k + ' ' + v).join(', ')}), stolen ${fightInfo.stolen}, most voices ${fightInfo.maxVoices}` : ''));
    if (liveInfo) console.log(`live AudioContext: state ${liveInfo.state}, ${liveInfo.played} voices played through createAudio()`);
    if (cueInfo) { console.log('cues (alone; length from onset to 40 dB under its peak, peak, centroid): ' + Object.entries(cueInfo.cues).map(([k, c]) => `${k} ${(c.len * 1000).toFixed(0)} ms ${c.peakDb.toFixed(1)} dBFS ${c.centroid.toFixed(0)} Hz`).join('; '));
      console.log('notice_torn and fight_start on one tick, each in its band vs alone: ' + Object.entries(cueInfo.mask).map(([k, d]) => `${k} ${d.toFixed(2)} dB`).join(', ') + '; the other in its band: ' + Object.entries(cueInfo.over).map(([k, d]) => `${k} ${d.toFixed(1)} dB`).join(', ')); }
    if (hpInfo) console.log(`punch path high-pass at ${hpInfo.corner} Hz: ${(hpInfo.underShare * 100).toFixed(1)}% of its energy under the corner (${hpInfo.underDb.toFixed(1)} dB), ${hpInfo.weightDb.toFixed(1)} dB in ${hpInfo.corner}-120 Hz; 25 Hz comes out ${hpInfo.probeDb.toFixed(1)} dB under 80 Hz`);
    if (capInfo) console.log(`cap: burst_flood (${BURST_FLOOD_N} events on one tick): ${capInfo.stats.maxTick} voices started (cap ${TICK_CAP}), ${capInfo.stats.capped} refused, ${capInfo.stats.evicted} evicted, ${capInfo.stats.ducked} ducked, piles ${capInfo.stats.piled}; played ${Object.entries(capInfo.keys).map(([k, v]) => k + (v > 1 ? ' x' + v : '')).join(', ')}`);
    if (detInfo) console.log(`determinism: decisions ${detInfo.decisions ? 'identical' : 'DIFFER'} across two renders; samples differ by at most ${detInfo.maxDiff.toExponential(2)} (bar 2^-16)`);
    console.log(`parry duck on a blunderbuss: ${duckDb.toFixed(1)} dB`);
    if (weightInfo) console.log(`weight: gun rms@80ms ${weightInfo.gun.toFixed(1)} dB (next ${weightInfo.rival} ${weightInfo.rivalDb.toFixed(1)}); slam <120 Hz ${weightInfo.slam.toFixed(1)} (next ${weightInfo.heavy} ${weightInfo.heavyDb.toFixed(1)})`);
    if (warnInfo) {
      console.log('warnings, each other warning in the owner\'s home band (dB under the owner):');
      for (const own in warnInfo.wb) console.log(`  ${own.padEnd(11)} ${Object.entries(warnInfo.wb[own]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
      console.log('warnings under a blunderbuss (dB lost in the home band, 250 ms): ' + Object.entries(warnInfo.mk).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
    }
    console.log(`renderer: ${h.renderer}`);
    const xf = fails.filter((x) => XFAIL[x.rule]), real = fails.filter((x) => !XFAIL[x.rule]);
    if (!plant) for (const rule of Object.keys(XFAIL)) if (!xf.some((x) => x.rule === rule)) real.push({ rule, name: 'mark', msg: `marked expected-to-fail until ${XFAIL[rule]} but it HOLDS: remove it from XFAIL` });
    for (const x of xf) console.log(`xfail ${x.rule} (until ${XFAIL[x.rule]}): ${x.name}: ${x.msg}`);
    if (real.length) { console.log(`\nFAIL (${real.length})`); for (const x of real) console.log(`  ${x.rule}: ${x.name}: ${x.msg}`); return 1; }
    console.log(`\nPASS: every rule held${xf.length ? ` (${xf.length} expected failure${xf.length > 1 ? 's' : ''}: ${[...new Set(xf.map((x) => x.rule))].join(', ')})` : ''}`); return 0;
  });
}
main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(2); });
