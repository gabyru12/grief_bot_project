import type { Action, Content, DecisionOption, DiskFile, DiskNode, Lock } from './content/types';
import { customAsset } from './content/load';
import { el, sleep } from './dom';
import { Bus, type GameEvent } from './engine/bus';
import { TriggerRunner } from './engine/runner';
import { fill, normaliseCode, uiText } from './engine/text';
import { saveGame, type GameState } from './engine/state';
import { WindowManager } from './os/windows';
import { renderDesktop } from './os/desktop';
import { renderTaskbar } from './os/taskbar';
import { showToast } from './os/notifications';
import { playSound } from './os/sound';
import { DialogueBox, dialogueHost } from './os/dialogue';
import { LockScreen } from './os/lockscreen';
import { STAGE_H, STAGE_W, TASKBAR_H } from './os/stage';
import { Explorer } from './apps/explorer';
import { openFileWindow } from './apps/viewers';
import { OttoChat } from './apps/otto-chat';
import { OttoSetup } from './apps/otto-setup';
import { guessCode, openCodePrompt } from './apps/code-prompt';
import { openRhythmGame, runCaptchas } from './apps/horror';
import { accuse, finaleLayer, offerMissing, ottoEnters, ottoLeaves, panic } from './apps/finale';
import { glitch } from './os/glitch';
import { loadChart, loadLyricsText } from './minigame/chart';
import { OttoRhythm, type RhythmResult } from './minigame/rhythm';

interface NotifyOptions {
  from?: 'otto' | 'friend' | 'system';
  text: string;
  title?: string;
  /** An otto.yaml conversation to open when the notification is clicked. */
  chat?: string;
}

export interface GameHooks {
  /** The player confirmed Shut down. */
  onShutDown: () => void;
}

/**
 * The run on the friend's laptop: the lock screen, desktop, windows, the dialogue box, the
 * objective note, OTTO's ads, installer and chat, and the trigger runner that plays the
 * writers' story files. There are no chapters: the run is continuous and is saved after each
 * decision taken, each ad ignored and each puzzle solved.
 */
export class Game {
  readonly bus = new Bus();
  get stageEl(): HTMLElement {
    return this.stage;
  }
  readonly wm: WindowManager;
  readonly chat: OttoChat;
  readonly explorer: Explorer;
  readonly setup: OttoSetup;
  readonly dialogue: DialogueBox;
  /** Bumped when the game is left; running action lists stop. */
  generation = 0;

  private runner: TriggerRunner;
  private listeners = new Set<() => void>();
  private desktopEl = el('div', 'desktop');
  private objectiveEl = el('div', 'objective');
  private taskbarEl = el('div', 'taskbar');
  private toastsEl = el('div', 'toasts');
  private timers: number[] = [];
  private lastActivity = Date.now();
  private idleFired = false;
  private destroyed = false;
  private confirmingShutDown = false;
  /** The Shut down question while it is on screen (a minigame stopped by it waits for the answer). */
  private shutDownAsk: Promise<boolean> | null = null;
  /** The rhythm minigame while it is playing (it covers the desktop, not the taskbar). */
  private minigame: OttoRhythm | null = null;
  private minigameLoading = false;
  private pleading = false;
  private pendingDecisions = new Map<string, Promise<string>>();
  private lockScreen: LockScreen | null = null;
  /** Wrong attempts per puzzle in this page load (not saved, not sent). */
  private wrongAttempts = new Map<string, number>();
  private readonly onActivity = () => {
    this.lastActivity = Date.now();
    this.idleFired = false;
  };

