// "npm run export -- --remote": writes pseudonymised CSV files of the research database into exports/ (git-ignored).
// The session code (the withdrawal key) is never written: players appear as a stable participant number, and
// replays share their participant's number and carry their own "run" (run = 1 is the main analysis).
// Read-only: it only runs SELECT queries, with your own Cloudflare login (wrangler). Use --local [--persist-to dir]
// to export a local test database instead.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

if (flag('--local') === flag('--remote')) {
  console.error('Say where to read from: npm run export -- --remote   (or --local [--persist-to <dir>] for a test database)');
  process.exit(1);
}

const query = (command) => {
  const run = ['d1', 'execute', 'icarus-dilemma', flag('--remote') ? '--remote' : '--local', '--json', '--command', command];
  if (value('--persist-to')) run.push('--persist-to', value('--persist-to'));
  return JSON.parse(execFileSync(process.execPath, [WRANGLER, ...run], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] }))[0].results;
};

/** One CSV cell. A text starting with = + - @ would run as a formula in a spreadsheet, so it gets a leading apostrophe. */
const cell = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (columns, rows) => `﻿${[columns, ...rows.map((r) => columns.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

const allow = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared', 'allowlist.json'), 'utf8'));
const runs = query('SELECT id, participant_id AS participant, run, lang, played_on, minutes, minutes_main, ads_ignored, ending, app_version, consent_version FROM runs ORDER BY participant_id, run');
const survey = query('SELECT r.participant_id AS participant, r.run, s.question_id, s.value FROM survey_answers s JOIN runs r ON r.id = s.run_id ORDER BY r.participant_id, r.run, s.question_id');
const decisions = query('SELECT r.participant_id AS participant, r.run, d.decision_id, d.option_id, d.first_option_id FROM decisions d JOIN runs r ON r.id = d.run_id ORDER BY r.participant_id, r.run, d.decision_id');
const feedback = query('SELECT r.participant_id AS participant, r.run, f.kind, f.text FROM feedback f JOIN runs r ON r.id = f.run_id ORDER BY r.participant_id, r.run, f.kind');

const key = (x) => `${x.participant}/${x.run}`;
const wide = runs.map(({ id, ...r }) => ({ ...r }));
const byKey = new Map(wide.map((r) => [key(r), r]));
for (const s of survey) byKey.get(key(s))[s.question_id] = s.value;
// "first_<decision>": the first option chosen (it differs from the last one if the game or the player changed it; empty in records from before v2).
for (const d of decisions) Object.assign(byKey.get(key(d)), { [d.decision_id]: d.option_id, [`first_${d.decision_id}`]: d.first_option_id });
const decisionColumns = Object.keys(allow.decisions);
const columns = [
  'participant', 'run', 'lang', 'played_on', 'minutes', 'minutes_main', 'ads_ignored', 'ending', 'app_version', 'consent_version',
  ...allow.survey, ...decisionColumns, ...decisionColumns.map((id) => `first_${id}`),
];

const out = path.join(ROOT, 'exports');
fs.mkdirSync(out, { recursive: true });
const write = (name, text) => fs.writeFileSync(path.join(out, name), text);
write('runs_wide.csv', csv(columns, wide));
write('survey_answers.csv', csv(['participant', 'run', 'question_id', 'value'], survey));
write('decisions.csv', csv(['participant', 'run', 'decision_id', 'option_id', 'first_option_id'], decisions));
// The free text is kept in its own file, apart from the numbers.
write('feedback.csv', csv(['participant', 'run', 'kind', 'text'], feedback));

console.log(`Wrote ${runs.length} run(s), ${survey.length} survey answers, ${decisions.length} decisions and ${feedback.length} written answer(s) to exports/.`);
console.log('The files hold no session codes. feedback.csv is free text from players: read it before sharing it.');
