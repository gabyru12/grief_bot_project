// The Worker in front of the game's static files (wrangler.jsonc: assets.run_worker_first = ["/api/*"]).
// Only /api/* reaches this code; every other request is served from dist/ by Cloudflare without running it.
import { onRequestPost as submit } from './submit.js';
import { onRequestPost as withdraw } from './withdraw.js';

const ROUTES = { '/api/submit': submit, '/api/withdraw': withdraw };

export default {
  async fetch(request, env) {
    const handler = ROUTES[new URL(request.url).pathname];
    if (!handler) return Response.json({ ok: false, error: 'not_found' }, { status: 404 });
    if (request.method !== 'POST') return Response.json({ ok: false, error: 'method' }, { status: 405, headers: { allow: 'POST' } });
    return handler({ request, env });
  },
};