  constructor(
    readonly content: Content,
    private stage: HTMLElement,
    readonly state: GameState,
    private hooks: GameHooks,
  ) {
    // The friend's pronouns as a flag (friend_she, friend_he or friend_they), so a file can depend on
    // them with "hidden_until" in _meta.yaml (the will's record photo). Flags are never sent.
    const pronounFlag = `friend_${state.profile.friend.pronouns}`;
    if (!state.flags.includes(pronounFlag)) state.flags.push(pronounFlag);
    const windowLayer = el('div', 'win-layer');
    const modalLayer = el('div', 'modal-layer');
    this.stage.append(this.desktopEl, this.objectiveEl, windowLayer, this.taskbarEl, this.toastsEl, modalLayer);
    this.dialogue = new DialogueBox(this.stage, dialogueHost(content, state.profile), this.stage);

    this.wm = new WindowManager(windowLayer, modalLayer, { w: STAGE_W, h: STAGE_H - TASKBAR_H });
    this.wm.labels = { minimise: this.ui('minimise'), close: this.ui('close') };
    this.wm.onChange = () => renderTaskbar(this, this.taskbarEl);
    this.wm.onClosed = (meta) => {
      if (!this.destroyed) this.emit({ event: 'window_closed', app: meta.app, file: meta.file });
    };

    this.chat = new OttoChat(this);
    this.explorer = new Explorer(this);
    this.setup = new OttoSetup(this);
    this.runner = new TriggerRunner(content.triggers, this, state.firedTriggers);
    // The coded story (ads, installer) runs before the writers' triggers for the same event.
    this.bus.on((e) => this.setup.handle(e));
    this.bus.on((e) => this.runner.handle(e));

    this.onChange(() => {
      renderDesktop(this, this.desktopEl);
      renderTaskbar(this, this.taskbarEl);
    });
    renderDesktop(this, this.desktopEl);
    renderTaskbar(this, this.taskbarEl);
    this.renderObjective(false);
    this.showLockScreen();

    this.stage.addEventListener('pointerdown', this.onActivity);
    window.addEventListener('keydown', this.onActivity);
    this.timers.push(window.setInterval(() => this.checkIdle(), 1000));
    this.timers.push(window.setInterval(() => renderTaskbar(this, this.taskbarEl), 30_000));
  }

  /**
   * Boots the laptop, then plays `resume`: "game_started" for a new run, or the event of
   * the last save point when a run is resumed after a refresh.
   */
  start(resume: GameEvent | null): void {
    const screen = el('div', 'boot');
    screen.append(el('div', 'boot-name', this.content.theme.os_name), el('div', 'boot-text', this.ui('booting')));
    this.stage.append(screen);
    const generation = this.generation;
    setTimeout(() => {
      screen.classList.add('out');
      setTimeout(() => {
        screen.remove();
        if (generation !== this.generation) return;
        this.chat.resume();
        if (resume) this.checkpoint(resume);
        // Dev only: ?fnf (or ?fnf=<chart id>) starts the rhythm minigame straight away, for testing.
        const test = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('fnf') : null;
        if (test !== null) setTimeout(() => void this.playMinigame(test || 'hero'), 800);
      }, 500);
    }, 1400);
  }

  // ─── text and assets ──────────────────────────────────────────────────────

