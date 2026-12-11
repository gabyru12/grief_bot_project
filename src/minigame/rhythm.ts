import { customAsset } from '../content/load';
import { el, sleep } from '../dom';
import { stopMusic } from '../os/music';
import { STAGE_H, STAGE_W, getScale } from '../os/stage';
import type { Game } from '../game';
import { ottoArt } from '../cutscene/otto-sprite';
import { AUTO_SHEET_DIR, DEFAULT_ANIMS, MONSTER_ANIMS, type Chart, type ChartNote, type FnfPose, type Lane, type PhaseFx, type SheetAnim } from './chart';

export interface RhythmResult {
  result: 'won' | 'quit';
  rank: string;
  score: number;
  accuracy: number;
  misses: number;
  maxCombo: number;
}

interface NoteState extends ChartNote {
  hit: boolean;
  missed: boolean;
  holding: boolean;
  dropped: boolean;
  done: boolean;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A lyric line that is on screen: its box, the text being typed out, and where it sits. */
interface LiveLyric {
  box: HTMLElement;
  typed: HTMLElement;
  rest: HTMLElement;
  text: string;
  total: number;
  start: number;
  dur: number;
  shown: number;
  rect: Rect;
}

const hits = (a: Rect, b: Rect, pad = 0): boolean =>
  a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

/** Small seeded random generator, so a line always lands in the same place on every playthrough. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SheetInfo {
  url: string;
  path: string;
  /** Set when this phase's own sheet was missing and another one stands in. */
  note?: string;
  size: number;
  frameW: number;
  frameH: number;
  fps: number;
  cols: number;
  rows: number;
  anims: Record<Exclude<FnfPose, 'miss'>, SheetAnim>;
}

interface Options {
  /** ?fnfrecord: play the song, press the arrows, and download the chart you played. */
  record: boolean;
  /** ?fnfdebug: clock, seeking (, and .) and time markers (M). */
  debug: boolean;
  /** ?fnflyrics: the lines of <id>.lyrics.txt to stamp with Space while the song plays (a synced .lrc is downloaded). */
  lyricsStamp?: string[];
  /** ?fnfstart=<seconds> (debug): jump straight into the song at this time. */
  start: number;
  /** Winning shows no results: the song fades out under a black screen and the game ends (the final scene follows). */
  silentWin?: boolean;
}

const LANE_COLORS = ['#c24b99', '#00e5ff', '#12fa05', '#f9393f'];
const CODES: Record<string, Lane> = {
  ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3,
};
const POSES: Exclude<FnfPose, 'miss'>[] = ['left', 'down', 'up', 'right'];

// Same timing windows as Friday Night Funkin' (seconds on each side of the note).
const WINDOWS = [
  { name: 'sick', max: 0.045, score: 350, weight: 1, health: 0.02 },
  { name: 'good', max: 0.09, score: 200, weight: 0.75, health: 0.01 },
  { name: 'bad', max: 0.135, score: 100, weight: 0.5, health: -0.01 },
  { name: 'meh', max: 0.16, score: 50, weight: 0.25, health: -0.03 },
] as const;
const HIT_LIMIT = WINDOWS[3].max;

const LANE_W = 112;
const ARROW = 98;
const STRUM_Y = 112;

export class OttoRhythm {
  private readonly generation: number;
  private readonly layer = el('div', 'fnf');
  private readonly camEl = el('div', 'fnf-cam');
  private readonly camFx = el('div', 'fnf-cam-fx');
  private readonly bgs = [el('div', 'fnf-bg'), el('div', 'fnf-bg')];
  private bgFront = 0;
  private readonly staticEl = el('div', 'fnf-static');
  private readonly vignetteEl = el('div', 'fnf-vignette');
  private readonly ottoEl = el('div', 'fnf-otto');
  private readonly poseEl = el('div', 'fnf-pose');
  private readonly canvas = el('canvas', 'fnf-canvas');
  private readonly g2 = this.canvas.getContext('2d')!;
  private readonly hud = el('div', 'fnf-hud');
  private readonly healthFill = el('div', 'fnf-health-fill');
  private readonly healthIcon = el('div', 'fnf-health-icon', 'O');
  private readonly timeFill = el('div', 'fnf-time-fill');
  private readonly scoreEl = el('div', 'fnf-score');
  private readonly judgeEl = el('div', 'fnf-judge');
  private readonly comboEl = el('div', 'fnf-combo');
  private readonly black = el('div', 'fnf-black');
  private readonly lineEl = el('div', 'fnf-line');
  private readonly overlay = el('div', 'fnf-overlay');
  private readonly debugEl = el('div', 'fnf-debug');
  private readonly fxEl = el('div', 'fnf-flash');
  private readonly staticFx = el('div', 'fnf-static-fx');
  private readonly glitchEl = el('div', 'fnf-glitch');
  private readonly lyricsEl = el('div', 'fnf-lyrics');
  private readonly stampEl = el('div', 'fnf-stamp');
  private readonly volEl = el('div', 'fnf-vol');

  private audio: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private volume = 0.45;
  private volTimer = 0;
  private camSway = 0;
  private camShake = 0;
  private camPulse = 0.025;
  private glitchLevel = 0;
  private glitchLeft = 0;
  private sceneFilter = 'none';
  private missLane: Lane | null = null;
  private lyricIdx = -1;
  private lyricLive: LiveLyric | null = null;
  private lyricGhosts: LiveLyric[] = [];
  private lyricSide = 0;
  private stamps: { t: number; text: string }[] = [];
  private stampIdx = 0;
  private startCtx = 0;
  private rate = 1;

  private notes: NoteState[] = [];
  private lo = 0; // every note before this index is finished
  private evIdx = 0;
  private held = [false, false, false, false];
  private flash = [0, 0, 0, 0];
  private health = 0.5;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private misses = 0;
  private counts = { sick: 0, good: 0, bad: 0, meh: 0 };
  private weighted = 0;
  private judged = 0;

  private sheets: Record<string, SheetInfo> = {};
  private activeSheet: SheetInfo | null = null;
  private sheetEl: HTMLElement | null = null;
  private sheetKey = -1;
  private poseStart = 0;
  private pose: FnfPose = 'idle';
  private poseUntil = 0;
  private artKey = '';
  private beat = -99;
  private phaseName = 'normal';
  private blackShown = -1;
  private paused = false;
  private state: 'loading' | 'playing' | 'failed' | 'finished' | 'closed' = 'loading';
  private frameId = 0;
  private lastFrame = 0;
  private recorded: ChartNote[] = [];
  private markers: string[] = [];
  private finish!: (r: RhythmResult) => void;

  private readonly onKeyDown = (e: KeyboardEvent) => this.keyDown(e);
  private readonly onKeyUp = (e: KeyboardEvent) => this.keyUp(e);
  private readonly onBlur = () => {
    if (this.state === 'playing' && !this.paused && !this.free) this.setPause(true);
  };

  /** "Reduce flashing" (the .calm class on the stage): no flash, glitch, static, shake or camera pulse. */
  private readonly calm: boolean;
  /** The excerpt of the song being played (chart "from" / "until"), or null for the whole song. */
  private readonly cut: { from: number; until: number } | null;

