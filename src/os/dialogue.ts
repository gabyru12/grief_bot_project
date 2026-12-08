import { el, img } from '../dom';
import { customAsset } from '../content/load';
import { portraitImg } from './portrait';
import type { Content, DecisionOption, DialogueLine, DialogueSpeaker, Mood, Profile } from '../content/types';
import { fill, uiText } from '../engine/text';

export interface DialogueHost {
  fill(text: string): string;
  ui(key: string): string;
  /** The label above a line. */
  speakerName(speaker: DialogueSpeaker): string;
  /** The friend's portrait for flashbacks, and the silhouette shown if it can't load. */
  portrait(mood?: Mood): { src: string; fallback: string };
}

export interface DecisionRequest {
  title: string;
  text?: string;
  options: DecisionOption[];
}

const TYPE_MS = 22;

/** Everything the dialogue box needs, from the content and the player's names. */
export function dialogueHost(content: Content, profile: Profile): DialogueHost {
  const f = (text: string) => fill(text, profile);
  const ui = (key: string) => f(uiText(content.ui, key));
  return {
    fill: f,
    ui,
    speakerName: (speaker) =>
      speaker === 'player' ? profile.player.name
      : speaker === 'friend' ? profile.friend.name
      : speaker === 'otto' ? content.theme.otto_name
      : speaker === 'imagined' ? ui('imagined')
      : ui('from_developers'),
    portrait: (mood = 'normal') => {
      const fallback = customAsset(content.theme.portraits.silhouette);
      const set = content.theme.portraits[profile.friend.pronouns];
      const own = set?.[mood] ?? set?.normal;
      return { src: own ? customAsset(own) : fallback, fallback };
    },
  };
}

/**
 * The dialogue box at the bottom of the screen: the protagonist's thoughts, flashbacks,
 * developers' messages and decision boxes. One thing at a time: requests wait in a queue.
 * While it is showing, the rest of the screen (except the taskbar) can't be clicked.
 */
export class DialogueBox {
  readonly layer = el('div', 'dlg-layer');
  private queue: Promise<unknown> = Promise.resolve();
  private pending = 0;
  private closed = false;
  /** What a click or Enter / Space does right now (finish typing, or go on). */
  private advance: (() => void) | null = null;
  private stopTyping: (() => void) | null = null;
  /** The background picture of the entry playing now, kept behind each line. */
  private scene: HTMLElement | null = null;
  /** The friend, standing in the middle of the screen during a flashback. */
  private sprite: HTMLImageElement | null = null;

