// Smoke test of the glue between the sim and the shell, without a renderer: a scripted fight in the Hollow, every actor's drawing asked for
// on every tick. Fails on a clip or cel the art does not have, a stand-in box, a Buf without a class table, or a class a body may not have.
//   node tools/smoke-play.mjs [--ticks 2400] [--seed 7] [--plant-hold]   (--plant-hold must make it fail)
import { hollow } from '../src/world/rooms/hollow.js';
import { createGame } from '../src/play/game.js';
import { ART, celAt, clipTicks } from '../src/play/actors.js';
import { frameOf, isStandin } from '../src/shell/registry.js';
import { CLASS } from '../src/art/parts.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : Number(process.argv[i + 1]); };
const TICKS = arg('ticks', 2400), seed = arg('seed', 7);
const fails = [], fail = (m) => { if (fails.length < 40 && !fails.includes(m)) fails.push(m); };

// 1. the fixed clips: the art's holds must add up to the sim's ticks
const room = hollow(), S = createGame({ seed, room, painted: null, foes: 2 }), C = S.sim.C;
const H = C.hedge_cleaver.swings, want = [
  ['bram', 'roll', C.bram.roll.ticks], ['bram', 'shove', C.bram.shove.ticks],
  ['bram', 'swing1', H[0].wind + H[0].active + H[0].recover], ['bram', 'swing2', H[1].wind + H[1].active + H[1].recover], ['bram', 'swing3', H[2].wind + H[2].active + H[2].recover],
  ['surveyor', 'plant', C.surveyor.plant], ['surveyor', 'aim', C.surveyor.aim], ['surveyor', 'rest', C.surveyor.rest],
];
for (const [kind, clip, ticks] of want) { const n = clipTicks(kind, clip); if (n !== ticks) fail(`${kind}.${clip}: the art holds ${n} ticks, the sim runs ${ticks}`); }
// the animals: the art's holds are the sim's CLIPS, cel for cel (the tables in docs/design/combat.md are frozen; a drift here is a drawing shown on the wrong tick)
if (process.argv.includes('--plant-hold')) ART.bailiff.clips.fire.cels[1].hold = 6; // the planted fault: the Bailiff's recoil as the spec once misprinted it
for (const kind of ['bulwark', 'intern', 'bailiff']) {
  const { CLIPS } = await import(`../src/content/enemies/${kind}.js`), art = ART[kind].clips;
  for (const [clip, holds] of Object.entries(CLIPS)) {
    if (!art[clip]) { fail(`${kind}.${clip}: the sim runs it, the art has no such clip`); continue; }
    const got = art[clip].cels.map((c) => c.hold); if (got.join() !== holds.join()) fail(`${kind}.${clip}: the art holds ${got.join(',')}, the sim's table says ${holds.join(',')}`);
  }
  for (const clip of Object.keys(art)) if (!CLIPS[clip]) fail(`${kind}.${clip}: drawn, but the sim never names it`);
}
// the swing's drawn hit must fall inside the sim's active ticks: cel 1 opens the smear
for (let k = 0; k < 3; k++) { const c = ART.bram.clips['swing' + (k + 1)], wind = c.cels[0].hold; if (wind !== H[k].wind) fail(`swing${k + 1}: the wind-up cel holds ${wind}, the sim winds ${H[k].wind}`); if (c.cels[1].hold + c.cels[2].hold !== H[k].active) fail(`swing${k + 1}: the two strike cels hold ${c.cels[1].hold + c.cels[2].hold}, the sim is active ${H[k].active}`); }