  fill(text: string, options?: { html?: boolean }): string {
    return fill(text, this.state.profile, options);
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

  // ─── state ────────────────────────────────────────────────────────────────

  emit(e: GameEvent): void {
    if (!this.destroyed) this.bus.emit(e);
  }

  /** A save point: saves the whole state, then plays the event (if any). */
  checkpoint(e: GameEvent | null): void {
    if (this.destroyed) return;
    saveGame(this.state, e);
    if (e) this.emit(e);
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
    const added = !this.state.flags.includes(flag);
    if (added) this.state.flags.push(flag);
    this.changed();
    if (added) this.emit({ event: 'flag_set', flag });
  }

  /** A file or folder is visible unless it is hidden until a flag is set, or was deleted. */
  isVisible(node: DiskNode): boolean {
    if (node.hidden_until && !this.state.flags.includes(node.hidden_until)) return false;
    if (this.state.deleted.includes(node.path)) return false;
    return true;
  }

  /** True for a password-protected file that hasn't been unlocked yet. */
  isLocked(node: DiskNode): node is DiskFile & { locked: Lock } {
    return node.type === 'file' && node.locked !== null && !this.state.unlocked.includes(node.path);
  }

  // ─── puzzles: the lock screen and locked files ────────────────────────────

  /**
   * Checks a typed password. Capitals, accents, spaces and punctuation don't count. After the
   * 2nd wrong attempt, the puzzle's hint appears once as a thought; the answer is never given.
   */
  tryCode(puzzle: string, lock: Lock, typed: string): boolean {
    const answer = normaliseCode(typed);
    // A code may depend on the friend's pronouns: {friend: she version | he version | they version}.
    if (answer && lock.codes.some((code) => normaliseCode(this.fill(code)) === answer)) return true;
    playSound('error');
    const wrong = (this.wrongAttempts.get(puzzle) ?? 0) + 1;
    this.wrongAttempts.set(puzzle, wrong);
    if (wrong === 2 && lock.hint) {
      this.pulseObjective();
      void this.dialogue.play([{ speaker: 'player', text: lock.hint }]);
    }
    return false;
  }

  /** A puzzle solved ("lockscreen" or a file's path): saved, then "puzzle_solved" plays. */
  solvePuzzle(puzzle: string): void {
    if (!this.state.unlocked.includes(puzzle)) this.state.unlocked.push(puzzle);
    this.changed();
    this.checkpoint(puzzle === 'lockscreen' ? { event: 'puzzle_solved', puzzle } : { event: 'puzzle_solved', puzzle, file: puzzle });
  }

  private showLockScreen(): void {
    const lock = this.content.lockscreen;
    if (!lock || this.state.unlocked.includes('lockscreen')) return;
    this.lockScreen = new LockScreen(this, lock, () => {
      this.lockScreen?.remove();
      this.lockScreen = null;
      this.stage.classList.remove('locked');
      this.solvePuzzle('lockscreen');
    });
    this.stage.classList.add('locked');
    this.stage.append(this.lockScreen.root);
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
        case 'decision': {
          const v = value as { decision?: string; is?: string };
          if (!v?.decision || this.state.decisions[v.decision] !== v.is) return false;
          break;
        }
        case 'otto_installed':
          if (this.state.ottoInstalled !== Boolean(value)) return false;
          break;
        case 'objective':
          if (this.state.objective !== value) return false;
          break;
        case 'chose':
          if (!list(value).every((o) => Object.values(this.state.decisions).includes(o))) return false;
          break;
        case 'not_chose':
          if (list(value).every((o) => Object.values(this.state.decisions).includes(o))) return false;
          break;
        case 'files_decided':
          if (this.filesDecided() !== Boolean(value)) return false;
          break;
        case 'chat_idle': {
          const chat = this.state.chat;
          if ((!chat.active && chat.queue.length === 0) !== Boolean(value)) return false;
          break;
        }
        case 'main_part_over':
          if (this.state.mainPartOver !== Boolean(value)) return false;
          break;
        default:
          console.warn(`Unknown condition "${key}" in triggers.yaml`);
          return false;
      }
    }
    return true;
  }

  /**
   * Records a choice. Every write to state.decisions goes through here: "decisions" keeps the last
   * option (what the story and the reflection use), "decisionsFirst" the first one (both are sent).
   */
  setDecision(id: string, option: string): void {
    this.state.decisions[id] = option;
    this.state.decisionsFirst[id] ??= option;
  }

  /** The main part is over (developers' message, ending 2's panic or ending 3's own shut down). */
  markMainPartOver(): void {
    this.state.mainPartOver = true;
    this.state.mainEndedAt ??= Date.now();
  }

  /** True once every decision about a file (decisions.yaml entries with "file:") has been taken. */
  filesDecided(): boolean {
    return Object.values(this.content.decisions).every((d) => !d.file || this.state.decisions[d.id] !== undefined);
  }

  // ─── objective note ───────────────────────────────────────────────────────

  setObjective(id: string): void {
    if (!this.content.objectives[id]) {
      console.warn(`Objective "${id}" does not exist`);
      return;
    }
    if (this.state.objective === id) return;
    this.state.objective = id;
    this.renderObjective(true);
    renderTaskbar(this, this.taskbarEl); // the Shut down button pulses while the objective is "shut_down"
    if (this.content.objectives[id].glitch) {
      glitch(this.stage, 1.2);
      playSound('glitch');
    }
  }

  private renderObjective(isNew: boolean): void {
    const objective = this.state.objective ? this.content.objectives[this.state.objective] : undefined;
    this.objectiveEl.hidden = !objective;
    if (!objective) return;
    this.objectiveEl.classList.toggle('glitched', Boolean(objective.glitch));
    this.objectiveEl.classList.toggle('alarm', Boolean(objective.alarm));
    this.objectiveEl.replaceChildren(el('div', 'objective-label', this.ui('objective')), el('div', 'objective-text', this.fill(objective.text)));
    if (isNew) {
      playSound('click');
      this.pulseObjective();
    }
  }

  pulseObjective(): void {
    this.objectiveEl.classList.remove('pulse');
    void this.objectiveEl.offsetWidth; // restart the animation
    this.objectiveEl.classList.add('pulse');
  }

  // ─── apps ─────────────────────────────────────────────────────────────────

  openApp(name: string, arg?: string): void {
    if (name === 'explorer') this.explorer.open(arg ?? '');
    else if (name === 'otto' && this.state.ottoInstalled) this.chat.open();
    else if (name === 'otto_ad') this.setup.showAds();
    else if (name === 'rhythm_game') openRhythmGame(this);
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
    if (this.isLocked(node)) {
      const fresh = !this.wm.has(`lock:${node.path}`);
      openCodePrompt(this, node, node.locked);
      if (fresh) this.emit({ event: 'puzzle_opened', puzzle: node.path, file: node.path });
      return;
    }
    if (node.kind === 'unsupported') {
      playSound('error');
      void this.message(this.ui('cannot_open_title'), this.ui('cannot_open', { file: node.name }));
      return;
    }
    openFileWindow(this, node);
    const first = !this.state.opened.includes(node.path);
    if (first) this.state.opened.push(node.path);
    this.emit({ event: 'file_opened', file: node.path, kind: node.kind, first });
  }

  /** Removes a file from the laptop for good. */
  deleteFile(path: string): void {
    const node = this.content.disk[path.normalize('NFC')];
    if (!node || node.type !== 'file') {
      console.warn(`File "${path}" does not exist`);
      return;
    }
    if (!this.state.deleted.includes(node.path)) this.state.deleted.push(node.path);
    this.wm.close(`file:${node.path}`, true);
    this.wm.close(`lock:${node.path}`, true);
    this.changed();
  }

  /** Called by the installer once decision B is taken: OTTO's icons appear, then "otto_installed". */
  markOttoInstalled(): void {
    if (this.state.ottoInstalled) return;
    this.state.ottoInstalled = true;
    this.changed();
    this.emit({ event: 'otto_installed' });
  }

  /** OTTO's Uninstall button (theme E): it pleads, then asks. */
  async requestUninstall(): Promise<void> {
    if (!this.state.ottoInstalled || this.dialogue.busy || this.pleading) return;
    this.pleading = true;
    playSound('heartbeat');
    this.setFlag('otto_pleaded');
    const plea = this.content.dialogue.uninstall_plea?.lines ?? [];
    await this.chat.say(plea.map((line) => this.fill(line.text)));
    if (this.state.ottoInstalled) await this.askDecision('E');
    this.pleading = false;
  }

  /** Removes OTTO for real: its window, icons and anything it was about to say. */
  uninstallOtto(): void {
    if (!this.state.ottoInstalled) return;
    this.state.ottoInstalled = false;
    this.state.chat.queue = [];
    this.state.chat.active = null;
    this.wm.close('otto', true);
    this.wm.close('rhythm_game', true);
    this.minigame?.stop();
    this.toastsEl.replaceChildren();
    this.stage.querySelector('.panic-layer')?.remove();
    this.setFlag('otto_removed');
    this.checkpoint({ event: 'otto_removed' });
  }

  notify(opts: NotifyOptions): void {
    const from = opts.from ?? 'otto';
    this.toast(from, opts.title ? this.fill(opts.title) : undefined, this.fill(opts.text), () => {
      if (opts.chat) this.chat.openAt(opts.chat);
      else if (from !== 'system') this.openApp('otto');
    });
  }

  /** A notification with text that is already filled in. */
  toast(from: 'otto' | 'friend' | 'system', title: string | undefined, text: string, onClick?: () => void): void {
    const theme = this.content.theme;
    playSound('chime');
    showToast(this.toastsEl, {
      icon: from === 'system' ? this.icon('computer') : this.ottoLogo(),
      title:
        title ??
        (from === 'friend' ? `${this.state.profile.friend.name} · ${theme.otto_name}`
        : from === 'otto' ? theme.otto_name
        : theme.os_name),
      text,
      onClick,
    });
  }

  /** A simple message box with an OK button. */
  message(title: string, text: string): Promise<void> {
    return this.confirm(title, text, this.ui('ok')).then(() => undefined);
  }

  /** A message box; resolves true for the first button, false for "cancel" (if given). */
  confirm(title: string, text: string, okLabel: string, cancelLabel?: string): Promise<boolean> {
    return new Promise((resolve) => {
      const id = `message:${Date.now()}`;
      const box = el('div', 'decision');
      box.append(el('p', 'decision-text', text));
      const actions = el('div', 'decision-options');
      const button = (label: string, value: boolean) => {
        const b = el('button', 'btn decision-btn', label);
        b.addEventListener('click', () => {
          this.wm.close(id);
          resolve(value);
        });
        actions.append(b);
        return b;
      };
      const ok = button(okLabel, true);
      if (cancelLabel) button(cancelLabel, false);
      box.append(actions);
      this.wm.open({ id, title, width: 380, content: box, modal: true, closable: false });
      ok.focus();
    });
  }

  // ─── dialogue box and decisions ───────────────────────────────────────────

  showDialogue(id: string): Promise<void> {
    const d = this.content.dialogue[id];
    if (!d) {
      console.warn(`Dialogue "${id}" does not exist`);
      return Promise.resolve();
    }
    return this.dialogue.play(d.lines, { flashback: d.flashback, image: d.image });
  }

  /** The options a decision shows now (a file decision depends on whether OTTO is installed). */
  decisionOptions(id: string): DecisionOption[] {
    const d = this.content.decisions[id];
    if (!d) return [];
    return d.options ?? (this.state.ottoInstalled ? d.if_otto : d.if_no_otto) ?? [];
  }

  /**
   * Shows a decision from decisions.yaml in the dialogue box. The choice is saved as soon as
   * it is clicked; "decision_made" plays once the player has read the consequence.
   * `onChosen` runs before the save (the OTTO chat uses it to pick what it says next).
   */
  askDecision(id: string, onChosen?: (optionId: string) => void): Promise<string> {
    const pending = this.pendingDecisions.get(id);
    if (pending) return pending;
    const decision = this.content.decisions[id];
    if (!decision) {
      console.warn(`Decision "${id}" does not exist`);
      return Promise.resolve('');
    }
    const request = {
      title: this.fill(decision.title),
      text: decision.text ? this.fill(decision.text) : undefined,
      options: this.decisionOptions(id).map((o) => ({
        id: o.id,
        label: this.fill(o.label),
        consequence: o.consequence ? this.fill(o.consequence) : undefined,
      })),
    };
    const event = (option: string): GameEvent => ({ event: 'decision_made', decision: id, option });
    const promise = this.dialogue
      .ask(request, (option) => {
        if (this.destroyed) return;
        this.setDecision(id, option);
        onChosen?.(option);
        saveGame(this.state, event(option));
      })
      .then((option) => {
        this.pendingDecisions.delete(id);
        this.emit(event(option));
        return option;
      });
    this.pendingDecisions.set(id, promise);
    return promise;
  }

  /** The developers' "game over" message, then the Shut down objective; free exploration follows. */
  async endMainPart(): Promise<void> {
    if (this.state.mainPartOver) return;
    this.markMainPartOver();
    await this.showDialogue('game_over');
    this.setObjective('shut_down');
    this.checkpoint(null);
  }

  // ─── the rhythm minigame (Beat Garden, src/minigame/) ─────────────────────

  /**
   * Plays the rhythm minigame on customization/fnf/<id>.chart.json (the whole song, unless the chart has a "from"–"until" excerpt).
   * It covers the desktop but not the taskbar. When it ends (song finished, lost and left, left with Q,
   * or stopped by Shut down or by leaving the game), the flags "<id>_played" (and "<id>_won") are set and
   * "minigame_finished" (game, result = won | quit, rank, accuracy, misses) plays for triggers.yaml.
   * Nothing of it is sent. If it can't load, it counts as left, so the story goes on.
   */
  async playMinigame(id: string, final = false): Promise<void> {
    if (this.minigame || this.minigameLoading || this.destroyed) return;
    this.minigameLoading = true;
    const generation = this.generation;
    const gone = () => this.destroyed || generation !== this.generation;
    // Dev only: Rui's tools ?fnfrecord, ?fnflyrics, ?fnfdebug and ?fnfstart=<seconds>.
    const params = new URLSearchParams(import.meta.env.DEV ? window.location.search : '');
    const record = params.has('fnfrecord');
    const stamp = params.has('fnflyrics');
    let result: RhythmResult = { result: 'quit', rank: '-', score: 0, accuracy: 0, misses: 0, maxCombo: 0 };
    try {
      const chart = await loadChart(id);
      const lyricsStamp = stamp ? await loadLyricsText(id) : undefined;
      if (stamp && !lyricsStamp?.length) throw new Error(`?fnflyrics needs customization/fnf/${id}.lyrics.txt (one line of the song per row)`);
      if (this.shutDownAsk) await this.shutDownAsk; // Shut down was clicked while it loaded
      if (!gone()) {
        const debug = record || stamp || params.has('fnfdebug');
        this.minigame = new OttoRhythm(this, chart, { record, debug, lyricsStamp, silentWin: final, start: params.has('fnfdebug') ? Number(params.get('fnfstart')) || 0 : 0 });
        this.minigameLoading = false;
        result = await this.minigame.run();
      }
    } catch (err) {
      console.error('[fnf] the minigame could not start', err);
    }
    this.minigame = null;
    this.minigameLoading = false;
    // Won, no results: the black screen of the final scene is up before anything can show through.
    if (final && result.result === 'won' && !gone() && !record && !stamp) finaleLayer(this);
    // Stopped by Shut down: nothing else may open behind the question, so wait for the answer.
    if (this.shutDownAsk) await this.shutDownAsk;
    if (gone() || record || stamp) return;
    this.setFlag(`${id}_played`);
    if (result.result === 'won') this.setFlag(`${id}_won`);
    this.emit({ event: 'minigame_finished', game: id, result: result.result, rank: result.rank, accuracy: Math.round(result.accuracy), misses: result.misses });
  }

  // ─── Shut down ────────────────────────────────────────────────────────────

  /** The taskbar's Shut down button: always available, never disabled. */
  async shutDown(): Promise<void> {
    if (this.confirmingShutDown || this.destroyed) return;
    this.confirmingShutDown = true;
    // The minigame covers the desktop: its music, drawing and keys stop before the question is shown.
    this.minigame?.stop();
    // OTTO begs once; the Shut down button in that same box always works.
    const beg = this.state.ottoInstalled && this.state.objective !== 'shut_down_now' && !this.state.flags.includes('otto_begged');
    if (beg) {
      this.state.flags.push('otto_begged');
      playSound('heartbeat');
    }
    this.shutDownAsk = this.confirm(this.ui('shut_down_title'), this.ui(beg ? 'shut_down_beg' : 'shut_down_text'), this.ui('shut_down'), this.ui('cancel'));
    const yes = await this.shutDownAsk;
    this.shutDownAsk = null;
    this.confirmingShutDown = false;
    if (yes && !this.destroyed) this.hooks.onShutDown();
  }

  // ─── actions from the story files ─────────────────────────────────────────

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
            this.setObjective(String(value));
            break;
          case 'show_dialogue':
            await this.showDialogue(String(value));
            break;
          case 'open_app':
            this.openApp(String(value));
            break;
          case 'open_file':
            this.openFile(String(value));
            break;
          case 'close_app': {
            const target = String(value);
            this.wm.close(['otto', 'explorer', 'rhythm_game'].includes(target) ? target : `file:${target.normalize('NFC')}`);
            break;
          }
          case 'notify':
            this.notify(value as NotifyOptions);
            break;
          case 'start_chat':
            if (this.state.ottoInstalled) this.chat.openAt(String(value));
            else console.warn(`"start_chat: ${String(value)}" in ${where} was skipped: OTTO is not installed`);
            break;
          case 'ask_decision':
            await this.askDecision(String(value));
            break;
          case 'delete_file':
            this.deleteFile(String(value));
            break;
          case 'play_sound':
            playSound(String(value));
            break;
          case 'set_closing_scene':
            this.state.closingScene = String(value);
            break;
          case 'glitch':
            glitch(this.stage, Number(value) || 1);
            playSound('glitch');
            break;
          case 'run_captchas':
            await runCaptchas(this);
            break;
          case 'corrupt_files':
            // Open viewers are closed, so every file reopens in its changed form.
            for (const w of this.wm.list()) if (w.id.startsWith('file:')) this.wm.close(w.id, true);
            this.setFlag('corrupted');
            break;
          case 'start_claim': {
            const claims = value as { chose?: string; chat: string }[];
            const taken = Object.values(this.state.decisions);
            const claim = claims.find((c) => !c.chose || taken.includes(c.chose));
            if (claim && this.state.ottoInstalled) this.chat.openAt(claim.chat);
            break;
          }
          case 'accuse':
            void accuse(this, value as { photos: string[]; words: string[] });
            break;
          case 'offer_missing':
            await offerMissing(this);
            break;
          case 'play_minigame':
            await this.playMinigame(String(value));
            break;
          case 'play_final_minigame':
            await this.playMinigame(String(value), true);
            break;
          case 'otto_enters':
            await ottoEnters(this);
            break;
          case 'otto_leaves':
            await ottoLeaves(this);
            break;
          case 'panic':
            this.markMainPartOver(); // Shut down now ends the game instead of leaving it
            panic(this, value as string[]);
            break;
          case 'shut_down_now':
            this.markMainPartOver();
            this.hooks.onShutDown();
            break;
          case 'end_main_part':
            await this.endMainPart();
            break;
          case 'guess_code': {
            const guess = value as { file: string; code: string };
            await this.dialogue.whenIdle();
            await guessCode(guess.file, String(guess.code));
            break;
          }
          default:
            console.warn(`Unknown action "${name}" in ${where}`);
        }
      } catch (err) {
        console.error(`Action "${name}" failed in ${where}`, err);
      }
    }
  }

  // ─── idle and cleanup ─────────────────────────────────────────────────────

  /** After a while with no clicks or keys: the "idle" event, and the objective's hint as a thought. */
  private checkIdle(): void {
    if (this.dialogue.busy || this.wm.hasModal() || this.minigame || this.stage.querySelector('.finale')) {
      this.lastActivity = Date.now();
      return;
    }
    const limit = this.content.settings.idle_seconds * 1000;
    if (this.idleFired || Date.now() - this.lastActivity < limit) return;
    this.idleFired = true;
    const objective = this.state.objective;
    this.emit({ event: 'idle', seconds: this.content.settings.idle_seconds, objective });
    const hint = objective ? this.content.objectives[objective]?.idle_hint : undefined;
    if (hint) {
      this.pulseObjective();
      void this.dialogue.play([{ speaker: 'player', text: hint }]);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.generation++;
    this.minigame?.stop();
    for (const t of this.timers) clearInterval(t);
    this.stage.removeEventListener('pointerdown', this.onActivity);
    window.removeEventListener('keydown', this.onActivity);
    this.dialogue.close();
    this.lockScreen?.remove();
    this.stage.classList.remove('locked');
    this.wm.closeAll();
    this.listeners.clear();
  }
}
