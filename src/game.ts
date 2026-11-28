import type { Action, Content, DiskFile, DiskNode, Level } from './content/types';
import { customAsset } from './content/load';
import { el, img, sleep } from './dom';
import { Bus, type GameEvent } from './engine/bus';
import { TriggerRunner } from './engine/runner';
import { fill, uiText } from './engine/text';
import type { GameState } from './engine/state';
import { WindowManager } from './os/windows';
import { renderDesktop } from './os/desktop';
import { renderTaskbar } from './os/taskbar';
import { showToast } from './os/notifications';
import { STAGE_H, STAGE_W, TASKBAR_H } from './os/stage';
import { Explorer } from './apps/explorer';
import { openFileWindow } from './apps/viewers';
import { OttoChat } from './apps/otto-chat';

interface NotifyOptions {
  from?: 'otto' | 'friend' | 'system';
  text: string;
  title?: string;
  chat?: string;
}

/**
 * One running chapter on the friend's laptop: desktop, windows, OTTO, and the
 * trigger runner that plays the writers' story files.
 */
export class Game {
  readonly bus = new Bus();
  readonly wm: WindowManager;
  readonly chat: OttoChat;
  readonly explorer: Explorer;
  /** Bumped when the chapter ends or the game is left; running action lists stop. */
  generation = 0;

  private runner: TriggerRunner;
  private listeners = new Set<() => void>();
  private desktopEl = el('div', 'desktop');
  private objectiveEl = el('div', 'objective');
  private taskbarEl = el('div', 'taskbar');
  private toastsEl = el('div', 'toasts');
  private timers: number[] = [];
  private destroyed = false;
  private pendingDecisions = new Map<string, Promise<string>>();
  private pendingFilePuzzles = new Set<string>();
  private dialogueSequence = 0;

  constructor(
    readonly content: Content,
    private stage: HTMLElement,
    readonly state: GameState,
    private hooks: { onChapterEnd: () => void },
  ) {
    const windowLayer = el('div', 'win-layer');
    const modalLayer = el('div', 'modal-layer');
    this.stage.append(this.desktopEl, this.objectiveEl, windowLayer, this.taskbarEl, this.toastsEl, modalLayer);

    this.wm = new WindowManager(windowLayer, modalLayer, { w: STAGE_W, h: STAGE_H - TASKBAR_H });
    this.wm.labels = { minimise: this.ui('minimise'), close: this.ui('close') };
    this.wm.onChange = () => renderTaskbar(this, this.taskbarEl);
    this.wm.onClosed = (meta) => {
      if (!this.destroyed) this.emit({ event: 'window_closed', app: meta.app, file: meta.file });
    };

    this.chat = new OttoChat(this);
    this.explorer = new Explorer(this);
    this.runner = new TriggerRunner(content.triggers, this);
    this.bus.on((e) => this.runner.handle(e));

    this.onChange(() => {
      renderDesktop(this, this.desktopEl);
      renderTaskbar(this, this.taskbarEl);
    });
    renderDesktop(this, this.desktopEl);
    renderTaskbar(this, this.taskbarEl);

    this.timers.push(window.setInterval(() => renderTaskbar(this, this.taskbarEl), 30_000));
  }

