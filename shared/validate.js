// Checks what the browser sends before anything touches the database. Pure code, used by the Cloudflare
// Functions and by the local test. Every failure is a short code: the body and the free text are never echoed.
// The allowlist (shared/allowlist.json) is generated from content/ by "npm run content"; nothing is hand-written.

export const MAX_BODY_BYTES = 8192;
export const MAX_TEXT = 500;
const KEYS = [
  'session_code', 'run', 'lang', 'played_on', 'minutes', 'ads_ignored', 'ending', 'survey', 'decisions', 'feedback', 'app_version',
  // Record v2 (db/migrations/0002_record_v2.sql). Optional, so a record from an older client is still accepted.
  'minutes_main', 'consent_version', 'decisions_first',
];
const FEEDBACK_KINDS = ['theme_opinion', 'game_feedback'];

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function isSessionCode(code) {
  return typeof code === 'string' && /^[A-HJ-NP-Z2-9]{12}$/.test(code);
}

/** @returns {{ ok: true, value: object } | { ok: false, error: string }} */
export function validateRecord(input, allow) {
  if (!isObject(input)) return { ok: false, error: 'shape' };
  if (Object.keys(input).some((k) => !KEYS.includes(k))) return { ok: false, error: 'unknown_field' };
  if (!isSessionCode(input.session_code)) return { ok: false, error: 'session_code' };
  if (!isInt(input.run, 1, 20)) return { ok: false, error: 'run' };
  if (!allow.langs.includes(input.lang)) return { ok: false, error: 'lang' };
  if (typeof input.played_on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.played_on) || Number.isNaN(Date.parse(input.played_on))) return { ok: false, error: 'played_on' };
  if (!isInt(input.minutes, 0, 240)) return { ok: false, error: 'minutes' };
  if (!isInt(input.ads_ignored, 0, 4)) return { ok: false, error: 'ads_ignored' };
  if (typeof input.ending !== 'string' || (input.ending !== '' && !allow.endings.includes(input.ending))) return { ok: false, error: 'ending' };
  if (typeof input.app_version !== 'string' || !/^[0-9.]{1,20}$/.test(input.app_version)) return { ok: false, error: 'app_version' };

  if (!isObject(input.survey)) return { ok: false, error: 'survey' };
  for (const [id, value] of Object.entries(input.survey)) {
    if (!allow.survey.includes(id) || !isInt(value, 1, 5)) return { ok: false, error: 'survey' };
  }

  if (!isObject(input.decisions)) return { ok: false, error: 'decisions' };
  for (const [id, option] of Object.entries(input.decisions)) {
    if (!has(allow.decisions, id) || !allow.decisions[id].includes(option)) return { ok: false, error: 'decisions' };
  }

  if (has(input, 'minutes_main') && !isInt(input.minutes_main, 0, 240)) return { ok: false, error: 'minutes_main' };
  if (has(input, 'consent_version') && (typeof input.consent_version !== 'string' || !/^[0-9a-z.-]{1,20}$/.test(input.consent_version))) {
    return { ok: false, error: 'consent_version' };
  }
  if (has(input, 'decisions_first')) {
    if (!isObject(input.decisions_first)) return { ok: false, error: 'decisions_first' };
    // Only for decisions that are also in "decisions" (already checked against the allowlist above).
    for (const [id, option] of Object.entries(input.decisions_first)) {
      if (!has(input.decisions, id) || !allow.decisions[id].includes(option)) return { ok: false, error: 'decisions_first' };
    }
  }

  if (!isObject(input.feedback)) return { ok: false, error: 'feedback' };
  const feedback = {};
  for (const [kind, text] of Object.entries(input.feedback)) {
    if (!FEEDBACK_KINDS.includes(kind) || typeof text !== 'string' || text.length > MAX_TEXT) return { ok: false, error: 'feedback' };
    if (text.trim() !== '') feedback[kind] = text.trim();
  }

  return { ok: true, value: { ...input, feedback } };
}
