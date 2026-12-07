// Drive the game headless (chrome-headless-shell on Metal through tools/headless.mjs). Every command kills its browser and server.
//   node tools/play.mjs boot [--plant warn|gl]                  boot ?seed=7&paused=1, step 120 ticks, fail on ANY console error, warning or GL error (--plant: the gate's controls)
//   node tools/play.mjs capture <scene> <out.png> [--scale 4] [--view final|albedo|normals|z|light|shadow|...] [--seed 7] [--press 'right:40 lab2 .:30'] [--stress]
//   node tools/play.mjs determinism                             two fresh loads of ?seed=7&paused=1, step(120), same hash; seed 8 must differ
//   node tools/play.mjs perf [--stress] [--throttle 4] [--frames 600]   frame timings, GPU time (timer query and readback, best of five), steady allocation
//   node tools/play.mjs loop [--plant pause-in-step|safe-on] [--prove]   the player's loop from the default page (no query), real keys:
//       walk to the barricade and E (the fight starts); Esc pauses (no tick for 30 frames) and resumes; M mutes; a lost focus pauses; with no
//       input Bram dies and BRAM IS DOWN shows; R starts again and a bot (tools/bots) wins: THE HOLLOW STANDS; R again, the same recorded
//       inputs replayed, reach the sim hash a fresh load of ?seed=1&fight=1 reaches at the same tick. --prove: each plant must make it FAIL
//   node tools/play.mjs travel [--plant no-travel|forgets|open-early] [--prove]   the two rooms as one world: the lane north is shut while the
//       notice is up; the Hollow won, he walks north into the Timberline (its crew of five at work, the room lethal and shut); idle he dies there and
//       R starts the Timberline again; the crew down, THE TIMBERLINE IS QUIET; south is a Hollow at peace, north again a Timberline at peace; the
//       yard gate says it is barred. --prove: each plant must make it FAIL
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

// --- the loop: enter, pause, lose, retry, win, replay ---
const LOOP_PLANTS = {
  // the pause key read inside the sim step: a paused loop runs no steps, so Esc can never resume
  'pause-in-step': `(()=>{const A=__game.app, f=A.frame; A.frame=()=>{}; const st=A.step; A.step=()=>{f(); st();}; return 1})()`,
  // the safe flag left on after the notice: an idle Bram can never die
  'safe-on': `(()=>{const S=__game.scene, st=S.step; S.step=(I)=>{st(I); S.sim.room.safe=true;}; return 1})()`,
};
/** the bot and the recorder, installed in the page: S.auto plays the careful roster bot and keeps each tick's input in window.__rec */
const BOT_JS = `Promise.all([import('/tools/bots/roster.mjs'), import('/tools/bots/index.mjs'), import('/src/core/rng.js')]).then(([R, B, G]) => {
  const S = __game.scene, seed = __game.app.seed, H = B.makeHuman(seed, { name: 'roster-careful' }), st = { side: new G.Rng(seed, 'side').chance(0.5) ? 1 : -1, plan: {}, tried: {}, plants: 0 };
  window.__rec = []; S.auto = (sim) => { const i = R.ROSTER_BOTS.careful(sim, H, st); window.__rec.push({ ...i }); return i; }; return 1; })`;
