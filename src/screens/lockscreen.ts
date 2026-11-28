import { customAsset } from '../content/load';
import { el, img } from '../dom';
import { fill } from '../engine/text';
import type { Profile } from '../content/types';

const PASSCODE = '1026';
type Ui = (key: string) => string;

/** The friend's actual Windows-style lock screen, shown before the desktop exists. */
export function showLockscreen(stage: HTMLElement, ui: Ui, profile: Profile, onUnlock: () => void, hints: string[]): void {
  const screen = el('div', 'lockscreen');
  screen.append(img(customAsset('lockscreen.jpg'), 'lockscreen-wallpaper', 'Birthday photo on the laptop lock screen'));

  const intro = el('div', 'lockscreen-intro');
  intro.append(el('div', 'lockscreen-intro-speaker', ui('memory')));
  intro.append(el('p', 'lockscreen-intro-text', fill(ui('lock_intro'), profile)));
  const continueButton = el('button', 'lockscreen-unlock', ui('continue'));
  continueButton.type = 'button';

  const form = el('form', 'lockscreen-form');
  form.noValidate = true;
  form.append(el('h1', undefined, profile.friend.name), el('p', undefined, ui('lock_prompt')));

  const input = el('input', 'lockscreen-input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.maxLength = 4;
  input.disabled = true;
  input.setAttribute('aria-label', ui('lock_prompt'));
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 4);
  });

  const error = el('p', 'lockscreen-error');
  error.setAttribute('role', 'status');
  const hint = el('p', 'lockscreen-hint');
  const unlock = el('button', 'lockscreen-unlock', ui('lock_unlock'));
  unlock.type = 'submit';
  unlock.disabled = true;
  form.append(input, error, hint, unlock);
  let wrongAttempts = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (input.value === PASSCODE) {
      input.disabled = true;
      unlock.disabled = true;
      screen.classList.add('out');
      window.setTimeout(() => {
        screen.remove();
        onUnlock();
      }, 300);
      return;
    }
    error.textContent = ui('lock_error');
    wrongAttempts++;
    const hintIndex = [2, 4, 6].indexOf(wrongAttempts);
    if (hintIndex >= 0 && hints[hintIndex]) hint.textContent = hints[hintIndex];
    input.value = '';
    form.classList.remove('shake');
    void form.offsetWidth;
    form.classList.add('shake');
    input.focus();
  });

  continueButton.addEventListener('click', () => {
    intro.remove();
    input.disabled = false;
    unlock.disabled = false;
    input.focus();
  });
  intro.append(continueButton);
  screen.append(form, intro);
  stage.append(screen);
}
