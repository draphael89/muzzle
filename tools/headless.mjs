// Headless harness: static server + chrome-headless-shell + CDP. No dependencies, Node 22+. The whole project's eyes and hands.
//
//   import { launch } from './tools/headless.mjs';
//   const h = await launch();                          // {width:1920, height:1080, dpr:1, gpu:'metal', throttle:1, timeout:30000}
//   const p = await h.open('/index.html?seed=7&paused=1');   // root-relative path or absolute URL
//   await p.eval('__game.step(10)');                   // awaits promises, returns JSON values, throws on page exceptions
//   await p.waitFor('window.__game && __game.ready');  // polls until truthy
//   await p.screenshot('out/a.png', {x,y,width,height});        // clip in CSS px, optional; returns a Buffer
//   await p.key('KeyW', {hold: 200}); await p.down('KeyD'); await p.up('KeyD'); await p.type('hello');
//   await p.mouse('move', x, y); await p.click(x, y, {button, hold}); await p.wheel(x, y, dy);
//   p.warnings // console.warn and Log warnings (GL warnings come this way)
//   p.errors  // uncaught exceptions, console.error, failed requests, HTTP >= 400, log errors (strings)
//   p.logs    // every console line
//   await p.close(); await h.close();
//
// CLI (prints JSON; exit 1 on page errors unless --allow-errors, 2 on harness failure):
//   node tools/headless.mjs shot <urlpath> <out.png> [--wait ms] [--eval js] [--until js] [--clip x,y,w,h]
//   node tools/headless.mjs eval <urlpath> <js> [--wait ms] [--until js]
//   node tools/headless.mjs gpu                                  // renderer string and limits
//   node tools/headless.mjs serve [port]                         // only the static server
//   common: --size WxH --dpr n --throttle n (CPU) --timeout ms --deadline ms --allow-errors --software (SwiftShader, no Metal assert)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(os.homedir(), 'Library/Caches/ms-playwright');
const BIN = process.env.CHROME_HEADLESS || [1255, 1254].map((v) => `${CACHE}/chromium_headless_shell-${v}/chrome-headless-shell-mac-arm64/chrome-headless-shell`).find((p) => fs.existsSync(p));
const MIME = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', wasm: 'application/wasm', ico: 'image/x-icon', mp4: 'video/mp4', wav: 'audio/wav', ogg: 'audio/ogg', woff2: 'font/woff2', txt: 'text/plain', md: 'text/plain', glsl: 'text/plain', wgsl: 'text/plain' };
const PROFILE = 'muzzle-hs-'; // profile dirs are <prefix><owner pid>-xxxxxx
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const randPort = () => 20000 + Math.floor(Math.random() * 20000);
/** reject after ms; never leaves a timer behind */
function within(p, ms, what) { let t; return Promise.race([p, new Promise((_, j) => { t = setTimeout(() => j(new Error(`timeout ${ms} ms: ${what}`)), ms); })]).finally(() => clearTimeout(t)); }

/** static server for `root`, 127.0.0.1 only, no caching, no traversal, no dotfiles */
export async function serve(root = ROOT, port = 0) {
  root = fs.realpathSync(root);
  const srv = http.createServer((q, r) => {
    const end = (c, m) => { r.writeHead(c, { 'content-type': 'text/plain' }); r.end(m); };
    if (q.method !== 'GET' && q.method !== 'HEAD') return end(405, 'method');
    let rel; try { rel = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { return end(400, 'bad url'); }
    if (rel === '/favicon.ico') { r.writeHead(204); return r.end(); }
    if (rel.includes('\0') || rel.split('/').some((s) => s.startsWith('.'))) return end(403, 'forbidden');
    let file = path.join(root, rel);
    try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); file = fs.realpathSync(file); } catch { return end(404, 'not found ' + rel); }
    if (!file.startsWith(root + path.sep)) return end(403, 'forbidden');
    // cross-origin isolation gives performance.now() 5 us resolution and shared memory
    r.writeHead(200, { 'content-type': MIME[path.extname(file).slice(1)] || 'application/octet-stream', 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' });
    if (q.method === 'HEAD') return r.end(); fs.createReadStream(file).on('error', () => r.destroy()).pipe(r);
  });
  for (let k = 0; ; k++) {
    const want = port || randPort();
    try { await new Promise((ok, no) => { srv.once('error', no); srv.listen(want, '127.0.0.1', () => { srv.off('error', no); ok(); }); }); break; } catch (e) { if (port || e.code !== 'EADDRINUSE' || k > 20) throw e; }
  }
  return { port: srv.address().port, url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(() => r()); }) };
}