const REPLAY_JS = (rec) => `(()=>{const R=${JSON.stringify(rec)}; let k=0; __game.scene.auto=()=>({...R[k++]}); return R.length})()`;
async function loop() {
  if (flag.prove !== undefined || argv.includes('--prove')) {
    let missed = 0;
    for (const plant of Object.keys(LOOP_PLANTS)) { const r = await loopRun(plant); const ok = !r.ok; if (!ok) missed++; console.log(`plant ${plant.padEnd(14)} -> ${ok ? 'CAUGHT' : 'MISSED'}${r.why ? ': ' + r.why : ''}`); }
    if (missed) fail(`${missed} plant(s) missed`); else console.log('PASS loop --prove: every plant caught'); return;
  }
  const r = await loopRun(flag.plant || null);
  console.log(JSON.stringify(r.log));
  if (!r.ok) fail(r.why); else console.log(`PASS loop: entered, paused, lost, retried, won, replayed (hash ${r.log.replay.hash} at tick ${r.log.replay.tick})`);
}
async function loopRun(plant) {
  const h = await launch(), log = {}, st = (p) => p.eval('__game.state()'), J = JSON.stringify;
  const until = async (p, js, ms, what) => { try { return await p.waitFor(js, { timeout: ms }); } catch { throw new Error(what + ' (' + ms + ' ms)'); } };
  try {
    const p = await h.open('/index.html'); await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
    if (plant === 'pause-in-step') await p.eval(LOOP_PLANTS[plant]);
    let s = await st(p); if (s.scene !== 'hollow' || s.fight || s.hold.tool) throw new Error('the default page is not the Hollow at rest: ' + J({ scene: s.scene, fight: s.fight, hold: s.hold }));
    // 1. walk to the barricade (real keys, the live loop) and tear the notice
    await p.down('KeyD'); await until(p, '__game.state().hero.x >= 492', 20000, 'never walked east to the lane'); await p.up('KeyD');
    await p.down('KeyW'); await until(p, '__game.state().hero.y <= 70', 20000, 'never walked north to the barricade'); await p.up('KeyW');
    await p.key('KeyE', { hold: 60 }); await until(p, '__game.state().fight', 3000, 'E at the barricade did not start the fight');
    if (plant === 'safe-on') await p.eval(LOOP_PLANTS[plant]);
    s = await st(p); log.enter = { tick: s.tick, hero: s.hero };
    // 2. Esc pauses: the banner, no tick for 30 frames, the sound quiet; M mutes and says so; Esc resumes
    await p.key('Escape'); await until(p, "__game.state().banner === 'PAUSED'", 3000, 'Esc did not pause');
    const t0 = (await st(p)).tick; await p.frames(30); const t1 = (await st(p)).tick; if (t1 !== t0) throw new Error(`paused, the tick moved ${t0} -> ${t1} in 30 frames`);
    await p.key('Escape'); await until(p, `__game.state().tick > ${t1} && __game.state().banner === ''`, 3000, 'Esc did not resume');
    await p.key('KeyM'); await until(p, '__game.state().muted', 2000, 'M did not mute'); await p.key('KeyM'); await until(p, '!__game.state().muted', 2000, 'M did not unmute');
    await p.eval("window.dispatchEvent(new Event('blur'))"); await until(p, "__game.state().banner === 'PAUSED'", 2000, 'a lost focus did not pause');
    await p.key('Escape'); await until(p, `!__game.state().hold.player`, 2000, 'Esc did not resume after the focus came back');
    log.pause = { tick: t0, frames: 30 };
    // 3. no input: Bram dies (within 3600 ticks of the fight) and BRAM IS DOWN shows
    const dl = log.enter.tick + 3600;
    await until(p, `(()=>{const s=__game.state(); return s.banner === 'BRAM IS DOWN' || s.tick > ${dl}})()`, 75000, 'neither dead nor 3600 ticks on');
    s = await st(p); if (s.banner !== 'BRAM IS DOWN') throw new Error(`no defeat in 3600 ticks of the fight (health ${s.hp}, over ${s.over})`);
    log.down = { tick: s.tick };
    // 4. R starts again (the tools' hold from here, so the bot and the replay run on exact ticks); the bot wins: THE HOLLOW STANDS
    await p.eval('__game.pause()'); await p.key('KeyR'); await until(p, "__game.state().tick === 0 && __game.state().fight && __game.state().banner === ''", 3000, 'R did not start again');
    await p.eval(BOT_JS);
    let won = false; for (let k = 0; k < 60 && !won; k++) { await p.eval('__game.step(60)'); await p.frames(2); s = await st(p); won = s.banner === 'THE HOLLOW STANDS'; if (s.over === 'dead') break; }
    if (!won) throw new Error(`the bot did not win the retry (over ${s.over}, tick ${s.tick})`);
    const rec = await p.eval('window.__rec'), N = rec.length; log.win = { tick: s.tick, inputs: N, hash: s.simHash };
    // 5. R again: the recorded inputs, replayed, against a fresh load of ?seed=1&fight=1 at the same tick
    await p.key('KeyR'); await until(p, "__game.state().tick === 0 && __game.state().banner === ''", 3000, 'R did not start again from the victory banner');
    await p.eval(REPLAY_JS(rec)); await p.eval(`__game.step(${N})`); const a = await st(p);
    const bad = [...p.errors, ...p.warnings, ...((await p.eval('window.__errors || []').catch(() => [])) || [])]; if (bad.length) throw new Error('console: ' + bad.slice(0, 3).join(' | '));
    const q = await h.open(`/index.html?seed=${a.seed}&fight=1&paused=1`); await q.waitFor('!!window.__game');
    await q.eval(REPLAY_JS(rec)); await q.eval(`__game.step(${N})`); const b = await q.eval('__game.state()');
    log.replay = { tick: a.tick, hash: a.simHash, fresh: { tick: b.tick, hash: b.simHash }, first: log.win.hash };
    if (a.tick !== N || b.tick !== N) throw new Error(`replay ticks ${a.tick} and ${b.tick}, want ${N}`);
    if (a.simHash !== log.win.hash) throw new Error(`the replay (${a.simHash}) parts from the run it replays (${log.win.hash}) at tick ${N}`);
    if (a.simHash !== b.simHash) throw new Error(`the retry (${a.simHash}) and a fresh ?seed=${a.seed}&fight=1 (${b.simHash}) part at tick ${N}`);
    const bad2 = [...q.errors, ...q.warnings]; if (bad2.length) throw new Error('console (fresh load): ' + bad2.slice(0, 3).join(' | '));
    return { ok: true, log };
  } catch (e) { return { ok: false, why: e.message, log }; }
  finally { await h.close(); }
}

