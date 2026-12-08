// What is saved about a finished run, and where it goes. Never names, pronouns or device details.
import type { GameState } from '../engine/state';

export interface RunRecord {
  session_code: string;
  lang: string;
  played_on: string;
  minutes: number;
  survey: Record<string, number>;
  decisions: Record<string, string>;
  ads_ignored: number;
  ending: string;
  free_text: string;
  app_version: string;
}

const LOCAL_KEY = 'icarus.records.v1';

export function buildRecord(state: GameState, freeText: string): RunRecord {
  return {
    session_code: state.session.code,
    lang: state.session.lang,
    played_on: new Date().toISOString().slice(0, 10),
    minutes: Math.max(1, Math.round((Date.now() - state.startedAt) / 60_000)),
    survey: state.survey,
    decisions: state.decisions,
    ads_ignored: state.adsIgnored,
    ending: state.closingScene ?? '',
    free_text: freeText.slice(0, 500),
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

/** Sends the record; if the server can't be reached, it is kept in this browser. */
export async function submitRecord(record: RunRecord): Promise<'server' | 'local'> {
  if (await post('api/submit', record)) return 'server';
  storeLocal([...localRecords(), record]);
  return 'local';
}

export async function withdrawRecord(code: string): Promise<void> {
  storeLocal(localRecords().filter((r) => r.session_code !== code));
  await post('api/withdraw', { session_code: code });
}

/** "?export" in the address: downloads the answers kept in this browser (for the researchers). */
export function exportLocalRecords(): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(localRecords(), null, 2)], { type: 'application/json' }));
  link.download = 'icarus-answers.json';
  link.click();
}
