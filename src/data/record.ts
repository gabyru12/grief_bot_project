// What is saved about a finished run, and where it goes. Never names, pronouns or device details.
// The only identifier is a random code made in this browser (see "device" below).
import type { GameState } from '../engine/state';
import { newSessionCode } from '../engine/state';

export type FeedbackKind = 'theme_opinion' | 'game_feedback';

export interface RunRecord {
  session_code: string;
  run: number;
  lang: string;
  played_on: string;
  /** From the names screen to the summary screen. */
  minutes: number;
  /** From the names screen to the end of the main part (left out if unknown). */
  minutes_main?: number;
  survey: Record<string, number>;
  /** The last option chosen for each decision. */
  decisions: Record<string, string>;
  /** The first option chosen for each decision (the same as "decisions" unless it was changed later). */
  decisions_first: Record<string, string>;
  ads_ignored: number;
  ending: string;
  feedback: Partial<Record<FeedbackKind, string>>;
  /** When this build was made (vite.config.ts), "YYYY.MM.DD.HHmm" in UTC. */
  app_version: string;
  /** The consent text the player agreed to ("consent_version" in ui.yaml), if known. */
  consent_version?: string;
}

const LOCAL_KEY = 'icarus.records.v1';
const DEVICE_KEY = 'icarus.device.v1';
const PENDING_KEY = 'icarus.pending.v1';
/** The validator refuses more (shared/validate.js), so a tab left open for days still sends. */
const MAX_MINUTES = 240;

/**
 * The random code that stands for this browser, and how many of its run numbers are used up.
 * It is not made from the device, the IP address or anything else: clearing the browser's data makes a new one.
 * Every replay from this browser carries the same code and the next run number.
 * "sent" counts runs sent to the server and runs kept in this browser to send later, so two records never share a number.
 */
interface Device {
  code: string;
  sent: number;
}

export function device(): Device {
  try {
    const stored = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null') as Device | null;
    if (stored && /^[A-Z2-9]{12}$/.test(stored.code) && Number.isInteger(stored.sent) && stored.sent >= 0) return stored;
  } catch {
    // fall through: make a new one
  }
  const fresh: Device = { code: newSessionCode(), sent: 0 };
  saveDevice(fresh);
  return fresh;
}

function saveDevice(d: Device): void {
  try {
    localStorage.setItem(DEVICE_KEY, JSON.stringify(d));
  } catch {
    // storage blocked: every run then looks like a first run from a new browser
  }
}

/** Marks a run number as used, so the next run from this browser gets the next one. */
function useRun(run: number): void {
  const d = device();
  saveDevice({ ...d, sent: Math.max(d.sent, run) });
}

const minutesSince = (from: number, to: number) => Math.min(MAX_MINUTES, Math.max(1, Math.round((to - from) / 60_000)));

/**
 * The survey questions and decisions this build asks. A save or survey answers from an older build can
 * hold ones it no longer asks (theme D and S_D were removed on 11 Dec 2026); the server refuses a record
 * with an unknown id, so those are left out.
 */
export interface KnownIds {
  survey: string[];
  decisions: string[];
}

const only = <T>(values: Record<string, T>, ids?: string[]): Record<string, T> =>
  ids ? Object.fromEntries(Object.entries(values).filter(([id]) => ids.includes(id))) : values;

export function buildRecord(state: GameState, feedback: Partial<Record<FeedbackKind, string>>, consentVersion?: string, known?: KnownIds): RunRecord {
  const clean: Partial<Record<FeedbackKind, string>> = {};
  for (const [kind, text] of Object.entries(feedback) as [FeedbackKind, string][]) {
    const t = text.trim().slice(0, 500);
    if (t) clean[kind] = t;
  }
  const decisions = only(state.decisions, known?.decisions);
  const record: RunRecord = {
    session_code: state.session.code,
    run: state.session.run,
    lang: state.session.lang,
    played_on: new Date().toISOString().slice(0, 10),
    minutes: minutesSince(state.startedAt, Date.now()),
    // The survey is asked once, so only the first run carries it.
    survey: state.session.run === 1 ? only(state.survey, known?.survey) : {},
    decisions,
    // Only decisions that are also in "decisions" (a save from an older build has no first choices).
    decisions_first: Object.fromEntries(Object.entries(state.decisionsFirst ?? {}).filter(([id]) => id in decisions)),
    ads_ignored: state.adsIgnored,
    ending: state.closingScene ?? '',
    feedback: clean,
    app_version: __APP_VERSION__,
  };
  if (state.mainEndedAt) record.minutes_main = minutesSince(state.startedAt, state.mainEndedAt);
  if (consentVersion) record.consent_version = consentVersion;
  return record;
}