// --- the world: win the Hollow, walk north into the Timberline, lose there, retry there, clear it, walk back and north again ---
const TRAVEL_PLANTS = {
  // the exit event dropped by the shell: he stands in the open lane and nothing happens
  'no-travel': `(()=>{__game.app.travel=()=>{}; return 1})()`,
  // a won room forgotten: he walks back into the Timberline and its crew is there again
  'forgets': `(()=>{const A=__game.app, t=A.travel; A.travel=(to)=>{A.world.cleared={}; t(to); A.world.cleared={};}; return 1})()`,
  // the Hollow left open before its fight: his feet at the barricade leave the room with the notice still up
  'open-early': `(()=>{__game.scene.sim.canLeave=true; return 1})()`,
};
/** a walker for S.auto: to each waypoint in turn (within 5 px), then on along `then`; never fires. It walks straight at the waypoint, so a
 *  corner of the oak's roots can hold it: stuck for 12 ticks short of a waypoint it backs off for 45 (south, then west, east, north) and tries again */
const WALK_JS = (pts, then) => `(()=>{const P=${JSON.stringify(pts)}, T=${JSON.stringify(then)}, ESC=[[0,1],[-1,0],[1,0],[0,-1]]; let k=0, lx=-1, ly=-1, still=0, esc=0, tries=0; __game.scene.auto=(sim)=>{const p=sim.player; let mx=T[0], my=T[1];
  while (k<P.length && Math.abs(P[k][0]-p.x)<5 && Math.abs(P[k][1]-p.y)<5) k++;
  if (k<P.length) { const dx=P[k][0]-p.x, dy=P[k][1]-p.y; mx=Math.abs(dx)<2?0:Math.sign(dx); my=Math.abs(dy)<2?0:Math.sign(dy);
    still = Math.abs(p.x-lx)+Math.abs(p.y-ly) < 0.2 ? still+1 : 0; lx=p.x; ly=p.y; if (still>=12 && esc<=0) { esc=45; still=0; tries++; }
    if (esc>0) { esc--; const e=ESC[(tries-1)%4]; mx=e[0]; my=e[1]; } }
  return {mx,my,ax:p.x+mx*60,ay:p.y-18+my*60,fire:false,swing:false,roll:false,shove:false,interact:false,fireHeld:false,swingHeld:false}; }; return 1})()`;
