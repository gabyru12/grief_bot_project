// "npm run stats -- --remote": the results for the class discussion, as plain text for a projected screen.
// Only first runs (run = 1) count: replays are left out. Read-only (SELECT only, scripts/d1.mjs); no session codes,
// no free text. Use --local [--persist-to dir] to read a local test database instead.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, d1Query } from './d1.mjs';

const query = d1Query(process.argv.slice(2), 'Say where to read from: npm run stats -- --remote   (or --local [--persist-to <dir>] for a test database)');
const allow = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared', 'allowlist.json'), 'utf8'));
/** Below this many participants, only counts are shown: averages and medians of a handful of people mislead. */
const MIN_FOR_AVERAGES = 5;

const runs = query('SELECT id, participant_id, minutes, minutes_main, ads_ignored, ending FROM runs WHERE run = 1');
const decisions = query('SELECT d.run_id, d.decision_id, d.option_id, d.first_option_id FROM decisions d JOIN runs r ON r.id = d.run_id WHERE r.run = 1');
const survey = query('SELECT s.run_id, s.question_id, s.value FROM survey_answers s JOIN runs r ON r.id = s.run_id WHERE r.run = 1');
const replays = query('SELECT COUNT(*) AS n FROM runs WHERE run > 1')[0]?.n ?? 0;

const n = runs.length;
const full = n >= MIN_FOR_AVERAGES;
const chosen = new Map(runs.map((r) => [r.id, {}])); // run id → { decision id → option id }
for (const d of decisions) chosen.get(d.run_id)[d.decision_id] = d.option_id;
const answers = new Map(runs.map((r) => [r.id, {}])); // run id → { question id → 1..5 }
for (const s of survey) answers.get(s.run_id)[s.question_id] = s.value;

// ─── formatting ─────────────────────────────────────────────────────────────

const out = [];
const line = (text = '') => out.push(text);
const heading = (text) => line(`\n${text}\n${'─'.repeat(text.length)}`);
const pct = (k, of) => (of ? ` ${String(Math.round((100 * k) / of)).padStart(3)}%` : '');
const bar = (k, of) => (of ? `  ${'█'.repeat(Math.round((20 * k) / of))}` : '');
/** One row of counts: "label   12  40%  ████████". Percentages and bars only when there are enough people. */
const row = (label, k, of) => line(`  ${label.padEnd(26)} ${String(k).padStart(4)}${full ? pct(k, of) + bar(k, of) : ''}`);
const count = (items, key) => items.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map());
const median = (values) => {
  const v = values.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};
const short = (option) => option.replace(/^F_[a-z]+_/, ''); // F_cousin_share → share

// ─── the results ────────────────────────────────────────────────────────────

line('THE ICARUS DILEMMA: RESULTS (first runs only)');
line(`Participants: ${n}${replays ? `   (replays left out: ${replays})` : ''}`);
if (!full) {
  line(`\n!! Fewer than ${MIN_FOR_AVERAGES} participants: only counts are shown (no percentages, averages or medians).`);
}
if (n === 0) {
  console.log(out.join('\n'));
  process.exit(0);
}

const withA = [...chosen.values()];
heading('A. Install OTTO?');
const aCounts = count(withA, (c) => c.A ?? '(not reached)');
for (const option of allow.decisions.A) row(option, aCounts.get(option) ?? 0, n);
if (aCounts.get('(not reached)')) row('(not reached)', aCounts.get('(not reached)'), n);
const installers = runs.filter((r) => chosen.get(r.id).A === 'A_install');
if (installers.length) {
  line('  Ads ignored before installing:');
  const ads = count(installers, (r) => r.ads_ignored);
  for (const k of [...ads.keys()].sort((a, b) => a - b)) row(`  ${k} ad${k === 1 ? '' : 's'}`, ads.get(k), installers.length);
}

heading('The three files, by route');
const files = Object.keys(allow.decisions).filter((id) => id.startsWith('file_'));
for (const [route, label] of [['A_install', 'With OTTO installed (A_install)'], ['A_refuse', 'OTTO refused (A_refuse)']]) {
  const group = withA.filter((c) => c.A === route);
  line(`  ${label}: ${group.length}`);
  for (const file of files) {
    const met = group.filter((c) => c[file]);
    if (!met.length) continue;
    const byOption = count(met, (c) => short(c[file]));
    line(`    ${file.replace(/^file_/, '')}: ${[...byOption].sort((a, b) => b[1] - a[1]).map(([o, k]) => `${o} ${k}`).join(', ')}`);
  }
}

for (const id of ['C', 'E'].filter((id) => allow.decisions[id])) {
  const met = withA.filter((c) => c[id]);
  heading(`${id}  (${met.length} reached it)`);
  const byOption = count(met, (c) => c[id]);
  for (const option of allow.decisions[id]) row(option, byOption.get(option) ?? 0, met.length);
}

heading('Endings');
const endings = count(runs, (r) => r.ending || '(none)');
for (const [ending, k] of [...endings].sort((a, b) => b[1] - a[1])) row(ending, k, n);

heading('Changed their mind (first choice different from the last)');
for (const id of Object.keys(allow.decisions)) {
  const known = decisions.filter((d) => d.decision_id === id && d.first_option_id !== null);
  if (!known.length) continue;
  const changed = known.filter((d) => d.first_option_id !== d.option_id).length;
  line(`  ${id.padEnd(26)} ${String(changed).padStart(4)} of ${known.length}`);
}
const unknownFirst = decisions.filter((d) => d.first_option_id === null).length;
if (unknownFirst) line(`  (${unknownFirst} decisions came from an older version of the game, with no first choice)`);

if (full) {
  heading('Survey before playing (average, 1 = disagree … 5 = agree; "agree" = "I would resist"), by the choice in the game');
  for (const theme of 'ABCDE') {
    const question = `S_${theme}`;
    if (!allow.survey.includes(question) || !allow.decisions[theme]) continue;
    const parts = allow.decisions[theme].map((option) => {
      const values = runs.filter((r) => chosen.get(r.id)[theme] === option && answers.get(r.id)[question]).map((r) => answers.get(r.id)[question]);
      return values.length ? `${option} ${(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)} (n=${values.length})` : `${option} – (n=0)`;
    });
    line(`  ${question} by ${theme}:  ${parts.join('   ')}`);
  }

  heading('Time (median)');
  const m = median(runs.map((r) => r.minutes));
  const mm = median(runs.map((r) => r.minutes_main));
  line(`  Whole session, to the "what will be sent" screen: ${m ?? '–'} min`);
  line(`  The game itself, to the end of the main part:     ${mm ?? '–'} min${mm === null ? ' (not recorded by older versions)' : ''}`);
}

console.log(out.join('\n'));
