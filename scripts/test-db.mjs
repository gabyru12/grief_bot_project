// "npm run test:db": checks the write path against a LOCAL D1 database (nothing leaves this computer).
// Run "npm run build" first. It applies db/migrations/ to a throw-away database in .wrangler-test/, starts the
// the Worker with "wrangler dev" (the root wrangler.jsonc), and checks that records are stored, read back, refused or removed.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const STATE = '.wrangler-test';
const PORT = 8799;
const BASE = `http://127.0.0.1:${PORT}`;
const allow = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared', 'allowlist.json'), 'utf8'));

if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
  console.error('There is no dist/ folder. Run "npm run build" first.');
  process.exit(1);
}

const wrangler = (args) => execFileSync(process.execPath, [WRANGLER, ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sql = (command) => JSON.parse(wrangler(['d1', 'execute', 'icarus-dilemma', '--local', '--persist-to', STATE, '--json', '--command', command]))[0].results;
const count = (table) => sql(`SELECT COUNT(*) AS n FROM ${table}`)[0].n;
// Rows under one code only (the v2 record below adds a second participant).
const runsOf = (code) => sql(`SELECT COUNT(*) AS n FROM runs r JOIN participants p ON p.id = r.participant_id WHERE p.session_code = '${code}'`)[0].n;
const surveyOf = (code) => sql(`SELECT COUNT(*) AS n FROM survey_answers s JOIN runs r ON r.id = s.run_id JOIN participants p ON p.id = r.participant_id WHERE p.session_code = '${code}'`)[0].n;

fs.rmSync(path.join(ROOT, STATE), { recursive: true, force: true });
wrangler(['d1', 'migrations', 'apply', 'icarus-dilemma', '--local', '--persist-to', STATE]);

// Real ids from the content files, never invented ones.
const decisionIds = Object.keys(allow.decisions);
const decisions = Object.fromEntries(decisionIds.map((id) => [id, allow.decisions[id][0]]));
const survey = Object.fromEntries(allow.survey.map((id, i) => [id, (i % 5) + 1]));
const MARKER = 'MARKER-FREE-TEXT-7f3a9';
const CODE = 'K7Q2M9XH4TPA';
const CODE_V2 = 'V2RECQRD7TPA';
// Record v2: one decision whose first option differs from the last one; the others have no first option (NULL).
const changed = decisionIds.find((id) => allow.decisions[id].length > 1);
const first = { [changed]: allow.decisions[changed][1] };
const record = (over = {}) => ({
  session_code: CODE,
  run: 1,
  lang: allow.langs[0],
  played_on: '2026-12-09',
  minutes: 14,
  survey,
  decisions,
  ads_ignored: 2,
  ending: allow.endings[0],
  feedback: { theme_opinion: `${MARKER} theme`, game_feedback: `${MARKER} game` },
  app_version: '1.0.0',
  ...over,
});

const output = [];
const server = spawn(process.execPath, [WRANGLER, 'dev', '--persist-to', STATE, '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: ROOT });
server.stdout.on('data', (d) => output.push(String(d)));
server.stderr.on('data', (d) => output.push(String(d)));

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${detail}`}`);
  if (!ok) failed += 1;
};
const send = async (path_, body, raw = false) => {
  // The local server closes idle connections while the SQL checks run, so a reused one can be reset: try once more.
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await fetch(`${BASE}/api/${path_}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ? body : JSON.stringify(body) });
      return { status: res.status, body: await res.json().catch(() => null) };
    } catch (error) {
      if (attempt >= 1 || error?.cause?.code !== 'ECONNRESET') throw error;
    }
  }
};

try {
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(BASE).then((r) => r.ok, () => false)) break;
    await new Promise((r) => setTimeout(r, 500));
    if (i === 119) throw new Error('The local server did not start. Output:\n' + output.join(''));
  }

  // 0. The game itself is still served from dist/, and only POST reaches the API.
  const page = await fetch(BASE);
  check('the game page is served as a static file', page.ok && (await page.text()).includes('<div'), String(page.status));
  check('GET on the API is refused', (await fetch(`${BASE}/api/submit`)).status === 405);

  // 0b. The itch.io build calls the API from another site: only itch.io's addresses are allowed.
  const preflight = (origin) => fetch(`${BASE}/api/submit`, { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST' } });
  let pre = await preflight('https://html-classic.itch.zone');
  check('itch.io preflight allowed', pre.status === 204 && pre.headers.get('access-control-allow-origin') === 'https://html-classic.itch.zone', String(pre.status));
  pre = await preflight('https://example.com');
  check('another site gets no CORS headers', pre.status === 405 && !pre.headers.get('access-control-allow-origin'), String(pre.status));
  const cross = await fetch(`${BASE}/api/withdraw`, { method: 'POST', headers: { origin: 'https://html.itch.zone', 'content-type': 'application/json' }, body: '{"session_code":"bad"}' });
  check('itch.io can read the reply, errors included', cross.status === 400 && cross.headers.get('access-control-allow-origin') === 'https://html.itch.zone', String(cross.status));

  // 1. A first run is stored and read back.
  let r = await send('submit', record());
  check('first run accepted', r.status === 200 && r.body?.ok === true, JSON.stringify(r));
  check('one participant, one run', count('participants') === 1 && count('runs') === 1);
  const run = sql('SELECT r.*, p.session_code FROM runs r JOIN participants p ON p.id = r.participant_id')[0];
  check('run fields read back', run.session_code === CODE && run.run === 1 && run.minutes === 14 && run.ads_ignored === 2 && run.ending === allow.endings[0] && run.played_on === '2026-12-09', JSON.stringify(run));
  check('every survey answer stored', JSON.stringify(sql('SELECT question_id, value FROM survey_answers ORDER BY question_id').map((x) => [x.question_id, x.value])) === JSON.stringify(Object.entries(survey).sort()));
  check('every decision stored', sql('SELECT decision_id, option_id FROM decisions').length === decisionIds.length && sql('SELECT option_id FROM decisions WHERE decision_id = ?'.replace('?', `'${decisionIds[0]}'`))[0].option_id === decisions[decisionIds[0]]);
  const fb = Object.fromEntries(sql('SELECT kind, text FROM feedback').map((x) => [x.kind, x.text]));
  check('both written answers stored under their kind', fb.theme_opinion === `${MARKER} theme` && fb.game_feedback === `${MARKER} game`);
  check('a record without the v2 fields stores them as NULL', run.minutes_main === null && run.consent_version === null && sql('SELECT COUNT(*) AS n FROM decisions WHERE first_option_id IS NOT NULL')[0].n === 0, JSON.stringify(run));

  // 1b. Record v2: the time to the end of the main part, the consent version and the first choices.
  r = await send('submit', record({ session_code: CODE_V2, minutes_main: 11, consent_version: 'c2', decisions_first: first }));
  check('v2 record accepted', r.status === 200 && r.body?.ok === true, JSON.stringify(r));
  const runV2 = sql(`SELECT r.* FROM runs r JOIN participants p ON p.id = r.participant_id WHERE p.session_code = '${CODE_V2}'`)[0];
  check('v2: minutes_main and consent_version read back', runV2?.minutes_main === 11 && runV2?.consent_version === 'c2', JSON.stringify(runV2));
  const firstBack = Object.fromEntries(sql(`SELECT decision_id, option_id, first_option_id FROM decisions WHERE run_id = ${runV2?.id}`).map((x) => [x.decision_id, [x.option_id, x.first_option_id]]));
  check(
    'v2: decisions_first read back next to the last option',
    firstBack[changed]?.[0] === decisions[changed] && firstBack[changed]?.[1] === first[changed] && firstBack[decisionIds.find((id) => id !== changed)]?.[1] === null,
    JSON.stringify(firstBack),
  );

  // 2. A replay shares the participant, and has no survey rows.
  r = await send('submit', record({ run: 2, survey: {}, feedback: {} }));
  check('replay accepted', r.status === 200 && r.body?.ok === true, JSON.stringify(r));
  check('replay shares the participant', count('participants') === 2 && runsOf(CODE) === 2);
  check('replay has no survey rows', surveyOf(CODE) === allow.survey.length);

  // 3. Sending the same run again changes nothing.
  r = await send('submit', record({ run: 2, survey: {}, feedback: {} }));
  check('a repeated run is answered "duplicate" and adds nothing', r.status === 200 && r.body?.duplicate === true && runsOf(CODE) === 2, JSON.stringify(r));

  check('the allowlist has four survey questions and no theme D', allow.survey.length === 4 && !allow.survey.includes('S_D') && !('D' in allow.decisions), JSON.stringify(allow.survey));

  // 4. Bad input is refused and nothing is stored.
  const before = [count('participants'), count('runs'), count('decisions'), count('feedback')].join();
  const bad = [
    ['unknown option id', record({ session_code: 'ABCDEFGHJKLM', decisions: { [decisionIds[0]]: 'NOT_AN_OPTION' } })],
    ['unknown decision id', record({ session_code: 'ABCDEFGHJKLM', decisions: { made_up: 'X' } })],
    ['survey value out of range', record({ session_code: 'ABCDEFGHJKLM', survey: { [allow.survey[0]]: 6 } })],
    ['unknown survey question', record({ session_code: 'ABCDEFGHJKLM', survey: { S_Z: 3 } })],
    ['unknown field (an IP address, say)', record({ session_code: 'ABCDEFGHJKLM', ip: '1.2.3.4' })],
    ['bad session code', record({ session_code: 'short' })],
    ['unknown ending', record({ session_code: 'ABCDEFGHJKLM', ending: 'made_up_ending' })],
    ['text over 500 characters', record({ session_code: 'ABCDEFGHJKLM', feedback: { game_feedback: 'x'.repeat(501) } })],
    ['unknown feedback kind', record({ session_code: 'ABCDEFGHJKLM', feedback: { diary: 'hi' } })],
    ['run 0', record({ session_code: 'ABCDEFGHJKLM', run: 0 })],
    ['minutes_main over 240', record({ session_code: 'ABCDEFGHJKLM', minutes_main: 241 })],
    ['minutes_main not a whole number', record({ session_code: 'ABCDEFGHJKLM', minutes_main: 3.5 })],
    ['consent_version with other characters', record({ session_code: 'ABCDEFGHJKLM', consent_version: 'C2 <b>' })],
    ['decisions_first not an object', record({ session_code: 'ABCDEFGHJKLM', decisions_first: ['x'] })],
    ['decisions_first with an unknown option', record({ session_code: 'ABCDEFGHJKLM', decisions_first: { [changed]: 'NOT_AN_OPTION' } })],
    // Theme D and its survey question S_D were removed on 11 Dec 2026: an older build that still sends them is refused.
    ['theme D (removed)', record({ session_code: 'ABCDEFGHJKLM', decisions: { ...decisions, D: 'D_allow' } })],
    ['survey question S_D (removed)', record({ session_code: 'ABCDEFGHJKLM', survey: { ...survey, S_D: 3 } })],
    ['decisions_first for a decision not in "decisions"', record({ session_code: 'ABCDEFGHJKLM', decisions: { [changed]: decisions[changed] }, decisions_first: { [decisionIds.find((id) => id !== changed)]: allow.decisions[decisionIds.find((id) => id !== changed)][0] } })],
  ];
  for (const [name, body] of bad) {
    r = await send('submit', body);
    check(`refused: ${name}`, r.status === 400 && r.body?.ok === false, JSON.stringify(r));
  }
  r = await send('submit', '{not json', true);
  check('refused: malformed JSON', r.status === 400, JSON.stringify(r));
  r = await send('submit', JSON.stringify({ pad: 'x'.repeat(9000) }), true);
  check('refused: body over 8 KB', r.status === 413, JSON.stringify(r));
  check('nothing was stored by refused requests', [count('participants'), count('runs'), count('decisions'), count('feedback')].join() === before);

  // 5. The free text is never written to the server's log.
  check('no free text in the server log', !output.join('').includes(MARKER));

  // 6. Withdrawal removes everything under the code, in every table.
  const firstId = sql('SELECT id FROM participants')[0].id;
  r = await send('withdraw', { session_code: CODE_V2 });
  check('withdraw of the v2 code answers deleted: true', r.status === 200 && r.body?.ok === true && r.body?.deleted === true, JSON.stringify(r));
  r = await send('withdraw', { session_code: CODE });
  check('withdraw answers deleted: true', r.status === 200 && r.body?.ok === true && r.body?.deleted === true, JSON.stringify(r));
  check('withdraw removed every row in every table', ['participants', 'runs', 'survey_answers', 'decisions', 'feedback'].every((t) => count(t) === 0));
  r = await send('withdraw', { session_code: CODE });
  check('withdrawing again answers deleted: false', r.status === 200 && r.body?.ok === true && r.body?.deleted === false, JSON.stringify(r));
  r = await send('withdraw', { session_code: 'bad' });
  check('withdraw refuses a malformed code', r.status === 400);

  // 7. Participant numbers are never reused.
  await send('submit', record());
  check('participant numbers are not reused after a withdrawal', sql('SELECT id FROM participants')[0].id > firstId);
} catch (error) {
  console.error(error.message, error.cause ?? '');
  console.error('Server output:', output.join('').slice(-3000));
  failed += 1;
} finally {
  server.kill();
  if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/pid', String(server.pid), '/t', '/f'], { stdio: 'ignore' }); } catch { /* already stopped */ }
  }
}

console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
