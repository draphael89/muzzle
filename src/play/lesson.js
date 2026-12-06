// The first minute in the Hollow: no menu and no text box. The wordmark hangs over the yard until Bram does anything; the pitcher
// then lobs gold shots at him and a key lights when it is time to strike; the dummy asks to be shot, then sparked. Each thing is shown
// until it has been done once and never again. The lesson reads the sim and the input; the only thing it does to the sim is switch the
// pitcher (the yard's own toy). Order does not matter: a player who fires first is not made to parry first.
//   const L = createLesson(S);   L.step(I) after each sim step   L.ui(overlay, cam) with the HUD   L.marks: tick each thing was first done
import { createTitle } from '../ui/title.js';
import { row, chevron } from '../ui/prompt.js';

const LEAD = 10; // ticks a person needs between seeing the key light and pressing
const MOVE = [['key', 'W'], ['key', 'A'], ['key', 'S'], ['key', 'D'], ['word', 'MOVE']];
const STRIKE = [['mouse', 'right'], ['or'], ['key', 'K'], ['word', 'STRIKE IT BACK']];
const FIRE = [['mouse', 'left'], ['or'], ['key', 'J'], ['word', 'FIRE']];
const SPARK = [['mouse', 'right'], ['or'], ['key', 'K'], ['word', 'SPARK THE POWDER']];
const ROLL = [['key', 'SPACE'], ['word', 'ROLL'], ['key', 'SHIFT'], ['word', 'SHOVE']];
const SWITCH = [['key', 'E'], ['word', 'PITCHER']];

export function createLesson(S) {
  const sim = S.sim, p = sim.player, title = createTitle();
  // a gold shot this near lights the strike key: the far edge of the parry's reach, plus what the shot flies during the swing's wind-up
  // and a person's reaction (about 70 px with round 2's numbers; the press then works from about 51 px in to 27 px)
  const W = sim.C.hedge_cleaver, sw = W.swings[0], speed = sim.C.pitcher ? sim.C.pitcher.speed : 1.7;
  const CUE = sw.reach + W.parry.reachPad + speed * (sw.wind + sw.active + LEAD), NEAR = Math.max(12, sw.reach + W.parry.reachPad - (W.parry.sweet || 14) - 2);
  const L = { title, marks: { act: -1, parry: -1, fire: -1, powder: -1, spark: -1, free: -1 }, cue: false, orb: null, show: '' };
  const dummyId = () => { for (let i = 0; i < sim.enemies.length; i++) if (sim.enemies[i].alive && sim.enemies[i].kind === 'dummy') return i; return -1; };
  const near = (x, y, r) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < r * r;

  L.step = (I) => {
    const M = L.marks, t = sim.tick;
    if (M.act < 0 && (I.mx || I.my || I.fire || I.swing || I.roll || I.shove)) { M.act = t; title.go(t); if (sim.pitcher && M.parry < 0) sim.setPitcher(true); }
    for (const e of sim.events) {
      if (e.type === 'parry' && M.parry < 0) { M.parry = t; if (sim.pitcher) sim.setPitcher(false); } // the lesson is learnt: the yard goes quiet until he asks for more
      else if (e.type === 'fire' && M.fire < 0) M.fire = t;
      else if (e.type === 'powder' && M.powder < 0 && e.d > 0) M.powder = t;
      else if (e.type === 'detonate' && M.spark < 0) M.spark = t;
    }
    if (M.free < 0 && M.parry >= 0 && M.spark >= 0) M.free = t;
    if (sim.pitcher && I.interact && (M.parry >= 0 || M.act >= 0) && near(sim.pitcher.x, sim.pitcher.y, 34)) sim.setPitcher(!sim.pitcher.on);
    // the gold shot coming at him, if any, and whether it is time
    L.orb = null; L.cue = false; let best = 1e9;
    for (const s of sim.shots) { if (!s.alive || s.friendly || s.kind !== 'gold') continue; const dx = p.x - s.x, dy = p.y - 10 - s.y, d = Math.sqrt(dx * dx + dy * dy); if (dx * s.vx + dy * s.vy > 0 && d < best) { best = d; L.orb = s; } }
    if (L.orb && best <= CUE && best > NEAR) L.cue = true;
    const di = dummyId(), D = di >= 0 ? sim.enemies[di] : null;
    L.show = M.act < 0 ? (t > 40 ? 'move' : '') : M.parry < 0 && L.orb ? 'strike' : M.powder < 0 && D ? 'fire' : M.spark < 0 && D && D.powder > 0 ? 'spark' : M.free >= 0 && t - M.free < 420 ? 'roll' : sim.pitcher && near(sim.pitcher.x, sim.pitcher.y, 34) && M.act >= 0 ? 'switch' : '';
    L.target = (L.show === 'fire' || L.show === 'spark') && D ? D : null;
  };

  /** prompts and the wordmark, in screen pixels. cam = the view's top-left in the room */
  L.ui = (ui, cam) => {
    const t = sim.tick, vw = ui.w, vh = ui.h; title.draw(ui, t, vw, Math.max(14, Math.round(vh * 0.12)));
    if (!L.show || p.dead) return;
    const bx = Math.round(p.x - cam.x), by = Math.round(p.y - cam.y), above = by - 56, y = above < 30 ? by + 10 : above, cx = Math.max(60, Math.min(vw - 60, bx));
    if (L.show === 'move') row(ui, MOVE, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'strike') row(ui, STRIKE, cx, y, L.cue && ((t >> 1) & 1) === 0 ? true : L.cue);
    else if (L.show === 'fire') row(ui, FIRE, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'spark') row(ui, SPARK, cx, y, ((t >> 4) & 3) === 0);
    else if (L.show === 'roll') row(ui, ROLL, cx, y, false);
    else if (L.show === 'switch') row(ui, SWITCH, Math.max(40, Math.min(vw - 40, Math.round(sim.pitcher.x - cam.x))), Math.round(sim.pitcher.y - cam.y) - 46, false);
    if (L.target) chevron(ui, Math.round(L.target.x - cam.x), Math.round(L.target.y - cam.y) - 44, t);
  };
  return L;
}
