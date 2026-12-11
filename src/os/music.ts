// Music and sound effects that come from mp3 files in customization/sfx/ (see theme.yaml).
// The synthesised sounds in sound.ts stay as the fallback when a file is not listed.

const cache = new Map<string, HTMLAudioElement>();
const tracks = new Map<string, HTMLAudioElement>();
const fades = new Map<HTMLAudioElement, number>();

/** Starts downloading a file so it can play without a delay later. */
export function preloadAudio(url: string): void {
  if (cache.has(url)) return;
  const audio = new Audio(url);
  audio.preload = 'auto';
  cache.set(url, audio);
}

function fresh(url: string): HTMLAudioElement {
  const base = cache.get(url);
  return base ? (base.cloneNode(true) as HTMLAudioElement) : new Audio(url);
}

function fade(audio: HTMLAudioElement, to: number, ms: number, then?: () => void): void {
  window.clearInterval(fades.get(audio));
  if (ms <= 0) {
    audio.volume = to;
    then?.();
    return;
  }
  const from = audio.volume;
  const began = performance.now();
  const timer = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - began) / ms);
    audio.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) {
      window.clearInterval(timer);
      fades.delete(audio);
      then?.();
    }
  }, 40);
  fades.set(audio, timer);
}

/** A one-off sound effect. Several can overlap. */
export function playSfx(url: string, volume = 1): void {
  const audio = fresh(url);
  audio.volume = volume;
  void audio.play().catch(() => {});
}

/**
 * Starts a music track. Any other track that is playing fades out while this one fades in,
 * so changing from one piece of music to the next has no gap and no cut.
 */
export function playMusic(name: string, url: string, opts: { volume?: number; loop?: boolean; fadeMs?: number } = {}): void {
  const { volume = 0.7, loop = false, fadeMs = 0 } = opts;
  for (const [other, audio] of tracks) {
    if (other !== name) dropTrack(other, audio, fadeMs);
  }
  tracks.get(name)?.pause();
  const audio = fresh(url);
  audio.loop = loop;
  audio.volume = fadeMs > 0 ? 0 : volume;
  tracks.set(name, audio);
  void audio.play().catch(() => {});
  if (fadeMs > 0) fade(audio, volume, fadeMs);
}

function dropTrack(name: string, audio: HTMLAudioElement, fadeMs: number): void {
  tracks.delete(name);
  fade(audio, 0, fadeMs, () => audio.pause());
}

/** Is a music track playing right now? */
export function musicPlaying(): boolean {
  for (const audio of tracks.values()) if (!audio.paused && !audio.ended) return true;
  return false;
}

/** Stops all music, fading it out over `fadeMs`. */
export function stopMusic(fadeMs = 0): void {
  for (const [name, audio] of [...tracks]) dropTrack(name, audio, fadeMs);
}
