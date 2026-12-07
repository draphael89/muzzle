// The app: canvas, renderer, input, camera, audio, the 60 Hz loop and the scene. URL: ?seed=7&paused=1&scene=hollow|lab&stress=1&mute=1
//   &fight=1 (the Hollow with the notice already torn, as a retry starts it)   &cast=bulwark,intern (those kinds at once, a lethal room)
// The game opens in the Briar Hollow. The lab (?scene=lab) is the renderer's grey-box yard, kept for its tests.
//
// The player's keys that are not the game's live here, read in the frame path (a paused loop runs no steps, so a key read inside a step
// could never unpause it): Esc or P pauses and resumes, R starts the fight again (from the pause banner or either outcome banner), M
// mutes. The page losing focus or being hidden pauses. Paused, the picture holds, the sound is quiet and the banner says so.
// Two holds stop the loop: the player's (with its banner) and the tools' (?paused=1, __game.pause(); no banner, nothing drawn over the frame).
import { createRenderer } from '../render/index.js';
import { createInput } from './input.js';
import { createCamera } from './camera.js';
import { createLoop } from './loop.js';
import { createDraw } from './draw.js';
import { createLab } from './lab.js';
import { createHollow } from '../play/hollow.js';
import { createTimberline } from '../play/timberline.js';
import { createAudio } from '../audio/index.js';
import { installDebug } from './debug.js';
import { banner, outcomeOf } from '../ui/banner.js';

const SCENES = { lab: (o) => createLab(o), hollow: (o) => createHollow(o), timberline: (o) => createTimberline(o) };
const BARRED = 'THE YARD GATE IS BARRED'; // the Timberline's north-east gate: the Authority's yard is not built

