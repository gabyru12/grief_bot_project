// The Worker in front of the game's static files (wrangler.jsonc: assets.run_worker_first = ["/api/*"]).
// Only /api/* reaches this code; every other request is served from dist/ by Cloudflare without running it.
import { onRequestPost as submit } from './submit.js';
import { onRequestPost as withdraw } from './withdraw.js';

const ROUTES = { '/api/submit': submit, '/api/withdraw': withdraw };

// The only other sites whose pages may call the API: the two addresses itch.io serves HTML games from.
// This is what lets the browser read the reply. It is not a lock: anyone can still POST without a browser.
const ALLOWED_ORIGINS = new Set(['https://html-classic.itch.zone', 'https://html.itch.zone']);

export default {
  async fetch(request, env) {
    const handler = ROUTES[new URL(request.url).pathname];
    if (!handler) return Response.json({ ok: false, error: 'not_found' }, { status: 404 });
    const origin = request.headers.get('origin');
    const cors = ALLOWED_ORIGINS.has(origin) ? { 'access-control-allow-origin': origin, vary: 'origin' } : null;
    // The browser asks first (OPTIONS) before it sends JSON from another site.
    if (request.method === 'OPTIONS' && cors) {
      return new Response(null, {
        status: 204,
        headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' },
      });
    }
    if (request.method !== 'POST') return Response.json({ ok: false, error: 'method' }, { status: 405, headers: { allow: 'POST' } });
    const response = await handler({ request, env });
    for (const [name, value] of Object.entries(cors ?? {})) response.headers.set(name, value);
    return response;
  },
};
