import { defineConfig, loadEnv, type Plugin } from 'vite';
import path from 'node:path';
import { buildContent } from './scripts/content-lib.mjs';

// The only network rule of the game: everything comes from this site. The itch.io build (mode "itch") is served by
// itch.io, so it may also connect to the site that stores the answers.
const csp = (apiOrigin: string) => [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "media-src 'self'",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

/**
 * The build's version, sent with every record as app_version: when this build was made, "YYYY.MM.DD.HHmm" in UTC.
 * Digits and dots only, as shared/validate.js expects. It tells apart records from different deployments (and test builds).
 */
function buildVersion(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}.${two(now.getUTCMonth() + 1)}.${two(now.getUTCDate())}.${two(now.getUTCHours())}${two(now.getUTCMinutes())}`;
}

/** The address of the site that stores the answers, for the itch.io build (ITCH_API_URL, e.g. in .env.itch). */
function apiOrigin(mode: string): string {
  if (mode !== 'itch') return '';
  const value = loadEnv(mode, process.cwd(), 'ITCH_').ITCH_API_URL;
  if (!value || !URL.canParse(value) || new URL(value).protocol !== 'https:') {
    throw new Error('The itch.io build needs ITCH_API_URL=https://your-site (in .env.itch or the environment).');
  }
  return new URL(value).origin;
}

/** Turns content/ and customization/ into public/generated/ on every start, build and edit. */
function contentPlugin(origin: string): Plugin {
  let isBuild = false;
  return {
    name: 'icarus-content',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    async buildStart() {
      const result = await buildContent();
      if (isBuild && result.errors.length > 0) {
        this.error('The content has errors (listed above). Fix them, or run "npm run check" for the report.');
      }
    },
    configureServer(server) {
      const watched = [path.resolve('content'), path.resolve('customization')].map((p) => path.normalize(p));
      server.watcher.add(watched);
      let timer: ReturnType<typeof setTimeout> | undefined;
      server.watcher.on('all', (_event, file) => {
        const f = path.normalize(file);
        if (!watched.some((dir) => f.startsWith(dir))) return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
          await buildContent();
          server.ws.send({ type: 'full-reload' });
        }, 150);
      });
    },
    transformIndexHtml(html) {
      // The CSP tag is only added to the built site; the dev server needs its own live-reload connection.
      if (!isBuild) return html;
      return html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${csp(origin)}" />`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const origin = apiOrigin(mode);
  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(buildVersion()),
      // Empty: the game calls its own site ("api/submit").
      __API_BASE__: JSON.stringify(origin ? `${origin}/` : ''),
    },
    plugins: [contentPlugin(origin)],
    build: { outDir: mode === 'itch' ? 'dist-itch' : 'dist' },
    server: { port: 5173, strictPort: true },
  };
});
