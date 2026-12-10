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
  minutes: number;
  survey: Record<string, number>;
  decisions: Record<string, string>;
  ads_ignored: number;
  ending: string;
  feedback: Partial<Record<FeedbackKind, string>>;
  app_version: string;
}

const LOCAL_KEY = 'icarus.records.v1';
const DEVICE_KEY = 'icarus.device.v1';

/**
 * The random code that stands for this browser, and how many of its runs reached the server.
 * It is not made from the device, the IP address or anything else: clearing the browser's data makes a new one.
 * Every replay from this browser carries the same code and the next run number.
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

export function buildRecord(state: GameState, feedback: Partial<Record<FeedbackKind, string>>): RunRecord {
  const clean: Partial<Record<FeedbackKind, string>> = {};
  for (const [kind, text] of Object.entries(feedback) as [FeedbackKind, string][]) {
    const t = text.trim().slice(0, 500);
    if (t) clean[kind] = t;
  }
  return {
    session_code: state.session.code,
    run: state.session.run,
    lang: state.session.lang,
    played_on: new Date().toISOString().slice(0, 10),
    minutes: Math.max(1, Math.round((Date.now() - state.startedAt) / 60_000)),
    // The survey is asked once, so only the first run carries it.
    survey: state.session.run === 1 ? state.survey : {},
    decisions: state.decisions,
    ads_ignored: state.adsIgnored,
    ending: state.closingScene ?? '',
    feedback: clean,
    app_version: '1.0.0',
  };
}

function localRecords(): RunRecord[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as RunRecord[];
  } catch {
    return [];
  }
}

function storeLocal(records: RunRecord[]): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(records));
  } catch {
    // storage blocked: nothing to keep
  }
}

async function post(path: string, body: unknown): Promise<boolean> {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    // The static dev server answers unknown paths with the page itself, so check for our own reply.
    return res.ok && ((await res.json()) as { ok?: boolean }).ok === true;
  } catch {
    return false;
  }
}

/** Sends the record; if the server can't be reached, it is kept in this browser and the run number is not used up. */
export async function submitRecord(record: RunRecord): Promise<'server' | 'local'> {
  if (await post('api/submit', record)) {
    const d = device();
    saveDevice({ ...d, sent: Math.max(d.sent, record.run) });
    return 'server';
  }
  storeLocal([...localRecords().filter((r) => !(r.session_code === record.session_code && r.run === record.run)), record]);
  return 'local';
}

/**
 * Removes every answer sent under this browser's code (all its runs). On success the browser starts over with a
 * new code, so a later play counts as a first run again. Returns false if the server could not be reached.
 */
export async function withdrawRecord(code: string, onServer: boolean): Promise<boolean> {
  storeLocal(localRecords().filter((r) => r.session_code !== code));
  if (onServer && !(await post('api/withdraw', { session_code: code }))) return false;
  saveDevice({ code: newSessionCode(), sent: 0 });
  return true;
}

/** "?export" in the address: downloads the answers kept in this browser (for the researchers). */
export function exportLocalRecords(): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(localRecords(), null, 2)], { type: 'application/json' }));
  link.download = 'icarus-answers.json';
  link.click();
}
