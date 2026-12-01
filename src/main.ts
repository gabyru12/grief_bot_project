import './styles.css';
import { loadContent } from './content/load';
import type { Content } from './content/types';
import { el, sleep } from './dom';
import type { GameEvent } from './engine/bus';
import { uiText } from './engine/text';
import { freshState, loadGame, newSessionCode, wipeProgress, type GameState } from './engine/state';
import { createStage } from './os/stage';
import { unlockAudio } from './os/sound';
import { DialogueBox, dialogueHost } from './os/dialogue';
import { Game } from './game';
import { showSetup } from './screens/setup';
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

  window.addEventListener('pointerdown', unlockAudio);

  // A refresh brings the run back from its last save point.
  const saved = loadGame();
  if (saved) startGame(saved.state, saved.resume);
  else showSetupScreen();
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
  showSetup(stage, ui, (profile) => {
    const state = freshState(profile, { code: newSessionCode(), run: 1, lang: content.lang });
    startGame(state, { event: 'game_started' });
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
 * with "set_closing_scene"), then the reflection (step 4; a placeholder screen for now).
 */
async function shutDown(state: GameState): Promise<void> {
  const finished = state.mainPartOver;
  game?.destroy();
  game = null;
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
    showPlain(stage, {
      title: ui('end_title'),
      lines: [ui('end_text')],
      buttons: [{ label: ui('start_again'), primary: true, onClick: showSetupScreen }],
    });
    return;
  }
  const again = el('button', 'plain-btn black-btn', ui('start_again'));
  again.addEventListener('click', showSetupScreen);
  black.append(again);
}

void main();