  // â”€â”€â”€ text and assets â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  fill(text: string, options?: { html?: boolean }): string {
    const named = fill(text, this.state.profile, options);
    return named.replace(/\{story\.([a-zA-Z0-9_]+)\}/g, (token, key: string) => {
      const value = this.content.settings.story_placeholders?.[key];
      if (value === undefined) return token;
      return options?.html
        ? value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;')
        : value;
    });
  }

  ui(key: string, vars?: Record<string, string | number>): string {
    return this.fill(uiText(this.content.ui, key, vars));
  }

  icon(key: string): string {
    const icons = this.content.theme.icons;
    return customAsset(icons[key] ?? icons.unsupported);
  }

  iconFor(node: DiskNode): string {
    return this.icon(node.type === 'folder' ? 'folder' : node.kind);
  }

  ottoLogo(): string {
    return customAsset(this.content.theme.otto_logo);
  }

  // â”€â”€â”€ state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  emit(e: GameEvent): void {
    if (!this.destroyed) this.bus.emit(e);
  }

  /** Subscribe to "something on the laptop changed"; returns an unsubscribe function. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private changed(): void {
    for (const l of [...this.listeners]) l();
  }

  setFlag(flag: string): void {
    if (!this.state.flags.includes(flag)) this.state.flags.push(flag);
    this.changed();
  }

  /** A file or folder is visible unless it is still locked or was deleted. */
  isVisible(node: DiskNode): boolean {
    if (node.type === 'folder' && node.unlock && !this.state.flags.includes(node.unlock)) return false;
    if (node.type === 'file' && this.state.deletedFiles.includes(node.path)) return false;
    if (node.type === 'file' && this.state.deletedCategories.includes(node.category)) return false;
    return true;
  }

  /** OTTO's resemblance: how many granted data categories still exist on the laptop. */
  resemblance(): Level {
    const available = this.state.granted.filter((c) => !this.state.deletedCategories.includes(c)).length + this.state.fed.length;
    const { medium, high } = this.content.settings.resemblance;
    if (available >= high) return 'high';
    if (available >= medium) return 'medium';
    return 'low';
  }

  knowsPercent(): number {
    let percent = 0;
    if (this.state.granted.includes('photos')) percent += 10;
    if (this.state.granted.includes('notes')) percent += 10;
    if (this.state.granted.includes('music')) percent += 10;
    if (this.state.fed.includes('cousin_chat')) percent += 25;
    if (this.state.fed.includes('best_friend_chat')) percent += 25;
    if (this.state.fed.includes('diary')) percent += 20;
    return percent;
  }

  shareFiles(): void {
    const choices = [
      { path: 'Documents/Chats/cousin_chat.txt', key: 'cousin_chat', decision: 'FEED_COUSIN' },
      { path: 'Documents/Chats/best_friend_chat.txt', key: 'best_friend_chat', decision: 'FEED_BEST_FRIEND' },
      { path: 'Documents/Personal/diary_2024.txt', key: 'diary', decision: 'FEED_DIARY' },
    ].filter(({ path, key }) => this.state.opened.includes(path) && !this.state.fed.includes(key) && this.isVisible(this.content.disk[path]));
    if (!choices.length) {
      void this.message(this.content.theme.otto_name, this.ui('share_none'));
      return;
    }
    const id = 'share-files';
    const box = el('div', 'decision');
    box.append(el('p', 'decision-text', this.ui('share_prompt')));
    const actions = el('div', 'decision-options');
    for (const choice of choices) {
      const node = this.content.disk[choice.path];
      if (!node || node.type !== 'file') continue;
      const button = el('button', 'btn decision-btn', node.name);
      button.addEventListener('click', () => {
        this.wm.close(id, true);
        void this.askDecision(choice.decision);
      });
      actions.append(button);
    }
    const cancel = el('button', 'btn', this.ui('cancel'));
    cancel.addEventListener('click', () => this.wm.close(id, true));
    actions.append(cancel);
    box.append(actions);
    this.wm.open({ id, title: this.ui('share_files'), width: 420, content: box, modal: true, closable: true });
  }

  feedFile(path: string): void {
    const fileKeys: Record<string, string> = {
      'Documents/Chats/cousin_chat.txt': 'cousin_chat',
      'Documents/Chats/best_friend_chat.txt': 'best_friend_chat',
      'Documents/Personal/diary_2024.txt': 'diary',
    };
    const key = fileKeys[path.normalize('NFC')];
    if (key && !this.state.fed.includes(key)) this.state.fed.push(key);
    this.changed();
  }

  async askAboutOpenedFiles(): Promise<void> {
    const decisions: Record<string, string> = {
      'Documents/Chats/cousin_chat.txt': 'FEED_COUSIN',
      'Documents/Chats/best_friend_chat.txt': 'FEED_BEST_FRIEND',
      'Documents/Personal/diary_2024.txt': 'FEED_DIARY',
    };
    for (const [path, decision] of Object.entries(decisions)) {
      const key = path.includes('cousin_chat') ? 'cousin_chat' : path.includes('best_friend') ? 'best_friend_chat' : 'diary';
      if (this.state.opened.includes(path) && !this.state.fed.includes(key) && this.isVisible(this.content.disk[path])) {
        await this.askDecision(decision);
      }
    }
  }

  /** Evaluates a trigger's "if:" block. */
  check(condition: Record<string, unknown>): boolean {
    const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : [String(v)]);
    for (const [key, value] of Object.entries(condition)) {
      switch (key) {
        case 'flag':
          if (!list(value).every((f) => this.state.flags.includes(f))) return false;
          break;
        case 'not_flag':
          if (list(value).some((f) => this.state.flags.includes(f))) return false;
          break;
        case 'chapter':
          if (this.state.chapter !== value) return false;
          break;
        case 'decision': {
          const v = value as { decision?: string; is?: string };
          if (!v?.decision || this.state.decisions[v.decision]?.final !== v.is) return false;
          break;
        }
        case 'resemblance':
          if (this.resemblance() !== value) return false;
          break;
        case 'otto_installed':
          if (this.state.ottoInstalled !== Boolean(value)) return false;
          break;
        default:
          console.warn(`Unknown condition "${key}" in triggers.yaml`);
          return false;
      }
    }
    return true;
  }

  // â”€â”€â”€ chapters â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  startChapter(id: string, boot = false): void {
    const chapter = this.content.chapters.find((c) => c.id === id);
    if (!chapter) {
      console.warn(`Chapter "${id}" does not exist`);
      return;
    }
    this.state.chapter = id;
    if (chapter.start?.otto_installed !== undefined) this.state.ottoInstalled = chapter.start.otto_installed;
    if (chapter.start?.granted) this.state.granted = [...chapter.start.granted];
    this.setFlag(id);

    const begin = () => this.emit({ event: 'chapter_started', chapter: id });
    if (!boot) {
      begin();
      return;
    }
    const screen = el('div', 'boot');
    screen.append(el('div', 'boot-name', this.content.theme.os_name), el('div', 'boot-text', this.ui('booting')));
    this.stage.append(screen);
    const generation = this.generation;
    setTimeout(() => {
      screen.classList.add('out');
      setTimeout(() => {
        screen.remove();
        if (generation === this.generation) begin();
      }, 500);
    }, 1400);
  }

  endChapter(): void {
    this.generation++;
    this.hooks.onChapterEnd();
  }

  // â”€â”€â”€ apps â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  openApp(name: string, arg?: string): void {
    if (name === 'explorer') this.explorer.open(arg ?? '');
    else if (name === 'otto' && this.state.ottoInstalled) this.chat.open();
  }

  openFile(path: string): void {
    const node = this.content.disk[path.normalize('NFC')];
    if (!node) {
      console.warn(`File "${path}" does not exist`);
      return;
    }
    if (node.type === 'folder') {
      this.openApp('explorer', node.path);
      return;
    }
    if (!this.isVisible(node)) return;
    if (node.unlock && !this.state.flags.includes(node.unlock)) {
      void this.message(this.ui('locked_title'), this.ui('locked_order'));
      return;
    }
    if (node.puzzle && !this.state.flags.includes(`puzzle_${node.puzzle.id}_solved`)) {
      if (this.pendingFilePuzzles.has(node.path)) return;
      this.pendingFilePuzzles.add(node.path);
      void (async () => {
        try {
          const firstAttempt = !this.state.flags.includes(`puzzle_${node.puzzle!.id}_attempted`);
          this.setFlag(`puzzle_${node.puzzle!.id}_attempted`);
          if (firstAttempt) {
            for (const line of node.puzzle!.before ?? []) await this.dialogue(line);
          }
          await this.askPuzzle(node.puzzle!);
          if (node.puzzle!.successDialogue) {
            await this.dialogue({ speaker: 'player', text: node.puzzle!.successDialogue });
          }
          this.openFile(node.path);
        } finally {
          this.pendingFilePuzzles.delete(node.path);
        }
      })();
      return;
    }
    if (node.kind === 'unsupported') {
      void this.message(this.ui('cannot_open_title'), this.ui('cannot_open', { file: node.name }));
      return;
    }
    openFileWindow(this, node);
    if (!this.state.opened.includes(node.path)) this.state.opened.push(node.path);
    this.emit({ event: 'file_opened', file: node.path, kind: node.kind });
  }

  notify(opts: NotifyOptions): void {
    const from = opts.from ?? 'otto';
    const theme = this.content.theme;
    const title =
      opts.title ? this.fill(opts.title)
      : from === 'friend' ? `${this.state.profile.friend.name} Â· ${theme.otto_name}`
      : from === 'otto' ? theme.otto_name
      : theme.os_name;
    showToast(this.toastsEl, {
      icon: from === 'system' ? this.icon('computer') : this.ottoLogo(),
      title,
      text: this.fill(opts.text),
      onClick: () => {
        if (opts.chat) this.chat.openAt(opts.chat);
        else if (from !== 'system') this.openApp('otto');
      },
    });
  }

  /** A simple message box with an OK button. */
  message(title: string, text: string): Promise<void> {
    return new Promise((resolve) => {
      const id = `message:${Date.now()}`;
      const box = el('div', 'decision');
      box.append(el('p', 'decision-text', this.fill(text)));
      const actions = el('div', 'decision-options');
      const ok = el('button', 'btn', this.ui('ok'));
      ok.addEventListener('click', () => {
        this.wm.close(id);
        resolve();
      });
      actions.append(ok);
      box.append(actions);
      this.wm.open({ id, title: this.fill(title), width: 380, content: box, modal: true, closable: false });
      ok.focus();
    });
  }

  /** A conventional dialogue box. Friend art is customization/<gender>_<expression>.png. */
  dialogue(options: { speaker?: 'friend' | 'player' | 'narrator'; text: string; expression?: string; flashback?: boolean }): Promise<void> {
    return new Promise((resolve) => {
      const speaker = options.speaker ?? 'narrator';
      const speakerName = speaker === 'friend' ? this.state.profile.friend.name
        : speaker === 'player' ? this.ui('memory') : this.ui('story');
      this.stage.classList.toggle('flashback', Boolean(options.flashback));
      const box = el('div', `decision story-dialogue${options.flashback ? ' flashback-dialogue' : ''}${speaker === 'player' ? ' player-thought' : ''}`);
      const row = el('div', 'dialogue-row');
      let portrait: HTMLImageElement | null = null;
      let friendWindow: HTMLElement | null = null;
      if (speaker === 'friend') {
        const expression = options.expression?.toLowerCase();
        const gender = this.state.profile.friend.pronouns === 'she' ? 'female'
          : this.state.profile.friend.pronouns === 'he' ? 'male' : 'nonbinary';
        const imageName = expression && /^[a-z0-9_-]+$/.test(expression) ? `${gender}_${expression}.png` : '';
        if (imageName) {
          portrait = img(customAsset(imageName), 'dialogue-character', `${speakerName}, ${expression}`);
          portrait.addEventListener('error', () => {
            portrait?.remove();
            friendWindow?.classList.remove('story-dialogue-friend');
          }, { once: true });
        }
      }
      const copy = el('div', 'dialogue-copy');
      if (options.flashback) copy.append(el('div', 'flashback-label', this.ui('flashback')));
      const fullText = this.fill(options.text);
      const dialogueText = el('p', 'decision-text dialogue-text');
      copy.append(dialogueText);
      row.append(copy);
      box.append(row);

      const continueHint = el('div', 'dialogue-continue', this.ui('dialogue_continue'));
      continueHint.hidden = true;
      box.append(continueHint);
      const id = `dialogue:${++this.dialogueSequence}`;
      let typing = true;
      let cursor = 0;
      const typeTimer = window.setInterval(() => {
        cursor = Math.min(cursor + 1, fullText.length);
        dialogueText.textContent = fullText.slice(0, cursor);
        if (cursor >= fullText.length) completeText();
      }, 22);
      const completeText = () => {
        if (!typing) return;
        typing = false;
        window.clearInterval(typeTimer);
        dialogueText.textContent = fullText;
        continueHint.hidden = false;
      };
      const finish = () => {
        if (typing) {
          completeText();
          return;
        }
        this.wm.close(id);
        window.removeEventListener('keydown', onKeyDown);
        resolve();
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        finish();
      };
      box.addEventListener('click', finish);
      window.addEventListener('keydown', onKeyDown);
      const dialogueWindow = this.wm.open({ id, title: speakerName || this.ui('story'), width: speaker === 'friend' ? 680 : 540, content: box, modal: true, closable: false, className: 'story-dialogue' });
      const overlay = dialogueWindow.parentElement;
      overlay?.classList.add('dialogue-overlay');
      if (portrait) {
        friendWindow = dialogueWindow;
        dialogueWindow.classList.add('story-dialogue-friend');
        overlay?.append(portrait);
      }
    });
  }

  /** A retryable code puzzle. Only the solved flag is kept; typed guesses are never saved. */
  askPuzzle(options: { id: string; title: string; hint: string; answer: string; initialError?: string; success?: string; image?: string; evidence?: string; before?: { speaker: 'friend' | 'player' | 'narrator'; text: string }[]; successDialogue?: string }): Promise<void> {
    return new Promise((resolve) => {
      const id = `puzzle:${options.id}`;
      const box = el('div', 'decision puzzle-box');
      box.append(el('p', 'decision-text', this.fill(options.hint)));
      const evidence = options.image ? this.content.disk[options.image.normalize('NFC')] : undefined;
      if (evidence?.type === 'file' && evidence.kind === 'image' && evidence.src) {
        box.append(img(evidence.src, 'puzzle-evidence', evidence.name));
      }
      const evidenceFile = options.evidence ? this.content.disk[options.evidence.normalize('NFC')] : undefined;
      if (evidenceFile?.type === 'file' && evidenceFile.kind === 'text') {
        const note = el('pre', 'puzzle-evidence-text', this.fill(evidenceFile.text ?? ''));
        note.setAttribute('aria-label', evidenceFile.name);
        box.append(note);
      }
      const input = el('input', 'puzzle-input');
      input.type = 'text';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.maxLength = 64;
      input.setAttribute('aria-label', this.ui('puzzle_answer'));
      const error = el('p', 'puzzle-error', this.fill(options.initialError ?? ''));
      error.setAttribute('role', 'status');
      box.append(input, error);
      const actions = el('div', 'decision-options');
      const submit = el('button', 'btn btn-strong', this.ui('puzzle_submit'));
      const accept = () => {
        const normaliseCode = (value: string) => value.normalize('NFC').toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
        if (normaliseCode(input.value) !== normaliseCode(this.fill(options.answer))) {
          error.textContent = this.ui('puzzle_incorrect');
          input.focus();
          return;
        }
        this.setFlag(`puzzle_${options.id}_solved`);
        this.wm.close(id);
        this.emit({ event: 'puzzle_solved', puzzle: options.id });
        resolve();
        if (options.success) void this.message(this.ui('puzzle_solved_title'), this.fill(options.success));
      };
      submit.addEventListener('click', accept);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') accept();
      });
      actions.append(submit);
      box.append(actions);
      this.wm.open({ id, title: this.fill(options.title), width: 440, content: box, modal: true, closable: false });
      input.focus();
    });
  }

  /** Three scripted verification screens used by OTTO's last data request. */
  askCaptcha(options: {
    id: string; title: string; prompt: string; kind: 'shapes' | 'otto' | 'painting';
    correct?: number[]; image?: string; messages?: { text: string; expression: string }[]; flashbackSnippets?: string[];
  }): Promise<void> {
    return new Promise((resolve) => {
      const id = `captcha:${options.id}`;
      const box = el('div', `decision captcha-box captcha-${options.kind}`);
      box.append(el('p', 'decision-text captcha-prompt', this.fill(options.prompt)));
      const feedback = el('p', 'puzzle-error');
      feedback.setAttribute('role', 'status');
      const correct = new Set(options.correct ?? []);
      const selected = new Set<number>();
      let disturbanceTimer = 0;
      const finish = () => {
        if (disturbanceTimer) window.clearInterval(disturbanceTimer);
        this.stage.classList.remove('screen-glitch');
        this.state.captchaSelections[options.id] = [...selected].sort((a, b) => a - b);
        this.setFlag(`captcha_${options.id}_solved`);
        this.wm.close(id);
        resolve();
      };

      if (options.kind === 'painting') {
        const surface = el('div', 'captcha-surface');
        const grid = el('div', 'captcha-grid captcha-painting-grid');
        for (let index = 0; index < 16; index++) {
          const tile = el('button', 'captcha-tile captcha-painting-tile');
          const row = Math.floor(index / 4);
          const column = index % 4;
          if (options.image) {
            tile.style.backgroundImage = `url("${customAsset(options.image)}")`;
            tile.style.backgroundSize = '400% 400%';
            tile.style.backgroundPosition = `${column * 100 / 3}% ${row * 100 / 3}%`;
          }
          tile.setAttribute('aria-label', `Tile ${index + 1}`);
          tile.setAttribute('aria-pressed', 'false');
          tile.addEventListener('click', () => toggleTile(index, tile));
          grid.append(tile);
        }
        const disturbance = el('div', 'captcha-disturbance');
        surface.append(grid, disturbance);
        box.append(surface, feedback);
        const flashes = [
          ...(options.messages ?? []).map((line) => line.text),
          ...(options.flashbackSnippets ?? []),
        ];
        let flashIndex = 0;
        if (flashes.length) {
          disturbanceTimer = window.setInterval(() => {
            disturbance.textContent = this.fill(flashes[flashIndex % flashes.length]);
            disturbance.classList.toggle('captcha-memory', flashIndex >= (options.messages?.length ?? 0));
            flashIndex++;
            this.stage.classList.add('screen-glitch');
            window.setTimeout(() => this.stage.classList.remove('screen-glitch'), 140);
          }, 1100);
        }
        const submit = el('button', 'btn btn-strong', this.ui('puzzle_submit'));
        submit.addEventListener('click', finish);
        const actions = el('div', 'decision-options');
        actions.append(submit);
        box.append(actions);
      } else {
        const grid = el('div', `captcha-grid${options.kind === 'otto' ? ' captcha-logo-grid' : ''}`);
        const shapes = ['\u25cb', '\u25cb', '\u25b3', '\u25a1', '\u25cb', '\u25a1', '\u25cb', '\u25b3', '\u25a1', '\u25b3', '\u25a1', '\u25b3', '\u25a1', '\u25b3', '\u25a1', '\u25b3'];
        for (let index = 0; index < 16; index++) {
          const tile = el('button', 'captcha-tile');
          tile.setAttribute('aria-pressed', 'false');
          if (options.kind === 'shapes') {
            tile.append(el('span', 'captcha-shape', shapes[index]));
            tile.setAttribute('aria-label', `Tile ${index + 1}: ${shapes[index] === '\u25cb' ? 'circle' : shapes[index] === '\u25a1' ? 'square' : 'triangle'}`);
          } else {
            tile.append(img(this.ottoLogo(), `captcha-logo captcha-logo-${index}`, `OTTO logo tile ${index + 1}`));
            tile.setAttribute('aria-label', `OTTO logo tile ${index + 1}`);
          }
          tile.addEventListener('click', () => toggleTile(index, tile));
          grid.append(tile);
        }
        box.append(grid, feedback);
        const submit = el('button', 'btn btn-strong', this.ui('puzzle_submit'));
        submit.addEventListener('click', () => {
          if (selected.size === correct.size && [...selected].every((index) => correct.has(index))) finish();
          else feedback.textContent = this.ui('captcha_try_again');
        });
        const actions = el('div', 'decision-options');
        actions.append(submit);
        box.append(actions);
      }

      const toggleTile = (index: number, tile: HTMLButtonElement) => {
        if (selected.has(index)) {
          selected.delete(index);
          tile.classList.remove('selected');
          tile.setAttribute('aria-pressed', 'false');
        } else {
          selected.add(index);
          tile.classList.add('selected');
          tile.setAttribute('aria-pressed', 'true');
        }
        feedback.textContent = '';
      };

      this.wm.open({ id, title: this.fill(options.title), width: options.kind === 'painting' ? 560 : 520, content: box, modal: true, closable: false });
    });
  }
  /** Shows a decision from decisions.yaml; resolves with the chosen option id. */
  askDecision(id: string): Promise<string> {
    const pending = this.pendingDecisions.get(id);
    if (pending) return pending;
    const decision = this.content.decisions[id];
    if (!decision) {
      console.warn(`Decision "${id}" does not exist`);
      return Promise.resolve('');
    }
      const windowId = `decision:${id}`;
    const promise = new Promise<string>((resolve) => {
      const ad = ['A', 'A2', 'A3', 'A4'].includes(id);
      const intrusion = ad || id.startsWith('ACCESS_') || id.startsWith('FEED_');
      if (ad) this.state.adsShown++;
      const box = el('div', `decision${ad ? ' otto-ad' : ''}`);
      if (decision.text) box.append(el('p', 'decision-text', this.fill(decision.text)));
      const options = el('div', 'decision-options');
      for (const option of decision.options) {
        const button = el('button', 'btn decision-btn', this.fill(option.label));
        button.addEventListener('click', () => {
          const previous = this.state.decisions[id];
          this.state.decisions[id] = { first: previous?.first ?? option.id, final: option.id };
          const finish = () => {
            if (ad && option.id !== 'A_install') this.state.adsIgnored++;
            this.wm.close(windowId);
            this.pendingDecisions.delete(id);
            resolve(option.id);
            this.emit({ event: 'decision_made', decision: id, option: option.id });
          };
          if (!option.consequence) {
            finish();
            return;
          }
          const ok = el('button', 'btn', this.ui('ok'));
          ok.addEventListener('click', finish);
          const okRow = el('div', 'decision-options');
          okRow.append(ok);
          box.replaceChildren(el('p', 'decision-consequence', this.fill(option.consequence)), okRow);
          ok.focus();
        });
        options.append(button);
      }
      box.append(options);
      this.wm.open({ id: windowId, title: this.fill(decision.title), width: 460, content: box, modal: !intrusion, closable: false, className: intrusion ? 'win-intrusion' : undefined });
    });
    this.pendingDecisions.set(id, promise);
    return promise;
  }

  // â”€â”€â”€ actions from the story files â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  async runActions(actions: Action[] | undefined, where: string): Promise<void> {
    const generation = this.generation;
    for (const action of actions ?? []) {
      if (generation !== this.generation || this.destroyed) return;
      const [name, value] = typeof action === 'string' ? [action, undefined] : (Object.entries(action)[0] ?? []);
      try {
        switch (name) {
          case 'wait':
            await sleep(Number(value) * 1000);
            break;
          case 'set_flag':
            this.setFlag(String(value));
            break;
          case 'set_objective':
            this.objectiveEl.textContent = this.fill(String(value));
            this.objectiveEl.hidden = !String(value).trim();
            this.objectiveEl.classList.remove('objective-glitch');
            void this.objectiveEl.offsetWidth;
            if (this.state.route === 'otto') this.objectiveEl.classList.add('objective-glitch');
            break;
          case 'set_route':
            this.state.route = value === 'ethic' || value === 'otto' ? value : 'none';
            break;
          case 'install_otto':
            this.state.ottoInstalled = true;
            this.state.route = 'otto';
            this.changed();
            break;
          case 'uninstall_otto':
            this.state.ottoInstalled = false;
            this.state.route = 'ethic';
            this.state.granted = [];
            this.wm.close('otto', true);
            this.changed();
            break;
          case 'grant_data': {
            const category = String(value);
            if (!this.state.granted.includes(category)) this.state.granted.push(category);
            this.changed();
            break;
          }
          case 'feed_file':
            this.feedFile(String(value));
            break;
          case 'ask_open_files':
            await this.askAboutOpenedFiles();
            break;
          case 'delete_data': {
            const category = String(value);
            if (!this.state.deletedCategories.includes(category)) this.state.deletedCategories.push(category);
            this.state.granted = this.state.granted.filter((granted) => granted !== category);
            for (const file of Object.values(this.content.disk).filter((node): node is DiskFile => node.type === 'file' && node.category === category)) {
              this.wm.close(`file:${file.path}`, true);
            }
            this.changed();
            break;
          }
          case 'delete_file': {
            const path = String(value).normalize('NFC');
            const file = this.content.disk[path];
            if (!file || file.type !== 'file') break;
            if (!this.state.deletedFiles.includes(path)) this.state.deletedFiles.push(path);
            const categoryRemains = Object.values(this.content.disk).some((node) =>
              node.type === 'file' && node.category === file.category && node.path !== path &&
              !this.state.deletedFiles.includes(node.path) && !this.state.deletedCategories.includes(node.category),
            );
            if (!categoryRemains) this.state.granted = this.state.granted.filter((category) => category !== file.category);
            this.wm.close(`file:${path}`, true);
            this.changed();
            break;
          }
          case 'start_chapter':
            this.startChapter(String(value));
            break;
          case 'open_app':
            this.openApp(String(value));
            break;
          case 'open_file':
            this.openFile(String(value));
            break;
          case 'close_app': {
            const target = String(value);
            this.wm.close(target === 'otto' || target === 'explorer' ? target : `file:${target.normalize('NFC')}`);
            break;
          }
          case 'notify':
            this.notify(value as NotifyOptions);
            break;
          case 'show_message': {
            const v = value as { title?: string; text?: string };
            await this.message(v.title ?? '', v.text ?? '');
            break;
          }
          case 'show_dialogue':
            await this.dialogue(value as { speaker?: 'friend' | 'player' | 'narrator'; text: string; expression?: string; flashback?: boolean });
            break;
          case 'ask_puzzle':
            await this.askPuzzle(value as { id: string; title: string; hint: string; answer: string; initialError?: string; success?: string; image?: string; evidence?: string; before?: { speaker: 'friend' | 'player' | 'narrator'; text: string }[]; successDialogue?: string });
            break;
          case 'ask_captcha':
            await this.askCaptcha(value as { id: string; title: string; prompt: string; kind: 'shapes' | 'otto' | 'painting'; correct?: number[]; image?: string; messages?: { text: string; expression: string }[]; flashbackSnippets?: string[] });
            break;
          case 'start_chat':
            this.chat.openAt(String(value));
            break;
          case 'ask_decision':
            await this.askDecision(String(value));
            break;
          case 'screen_glitch': {
            const duration = Math.max(100, Math.min(2000, Number(value) || 700));
            this.stage.classList.remove('screen-glitch');
            void this.stage.offsetWidth;
            this.stage.classList.add('screen-glitch');
            window.setTimeout(() => this.stage.classList.remove('screen-glitch'), duration);
            break;
          }
          case 'end_chapter':
            this.endChapter();
            break;
          default:
            console.warn(`Unknown action "${name}" in ${where}`);
        }
      } catch (err) {
        console.error(`Action "${name}" failed in ${where}`, err);
      }
    }
  }

  // â”€â”€â”€ cleanup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  destroy(): void {
    this.destroyed = true;
    this.generation++;
    this.stage.classList.remove('haunted', 'screen-glitch', 'flashback');
    for (const t of this.timers) clearInterval(t);
    this.wm.closeAll();
    this.listeners.clear();
  }
}
