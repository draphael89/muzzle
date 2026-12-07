// The app: canvas, renderer, input, camera, audio, the 60 Hz loop and the scene. URL: ?seed=7&paused=1&scene=hollow|lab&stress=1&mute=1
// The game opens in the Briar Hollow. The lab (?scene=lab) is the renderer's grey-box yard, kept for its tests.
import { createRenderer } from '../render/index.js';
import { createInput } from './input.js';
import { createCamera } from './camera.js';
import { createLoop } from './loop.js';
import { createDraw } from './draw.js';
import { createLab } from './lab.js';
import { createHollow } from '../play/hollow.js';
import { createAudio } from '../audio/index.js';
import { installDebug } from './debug.js';

const SCENES = { lab: (o) => createLab(o), hollow: (o) => createHollow(o) };

export function boot(canvas, q, errors) {
  const seed = (Number(q.get('seed')) | 0) || 1, paused = q.get('paused') === '1', stress = q.get('stress') === '1', first = q.get('scene') || 'hollow', mute = q.get('mute') === '1';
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
    },
    draw(alpha) { const S = app.scene, h = S.hero; her.x = h.px + (h.x - h.px) * alpha; her.y = h.py + (h.y - h.py) * alpha; S.cam = app.cam.at(alpha, 1, her); D.draw(S, alpha); if (S.sim) audio.frame(S.sim, S.sim.player); if (!marks.frame) marks.frame = performance.now(); },
  };
  const cast = q.get('cast'); // ?cast=bulwark,intern,intern,bailiff: the Authority's ranks to meet, by name
  app.goto(first, cast ? { cast: cast.split(',').filter(Boolean), lesson: false } : {}); marks.scene = performance.now();
  const loop = createLoop({ step: app.step, draw: app.draw, frameStart: fit, onError: (e) => { console.error('loop stopped: ' + (e && e.stack || e)); } });
  loop.paused = paused;
  const dbg = installDebug({ app, R, loop, input, errors });
  dbg.boot = marks;
  window.__game = dbg;
  loop.start();
  return { app, R, loop, input, D };
}
