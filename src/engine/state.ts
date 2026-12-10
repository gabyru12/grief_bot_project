import type { Profile } from '../content/types';
import type { GameEvent } from './bus';

export interface ChatLine {
  speaker: 'friend' | 'otto' | 'player';
  text: string;
}

export interface Session {
  code: string;
  run: number;
  lang: string;
}

/** Everything about a run. The whole object is saved, so a refresh brings the run back. */
export interface GameState {
  session: Session;
  /** Names and pronouns: stay in this browser, never sent. */
  profile: Profile;
  /** The 5 survey answers (filled in step 4). */
  survey: Record<string, number>;
  /** Current objective id (objectives.yaml), or null before the first one. */
  objective: string | null;
  flags: string[];
  opened: string[];
  /** Puzzles solved: "lockscreen" and the paths of unlocked files. */
  unlocked: string[];
  deleted: string[];
  /** How many OTTO ads the player has ignored (theme A). */
  adsIgnored: number;
  ottoInstalled: boolean;
  /** Decision id → the option chosen last. A is set by the ads (A_install / A_refuse). Write it with Game.setDecision. */
  decisions: Record<string, string>;
  /** Decision id → the option chosen the first time (a captcha cancelled or a late "Yes" can change it later). */
  decisionsFirst: Record<string, string>;
  /** OTTO's chat as shown, so a resumed run can redraw it. */
  chatLog: ChatLine[];
  chat: {
    /** Conversations already started (each plays once). */
    started: string[];
    /** Conversations waiting to play, in order. */
    queue: string[];
    /** The conversation playing now and its next line. */
    active: { id: string; line: number } | null;
  };
  /** Ids of `once` triggers that have already fired. */
  firedTriggers: string[];
  /** True after the developers' "the game is over" message. */
  mainPartOver: boolean;
  /** The dialogue.yaml entry played after Shut down at the end ("set_closing_scene"). */
  closingScene: string | null;
  /** When the run began (ms). Only the minutes played are ever sent. */
  startedAt: number;
  /** When the main part ended (ms), or null before. Only the minutes are ever sent. */
  mainEndedAt: number | null;
}

/**
 * A save: the state at the last safe point (game start, a decision taken, an ad ignored, a puzzle solved)
 * and the event that happened there. Resuming restores the state and plays that event again,
 * so whatever the story does after it (thoughts, the next objective…) happens again.
 */
export interface SaveData {
  version: 2;
  state: GameState;
  resume: GameEvent | null;
}

const SAVE_KEY = 'icarus.save.v2';
const OLD_SAVE_KEYS = ['icarus.save.v1'];
// 32 characters (no I, O, 0, 1), so every random byte maps evenly with `& 31`.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newSessionCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join('');
}

export function freshState(profile: Profile, session: Session): GameState {
  return {
    session,
    profile,
    survey: {},
    objective: null,
    flags: [],
    opened: [],
    unlocked: [],
    deleted: [],
    adsIgnored: 0,
    ottoInstalled: false,
    decisions: {},
    decisionsFirst: {},
    chatLog: [],
    chat: { started: [], queue: [], active: null },
    firedTriggers: [],
    mainPartOver: false,
    closingScene: null,
    startedAt: Date.now(),
    mainEndedAt: null,
  };
}

export function saveGame(state: GameState, resume: GameEvent | null): void {
  const data: SaveData = { version: 2, state, resume };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage may be blocked (private window): the game still works, it just can't resume.
  }
}

export function loadGame(): SaveData | null {
  try {
    for (const key of OLD_SAVE_KEYS) localStorage.removeItem(key);
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    const s = data?.state;
    if (data?.version !== 2 || !s?.profile?.player?.name || !s.profile.friend?.name || !s.session?.code) return null;
    // Fill in anything a save from an older build of this version may lack.
    const fresh = freshState(s.profile, s.session);
    return { version: 2, state: { ...fresh, ...s, chat: { ...fresh.chat, ...s.chat } }, resume: data.resume ?? null };
  } catch {
    return null;
  }
}

/** Deletes names and progress from this browser. */
export function wipeProgress(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
    for (const key of OLD_SAVE_KEYS) localStorage.removeItem(key);
  } catch {
    // nothing stored
  }
}