// ---- process hygiene: every child we spawn dies with us; only PIDs we own are ever signalled ----
const live = new Set();
function reap(c) { if (!live.delete(c)) return; try { c.proc.kill('SIGKILL'); } catch {} for (let k = 0; k < 5; k++) { try { fs.rmSync(c.dir, { recursive: true, force: true, maxRetries: 3 }); break; } catch {} } }
/** remove profile dirs whose owner process is gone (a helper can recreate files after the owner's last rm) */
function sweep() {
  for (const n of fs.readdirSync(os.tmpdir())) { const m = new RegExp(`^${PROFILE}(\\d+)-`).exec(n); if (!m) continue; try { process.kill(+m[1], 0); } catch (e) { if (e.code === 'ESRCH') try { fs.rmSync(path.join(os.tmpdir(), n), { recursive: true, force: true }); } catch {} } }
}
let hooked = false;
function hook() {
  if (hooked) return; hooked = true; const all = () => { for (const c of [...live]) reap(c); };
  process.on('exit', all); for (const [s, n] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(s, () => { all(); process.exit(n); });
  process.on('uncaughtException', (e) => { console.error(e); all(); process.exit(2); }); process.on('unhandledRejection', (e) => { console.error(e); all(); process.exit(2); });
}

class Cdp {
  constructor(ws, timeout) {
    this.ws = ws; this.id = 0; this.pend = new Map(); this.on = new Map(); this.timeout = timeout; this.dead = null;
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = this.pend.get(m.id); this.pend.delete(m.id); if (p) m.error ? p.no(new Error(`${p.method}: ${m.error.message}`)) : p.ok(m.result); } else for (const f of this.on.get(m.method) || []) f(m.params); };
    ws.onclose = () => this.fail(new Error('devtools socket closed'));
  }
  static async connect(url, timeout) { const ws = new WebSocket(url); await within(new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('devtools socket error')); }), timeout, 'devtools socket'); return new Cdp(ws, timeout); }
  fail(e) { this.dead = e; for (const p of this.pend.values()) p.no(e); this.pend.clear(); }
  send(method, params = {}, ms = this.timeout) { if (this.dead) return Promise.reject(this.dead); const id = ++this.id; return within(new Promise((ok, no) => { this.pend.set(id, { ok, no, method }); this.ws.send(JSON.stringify({ id, method, params })); }), ms, method).finally(() => this.pend.delete(id)); }
  listen(method, f) { if (!this.on.has(method)) this.on.set(method, []); this.on.get(method).push(f); }
}

const KEYS = { Enter: ['Enter', 13, '\r'], Escape: ['Escape', 27], Tab: ['Tab', 9], Space: [' ', 32, ' '], Backspace: ['Backspace', 8], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38], ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], ShiftLeft: ['Shift', 16], ShiftRight: ['Shift', 16], ControlLeft: ['Control', 17], AltLeft: ['Alt', 18], MetaLeft: ['Meta', 91], Minus: ['-', 189, '-'], Equal: ['=', 187, '='], Comma: [',', 188, ','], Period: ['.', 190, '.'], Slash: ['/', 191, '/'], Backquote: ['`', 192, '`'] };
function keyInfo(code) {
  if (KEYS[code]) { const [key, vk, text] = KEYS[code]; return { key, vk, text }; } let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return { key: m[1].toLowerCase(), vk: m[1].charCodeAt(0), text: m[1].toLowerCase() };
  if ((m = /^Digit(\d)$/.exec(code))) return { key: m[1], vk: 48 + +m[1], text: m[1] };
  if ((m = /^F(\d+)$/.exec(code))) return { key: code, vk: 111 + +m[1] };
  throw new Error('unknown key code ' + code + ' (use KeyboardEvent.code names)');
}
const BUTTONS = { left: 1, right: 2, middle: 4 };

