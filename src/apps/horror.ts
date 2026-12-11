import { el, sleep } from '../dom';
import { customAsset } from '../content/load';
import type { Captcha } from '../content/types';
import { playSound } from '../os/sound';
import type { Game } from '../game';

const DIARY_DECISION = 'file_diary';
const DIARY_PRIVATE = 'F_diary_private';

/** A rhythm game that plays itself: OTTO using a shared memory (theme D). */
export function openRhythmGame(game: Game): void {
  const id = 'rhythm_game';
  if (game.wm.has(id)) {
    game.wm.restore(id);
    return;
  }
  const root = el('div', 'rhythm');
  const lanes = el('div', 'rhythm-lanes');
  lanes.append(el('div', 'rhythm-line'));
  const score = el('div', 'rhythm-score');
  root.append(lanes, score);
  let points = 0;
  const timer = window.setInterval(() => {
    const note = el('div', 'rhythm-note');
    note.style.left = `${20 + Math.floor(Math.random() * 4) * 80}px`;
    note.addEventListener('animationend', () => note.remove());
    lanes.append(note);
    points += 100;
    score.textContent = game.ui('rhythm_score', { n: points });
  }, 450);
  game.wm.open({ id, title: game.ui('rhythm_title'), width: 360, height: 340, x: 200, y: 120, content: root, onClose: () => clearInterval(timer) });
}

/** An image captcha's grid: the window's inner width, and the tallest it may be. */
const GRID_WIDTH = 328;
const GRID_MAX_H = 460;

/** One captcha: resolves true to go on, false if the player cancels. */
function showCaptcha(game: Game, captcha: Captcha): Promise<boolean> {
  return new Promise((resolve) => {
    const id = `captcha:${captcha.id}`;
    const root = el('div', 'captcha');
    const grid = el('div', captcha.image ? 'captcha-grid picture' : 'captcha-grid');
    const toggle = (tile: HTMLElement) => tile.addEventListener('click', () => tile.setAttribute('aria-pressed', String(tile.classList.toggle('on'))));
    if (captcha.image) {
      // The image cut into 3×3 squares: each square shows its ninth of the same picture, with no text.
      const url = customAsset(`captchas/${captcha.image}`);
      for (let i = 0; i < 9; i++) {
        const tile = el('button', 'captcha-tile');
        tile.setAttribute('aria-label', game.ui('captcha_square', { n: i + 1 }));
        tile.setAttribute('aria-pressed', 'false');
        tile.style.backgroundImage = `url("${url}")`;
        tile.style.backgroundPosition = `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%`;
        toggle(tile);
        grid.append(tile);
      }
      // The grid takes the image's proportions (at most GRID_MAX_H tall), so the whole picture reads.
      const probe = new Image();
      probe.onload = () => {
        const ratio = probe.naturalWidth / probe.naturalHeight || 1;
        grid.style.aspectRatio = String(ratio);
        if (ratio < GRID_WIDTH / GRID_MAX_H) grid.style.width = `${Math.round(GRID_MAX_H * ratio)}px`;
      };
      probe.src = url;
    } else {
      for (const label of captcha.tiles ?? []) {
        const tile = el('button', 'captcha-tile', game.fill(label));
        toggle(tile);
        grid.append(tile);
      }
    }
    const done = (value: boolean) => {
      game.wm.close(id, true);
      resolve(value);
    };
    const confirm = el('button', 'btn btn-strong', game.fill(captcha.confirm));
    confirm.addEventListener('click', () => done(true));
    const cancel = el('button', 'btn', game.ui('cancel'));
    cancel.addEventListener('click', () => done(false));
    const actions = el('div', 'captcha-actions');
    actions.append(cancel, confirm);
    root.append(el('div', 'captcha-title', game.fill(captcha.title)), grid, actions);
    game.wm.open({ id, title: game.content.theme.otto_name, icon: game.ottoLogo(), width: 360, content: root, modal: true, closable: false });
  });
}

async function flash(game: Game, words: string[]): Promise<void> {
  const layer = el('div', 'flash-layer');
  game.stageEl.append(layer);
  playSound('drone');
  for (const [i, word] of words.entries()) {
    const w = el('div', 'flash-word', game.fill(word));
    w.style.left = `${80 + ((i * 397) % 760)}px`;
    w.style.top = `${60 + ((i * 211) % 520)}px`;
    layer.append(w);
    await sleep(700);
  }
  await sleep(900);
  layer.remove();
}

/**
 * The captchas between the player and feeding OTTO the diary. Cancelling any of them keeps
 * the diary private: the refusal holds. A refresh replays the decision, so they come back.
 */
export async function runCaptchas(game: Game): Promise<void> {
  const generation = game.generation;
  game.setFlag('captcha_pending');
  for (const captcha of game.content.captchas) {
    await game.dialogue.whenIdle();
    const go = await showCaptcha(game, captcha);
    if (generation !== game.generation) return;
    if (!go) {
      game.setDecision(DIARY_DECISION, DIARY_PRIVATE);
      game.state.flags = game.state.flags.filter((f) => f !== 'captcha_pending');
      game.checkpoint({ event: 'decision_made', decision: DIARY_DECISION, option: DIARY_PRIVATE });
      return;
    }
    if (captcha.flashes?.length) await flash(game, captcha.flashes);
    if (captcha.dialogue) await game.showDialogue(captcha.dialogue);
  }
  if (generation !== game.generation) return;
  game.state.flags = game.state.flags.filter((f) => f !== 'captcha_pending');
  game.emit({ event: 'captchas_done' });
}
