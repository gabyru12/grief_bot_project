import { customAsset } from '../content/load';

/** 0 = left, 1 = down, 2 = up, 3 = right (same order as Friday Night Funkin'). */
export type Lane = 0 | 1 | 2 | 3;
export type FnfPose = 'idle' | 'left' | 'down' | 'up' | 'right' | 'miss';

/** One animation inside a sprite sheet: a row of equally sized frames. */
export interface SheetAnim {
  row: number; // 0 = first row
  frames: number;
  /** Plays 0 → last → 0 → … (idle). Sing poses play once and hold their last frame. */
  pingpong?: boolean;
  /** Idle only: how many beats one full cycle takes (1 = one back-and-forth per beat). */
  beats?: number;
  /** Sing poses only: frames per second (defaults to the sheet's fps). */
  fps?: number;
  /** Sing poses only: the column (0 = first) holding the single "you missed" frame of this row. */
  miss?: number;
}

/** A sprite sheet for OTTO: a grid of frames, one row per animation. */
export interface Sheet {
  image: string; // inside customization/, e.g. "fnf/otto_normal.png"
  frame?: number; // size of one square frame in the image (400)
  frameWidth?: number; // optional frame width in pixels (overrides frame)
  frameHeight?: number; // optional frame height in pixels (overrides frame)
  size?: number; // how big OTTO is drawn on the stage, in pixels (600)
  fps?: number; // speed of the sing animations (24, like FNF)
  rows?: Partial<Record<Exclude<FnfPose, 'miss'>, SheetAnim>>;
}

/**
 * OTTO's sheets are found on their own: customization/sprites/song_sprites/otto_<phase>.png
 * (otto_normal.png, otto_creepy.png, …). A phase without its own file uses the "normal" one.
 * Set "otto.sheet" in a phase only to use another file or another layout.
 */
export const AUTO_SHEET_DIR = 'sprites/song_sprites';

/** The layout OTTO's sheet was drawn with: idle (6 frames), then right, left, down, up (4 frames each). */
export const DEFAULT_ANIMS: Record<Exclude<FnfPose, 'miss'>, SheetAnim> = {
  idle: { row: 0, frames: 6, pingpong: true, beats: 1 },
  right: { row: 1, frames: 4, miss: 4 },
  left: { row: 2, frames: 4, miss: 4 },
  down: { row: 3, frames: 4, miss: 4 },
  up: { row: 4, frames: 4, miss: 4 },
};

/**
 * The layout monster_{gender} sheets are drawn with: idle (4 frames), then right, left, down, up (2 frames each).
 * They have no "miss" frame (column 2 is empty), so a missed note shows the idle animation instead of nothing.
 */
export const MONSTER_ANIMS: Record<Exclude<FnfPose, 'miss'>, SheetAnim> = {
  idle: { row: 0, frames: 4, pingpong: true, beats: 1 },
  right: { row: 1, frames: 2 },
  left: { row: 2, frames: 2 },
  down: { row: 3, frames: 2 },
  up: { row: 4, frames: 2 },
};

export interface ChartNote {
  /** Seconds from the start of the audio file. */
  t: number;
  lane: Lane;
  /** Length of a held note, in seconds (omit for a normal note). */
  len?: number;
}

/** One "look" of the scene. Everything is optional: what is missing keeps the placeholder look. */
export interface Phase {
  bg?: {
    css?: string; // any CSS background, e.g. "linear-gradient(#222, #000)" (var(--desktop-top) and var(--desktop-bottom) are the desktop colours)
    image?: string; // path inside customization/, e.g. "fnf/bg_creepy.png" (drawn over the css, stretched to 1280×720)
    static?: number; // 0..1 amount of TV static over the picture
    vignette?: number; // 0..1 dark corners
  };
  /** Transitions into and out of this phase are always instant (no fade). */
  cut?: boolean;
  /** Constant glitching of the whole picture, 0..1 (1 = you can barely see what is behind). */
  glitch?: number;
  /** A CSS filter on the whole scene behind the arrows (OTTO and the background), e.g. "grayscale(1)". */
  scene?: { filter?: string };
  otto?: {
    /**
     * Which sprite sheet OTTO uses: customization/sprites/song_sprites/<skin>.png. "{gender}" becomes female / male /
     * binary, following the pronouns chosen for the friend (she / he / they). A missing file falls back to the sheet of "normal".
     */
    skin?: string;
    filter?: string; // CSS filter on OTTO, e.g. "grayscale(1) brightness(.5)"
    scale?: number;
    sheet?: Sheet; // animated sprite sheet (wins over "sprites")
    sprites?: Partial<Record<FnfPose, string>>; // images inside customization/ for each pose
  };
  hud?: { filter?: string }; // CSS filter on the arrows
  /** How the lyrics look while this phase is on. */
  lyrics?: { color?: string; hidden?: boolean };
  /** The camera looking at OTTO. The arrows never move with it. */
  camera?: {
    zoom?: number; // 1 = whole OTTO, 1.6 = face close-up
    focus?: { x: number; y: number }; // the point (stage pixels, 1280×720) the camera zooms into; OTTO's face is about 640,330
    x?: number; // push the picture sideways / up-down, in pixels
    y?: number;
    tilt?: number; // degrees (a slightly crooked camera looks wrong in a good way)
    pulse?: number; // how much the picture "breathes" on every beat (0.03 = 3%)
    sway?: number; // pixels of slow drifting
    shake?: number; // pixels of nervous trembling
    ease?: number; // seconds the camera takes to get here when the phase changes
  };
}

