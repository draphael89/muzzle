// Entry point. Console errors and warnings are test failures: every one is kept in window.__errors (and __game.errors) before anything else runs.
const errors = (window.__errors = []);
const keep = (kind, args) => { try { errors.push(kind + ': ' + args.map((a) => (a && a.stack) || String(a)).join(' ').slice(0, 2000)); } catch { errors.push(kind); } };
const cerr = console.error.bind(console), cwarn = console.warn.bind(console);
console.error = (...a) => { keep('error', a); cerr(...a); };
console.warn = (...a) => { keep('warn', a); cwarn(...a); };
window.addEventListener('error', (e) => keep('uncaught', [e.error || e.message]));
window.addEventListener('unhandledrejection', (e) => keep('unhandled', [e.reason]));

const canvas = document.getElementById('game');
import('./shell/app.js').then(({ boot }) => boot(canvas, new URLSearchParams(location.search), errors)).catch((e) => { keep('boot', [e]); cerr(e); const p = document.getElementById('fail'); if (p) { p.textContent = 'MUZZLE could not start: ' + (e && e.message); p.hidden = false; } });
