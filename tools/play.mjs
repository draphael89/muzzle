// Drive the game headless (chrome-headless-shell on Metal through tools/headless.mjs). Every command kills its browser and server.
//   node tools/play.mjs boot [--plant warn|gl]                  boot ?seed=7&paused=1, step 120 ticks, fail on ANY console error, warning or GL error (--plant: the gate's controls)
//   node tools/play.mjs capture <scene> <out.png> [--scale 4] [--view final|albedo|normals|z|light|shadow|...] [--seed 7] [--press 'right:40 lab2 .:30'] [--stress]
//   node tools/play.mjs determinism                             two fresh loads of ?seed=7&paused=1, step(120), same hash; seed 8 must differ
//   node tools/play.mjs perf [--stress] [--throttle 4] [--frames 600]   frame timings, GPU time (timer query and readback, best of five), steady allocation
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { launch } from './headless.mjs';
import { encodePng } from '../src/art/tools/png.mjs';

const argv = process.argv.slice(2), cmd = argv[0], pos = [], flag = {};
for (let i = 1; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); if (['stress', 'json'].includes(k)) flag[k] = true; else flag[k] = argv[++i]; } else pos.push(a); }
const load = () => { try { return execSync('uptime', { encoding: 'utf8' }).trim().replace(/^.*load averages?: /, ''); } catch { return '?'; } };
const url = (o = {}) => `/index.html?seed=${o.seed ?? 7}&paused=1&scene=${o.scene || 'lab'}${o.stress ? '&stress=1' : ''}&mute=1`;
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };

async function withPage(o, fn, launchOpts = {}) {
  const h = await launch(launchOpts);
  try { const p = await h.open(url(o)); await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)'); return await fn(p, h); }
  finally { await h.close(); }
}
const problems = async (p) => [...p.errors, ...p.warnings, ...((await p.eval('window.__errors || []').catch(() => [])) || [])];

async function boot() {
  await withPage({ scene: flag.scene }, async (p, h) => { // --scene hollow boots the game itself; the default is the renderer's lab
    const s = await p.eval('__game.step(120)'); await p.frames(3);
    // --plant warn|gl: the gate's own controls. Each must turn this into a FAIL (exit 1)
    if (flag.plant === 'warn') await p.eval(`console.warn('planted warning')`);
    if (flag.plant === 'gl') await p.eval(`(()=>{const gl=__game.R.gl; gl.bindTexture(gl.TEXTURE_2D, null); gl.texParameteri(gl.TEXTURE_2D, 0x1234, 0); return 1})()`);
    const gl = await p.eval('__game.R.gl.isContextLost() ? 0 : __game.R.gl.getError()'), bad = await problems(p);
    console.log(JSON.stringify({ renderer: h.renderer, tick: s.tick, view: s.view, stats: s.stats, standins: s.standins, glError: gl, problems: bad }, null, 1));
    if (bad.length) fail(`${bad.length} console error(s) or warning(s)`); else if (gl) fail(`GL error ${gl}`); else if (s.tick < 120) fail('did not step'); else console.log('PASS boot');
  });
}

/** crop (internal px), upscale by k nearest-neighbour and encode with src/art/tools/png.mjs */
function writeCapture(px, out, k, crop) {
  const src = Buffer.from(px.b64, 'base64'), [cx, cy, cw, ch] = crop || [0, 0, px.w, px.h], W = cw * k, H = ch * k, o = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((cy + ((y / k) | 0)) * px.w + cx + ((x / k) | 0)) * 4, d = (y * W + x) * 4; o[d] = src[s]; o[d + 1] = src[s + 1]; o[d + 2] = src[s + 2]; o[d + 3] = 255; }
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, encodePng(W, H, o));
}
async function capture() {
  const [scene = 'lab', out] = pos; if (!out) throw new Error('usage: capture <scene> <out.png>');
  const k = +(flag.scale || 4), views = String(flag.view || 'final').split(',');
  await withPage({ scene, seed: flag.seed ?? 7, stress: flag.stress }, async (p) => {
    await p.eval('__game.step(2)'); if (flag.press) await p.eval(`__game.press(${JSON.stringify(flag.press)})`); if (flag.step) await p.eval(`__game.step(${+flag.step})`);
    for (const v of views) { const o = views.length > 1 ? out.replace(/\.png$/, `-${v}.png`) : out; writeCapture(await p.eval(`__game.pixels(${JSON.stringify(v)})`), o, k, flag.crop ? flag.crop.split(',').map(Number) : null); console.log(o); }
    const bad = await problems(p); console.log(JSON.stringify(await p.eval('__game.state()'))); if (bad.length) fail(bad.join('\n'));
  });
}