export function boot(canvas, q, errors) {
  const seed = (Number(q.get('seed')) | 0) || 1, paused = q.get('paused') === '1', stress = q.get('stress') === '1', first = q.get('scene') || 'hollow', mute = q.get('mute') === '1', fight = q.get('fight') === '1';
  const marks = { boot: performance.now(), scene: 0, frame: 0 }; // ms since the page began to load: module graph in, room built and painted, first frame drawn
  const R = createRenderer(canvas), input = createInput(), D = createDraw(R);
  input.attach(window, canvas);
  const audio = createAudio({ seed, mute }), wake = () => audio.unlock(); // sound may only start inside a gesture: every key and click asks
  window.addEventListener('keydown', wake); canvas.addEventListener('pointerdown', wake);
  const fit = () => { const k = window.devicePixelRatio || 1, w = Math.max(1, Math.floor(canvas.clientWidth * k)), h = Math.max(1, Math.floor(canvas.clientHeight * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  fit(); window.addEventListener('resize', fit);
  const her = { x: 0, y: 0 }, I = { mx: 0, my: 0, ax: 0, ay: 0, fire: false, swing: false, roll: false, shove: false, interact: false, fireHeld: false, swingHeld: false, take: (a) => input.take(a) }, aim = { x: 0, y: 0 }, AIM = { x: 0, y: 0 }, toWorld = (x, y) => R.toWorld(x, y, app.cam.still, aim);
  const app = {
    seed, sceneName: first, scene: null, cam: createCamera(seed), mute, audio, D, I, // D: the scene drawer (D.onUi hook), I: the last step's sim input
    goto(name, o = {}) {
      const make = SCENES[name]; if (!make) throw new Error('unknown scene ' + name + ' (scenes: ' + Object.keys(SCENES).join(', ') + ')');
      app.sceneName = name; app.scene = make({ seed, stress, audio, ...o }); app.cam = createCamera(seed); const v = R.size, S = app.scene; app.cam.bounds(S.room.w, S.room.h, v.w, v.h); app.cam.snap(S.hero.x, S.hero.y); S.cam = app.cam.at(1);
    },
    step() {
      const S = app.scene, v = R.size; app.cam.bounds(S.room.w, S.room.h, v.w, v.h);
      const s = input.sim(toWorld, S.hero.x, S.hero.y - 18); I.mx = s.mx; I.my = s.my; I.ax = s.ax; I.ay = s.ay;
      I.fire = s.fire; I.swing = s.swing; I.roll = s.roll; I.shove = s.shove; I.interact = s.interact; I.fireHeld = s.fireHeld; I.swingHeld = s.swingHeld;
      I.pointer = input.mouse.inside || s.ax !== S.hero.x || s.ay !== S.hero.y - 18; // false: nothing points anywhere (keys only), the scene aims along the walk
      S.step(I, v); input.tick(); AIM.x = I.ax; AIM.y = I.ay; app.cam.step(S.hero, I.pointer ? AIM : null, S.shake || null, false, S.hero); // aim look-ahead 28 px (addendum 3.2); with no pointer the aim is the body, so no look
      /* last in the step (the scene changes under it): a won room is remembered, and his feet in an open exit that leads to a room that exists take him there */
      if (S.sim) { if (S.sim.over === 'clear') app.world.cleared[app.sceneName] = true; const ev = S.sim.events; for (let i = 0; i < ev.length; i++) if (ev[i].type === 'exit' && SCENES[ev[i].k]) { app.travel(ev[i].k); break; } }
    },
    /** through an exit: the next room, at peace if it is already won, its fight on if not. Held keys carry over (he walks in) */
    travel(to) {
      const from = app.sceneName; if (to === 'hollow') app.world.cleared.hollow = true; // the only way back into the Hollow is its opened barricade
      const won = !!app.world.cleared[to]; app.goto(to, { from, cleared: won, fight: !won }); app.outcome.on = app.outcome.gone = false;
    },
    draw(alpha) { const S = app.scene, h = S.hero; her.x = h.px + (h.x - h.px) * alpha; her.y = h.py + (h.y - h.py) * alpha; S.cam = app.cam.at(alpha, 1, her); D.draw(S, alpha); if (S.sim) audio.frame(S.sim, S.sim.player); if (!marks.frame) marks.frame = performance.now(); },
    // --- the player's holds and keys ---
    hold: { tool: paused, player: false }, muted: mute, banner: '', outcome: { on: false, gone: false, x: 0, y: 0 },
    world: { cleared: {} }, // which rooms are won: a won room is entered at peace, its crew gone and its ways out open (R in it fights it again)
    /** who: 'player' (with the banner) | 'tool' (silent). Either one stops the loop */
    setHold(who, on) { app.hold[who] = !!on; loop.paused = app.hold.tool || app.hold.player; audio.mute(app.muted || app.hold.player); },
    setMute(on) { app.muted = !!on; audio.mute(app.muted || app.hold.player); },
    /** the fight of the room he is in, again, on the same seed (in the Hollow: the notice already torn, exactly a fresh load of ?seed=N&fight=1) */
    retry() { const name = app.scene && app.scene.sim ? app.sceneName : 'hollow'; input.clear(); app.world.cleared[name] = false; app.goto(name, { fight: true }); app.outcome.on = app.outcome.gone = false; app.setHold('player', false); },
    /** once per frame, paused or not, before any step: the keys that are not the game's */
    frame() {
      const S = app.scene, game = !!(S && S.sim), out = game && S.banners !== false ? outcomeOf(S.sim, app.outcome) : '';
      if (input.take('pause') && game) app.setHold('player', !app.hold.player);
      if (input.take('mute')) app.setMute(!app.muted);
      if (input.take('retry') && game && (app.hold.player || out)) { app.retry(); return; }
      const X = game && S.sim.exitIn >= 0 ? S.room.exits[S.sim.exitIn] : null; // his feet in an open exit that leads nowhere yet: the gate says so
      app.banner = app.hold.player ? 'PAUSED' : out === 'down' ? 'BRAM IS DOWN' : out === 'stands' ? (S.winText || 'THE HOLLOW STANDS') : X && !SCENES[X.to] ? BARRED : '';
      app.won = out === 'stands';
    },
    /** drawn over the HUD (draw.js onShell): the pause banner, the outcome banners. Never under the tools' hold alone */
    shellUi(ui) {
      if (!app.banner) return;
      if (app.banner === 'PAUSED') banner(ui, 'PAUSED', [[['key', 'ESC'], ['word', 'RESUME']], [['key', 'R'], ['word', 'START AGAIN']], [['key', 'M'], ['word', app.muted ? 'SOUND OFF' : 'SOUND ON']]]);
      else if (app.banner === BARRED) banner(ui, BARRED, [[['word', 'THE ROAD ON IS STILL TO COME']]]);
      else if (app.won && app.scene.winHint) banner(ui, app.banner, [[['word', app.scene.winHint]], [['key', 'R'], ['word', 'AGAIN']]]);
      else banner(ui, app.banner, [[['key', 'R'], ['word', 'AGAIN']]]);
    },
  };
  const cast = q.get('cast'); // ?cast=bulwark,intern,intern,bailiff: the Authority's ranks to meet, by name (a lethal room, no lesson)
  app.goto(first, first === 'hollow' && fight ? { fight: true } : cast ? { cast: cast.split(',').filter(Boolean) } : {}); marks.scene = performance.now();
  const loop = createLoop({ step: () => app.step(), draw: (a) => app.draw(a), frameStart: () => { fit(); app.frame(); }, onError: (e) => { console.error('loop stopped: ' + (e && e.stack || e)); } });
  loop.paused = paused; D.onShell = (ui) => app.shellUi(ui);
  const away = () => { if (app.scene && app.scene.sim && !app.hold.tool) { app.setHold('player', true); app.frame(); } }; // a hidden or unfocused page pauses (tools' holds aside)
  window.addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  const dbg = installDebug({ app, R, loop, input, errors });
  dbg.boot = marks;
  window.__game = dbg;
  loop.start();
  return { app, R, loop, input, D };
}
