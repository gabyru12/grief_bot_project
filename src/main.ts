import './styles.css';
import { loadContent } from './content/load';
import type { Content, Profile } from './content/types';
import { fill, uiText } from './engine/text';
import { freshState, newSessionCode } from './engine/state';
import { createStage } from './os/stage';
import { Game } from './game';
import { showSetup } from './screens/setup';
import { showPlain } from './screens/plain';
import { showLockscreen } from './screens/lockscreen';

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

  const refs = createStage(app, content.theme.os_name);
  stage = refs.stage;
  refs.tooSmall.textContent = ui('too_small');

  showWarningScreen();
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
  showSetup(stage, ui, (profile) => startGame(profile));
}

function showWarningScreen(): void {
  stage.replaceChildren();
  showPlain(stage, {
    className: 'content-warning',
    title: ui('warning_title'),
    lines: [ui('warning_text')],
    buttons: [
      { label: ui('warning_leave'), onClick: (close) => close() },
      { label: ui('continue'), primary: true, onClick: (close) => { close(); showSetupScreen(); } },
    ],
  });
}

function startGame(profile: Profile): void {
  game?.destroy();
  stage.replaceChildren();
  stage.classList.remove('shutdown');
  showLockscreen(stage, ui, profile, () => launchGame(profile), content.settings.lockscreen_hints ?? []);
}

function launchGame(profile: Profile): void {
  stage.replaceChildren();
  const state = freshState(
    profile,
    { code: newSessionCode(), run: 1, lang: content.lang },
    content.chapters[0].id,
  );
  game = new Game(content, stage, state, { onChapterEnd: showChapterEnd });
  game.startChapter(state.chapter, true);
}

function showChapterEnd(): void {
  stage.replaceChildren();
  stage.classList.remove('flashback', 'haunted', 'screen-glitch');
  stage.classList.add('shutdown');
}

void main();