async function determinism() {
  // step(120), then a scripted walk that lights grass (the fire spreads by the seeded stream) and runs a bloom ring
  // --scene hollow: the game itself, three Surveyors in the yard and a scripted fight (walk, fire, swing, roll), so shots, fire and effects are in the hash
  const hollow = flag.scene === 'hollow', script = hollow ? 'right:70 down:30 fire .:8 swing .:25 fire .:40 roll .:30 left:40 swing .:20 fire .:90' : 'up:60 right:30 lab2 .:60 lab3 .:20';
  const run = (seed) => withPage({ seed, scene: flag.scene }, async (p) => { if (hollow) await p.eval(`__game.goto('hollow', { foes: 3, lesson: false })`); await p.eval('__game.step(120)'); const h1 = await p.eval('__game.hash()'); await p.eval(`__game.press('${script}')`); const h2 = await p.eval('__game.hash()'); const st = await p.eval('__game.state().scene'); if (st !== (flag.scene || 'lab')) fail('ran scene ' + st); const bad = await problems(p); if (bad.length) fail(bad.join('\n')); return h1 + ':' + h2; });
  const a = await run(7), b = await run(7), c = await run(8);
  console.log(JSON.stringify({ seed7a: a, seed7b: b, seed8: c }));
  if (typeof a !== 'string' || a.length !== 17) fail('no hash'); else if (a !== b) fail('same seed, different frames'); else if (a.split(':').some((x, i) => x === c.split(':')[i])) fail('control: a different seed gave the same frame'); else console.log('PASS determinism (control differs)');
}

async function perf() {
  const throttle = +(flag.throttle || 4), frames = +(flag.frames || 600), before = load();
  const res = await withPage({ stress: flag.stress }, async (p) => {
    // live loop: unpause, let it run, measure, under the CPU throttle
    await p.eval('__game.step(10)'); await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await p.eval('__game.unpause()');
    await p.wait(1500); await p.eval('__game.resetPerf()'); await p.wait(Math.round(frames * 1000 / 60));
    const live = await p.eval('__game.perf()');
    // allocation: sample the heap over 600 frames of the running loop, keep only what render code allocated
    await p.cdp.send('HeapProfiler.enable'); await p.cdp.send('HeapProfiler.collectGarbage');
    await p.cdp.send('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const f0 = await p.eval('__game.loopFrames()'); await p.wait(10000); const f1 = await p.eval('__game.loopFrames()');
    const { profile } = await p.cdp.send('HeapProfiler.stopSampling');
    const by = {}; let total = 0; const walk = (n, stack) => { const fr = n.callFrame, here = fr.url ? `${fr.functionName || '(anon)'} ${fr.url.replace(/^.*?\/src\//, 'src/')}:${fr.lineNumber + 1}` : fr.functionName; const st = [...stack, here]; if (n.selfSize) { const own = st.slice().reverse().find((s) => /src\//.test(s)) || '(no src frame)'; by[own] = (by[own] || 0) + n.selfSize; total += n.selfSize; } for (const c of n.children) walk(c, st); };
    walk(profile.head, []);
    const nf = Math.max(1, f1 - f0), rows = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, Math.round(v / nf)]);
    const renderB = Object.entries(by).filter(([k]) => /src\/render\//.test(k)).reduce((s, [, v]) => s + v, 0) / nf, shellB = Object.entries(by).filter(([k]) => /src\/(shell|fx)\//.test(k)).reduce((s, [, v]) => s + v, 0) / nf;
    // GPU at the throttle: best of five benches (timer query and readback, 4 frames per query); per-frame and per-query (x4) figures
    await p.eval('__game.pause()'); const bench = async () => { const out = []; for (let i = 0; i < 5; i++) out.push(await p.eval('__game.R.bench(240, 4).then(b=>({gpu:b.gpuMs, read:b.readbackMs, method:b.method, cpu:b.cpuMs, overlay:b.overlayMs}))')); return out; };
    const benches = await bench(), gpuP50 = Math.min(...benches.map((b) => Math.min(b.gpu.p50, b.read.p50)));
    // unthrottled: the paced live loop (the budget's CPU render figure), a synchronous step+draw probe, and the benches again
    await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await p.eval('__game.unpause()'); await p.wait(1000); await p.eval('__game.resetPerf()'); await p.wait(Math.round(frames * 1000 / 60));
    const live1 = await p.eval('__game.perf()'); await p.eval('__game.pause()');
    const cpu = await p.eval('__game.cpuProbe(400)'), benches1 = await bench(), gpuP50u = Math.min(...benches1.map((b) => Math.min(b.gpu.p50, b.read.p50)));
    return { live, alloc: { framesSampled: nf, renderBytesPerFrame: Math.round(renderB), shellBytesPerFrame: Math.round(shellB), totalBytesPerFrame: Math.round(total / nf), top: rows }, benches, gpuP50, gpuP50x4: +(gpuP50 * 4).toFixed(3), unthrottled: { live: live1, cpu, gpuP50: gpuP50u }, state: await p.eval('__game.state()') };
  });
  res.load = { before, after: load() }; res.throttle = throttle; res.stress = !!flag.stress;
  console.log(JSON.stringify(res, null, 1));
}

const CMDS = { boot, capture, determinism, perf };
if (!CMDS[cmd]) { console.error('commands: ' + Object.keys(CMDS).join(', ')); process.exit(2); }
try { await CMDS[cmd](); } catch (e) { console.error('ERROR ' + (e.stack || e.message)); process.exitCode = 2; }
