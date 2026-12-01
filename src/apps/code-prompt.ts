import { el, img, sleep } from '../dom';
import type { DiskFile, Lock } from '../content/types';
import { STAGE_W } from '../os/stage';
import type { Game } from '../game';

const WIDTH = 400;
const GUESS_KEY_MS = 90;

/** Open password boxes, by file path: types the protagonist's own guess into one ("guess_code"). */
const guessers = new Map<string, (code: string) => Promise<void>>();

/**
 * Types `code` into the open password box of `path` and submits it, as the protagonist's own
 * guess. A wrong guess counts as a wrong attempt. Does nothing if that box isn't open.
 */
export function guessCode(path: string, code: string): Promise<void> {
  return guessers.get(path.normalize('NFC'))?.(code) ?? Promise.resolve();
}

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

  guessers.set(file.path, async (code) => {
    input.readOnly = true;
    input.value = '';
    input.focus();
    for (const ch of code) {
      await sleep(GUESS_KEY_MS);
      if (!root.isConnected) return;
      input.value += ch;
    }
    await sleep(500);
    input.readOnly = false;
    if (root.isConnected) root.requestSubmit();
    await sleep(600);
  });

  game.wm.open({
    id,
    title: file.name,
    icon: game.iconFor(file),
    width: WIDTH,
    x: Math.round((STAGE_W - WIDTH) / 2),
    y: 190,
    content: root,
    onClose: () => guessers.delete(file.path),
  });
  input.focus();
}