export type PhaseFx = 'cut' | 'fade' | 'flash' | 'glitch' | 'static';

/** One line of lyrics. `end` is optional: without it the line stays until the next one (at most `settings.lyricsHold` s). */
export interface LyricLine {
  t: number;
  end?: number;
  text: string; // an empty text clears the screen (an instrumental part)
  /** Optional look of this line: big, red, whisper, glitch (see styles.css, ".fnf-lyric-<style>"). */
  style?: string;
}

export interface ChartEvent {
  /** Seconds from the start of the audio file. */
  t: number;
  phase: string;
  fx?: PhaseFx;
}

export interface Settings {
  /** Pixels per second that notes travel. Bigger = faster = harder to read. */
  scrollSpeed: number;
  downscroll: boolean;
  /** Horizontal centre of the four arrows, and of OTTO, in stage pixels (stage is 1280 wide). */
  laneX: number;
  ottoX: number;
  /** Compensation for audio/display delay, in milliseconds (positive = the arrows arrive earlier, negative = later). */
  offsetMs: number;
  /** Seconds added to every lyric time (to nudge all of them at once). */
  lyricsOffset: number;
  /** The longest a line stays on screen when it has no `end` and the next line is far away (seconds). */
  lyricsHold: number;
  /** Where the lyrics sit, in stage pixels from the top (only used when lyricsLayout is "center"). */
  lyricsY?: number;
  /** "scatter" (default): each line types itself out at a random spot that avoids the arrows and the HUD, Limbus Company boss-fight style. "center": one line at a time in a fixed place. */
  lyricsLayout?: 'scatter' | 'center';
  /** Seconds per typed character (default 0.05). The typing always ends before the line does. */
  lyricsCharTime?: number;
  /** How long a line takes to fade out once the next one starts, in seconds (default 1.4; scatter layout only). */
  lyricsFade?: number;
  /** Pressing a key with no note nearby costs nothing. */
  /** Music volume, 0 to 1 (Hero.mp3 is loud, so it plays at 45%). The player can change it with − and +. */
  volume: number;
  /** How opaque the arrows are over OTTO, 0 to 1. */
  hudAlpha: number;
  ghostTapping: boolean;
  canFail: boolean;
  /** Multiplies the health lost on misses (0.5 = forgiving, 2 = harsh). */
  healthLoss: number;
  /** In record mode, notes snap to this fraction of a beat (4 = 1/16 notes). 0 = no snapping. */
  snap: number;
}

export interface Chart {
  id: string;
  title: string;
  /** mp3 inside customization/. */
  audio: string;
  bpm: number;
  firstBeat: number;
  /**
   * Optional excerpt: only the part of the song from `from` to `until` (seconds from the start of the
   * audio file) is played, with a short fade from black before it. Notes, lyrics and events outside it
   * are left out. Both or neither (the record and lyrics tools always use the whole song).
   */
  from?: number;
  until?: number;
  notes: ChartNote[];
  lyrics: LyricLine[];
  phases: Record<string, Phase>;
  events: ChartEvent[];
  intro: {
    /** Optional line shown (typed) on the black screen before the music. The challenge itself is usually said in the chat. */
    line?: string;
    /** Seconds of black silence before the music starts. */
    blackHold: number;
    /** Seconds (counted from the music start) before the picture starts to fade in, and how long that takes. */
    fadeStart: number;
    fadeIn: number;
  };
  settings: Settings;
  /** The original JSON, so the record mode can write the file back without losing anything. */
  raw: Record<string, unknown>;
}

