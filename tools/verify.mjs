// One command for everything that can be checked without a person: node tools/verify.mjs [--fast] [--only name,name]
// Each line is a check with its own planted faults (see the tool it runs). Exit 1 if any fails. --fast skips the browser.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), fast = args.includes('--fast'), oi = args.indexOf('--only'), only = oi >= 0 ? String(args[oi + 1] || '').split(',').filter(Boolean) : null;
const CHECKS = [
  ['sim', 'tools/test-sim.mjs', []],
  ['smoke', 'tools/smoke-play.mjs', ['--ticks', '2400', '--seed', '7']],
  ['env', 'tools/env-preview.mjs', ['hollow', '--check', '--seeds', '1,2,3,4,5,6,7,8']],
  ['env-timberline', 'tools/env-preview.mjs', ['timberline', '--check', '--seeds', '1,2,3,4,5,6,7,8']],
  ['fx', 'tools/fx-sheet.mjs', ['--check']],
  ['audio', 'tools/audio-check.mjs', [], 'browser'], // renders through OfflineAudioContext in chrome-headless-shell
  ['render', 'tools/test-render.mjs', [], 'browser'],
  ['boot', 'tools/play.mjs', ['boot'], 'browser'],
  ['determinism', 'tools/play.mjs', ['determinism'], 'browser'],
  ['boot-hollow', 'tools/play.mjs', ['boot', '--scene', 'hollow'], 'browser'],
  ['determinism-hollow', 'tools/play.mjs', ['determinism', '--scene', 'hollow'], 'browser'],
  ['boot-timberline', 'tools/play.mjs', ['boot', '--scene', 'timberline'], 'browser'],
  ['loop', 'tools/play.mjs', ['loop'], 'browser'], // enter, pause, lose, retry, win, replay from the default page (planted faults: play.mjs loop --prove)
  ['travel', 'tools/play.mjs', ['travel'], 'browser'], // win the Hollow, walk north, lose and retry in the Timberline, clear it, walk back and north again (planted faults: play.mjs travel --prove)
];
const NAMES = CHECKS.map((c) => c[0]);
if (only) { const unknown = only.filter((n) => !NAMES.includes(n)); if (oi >= 0 && !only.length || unknown.length) { console.log(`verify: unknown check${unknown.length === 1 ? '' : 's'} ${unknown.join(', ') || '(none named)'}; the checks are: ${NAMES.join(', ')}`); process.exit(2); } }
let bad = 0, ran = 0; const rows = [];
for (const [name, file, argv, kind] of CHECKS) {
  if (only && !only.includes(name)) continue;
  if (!fs.existsSync(path.join(ROOT, file))) { rows.push([name, 'MISSING', file]); bad++; continue; }
  if (fast && kind === 'browser') { rows.push([name, 'skipped', '--fast']); continue; }
  ran++; const t0 = Date.now(), r = spawnSync(process.execPath, [file, ...argv], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 900000 });
  const ok = r.status === 0, out = ((r.stdout || '') + (r.stderr || '')).trim().split('\n'), last = out[out.length - 1] || '';
  const xf = out.filter((l) => /^xfail /.test(l)); // a tool's expected failures, one line each: shown so they are never silent
  rows.push([name, ok ? 'ok' : 'FAIL', `${((Date.now() - t0) / 1000).toFixed(1)} s  ${last.slice(0, 110)}`]); for (const l of xf) rows.push(['', '', '  ' + l.slice(0, 140)]);
  if (!ok) { bad++; console.log(`---- ${name} (exit ${r.status}${r.signal ? ', ' + r.signal : ''})\n` + out.slice(-25).join('\n')); }
}
for (const [n, s, d] of rows) console.log(`${s.padEnd(8)}${n.padEnd(19)}${d}`);
if (!ran) { bad++; console.log('verify: no check ran' + (fast ? ' (--fast skips the browser checks)' : '')); }
console.log(bad ? `verify: ${bad} FAILED` : `verify: all ok (${ran} ran)`);
process.exitCode = bad ? 1 : 0;
