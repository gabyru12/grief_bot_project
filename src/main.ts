import './styles.css';
import { loadContent } from './content/load';
import type { Content } from './content/types';
import { el, sleep } from './dom';
import type { GameEvent } from './engine/bus';
import { uiText } from './engine/text';
import { freshState, loadGame, wipeProgress, type GameState } from './engine/state';
import { createStage } from './os/stage';
import { areClicksMuted, enableClickSounds, setClicksMuted, unlockAudio } from './os/sound';
import { DialogueBox, dialogueHost } from './os/dialogue';
import { Game } from './game';
import { showSetup } from './screens/setup';
import { applyCalm, showIntroScreens } from './screens/pre';
import { showReflection } from './screens/reflection';
import { device, exportLocalRecords, loadPending, localRecords, resendLocal, savePending } from './data/record';
import { showPlain } from './screens/plain';

let content: Content;
let stage: HTMLElement;
let game: Game | null = null;

const ui = (key: string, vars?: Record<string, string | number>) => uiText(content.ui, key, vars);

async function main(): Promise<void> {
  const app = document.getElementById('app')!;
  const lang = new URLSearchParams(window.location.search).get('lang') ?? 'en';
  try {
    content = await loadContent(lang);
  } catch (err) {
    console.error(err);
    app.textContent = 'The game content could not be loaded.';
    return;
  }
  document.documentElement.lang = content.lang;
  applyTheme();

  const refs = createStage(app);
  stage = refs.stage;
  refs.tooSmall.textContent = ui('too_small');

  window.addEventListener('pointerdown', unlockAudio, true);
  enableClickSounds();
  refs.overlay.append(clickSoundButton());

  applyCalm(stage);
  if (new URLSearchParams(window.location.search).has('export')) exportLocalRecords();

  // DEV ONLY: "?ending2" jumps to ending 2 (src/dev/ending2.ts). Not in the production build.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('ending2')) {
    const { ending2Start } = await import('./dev/ending2');
    const known = device();
    const start = ending2Start(content, new URLSearchParams(window.location.search).get('ending2'), { code: known.code, run: known.sent + 1, lang: content.lang });
    startGame(start.state, start.resume);
    return;
  }

  // DEV ONLY: "?ads" jumps to OTTO's first ad.
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('ads')) {
    const { adsStart } = await import('./dev/ending2');
    const known = device();
    const start = adsStart(content, { code: known.code, run: known.sent + 1, lang: content.lang });
    startGame(start.state, start.resume);
    return;
  }

  // A refresh brings the run back from its last save point, or a finished run back to its end screen.
  const saved = loadGame();
  const pending = saved ? null : loadPending();
  if (saved) startGame(saved.state, saved.resume);
  else if (pending) showReflection(stage, content, pending, showSetupScreen);
  else if (localRecords().length) showResendScreen();
  else showSetupScreen();
}

/** Answers from earlier games that never reached the server: offered once each time the game opens. */
function showResendScreen(): void {
  let busy = false;
  showPlain(stage, {
    title: ui('resend_title'),
    lines: [ui('resend_text', { n: localRecords().length })],
    buttons: [
      {
        label: ui('resend_send'),
        primary: true,
        onClick: (close) => {
          if (busy) return;
          busy = true;
          void resendLocal().then(({ left }) => {
            close();
            showPlain(stage, {
              title: ui('resend_title'),
              lines: [ui(left ? 'resend_failed' : 'resend_ok')],
              buttons: [{ label: ui('continue'), primary: true, onClick: showSetupScreen }],
            });
          });
        },
      },
      { label: ui('resend_later'), onClick: showSetupScreen },
    ],
  });
}

/** The button in the top-right corner that turns the click sound off and on (only that sound). */
function clickSoundButton(): HTMLElement {
  const button = el('button', 'mute-btn');
  button.type = 'button';
  const render = () => {
    const muted = areClicksMuted();
    const label = ui(muted ? 'click_sound_unmute' : 'click_sound_mute');
    button.classList.toggle('muted', muted);
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(muted));
    // A speaker, with sound waves when the click sound is on and a cross when it is off.
    button.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>' +
      (muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>') +
      '</svg>';
  };
  button.addEventListener('click', () => {
    setClicksMuted(!areClicksMuted());
    render();
  });
  render();
  return button;
}

function applyTheme(): void {
  for (const [key, value] of Object.entries(content.theme.colors ?? {})) {
    document.documentElement.style.setProperty(`--${key.replace(/_/g, '-')}`, value);
  }
}

function showSetupScreen(): void {
  game?.destroy();
  game = null;
  stage.replaceChildren();
  showIntroScreens(stage, content, ui, (answers) => {
    showSetup(stage, ui, (profile) => {
      const known = device();
      const state = freshState(profile, { code: known.code, run: known.sent + 1, lang: content.lang });
      state.survey = answers.survey;
      startGame(state, { event: 'game_started' });
    });
  });
}

function startGame(state: GameState, resume: GameEvent | null): void {
  game?.destroy();
  stage.replaceChildren();
  game = new Game(content, stage, state, { onShutDown: () => void shutDown(state) });
  game.start(resume);
  if (import.meta.env.DEV) (window as unknown as { __game?: Game }).__game = game; // for debugging only
}

/**
 * Shut down: the screen goes black. Before the end of the main part this means "leave now":
 * the developers say nothing was saved, the local save is wiped, nothing is sent, and the
 * next visit starts anew. After it, the route's closing scene plays (chosen in triggers.yaml
 * with "set_closing_scene"), then the reflection.
 */
async function shutDown(state: GameState): Promise<void> {
  const finished = state.mainPartOver;
  game?.destroy();
  game = null;
  // A finished run is kept until its end screen is left, so a refresh or a closed tab can't lose it.
  if (finished) savePending(state);
  wipeProgress();
  stage.replaceChildren();
  const black = el('div', 'black-screen');
  stage.append(black);

  await sleep(1200);
  const scene = content.dialogue[finished ? (state.closingScene ?? 'closing_scene') : 'ended_early'];
  if (scene) {
    const box = new DialogueBox(black, dialogueHost(content, state.profile));
    await box.play(scene.lines, { flashback: scene.flashback });
    box.close();
  }
  if (!black.isConnected) return;

  if (finished) {
    stage.replaceChildren();
    showReflection(stage, content, state, showSetupScreen);
    return;
  }
  const again = el('button', 'plain-btn black-btn', ui('start_again'));
  again.addEventListener('click', showSetupScreen);
  black.append(again);
}

void main();
