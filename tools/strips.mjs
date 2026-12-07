// Tick strips from a lossless clip (tools/clip.mjs --lossless 1): each named moment as a grid of frames cropped round the action, x3.
//   node tools/strips.mjs <clip.mp4> <clip.json> <outdir> [moments.json = tools/feel-moments.json] [--blind a]
// A moment: { name, type, tick, offs: [..], w = 150, h = 100, cols = 6, on? }. The anchor is the frame on which the event `type` of sim tick
// `tick` was drawn; a cell labelled t+3 is three drawn frames (50 ms) later. on: 'event' centres the crop on the event, else between it and
// Bram. Exits 1 when an event is not on its tick: the sim has changed and the moments need finding again (see the clip's .json).
// --blind a labels every cell 'a t+3' and nothing else, for an unlabelled comparison.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const argv = process.argv.slice(2), bi = argv.indexOf('--blind'), BLIND = bi >= 0 ? argv.splice(bi, 2)[1] : '';
const here = path.dirname(new URL(import.meta.url).pathname), [clip, logf, outdir, specf = path.join(here, 'feel-moments.json')] = argv;
if (!outdir) { console.error('usage: node tools/strips.mjs <clip.mp4> <clip.json> <outdir> [moments.json] [--blind a]'); process.exit(2); }
const { encodePng } = await import(pathToFileURL(path.join(here, '../src/art/tools/png.mjs')).href);
const L = JSON.parse(fs.readFileSync(logf)), spec = JSON.parse(fs.readFileSync(specf)), W = 480, H = 270, K = 3;
const FONT = { c: ['000', '011', '100', '100', '011'], 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'], 3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'], 6: ['011', '100', '110', '101', '010'], 7: ['111', '001', '010', '010', '010'], 8: ['010', '101', '010', '101', '010'], 9: ['010', '101', '011', '001', '110'], a: ['000', '011', '101', '101', '011'], b: ['100', '110', '101', '101', '110'], '+': ['000', '010', '111', '010', '000'], '-': ['000', '000', '111', '000', '000'], t: ['010', '111', '010', '010', '011'], ' ': ['000', '000', '000', '000', '000'] };
const frame = (n) => execFileSync('ffmpeg', ['-loglevel', 'error', '-i', clip, '-vf', `select=eq(n\\,${n})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
fs.mkdirSync(outdir, { recursive: true });
for (const m of spec) {
  // the anchor is the frame the event was drawn on (found by the event's sim tick and type); cells are frames at offsets from it
  const ev = L.ev.find((e) => e[5] === m.tick && e[1] === m.type); if (!ev) { console.log(m.name, 'NO EVENT', m.type, 'at tick', m.tick); process.exitCode = 1; continue; }
  const f0 = ev[0], cols = m.cols || 6, rows = Math.ceil(m.offs.length / cols), cw = m.w || 150, ch = m.h || 100, LAB = 9, GAP = 2, b = L.bram[f0];
  const cx = m.on === 'event' ? ev[3] : (b[0] + ev[3]) / 2, cy = m.on === 'event' ? ev[4] : (b[1] - 10 + ev[4]) / 2;
  const x0 = Math.max(0, Math.min(W - cw, Math.round(cx - cw / 2))), y0 = Math.max(0, Math.min(H - ch, Math.round(cy - ch / 2)));
  const OW = (cols * (cw + GAP) + GAP) * K, OH = (rows * (ch + LAB + GAP) + GAP) * K, o = new Uint8Array(OW * OH * 4);
  for (let i = 0; i < OW * OH; i++) { o[i * 4] = 18; o[i * 4 + 1] = 16; o[i * 4 + 2] = 24; o[i * 4 + 3] = 255; }
  const put = (x, y, c) => { for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const d = ((y * K + j) * OW + x * K + i) * 4; o[d] = c[0]; o[d + 1] = c[1]; o[d + 2] = c[2]; } };
  m.offs.forEach((off, n) => {
    const f = frame(f0 + off), gx = GAP + (n % cols) * (cw + GAP), gy = GAP + Math.floor(n / cols) * (ch + LAB + GAP);
    const lab = (BLIND ? BLIND + ' ' : '') + (off === 0 ? 't' : off > 0 ? 't+' + off : 't-' + -off);
    [...lab].forEach((chr, k) => (FONT[chr] || FONT[' ']).forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') put(gx + 1 + k * 4 + i, gy + 2 + j, off === 0 ? [255, 220, 90] : [232, 226, 200]); })));
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const s = ((y0 + y) * W + x0 + x) * 3; put(gx + x, gy + LAB + y, [f[s], f[s + 1], f[s + 2]]); }
  });
  fs.writeFileSync(path.join(outdir, m.name + '.png'), encodePng(OW, OH, o)); console.log(m.name, OW, OH, 'frame', f0, 'crop', x0, y0);
}
