import { el, img } from '../dom';
import type { Lockscreen } from '../content/types';
import type { Game } from '../game';

/**
 * The friend's lock screen, laid out like Inês's prototype: their birthday photo (with the
 * date in it) is the wallpaper, and the PIN box sits in the middle of the screen, over the
 * friend's face. The PIN is the photo's date. It covers the desktop and the taskbar, so it
 * has its own Shut down button. The objective note, the dialogue box and message boxes stay
 * above it.
 */
export class LockScreen {
  readonly root = el('div', 'lockscreen');

  constructor(
    private game: Game,
    private lock: Lockscreen,
    private onUnlock: () => void,
  ) {
    const g = game;
    // The whole photo (so the date stamp near its edge stays visible) over a blurred copy
    // that fills the rest of the screen.
    const wallpaper = img(lock.photo, 'lock-wallpaper', '');
    wallpaper.style.objectPosition = lock.photo_position;
    this.root.append(img(lock.photo, 'lock-bg', ''), wallpaper);

    const panel = el('form', 'lock-panel');
    panel.noValidate = true;
    // A text box shown as dots, not a password field, so the browser doesn't offer to save it.
    const input = el('input', 'lock-input');
    input.type = 'text';
    input.name = 'lock-pin';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', g.fill(lock.prompt));
    const error = el('div', 'lock-error');
    error.setAttribute('role', 'status');
    const submit = el('button', 'btn btn-strong lock-submit', g.ui('unlock'));
    submit.type = 'submit';
    const avatar = el('div', 'lock-avatar', (g.state.profile.friend.name.trim()[0] ?? '?').toUpperCase());
    panel.append(avatar, el('div', 'lock-name', g.state.profile.friend.name), el('div', 'lock-prompt', g.fill(lock.prompt)), input, error, submit);
    panel.addEventListener('submit', (e) => {
      e.preventDefault();
      if (g.tryCode('lockscreen', lock, input.value)) {
        input.disabled = true;
        submit.disabled = true;
        error.textContent = '';
        this.root.classList.add('out');
        window.setTimeout(() => this.onUnlock(), 450);
        return;
      }
      error.textContent = g.ui('wrong_password');
      input.value = '';
      panel.classList.remove('shake');
      void panel.offsetWidth; // restart the animation
      panel.classList.add('shake');
      input.focus();
    });

    // Shut down: always available, also on the lock screen.
    const power = el('button', 'lock-power');
    power.append(img(g.icon('power'), 'task-icon'), el('span', undefined, g.ui('shut_down')));
    power.addEventListener('click', () => void g.shutDown());

    this.root.append(panel, power);
  }

  remove(): void {
    this.root.remove();
  }
}
