// The calm page after the story. Fixed rules, no AI: the same choices give the same reflection.
import { el } from '../dom';
import type { Content, ReflectionRow } from '../content/types';
import { fill, uiText } from '../engine/text';
import type { GameState } from '../engine/state';
import { buildRecord, clearPending, submitRecord, withdrawRecord } from '../data/record';
import { storedAnswers } from './pre';

const THEMES = 'ABCDE';

export function showReflection(stage: HTMLElement, content: Content, state: GameState, onAgain: () => void): void {
  const ui = (key: string) => fill(uiText(content.ui, key), state.profile);
  const f = (text: string) => fill(text, state.profile);
  const screen = el('div', 'plain-screen scroll');
  const card = el('div', 'plain-card wide');
  screen.append(card);
  stage.append(screen);

  const section = (title: string, ...children: (string | HTMLElement)[]) => {
    card.append(el('h2', undefined, title));
    for (const c of children) card.append(typeof c === 'string' ? el('p', undefined, c) : c);
  };
  const list = (items: string[]) => {
    const ul = el('ul');
    ul.append(...[...new Set(items.map(f))].map((i) => el('li', undefined, i)));
    return ul;
  };

  const chosen = Object.values(state.decisions)
    .map((id) => content.reflection.rows[id])
    .filter((r): r is ReflectionRow => Boolean(r));
  const top = [...chosen].sort((a, b) => b.priority - a.priority || THEMES.indexOf(a.theme) - THEMES.indexOf(b.theme)).slice(0, 3);

  card.append(el('h1', undefined, ui('reflection_title')), el('p', undefined, ui('reflection_intro')));
  const ending = content.reflection.endings[state.closingScene ?? ''];
  if (ending) card.append(el('p', 'plain-note', f(ending)));
  section(ui('reflection_decisions'), list(chosen.map((r) => r.label)));
  section(ui('reflection_values'), list(top.map((r) => r.values)));
  if (top[0]) {
    section(ui('reflection_benefit'), f(top[0].benefit));
    section(ui('reflection_risk'), f(top[0].risk));
    section(ui('reflection_you'), list(top.map((r) => r.you)));
    section(ui('reflection_them'), list(top.map((r) => r.them)));
    section(ui('reflection_company'), list(top.map((r) => r.company)));
    const research = top.map((r) => r.research).filter((x): x is string => Boolean(x));
    if (research.length) section(ui('reflection_research'), list(research));
  }
  const happened = new Set([...Object.values(state.decisions), ...state.flags, state.closingScene ?? '']);
  const tactics = content.reflection.tactics.filter((t) => t.when.some((w) => happened.has(w)));
  if (tactics.length) section(ui('reflection_tactics'), list(tactics.map((t) => t.text)));

  const compared = content.survey.questions
    .filter((q) => state.survey[q.id])
    .map((q) => {
      // Every choice of this theme: theme B is the folders and also each locked file.
      const labels = chosen.filter((r) => r.theme === q.theme).map((r) => f(r.label));
      const did = labels.length ? ` ${ui('reflection_you_did')}: ${labels.join(' ')}` : '';
      return `${q.text} ${ui('reflection_you_said')}: ${content.survey.scale[state.survey[q.id] - 1]}.${did}`;
    });
  if (compared.length) section(ui('reflection_before'), list(compared));

  // Two optional written answers, the same questions for every player.
  const box = () => {
    const t = el('textarea');
    t.maxLength = 500;
    return t;
  };
  const themeAnswer = box();
  const gameAnswer = box();
  section(ui('feedback_theme_question'), themeAnswer, el('p', 'plain-note', ui('feedback_note')));
  section(ui('feedback_game_question'), gameAnswer, el('p', 'plain-note', ui('feedback_note')));

  const actions = el('div', 'plain-actions');
  const button = (label: string, onClick: () => void, primary = false) => {
    const b = el('button', `plain-btn${primary ? ' primary' : ''}`, label);
    b.addEventListener('click', onClick);
    return b;
  };
  actions.append(button(ui('continue'), () => (storedAnswers()?.consent ? review() : finish(ui('not_sent'))), true));
  card.append(actions);

  const finish = (message: string, code?: string) => {
    // The run is sent, kept in this browser or deliberately not sent: a refresh no longer needs to bring it back.
    clearPending();
    card.replaceChildren(el('h1', undefined, ui('sent_title')), el('p', undefined, message));
    if (code) {
      card.append(el('pre', undefined, code));
      const copyRow = el('div', 'plain-actions');
      copyRow.append(button(ui('copy'), () => void navigator.clipboard?.writeText(code)));
      card.append(copyRow);
    }
    const row = el('div', 'plain-actions');
    row.append(button(ui('start_again'), onAgain, true));
    card.append(row);
    if (code) {
      // Kept apart from "Start again", and it asks twice: it deletes what the developers need.
      const withdrawRow = el('div', 'plain-actions');
      withdrawRow.append(button(ui('withdraw'), () => confirmWithdraw(message, code)));
      card.append(withdrawRow);
    }
    screen.scrollTop = 0;
  };

  const confirmWithdraw = (message: string, code: string) => {
    card.replaceChildren(el('h1', undefined, ui('withdraw_title')), el('p', undefined, ui('withdraw_warning')));
    const row = el('div', 'plain-actions');
    const keep = button(ui('withdraw_keep'), () => finish(message, code), true);
    const remove = button(ui('withdraw_confirm'), () => {
      remove.disabled = true;
      void withdrawRecord(code).then((result) => {
        if (result === 'failed') {
          confirmWithdraw(message, code);
          card.append(el('p', 'plain-error', ui('withdraw_failed')));
        } else {
          finish(ui(result === 'deleted' ? 'withdrawn' : 'withdraw_not_found'));
        }
      });
    });
    row.append(keep, remove);
    card.append(row);
    keep.focus();
    screen.scrollTop = 0;
  };

  const review = () => {
    // "A" is decided by the ads, so it is not in decisions.yaml (BUILT_IN_DECISIONS in scripts/content-lib.mjs).
    const known = { survey: content.survey.questions.map((q) => q.id), decisions: ['A', ...Object.keys(content.decisions)] };
    const record = buildRecord(state, { theme_opinion: themeAnswer.value, game_feedback: gameAnswer.value }, storedAnswers()?.consent_version, known);
    card.replaceChildren(el('h1', undefined, ui('send_title')), el('pre', undefined, JSON.stringify(record, null, 2)));
    const row = el('div', 'plain-actions');
    const send = button(ui('send'), () => {
      send.disabled = true;
      void submitRecord(record).then((where) => finish(ui(where === 'server' ? 'sent_ok' : 'sent_local'), record.session_code));
    });
    row.append(send, button(ui('dont_send'), () => finish(ui('not_sent'))));
    card.append(row);
    screen.scrollTop = 0;
  };
}
