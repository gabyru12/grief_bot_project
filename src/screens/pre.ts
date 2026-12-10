// The screens before the laptop: content warning, research consent and the survey.
import { el } from '../dom';
import type { Content } from '../content/types';
import { showPlain } from './plain';

type Ui = (key: string) => string;

export interface Answers {
  consent: boolean;
  /** "consent_version" in ui.yaml when the player agreed (missing in answers stored by older builds). */
  consent_version?: string;
  survey: Record<string, number>;
}

const ANSWERS_KEY = 'icarus.pre.v1';
const CALM_KEY = 'icarus-calm';

export function applyCalm(stage: HTMLElement): void {
  stage.classList.toggle('calm', localStorage.getItem(CALM_KEY) === '1');
}

/** Consent and survey answers from an earlier run: replays don't ask again. */
export function storedAnswers(): Answers | null {
  try {
    return JSON.parse(localStorage.getItem(ANSWERS_KEY) ?? 'null') as Answers | null;
  } catch {
    return null;
  }
}

export function showIntroScreens(stage: HTMLElement, content: Content, ui: Ui, done: (answers: Answers) => void): void {
  const close = showPlain(stage, {
    title: ui('warning_title'),
    lines: [ui('warning_text'), ui('warning_fiction')],
    buttons: [
      {
        label: ui('continue'),
        primary: true,
        onClick: () => {
          localStorage.setItem(CALM_KEY, calm.checked ? '1' : '0');
          applyCalm(stage);
          close();
          const earlier = storedAnswers();
          if (earlier) done(earlier);
          else consent();
        },
      },
    ],
  });
  const row = el('label', 'check-row');
  const calm = el('input');
  calm.type = 'checkbox';
  calm.checked = localStorage.getItem(CALM_KEY) === '1';
  row.append(calm, ui('reduce_flashing'));
  const card = stage.querySelector('.plain-card')!;
  card.insertBefore(row, card.querySelector('.plain-actions'));

  const consent = () => {
    const answer = (agreed: boolean) => (closeConsent: () => void) => {
      closeConsent();
      survey(agreed);
    };
    showPlain(stage, {
      title: ui('consent_title'),
      lines: ['consent_intro', 'consent_code', 'consent_not_saved', 'consent_where', 'consent_withdraw', 'consent_free_text', 'consent_age'].map(ui),
      buttons: [
        { label: ui('agree'), onClick: answer(true) },
        { label: ui('disagree'), onClick: answer(false) },
      ],
    });
  };

  const survey = (agreed: boolean) => {
    const screen = el('div', 'plain-screen scroll');
    const form = el('form', 'plain-card wide');
    form.append(el('h1', undefined, ui('survey_title')));
    for (const q of content.survey.questions) {
      const set = el('fieldset', 'survey-q');
      set.append(el('legend', undefined, q.text));
      content.survey.scale.forEach((word, i) => {
        const label = el('label');
        const radio = el('input');
        radio.type = 'radio';
        radio.name = q.id;
        radio.value = String(i + 1);
        label.append(radio, ` ${word}`);
        set.append(label);
      });
      form.append(set);
    }
    const error = el('div', 'plain-error');
    const actions = el('div', 'plain-actions');
    actions.append(el('button', 'plain-btn primary', ui('continue')));
    form.append(error, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      if (content.survey.questions.some((q) => !data.get(q.id))) {
        error.textContent = ui('survey_missing');
        return;
      }
      const answers: Answers = { consent: agreed, survey: Object.fromEntries(content.survey.questions.map((q) => [q.id, Number(data.get(q.id))])) };
      // Read straight from the content: a missing key must not turn into the key's own name.
      const version = content.ui.consent_version;
      if (agreed && version) answers.consent_version = version;
      localStorage.setItem(ANSWERS_KEY, JSON.stringify(answers));
      screen.remove();
      done(answers);
    });
    screen.append(form);
    stage.append(screen);
  };
}