const DEFAULT_SETTINGS: Settings = {
  scrollSpeed: 620,
  downscroll: true,
  laneX: 640,
  ottoX: 640,
  offsetMs: 0,
  volume: 0.45,
  hudAlpha: 0.92,
  lyricsOffset: 0,
  lyricsHold: 6,
  lyricsLayout: 'scatter',
  lyricsCharTime: 0.05,
  lyricsFade: 1.4,
  ghostTapping: true,
  canFail: true,
  healthLoss: 1,
  snap: 4,
};

const SCENE_CAMERA = { zoom: 1, focus: { x: 640, y: 330 }, x: 0, y: 0, tilt: 0, pulse: 0.025, sway: 0, shake: 0, ease: 1.2 };
/** zoom1 … zoom8: the camera pushes into OTTO a little more each time. Meant to be chained a beat apart. */
const ZOOMS = [1.12, 1.25, 1.4, 1.6, 1.85, 2.15, 2.5, 2.9];

/**
 * The looks the story needs, made only of CSS (replace any of them in the chart's "phases").
 *   normal / normal_otto   the normal room, with OTTO       normal_victim   the normal room, with the friend
 *   creepy                 dark room, OTTO/friend mixed     distorted_glitch  glitching screen, background unreadable
 *   zoom1 … zoom8          the camera closing in on OTTO     melancholic      sad black-and-white room, serious OTTO
 *   serious                the computer desktop, serious OTTO   black_screen   nothing at all (no fades)
 */
export const DEFAULT_PHASES: Record<string, Phase> = {
  normal: {
    bg: {
      css: 'radial-gradient(ellipse at 50% 38%, rgba(255,246,214,0.42), transparent 52%), linear-gradient(#34345c 0%, #4d4d86 66%, #232342 66%, #181830 100%)',
      static: 0,
      vignette: 0.25,
    },
    otto: { skin: 'otto_normal', filter: 'none', scale: 1 },
    hud: { filter: 'none' },
    scene: { filter: 'none' },
    camera: SCENE_CAMERA,
  },
  normal_otto: {},
  normal_victim: { otto: { skin: 'otto_{gender}' } },
  creepy: {
    bg: {
      css: 'radial-gradient(ellipse at 50% 42%, #4a0b0b 0%, #170303 55%, #000 100%)',
      static: 0.22,
      vignette: 0.85,
    },
    otto: { skin: 'monster_{gender}' },
    hud: { filter: 'grayscale(0.6) contrast(1.15)' },
    lyrics: { color: '#ff6a6a' },
    camera: { pulse: 0.03, ease: 1.6 },
  },
  distorted_glitch: {
    bg: {
      css: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.07) 0 2px, transparent 2px 6px), radial-gradient(ellipse at 50% 45%, #202030 0%, #000 72%)',
      static: 0.85,
      vignette: 0.9,
    },
    otto: { skin: 'otto_glitch', filter: 'contrast(1.8) brightness(0.8)' },
    glitch: 1,
    camera: { shake: 7, pulse: 0.05, ease: 0 },
  },
  melancholic: {
    bg: {
      css: 'radial-gradient(ellipse at 50% 40%, #77777c 0%, #3b3b40 55%, #17171a 100%)',
      static: 0.06,
      vignette: 0.65,
    },
    otto: { skin: 'otto_serious' },
    hud: { filter: 'grayscale(0.7)' },
    scene: { filter: 'grayscale(1) brightness(0.9)' },
    camera: { pulse: 0.01, sway: 5, ease: 2 },
  },
  serious: {
    bg: {
      css: 'linear-gradient(#bdb8a8, #bdb8a8) bottom / 100% 40px no-repeat, linear-gradient(var(--desktop-top), var(--desktop-bottom))',
      static: 0,
      vignette: 0.12,
    },
    otto: { skin: 'otto_serious' },
    camera: { pulse: 0.01 },
  },
  /** Nothing but black: OTTO is hidden too, and it never fades. */
  black_screen: {
    cut: true,
    bg: { css: '#000', static: 0, vignette: 0 },
    otto: { filter: 'brightness(0)' },
  },
  ...Object.fromEntries(ZOOMS.map((zoom, i) => [`zoom${i + 1}`, { camera: { zoom, ease: 0.3, pulse: 0.03 } } as Phase])),
};

