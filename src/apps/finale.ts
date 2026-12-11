// The ends of the OTTO route: ending 2's last offer and panic, ending 3's accusations.
import { el, sleep } from '../dom';
import { ottoArt } from '../cutscene/otto-sprite';
import { glitch } from '../os/glitch';
import { playSound } from '../os/sound';
import type { Game } from '../game';

const SHARE: Record<string, string> = {
  file_cousin_chat: 'F_cousin_share',
  file_best_friend_chat: 'F_bestfriend_share',
  file_diary: 'F_diary_share',
};

/**
 * Ending 2: OTTO asks for each file it doesn't have. All given ("all_fed") leads to ending 3;
 * one "No" ("left_unfed") leads to the panic. A deleted file can't be given any more.
 */
export async function offerMissing(game: Game): Promise<void> {
  const generation = game.generation;
  const gone = () => generation !== game.generation || !game.state.ottoInstalled;
  if (gone()) return;
  const missing = Object.values(game.content.decisions).filter((d) => d.file && game.state.decisions[d.id] !== SHARE[d.id]);
  // The diary last: it has the captchas.
  missing.sort((a, b) => Number(a.id === 'file_diary') - Number(b.id === 'file_diary'));
  if (missing.some((d) => game.state.deleted.includes(d.file!.normalize('NFC')))) {
    game.emit({ event: 'left_unfed' });
    return;
  }
  for (const decision of missing) {
    await game.dialogue.whenIdle();
    const name = decision.file!.split('/').pop()!;
    const yes = await game.confirm(game.ui('access_title'), game.ui('access_text', { file: name }), game.ui('yes'), game.ui('no'));
    if (gone()) return;
    if (!yes) {
      game.emit({ event: 'left_unfed' });
      return;
    }
    if (decision.id === 'file_diary' && !(await passCaptchas(game))) {
      if (!gone()) game.emit({ event: 'left_unfed' });
      return;
    }
    if (gone()) return;
    game.setDecision(decision.id, SHARE[decision.id]);
  }
  game.emit({ event: 'all_fed' });
}

/** The captcha lead-in and captchas, as when the diary was first shared. False if cancelled. */
function passCaptchas(game: Game): Promise<boolean> {
  game.setFlag('feeding_at_end'); // so the usual diary conversation doesn't start
  game.setFlag('captcha_pending');
  game.setDecision('file_diary', SHARE.file_diary);
  return new Promise((resolve) => {
    const off = game.bus.on((e) => {
      const cancelled = e.event === 'decision_made' && e.decision === 'file_diary';
      if (e.event !== 'captchas_done' && !cancelled) return;
      off();
      resolve(!cancelled);
    });
    game.chat.replay('captcha_intro');
  });
}

function word(game: Game, layer: HTMLElement, text: string, i: number): void {
  const w = el('div', 'flash-word', game.fill(text));
  w.style.left = `${40 + ((i * 397) % 600)}px`;
  w.style.top = `${90 + ((i * 211) % 540)}px`;
  layer.append(w);
}

/** Ending 2: messages all over the screen until the player shuts down. Clicks pass through. */
export function panic(game: Game, words: string[]): void {
  const generation = game.generation;
  const layer = el('div', 'panic-layer');
  game.stageEl.append(layer);
  let i = 0;
  const timer = window.setInterval(() => {
    if (generation !== game.generation || !layer.isConnected) {
      clearInterval(timer);
      layer.remove();
      return;
    }
    word(game, layer, words[i % words.length], i);
    if (layer.children.length > 18) layer.firstElementChild?.remove();
    if (i % 5 === 0) {
      glitch(game.stageEl, 0.8);
      playSound(i % 10 === 0 ? 'heartbeat' : 'glitch');
    }
    i++;
  }, 500);
}

/** Ending 3: the friend's photos open by themselves, with what your conscience says. */
export async function accuse(game: Game, { photos, words }: { photos: string[]; words: string[] }): Promise<void> {
  const generation = game.generation;
  const layer = el('div', 'accuse-layer');
  game.stageEl.append(layer);
  // Only photos that are on this player's disk (the record photo depends on the friend's pronouns).
  photos = photos.filter((p) => {
    const node = game.content.disk[p.normalize('NFC')];
    return node !== undefined && game.isVisible(node);
  });
  for (let i = 0; i < Math.max(photos.length, words.length); i++) {
    if (generation !== game.generation) break;
    if (photos[i]) game.openFile(photos[i]);
    await sleep(900);
    if (words[i]) word(game, layer, words[i], i);
    glitch(game.stageEl, 0.4);
    await sleep(1100);
  }
}

// ─── ending 2's final scene: the song is won, the screen goes black, OTTO from behind ───────────

/** The black layer of the final scene (made if it isn't there yet). Nothing below it can be clicked, the taskbar included. */
export function finaleLayer(game: Game): HTMLElement {
  let layer = game.stageEl.querySelector<HTMLElement>('.finale');
  if (!layer) {
    layer = el('div', 'finale');
    game.stageEl.append(layer);
    layer.append(el('div', 'finale-otto'));
    layer.querySelector('.finale-otto')!.append(ottoArt(game, 'back'));
  }
  return layer;
}

/** Fades the picture out or in (resolves when done). */
async function fade(target: HTMLElement, from: number, to: number, ms: number): Promise<void> {
  const a = target.animate([{ opacity: from }, { opacity: to }], { duration: ms, fill: 'forwards', easing: 'ease-in-out' });
  await a.finished.catch(() => undefined);
  target.style.opacity = String(to);
}

/** OTTO slowly fades into the black, back to the player, and starts to tremble. */
export async function ottoEnters(game: Game): Promise<void> {
  const generation = game.generation;
  const otto = finaleLayer(game).querySelector<HTMLElement>('.finale-otto')!;
  await sleep(1500);
  if (generation !== game.generation) return;
  playSound('heartbeat');
  await fade(otto, 0, 1, 4500);
  if (generation === game.generation) otto.classList.add('trembling');
}

/** OTTO fades away, glitching. */
export async function ottoLeaves(game: Game): Promise<void> {
  const generation = game.generation;
  const otto = finaleLayer(game).querySelector<HTMLElement>('.finale-otto')!;
  otto.classList.remove('trembling');
  glitch(game.stageEl, 0.6);
  playSound('glitch');
  await fade(otto, 1, 0, 3500);
  if (generation === game.generation) await sleep(800);
}