  constructor(
    private game: Game,
    private chart: Chart,
    private opts: Options,
  ) {
    this.generation = game.generation;
    this.calm = game.stageEl.classList.contains('calm');
    const cut = !this.free && chart.from !== undefined && chart.until !== undefined ? { from: chart.from, until: chart.until } : null;
    this.cut = cut;
    if (cut) {
      // only the excerpt: its notes and lyrics, and the events up to its end (the earlier ones set the look it starts with)
      this.chart = {
        ...chart,
        notes: chart.notes.filter((n) => n.t >= cut.from && n.t < cut.until),
        lyrics: chart.lyrics.filter((l) => l.t >= cut.from && l.t < cut.until),
        events: chart.events.filter((e) => e.t < cut.until),
      };
    }
  }

  /** Record and lyrics-sync modes: the song just plays, nothing is judged. */
  private get free(): boolean {
    return this.opts.record || !!this.opts.lyricsStamp;
  }

  /** Ends the song at once (Shut down, leaving the game): the music, the drawing and the captured keys stop. */
  stop(): void {
    this.close(this.summary('quit'));
  }

  private alive(): boolean {
    return this.generation === this.game.generation && this.state !== 'closed';
  }

  // ─── running ──────────────────────────────────────────────────────────────

  /** Plays the whole minigame. Resolves when the player leaves it (after the results, or by quitting). */
  async run(): Promise<RhythmResult> {
    stopMusic(400);
    this.build();
    // while the song and the sprite sheets load (a few MB), the black screen shows the game's name
    this.lineEl.textContent = this.game.ui('rhythm_title');
    this.lineEl.style.opacity = '1';
    this.game.stageEl.append(this.layer);
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    window.addEventListener('blur', this.onBlur);

    const done = new Promise<RhythmResult>((resolve) => (this.finish = resolve));
    try {
      this.audio = new AudioContext();
      void this.audio.resume();
      this.gain = this.audio.createGain();
      this.volume = this.chart.settings.volume;
      this.gain.gain.value = 0;
      this.gain.connect(this.audio.destination);
      const data = await (await fetch(customAsset(this.chart.audio))).arrayBuffer();
      this.buffer = await this.audio.decodeAudioData(data);
    } catch (err) {
      console.error('[fnf] the music could not be loaded', err);
      this.close({ result: 'quit', rank: '-', score: 0, accuracy: 0, misses: 0, maxCombo: 0 });
      return done;
    }
    await this.loadSheets();
    if (!this.alive()) return done;
    await this.begin(this.opts.start);
    this.frameId = requestAnimationFrame((t) => this.frame(t));
    return done;
  }

  /** "female", "male" or "binary", following the pronouns picked for the friend (she / he / they). */
  private gender(): string {
    const p = this.game.state?.profile?.friend?.pronouns;
    return p === 'she' ? 'female' : p === 'he' ? 'male' : 'binary';
  }

  /**
   * Loads OTTO's sprite sheets so the frame grid can be worked out from the picture.
   * Each phase looks for: the sheet named in the chart, then its "skin" (customization/sprites/song_sprites/<skin>.png),
   * then otto_<phase>.png. A phase with none of them uses the sheet of "normal", so unfinished art never breaks the song.
   */
  private async loadSheets(): Promise<void> {
    const probe = (path: string) =>
      new Promise<{ w: number; h: number } | null>((resolve) => {
        const image = new Image();
        image.onload = () => resolve({ w: image.naturalWidth, h: image.naturalHeight });
        image.onerror = () => resolve(null);
        image.src = customAsset(path);
      });
    // In an excerpt, only the sheets of the phases it shows are loaded (each sheet is 1–3.5 MB). A "cut" phase
    // (black_screen) hides OTTO, so it needs none.
    const shown = this.cut ? this.phasesShown(this.cut.from - this.chart.intro.blackHold, this.cut.until) : null;
    const phases = Object.entries(this.chart.phases).filter(([name, phase]) => !shown || (shown.has(name) && !phase.cut));
    const normalSkin = this.chart.phases.normal?.otto?.skin;
    const cache = new Map<string, Promise<{ w: number; h: number } | null>>();
    const probeOnce = (path: string) => cache.get(path) ?? (cache.set(path, probe(path)), cache.get(path)!);
    const missing: string[] = [];
    await Promise.all(
      phases.map(async ([name, phase]) => {
        const explicit = phase.otto?.sheet;
        const skin = (phase.otto?.skin ?? normalSkin)?.replace('{gender}', this.gender());
        const candidates = [explicit?.image, skin && `${AUTO_SHEET_DIR}/${skin}.png`, `${AUTO_SHEET_DIR}/otto_${name}.png`].filter((p): p is string => Boolean(p));
        for (const path of candidates) {
          const size = await probeOnce(path);
          if (!size) continue;
          const isMonster = Boolean(skin?.startsWith('monster_') || path.includes('/monster_'));
          const frameW = explicit?.frameWidth ?? explicit?.frame ?? (isMonster ? 1200 : 400);
          const frameH = explicit?.frameHeight ?? explicit?.frame ?? (isMonster ? 800 : 400);
          this.sheets[name] = {
            url: customAsset(path),
            path,
            size: explicit?.size ?? (isMonster ? 900 : 600),
            frameW,
            frameH,
            fps: explicit?.fps ?? 24,
            cols: Math.max(1, Math.round(size.w / frameW)),
            rows: Math.max(1, Math.round(size.h / frameH)),
            anims: { ...(isMonster ? MONSTER_ANIMS : DEFAULT_ANIMS), ...explicit?.rows },
          };
          return;
        }
        missing.push(`${name} (${candidates[explicit ? 1 : 0] ?? candidates[0]})`);
      }),
    );
    const normal = this.sheets.normal;
    if (normal) {
      for (const [name] of phases) {
        if (this.sheets[name]) continue;
        const want = (this.chart.phases[name].otto?.skin ?? normalSkin ?? `otto_${name}`).replace('{gender}', this.gender());
        this.sheets[name] = { ...normal, note: `${want}.png not found → using ${normal.path.split('/').pop()}` };
      }
    }
    if (missing.length) console.info(`[fnf] sprite sheets not found (the sheet of "normal" is used instead): ${missing.join(', ')}`);
  }

  /** The phases on screen between two song times: the one already on at `from`, and every one that starts before `until`. */
  private phasesShown(from: number, until: number): Set<string> {
    let current = 'normal';
    const names = new Set<string>();
    for (const e of this.chart.events) {
      if (e.t <= from) current = e.phase;
      else if (e.t < until) names.add(e.phase);
    }
    names.add(current);
    return names;
  }

  /** (Re)starts the song from the very beginning: black screen, silence, then the music. */
  private async begin(from: number): Promise<void> {
    const { intro } = this.chart;
    this.resetStats();
    this.pose = 'idle';
    this.poseUntil = 0;
    this.renderArt('idle');
    this.rate = this.free ? Number(new URLSearchParams(location.search).get('speed')) || 1 : 1;
    this.state = 'playing';
    this.overlay.replaceChildren();
    this.overlay.hidden = true;
    this.black.style.opacity = '1';
    this.blackShown = 1;
    this.lineEl.textContent = '';
    this.applyPhase('normal', 'cut');
    // an excerpt starts a little before its first note, on the black screen, as the music rises
    this.seekTo(this.cut ? this.cut.from - intro.blackHold : from > 0 ? from : -intro.blackHold);
    // the music rises gently from silence, so it never starts with a blast
    const g = this.gain!.gain;
    const ac = this.audio!;
    g.cancelScheduledValues(ac.currentTime);
    g.setValueAtTime(0, ac.currentTime);
    g.setValueAtTime(0, Math.max(ac.currentTime, this.startCtx));
    g.linearRampToValueAtTime(this.volume, Math.max(ac.currentTime, this.startCtx) + 2.2);
    if (intro.line && from === 0) void this.typeLine(this.game.fill(intro.line));
  }