// 2. a scripted fight
const seen = new Map(), classes = new Map(), kinds = new Set();
const I = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false };
const BODY_OK = { bram: new Set([CLASS.ACTOR, CLASS.METAL, CLASS.UNLIT]), surveyor: new Set([CLASS.ACTOR]), bulwark: new Set([CLASS.ACTOR]), intern: new Set([CLASS.ACTOR]), bailiff: new Set([CLASS.ACTOR]), dummy: new Set([CLASS.ACTOR]), pitcher: new Set([CLASS.DEFAULT]) };
let lcg = seed >>> 0 || 1; const rnd = () => ((lcg = (Math.imul(lcg, 1664525) + 1013904223) >>> 0) / 4294967296);
S.sim.setPitcher(true);
for (let t = 0; t < TICKS; t++) {
  const p = S.sim.player; let target = null, best = 1e9;
  for (const e of S.sim.enemies) if (e.alive && e.kind === 'surveyor' && e.state !== 'die') { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < best) { best = d; target = e; } }
  if (!target) { if (t % 400 === 0) S.spawn('surveyor', p.x + 120, p.y - 30); target = { x: p.x + 40, y: p.y }; best = 40; }
  I.ax = target.x; I.ay = target.y - C.bram.chestLift; const ph = Math.floor(t / 90) % 6;
  I.mx = best > 40 ? Math.sign(target.x - p.x) : ph === 3 ? 1 : 0; I.my = best > 40 ? Math.sign(target.y - p.y) : ph === 4 ? -1 : 0;
  I.swing = t % 21 === 0 && ph !== 5; I.fire = t % 47 === 0; I.roll = t % 131 === 0; I.shove = ph === 5 && t % 90 === 30;
  if (rnd() < 0.02) { I.ax = p.x + (rnd() - 0.5) * 200; I.ay = p.y + (rnd() - 0.5) * 200; }
  S.step(I); S.pose();
  for (const a of S.actors) {
    kinds.add(a.kind);
    if (isStandin(a.kind)) { fail(`${a.kind}: no art module registered`); continue; }
    const clips = ART[a.kind].clips; if (!clips[a.clip]) { fail(`${a.kind}: no clip ${a.clip}`); continue; }
    if (!(a.cel >= 0 && a.cel < clips[a.clip].cels.length)) { fail(`${a.kind}.${a.clip}: cel ${a.cel} of ${clips[a.clip].cels.length}`); continue; }
    let bufs; try { bufs = frameOf(a); } catch (e) { fail(`${a.kind}.${a.clip}[${a.cel}] facing ${a.facing}${a.kind === 'bram' ? ' aim ' + a.aim : ''}: ${e.message}`); continue; }
    const key = a.kind + '.' + a.clip; seen.set(key, (seen.get(key) || 0) + 1);
    for (const b of bufs) {
      if (!b.cls) { fail(`${key}: a Buf without a class table`); continue; }
      let any = false; for (let i = 0; i < b.ramp.length; i++) if (b.ramp[i]) { any = true; const c = b.cls[b.part[i]]; if (!BODY_OK[a.kind].has(c)) fail(`${key}: part ${b.part[i]} has class ${c}`); classes.set(a.kind + ':' + c, 1); }
      if (!any && bufs.length === 1) fail(`${key}[${a.cel}]: an empty drawing`);
    }
  }
}
// 3. coverage: what the fight should have shown
for (const k of ['bram.idle', 'bram.run', 'bram.roll', 'bram.swing1', 'bram.swing2', 'bram.swing3', 'bram.shove', 'surveyor.walk', 'surveyor.plant', 'surveyor.aim', 'surveyor.fire', 'surveyor.rest', 'dummy.idle', 'pitcher.on'])
  if (!seen.has(k)) fail(`never shown in ${TICKS} ticks: ${k}`);
