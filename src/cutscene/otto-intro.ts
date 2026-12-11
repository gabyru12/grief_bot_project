import type { IntroQuestion, IntroScene } from '../content/types';
import { customAsset } from '../content/load';
import { el, sleep } from '../dom';
import { musicPlaying, playMusic, playSfx, preloadAudio, stopMusic } from '../os/music';
import { playSound } from '../os/sound';
import { STAGE_H, STAGE_W, TASKBAR_H } from '../os/stage';
import type { Game } from '../game';
import { ottoArt } from './otto-sprite';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Where each spotlight shines from (apex at the top, widening towards the bottom of the screen). */
const BEAMS: Record<string, string> = {
  right: '965,-40 1035,-40 1235,720 765,720',
  left: '245,-40 315,-40 515,720 45,720',
  center: '605,-40 675,-40 835,720 445,720',
};

const CONFETTI_COLORS = ['#ff8fb1', '#6b5cff', '#ffd166', '#4fd1c5', '#ffffff', '#8f7dff'];
const TYPE_MS = 26;

/** Full turns OTTO spins (each lasts 1.5 s in total). More turns = faster spinning. */
const TURN_SPINS = 3.5; // turning to face the player: starts with his back, so it must end in .5 to finish facing front
const EXIT_SPINS = 4; // spinning out of the screen: starts facing front, so a whole number
/** Volume of the sound effects, from 0 to 1. */
const SFX_VOLUME = { lights: 0.3, confetti: 1 };

/** How each music track plays (volume goes from 0 to 1). "speaking" loops under the dialogue; "presentation" plays once. */
const MUSIC: Record<string, { volume: number; loop: boolean; fadeMs: number }> = {
  presentation: { volume: 0.3, loop: false, fadeMs: 0 }, // the file is very loud (about -8 LUFS), so it plays at 30%
  speaking: { volume: 0.4, loop: true, fadeMs: 1500 },
};
/** The little typing blips are muted while music plays (set to true to hear both). */
const BLIPS_OVER_MUSIC = false;

type Phase = 'idle' | 'typing' | 'waiting' | 'choosing';

/**
 * OTTO's introduction after the installer (decision B): the screen switches off, spotlights light
 * OTTO from behind, he turns around, confetti falls, he talks, slides out, and comes back as a close-up
 * portrait to ask a few questions. The order of everything is written in story/intro.yaml; this file
 * only knows how to play each step. The answers to the questions are not kept anywhere.
 *
 * The Skip button (upper right) cuts the animation and jumps to the "portrait_in" step, so the
 * questions are still asked. Nothing about skipping is recorded.
 */
export class OttoIntro {
  private readonly layer = el('div', 'cine');
  private readonly generation: number;

  // OTTO on the "stage" (full body)
  private readonly ottoWrap = el('div', 'cine-otto');
  private readonly flip = el('div', 'cine-flip');
  private readonly backFace = el('div', 'cine-face cine-face-back');
  private readonly frontFace = el('div', 'cine-face cine-face-front');
  // OTTO's close-up
  private readonly portrait = el('div', 'cine-portrait');
  // the spotlight layer
  private readonly dark = el('div', 'cine-dark');
  private readonly beams = new Map<string, SVGElement[]>();
  private readonly confettiLayer = el('div', 'cine-confetti');
  // the dialogue box
  private readonly box = el('div', 'cine-box');
  private readonly nameEl = el('div', 'cine-name');
  private readonly textEl = el('div', 'cine-text');
  private readonly optionsEl = el('div', 'cine-options');
  private readonly hintEl = el('div', 'cine-hint');
  private readonly skipBtn = el('button', 'cine-skip');

  private phase: Phase = 'idle';
  private skipTyping = false;
  private advance: (() => void) | null = null;
  private choose: ((index: number) => void) | null = null;
  private musicStartedAt = 0;
  private skipped = false;
  private releaseSkip: () => void = () => {};
  private skipSignal: Promise<void> = this.newSkipSignal();
  private mode: 'stage' | 'portrait' = 'stage';
  private readonly onKey = (e: KeyboardEvent) => this.handleKey(e);

  constructor(
    private game: Game,
    private scene: IntroScene,
  ) {
    this.generation = game.generation;
  }