  private async typeLine(text: string): Promise<void> {
    this.lineEl.style.opacity = '1';
    for (let i = 1; i <= text.length; i++) {
      if (!this.alive() || this.state !== 'playing') return;
      this.lineEl.textContent = text.slice(0, i);
      await sleep(45);
    }
    await sleep(Math.max(0, this.chart.intro.blackHold * 1000 - text.length * 45 - 600));
    this.lineEl.style.opacity = '0';
  }

  private resetStats(): void {
    this.health = 0.5;
    this.score = this.combo = this.maxCombo = this.misses = this.judged = this.weighted = 0;
    this.counts = { sick: 0, good: 0, bad: 0, meh: 0 };
    this.recorded = [];
    this.updateScoreText();
  }

  /** Puts the song clock at `t` seconds (negative = still in the silent black lead-in) and restarts the sound there. */
  private seekTo(t: number): void {
    const ac = this.audio!;
    try { this.source?.stop(); } catch { /* it had not started yet */ }
    this.source?.disconnect();
    this.startCtx = ac.currentTime + 0.06 - t / this.rate;
    const src = ac.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this.rate;
    src.connect(this.gain!);
    src.start(this.startCtx + Math.max(0, t) / this.rate, Math.max(0, t));
    this.source = src;

    this.notes = this.chart.notes.map((n) => ({ ...n, hit: false, missed: false, holding: false, dropped: false, done: n.t < t - 0.2 }));
    this.lo = 0;
    this.held = [false, false, false, false];
    this.evIdx = 0;
    while (this.evIdx < this.chart.events.length && this.chart.events[this.evIdx].t <= t) {
      this.applyPhase(this.chart.events[this.evIdx].phase, 'cut');
      this.evIdx++;
    }
    this.beat = -99;
    this.clearLyrics();
  }

  /** The time of the sample you are hearing right now, in seconds from the start of the audio file. */
  private songTime(): number {
    const ac = this.audio!;
    const latency = (ac as AudioContext & { outputLatency?: number }).outputLatency || ac.baseLatency || 0;
    return (ac.currentTime - latency - this.startCtx) * this.rate + this.chart.settings.offsetMs / 1000;
  }

