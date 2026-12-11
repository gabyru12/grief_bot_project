// DEV ONLY (npm run dev): "?ending2" in the address (or ?ending2=he, she or they: the friend's pronouns)
// starts a run at ending 2, as if the player had just chosen "Keep OTTO" with two files held back.
// main.ts imports this module only inside `if (import.meta.env.DEV)`, so the production build leaves it out.
import type { Content, Pronouns } from '../content/types';
import type { GameEvent } from '../engine/bus';
import { freshState, type GameState, type Session } from '../engine/state';

/** The choices of a run that reaches ending 2: OTTO installed, one file shared, two kept private. */
const CHOICES: Record<string, string> = {
  A: 'A_install',
  B: 'B_allow',
  file_cousin_chat: 'F_cousin_share',
  file_best_friend_chat: 'F_bestfriend_private',
  file_diary: 'F_diary_private',
  C: 'C_check',
  E: 'E_keep',
};

export function ending2Start(content: Content, pronouns: string | null, session: Session): { state: GameState; resume: GameEvent } {
  const friend: Pronouns = pronouns === 'he' || pronouns === 'they' ? pronouns : 'she';
  const state = freshState({ player: { name: 'Sam', pronouns: 'they' }, friend: { name: 'Robin', pronouns: friend } }, session);
  for (const [id, option] of Object.entries(CHOICES)) {
    if (id !== 'A' && !content.decisions[id]) console.warn(`[ending2] decision "${id}" no longer exists`);
    state.decisions[id] = option;
    state.decisionsFirst[id] = option;
  }
  state.unlocked = ['lockscreen', 'Documents/Chats/chat_cousin.txt', 'Documents/Chats/chat_best_friend.txt', 'Documents/Personal/diary.txt'];
  // The flags the story has set by the time E is asked at the end of C (triggers.yaml).
  state.flags = ['ads_over', 'c_started', 'c_decided', 'c_done'];
  state.ottoInstalled = true;
  state.objective = 'feed_otto';
  state.closingScene = 'closing_otto_kept';
  // Resuming plays the E choice again: "end_kept" starts ending 2's chat.
  return { state, resume: { event: 'decision_made', decision: 'E', option: 'E_keep' } };
}

/** "?ads": a run that is about to see OTTO's first ad (a file was just decided, OTTO is not installed). */
export function adsStart(content: Content, session: Session): { state: GameState; resume: GameEvent } {
  const state = freshState({ player: { name: 'Sam', pronouns: 'they' }, friend: { name: 'Robin', pronouns: 'she' } }, session);
  state.decisions.file_cousin_chat = 'F_cousin_private';
  state.decisionsFirst.file_cousin_chat = 'F_cousin_private';
  state.unlocked = ['lockscreen'];
  state.objective = 'go_through_files';
  void content;
  return { state, resume: { event: 'decision_made', decision: 'file_cousin_chat', option: 'F_cousin_private' } };
}
