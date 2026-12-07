// Dev-only timing. Timer-query results need the event loop, so every batch awaits. Never used by gameplay.
const pct = (a) => { const s = [...a].sort((x, y) => x - y), q = (p) => +s[Math.min(s.length - 1, (s.length * p) | 0)].toFixed(4); return { p50: q(0.5), p95: q(0.95) }; };
/** lowest p50 over runs of k samples: another process on the same GPU can only add time, so this is the quiet-machine figure */
const quiet = (a, k = 20) => { let m = Infinity; for (let i = 0; i + k <= a.length; i += k) m = Math.min(m, pct(a.slice(i, i + k)).p50); return Number.isFinite(m) ? m : pct(a).p50; };
const tick = () => new Promise((r) => setTimeout(r, 0));

/** frameAt(t) -> frame arguments. `amplify` frames go into one GPU query; times are per frame. */
export async function benchRun(R, n, amplify, frameAt) {
  const gl = R.gl, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), cpu = [], overlay = [], read = [], gpu = []; let disjoint = 0;
  for (let t = 0; t < 60; t++) R.frame(frameAt(t)); R.sync();
  for (let t = 0; t < n; t++) { const f = frameAt(t), a = performance.now(); R.frame(f); cpu.push(performance.now() - a); overlay.push(R.stats.overlayMs); if (t % 8 === 7) { R.sync(); await tick(); } }
  for (let i = 0; i < Math.min(n, 120); i++) { R.sync(); const a = performance.now(); for (let k = 0; k < amplify; k++) R.frame(frameAt(i * amplify + k)); R.sync(); read.push((performance.now() - a) / amplify); if (i % 8 === 7) await tick(); }
  if (ext) {
    const ring = []; let done = 0, next = 0, guard = 0;
    while (done < n && guard++ < 20000) {
      while (ring.length < 1 && next < n) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); for (let k = 0; k < amplify; k++) R.frame(frameAt(next + k)); gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); ring.push(q); next++; }
      await tick();
      while (ring.length && gl.getQueryParameter(ring[0], gl.QUERY_RESULT_AVAILABLE)) { const q = ring.shift(), bad = gl.getParameter(ext.GPU_DISJOINT_EXT), v = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q); done++; if (bad) disjoint++; else gpu.push(v / 1e6 / amplify); }
    }
  }
  return { n, amplify, cpuMs: pct(cpu), overlayMs: pct(overlay), readbackMs: { ...pct(read), quiet: quiet(read) }, gpuMs: gpu.length ? { ...pct(gpu), quiet: quiet(gpu) } : { ...pct(read), quiet: quiet(read) }, method: gpu.length ? 'timer-query' : 'readback', disjoint, stats: { ...R.stats, atlas: { ...R.stats.atlas } } };
}
