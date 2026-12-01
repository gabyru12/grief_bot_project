import { el, img } from '../dom';
import type { Lockscreen } from '../content/types';
import type { Game } from '../game';

/**
 * The friend's lock screen: their birthday photo (with the date in it) fills the screen, and
 * the PIN is that date. It covers the desktop and the taskbar, so it has its own Shut down
 * button. The objective note, the dialogue box and message boxes stay above it.
 */
export class LockScreen {
  readonly root = el('div', 'lockscreen');
  private clockTimer = 0;

  constructor(
    private game: Game,
    private lock: Lockscreen,
    private onUnlock: () => void,
  ) {
    const g = game;
    // The whole photo, framed, over a blurred copy of itself (so a date stamp near its edge stays visible).
    this.root.append(img(lock.photo, 'lock-bg', ''), img(lock.photo, 'lock-photo', ''));

    const clock = el('div', 'lock-clock');
    const time = el('div', 'lock-time');
    const date = el('div', 'lock-date');
    clock.append(time, date);
    const locale = g.content.lang === 'pt' ? 'pt-PT' : 'en-GB';
    const tick = () => {
      const now = new Date();
      time.textContent = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      date.textContent = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    };
    tick();
    this.clockTimer = window.setInterval(tick, 30_000);

    const panel = el('form', 'lock-panel');
    panel.noValidate = true;
    const avatar = el('div', 'lock-avatar', (g.state.profile.friend.name.trim()[0] ?? '?').toUpperCase());
    // A text box shown as dots, not a password field, so the browser doesn't offer to save it.
    const input = el('input', 'lock-input');
    input.type = 'text';
    input.name = 'lock-pin';
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.placeholder = g.fill(lock.prompt);
    input.setAttribute('aria-label', g.fill(lock.prompt));
    const submit = el('button', 'lock-submit', '→');
    submit.type = 'submit';
    submit.title = g.ui('unlock');
    submit.setAttribute('aria-label', g.ui('unlock'));
    const row = el('div', 'lock-row');
    row.append(input, submit);
    const error = el('div', 'lock-error');
    error.setAttribute('role', 'status');
    panel.append(avatar, el('div', 'lock-name', g.state.profile.friend.name), row, error);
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

    this.root.append(clock, panel, power);
  }

  remove(): void {
    clearInterval(this.clockTimer);
    this.root.remove();
  }
}