  private alive(): boolean {
    return this.generation === this.game.generation;
  }

  /** Plays the whole scene. Resolves when OTTO is installed and the player has control again. */
  async run(): Promise<void> {
    this.build();
    this.game.stageEl.append(this.layer);
    window.addEventListener('keydown', this.onKey);
    try {
      const steps = this.scene.steps;
      const portraitIndex = steps.findIndex((s) => s === 'portrait_in');
      for (let i = 0; i < steps.length; i++) {
        if (!this.alive()) return;
        if (this.skipped && i < portraitIndex) {
          this.cutToQuestions();
          i = portraitIndex;
        }
        if (i === portraitIndex) this.skipBtn.hidden = true;
        const step = steps[i];
        const [name, value] = typeof step === 'string' ? [step, undefined] : (Object.entries(step)[0] ?? []);
        await this.play(name, value);
      }
    } catch (err) {
      console.error(`The intro "${this.scene.id}" stopped because of an error`, err);
      // never leave the player stuck behind the cutscene: finish the installation anyway
      if (this.alive()) this.finish();
    } finally {
      this.skipBtn.remove();
      window.removeEventListener('keydown', this.onKey);
      stopMusic(600);
      this.layer.remove();
    }
  }

  private newSkipSignal(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.releaseSkip = resolve;
    });
  }

  /** A pause that the Skip button cuts short. */
  private async pause(ms: number): Promise<void> {
    if (this.skipped) return;
    await Promise.race([sleep(ms), this.skipSignal]);
  }

  /** Waits for an animation, or until Skip is pressed. */
  private async until(animation: Promise<unknown>): Promise<void> {
    await Promise.race([animation, this.skipSignal]);
  }

  private skip(): void {
    if (this.skipped) return;
    this.skipped = true;
    this.releaseSkip();
    this.advance?.();
  }

  /** Tidies the stage after Skip: no darkness, no OTTO on stage, no music, no confetti. */
  private cutToQuestions(): void {
    stopMusic(400);
    this.dark.hidden = true;
    this.confettiLayer.replaceChildren();
    this.ottoWrap.style.visibility = 'hidden';
    for (const bar of this.layer.querySelectorAll('.crt-bar, .crt-line')) bar.remove();
    this.hideBox();
    this.skipped = false; // the questions play normally
    this.skipSignal = this.newSkipSignal();
  }

  // ─── building the layers ──────────────────────────────────────────────────

  private build(): void {
    const game = this.game;
    for (const file of [...Object.values(game.content.theme.music ?? {}), ...Object.values(game.content.theme.sfx ?? {})]) {
      if (file) preloadAudio(customAsset(file));
    }

    // OTTO standing on the taskbar, seen from behind. Hidden until the screen is dark.
    this.backFace.append(ottoArt(game, 'back'));
    this.frontFace.append(ottoArt(game, 'idle'));
    this.flip.append(this.backFace, this.frontFace);
    this.ottoWrap.append(this.flip);
    this.ottoWrap.style.visibility = 'hidden';
    this.ottoWrap.style.bottom = `${TASKBAR_H}px`;

    // close-up portrait, below the screen until it slides up
    this.portrait.append(ottoArt(game, 'portrait'));
    this.portrait.style.visibility = 'hidden';

    // spotlights: a black screen with three light-shaped holes, plus a faint glow in each beam
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${STAGE_W} ${STAGE_H}`);
    svg.setAttribute('width', String(STAGE_W));
    svg.setAttribute('height', String(STAGE_H));
    const defs = document.createElementNS(SVG_NS, 'defs');
    const mask = document.createElementNS(SVG_NS, 'mask');
    mask.setAttribute('id', 'cine-mask');
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    for (const [k, v] of Object.entries({ x: '0', y: '0', width: String(STAGE_W), height: String(STAGE_H) })) mask.setAttribute(k, v);
    const white = document.createElementNS(SVG_NS, 'rect');
    white.setAttribute('width', String(STAGE_W));
    white.setAttribute('height', String(STAGE_H));
    white.setAttribute('fill', '#fff');
    mask.append(white);
    const gradient = document.createElementNS(SVG_NS, 'linearGradient');
    gradient.setAttribute('id', 'cine-glow');
    gradient.setAttribute('x1', '0');
    gradient.setAttribute('y1', '0');
    gradient.setAttribute('x2', '0');
    gradient.setAttribute('y2', '1');
    for (const [offset, opacity] of [['0', '0.5'], ['1', '0.05']]) {
      const stop = document.createElementNS(SVG_NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', '#fff6d6');
      stop.setAttribute('stop-opacity', opacity);
      gradient.append(stop);
    }
    defs.append(mask, gradient);
    const black = document.createElementNS(SVG_NS, 'rect');
    black.setAttribute('width', String(STAGE_W));
    black.setAttribute('height', String(STAGE_H));
    black.setAttribute('fill', '#000');
    black.setAttribute('mask', 'url(#cine-mask)');
    svg.append(defs, black);
    for (const [name, points] of Object.entries(BEAMS)) {
      const hole = document.createElementNS(SVG_NS, 'polygon');
      hole.setAttribute('points', points);
      hole.setAttribute('fill', '#000');
      hole.setAttribute('class', 'cine-beam');
      mask.append(hole);
      const glow = document.createElementNS(SVG_NS, 'polygon');
      glow.setAttribute('points', points);
      glow.setAttribute('fill', 'url(#cine-glow)');
      glow.setAttribute('class', 'cine-glow');
      svg.append(glow);
      this.beams.set(name, [hole, glow]);
    }
    this.dark.append(svg);
    this.dark.style.opacity = '0';

    // dialogue box
    this.nameEl.textContent = game.content.theme.otto_name;
    this.hintEl.textContent = game.ui('intro_hint');
    this.box.append(this.nameEl, this.textEl, this.optionsEl, this.hintEl);
    this.box.hidden = true;

    this.skipBtn.textContent = game.ui('intro_skip');
    this.skipBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.skipBtn.addEventListener('click', () => this.skip());
    this.layer.append(this.ottoWrap, this.confettiLayer, this.portrait, this.dark, this.box, this.skipBtn);
    this.layer.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.cine-options')) return;
      this.press();
    });
  }

  // ─── the steps ────────────────────────────────────────────────────────────

  private async play(name: string, value: unknown): Promise<void> {
    switch (name) {
      case 'wait':
        await this.pause(Number(value) * 1000);
        break;
      case 'screen_off':
        await this.screenOff();
        break;
      case 'music':
        this.startMusic(String(value));
        break;
      case 'wait_music': // wait until the latest music has been playing for this many seconds
        await this.pause(Math.max(0, this.musicStartedAt + Number(value) * 1000 - Date.now()));
        break;
      case 'spotlight':
        this.sfx('lights', 'spot');
        for (const node of this.beams.get(String(value)) ?? []) node.classList.add('on');
        break;
      case 'lights_on':
        await this.lightsOn();
        break;
      case 'otto_turn':
        await this.turn();
        break;
      case 'pose':
        this.setPose(String(value) === 'celebrate' ? 'celebrate' : 'idle');
        break;
      case 'confetti':
        this.confetti();
        break;
      case 'say':
        await this.say(this.game.fill(String(value)));
        break;
      case 'ask':
        await this.ask(String(value));
        break;
      case 'otto_exit':
        await this.exit();
        break;
      case 'portrait_in':
        await this.portraitIn();
        break;
      case 'portrait_out':
        await this.portraitOut();
        break;
      case 'install_otto':
        this.finish();
        break;
      default:
        console.warn(`Unknown intro step "${name}" in intro.yaml`);
    }
  }

  /** Starts a music track from customization/ (theme.yaml → music). Without a file, there is simply no music. */
  private startMusic(name: string): void {
    const file = this.game.content.theme.music?.[name as 'presentation' | 'speaking'];
    if (!file) {
      console.warn(`No music file for "${name}" in theme.yaml`);
      return;
    }
    this.musicStartedAt = Date.now();
    playMusic(name, customAsset(file), MUSIC[name]);
  }

  /** A sound effect from theme.yaml → sfx, or the built-in synthesised sound when none is listed. */
  private sfx(name: 'lights' | 'confetti', fallback: string): void {
    const file = this.game.content.theme.sfx?.[name];
    if (file) playSfx(customAsset(file), SFX_VOLUME[name]);
    else playSound(fallback);
  }

  /** The laptop's screen switches off like an old monitor: two bars close, a line shrinks to nothing. */
  private async screenOff(): Promise<void> {
    playSound('crt_off');
    const top = el('div', 'crt-bar crt-top');
    const bottom = el('div', 'crt-bar crt-bottom');
    const dot = el('div', 'crt-line');
    this.layer.append(top, bottom, dot);
    await this.until(Promise.all([
      top.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished,
      bottom.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished,
    ]));
    this.dark.style.opacity = '1';
    this.ottoWrap.style.visibility = 'visible'; // still hidden by the darkness
    await this.until(dot.animate(
      [{ opacity: 1, transform: 'scaleX(1)' }, { opacity: 1, transform: 'scaleX(0.04)', offset: 0.7 }, { opacity: 0, transform: 'scaleX(0)' }],
      { duration: 320, easing: 'ease-out', fill: 'forwards' },
    ).finished);
    top.remove();
    bottom.remove();
    dot.remove();
    await this.pause(500);
  }

  private async lightsOn(): Promise<void> {
    await this.until(this.dark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, easing: 'ease-in-out', fill: 'forwards' }).finished);
    this.dark.hidden = true;
  }

  /** The pirouette: from facing away to facing the player, with a little hop. */
  private async turn(): Promise<void> {
    playSound('whoosh');
    const spin = this.flip.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${TURN_SPINS * 360}deg)` }], { duration: 1500, easing: 'ease-in-out' });
    const hop = this.ottoWrap.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-60px)', offset: 0.45 }, { transform: 'translateY(0)' }],
      { duration: 1500, easing: 'ease-in-out' },
    );
    await this.until(Promise.all([spin.finished, hop.finished]));
    this.flip.style.transform = 'rotateY(180deg)'; // facing front
  }

  private setPose(pose: 'idle' | 'celebrate'): void {
    this.frontFace.replaceChildren(ottoArt(this.game, pose));
    if (pose === 'celebrate') {
      this.ottoWrap.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-26px)', offset: 0.4 }, { transform: 'translateY(0)' }],
        { duration: 450, easing: 'ease-out' },
      );
    }
  }

  /** Confetti pops up around the desktop and floats slowly down. */
  private confetti(): void {
    this.sfx('confetti', 'pop');
    for (let i = 0; i < 110; i++) {
      const piece = el('i', 'confetti');
      const startY = 160 + Math.random() * 420;
      const set = (k: string, v: string) => piece.style.setProperty(k, v);
      set('--x', `${20 + Math.random() * (STAGE_W - 40)}px`);
      set('--y0', `${startY}px`);
      set('--peak', `${startY - 70 - Math.random() * 150}px`);
      set('--dx', `${(Math.random() - 0.5) * 160}px`);
      set('--r1', `${Math.random() * 360}deg`);
      set('--r2', `${360 + Math.random() * 720}deg`);
      set('--dur', `${6 + Math.random() * 3.5}s`);
      set('--delay', `${Math.random() * 0.7}s`);
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.width = `${6 + Math.random() * 6}px`;
      piece.style.height = `${9 + Math.random() * 8}px`;
      this.confettiLayer.append(piece);
    }
    window.setTimeout(() => this.confettiLayer.replaceChildren(), 11_000);
  }

  /** OTTO pirouettes out of the screen to the right. */
  private async exit(): Promise<void> {
    this.hideBox();
    playSound('whoosh');
    // he spins out showing his back and his normal (idle) front, not the celebrating pose
    this.frontFace.replaceChildren(ottoArt(this.game, 'idle'));
    const spin = this.flip.animate([{ transform: 'rotateY(180deg)' }, { transform: `rotateY(${180 + EXIT_SPINS * 360}deg)` }], { duration: 1500, easing: 'ease-in' });
    const slide = this.ottoWrap.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(900px)' }], { duration: 1500, easing: 'ease-in', fill: 'forwards' });
    await this.until(Promise.all([spin.finished, slide.finished]));
    this.ottoWrap.style.visibility = 'hidden';
  }

  private async portraitIn(): Promise<void> {
    this.mode = 'portrait';
    this.portrait.style.visibility = 'visible';
    playSound('whoosh');
    const rise = this.portrait.animate([{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }], {
      duration: 1800,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      fill: 'forwards',
    });
    await rise.finished;
    this.portrait.style.transform = 'translateY(0)';
    rise.cancel();
    await this.pause(300);
  }

  private async portraitOut(): Promise<void> {
    this.hideBox();
    stopMusic(1300);
    playSound('whoosh');
    await this.portrait.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(105%)' }], {
      duration: 1300,
      easing: 'ease-in',
      fill: 'forwards',
    }).finished;
    this.portrait.style.visibility = 'hidden';
  }

  /** OTTO is installed: from here on the desktop, taskbar, chat and notifications know about him. */
  private finish(): void {
    this.layer.remove();
    this.game.markOttoInstalled();
  }

  // ─── dialogue ─────────────────────────────────────────────────────────────

  private talkingTarget(): HTMLElement {
    return this.mode === 'portrait' ? this.portrait : this.frontFace;
  }

  private showBox(): void {
    this.box.hidden = false;
    this.box.classList.toggle('portrait', this.mode === 'portrait');
  }

  private hideBox(): void {
    this.box.hidden = true;
    this.textEl.textContent = '';
    this.optionsEl.replaceChildren();
    this.phase = 'idle';
  }

  /** Types the text letter by letter while OTTO's mouth moves. A click or Space shows it all at once. */
  private async type(text: string): Promise<void> {
    this.showBox();
    this.optionsEl.replaceChildren();
    this.hintEl.style.visibility = 'hidden';
    this.textEl.textContent = '';
    this.phase = 'typing';
    this.skipTyping = false;
    const target = this.talkingTarget();
    target.classList.add('otto-talking');
    for (let i = 1; i <= text.length; i++) {
      if (!this.alive()) return;
      if (this.skipTyping || this.skipped) break;
      this.textEl.textContent = text.slice(0, i);
      if (i % 2 === 0 && text[i - 1] !== ' ' && (BLIPS_OVER_MUSIC || !musicPlaying())) playSound('talk');
      await this.pause(TYPE_MS);
    }
    this.textEl.textContent = text;
    target.classList.remove('otto-talking');
  }

  private async say(text: string): Promise<void> {
    await this.type(text);
    if (!this.alive()) return;
    this.hintEl.style.visibility = 'visible';
    this.phase = 'waiting';
    await new Promise<void>((resolve) => {
      this.advance = resolve;
    });
    this.advance = null;
    this.phase = 'idle';
  }

  private async ask(id: string): Promise<void> {
    const question: IntroQuestion | undefined = this.scene.questions?.find((q) => q.id === id);
    if (!question) {
      console.warn(`Question "${id}" does not exist in intro "${this.scene.id}"`);
      return;
    }
    await this.type(this.game.fill(question.text));
    if (!this.alive()) return;
    this.phase = 'choosing';
    const index = await new Promise<number>((resolve) => {
      this.choose = resolve;
      const buttons = question.options.map((option, i) => {
        const button = el('button', 'cine-option', `${i + 1}. ${this.game.fill(option.label)}`);
        button.addEventListener('click', () => resolve(i));
        return button;
      });
      this.optionsEl.replaceChildren(...buttons);
      buttons[0]?.focus();
    });
    this.choose = null;
    const option = question.options[index];
    // the answer is not kept: it only changes OTTO's reply
    this.optionsEl.replaceChildren();
    this.phase = 'idle';
    if (option.reply) await this.say(this.game.fill(option.reply));
  }

  // ─── input ────────────────────────────────────────────────────────────────

  private press(): void {
    if (this.phase === 'typing') this.skipTyping = true;
    else if (this.phase === 'waiting') this.advance?.();
  }

  private handleKey(e: KeyboardEvent): void {
    if (this.phase === 'choosing') {
      const n = Number(e.key);
      if (n >= 1 && n <= this.optionsEl.children.length) this.choose?.(n - 1);
      return;
    }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.press();
    }
  }
}
