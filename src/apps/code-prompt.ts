import { el, img } from '../dom';
import type { DiskFile, Lock } from '../content/types';
import { STAGE_W } from '../os/stage';
import type { Game } from '../game';

const WIDTH = 400;

/**
 * The password box a locked file opens instead of itself. The right code unlocks the file
 * for good and opens it. After 2 wrong attempts, the lock's hint appears as a thought
 * (Game.tryCode); the answer is never given.
 */
export function openCodePrompt(game: Game, file: DiskFile, lock: Lock): void {
  const id = `lock:${file.path}`;
  if (game.wm.has(id)) {
    game.wm.restore(id);
    return;
  }
  const root = el('form', 'code-prompt');
  root.noValidate = true;
  const head = el('div', 'code-head');
  const texts = el('div');
  texts.append(el('p', 'code-text', game.ui('locked_text')), el('p', 'code-prompt-text', game.fill(lock.prompt)));
  head.append(img(game.iconFor(file), 'code-icon'), texts);

  const label = el('label', 'code-label', game.ui('password'));
  const input = el('input', 'code-input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.spellcheck = false;
  label.append(input);
  const error = el('div', 'code-error');
  error.setAttribute('role', 'status');
  const unlock = el('button', 'btn btn-strong', game.ui('unlock'));
  unlock.type = 'submit';
  const actions = el('div', 'code-actions');
  actions.append(error, unlock);
  root.append(head, label, actions);

  root.addEventListener('submit', (e) => {
    e.preventDefault();
    if (game.tryCode(file.path, lock, input.value)) {
      game.wm.close(id, true);
      game.solvePuzzle(file.path);
      game.openFile(file.path);
      return;
    }
    error.textContent = game.ui('wrong_password');
    input.select();
  });

  game.wm.open({
    id,
    title: file.name,
    icon: game.iconFor(file),
    width: WIDTH,
    x: Math.round((STAGE_W - WIDTH) / 2),
    y: 190,
    content: root,
  });
  input.focus();
}
