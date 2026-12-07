// Banners: the few full stops the game makes. A title in the pixel font over a soot band, and prompt rows of keys under it (src/ui/prompt.js).
// DOM-free; drawn into the shell's ui overlay (screen px, unlit). Paper and blaze on soot, as the prompts are: never danger, never gold.
//   banner(ui, 'PAUSED', [[['key', 'ESC'], ['word', 'RESUME']], ...], tick)
//   outcomeOf(sim, memo) -> 'down' | 'stands' | ''   which outcome banner the sim asks for now (memo: { x, y, on } kept by the caller)
import { label, labelWidth, row } from './prompt.js';

const ROW_H = 16, TITLE_H = 12;

export function banner(ui, title, rows, tick = 0) {
  const w = ui.w, h = ui.h, bh = TITLE_H + 10 + rows.length * ROW_H, y0 = Math.round(h * 0.38 - bh / 2);
  ui.set('soot', 0).rect(0, y0, w, bh); ui.set('soot', 2).hline(0, w - 1, y0).hline(0, w - 1, y0 + bh - 1);
  label(ui, title, Math.round((w - labelWidth(title)) / 2), y0 + 5, ['blaze', 7]);
  for (let i = 0; i < rows.length; i++) row(ui, rows[i], Math.round(w / 2), y0 + TITLE_H + 6 + i * ROW_H, false);
  return y0;
}

export const DOWN_AFTER = 60; // ticks of his death clip before BRAM IS DOWN (the clip is 44 ticks; a breath more)
const WALK_OFF = 40; // px from where the victory banner first showed at which it goes

/** the outcome banner the sim asks for. The victory banner waits for the last-kill freeze and slow motion, and goes once he walks off */
export function outcomeOf(sim, memo) {
  if (!sim) return '';
  const p = sim.player;
  if (sim.over === 'dead' || p.dead) return p.dead && p.t >= DOWN_AFTER ? 'down' : '';
  if (sim.over !== 'clear' || sim.fx.freeze > 0 || sim.fx.slow.t > 0 || sim.tick <= sim.clearTick) { memo.on = false; memo.gone = false; return ''; }
  if (memo.gone) return '';
  if (!memo.on) { memo.on = true; memo.x = p.x; memo.y = p.y; }
  const dx = p.x - memo.x, dy = p.y - memo.y; if (dx * dx + dy * dy > WALK_OFF * WALK_OFF) { memo.gone = true; return ''; }
  return 'stands';
}
