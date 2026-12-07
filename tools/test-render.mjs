// node tools/test-render.mjs [filter] : the renderer's gate. Real frames on Metal through index.html's window.__game. Exit 1 on any failure.
// Every check that can have one runs a planted fault next to it, and the planted fault must make the check fail ("control").
import fs from 'node:fs';
import path from 'node:path';
import { launch, ROOT } from './headless.mjs';

const only = process.argv[2] || ''; let failed = 0, passed = 0;
const ok = (name, cond, note = '') => { if (cond) passed++; else failed++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${note ? '  ' + note : ''}`); };
const J = JSON.stringify;
async function section(name, fn) { if (only && !name.includes(only)) return; try { await fn(); } catch (e) { ok(name + ' threw', false, (e.stack || e.message).slice(0, 800)); } }

// ---------------------------------------------------------------- static checks (node)
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const files = (d) => fs.readdirSync(path.join(ROOT, d), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => path.join(d, f));
const DOM = /\b(document|window|navigator|localStorage|requestAnimationFrame|HTMLElement)\b/;
const RANDOM = /Math\.random|Date\.now\(|performance\.now\(\)/;
const domFree = (src) => !DOM.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''));
const noRandom = (src) => !/Math\.random/.test(src.replace(/\/\/.*$/gm, ''));
const noClock = (src) => !RANDOM.test(src.replace(/\/\/.*$/gm, ''));

await section('static', async () => {
  for (const f of ['src/fx/overlay.js', 'src/render/grid.js', 'src/render/moods.js', 'src/render/dapple.js', 'src/render/pack.js', 'src/shell/labroom.js', 'src/shell/font.js']) ok(`DOM-free ${f}`, domFree(read(f)));
  ok('DOM-free check: control (a planted `document.body`) fails', !domFree('const x = document.body;'));
  for (const f of [...files('src/render'), ...files('src/shell'), 'src/fx/overlay.js']) ok(`no Math.random ${f}`, noRandom(read(f)));
  ok('no-Math.random check: control fails', !noRandom('let v = Math.random();'));
  for (const f of ['src/shell/lab.js', 'src/shell/labroom.js', 'src/render/grid.js', 'src/render/dapple.js']) ok(`no clock in sim-side code ${f}`, noClock(read(f)));
  ok('no-clock check: control fails', !noClock('const t = performance.now();'));
  const imp = (src) => [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
  const renderImports = files('src/render').flatMap((f) => imp(read(f))).filter((s) => /\/(shell|game|content)\//.test(s));
  ok('src/render imports nothing from shell, game or content', renderImports.length === 0, renderImports.join(' '));
  const { MOODS, MOOD_NAMES, flatMood, mixMood, MOOD_SIZE } = await import(path.join(ROOT, 'src/render/moods.js'));
  const fields = Object.keys(MOODS.noon), complete = (m) => fields.every((k) => k in m);
  for (const n of MOOD_NAMES) ok(`mood ${n} has every field`, complete(MOODS[n]));
  ok('mood completeness: control (a mood without keyShadow) fails', !complete((({ keyShadow, ...r }) => r)(MOODS.noon)));
  const a = flatMood(MOODS.noon), b = flatMood(MOODS.lowsun), out = new Float32Array(MOOD_SIZE);
  ok('mixMood k=0 is a, k=1 is b', mixMood(a, b, 0, out).every((v, i) => v === a[i]) && mixMood(a, b, 1, out).every((v, i) => v === b[i]));
  const { dappleMask } = await import(path.join(ROOT, 'src/render/dapple.js')); const m1 = dappleMask(1), m2 = dappleMask(1), m3 = dappleMask(2); let cover = 0; for (const v of m1.data) if (v) cover++;
  ok('dapple mask is seeded (same seed same bytes, another seed differs)', m1.data.every((v, i) => v === m2.data[i]) && m1.data.some((v, i) => v !== m3.data[i]));
  // shade under a great tree is a dark field with flecks of sun: at full cover the leaves take 80-96% of the ground
  ok('dapple mask at full cover is a field with flecks (80-96% leaf)', cover / m1.data.length > 0.8 && cover / m1.data.length < 0.96, (cover / m1.data.length).toFixed(2));
  // at half cover it opens in drifts (whole regions of clusters drop together), never as a scatter of single clusters
  { let lf = 0, ed = 0; const W = m1.w, sh = (i) => m1.data[i] > 0 && m1.data[i] < 128; for (let i = 0; i < m1.data.length; i++) { if (sh(i)) lf++; if ((i % W) + 1 < W && sh(i) !== sh(i + 1)) ed++; }
    ok('dapple mask at half cover opens in drifts (25-75% leaf, under .12 edges per pixel)', lf / m1.data.length > 0.25 && lf / m1.data.length < 0.75 && ed / m1.data.length < 0.12, `${(lf / m1.data.length).toFixed(2)} leaf, ${(ed / m1.data.length).toFixed(3)} edges/px`); }
  const { makeGrid, setCell, burnState, burnLeft, gone, STATE } = await import(path.join(ROOT, 'src/render/grid.js')); const g = makeGrid(10, 6); g.dirty.x0 = 10; g.dirty.y0 = 6; g.dirty.x1 = -1; g.dirty.y1 = -1; setCell(g, 3, 2, STATE.CUT); setCell(g, 5, 4, STATE.ASH);
  ok('grid dirty rect (inclusive, the sim contract) grows in place to cover what changed', g.dirty.x0 === 3 && g.dirty.y0 === 2 && g.dirty.x1 === 5 && g.dirty.y1 === 4, J(g.dirty));
  ok('burn state round-trips its ticks (2-tick resolution)', burnLeft(burnState(100)) === 100 && gone(burnState(5)) && !gone(STATE.BLOOM));
});

// ---------------------------------------------------------------- browser checks
const h = await launch({ width: 1920, height: 1080, timeout: 120000 });
const open = async (q = '') => { const p = await h.open(`/index.html?seed=7&paused=1&mute=1&scene=lab${q}`); await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)'); return p; };
const gate = async (p) => { const e = await p.eval('__game.R.gl.isContextLost()?0:__game.R.gl.getError()'), pe = [...p.errors, ...p.warnings, ...(await p.eval('__errors'))]; return { pass: e === 0 && pe.length === 0, note: (e ? 'GL ' + e + ' ' : '') + pe.slice(0, 3).join(' | ') }; };
const clean = async (p, name) => { const g = await gate(p); ok(name + ': no GL errors, no console errors or warnings', g.pass, g.note); };
// OKLab L percentiles of the final frame over a world rect
const LUM = `(x0,y0,x1,y1)=>{ const g=__game; g.app.draw(1); const z=g.R.readPixels(), cam=g.scene.cam; /* always a fresh frame: readPixels re-presents the last one */ const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
  const L=(r,gg,b)=>{r=lin(r);gg=lin(gg);b=lin(b);const l=Math.cbrt(.4122214708*r+.5363325363*gg+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*gg+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*gg+.6299787005*b);return .2104542553*l+.793617785*m-.0040720468*s};
  const a=[]; for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const sx=Math.floor(x-cam.x),sy=Math.floor(y-cam.y); if(sx<0||sy<0||sx>=z.w||sy>=z.h)continue; const i=(sy*z.w+sx)*4; a.push(L(z.data[i],z.data[i+1],z.data[i+2]));}
  a.sort((p,q)=>p-q); const q=p=>+a[Math.floor(a.length*p)].toFixed(3); return {p10:q(.1),p50:q(.5),p90:q(.9),n:a.length}; }`;
const region = (p, r) => p.eval(`(${LUM})(${r.join(',')})`);
/* SHADE is the two rows of turf at the foot of the north hedge: its shadow is 0.7 of its height long (moods.js shadowLen), so it ends at row 30 */
const SUN = [400, 145, 520, 172], SHADE = [90, 27, 170, 29];

try {
  console.log(h.renderer);
  await section('frame purity', async () => {
    const p = await open(); await p.eval('__game.step(30)'); const a = await p.eval('__game.hash()');
    ok('same tick, same pixels when drawn again', (await p.eval('__game.hash()')) === a);
    for (const v of ['albedo', 'normals', 'z', 'light', 'shadow']) await p.eval(`__game.capture(${J(v)},{k:1})`); ok('same pixels after drawing other views', (await p.eval('__game.hash()')) === a);
    await p.eval('__game.R.evictAll()'); ok('same pixels after atlas eviction', (await p.eval('__game.hash()')) === a);
    await p.eval('__game.step(1)'); ok('control: the next tick differs (flicker, dapple, fire)', (await p.eval('__game.step(15), __game.hash()')) !== a);
    const q = await open(); await q.eval('__game.step(30)'); ok('same pixels in a fresh page', (await q.eval('__game.hash()')) === a); await clean(q, 'fresh'); await q.close();
    await clean(p, 'purity'); await p.close();
  });

  await section('context loss', async () => {
    const p = await open(); await p.eval('__game.step(10)'); const a = await p.eval('__game.hash()');
    const r = await p.eval(`new Promise((res)=>{const R=__game.R;R.onrestore=()=>res(R.stats.restores);R.lose();const wait=()=>R.lost?(__game.app.draw(1),setTimeout(()=>R.restore(),50)):setTimeout(wait,10);wait();})`);
    ok('lost (frame() survives while lost) and restored', r === 1); ok('same pixels after restore (room, grid, atlas rebuilt)', (await p.eval('__game.hash()')) === a);
    p.errors = p.errors.filter((e) => !/CONTEXT_LOST|context lost/i.test(e)); p.warnings = p.warnings.filter((e) => !/CONTEXT_LOST|context lost|lost/i.test(e)); await clean(p, 'context'); await p.close();
  });

  await section('views', async () => {
    const p = await open(); await p.eval('__game.step(5)'); const views = await p.eval('__game.R.views'), seen = new Map();
    for (const v of views) { const u = await p.eval(`(()=>{__game.R.setView(${J(v)});__game.app.draw(1);const d=__game.R.readPixels().data;__game.R.setView('final');let h=0x811c9dc5;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);return (h>>>0).toString(16)})()`); seen.set(v, u); }
    const named = ['albedo', 'normals', 'z', 'light', 'shadow']; ok('albedo, normals, z, light and shadow views exist', named.every((v) => views.includes(v)));
    const finals = seen.get('final'); ok('each named view differs from the final frame', named.every((v) => seen.get(v) !== finals));
    let threw = false; try { await p.eval(`__game.R.setView('nope')`); } catch { threw = true; } ok('control: an unknown view throws', threw);
    await clean(p, 'views'); await p.close();
  });

  await section('daylight', async () => {
    const p = await open(); await p.eval(`__game.press('up:60')`);
    const sun = await region(p, SUN), shade = await region(p, SHADE);
    ok('noon: sunlit turf p50 in OKLab L .47-.52', sun.p50 >= 0.47 && sun.p50 <= 0.52, J(sun)); ok('noon: shaded turf p50 in .30-.38', shade.p50 >= 0.3 && shade.p50 <= 0.38, J(shade));
    ok('noon: shade is a clear step darker (>= .1 L)', sun.p50 - shade.p50 >= 0.1);
    // every mood keeps a readable shade step. Noon has the hardest sun (>= .1); morning haze, smoke and the low sun have softer keys and
    // brighter skies by design, so their floor is .07: below that the hedge shadows stop reading as shade at 1x
    for (const m of ['morning', 'smoke', 'lowsun']) { await p.eval(`__game.scene.mood=${J(m)}`); const a = await region(p, SUN), b = await region(p, SHADE); ok(`${m}: shade is a step darker (>= .07 L)`, a.p50 - b.p50 >= 0.07, `sun ${a.p50} shade ${b.p50}`); }
    await p.eval(`import('/src/render/moods.js').then(m=>{ __game.scene.mood={...m.MOODS.smoke,keyShadow:0.1}; return 1; })`); { const a = await region(p, SUN), b = await region(p, SHADE); ok('control: a mood with almost no shadow fails the step', !(a.p50 - b.p50 >= 0.07), `sun ${a.p50} shade ${b.p50}`); }
    await p.eval(`__game.scene.mood=null`);
    // control: a mood whose shadows take nothing (keyShadow 0) must fail the shade check
    await p.eval(`import('/src/render/moods.js').then(m=>{ __game.scene.mood={...m.MOODS.noon,keyShadow:0}; return 1; })`);
    const planted = await region(p, SHADE); ok('control: keyShadow 0 puts the shade out of band', !(planted.p50 >= 0.3 && planted.p50 <= 0.38), J(planted));
    await p.eval(`__game.scene.mood=null`);
    // the sun's shadow of the stand-in falls down and to the right of its feet (sun from the upper left)
    const st = await p.eval('__game.state()'), hx = st.hero.x, hy = st.hero.y;
    // measured with the dapple off: the stand-in stands at the edge of the lab's leaf cover, and this is about the sun's shadow alone
    await p.eval(`__game.R.setParam('dapple',0)`);
    const lit = await region(p, [hx - 22, hy + 3, hx - 12, hy + 9]), cast = await region(p, [hx + 10, hy + 10, hx + 16, hy + 16]);
    await p.eval(`__game.R.setParam('dapple',1)`);
    ok('the stand-in casts down-right, long: shadow at (+10..16, +10..16) of its feet, none up-left', cast.p50 < lit.p50 - 0.08, `cast ${cast.p50} lit ${lit.p50}`);
    // shadows are crisp: across the north hedge's shadow edge the step is 1-2 px wide, not a ramp
    const col = await p.eval(`(()=>{const z=__game.R.readPixels(),cam=__game.scene.cam,x=460-Math.floor(cam.x),o=[];for(let y=36;y<62;y++){const i=((y-Math.floor(cam.y))*z.w+x)*4;o.push(z.data[i+1])}return o})()`);
    let big = 0, mid = 0; for (let i = 1; i < col.length; i++) { const d = Math.abs(col[i] - col[i - 1]); if (d > 18) big++; else if (d > 5) mid++; }
    ok('hedge shadow edge is crisp (one big step, no ramp of mid steps)', big >= 1 && mid <= 3, J(col));
    // moods: all four render, all differ, and the cross-fade ends on its target
    const hs = new Set(); for (const m of ['noon', 'morning', 'smoke', 'lowsun']) hs.add(await p.eval(`(__game.scene.mood=${J(m)}, __game.hash())`)); ok('moods noon, morning, smoke, lowsun all differ', hs.size === 4);
    const lowsun = await p.eval(`(__game.scene.mood='lowsun', __game.hash())`), endFade = await p.eval(`(__game.scene.mood={a:'noon',b:'lowsun',k:1}, __game.hash())`); ok('a cross-fade at k=1 is its target', lowsun === endFade);
    await p.eval(`__game.scene.mood=null`); await clean(p, 'daylight'); await p.close();
  });

  await section('dapple', async () => {
    const p = await open(); await p.eval(`__game.press('up:60')`);
    // north third: the shadow view's dapple channel (green: out of the leaves) shows leaf clusters; the south has none
    const D = `(x0,y0,x1,y1)=>{__game.R.setView('shadow');__game.app.draw(1);const z=__game.R.readPixels(),cam=__game.scene.cam;__game.R.setView('final');let n=0,leaf=0,edges=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=((y-Math.floor(cam.y))*z.w+x-Math.floor(cam.x))*4;n++;const l=z.data[i+1]<128;if(l)leaf++;const j=i+4;if(x+1<x1&&(z.data[j+1]<128)!==l)edges++;}return {share:+(leaf/n).toFixed(3),edgesPerLeafPx:+(edges/Math.max(1,leaf)).toFixed(3)}}`;
    const north = await p.eval(`(${D})(300,50,470,95)`), south = await p.eval(`(${D})(300,180,470,240)`);
    ok('dapple over the north third (full cover) is shade with sun flecks: 60-95%', north.share > 0.6 && north.share < 0.95, J(north)); ok('no dapple in the south', south.share === 0, J(south));
    ok('dapple is clusters, not noise (few edges per leaf pixel)', north.edgesPerLeafPx < 0.35, J(north));
    // it drifts by whole pixels on a step: same within an 8-tick step, different a few steps later
    const at = (t) => p.eval(`(()=>{const f=__game.R; __game.scene.t=${t}; __game.app.draw(1); f.setView('shadow'); __game.app.draw(1); const d=f.readPixels().data; f.setView('final'); let h=0; for(let i=1;i<d.length/3;i+=4) h=Math.imul(h^d[i],16777619); return h>>>0;})()`);
    ok('dapple holds still inside a step (t 800 and 803)', (await at(800)) === (await at(803))); ok('control: and moves between steps (t 800 and 840)', (await at(800)) !== (await at(840)));
    // emissive pixels are not darkened: the campfire's flame keeps its brightest value with and without dapple
    // the flame's own pixels are the ones the sun does not touch: equal with the sun out and at noon (dapple off). The brightest of
    // those must be bright (a flame, not ash) and must not change when the dapple comes on. A plain max over the box compared two
    // different pixels whenever a fire-ring stone in sun outshone the flame.
    const grab = `(()=>{__game.app.draw(1);const z=__game.R.readPixels(),cam=__game.scene.cam,o=[];for(let y=62;y<80;y++)for(let x=324;x<336;x++){const i=((y-Math.floor(cam.y))*z.w+x-Math.floor(cam.x))*4;o.push(z.data[i]+z.data[i+1]+z.data[i+2])}return o})()`;
    await p.eval(`__game.R.setParam('dapple',0)`); const noon = await p.eval(grab);
    await p.eval(`import('/src/render/moods.js').then(m=>{ __game.scene.mood={...m.MOODS.noon,key:[0,0,0]}; return 1; })`); const dark = await p.eval(grab); await p.eval(`__game.scene.mood=null`);
    let core = -1; noon.forEach((v, k) => { if (v === dark[k] && (core < 0 || v > noon[core])) core = k; });
    const noD = core < 0 ? 0 : noon[core]; await p.eval(`__game.R.setParam('dapple',1)`); const withD = core < 0 ? -1 : (await p.eval(grab))[core];
    ok('dapple does not darken emissive pixels (the brightest sun-independent flame pixel is bright and equal with and without)', noD > 450 && withD === noD, `${withD} vs ${noD}`);
    await clean(p, 'dapple'); await p.close();
  });

  await section('living floor', async () => {
    const p = await open(); await p.eval(`__game.press('up:60 right:30')`); const s0 = await p.eval('__game.state()');
    const cellHash = `((x,y)=>{__game.app.draw(1);const z=__game.R.readPixels(),cam=__game.scene.cam;let h=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const k=((y+j-Math.floor(cam.y))*z.w+x+i-Math.floor(cam.x))*4;h=Math.imul(h^(z.data[k]|z.data[k+1]<<8|z.data[k+2]<<16),16777619)}return h>>>0})`;
    // pick a grass cell in the north patch, away from the hero
    const cx = 64, cy = 20, idx = cy * 136 + cx, X = cx * 4, Y = cy * 4;
    const before = await p.eval(`${cellHash}(${X},${Y})`);
    await p.eval(`(()=>{const g=__game.scene.grid; g.state[${idx}]=1; return 1})()`); const silent = await p.eval(`${cellHash}(${X},${Y})`);
    ok('a state change outside the dirty rect is not uploaded (dirty rect only)', silent === before);
    await p.eval(`import('/src/render/grid.js').then(m=>{m.markDirty(__game.scene.grid,${cx},${cy});return 1})`); const cut = await p.eval(`${cellHash}(${X},${Y})`);
    ok('CUT shows the cut floor in that cell once marked dirty (a one-cell inclusive rect, x0 == x1, uploads)', cut !== before);
    const d = await p.eval('__game.scene.grid.dirty'); ok('the renderer empties the dirty rect in place after upload (as grid.clean() does)', d.x1 === -1 && d.y1 === -1 && d.x0 === 136, J(d));
    const nb = await p.eval(`${cellHash}(${X + 8},${Y})`); await p.eval(`(()=>{const g=__game.scene.grid; g.state[${idx}]=0; g.dirty.x0=${cx};g.dirty.y0=${cy};g.dirty.x1=${cx};g.dirty.y1=${cy}; return 1})()`);
    ok('back to NONE restores the base floor exactly', (await p.eval(`${cellHash}(${X},${Y})`)) === before); ok('a neighbouring cell never changed', (await p.eval(`${cellHash}(${X + 8},${Y})`)) === nb);
    for (const [name, st] of [['ash', 2], ['bloom', 3], ['burning', 80]]) { await p.eval(`(()=>{const g=__game.scene.grid; g.state[${idx}]=${st}; g.dirty.x0=${cx};g.dirty.y0=${cy};g.dirty.x1=${cx};g.dirty.y1=${cy}; return 1})()`); ok(`${name} changes the cell's floor`, (await p.eval(`${cellHash}(${X},${Y})`)) !== before); }
    // the lab keys: cut, burn, bloom; fringe sprites keyed to gone cells are skipped
    await p.eval(`(()=>{const g=__game.scene.grid; g.state[${idx}]=0; g.dirty.x0=0;g.dirty.y0=0;g.dirty.x1=135;g.dirty.y1=79; return 1})()`);
    const sCut = await p.eval(`__game.press('lab1 .:2')`); ok('key 1 cuts grass near the stand-in', sCut.grid.cut > 0, J(sCut.grid));
    const sk = await p.eval('(__game.app.draw(1), __game.R.stats.skippedCells)'); ok('fringe sprites on cut cells are skipped', sk > 0, 'skipped ' + sk);
    const sBurn = await p.eval(`__game.press('right:20 lab2 .:40')`); ok('key 2 sets grass alight and it spreads', sBurn.grid.burn > 4, J(sBurn.grid));
    const sAsh = await p.eval(`__game.step(1200)`); ok('fire burns out to ash', sAsh.grid.ash > 0 && sAsh.grid.burn === 0, J(sAsh.grid));
    const sRing = await p.eval(`__game.press('lab3 .:30')`); ok('key 3 runs a bloom ring', sRing.ring > 40, 'r ' + sRing.ring); const sB = await p.eval(`__game.step(60)`); ok('the ring leaves bloom behind', sB.grid.bloom > 100, J(sB.grid));
    // no alpha: every final pixel is opaque
    const alpha = await p.eval(`(()=>{const d=__game.R.readPixels().data;for(let i=3;i<d.length;i+=4)if(d[i]!==255)return d[i];return 255})()`); ok('no alpha: every final pixel is opaque', alpha === 255);
    await clean(p, 'living floor'); await p.close();
  });

  await section('overlays', async () => {
    const p = await open(); await p.eval('__game.step(3)');
    // a hostile shot in the fx layer shows its exact ramp colours (unlit) over the world
    const res = await p.eval(`(()=>{ const g=__game, S=g.scene, cam=S.cam; S.shots.push({kind:'t',x:Math.floor(cam.x)+200,y:Math.floor(cam.y)+100,z:0,vx:0,vy:0,friendly:false}); g.app.draw(1);
      const z=g.R.readPixels(); const at=(x,y)=>{const i=(y*z.w+x)*4;return [z.data[i],z.data[i+1],z.data[i+2]]}; const core=at(200,99), rim=at(197,100); S.shots.length=0; g.app.draw(1); const z2=g.R.readPixels(); const i=(99*z2.w+200)*4; return {core, rim, without:[z2.data[i],z2.data[i+1],z2.data[i+2]]}; })()`);
    const pal = await import(path.join(ROOT, 'src/art/palette.js')); const want = pal.rgb('danger', 7), close = (a, b, t = 4) => a.every((v, i) => Math.abs(v - b[i]) <= t);
    // not exact: the core's own bloom lifts it by up to ~10 per channel (measured 255,239,255 against danger 7's 255,231,246). The fx-under-shade
    // section shows the lighting itself never touches it
    ok('a hostile shot core in the fx layer is danger 7 plus at most its own bloom (within 12, unlit, over the world)', close(res.core, want, 12) && res.core.every((v, i) => v >= want[i] - 2), `${J(res.core)} want ${J(want)}`);
    ok('control: without the shot the pixel is something else', !close(res.without, want, 12), J(res.without));
    ok('shot rim is dark (danger 0 region)', res.rim[0] + res.rim[1] + res.rim[2] < res.core[0] + res.core[1] + res.core[2] - 200, J(res.rim));
    await clean(p, 'overlays'); await p.close();
  });

  await section('sprite options', async () => {
    const p = await open(); await p.eval(`__game.press('up:40')`);
    // the hero (actors[0], object id HERO) and a foe (actors[1], the dummy: an ordinary actor id) carry the options; each must change the
    // frame and give back exactly the baseline when cleared
    for (const [ai, who] of [[0, 'hero'], [1, 'foe']]) {
      const H = (expr) => p.eval(`(()=>{const a=__game.scene.actors[${ai}]; ${expr}; return __game.hash()})()`), base = await H('');
      for (const [k, on, off] of [['flash', 1, 0], ['dissolve', 0.5, 0], ['tint', `['gold',5,1]`, null], ['blob', '{rx:7,ry:3}', null], ['cast', false, true]]) {
        const a = await H(`a.${k}=${on}`), b = await H(`a.${k}=${off}`); ok(`sprite option ${k} on the ${who}: changes the frame, clearing it gives the baseline back`, a !== base && b === base, `${a} ${b} base ${base}`);
      }
    }
    // a full flash is the hero's flat blaze 7 (unlit)
    const pal = await import(path.join(ROOT, 'src/art/palette.js')), near = (c, w, t = 3) => c.every((v, i) => Math.abs(v - w[i]) <= t);
    const px = `(()=>{const g=__game,a=g.scene.actors[0]; g.app.draw(1); const z=g.R.readPixels(),cam=g.scene.cam; const sx=Math.round(a.x)-Math.floor(cam.x), sy=Math.round(a.y)-12-Math.floor(cam.y); const i=(sy*z.w+sx)*4; return [z.data[i],z.data[i+1],z.data[i+2]]})()`;
    await p.eval('__game.scene.actors[0].flash=1'); const fl = await p.eval(px); await p.eval('__game.scene.actors[0].flash=0'); const nf = await p.eval(px);
    ok('flash 1 paints the body flat blaze 7', near(fl, pal.rgb('blaze', 7)), `${J(fl)} want ${J(pal.rgb('blaze', 7))}`); ok('control: without flash the body is not blaze 7', !near(nf, pal.rgb('blaze', 7)), J(nf));
    // dissolve survivors are anchored to the world: drawn with the camera 1 px over, the hero's box is the same pixels in room coordinates
    const box = `((dx)=>{const g=__game,S=g.scene,a=S.actors[0]; g.app.draw(1); S.cam={x:Math.floor(S.cam.x)+dx,y:Math.floor(S.cam.y)}; g.app.D.draw(S,1); const z=g.R.readPixels(); let h=0x811c9dc5; for(let y=-30;y<2;y++)for(let x=-10;x<11;x++){const sx=Math.round(a.x)+x-S.cam.x, sy=Math.round(a.y)+y-S.cam.y, i=(sy*z.w+sx)*4; h=Math.imul(h^(z.data[i]|z.data[i+1]<<8|z.data[i+2]<<16),16777619);} return h>>>0})`;
    await p.eval('__game.scene.actors[0].dissolve=0.5'); const d0 = await p.eval(`${box}(0)`), d1 = await p.eval(`${box}(1)`); await p.eval('__game.scene.actors[0].dissolve=0'); const c0 = await p.eval(`${box}(0)`);
    ok('dissolve survivors stay world-anchored when the camera moves 1 px', d0 === d1, `${d0} ${d1}`); ok('control: the dissolved box differs from the whole one', d0 !== c0);
    // see: the ghost outlines the hero only where a prop hides it (the shader drops floor, hedges and actors). Tucked behind the north stump
    // at (232,110) it adds pixels; out in the open it adds none; clearing it gives the frame back
    const ghost = (x, y) => p.eval(`(()=>{const a=__game.scene.actors[0]; a.x=a.px=${x}; a.y=a.py=${y}; const h0=__game.hash(); a.see=true; const h1=__game.hash(), n=__game.R.stats.ghosts; a.see=false; const h2=__game.hash(); return {h0,h1,h2,ghosts:n}})()`);
    const hid = await ghost(232, 104), open_ = await ghost(170, 150);
    ok('see: behind a prop the ghost changes the frame, clearing it gives it back', hid.ghosts === 1 && hid.h1 !== hid.h0 && hid.h2 === hid.h0, J(hid));
    ok('control: in the open the ghost draws nothing', open_.ghosts === 1 && open_.h1 === open_.h0, J(open_));
    await clean(p, 'sprite options'); await p.close();
  });

  await section('ui overlay', async () => {
    const p = await open(); await p.eval('__game.step(3)'); const pal = await import(path.join(ROOT, 'src/art/palette.js')), want = pal.rgb('paper', 7);
    const read = `(()=>{const g=__game; g.app.draw(1); const z=g.R.readPixels(); let n=0; for(let y=10;y<15;y++)for(let x=10;x<13;x++){const i=(y*z.w+x)*4; if(Math.abs(z.data[i]-${want[0]})<=3&&Math.abs(z.data[i+1]-${want[1]})<=3&&Math.abs(z.data[i+2]-${want[2]})<=3)n++;} return n})()`;
    const none = await p.eval(read);
    await p.eval(`import('/src/shell/font.js').then(m=>{ __game.app.D.onUi=(ui)=>{ ui.set('paper',7,0); m.font.draw(ui,'A',10,10); }; return 1; })`); const glyph = await p.eval(read);
    ok('a UI glyph (A, 3x5) reads back in paper 7 at its screen pixels, unlit', glyph >= 10, `lit ${glyph} of 15`); ok('control: without the hook those pixels are not paper 7', none <= 2, `lit ${none}`);
    await p.eval('__game.app.D.onUi=null'); await clean(p, 'ui overlay'); await p.close();
  });

  await section('fx under shade', async () => {
    // a hostile shot inside the dappled hedge shade is the same colour as with shadows and dapple switched off: the fx layer is never lit or shaded
    const p = await open(); await p.eval(`__game.press('up:60')`);
    const shot = `(()=>{const g=__game,S=g.scene; S.shots.push({kind:'t',x:130,y:38,z:0,vx:0,vy:0,friendly:false}); g.app.draw(1); const z=g.R.readPixels(),cam=S.cam; const i=((37-Math.floor(cam.y))*z.w+130-Math.floor(cam.x))*4; S.shots.length=0; return [z.data[i],z.data[i+1],z.data[i+2]]})()`;
    const ground = await region(p, [126, 36, 135, 41]), lit = await p.eval(shot); await p.eval(`__game.R.setParam('shadows',0);__game.R.setParam('dapple',0)`); const flat = await p.eval(shot); const g2 = await region(p, [126, 36, 135, 41]); await p.eval(`__game.R.setParam('shadows',1);__game.R.setParam('dapple',1)`);
    ok('the shot core is identical in shade and with shadows and dapple off', J(lit) === J(flat), `${J(lit)} vs ${J(flat)}`); ok('control: the ground under it does change', g2.p50 > ground.p50 + 0.05, `${ground.p50} -> ${g2.p50}`);
    await clean(p, 'fx under shade'); await p.close();
  });

  await section('past the edge', async () => {
    // a shake 6 px past the east hedge of a room that fills the view: the strip is the picture again (mirrored), never the void
    const p = await open(); await p.eval(`__game.goto('hollow', { lesson: false })`); await p.eval(`__game.step(2)`); await p.eval(`__game.press('right:150')`);
    const strip = `(v,ref)=>{const g=__game; g.R.setView(v); g.app.cam.sx=6; g.app.draw(1); const z=g.R.readPixels(); g.app.cam.sx=0; g.R.setView('final'); const at=(x,y)=>{const i=(y*z.w+x)*4; return [z.data[i],z.data[i+1],z.data[i+2]]}; ref=ref||at(z.w-3,z.h>>1); let same=0,n=0; for(let y=60;y<z.h-60;y++) for(let x=z.w-6;x<z.w;x++){ const c=at(x,y); n++; if(Math.abs(c[0]-ref[0])<4&&Math.abs(c[1]-ref[1])<4&&Math.abs(c[2]-ref[2])<4) same++; } return {same,n,ref,camX:g.scene.cam.x,roomW:g.scene.room.w,viewW:z.w}}`;
    const b = await p.eval(`(${strip})('noedge')`), a = await p.eval(`(${strip})('final',${J(b.ref)})`); // the control first: its strip is the void, and gives the void's colour
    ok('the camera stands 6 px past the room there', a.camX >= a.roomW - a.viewW + 5, J(a));
    ok('shaken past the east hedge, the strip is picture, not void (< 5% in the void colour)', a.same < a.n * 0.05, J(a)); ok('control: without the mirror the strip is the void (> 90%)', b.same > b.n * 0.9, J(b));
    await clean(p, 'past the edge'); await p.close();
  });

  await section('real input', async () => {
    // CDP key and mouse events through the browser's own event path, not input.press
    const p = await open(); await p.eval('__game.step(2)'); const x0 = (await p.eval('__game.state()')).hero.x;
    await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 }); await p.eval('__game.step(30)'); await p.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyD', key: 'd', windowsVirtualKeyCode: 68 });
    const x1 = (await p.eval('__game.state()')).hero.x; await p.eval('__game.step(10)'); const x2 = (await p.eval('__game.state()')).hero.x;
    ok('holding D (a real key event) walks the hero right', x1 > x0 + 20, `${x0} -> ${x1}`); ok('control: after key-up it stops', x2 === x1, `${x1} -> ${x2}`);
    const before = await p.eval('({ax:__game.app.I.ax, ay:__game.app.I.ay})');
    await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1200, y: 300 });
    // expected: the room pixel under the pointer with the camera as it stands when the step reads input (before the camera moves)
    const want = await p.eval(`(()=>{const g=__game,c=document.querySelector('canvas'),r=c.getBoundingClientRect(),k=c.width/r.width; const w=g.R.toWorld((1200-r.left)*k,(300-r.top)*k,g.app.cam.still); return {x:w.x,y:w.y}})()`);
    await p.eval('__game.step(1)');
    const aim = await p.eval(`(()=>{const g=__game,R=g.R,c=document.querySelector('canvas'),r=c.getBoundingClientRect(),k=c.width/r.width; const st=g.app.cam.still; return {ax:g.app.I.ax, ay:g.app.I.ay, scale:R.stats.view.scale, k}})()`);
    ok('a real mouse move sets the aim to the room pixel under the pointer', Math.abs(aim.ax - want.x) < 0.01 && Math.abs(aim.ay - want.y) < 0.01, `${J(aim)} want ${J(want)}`);
    ok('control: before the move the aim was the body, elsewhere', Math.abs(before.ax - want.x) > 20 || Math.abs(before.ay - want.y) > 20, J(before));
    await clean(p, 'real input'); await p.close();
  });

  await section('odd window', async () => {
    // 1500x900 CSS at dpr 2 (3000x1800 device px): boots clean, picks an integer scale, captures
    const p = await h.open('/index.html?seed=7&paused=1&mute=1&scene=lab', { width: 1500, height: 900, dpr: 2 }); await p.waitFor('!!(window.__game || window.__errors && window.__errors.length)');
    await p.eval('__game.step(5)'); const v = await p.eval(`(()=>{const c=document.querySelector('canvas'); return {cw:c.width,ch:c.height,...__game.R.stats.view}})()`);
    ok('odd window: canvas is device size and the view an integer scale within 480-640 x 270-360', v.cw === 3000 && v.ch === 1800 && Number.isInteger(v.scale) && v.w >= 480 && v.w <= 640 && v.h >= 270 && v.h <= 360, J(v));
    const px = await p.eval(`(()=>{const z=__game.pixels(); return {w:z.w,h:z.h,n:z.b64.length}})()`); ok('odd window: pixels() returns the internal frame', px.w === v.w && px.h === v.h && px.n > 1000, J(px));
    // a real mouse move at dpr 2: CSS px times 2 to device px, then the view's offset and scale 6, gives the room pixel
    await p.cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 901, y: 377 });
    const want = await p.eval(`(()=>{const g=__game,R=g.R,cam=g.app.cam.still,dev={w:3000,h:1800},s=R.stats.view.scale,ox=Math.floor((dev.w-R.stats.view.w*s)/2),oy=Math.floor((dev.h-R.stats.view.h*s)/2); return {x:(901*2-ox)/s+cam.x, y:(377*2-oy)/s+cam.y}})()`);
    await p.eval('__game.step(1)'); const got = await p.eval('({x:__game.app.I.ax, y:__game.app.I.ay})');
    ok('odd window: a real mouse move at dpr 2 aims at the room pixel under it', Math.abs(got.x - want.x) < 0.01 && Math.abs(got.y - want.y) < 0.01, `${J(got)} want ${J(want)}`);
    await clean(p, 'odd window'); await p.close();
  });

  await section('gate controls', async () => {
    // the clean gate (used by every section and by play.mjs boot) must fail on a planted warning and on a planted GL error
    const p = await open(); await p.eval('__game.step(2)'); ok('gate passes on a clean page', (await gate(p)).pass);
    await p.eval(`console.warn('planted warning')`); const w = await gate(p); ok('control: a planted console.warn fails the gate', !w.pass, w.note); p.warnings.length = 0; await p.eval('__errors.length=0');
    await p.eval(`(()=>{const gl=__game.R.gl; gl.bindTexture(gl.TEXTURE_2D, null); gl.texParameteri(gl.TEXTURE_2D, 0x1234, 0); return 1})()`); const e = await gate(p); ok('control: a planted GL error fails the gate', !e.pass, e.note);
    await p.close();
  });

  await section('bench', async () => {
    // R.bench runs its own timer queries while __game's one-frame-in-four timer wraps R.frame: they must not nest (a nested beginQuery is
    // INVALID_OPERATION and its endQuery cut the bench's query short, under-reporting GPU time). Afterwards the live timer still samples
    const run = async (plant) => { const p = await open(); await p.eval('__game.step(5)'); if (plant) await p.eval(`Object.defineProperty(__game.R,'benching',{get:()=>false,set(){},configurable:true})`);
      const b = await p.eval('__game.R.bench(64, 4).then(b=>({method:b.method, gpu:b.gpuMs.p50}))'); await p.eval('__game.resetPerf()'); await p.eval('__game.unpause()'); await p.wait(1200); const n = await p.eval('(__game.pause(), __game.perf().gpuMs.n)');
      const g = await gate(p); await p.close(); return { b, n, g }; };
    const a = await run(false), c = await run(true);
    ok('a bench under the live GPU timer leaves no GL error and the timer keeps sampling', a.g.pass && a.n > 10 && a.b.method === 'timer-query', J({ ...a, g: a.g.note }));
    ok('control: with the stand-aside flag defeated the bench nests queries and the gate fails', !c.g.pass, c.g.note.slice(0, 160));
  });

  await section('allocation', async () => {
    const measure = async (plant, quiet = false) => {
      const p = await open(); if (quiet) await p.eval('__game.R.timing = false'); await p.eval(`(()=>{for(let i=0;i<900;i++){__game.app.step();__game.app.draw(1);}return 1})()`); // warm: optimised code, as in play
      if (plant) await p.eval(`(()=>{const R=__game.R,f=R.frame;R.frame=(x)=>{f(x);for(let i=0;i<4;i++)R.toWorld(0,0,{x:0,y:0});};return 1})()`); // toWorld without out allocates in renderer.js
      await p.cdp.send('HeapProfiler.enable'); await p.cdp.send('HeapProfiler.collectGarbage');
      await p.cdp.send('HeapProfiler.startSampling', { samplingInterval: 64, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
      await p.eval(`(()=>{for(let i=0;i<300;i++){__game.app.step();__game.app.draw(1);}return 1})()`);
      const { profile } = await p.cdp.send('HeapProfiler.stopSampling'); let render = 0; const top = {};
      const walk = (n, st) => { const fr = n.callFrame, s = fr.url ? `${fr.functionName || '(anon)'} ${fr.url.replace(/^.*?\/src\//, 'src/')}:${fr.lineNumber + 1}` : ''; const stack = s ? [...st, s] : st; if (n.selfSize) { const own = [...stack].reverse().find((x) => /src\//.test(x)) || ''; if (/src\/render\//.test(own)) { render += n.selfSize; top[own] = (top[own] || 0) + n.selfSize; } } for (const c of n.children) walk(c, stack); };
      walk(profile.head, []); await p.close(); return { perFrame: Math.round(render / 300), top: Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 4) };
    };
    const a = await measure(false), b = await measure(true), c = await measure(false, true);
    ok('renderer allocates < 64 B a frame in steady state (sampled, 300 frames)', a.perFrame < 64, J(a));
    ok('control: a planted per-frame allocation in renderer code is seen', b.perFrame > a.perFrame + 64, J(b));
    ok('with R.timing off the renderer allocates nothing measurable (< 8 B a frame)', c.perFrame < 8, J(c));
  });
} finally { await h.close(); }
console.log(`\n${passed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0;
