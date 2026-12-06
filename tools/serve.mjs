// A static server for the whole repo, no cache: node tools/serve.mjs [port]. The server itself is the one in tools/headless.mjs.
import { serve } from './headless.mjs';

const port = Number(process.argv[2]) || 8110;
try { const s = await serve(undefined, port); console.log(`MUZZLE at ${s.url}/   (?seed=7&paused=1&scene=lab&stress=1&mute=1: docs/agents/render.md)`); } catch (e) { console.error(e.code === 'EADDRINUSE' ? `port ${port} is taken: node tools/serve.mjs <port>` : e.message); process.exit(1); }
