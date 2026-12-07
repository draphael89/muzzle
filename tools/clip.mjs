// A clip of a real fight: a seeded bot plays the Briar Hollow through the real input, every tick is drawn by the real renderer and piped
// to ffmpeg, so hit-stop, shake and slow motion play at their true length. Beside the clip: a log of what happened on which tick.
//   node tools/clip.mjs <out.mp4> [--seed 3] [--ticks 720] [--skip 0] [--scale 3] [--foes 2] [--cast bulwark,intern,bailiff] [--bot circuit] [--rate 60] [--keep 0] [--lossless 1] [--flash 0.9]
//   --rate 20 writes the same ticks at a third of the speed; --keep n respawns the cast in turn so n foes always stand (a fight that lasts the clip);
//   --scene timberline plays the second room against its own crew (no --foes, --cast or --keep there);
//   --flash 0.9 shows struck enemies in two tones for the clip (fx.flashTone; 1 = one flat white shape);
//   --lossless 1 writes exact pixels (x264 RGB, crf 0) at 1x so single ticks can be cut out again (see the .json for which frame an event fell on)
// Writes <out>.mp4 and <out>.json: ev [[frame, type, k, screen x, screen y, sim tick]], and per frame: shake px, freeze left, cam, bram [x, y, hp], tick.
// Frame n of the file (0-based, after --skip) is entry n of every per-frame list.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { launch } from './headless.mjs';

const flag = {}, pos = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith('--')) flag[a.slice(2)] = process.argv[++i]; else pos.push(a); }
const out = pos[0]; if (!out) { console.error('usage: node tools/clip.mjs <out.mp4> [--seed 3] [--ticks 720] [--skip 0] [--scale 3] [--foes 2] [--cast a,b] [--bot circuit] [--rate 60]'); process.exit(2); }
const SEED = +(flag.seed || 3), TICKS = +(flag.ticks || 720), SKIP = +(flag.skip || 0), K = +(flag.scale || 3), FOES = +(flag.foes === undefined ? 2 : flag.foes), CAST = flag.cast ? flag.cast.split(',') : null, BOT = flag.bot || 'circuit', SCENE = flag.scene || 'hollow', RATE = +(flag.rate || 60), KEEP = +(flag.keep || 0), LOSSLESS = flag.lossless === '1';

const SETUP = async (o) => {
  const { BOTS, makeHuman } = await import('/tools/bots/index.mjs'); const { Rng } = await import('/src/core/rng.js');
  const G = window.__game; if (o.scene === 'timberline') G.goto('timberline', {}); else G.goto('hollow', { foes: 0, lesson: false }); // the Timberline: its own crew of five at work, no cast
  const S = G.scene, sim = S.sim, seed = G.app.seed, r = new Rng(seed, 'gate');
  if (o.flash && S.fx) S.fx.flashTone = o.flash;
  const spots = r.shuffle([[352, 244], [430, 246], [450, 290], [396, 232], [330, 286], [404, 322], [468, 250], [310, 250]]);
  const kinds = []; for (let i = 0; i < o.foes; i++) kinds.push('surveyor'); if (o.cast) kinds.push(...o.cast);
  if (o.scene !== 'timberline') kinds.forEach((k, i) => { const [x, y] = spots[i % spots.length]; sim.spawn(k, x + r.int(-6, 6), y + r.int(-6, 6)); });
  const H = makeHuman(seed, { name: o.bot }), st = { side: r.chance(0.5) ? 1 : -1, plan: {}, tried: {}, attempts: 0 }, bot = BOTS[o.bot];
  S.auto = (s) => bot(s, H, st);
  window.__clip = { ev: [], shake: [], freeze: [], cam: [], bram: [], tick: [], held: false, kinds, next: 0, keep: o.keep, spots };
  return { w: G.R.size.w, h: G.R.size.h };
};
const TICK = (draw) => {
  const G = window.__game, S = G.scene, sim = S.sim, C = window.__clip, p = sim.player;
  if (C.keep) { let n = 0; for (const e of sim.enemies) if (e.alive && e.kind !== 'dummy' && e.state !== 'die') n++;
    if (n < C.keep && sim.tick % 20 === 0) { const k = C.kinds[C.next++ % C.kinds.length]; let best = null, bd = -1; for (const q of C.spots) { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d > bd && d < 200) { bd = d; best = q; } } if (!best) best = C.spots[0]; sim.spawn(k, best[0], best[1]); } }
  G.step(1);
  const f = C.shake.length; // the frame this step draws (0-based in the file). A world freeze holds sim.tick, so moments are found by frame, never by tick
  if (!(sim.fx.freeze > 0 && C.held)) for (const e of sim.events) C.ev.push([f, e.type, e.k === undefined || e.k === null ? '' : String(e.k), Math.round(e.x - S.cam.x), Math.round(e.y - S.cam.y), sim.tick]);
  C.held = sim.fx.freeze > 0; C.tick.push(sim.tick);
  C.bram.push([Math.round(p.x - S.cam.x), Math.round(p.y - S.cam.y), p.hp]);
  C.shake.push(Math.round(Math.hypot(S.shake.kickX || 0, S.shake.kickY || 0) * 10) / 10); C.freeze.push(sim.fx.freeze); C.cam.push([Math.round(S.cam.x), Math.round(S.cam.y)]);
  return draw ? G.pixels('final').b64 : (sim.over || '');
};

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const h = await launch(); let ff = null, code = 0;
try {
  const p = await h.open(`/index.html?seed=${SEED}&paused=1&scene=hollow&mute=1`);
  await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
  const v = await p.eval(`(${SETUP.toString()})(${JSON.stringify({ foes: FOES, cast: CAST, bot: BOT, keep: SCENE === 'timberline' ? 0 : KEEP, flash: +(flag.flash || 0), scene: SCENE })})`);
  const enc = LOSSLESS ? ['-c:v', 'libx264rgb', '-preset', 'veryfast', '-crf', '0', '-pix_fmt', 'rgb24'] : ['-vf', `scale=${v.w * K}:${v.h * K}:flags=neighbor`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${v.w}x${v.h}`, '-r', String(RATE), '-i', '-', ...enc, out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res) => ff.on('close', res));
  for (let t = 0; t < SKIP + TICKS; t++) {
    const b = await p.eval(`(${TICK.toString()})(${t >= SKIP})`);
    if (t >= SKIP) { if (!ff.stdin.write(Buffer.from(b, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r)); }
  }
  ff.stdin.end(); code = await done;
  const log = await p.eval('JSON.stringify({ ev: __clip.ev, shake: __clip.shake, freeze: __clip.freeze, cam: __clip.cam, bram: __clip.bram, tick: __clip.tick })'), bad = [...p.errors, ...p.warnings];
  fs.writeFileSync(out.replace(/\.mp4$/, '') + '.json', JSON.stringify({ seed: SEED, skip: SKIP, ticks: TICKS, foes: FOES, cast: CAST, bot: BOT, ...JSON.parse(log) }));
  if (bad.length) { console.log('page errors or warnings:\n  ' + bad.slice(0, 5).join('\n  ')); code = code || 1; }
  await p.close();
} finally { await h.close(); }
console.log(`${out}: ${TICKS} ticks at ${RATE} fps, x${K}${code ? ' (FAILED ' + code + ')' : ''}`);
process.exit(code);