// 3b. the animals: a second scripted fight against a boar, two rats and a hound; every drawing asked for, every fighting clip shown, and a
// body left lying when one dies
{
  const G = createGame({ seed: seed + 1, room: hollow(), painted: null, cast: ['bulwark', 'intern', 'bailiff', 'intern'] }), shown = new Map(); let lying = 0, facings = new Set();
  const J = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false };
  for (let t = 0; t < 2400; t++) {
    const p = G.sim.player; let target = null, best = 1e9;
    // he is kept alive: this script stands in the open and eats hits, and the fight is here for its drawings (it died at tick 1,045 of
    // 2,400 before the feel numbers of juice pass B, at 654 after, with the boar and the hound still standing)
    if (p.hp < 2) p.hp = C.bram.hp;
    for (const e of G.sim.enemies) if (e.alive && e.kind !== 'dummy' && e.state !== 'die') { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < best) { best = d; target = e; } }
    if (!target) { if (t % 300 === 0) { const k = ['bulwark', 'intern', 'bailiff'][(t / 300) % 3]; G.spawn(k, p.x + 110, p.y - 30); } target = { x: p.x + 40, y: p.y }; best = 40; }
    J.ax = target.x; J.ay = target.y - C.bram.chestLift; const hold = t < 420; // he stands off at first, so the tells, the slam, the three shots and the whistle all play out
    J.mx = hold ? 0 : best > 30 ? Math.sign(target.x - p.x) : 0; J.my = hold ? 0 : best > 30 ? Math.sign(target.y - p.y) : 0;
    J.swing = !hold && t % 19 === 0; J.fire = !hold && t % 41 === 0; J.roll = t % 97 === 0; J.shove = !hold && t % 233 === 0;
    G.step(J); G.pose();
    for (const a of G.actors) {
      if (isStandin(a.kind)) { fail(`${a.kind}: no art module registered`); continue; }
      const clips = ART[a.kind].clips; if (!clips[a.clip]) { fail(`${a.kind}: no clip ${a.clip}`); continue; }
      if (!(a.cel >= 0 && a.cel < clips[a.clip].cels.length)) { fail(`${a.kind}.${a.clip}: cel ${a.cel} of ${clips[a.clip].cels.length}`); continue; }
      try { for (const b of frameOf(a)) if (!b.cls) fail(`${a.kind}.${a.clip}: a Buf without a class table`); } catch (e) { fail(`${a.kind}.${a.clip}[${a.cel}] facing ${a.facing}: ${e.message}`); continue; }
      shown.set(a.kind + '.' + a.clip, 1); if (String(a.slot)[0] === 'k') lying++; else if (a.kind === 'bulwark') facings.add(a.facing);
    }
  }
  for (const k of ['bulwark.walk', 'bulwark.plant', 'bulwark.slam', 'bulwark.rest', 'bulwark.die', 'intern.run', 'intern.whistle', 'intern.die', 'bailiff.walk', 'bailiff.whistle', 'bailiff.fire', 'bailiff.rest', 'bailiff.die'])
    if (!shown.has(k)) fail(`the animals' fight never showed ${k}`);
  if (!lying) fail('no body was left lying after an animal died');
  if (facings.size < 2) fail('the boar was only ever drawn from one side');
  console.log(`animals: ${[...shown.keys()].sort().join(' ')}; body-ticks lying ${lying}; kills ${G.sim.stats.kills}, hits taken ${G.sim.stats.hitsTaken}`);
}
// 4. the first minute: the Hollow as the shell will run it (painted room, effects, motes, lesson), played by a script that only does
// what the prompt on screen asks. Every verb must be learnt, the first parry inside 15 s, and nothing may throw on the way.
{
  const { createHollow } = await import('../src/play/hollow.js'); const { Overlay } = await import('../src/fx/overlay.js');
  const H = createHollow({ seed }), L = H.lesson, p = H.sim.player, ui = new Overlay(480, 270), g = new Overlay(484, 274), f = new Overlay(484, 274);
  const I = { mx: 0, my: 0, ax: 400, ay: 200, fire: false, swing: false, roll: false, shove: false, interact: false };
  if (!H.painted.animated.every((r) => r.buf)) fail('hollow: an animated room sprite has no drawing before the first step');
  let cueAge = 0;
  for (let t = 0; t < 1800 && L.marks.free < 0; t++) {
    I.mx = t > 50 && t < 80 ? 1 : 0; I.my = 0; I.swing = I.fire = false;
    /* one press per lit key, a person's reaction after it lights (the lesson's own LEAD of 10 ticks): only the first swing of a string strikes a shot back, so a script that mashed the key would be blocked, as a person who mashed it would be */
    if (L.cue) { cueAge++; if (cueAge === 10) { I.ax = L.orb.x; I.ay = L.orb.y; I.swing = true; } } else cueAge = 0;
    const d = H.sim.enemies.find((e) => e.alive && e.kind === 'dummy');
    if ((L.show === 'fire' || L.show === 'spark') && d) { I.ax = d.x; I.ay = d.y - 14; const dx = d.x - p.x, dy = d.y - p.y, dd = Math.hypot(dx, dy), want = L.show === 'fire' ? 60 : 26; if (dd > want) { I.mx = Math.sign(Math.round((dx / dd) * 2)); I.my = Math.sign(Math.round((dy / dd) * 2)); } else if (t % 24 === 0) { if (L.show === 'fire') I.fire = true; else I.swing = true; } }
    H.step(I); H.pose(); H.cam = { x: Math.max(0, p.x - 240), y: Math.max(0, p.y - 150) }; g.begin(H.cam.x, H.cam.y); f.begin(H.cam.x, H.cam.y); H.paint({ ground: g, fx: f }, 1); ui.begin(0, 0); H.ui(ui);
    for (const a of H.actors) frameOf(a);
  }
  const M = L.marks; for (const k of ['act', 'parry', 'fire', 'powder', 'spark', 'free']) if (M[k] < 0) fail(`first minute: "${k}" never happened (marks ${JSON.stringify(M)})`);
  if (M.parry > 900) fail(`first minute: first parry at tick ${M.parry}, later than 15 s`);
  if (!L.title.done) fail('first minute: the wordmark never left');
  console.log(`first minute: act ${M.act} parry ${M.parry} fire ${M.fire} powder ${M.powder} spark ${M.spark} (ticks), hp ${p.hp}, motes ${H.ambient.alive}`);
}
// 5. the door (the audit plan, P2): the lesson points at the Authority's notice, E tears it, the yard's toys leave, the crew comes in;
// and createHollow's other ways in: { fight: true } (the retry), { cast } (a lethal room, no toys), the tools' { foes: 0, lesson: false }
{
  const { createHollow } = await import('../src/play/hollow.js'); const { Overlay } = await import('../src/fx/overlay.js');
  const H = createHollow({ seed }), L = H.lesson, sim = H.sim, p = sim.player, ui = new Overlay(480, 270), bar = sim.room.props.find((q) => q.type === 'barricade');
  const I = { mx: 0, my: 0, ax: null, ay: null, fire: false, swing: false, roll: false, shove: false, interact: false };
  const tick = (o = {}) => { Object.assign(I, { mx: 0, my: 0, interact: false }, o); H.step(I); H.cam = { x: Math.max(0, p.x - 240), y: Math.max(0, p.y - 150) }; ui.begin(0, 0); H.ui(ui); for (const a of H.actors) frameOf(a); };
  tick(); if (L.door) fail(`door: the tear prompt shows before the lesson is done and far from the barricade (${L.door})`);
  L.marks.free = sim.tick; for (let k = 0; k < 425; k++) tick(); if (L.door !== 'chevron') fail(`door: lesson done, far off: want a chevron, got "${L.door}"`);
  p.x = bar.x; p.y = bar.y + 22; tick(); if (L.door !== 'row') fail(`door: at the barricade: want the [E] TEAR IT DOWN row, got "${L.door}"`);
  tick({ interact: true }); if (!sim.fight.on) fail('door: E at the barricade did not start the fight'); if (L.door) fail('door: the prompt stays after the notice is torn');
  if (H.actors.some((a) => a.kind === 'pitcher' || a.kind === 'dummy')) fail('door: the dummy or the pitcher is still drawn in the fight');
  const lastIn = Math.max(...sim.room.crew.map((c) => c.delay)) + 10; p.x = 280; p.y = 208; for (let k = 0; k < lastIn; k++) tick();
  const crew = sim.enemies.filter((e) => e.alive).map((e) => e.kind).join(); if (crew !== 'bulwark,bailiff,intern,surveyor') fail(`door: the crew in the room after ${lastIn} ticks: ` + crew);
  const F = createHollow({ seed, fight: true }); if (!F.sim.fight.on || F.lesson || !F.banners || F.sim.room.safe) fail('createHollow({ fight }): the notice torn, no lesson, banners, lethal');
  { const d0 = F.sim.room.crew[0].delay; for (let k = 0; k < d0; k++) F.step(I); if (F.sim.alive !== 0) fail(`createHollow({ fight }): one of the crew is in before its delay (${d0})`); F.step(I); if (F.sim.alive !== 1) fail(`createHollow({ fight }): the first of the crew arrives on tick ${d0 + 1}`); }
  const C = createHollow({ seed, cast: ['intern'] }); if (C.sim.room.safe || C.sim.dummy || C.sim.pitcher || C.lesson || C.sim.alive !== 1) fail('createHollow({ cast }): a lethal room with the cast and no toys, no lesson');
  const T = createHollow({ seed, foes: 0, lesson: false }); if (!T.sim.room.safe || !T.sim.dummy || !T.sim.pitcher || T.banners || T.lesson || T.sim.fight.on) fail('createHollow({ foes: 0, lesson: false }): the tools\' yard as it was');
  console.log(`door: chevron, row, torn at tick ${sim.fight.tick}, crew ${crew}`);
}
const st = S.sim.stats;
console.log([...seen].sort().map(([k, n]) => `${k} ${n}`).join('  '));
console.log(`classes: ${[...classes.keys()].sort().join(' ')}   kills ${st.kills} parries ${st.parries} blasts ${st.blasts} hits taken ${st.hitsTaken} hp ${S.sim.player.hp} over ${S.sim.over}`);
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log(`smoke-play ok: ${TICKS} ticks, ${seen.size} clips shown, ${kinds.size} kinds`);