export class Page {
  constructor(cdp, opts, base, close) { this.cdp = cdp; this.opts = opts; this.base = base; this._close = close; this.errors = []; this.warnings = []; this.logs = []; this.buttons = 0; this.mx = 0; this.my = 0; this.mods = 0; this.closed = false; }
  async init() {
    const c = this.cdp, err = (s) => this.errors.push(String(s).slice(0, 2000));
    const show = (a) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.preview ? (a.subtype === 'error' ? a.description : JSON.stringify(Object.fromEntries(a.preview.properties.map((q) => [q.name, q.value])))) : a.description || a.unserializableValue || a.type);
    c.listen('Runtime.consoleAPICalled', (m) => { const s = m.args.map(show).join(' '); this.logs.push(`[${m.type}] ${s}`); if (m.type === 'error' || m.type === 'assert') err('console: ' + s); if (m.type === 'warning') this.warnings.push('console: ' + s.slice(0, 2000)); });
    c.listen('Runtime.exceptionThrown', (m) => { const d = m.exceptionDetails; err(`exception: ${d.exception?.description || d.text} (${d.url || ''}:${d.lineNumber + 1})`); });
    c.listen('Log.entryAdded', (m) => { if (m.entry.level === 'error' && m.entry.source !== 'network') err(`log: ${m.entry.text} ${m.entry.url || ''}`); if (m.entry.level === 'warning') this.warnings.push(`log (${m.entry.source}): ${m.entry.text}`.slice(0, 2000)); }); // GL warnings arrive here, not through console.warn
    c.listen('Network.responseReceived', (m) => { if (m.response.status >= 400) err(`http ${m.response.status}: ${m.response.url}`); });
    c.listen('Network.loadingFailed', (m) => { if (!m.canceled) err(`network: ${m.errorText} ${this.urls?.get(m.requestId) || ''}`); });
    this.urls = new Map(); c.listen('Network.requestWillBeSent', (m) => this.urls.set(m.requestId, m.request.url));
    c.listen('Page.javascriptDialogOpening', () => c.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}));
    c.listen('Inspector.targetCrashed', () => { err('page crashed'); c.fail(new Error('page crashed')); });
    await Promise.all(['Page', 'Runtime', 'Log', 'Network', 'Inspector'].map((d) => c.send(d + '.enable')));
    this.loads = new Set(); c.listen('Page.lifecycleEvent', (m) => { if (m.name === 'load') { this.loads.add(m.loaderId); this.onload?.(m.loaderId); } }); await c.send('Page.setLifecycleEventsEnabled', { enabled: true });
    const { width, height, dpr, throttle } = this.opts;
    await this.resize(width, height, dpr); if (throttle > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    await c.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {}); // document.hasFocus() true: games that pause on blur still run
    return this;
  }
  /** emulated viewport in CSS px */
  async resize(width, height, dpr = 1) { await this.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false }); }
  async goto(url, { timeout = this.opts.timeout } = {}) {
    const full = /^[a-z]+:/i.test(url) ? url : this.base + (url.startsWith('/') ? url : '/' + url);
    const r = await this.cdp.send('Page.navigate', { url: full }, timeout); if (r.errorText) throw new Error(`navigate ${full}: ${r.errorText}`);
    if (r.loaderId && !this.loads.has(r.loaderId)) await within(new Promise((ok, no) => { this.onload = (id) => id === r.loaderId && ok(); this.cdp.ws.addEventListener('close', () => no(new Error('page closed during load'))); }), timeout, 'load ' + full); return this;
  }
  /** evaluate an expression (or a function's source via fn.toString) in the page; awaits promises; result must be JSON-able */
  async eval(js, { timeout = this.opts.timeout } = {}) {
    const expression = typeof js === 'function' ? `(${js})()` : String(js);
    const r = await this.cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, timeout);
    if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.exception?.value || r.exceptionDetails.text));
    return r.result.unserializableValue !== undefined ? Number(r.result.unserializableValue) : r.result.value;
  }
  /** poll an expression until truthy; returns its value */
  async waitFor(js, { timeout = this.opts.timeout, every = 50 } = {}) {
    const end = Date.now() + timeout; let last;
    for (;;) { try { const v = await this.eval(js, { timeout: Math.max(1, end - Date.now()) }); if (v) return v; last = undefined; } catch (e) { if (this.cdp.dead) throw this.cdp.dead; last = e; } if (Date.now() + every > end) throw new Error(`timeout ${timeout} ms waiting for: ${js}${last ? ' (last: ' + last.message + ')' : ''}${this.errors.length ? '\npage errors: ' + this.errors.slice(0, 4).join('\n') : ''}`); await sleep(every); }
  }
  wait(ms) { return sleep(ms); }
  /** wait n animation frames */
  frames(n = 2) { return this.eval(`new Promise(r=>{let k=${n};const f=()=>--k>0?requestAnimationFrame(f):r(1);requestAnimationFrame(f)})`); }
  /** PNG of the composited viewport; clip = {x,y,width,height,scale?} in CSS px */
  async screenshot(file, clip) {
    const r = await this.cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, ...(clip ? { clip: { scale: 1, ...clip } } : {}) }); const b = Buffer.from(r.data, 'base64');
    if (file) { fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); fs.writeFileSync(file, b); } return b;
  }
  async down(code) { const k = keyInfo(code), bit = { Alt: 1, Control: 2, Meta: 4, Shift: 8 }[k.key] || 0; this.mods |= bit; const text = this.mods & 8 && k.text ? k.text.toUpperCase() : k.text; await this.cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', code, key: this.mods & 8 && text ? text : k.key, text, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk, modifiers: this.mods, location: code.endsWith('Right') && bit ? 2 : bit ? 1 : 0 }); }
  async up(code) { const k = keyInfo(code); this.mods &= ~({ Alt: 1, Control: 2, Meta: 4, Shift: 8 }[k.key] || 0); await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: k.key, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk, modifiers: this.mods }); }
  async key(code, { hold = 30 } = {}) { await this.down(code); await sleep(hold); await this.up(code); }
  async type(text) { await this.cdp.send('Input.insertText', { text }); }
  /** kind: 'move' | 'down' | 'up'. CSS px. */
  async mouse(kind, x = this.mx, y = this.my, { button = 'left', clicks = 1 } = {}) {
    this.mx = x; this.my = y; if (kind === 'down') this.buttons |= BUTTONS[button]; if (kind === 'up') this.buttons &= ~BUTTONS[button];
    await this.cdp.send('Input.dispatchMouseEvent', { type: { move: 'mouseMoved', down: 'mousePressed', up: 'mouseReleased' }[kind], x, y, button: kind === 'move' ? Object.keys(BUTTONS).find((k) => this.buttons & BUTTONS[k]) || 'none' : button, buttons: this.buttons, clickCount: kind === 'move' ? 0 : clicks, modifiers: this.mods });
  }
  async click(x, y, { button = 'left', hold = 30 } = {}) { await this.mouse('move', x, y); await this.mouse('down', x, y, { button }); await sleep(hold); await this.mouse('up', x, y, { button }); }
  async wheel(x, y, dy, dx = 0) { await this.cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: dx, deltaY: dy }); }
  async close() { if (this.closed) return; this.closed = true; await this._close().catch(() => {}); try { this.cdp.ws.close(); } catch {} }
}

