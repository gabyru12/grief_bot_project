// The read-only query used by "npm run export" and "npm run stats": --remote reads the real database with your own
// Cloudflare login (wrangler); --local [--persist-to <dir>] reads a local test database. Only SELECT is ever sent.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

/** Reads --remote / --local [--persist-to dir] from the command line; exits with `usage` if neither (or both) is given. */
export function d1Query(args, usage) {
  const flag = (name) => args.includes(name);
  const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  if (flag('--local') === flag('--remote')) {
    console.error(usage);
    process.exit(1);
  }
  return (command) => {
    if (!/^\s*SELECT\b/i.test(command)) throw new Error('Only SELECT queries are allowed here.');
    const run = ['d1', 'execute', 'icarus-dilemma', flag('--remote') ? '--remote' : '--local', '--json', '--command', command];
    if (value('--persist-to')) run.push('--persist-to', value('--persist-to'));
    return JSON.parse(execFileSync(process.execPath, [WRANGLER, ...run], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] }))[0].results;
  };
}