  private close(result: RhythmResult): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    window.removeEventListener('blur', this.onBlur);
    try { this.source?.stop(); } catch { /* not started */ }
    void this.audio?.close();
    this.layer.remove();
    this.finish(result);
  }

  // ─── building the layers ──────────────────────────────────────────────────

  private build(): void {
    const { settings } = this.chart;
    this.bgs[1].style.opacity = '0';
    const noise = document.createElement('canvas');
    noise.width = noise.height = 128;
    const n2 = noise.getContext('2d')!;
    const img = n2.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    n2.putImageData(img, 0, 0);
    this.staticEl.style.backgroundImage = `url(${noise.toDataURL()})`;
    this.staticFx.style.backgroundImage = this.staticEl.style.backgroundImage;
    for (let i = 0; i < 4; i++) this.glitchEl.append(el('div', 'fnf-glitch-bar'));

    this.ottoEl.style.left = `${settings.ottoX}px`;
    this.ottoEl.append(this.poseEl);
    this.camFx.append(this.bgs[0], this.bgs[1], this.ottoEl);
    this.camEl.append(this.camFx);
    this.canvas.style.opacity = String(settings.hudAlpha);
    this.renderArt('idle');

    const dpr = Math.min(2, getScale() * (window.devicePixelRatio || 1));
    this.canvas.width = Math.round(STAGE_W * dpr);
    this.canvas.height = Math.round(STAGE_H * dpr);

    const bar = el('div', 'fnf-health');
    bar.style.left = `${settings.laneX - 2 * LANE_W}px`;
    bar.style[settings.downscroll ? 'top' : 'bottom'] = '36px';
    bar.append(this.healthFill, this.healthIcon);
    const time = el('div', 'fnf-time');
    // the game's name ("Beat Garden", ui.yaml → rhythm_title), not the song's
    time.append(this.timeFill, el('span', 'fnf-time-title', this.game.ui('rhythm_title')));
    time.style[settings.downscroll ? 'bottom' : 'top'] = '10px';
    this.scoreEl.style[settings.downscroll ? 'top' : 'bottom'] = '8px';
    this.scoreEl.style.left = `${settings.laneX - 2 * LANE_W}px`;
    this.judgeEl.style.left = `${settings.laneX - 2 * LANE_W - 190}px`;
    this.comboEl.style.left = `${settings.laneX - 2 * LANE_W - 190}px`;
    const keys = el('div', 'fnf-keys', this.game.ui('fnf_keys'));
    keys.style[settings.downscroll ? 'bottom' : 'top'] = '12px'; // in a corner, away from the arrows and the time bar
    this.hud.append(time, bar, this.scoreEl, keys);
    if (this.free) this.hud.append(el('div', 'fnf-rec', this.opts.record ? 'REC' : 'SYNC LYRICS'));
    if (settings.lyricsLayout === 'center') this.lyricsEl.style.top = `${settings.lyricsY ?? (settings.downscroll ? 92 : 650)}px`;
    else this.lyricsEl.classList.add('fnf-lyrics-scatter');
    if (this.opts.lyricsStamp) this.renderStamp();

    this.debugEl.hidden = !this.opts.debug;
    this.overlay.hidden = true;
    this.layer.append(
      this.camEl, this.staticEl, this.vignetteEl, this.glitchEl, this.staticFx,
      this.lyricsEl, this.canvas, this.hud, this.stampEl, this.judgeEl, this.comboEl, this.volEl, this.fxEl, this.black, this.lineEl, this.overlay, this.debugEl,
    );
  }

  // ─── the look of the scene (phases) ───────────────────────────────────────

  private applyPhase(name: string, fx: PhaseFx = 'fade'): void {
    const phase = this.chart.phases[name];
    if (!phase) return;
    const previous = this.chart.phases[this.phaseName];
    // phases marked "cut" (black_screen) never fade in or out; flash / glitch / static still play on top
    if (fx === 'fade' && (phase.cut || previous?.cut)) fx = 'cut';
    const first = name === this.phaseName && fx === 'cut';
    this.phaseName = name;
    const instant = fx !== 'fade';
    this.layer.classList.toggle('fnf-instant', instant);

    const next = this.bgs[1 - this.bgFront];
    const bg = phase.bg ?? {};
    const layers = [bg.image ? `url(${customAsset(bg.image)}) center / cover no-repeat` : '', bg.css ?? ''].filter(Boolean);
    next.style.background = layers.join(', ');
    next.style.opacity = '1';
    this.bgs[this.bgFront].style.opacity = '0';
    this.bgFront = 1 - this.bgFront;

    this.staticEl.style.opacity = String(this.calm ? 0 : bg.static ?? 0);
    this.vignetteEl.style.opacity = String(bg.vignette ?? 0);
    this.ottoEl.style.filter = phase.otto?.filter ?? 'none';
    this.ottoEl.style.transform = `translateX(-50%) scale(${phase.otto?.scale ?? 1})`;
    this.canvas.style.filter = phase.hud?.filter ?? 'none';
    this.sceneFilter = phase.scene?.filter ?? 'none';
    this.camEl.style.filter = this.sceneFilter;
    this.lyricsEl.style.setProperty('--lyric-color', phase.lyrics?.color ?? '#fff');
    this.lyricsEl.style.display = phase.lyrics?.hidden ? 'none' : '';
    this.glitchLevel = this.calm ? 0 : phase.glitch ?? 0;
    this.glitchLeft = 0;
    if (!this.glitchLevel) this.glitchEl.style.opacity = '0';
    const cam = phase.camera ?? {};
    this.camEl.style.transformOrigin = `${cam.focus?.x ?? 640}px ${cam.focus?.y ?? 200}px`;
    this.camEl.style.transitionDuration = `${instant ? 0 : cam.ease ?? 1.2}s`;
    this.camEl.style.transform = `translate(${cam.x ?? 0}px, ${cam.y ?? 0}px) rotate(${cam.tilt ?? 0}deg) scale(${cam.zoom ?? 1})`;
    this.camPulse = this.calm ? 0 : cam.pulse ?? 0;
    this.camSway = cam.sway ?? 0;
    this.camShake = this.calm ? 0 : cam.shake ?? 0;
    if (!this.camSway && !this.camShake) {
      this.camFx.style.translate = 'none';
      this.camFx.style.rotate = 'none';
    }
    this.artKey = '';
    this.renderArt(this.pose);
    if (first || this.calm) return; // Reduce flashing: the new look comes in, without a flash, static or glitch

    if (fx === 'flash') {
      this.fxEl.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
    } else if (fx === 'static') {
      this.staticFx.animate([{ opacity: 0.95 }, { opacity: 0.55, offset: 0.4 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
    } else if (fx === 'glitch') {
      this.layer.animate(
        [
          { transform: 'translate(0,0)', filter: 'none' },
          { transform: 'translate(-14px,3px) skewX(4deg)', filter: 'invert(1) hue-rotate(90deg)', offset: 0.15 },
          { transform: 'translate(10px,-4px) skewX(-6deg)', filter: 'none', offset: 0.3 },
          { transform: 'translate(-6px,6px)', filter: 'contrast(3) saturate(0)', offset: 0.5 },
          { transform: 'translate(12px,0) skewX(3deg)', filter: 'invert(1)', offset: 0.7 },
          { transform: 'translate(0,0)', filter: 'none' },
        ],
        { duration: 480, easing: 'steps(6)' },
      );
    }
  }

  /** OTTO's picture for a pose: a sprite from the chart's phase if there is one, otherwise the placeholder. */
  private renderArt(pose: FnfPose): void {
    const info = this.sheets[this.phaseName];
    if (info) {
      const sheetKey = `sheet|${this.phaseName}`;
      if (this.artKey !== sheetKey) {
        this.artKey = sheetKey;
        this.activeSheet = info;
        const frame = el('div', 'fnf-sheet');
        frame.style.backgroundImage = `url(${info.url})`;
        frame.style.backgroundSize = `${info.cols * 100}% ${info.rows * 100}%`;
        frame.style.aspectRatio = `${info.frameW} / ${info.frameH}`;
        this.poseEl.replaceChildren(frame);
        this.sheetEl = frame;
        this.sheetKey = -1;
        this.ottoEl.style.width = `${info.size}px`;
      }
      this.poseEl.dataset.sheet = '1';
      this.poseEl.dataset.pose = pose;
      return;
    }
    this.activeSheet = null;
    this.sheetEl = null;
    delete this.poseEl.dataset.sheet;
    this.ottoEl.style.width = '';
    const sprites = this.chart.phases[this.phaseName]?.otto?.sprites ?? {};
    const url = sprites[pose] ?? sprites.idle ?? '';
    const key = `${this.phaseName}|${url}`;
    if (key === this.artKey) {
      this.poseEl.dataset.pose = pose;
      return;
    }
    this.artKey = key;
    if (url) {
      const image = el('img', 'otto-art-img');
      image.src = customAsset(url);
      image.draggable = false;
      this.poseEl.replaceChildren(image);
    } else {
      this.poseEl.replaceChildren(ottoArt(this.game, 'idle'));
    }
    this.poseEl.dataset.pose = pose;
  }

  private setPose(pose: FnfPose, seconds = 0.32, lane: Lane | null = null): void {
    this.pose = pose;
    this.missLane = pose === 'miss' ? lane : null;
    this.poseStart = this.songTime();
    if (this.audio) this.updateSheet(this.poseStart);
    this.poseUntil = this.songTime() + seconds;
    this.renderArt(pose);
  }

  // ─── input ────────────────────────────────────────────────────────────────

  private keyDown(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const lane = CODES[e.code];
    const mine = lane !== undefined || ['Escape', 'Space', 'Enter', 'KeyR', 'KeyQ', 'KeyM', 'Comma', 'Period', 'Backspace', 'NumpadEnter', 'Minus', 'Equal', 'NumpadAdd', 'NumpadSubtract'].includes(e.code);
    if (mine) e.preventDefault();
    if (e.repeat) return;

    if (e.code === 'Escape') {
      if (this.opts.record && this.state === 'playing') this.finishRecording();
      else if (this.opts.lyricsStamp && this.state === 'playing') this.finishStamping();
      else if (this.state === 'playing') this.setPause(!this.paused);
      else if (this.state === 'failed') this.quit();
      else if (this.state === 'finished') this.close(this.summary('won'));
      return;
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.setVolume(this.volume - 0.05);
    if (e.code === 'Equal' || e.code === 'NumpadAdd') this.setVolume(this.volume + 0.05);
    if (this.paused) {
      if (e.code === 'KeyQ') this.quit();
      else if (e.code === 'Enter' || e.code === 'Space') this.setPause(false);
      return;
    }
    if (this.state === 'failed') {
      if (e.code === 'KeyR') void this.begin(0);
      else if (e.code === 'KeyQ') this.quit();
      return;
    }
    if (this.state === 'finished') {
      if (e.code === 'Space' || e.code === 'Enter') this.close(this.summary('won'));
      return;
    }
    if (this.state !== 'playing') return;

    if (this.opts.debug) {
      const t = this.songTime();
      if (e.code === 'Comma' || e.code === 'Period') this.seekTo(Math.max(-2, t + (e.code === 'Comma' ? -5 : 5)));
      if (e.code === 'KeyM') {
        const line = `{ "t": ${t.toFixed(2)}, "phase": "?" }`;
        this.markers = [...this.markers.slice(-5), line];
        console.info(`[fnf] marker ${line}`);
      }
    }
    if (this.opts.lyricsStamp) {
      this.stampKey(e.code);
      return;
    }
    if (lane === undefined) return;
    this.held[lane] = true;
    if (this.opts.record) {
      this.recorded.push({ t: this.songTime(), lane });
      this.flash[lane] = this.songTime();
      this.setPose(POSES[lane]);
    } else {
      this.tryHit(lane);
    }
  }

  private keyUp(e: KeyboardEvent): void {
    const lane = CODES[e.code];
    if (lane === undefined) return;
    this.held[lane] = false;
    if (this.opts.record) {
      const last = [...this.recorded].reverse().find((n) => n.lane === lane && n.len === undefined);
      if (last && this.songTime() - last.t > 0.22) last.len = this.songTime() - last.t;
    }
  }

  private tryHit(lane: Lane): void {
    const now = this.songTime();
    this.flash[lane] = now;
    let target: NoteState | undefined;
    for (let i = this.lo; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t - now > HIT_LIMIT) break;
      if (n.lane === lane && !n.hit && !n.missed && !n.done && Math.abs(n.t - now) <= HIT_LIMIT) {
        target = n;
        break;
      }
    }
    if (!target) {
      // like in Friday Night Funkin': OTTO still moves when you press an arrow, it just does not count
      if (this.chart.settings.ghostTapping) this.setPose(POSES[lane], 0.22);
      else this.addHealth(-0.02 * this.chart.settings.healthLoss);
      return;
    }
    const diff = Math.abs(target.t - now);
    const win = WINDOWS.find((w) => diff <= w.max)!;
    target.hit = true;
    if (target.len) target.holding = true;
    else target.done = true;
    this.counts[win.name]++;
    this.weighted += win.weight;
    this.judged++;
    this.score += win.score;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.addHealth(win.health);
    this.setPose(POSES[lane], target.len ? target.len + 0.1 : 0.32);
    this.popup(win.name, win.name === 'sick' ? 'Sick!!' : win.name === 'good' ? 'Good' : win.name === 'bad' ? 'Bad' : 'Meh');
    this.updateScoreText();
  }

  private missNote(n: NoteState): void {
    n.missed = true;
    this.combo = 0;
    this.misses++;
    this.judged++;
    this.score -= 10;
    this.addHealth(-0.055 * this.chart.settings.healthLoss);
    this.setPose('miss', 0.45, n.lane);
    this.thud();
    this.updateScoreText();
  }

  private addHealth(delta: number): void {
    this.health = Math.max(0, Math.min(1, this.health + delta));
  }

  private thud(): void {
    const ac = this.audio;
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.value = 95;
    osc.type = 'sawtooth';
    gain.gain.setValueAtTime(0.12 * this.volume * 2, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.15);
  }

  // ─── pause, fail, results ─────────────────────────────────────────────────

  private setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
    const ac = this.audio;
    if (ac && this.gain) {
      this.gain.gain.cancelScheduledValues(ac.currentTime);
      this.gain.gain.setValueAtTime(this.volume, ac.currentTime);
    }
    this.volEl.textContent = `${this.game.ui('fnf_volume')}: ${Math.round(this.volume * 100)}%`;
    this.volEl.style.opacity = '1';
    window.clearTimeout(this.volTimer);
    this.volTimer = window.setTimeout(() => (this.volEl.style.opacity = '0'), 1400);
  }

  private setPause(on: boolean): void {
    if (on === this.paused || this.state !== 'playing') return;
    this.paused = on;
    if (on) {
      void this.audio?.suspend();
      this.showOverlay(this.game.ui('fnf_paused'), [], this.game.ui('fnf_pause_hint'));
    } else {
      void this.audio?.resume();
      this.overlay.hidden = true;
    }
  }

  private quit(): void {
    this.close({ ...this.summary('quit') });
  }

  private fail(): void {
    this.state = 'failed';
    this.clearLyrics();
    try { this.source?.stop(); } catch { /* already stopped */ }
    this.setPose('miss', 99);
    this.showOverlay(this.game.ui('fnf_fail_title'), [], this.game.ui('fnf_fail_hint'));
  }

  private complete(): void {
    this.state = 'finished';
    this.clearLyrics();
    if (this.cut && this.audio && this.gain) {
      // the song goes on after the excerpt: fade it out under the results
      const ac = this.audio;
      const g = this.gain.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setValueAtTime(g.value, ac.currentTime);
      g.linearRampToValueAtTime(0, ac.currentTime + 1.2);
      try { this.source?.stop(ac.currentTime + 1.3); } catch { /* already stopped */ }
    }
    if (this.opts.silentWin) {
      this.fadeToBlack();
      return;
    }
    const s = this.summary('won');
    this.showOverlay(
      this.game.ui('fnf_result_title'),
      [
        `${this.game.ui('fnf_rank')}: ${s.rank}`,
        `${this.game.ui('fnf_score')}: ${s.score}`,
        `${this.game.ui('fnf_accuracy')}: ${s.accuracy.toFixed(1)}%`,
        `${this.game.ui('fnf_misses')}: ${s.misses}`,
        `${this.game.ui('fnf_combo')}: ${s.maxCombo}`,
      ],
      this.game.ui('fnf_continue'),
    );
  }

  /** No score, no HUD: everything goes black while the music fades, then the minigame closes. */
  private fadeToBlack(): void {
    const ac = this.audio;
    if (ac && this.gain) {
      const g = this.gain.gain;
      g.cancelScheduledValues(ac.currentTime);
      g.setValueAtTime(g.value, ac.currentTime);
      g.linearRampToValueAtTime(0, ac.currentTime + 2.2);
    }
    const veil = el('div', 'fnf-veil');
    this.layer.append(veil);
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 2400, fill: 'forwards', easing: 'ease-in' });
    window.setTimeout(() => this.close(this.summary('won')), 2600);
  }

  private summary(result: 'won' | 'quit'): RhythmResult {
    const accuracy = this.judged ? (this.weighted / this.judged) * 100 : 0;
    const rank = accuracy >= 95 ? 'S' : accuracy >= 88 ? 'A' : accuracy >= 78 ? 'B' : accuracy >= 65 ? 'C' : 'D';
    return { result, rank, score: this.score, accuracy, misses: this.misses, maxCombo: this.maxCombo };
  }

  private showOverlay(title: string, lines: string[], hint: string): void {
    const box = el('div', 'fnf-box');
    box.append(el('div', 'fnf-box-title', title), ...lines.map((l) => el('div', 'fnf-box-line', l)), el('div', 'fnf-box-hint', hint));
    this.overlay.replaceChildren(box);
    this.overlay.hidden = false;
  }

  /** Record mode: turns what was played into a chart file and downloads it. */
  private finishRecording(): void {
    const { bpm, firstBeat, settings } = this.chart;
    const step = settings.snap > 0 ? 60 / bpm / settings.snap : 0;
    const snap = (t: number) => (step ? firstBeat + Math.round((t - firstBeat) / step) * step : t);
    const notes = this.recorded
      .map((n) => ({ t: +snap(n.t).toFixed(3), lane: n.lane, ...(n.len ? { len: +(step ? Math.max(step, Math.round(n.len / step) * step) : n.len).toFixed(3) } : {}) }))
      .sort((a, b) => a.t - b.t);
    const out = { ...this.chart.raw, bpm, firstBeat, notes };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
    link.download = `${this.chart.id}.chart.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    console.info(`[fnf] recorded ${notes.length} notes → ${link.download}`);
    this.close({ ...this.summary('quit') });
  }

  // ─── every frame ──────────────────────────────────────────────────────────

  private frame(stamp: number): void {
    if (!this.alive()) {
      this.close({ ...this.summary('quit') });
      return;
    }
    const dt = Math.min(0.1, (stamp - (this.lastFrame || stamp)) / 1000);
    this.lastFrame = stamp;
    if (this.state === 'playing' && !this.paused) this.update(dt);
    if (this.audio && this.state !== 'loading') this.updateSheet(this.songTime());
    this.draw();
    this.frameId = requestAnimationFrame((t) => this.frame(t));
  }

  /** Picks the frame of OTTO's sprite sheet: idle goes back and forth in time with the beat; sing poses play once and hold. */
  private updateSheet(now: number): void {
    const sheet = this.activeSheet;
    const target = this.sheetEl;
    if (!sheet || !target) return;
    // a missed note shows the single "miss" frame of that arrow's row, if the sheet has one
    const missAnim = this.pose === 'miss' && this.missLane !== null ? sheet.anims[POSES[this.missLane]] : null;
    const missing = missAnim?.miss !== undefined && missAnim.miss < sheet.cols;
    const idle = this.pose === 'idle' || (this.pose === 'miss' && !missing);
    const anim = missing ? missAnim! : sheet.anims[idle ? 'idle' : (this.pose as Exclude<FnfPose, 'miss'>)];
    let frame: number;
    if (missing) {
      frame = anim.miss!;
    } else if (idle) {
      const steps = anim.pingpong ? Math.max(1, anim.frames * 2 - 2) : anim.frames;
      const cycle = (((now - this.chart.firstBeat) / (60 / this.chart.bpm) / (anim.beats ?? 1)) % 1 + 1) % 1;
      const k = Math.floor(cycle * steps);
      frame = anim.pingpong && k >= anim.frames ? steps - k : k;
    } else {
      frame = Math.max(0, Math.min(anim.frames - 1, Math.floor((now - this.poseStart) * (anim.fps ?? sheet.fps))));
    }
    const key = anim.row * 100 + frame;
    if (key === this.sheetKey) return;
    this.sheetKey = key;
    const x = sheet.cols > 1 ? (frame / (sheet.cols - 1)) * 100 : 0;
    const y = sheet.rows > 1 ? (anim.row / (sheet.rows - 1)) * 100 : 0;
    target.style.backgroundPosition = `${x}% ${y}%`;
  }

  private update(dt: number): void {
    const now = this.songTime();
    const { settings, intro, events, bpm, firstBeat } = this.chart;

    // picture fades in out of the black screen (in an excerpt: in the lead-in, so it is clear by the first note)
    const fadeStart = this.cut ? this.cut.from - intro.blackHold + 0.5 : intro.fadeStart;
    const fadeIn = this.cut ? intro.blackHold - 0.5 : intro.fadeIn;
    const k = Math.max(0, Math.min(1, (now - fadeStart) / Math.max(0.01, fadeIn)));
    const black = +(1 - k).toFixed(3);
    if (black !== this.blackShown) {
      this.black.style.opacity = String(black);
      this.blackShown = black;
    }

    while (this.evIdx < events.length && events[this.evIdx].t <= now) {
      this.applyPhase(events[this.evIdx].phase, events[this.evIdx].fx ?? 'fade');
      this.evIdx++;
    }

    if (!this.free) {
      while (this.lo < this.notes.length && this.finished(this.notes[this.lo], now)) this.lo++;
      for (let i = this.lo; i < this.notes.length; i++) {
        const n = this.notes[i];
        if (n.t - now > 0.5) break;
        if (!n.hit && !n.missed && !n.done && now - n.t > HIT_LIMIT) this.missNote(n);
        if (n.holding) this.updateHold(n, now, dt);
      }
    }

    const beat = Math.floor(((now - firstBeat) * bpm) / 60);
    if (beat !== this.beat && now > 0) {
      this.beat = beat;
      if (this.pose === 'idle' && !this.activeSheet) this.poseEl.animate([{ transform: 'scale(1.035)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      if (this.camPulse > 0) this.camFx.animate([{ scale: 1 + this.camPulse }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
    }
    if (this.camSway || this.camShake) {
      const jitter = () => (Math.random() - 0.5) * 2 * this.camShake;
      this.camFx.style.translate = `${(Math.sin(now * 0.8) * this.camSway + jitter()).toFixed(1)}px ${(Math.cos(now * 0.55) * this.camSway * 0.6 + jitter()).toFixed(1)}px`;
      this.camFx.style.rotate = `${(Math.sin(now * 0.45) * this.camSway * 0.05).toFixed(2)}deg`;
    }
    if (this.pose !== 'idle' && now > this.poseUntil && !this.held.some(Boolean)) {
      this.pose = 'idle';
      this.renderArt('idle');
    }

    if (this.glitchLevel > 0) this.glitchTick();
    if (!this.opts.lyricsStamp) this.updateLyrics(now);
    this.healthFill.style.width = `${(this.health * 100).toFixed(1)}%`;
    this.healthIcon.style.left = `${(this.health * 100).toFixed(1)}%`;
    const [songStart, songEnd] = this.cut ? [this.cut.from, this.cut.until] : [0, this.buffer?.duration ?? 1];
    this.timeFill.style.width = `${Math.max(0, Math.min(100, ((now - songStart) / (songEnd - songStart)) * 100)).toFixed(1)}%`;
    if (this.opts.debug) {
      const sheet = this.activeSheet;
      const sprite = sheet ? (sheet.note ? `FALLBACK: ${sheet.note}` : sheet.path.split('/').pop()) : `NO SHEET FOUND → placeholder (expected customization/${AUTO_SHEET_DIR}/otto_normal.png)`;
      this.debugEl.textContent = `t = ${now.toFixed(2)} s   phase: ${this.phaseName}\nOTTO: ${sprite}\n, / . = −5 s / +5 s    M = mark time\n${this.markers.join('\n')}`;
    }

    if (this.health <= 0 && settings.canFail && !this.free) this.fail();
    else if (this.buffer && now > songEnd + 0.4) {
      if (this.opts.record) this.finishRecording();
      else if (this.opts.lyricsStamp) this.finishStamping();
      else this.complete();
    }
  }

  /** A note nobody needs to look at any more (hit, or missed and scrolled out of the way). */
  private finished(n: NoteState, now: number): boolean {
    return n.done || ((n.missed || n.dropped) && now - n.t - (n.len ?? 0) > 0.9);
  }

  // ─── lyrics ───────────────────────────────────────────────────────────────

  /** Shows the line that is being sung now: it types itself out at a random spot, and fades when the next one arrives. */
  private updateLyrics(now: number): void {
    const lines = this.chart.lyrics;
    if (!lines.length) return;
    const { lyricsOffset, lyricsHold } = this.chart.settings;
    const t = now - lyricsOffset;
    let idx = -1;
    for (let i = 0; i < lines.length && lines[i].t <= t; i++) idx = i;
    let until = Infinity;
    if (idx >= 0) {
      const line = lines[idx];
      until = line.end ?? Math.min(lines[idx + 1]?.t ?? Infinity, line.t + lyricsHold);
      if (!line.text || t >= until) idx = -1;
    }
    if (idx !== this.lyricIdx) {
      this.lyricIdx = idx;
      this.retireLyric(idx < 0);
      if (idx >= 0) this.spawnLyric(idx, until);
    }
    this.typeLyric(t);
  }

  /** Builds the box of line `idx`, measures it and puts it somewhere that does not cover the game. */
  private spawnLyric(idx: number, until: number): void {
    const { settings } = this.chart;
    const line = this.chart.lyrics[idx];
    const text = this.game.fill(line.text);
    const scatter = settings.lyricsLayout !== 'center';
    const box = el('div', `fnf-lyric${scatter ? ' fnf-lyric-scatter' : ''}${line.style ? ` fnf-lyric-${line.style}` : ''}`);
    const typed = el('span', 'fnf-lyric-typed');
    const rest = el('span', 'fnf-lyric-rest', text); // invisible, but keeps the box the same size while it is typed
    box.append(typed, rest);
    box.style.opacity = '0';
    this.lyricsEl.append(box);

    let rect: Rect = { x: 0, y: 0, w: box.offsetWidth, h: box.offsetHeight };
    if (scatter) {
      rect = this.pickSpot(rect.w, rect.h, idx);
      box.style.left = `${rect.x}px`;
      box.style.top = `${rect.y}px`;
      box.style.rotate = `${((seeded(idx + 77)() - 0.5) * 3).toFixed(2)}deg`;
    }
    box.style.opacity = '';
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });

    const avail = Math.max(0.2, until - line.t);
    const total = [...text].length;
    const dur = Math.min(Math.max(0.2, total * (settings.lyricsCharTime ?? 0.05)), avail * 0.75);
    this.lyricLive = { box, typed, rest, text, total, start: line.t, dur, shown: -1, rect };
  }

  /** Reveals the characters of the current line, driven by the song clock (so pausing and skipping behave). */
  private typeLyric(t: number): void {
    const cur = this.lyricLive;
    if (!cur || cur.shown >= cur.total) return;
    const n = Math.min(cur.total, Math.max(0, Math.floor(((t - cur.start) / cur.dur) * cur.total)) + 1);
    if (n === cur.shown) return;
    cur.shown = n;
    const chars = [...cur.text];
    cur.typed.textContent = chars.slice(0, n).join('');
    cur.rest.textContent = chars.slice(n).join('');
    cur.box.classList.toggle('fnf-typing', n < cur.total);
  }

  /** Where a box of w×h may go: random, but never over the arrows, the HUD, OTTO, or another line still on screen. */
  private pickSpot(w: number, h: number, idx: number): Rect {
    const { laneX, ottoX } = this.chart.settings;
    const column = 2 * LANE_W + 16; // half the width of the four arrows (and the notes falling down them)
    const band = 96; // the health / time / score bars at the top and bottom
    const blocked: Rect[] = [
      { x: laneX - column, y: 0, w: column * 2, h: STAGE_H },
      { x: ottoX - 175, y: 0, w: 350, h: STAGE_H },
      { x: 0, y: 0, w: STAGE_W, h: band },
      { x: 0, y: STAGE_H - band, w: STAGE_W, h: band },
      { x: laneX - column - 205, y: 236, w: 200, h: 130 }, // "SICK!!" and the combo counter
    ];
    const alive = [this.lyricLive, ...this.lyricGhosts].filter((l): l is LiveLyric => !!l).map((l) => l.rect);
    const rnd = seeded(Math.imul(idx + 1, 2654435761) ^ 0x9e3779b9);
    const maxX = STAGE_W - 24 - w;
    const maxY = STAGE_H - band - h;
    let fallback: Rect | null = null;
    for (let i = 0; i < 80; i++) {
      const r: Rect = { x: 24 + rnd() * Math.max(0, maxX - 24), y: band + rnd() * Math.max(0, maxY - band), w, h };
      if (blocked.some((b) => hits(r, b)) || alive.some((a) => hits(r, a, 20))) continue;
      const side = r.x + w / 2 < laneX ? -1 : 1;
      if (side === this.lyricSide && i < 50) {
        fallback ??= r;
        continue; // try the other side of the screen first, so the lines bounce left and right
      }
      this.lyricSide = side;
      return r;
    }
    if (fallback) return fallback;
    // nowhere free: the left margin, at a random height
    return { x: 24, y: band + rnd() * Math.max(0, maxY - band), w, h };
  }

  /** The line on screen stops being the current one: it fades out slowly (or quickly if the screen is being cleared). */
  private retireLyric(clear: boolean): void {
    const old = this.lyricLive;
    this.lyricLive = null;
    if (clear) this.lyricGhosts.splice(0).forEach((g) => this.fadeOut(g, 0.5));
    if (!old) return;
    if (this.chart.settings.lyricsLayout === 'center') return this.fadeOut(old, 0.32);
    // finish the typing at once, then let it linger a moment before it fades
    old.typed.textContent = old.text;
    old.rest.textContent = '';
    old.box.classList.remove('fnf-typing');
    if (clear) return this.fadeOut(old, 0.5);
    this.lyricGhosts.push(old);
    if (this.lyricGhosts.length > 2) this.fadeOut(this.lyricGhosts.shift()!, 0.5);
    this.fadeOut(old, this.chart.settings.lyricsFade ?? 1.4, () => (this.lyricGhosts = this.lyricGhosts.filter((g) => g !== old)));
  }

  private fadeOut(l: LiveLyric, seconds: number, done?: () => void): void {
    l.box.style.opacity = '0';
    l.box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: seconds * 1000 }).finished.then(
      () => { l.box.remove(); done?.(); },
      () => { l.box.remove(); done?.(); },
    );
  }

  private clearLyrics(): void {
    this.lyricIdx = -1;
    this.retireLyric(true);
  }

  // ─── lyrics sync tool (?fnflyrics) ────────────────────────────────────────

  private stampKey(code: string): void {
    const lines = this.opts.lyricsStamp ?? [];
    const t = this.songTime();
    if (code === 'Space' && this.stampIdx < lines.length) {
      this.stamps.push({ t, text: lines[this.stampIdx++] });
    } else if (code === 'Enter' || code === 'NumpadEnter') {
      this.stamps.push({ t, text: '' }); // the singing stopped: clear the screen
    } else if (code === 'Backspace') {
      const last = this.stamps.pop();
      if (last?.text) this.stampIdx--;
    } else return;
    this.renderStamp();
  }

  private renderStamp(): void {
    const lines = this.opts.lyricsStamp ?? [];
    const row = (cls: string, text: string) => el('div', `fnf-stamp-${cls}`, text);
    this.stampEl.replaceChildren(
      row('prev', this.stampIdx > 0 ? lines[this.stampIdx - 1] : ''),
      row('now', this.stampIdx < lines.length ? lines[this.stampIdx] : '— all lines stamped —'),
      row('next', lines[this.stampIdx + 1] ?? ''),
      row('hint', `${this.stampIdx}/${lines.length}   ·   Space: this line starts NOW   ·   Enter: clear the screen   ·   Backspace: undo   ·   Esc: finish and download   ·   , . : jump 5 s`),
    );
  }

  /** Writes the stamps as an .lrc file ([mm:ss.xx]words) and downloads it. */
  private finishStamping(): void {
    const mmss = (t: number) => {
      const c = Math.max(0, Math.round(t * 100));
      return `${String(Math.floor(c / 6000)).padStart(2, '0')}:${String(Math.floor((c % 6000) / 100)).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`;
    };
    const lrc = this.stamps.sort((a, b) => a.t - b.t).map((s) => `[${mmss(s.t)}]${s.text}`).join('\n') + '\n';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([lrc], { type: 'text/plain' }));
    link.download = `${this.chart.id}.lrc`;
    link.click();
    URL.revokeObjectURL(link.href);
    console.info(`[fnf] ${this.stamps.length} lyric stamps → ${link.download}`);
    this.close({ ...this.summary('quit') });
  }

  /** Random bursts of broken picture: coloured bars, colour flips and a jumping image. */
  private glitchTick(): void {
    if (this.glitchLeft > 0) {
      this.glitchLeft--;
      if (this.glitchLeft === 0) {
        this.camEl.style.filter = this.sceneFilter;
        this.glitchEl.style.opacity = '0';
      }
      return;
    }
    if (Math.random() > 0.16 * this.glitchLevel) return;
    this.glitchLeft = 2 + Math.floor(Math.random() * 5);
    const pick = Math.random();
    this.camEl.style.filter =
      pick < 0.25 ? 'invert(1)' : pick < 0.55 ? `hue-rotate(${Math.floor(Math.random() * 360)}deg) saturate(3) contrast(1.6)` : pick < 0.8 ? 'contrast(3) saturate(0)' : this.sceneFilter;
    const colors = ['#00ffff', '#ff00ff', '#ffffff', '#ffe600'];
    for (const bar of Array.from(this.glitchEl.children) as HTMLElement[]) {
      bar.style.top = `${Math.floor(Math.random() * 95)}%`;
      bar.style.height = `${2 + Math.floor(Math.random() * 16)}%`;
      bar.style.background = colors[Math.floor(Math.random() * colors.length)];
      bar.style.transform = `translateX(${Math.floor((Math.random() - 0.5) * 140)}px)`;
    }
    this.glitchEl.style.opacity = String(0.35 + Math.random() * 0.45);
    this.camFx.style.translate = `${((Math.random() - 0.5) * 90).toFixed(0)}px ${((Math.random() - 0.5) * 24).toFixed(0)}px`;
  }

  private updateHold(n: NoteState, now: number, dt: number): void {
    const end = n.t + (n.len ?? 0);
    if (now >= end - 0.02) {
      n.holding = false;
      n.done = true;
      this.addHealth(0.02);
    } else if (!this.held[n.lane]) {
      n.holding = false;
      if (end - now > 0.15) {
        n.dropped = true;
        this.combo = 0;
        this.addHealth(-0.035 * this.chart.settings.healthLoss);
        this.setPose('miss', 0.3, n.lane);
        this.updateScoreText();
      } else n.done = true;
    } else {
      this.addHealth(0.09 * dt);
      this.score += Math.round(250 * dt);
      this.poseUntil = now + 0.15;
    }
  }

  // ─── drawing ──────────────────────────────────────────────────────────────

  private laneCenter(lane: number): number {
    return this.chart.settings.laneX + (lane - 1.5) * LANE_W;
  }

  private draw(): void {
    const g = this.g2;
    const dpr = this.canvas.width / STAGE_W;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, STAGE_W, STAGE_H);
    if (this.state === 'loading' || !this.audio) return;
    const now = this.songTime();
    const { scrollSpeed, downscroll } = this.chart.settings;
    const dir = downscroll ? -1 : 1;
    const strumY = downscroll ? STAGE_H - STRUM_Y : STRUM_Y;

    for (let lane = 0; lane < 4; lane++) {
      const cx = this.laneCenter(lane);
      const pressed = this.held[lane];
      const glow = Math.max(0, 1 - (now - this.flash[lane]) / 0.15);
      this.arrow(g, cx, strumY, lane, pressed ? LANE_COLORS[lane] : 'rgba(255,255,255,0.08)', pressed ? '#fff' : 'rgba(255,255,255,0.55)', pressed ? 1.06 : 1);
      if (glow > 0) {
        g.save();
        g.globalAlpha = glow * 0.6;
        this.arrow(g, cx, strumY, lane, LANE_COLORS[lane], '#fff', 1.25);
        g.restore();
      }
    }

    const ghost = this.opts.record;
    for (let i = ghost ? 0 : this.lo; i < (this.opts.lyricsStamp ? 0 : this.notes.length); i++) {
      const n = this.notes[i];
      const headY = strumY + dir * (n.t - now) * scrollSpeed;
      if (dir * (headY - strumY) > STAGE_H + 140) break;
      if (n.done) continue;
      const tailLen = (n.len ?? 0) * scrollSpeed;
      const endY = headY + dir * tailLen;
      if (Math.max(headY, endY) < -120 || Math.min(headY, endY) > STAGE_H + 120) continue;
      const cx = this.laneCenter(n.lane);
      g.save();
      g.globalAlpha = ghost ? 0.35 : n.missed || n.dropped ? 0.3 : 1;
      if (n.len) {
        const from = n.holding ? strumY : headY;
        const top = Math.min(from, endY);
        const h = Math.abs(endY - from);
        g.fillStyle = LANE_COLORS[n.lane];
        g.globalAlpha *= n.holding ? 0.95 : 0.7;
        if (h > 0) g.fillRect(cx - 15, top, 30, h);
      }
      if (!(n.holding || (n.done && n.len))) this.arrow(g, cx, headY, n.lane, LANE_COLORS[n.lane], '#fff', 1);
      g.restore();
    }
  }

  private arrow(g: CanvasRenderingContext2D, x: number, y: number, lane: number, fill: string, stroke: string, scale: number): void {
    const h = (ARROW / 2) * scale;
    g.save();
    g.translate(x, y);
    g.rotate([-Math.PI / 2, Math.PI, 0, Math.PI / 2][lane]); // the shape points up
    g.beginPath();
    const pts: [number, number][] = [[0, -h], [h, 0.1 * h], [0.42 * h, 0.1 * h], [0.42 * h, h], [-0.42 * h, h], [-0.42 * h, 0.1 * h], [-h, 0.1 * h]];
    pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = stroke;
    g.stroke();
    g.restore();
  }

  private popup(kind: string, text: string): void {
    const p = el('div', `fnf-pop fnf-pop-${kind}`, text);
    p.style.left = this.judgeEl.style.left;
    this.layer.append(p);
    p.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 1, transform: 'translateY(-14px)', offset: 0.35 }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: 650 }).finished.then(() => p.remove(), () => p.remove());
    this.comboEl.textContent = this.combo >= 5 ? `${this.combo}` : '';
  }

  private updateScoreText(): void {
    const acc = this.judged ? ((this.weighted / this.judged) * 100).toFixed(1) : '—';
    this.scoreEl.textContent = `${this.game.ui('fnf_score')}: ${this.score}   ·   ${this.game.ui('fnf_misses')}: ${this.misses}   ·   ${this.game.ui('fnf_accuracy')}: ${acc}${this.judged ? '%' : ''}`;
  }
}