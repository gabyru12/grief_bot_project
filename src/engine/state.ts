import type { Profile } from '../content/types';

export interface ChatLine {
  speaker: 'friend' | 'otto' | 'player';
  text: string;
}

export interface Session {
  code: string;
  run: number;
  lang: string;
}

export interface GameState {
  session: Session;
  /** Names and pronouns stay in memory only; the study log must not include them. */
  profile: Profile;
  chapter: string;
  flags: string[];
  opened: string[];
  fed: string[];
  ottoInstalled: boolean;
  route: 'none' | 'ethic' | 'otto';
  adsShown: number;
  adsIgnored: number;
  granted: string[];
  deletedCategories: string[];
  deletedFiles: string[];
  decisions: Record<string, { first: string; final: string }>;
  chatLog: ChatLine[];
  captchaSelections: Record<string, number[]>;
}

// 32 characters (no I, O, 0, 1), so every random byte maps evenly with `& 31`.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newSessionCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join('');
}

export function freshState(profile: Profile, session: Session, chapter: string): GameState {
  return {
    session,
    profile,
    chapter,
    flags: [],
    opened: [],
    fed: [],
    ottoInstalled: false,
    route: 'none',
    adsShown: 0,
    adsIgnored: 0,
    granted: [],
    deletedCategories: [],
    deletedFiles: [],
    decisions: {},
    chatLog: [],
    captchaSelections: {},
  };
}