async function travel() {
  if (argv.includes('--prove')) {
    let missed = 0;
    for (const plant of Object.keys(TRAVEL_PLANTS)) { const r = await travelRun(plant); const ok = !r.ok; if (!ok) missed++; console.log(`plant ${plant.padEnd(12)} -> ${ok ? 'CAUGHT' : 'MISSED'}${r.why ? ': ' + r.why : ''}`); }
    if (missed) fail(`${missed} plant(s) missed`); else console.log('PASS travel --prove: every plant caught'); return;
  }
  const r = await travelRun(flag.plant || null);
  console.log(JSON.stringify(r.log));
  if (!r.ok) fail(r.why); else console.log(`PASS travel: won the Hollow, walked north, lost and retried in the Timberline, cleared it (${r.log.clear.how}), walked back and north again`);
}
async function travelRun(plant) {
  const h = await launch(), log = {}, st = (p) => p.eval('__game.state()'), J = JSON.stringify;
  const run = async (p, n, done, what) => { let s = null; for (let k = 0; k < n; k++) { await p.eval('__game.step(30)'); s = await st(p); if (done(s)) return s; } throw new Error(what + ` (${n * 30} ticks; he is at ${s && s.hero ? Math.round(s.hero.x) + ', ' + Math.round(s.hero.y) : '?'} in ${s ? s.scene : '?'})`); };
  try {
    const p = await h.open('/index.html?seed=1&paused=1'); await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
    // 0. before the fight the lane is shut: he walks to the barricade and stays in the Hollow
    if (plant === 'open-early') await p.eval(TRAVEL_PLANTS[plant]);
    await p.eval(WALK_JS([[492, 208], [492, 60]], [0, -1])); let s = await run(p, 12, (q) => q.hero.y <= 66 || q.scene !== 'hollow', 'never reached the barricade');
    await p.eval('__game.step(60)'); s = await st(p); if (s.scene !== 'hollow') throw new Error('he left the Hollow with the notice still up (scene ' + s.scene + ')');
    // 1. the fight, won by the careful bot
    await p.eval(`__game.goto('hollow', { fight: true })`); await p.eval(BOT_JS);
    s = await run(p, 120, (q) => q.banner === 'THE HOLLOW STANDS' || q.over === 'dead', 'the Hollow was neither won nor lost'); if (s.banner !== 'THE HOLLOW STANDS') throw new Error('the bot lost the Hollow');
    log.hollow = { tick: s.tick, hp: s.hp };
    // 2. north through the opened lane: the Timberline, its crew at work, the room shut
    if (plant === 'no-travel' || plant === 'forgets') await p.eval(TRAVEL_PLANTS[plant]);
    await p.eval(WALK_JS([[492, 120], [492, 60]], [0, -1]));
    s = await run(p, 40, (q) => q.scene === 'timberline', 'he stood in the open lane and never reached the Timberline');
    const T = await p.eval(`(()=>{const m=__game.scene.sim; return {alive:m.alive, canLeave:m.canLeave, crewLeft:m.crewLeft, safe:!!m.room.safe, mood:__game.scene.mood}})()`);
    await p.eval('__game.step(3)'); const T2 = await p.eval(`(()=>{const m=__game.scene.sim; return {alive:m.alive, canLeave:m.canLeave, crewLeft:m.crewLeft}})()`); s = await st(p);
    log.arrive = { tick: s.tick, hero: s.hero, fight: s.fight, ...T2, mood: T.mood };
    if (!s.fight || T2.alive !== 5 || T2.canLeave || T.safe) throw new Error('the Timberline is not a shut, lethal room with its crew of five: ' + J({ fight: s.fight, ...T2, safe: T.safe }));
    // 3. standing still he dies there; R starts the Timberline again, not the Hollow
    await p.eval(`__game.scene.auto = null`);
    s = await run(p, 130, (q) => q.banner === 'BRAM IS DOWN', 'idle in the Timberline he never went down'); log.down = { tick: s.tick };
    await p.key('KeyR'); await p.waitFor("__game.state().tick === 0 && __game.state().banner === ''", { timeout: 3000 }); s = await st(p);
    if (s.scene !== 'timberline' || !s.fight) throw new Error('R in the Timberline started ' + s.scene + (s.fight ? '' : ' with no fight'));
    // 4. the crew goes down (the careful bot if it can; otherwise the tool strikes each down, and says so), the room opens and names itself
    await p.eval(BOT_JS); let how = 'the careful bot';
    s = await run(p, 200, (q) => q.over === 'clear' || q.over === 'dead' || q.tick >= 5400, 'the Timberline fight never ended');
    if (s.over !== 'clear') {
      how = 'the tool struck the crew down (the bot ' + (s.over === 'dead' ? 'died' : 'ran out of time') + ' at tick ' + s.tick + ')';
      await p.key('KeyR'); await p.waitFor("__game.state().tick === 0", { timeout: 3000 }); await p.eval('__game.pause()'); await p.eval('__game.step(5)');
      await p.eval(`import('/src/game/combat.js').then((C)=>{const m=__game.scene.sim; __game.scene.auto=null; for (let i=0;i<m.enemies.length;i++) if (m.enemies[i].alive && m.enemies[i].state!=='die') C.killEnemy(m, i, 0, 'blast'); return 1})`);
      s = await run(p, 20, (q) => q.over === 'clear', 'the crew struck down, the room never cleared');
    }
    s = await run(p, 20, (q) => q.banner === 'THE TIMBERLINE IS QUIET', 'no victory banner in the Timberline (banner ' + s.banner + ')'); log.clear = { tick: s.tick, how };
    // 5. back south into a Hollow at peace, and north again into a Timberline at peace
    await p.eval(WALK_JS([[400, 340]], [0, 1])); s = await run(p, 60, (q) => q.scene === 'hollow', 'the way back never opened');
    const Hh = await p.eval(`(()=>{const m=__game.scene.sim; return {alive:m.alive, canLeave:m.canLeave, crew:m.crewDue.length, lesson:!!__game.scene.lesson}})()`); log.back = { hero: s.hero, ...Hh };
    if (Hh.alive || !Hh.canLeave || Hh.crew || Hh.lesson) throw new Error('the Hollow he walked back into is not at peace: ' + J(Hh));
    await p.eval(WALK_JS([], [0, -1])); s = await run(p, 20, (q) => q.scene === 'timberline', 'he could not walk north again');
    await p.eval('__game.step(5)'); const T3 = await p.eval(`(()=>{const m=__game.scene.sim; return {alive:m.alive, canLeave:m.canLeave, fight:m.fight.on}})()`); log.again = T3;
    if (T3.alive || T3.fight || !T3.canLeave) throw new Error('the won Timberline was not at peace when he came back: ' + J(T3));
    // 6. the gate north-east leads nowhere yet, and says so
    const g = await p.eval(`(()=>{const X=__game.scene.room.exits.find((e)=>e.to==='yard'); return [X.x+X.w/2, X.y+X.h/2]})()`);
    await p.eval(WALK_JS([[g[0] - 60, g[1]], [g[0], g[1]]], [0, 0])); s = await run(p, 80, (q) => q.banner === 'THE YARD GATE IS BARRED' || q.scene !== 'timberline', 'he never reached the yard gate'); log.gate = { hero: s.hero, banner: s.banner };
    if (s.scene !== 'timberline') throw new Error('the yard gate led to ' + s.scene);
    const bad = [...p.errors, ...p.warnings, ...((await p.eval('window.__errors || []').catch(() => [])) || [])]; if (bad.length) throw new Error('console: ' + bad.slice(0, 3).join(' | '));
    return { ok: true, log };
  } catch (e) { return { ok: false, why: e.message, log }; }
  finally { await h.close(); }
}

const CMDS = { boot, capture, determinism, perf, loop, travel };
if (!CMDS[cmd]) { console.error('commands: ' + Object.keys(CMDS).join(', ')); process.exit(2); }
try { await CMDS[cmd](); } catch (e) { console.error('ERROR ' + (e.stack || e.message)); process.exitCode = 2; }