  constructor(
    parent: HTMLElement,
    private host: DialogueHost,
    /** Gets the "in-flashback" class during flashbacks (the sepia tint). */
    private tintTarget?: HTMLElement,
  ) {
    parent.append(this.layer);
    this.layer.addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('button')) this.advance?.();
    });
    window.addEventListener('keydown', this.onKey, true);
  }

  /** True while something is shown or waiting to be shown. */
  get busy(): boolean {
    return this.pending > 0;
  }

  /** Resolves once nothing is shown or waiting (at once if the box is free). */
  async whenIdle(): Promise<void> {
    while (this.pending > 0 && !this.closed) await this.queue;
  }

  /**
   * Shows lines one by one; resolves when the player has clicked through the last one.
   * `image` is a background picture shown behind the box until the last line.
   */
  play(lines: DialogueLine[], options: { flashback?: boolean; image?: string | null } = {}): Promise<void> {
    return this.enqueue(async () => {
      this.tintTarget?.classList.toggle('in-flashback', Boolean(options.flashback));
      this.scene = options.image ? this.sceneFor(options.image, Boolean(options.flashback)) : null;
      // The friend is on screen from the first line, with the face of their first line.
      if (options.flashback && lines.some((l) => l.speaker === 'friend')) this.setSprite(lines.find((l) => l.speaker === 'friend')?.mood);
      try {
        for (const line of lines) {
          if (this.closed) return;
          await this.showLine(line, Boolean(options.flashback));
        }
      } finally {
        this.scene = null;
        this.sprite = null;
        this.tintTarget?.classList.remove('in-flashback');
      }
    });
  }

  private sceneFor(src: string, flashback: boolean): HTMLElement {
    const scene = el('div', `dlg-scene${flashback ? ' dlg-scene-flashback' : ''}`);
    const picture = img(src, 'dlg-scene-img', '');
    // A picture that can't load leaves just the usual tint.
    picture.addEventListener('error', () => (scene.hidden = true));
    scene.append(img(src, 'dlg-scene-bg', ''), picture);
    return scene;
  }

  private setSprite(mood?: Mood): void {
    const { src, fallback } = this.host.portrait(mood);
    this.sprite = portraitImg(src, fallback, 'dlg-sprite', this.host.speakerName('friend'));
  }

  /** Puts a box in the layer, keeping the background picture (if any) behind it. */
  private show(box: HTMLElement): void {
    this.layer.replaceChildren(...[this.scene, this.sprite, box].filter((node) => node !== null));
  }

  /**
   * A decision box. `onChoose` runs as soon as an option is clicked; the promise resolves
   * with the option id once the player has read its consequence (if it has one).
   */
  ask(request: DecisionRequest, onChoose?: (optionId: string) => void): Promise<string> {
    return this.enqueue(
      () =>
        new Promise<string>((resolve) => {
          const box = el('div', 'dlg-box dlg-decision');
          const main = el('div', 'dlg-main');
          main.append(el('div', 'dlg-title', request.title));
          if (request.text) main.append(el('p', 'dlg-text', request.text));
          const row = el('div', 'dlg-options');
          for (const option of request.options) {
            const button = el('button', 'btn dlg-option', option.label);
            button.addEventListener('click', () => {
              onChoose?.(option.id);
              if (!option.consequence) {
                resolve(option.id);
                return;
              }
              main.replaceChildren(el('p', 'dlg-text dlg-consequence', option.consequence), this.continueHint());
              this.advance = () => {
                this.advance = null;
                resolve(option.id);
              };
            });
            row.append(button);
          }
          main.append(row);
          box.append(main);
          this.show(box);
        }),
    );
  }

  /** Removes the box for good (the game ended); queued requests never finish. */
  close(): void {
    this.closed = true;
    this.stopTyping?.();
    this.advance = null;
    window.removeEventListener('keydown', this.onKey, true);
    this.tintTarget?.classList.remove('in-flashback');
    this.layer.remove();
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    this.pending++;
    const result = this.queue.then(async () => {
      if (this.closed) return new Promise<T>(() => {});
      this.layer.classList.add('active');
      try {
        return await job();
      } finally {
        this.pending--;
        if (this.pending === 0) {
          this.layer.classList.remove('active');
          this.layer.replaceChildren();
        }
      }
    });
    this.queue = result.catch(() => undefined);
    return result;
  }

  private showLine(line: DialogueLine, flashback: boolean): Promise<void> {
    return new Promise((resolve) => {
      const h = this.host;
      const box = el('div', `dlg-box dlg-${line.speaker}${flashback ? ' dlg-flashback' : ''}`);
      if (flashback && line.speaker === 'friend') this.setSprite(line.mood);
      else if (line.speaker === 'friend' || line.speaker === 'imagined') {
        const { src, fallback } = h.portrait(line.mood);
        box.append(portraitImg(src, fallback, 'dlg-portrait', h.speakerName('friend')));
      }
      const main = el('div', 'dlg-main');
      const label = el('div', 'dlg-label', h.speakerName(line.speaker));
      if (flashback) label.append(el('span', 'dlg-tag', h.ui('flashback')));
      const text = el('p', 'dlg-text');
      const hint = this.continueHint();
      hint.hidden = true;
      main.append(label, text, hint);
      box.append(main);
      this.show(box);

      const full = h.fill(line.text);
      let shown = 0;
      const timer = window.setInterval(() => {
        shown += 1;
        text.textContent = full.slice(0, shown);
        if (shown >= full.length) complete();
      }, TYPE_MS);
      const complete = () => {
        clearInterval(timer);
        this.stopTyping = null;
        text.textContent = full;
        hint.hidden = false;
        this.advance = () => {
          this.advance = null;
          resolve();
        };
      };
      this.stopTyping = () => clearInterval(timer);
      this.advance = complete;
    });
  }

  private continueHint(): HTMLElement {
    return el('div', 'dlg-continue', `▼ ${this.host.ui('dialogue_continue')}`);
  }

  private readonly onKey = (e: KeyboardEvent) => {
    if (!this.advance || !this.layer.classList.contains('active')) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    // Buttons in the dialogue box and in message boxes (e.g. Shut down's) handle their own keys,
    // and text boxes (passwords) keep their spaces and Enter.
    if ((e.target as HTMLElement | null)?.closest?.('.dlg-layer button, .modal-overlay, input, textarea')) return;
    e.preventDefault();
    e.stopPropagation();
    this.advance();
  };
}