/** Plain text from customization/, or null if it is not there (the dev server answers a missing file with an HTML page). */
export async function fetchText(path: string): Promise<string | null> {
  try {
    const res = await fetch(customAsset(path));
    if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** "{style} text" → the style and the text. */
function splitStyle(text: string): { text: string; style?: string } {
  const m = /^\{(\w+)\}\s*/.exec(text);
  return m ? { text: text.slice(m[0].length), style: m[1] } : { text };
}

/**
 * Reads the usual ".lrc" lyrics format: one "[mm:ss.xx] words" per line (several stamps per line are fine, an empty
 * line of words clears the screen). A line may start with "{big}", "{red}", "{whisper}" or "{glitch}" to change its look.
 */
export function parseLrc(source: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const row of source.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!stamps.length) continue;
    const body = splitStyle(row.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').trim());
    for (const m of stamps) out.push({ t: Number(m[1]) * 60 + Number(m[2]), ...body });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The lines of customization/fnf/<id>.lyrics.txt (one line of the song per row), for the lyrics sync tool. */
export async function loadLyricsText(id: string): Promise<string[]> {
  const text = await fetchText(`fnf/${id}.lyrics.txt`);
  return (text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

export async function loadChart(id: string): Promise<Chart> {
  const res = await fetch(customAsset(`fnf/${id}.chart.json`));
  if (!res.ok) throw new Error(`Chart "fnf/${id}.chart.json" could not be loaded (${res.status})`);
  const raw = (await res.json()) as Record<string, any>;

  const notes: ChartNote[] = (raw.notes ?? [])
    .filter((n: ChartNote) => Number.isFinite(n?.t) && [0, 1, 2, 3].includes(n?.lane))
    .map((n: ChartNote) => ({ t: n.t, lane: n.lane, ...(n.len && n.len > 0.05 ? { len: n.len } : {}) }))
    .sort((a: ChartNote, b: ChartNote) => a.t - b.t);

  // "normal" is resolved first: every other phase inherits OTTO's sprites/sheet from it (and then changes what it wants)
  const rawPhases = (raw.phases ?? {}) as Record<string, Phase>;
  const resolve = (name: string, ottoBase: Phase['otto']): Phase => {
    const base = DEFAULT_PHASES[name];
    const phase = rawPhases[name] ?? {};
    return {
      cut: phase.cut ?? base?.cut,
      lyrics: { ...base?.lyrics, ...phase.lyrics },
      glitch: phase.glitch ?? base?.glitch,
      scene: { ...DEFAULT_PHASES.normal.scene, ...base?.scene, ...phase.scene },
      bg: { ...DEFAULT_PHASES.normal.bg, ...base?.bg, ...phase.bg },
      otto: { ...ottoBase, ...base?.otto, ...phase.otto },
      hud: { ...base?.hud, ...phase.hud },
      camera: { ...DEFAULT_PHASES.normal.camera, ...base?.camera, ...phase.camera },
    };
  };
  const phases: Record<string, Phase> = { normal: resolve('normal', DEFAULT_PHASES.normal.otto) };
  for (const name of new Set([...Object.keys(DEFAULT_PHASES), ...Object.keys(rawPhases)])) {
    if (name === 'normal') continue;
    // a phase starts from OTTO's normal look but picks its own sprite sheet (skin)
    const { sheet: _sheet, skin: _skin, ...inherited } = phases.normal.otto ?? {};
    phases[name] = resolve(name, inherited);
  }

  const events: ChartEvent[] = ((raw.events ?? []) as ChartEvent[]).filter((e) => {
    const ok = Number.isFinite(e?.t) && phases[e.phase];
    if (!ok) console.warn(`[fnf] event ignored (unknown phase or time): ${JSON.stringify(e)}`);
    return ok;
  }).sort((a, b) => a.t - b.t);

  // lyrics: a list in the chart, or a path to an .lrc file, or customization/fnf/<id>.lrc if it exists
  let lyrics: LyricLine[] = [];
  if (Array.isArray(raw.lyrics)) {
    lyrics = (raw.lyrics as LyricLine[])
      .filter((l) => Number.isFinite(l?.t) && typeof l?.text === 'string')
      .map((l) => ({ ...l, ...(l.style ? {} : splitStyle(l.text)) }))
      .sort((a, b) => a.t - b.t);
  } else {
    const lrc = await fetchText(typeof raw.lyrics === 'string' ? raw.lyrics : `fnf/${id}.lrc`);
    if (lrc) lyrics = parseLrc(lrc);
  }

  return {
    id,
    title: raw.title ?? id,
    audio: raw.audio ?? `fnf/${id}.mp3`,
    bpm: raw.bpm ?? 100,
    firstBeat: raw.firstBeat ?? 0,
    ...(Number.isFinite(raw.from) && Number.isFinite(raw.until) && raw.until > raw.from ? { from: raw.from, until: raw.until } : {}),
    notes,
    lyrics,
    phases,
    events,
    intro: { blackHold: 2, fadeStart: 0, fadeIn: 4, ...raw.intro },
    settings: { ...DEFAULT_SETTINGS, ...raw.settings },
    raw,
  };
}