// ─── records kept in this browser ───────────────────────────────────────────

export function localRecords(): RunRecord[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as RunRecord[];
  } catch {
    return [];
  }
}

function storeLocal(records: RunRecord[]): void {
  try {
    if (records.length) localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
    else localStorage.removeItem(LOCAL_KEY);
  } catch {
    // storage blocked: nothing to keep
  }
}

// ─── a finished run whose end screen hasn't been left yet ────────────────────

/** Kept from Shut down until the end screen is left, so a refresh or a closed tab can't lose the run. */
export function savePending(state: GameState): void {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ version: 1, state }));
  } catch {
    // storage blocked: the run can only be sent in this page load
  }
}

export function loadPending(): GameState | null {
  try {
    const data = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as { version?: number; state?: GameState } | null;
    const s = data?.version === 1 ? data.state : null;
    if (!s?.session?.code || !s.profile?.friend?.name || !s.mainPartOver) return null;
    return { ...s, decisionsFirst: s.decisionsFirst ?? {}, mainEndedAt: s.mainEndedAt ?? null };
  } catch {
    return null;
  }
}

export function clearPending(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // nothing stored
  }
}

// ─── the server ─────────────────────────────────────────────────────────────

/** POSTs to our own API (on another site in the itch.io build). The reply's body, or null if there is no answer from our server. */
async function post(path: string, body: unknown): Promise<{ ok?: boolean; deleted?: boolean } | null> {
  try {
    const res = await fetch(`${__API_BASE__}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    // The static dev server answers unknown paths with the page itself, so check for our own reply.
    const reply = (await res.json()) as { ok?: boolean; deleted?: boolean };
    return res.ok && reply?.ok === true ? reply : null;
  } catch {
    return null;
  }
}

/** Sends the record; if the server can't be reached, it is kept in this browser to be offered again on the next visit. */
export async function submitRecord(record: RunRecord): Promise<'server' | 'local'> {
  // The run number is used either way, so a later run never collides with this one.
  useRun(record.run);
  if (await post('api/submit', record)) return 'server';
  storeLocal([...localRecords().filter((r) => !(r.session_code === record.session_code && r.run === record.run)), record]);
  return 'local';
}

/** Tries to send every record kept in this browser. Those the server accepts (or already had) are removed. */
export async function resendLocal(): Promise<{ sent: number; left: number }> {
  let left = localRecords();
  let sent = 0;
  for (const record of [...left]) {
    if (!(await post('api/submit', record))) continue;
    sent += 1;
    left = left.filter((r) => r !== record);
    storeLocal(left);
  }
  return { sent, left: left.length };
}

/**
 * Removes every answer sent under this browser's code (all its runs), on the server and in this browser.
 * "failed": the server could not be reached, and nothing was removed anywhere. Otherwise the browser starts over
 * with a new code, so a later play counts as a first run again.
 */
export async function withdrawRecord(code: string): Promise<'deleted' | 'not_found' | 'failed'> {
  const reply = await post('api/withdraw', { session_code: code });
  if (!reply) return 'failed';
  const before = localRecords();
  const kept = before.filter((r) => r.session_code !== code);
  storeLocal(kept);
  saveDevice({ code: newSessionCode(), sent: 0 });
  return reply.deleted || kept.length < before.length ? 'deleted' : 'not_found';
}

/** "?export" in the address: downloads the answers kept in this browser (for the researchers). */
export function exportLocalRecords(): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(localRecords(), null, 2)], { type: 'application/json' }));
  link.download = 'icarus-answers.json';
  link.click();
}
