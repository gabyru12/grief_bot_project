// Checks what the browser sends before anything touches the database. Pure code, used by the Cloudflare
// Functions and by the local test. Every failure is a short code: the body and the free text are never echoed.
// The allowlist (shared/allowlist.json) is generated from content/ by "npm run content"; nothing is hand-written.

export const MAX_BODY_BYTES = 8192;
export const MAX_TEXT = 500;
const KEYS = ['session_code', 'run', 'lang', 'played_on', 'minutes', 'ads_ignored', 'ending', 'survey', 'decisions', 'feedback', 'app_version'];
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

  if (!isObject(input.feedback)) return { ok: false, error: 'feedback' };
  const feedback = {};
  for (const [kind, text] of Object.entries(input.feedback)) {
    if (!FEEDBACK_KINDS.includes(kind) || typeof text !== 'string' || text.length > MAX_TEXT) return { ok: false, error: 'feedback' };
    if (text.trim() !== '') feedback[kind] = text.trim();
  }

  return { ok: true, value: { ...input, feedback } };
}
