// The audio check: renders every sound in MUZZLE through the real master chain (OfflineAudioContext in chrome-headless-shell),
// measures it, writes WAVs a human can listen to, and fails on the rules below. Node 22+, no dependencies.
//
//   node tools/audio-check.mjs            the check: prints the table, writes WAVs + demo.wav, exit 1 on any failure
//   node tools/audio-check.mjs --prove    plants each fault in turn and confirms its own rule catches it (exit 1 if one is missed)
//   node tools/audio-check.mjs --plant band   one planted fault (peak|band|concentration|silent|long|budget|duck|live|console-error|console-warn)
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
import fs from 'node:fs';
import path from 'node:path';
import { withBrowser, ROOT } from './headless.mjs';

const OUT = '/private/tmp/claude-501/-Users-davidraphael--t3-worktrees-muzzle-t3-ee19e3f3-d75b19cc080f3ce2/f5202a49-bb20-473e-a2ba-c18105c4bb25/scratchpad/audio';
const SR = 48000, BAND_GAP = 18, SHARE = 0.7, CEIL_DB = -1, MAX_DUR = 2.5, SILENT_DB = -50;
const PLANTS = { peak: 'peak', band: 'band', concentration: 'concentration', silent: 'silent', long: 'long', budget: 'budget', duck: 'duck', live: 'live', 'console-error': 'console', 'console-warn': 'console' };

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

/** one full pass in a fresh page. Returns { rows, fails: [{rule, name, msg}] } */
let liveInfo = null, duckDb = 0;
async function runCheck(h, plant, write) {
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
    duckDb = duck; if (!(duck <= -4.5)) fail('duck', 'parry', `everything else moves ${duck.toFixed(1)} dB at a parry; must be about -6 (<= -4.5)`);
    if (missing.length) fail('coverage', 'cases.js', 'sound types with no case: ' + missing.join(', '));
    if (!lv.ready || lv.played < 10) fail('live', 'createAudio', `live wrapper: ${JSON.stringify(lv)}`); else liveInfo = lv;
    if (write) { const d = await p.eval('renderDemo()', { timeout: 120000 }); rows.push({ kind: 'demo', ...d }); }
    const par = rows.find((r) => r.name === 'parry');
    for (const r of rows) {
      r.relBand = r.bandDb - par.bandDb; r.relWin = r.winDb - par.winDb;
      if (r.peakDb > CEIL_DB) fail('peak', r.name, `peak ${r.peakDb.toFixed(2)} dBFS > ${CEIL_DB}`);
      if (r.kind === 'burst' && r.stats.maxVoices > maxV) fail('budget', r.name, `${r.stats.maxVoices} voices > ${maxV}`);
      if (r.name === 'parry') { if (r.share < SHARE) fail('concentration', r.name, `only ${(r.share * 100).toFixed(1)}% of the parry's energy is in the band`); continue; }
      if (r.kind === 'demo' || r.name === 'burst_everything') continue; // these mixes contain a parry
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
  const lines = ['name                  kind    dur s  peak  pre-ceil   rms   band dB  win dB  in-band  voices'];
  for (const r of rows) lines.push(`${r.name.padEnd(22)}${r.kind.padEnd(6)}${pad(r.dur.toFixed(2), 7)}${pad(f(r.peakDb), 6)}${pad(f(r.preDb), 9)}${pad(f(r.rmsDb), 7)}${pad(r.name === 'parry' ? 'ref' : f(r.relBand), 9)}${pad(r.name === 'parry' ? 'ref' : f(r.relWin), 8)}${pad((r.share * 100).toFixed(1) + '%', 9)}${pad(r.kind === 'sound' ? '' : r.stats.maxVoices, 8)}`);
  return lines.join('\n');
}

async function main(argv) {
  const prove = argv.includes('--prove'), pi = argv.indexOf('--plant'), plant = pi >= 0 ? argv[pi + 1] : null;
  const deadline = setTimeout(() => { console.error('deadline reached'); process.exit(2); }, 600000); deadline.unref();
  const pre = [];
  const rnd = grepRandom(); if (rnd.length) pre.push({ rule: 'random', name: 'src/audio', msg: 'Math.random at ' + rnd.join(', ') });
  if (!(await nodeSafe())) pre.push({ rule: 'node', name: 'index.js', msg: 'createAudio() is not a silent no-op in Node' });
  return withBrowser(async (h) => {
    if (prove) {
      let missed = 0;
      for (const [name, rule] of Object.entries(PLANTS)) {
        const { fails } = await runCheck(h, name, false), own = fails.filter((x) => x.rule === rule), other = fails.filter((x) => x.rule !== rule);
        const ok = own.length > 0; if (!ok) missed++;
        console.log(`plant ${name.padEnd(14)} -> ${ok ? 'CAUGHT' : 'MISSED'} by "${rule}"${own[0] ? ': ' + own[0].name + ', ' + own[0].msg : ''}${other.length ? `   (also: ${[...new Set(other.map((x) => x.rule + ':' + x.name))].join(' ')})` : ''}`);
      }
      return missed ? 1 : 0;
    }
    const { rows, fails } = await runCheck(h, plant, !plant);
    fails.unshift(...pre);
    console.log(table(rows));
    const demo = rows.find((r) => r.kind === 'demo');
    if (demo) console.log(`\ndemo: ${demo.dur.toFixed(1)} s, peak ${demo.peakDb.toFixed(2)} dBFS, most voices ${demo.stats.maxVoices}, played ${demo.stats.played}, dropped ${demo.stats.dropped}, stolen ${demo.stats.stolen}`);
    if (!plant) console.log(`WAVs: ${OUT}/ (demo.wav, one file per row)`);
    if (liveInfo) console.log(`live AudioContext: state ${liveInfo.state}, ${liveInfo.played} voices played through createAudio()`);
    console.log(`parry duck on a blunderbuss: ${duckDb.toFixed(1)} dB`);
    console.log(`renderer: ${h.renderer}`);
    if (fails.length) { console.log(`\nFAIL (${fails.length})`); for (const x of fails) console.log(`  ${x.rule}: ${x.name}: ${x.msg}`); return 1; }
    console.log('\nPASS: every rule held'); return 0;
  });
}
main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(2); });