/** launch browser + server. opts: {width, height, dpr, throttle, timeout, root, gpu: 'metal' | 'software', args: []} */
export async function launch(o = {}) {
  const opts = { width: 1920, height: 1080, dpr: 1, throttle: 1, timeout: 30000, root: ROOT, gpu: 'metal', args: [], ...o };
  if (!BIN) throw new Error('chrome-headless-shell not found under ' + CACHE); if (/Google Chrome\.app/.test(BIN)) throw new Error('refusing to run Google Chrome.app headless');
  hook(); sweep(); const srv = await serve(opts.root); let child, browser; const pages = new Set();
  const close = async () => {
    for (const p of [...pages]) await within(p.close(), 2000, 'page close').catch(() => {});
    if (child && live.has(child)) { // ask, then insist; the reply to Browser.close is never awaited
      try { browser?.ws.send('{"id":999999999,"method":"Browser.close"}'); } catch {}
      await Promise.race([child.gone, sleep(800)]); try { browser?.ws.close(); } catch {} reap(child); await Promise.race([child.gone, sleep(2000)]); await sleep(50); try { fs.rmSync(child.dir, { recursive: true, force: true }); } catch {}
    }
    await within(srv.close(), 2000, 'server close').catch(() => {});
  };
  try {
    for (let k = 0; ; k++) { // a taken DevTools port makes the shell exit or never publish our port: try another
      const port = randPort(), dir = fs.mkdtempSync(path.join(os.tmpdir(), `${PROFILE}${process.pid}-`)), gpu = opts.gpu === 'software' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--use-angle=metal'];
      const proc = spawn(BIN, [...gpu, `--remote-debugging-port=${port}`, '--remote-debugging-address=127.0.0.1', `--user-data-dir=${dir}`, `--window-size=${opts.width},${opts.height}`, `--force-device-scale-factor=${opts.dpr}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--hide-scrollbars', ...opts.args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
      const c = { proc, dir, err: '', exited: false }; c.gone = new Promise((r) => { proc.once('exit', () => { c.exited = true; live.delete(c); r(); }); proc.once('error', (e) => { c.err += e.message; c.exited = true; live.delete(c); r(); }); });
      proc.stderr.on('data', (d) => { c.err = (c.err + d).slice(-4000); }); live.add(c); child = c;
      // the ws URL on the child's own stderr proves this port belongs to OUR browser, not another session's
      const end = Date.now() + 15000; let url; while (!c.exited && Date.now() < end && !(url = /DevTools listening on (ws:\/\/\S+)/.exec(c.err)?.[1])) await sleep(25);
      if (url) { child.port = port; browser = await Cdp.connect(url, opts.timeout); break; }
      reap(c); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} if (k >= 3) throw new Error('browser did not start: ' + c.err.slice(-600));
    }
    child.gone.then(() => browser.fail(new Error('browser exited')));
    const h = {
      url: srv.url, pid: child.proc.pid, opts, renderer: '', pages,
      /** open a page (optional url: root-relative path or absolute). per-page overrides: width, height, dpr, throttle, timeout */
      async open(url, over = {}) {
        const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
        const cdp = await Cdp.connect(`ws://127.0.0.1:${child.port}/devtools/page/${targetId}`, over.timeout || opts.timeout);
        const p = new Page(cdp, { ...opts, ...over }, srv.url, async () => { pages.delete(p); await browser.send('Target.closeTarget', { targetId }, 2000); });
        pages.add(p); child.gone.then(() => cdp.fail(new Error('browser exited'))); await p.init(); if (url) await p.goto(url); return p;
      },
      close,
    };
    const probe = await h.open(); // renderer gate
    h.renderer = await probe.eval("(()=>{const g=document.createElement('canvas').getContext('webgl2');if(!g)return'';const e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()");
    await probe.close();
    if (opts.gpu !== 'software' && (!/Metal/.test(h.renderer) || /SwiftShader|software|llvmpipe/i.test(h.renderer))) throw new Error(`renderer is not Metal: "${h.renderer || 'no WebGL2'}"`);
    return h;
  } catch (e) { await close(); throw e; }
}
/** launch, run fn(h), always close */
export async function withBrowser(fn, o) { const h = await launch(o); try { return await fn(h); } finally { await h.close(); } }

// ---------------------------------------------------------------- CLI
async function main(argv) {
  const pos = [], f = {}; const flags = new Set(['allow-errors', 'software']);
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) pos.push(a); else if (flags.has(a.slice(2))) f[a.slice(2)] = true; else f[a.slice(2)] = argv[++i]; }
  const [cmd, ...rest] = pos, usage = () => { console.error(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(0, 24).filter((l) => l.startsWith('//')).join('\n')); return 2; };
  if (cmd === 'serve') { const s = await serve(ROOT, +(rest[0] || 0)); console.log(s.url + '/'); await new Promise(() => {}); }
  if (!['shot', 'eval', 'gpu'].includes(cmd) || (cmd !== 'gpu' && rest.length < 2)) return usage();
  const deadline = +(f.deadline || 180000); setTimeout(() => { console.error(`deadline ${deadline} ms reached`); for (const c of [...live]) reap(c); process.exit(2); }, deadline).unref();
  const [w, h] = (f.size || '1920x1080').split('x').map(Number);
  return withBrowser(async (b) => {
    if (cmd === 'gpu') { const p = await b.open(); console.log(JSON.stringify({ renderer: b.renderer, ...(await p.eval("(()=>{const g=document.createElement('canvas').getContext('webgl2');const P=k=>g.getParameter(g[k]);return{maxTexture:P('MAX_TEXTURE_SIZE'),maxUbo:P('MAX_UNIFORM_BLOCK_SIZE'),drawBuffers:P('MAX_DRAW_BUFFERS'),ext:g.getSupportedExtensions().filter(e=>/timer|float|indexed|lose/.test(e))}})()")) })); return 0; }
    const t0 = Date.now(), p = await b.open(); let value, fail, shot;
    try {
      await p.goto(rest[0]); if (f.until) await p.waitFor(f.until); if (f.wait) await p.wait(+f.wait);
      const js = cmd === 'eval' ? rest[1] : f.eval; if (js) value = await p.eval(js);
    } catch (e) { fail = e.message; }
    if (cmd === 'shot') { try { if (!fail) await p.frames(2); } catch (e) { fail = e.message; } try { await p.screenshot(rest[1], f.clip ? (([x, y, width, height]) => ({ x, y, width, height }))(f.clip.split(',').map(Number)) : undefined); shot = rest[1]; } catch (e) { fail ??= e.message; } }
    console.log(JSON.stringify({ ok: !fail && (!p.errors.length || !!f['allow-errors']), shot, value, fail, errors: p.errors, logs: p.logs.slice(-20), renderer: b.renderer, ms: Date.now() - t0 }, null, 1));
    return fail ? 2 : p.errors.length && !f['allow-errors'] ? 1 : 0;
  }, { width: w, height: h, dpr: +(f.dpr || 1), throttle: +(f.throttle || 1), timeout: +(f.timeout || 30000), gpu: f.software ? 'software' : 'metal' });
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
