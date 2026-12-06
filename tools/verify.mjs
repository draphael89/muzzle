// One command for everything that can be checked without a person: node tools/verify.mjs [--fast] [--only name,name]
// Each line is a check with its own planted faults (see the tool it runs). Exit 1 if any fails. --fast skips the browser.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), fast = args.includes('--fast'), only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const CHECKS = [
  ['sim', 'tools/test-sim.mjs', []],
  ['smoke', 'tools/smoke-play.mjs', ['--ticks', '2400', '--seed', '7']],
  ['env', 'tools/env-preview.mjs', ['hollow', '--check', '--seeds', '1,2,3,4,5,6,7,8']],
  ['fx', 'tools/fx-sheet.mjs', ['--check']],
  ['audio', 'tools/audio-check.mjs', []],
  ['render', 'tools/test-render.mjs', [], 'browser'],
  ['boot', 'tools/play.mjs', ['boot'], 'browser'],
  ['determinism', 'tools/play.mjs', ['determinism'], 'browser'],
  ['boot-hollow', 'tools/play.mjs', ['boot', '--scene', 'hollow'], 'browser'],
  ['determinism-hollow', 'tools/play.mjs', ['determinism', '--scene', 'hollow'], 'browser'],
];
let bad = 0; const rows = [];
for (const [name, file, argv, kind] of CHECKS) {
  if (only && !only.includes(name)) continue;
  if (!fs.existsSync(path.join(ROOT, file))) { rows.push([name, 'MISSING', file]); bad++; continue; }
  if (fast && kind === 'browser') { rows.push([name, 'skipped', '--fast']); continue; }
  const t0 = Date.now(), r = spawnSync(process.execPath, [file, ...argv], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 900000 });
  const ok = r.status === 0, out = ((r.stdout || '') + (r.stderr || '')).trim().split('\n'), last = out[out.length - 1] || '';
  rows.push([name, ok ? 'ok' : 'FAIL', `${((Date.now() - t0) / 1000).toFixed(1)} s  ${last.slice(0, 110)}`]);
  if (!ok) { bad++; console.log(`---- ${name} (exit ${r.status}${r.signal ? ', ' + r.signal : ''})\n` + out.slice(-25).join('\n')); }
}
for (const [n, s, d] of rows) console.log(`${s.padEnd(8)}${n.padEnd(13)}${d}`);
console.log(bad ? `verify: ${bad} FAILED` : 'verify: all ok');
process.exitCode = bad ? 1 : 0;
