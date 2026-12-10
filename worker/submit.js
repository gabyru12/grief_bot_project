// Worker route: POST /api/submit stores one finished run in D1 (binding "DB", db/migrations/).
// It never logs the request body or any free text, and it answers with short codes only.
import allow from '../shared/allowlist.json';
import { MAX_BODY_BYTES, validateRecord } from '../shared/validate.js';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY_BYTES) return reply({ ok: false, error: 'too_large' }, 413);
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) return reply({ ok: false, error: 'too_large' }, 413);

  let input;
  try {
    input = JSON.parse(body);
  } catch {
    return reply({ ok: false, error: 'json' }, 400);
  }
  const checked = validateRecord(input, allow);
  if (!checked.ok) return reply({ ok: false, error: checked.error }, 400);
  const r = checked.value;

  const db = env.DB;
  const run = '(SELECT r.id FROM runs r JOIN participants p ON p.id = r.participant_id WHERE p.session_code = ?1 AND r.run = ?2)';
  const statements = [
    db.prepare('INSERT OR IGNORE INTO participants (session_code) VALUES (?1)').bind(r.session_code),
    // A second send of the same run breaks UNIQUE (participant_id, run): the batch rolls back and we answer "duplicate".
    db
      .prepare(
        'INSERT INTO runs (participant_id, run, lang, played_on, minutes, ads_ignored, ending, app_version, minutes_main, consent_version) ' +
          'SELECT id, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10 FROM participants WHERE session_code = ?1',
      )
      .bind(r.session_code, r.run, r.lang, r.played_on, r.minutes, r.ads_ignored, r.ending, r.app_version, r.minutes_main ?? null, r.consent_version ?? null),
    ...Object.entries(r.survey).map(([id, value]) =>
      db.prepare(`INSERT INTO survey_answers (run_id, question_id, value) VALUES (${run}, ?3, ?4)`).bind(r.session_code, r.run, id, value),
    ),
    ...Object.entries(r.decisions).map(([id, option]) =>
      db
        .prepare(`INSERT INTO decisions (run_id, decision_id, option_id, first_option_id) VALUES (${run}, ?3, ?4, ?5)`)
        .bind(r.session_code, r.run, id, option, r.decisions_first?.[id] ?? null),
    ),
    ...Object.entries(r.feedback).map(([kind, text]) =>
      db.prepare(`INSERT INTO feedback (run_id, kind, text) VALUES (${run}, ?3, ?4)`).bind(r.session_code, r.run, kind, text),
    ),
  ];

  try {
    await db.batch(statements);
  } catch (error) {
    // Only the kind of failure is looked at; the message (which could echo values) is never logged.
    if (/UNIQUE/i.test(String(error?.message))) return reply({ ok: true, duplicate: true });
    return reply({ ok: false, error: 'database' }, 500);
  }
  return reply({ ok: true });
}
