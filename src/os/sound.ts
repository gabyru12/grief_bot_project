// Sound effects are synthesised with the Web Audio API: no sound files, no licences.
// Browsers only allow sound after the player has clicked something, so the audio
// context is created on the first click.

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

// Only the click sound can be muted (the chime and the error sound always play). The choice
// is a setting of this browser, kept apart from the game's save, so it survives a new run.
const MUTE_KEY = 'icarus-click-muted';
let clicksMuted = readMuted();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function areClicksMuted(): boolean {
  return clicksMuted;
}

export function setClicksMuted(muted: boolean): void {
  clicksMuted = muted;
  try {
    if (muted) localStorage.setItem(MUTE_KEY, '1');
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
}

/** What makes a click sound: buttons, file and folder icons, notifications, the dialogue box. */
const CLICKABLE = 'button, select, label, input[type="checkbox"], input[type="radio"], .toast, .dlg-layer.active';

export function unlockAudio(): void {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ctx.currentTime + start;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/** A pitch that slides from one frequency to another (switching off, whooshes). */
function sweep(from: number, to: number, start: number, duration: number, volume: number, type: OscillatorType = 'sine'): void {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t = ctx.currentTime + start;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.05);
}

/** A short burst of filtered noise: sounds like a mouse click rather than a beep. */
function tap(): void {
  if (!ctx) return;
  if (!noise) {
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.03), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 3200;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  gain.gain.value = 0.35;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

/** Plays "tap" on every click on something clickable, unless the player muted it. */
export function enableClickSounds(): void {
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || clicksMuted) return;
      const target = e.target as Element | null;
      const hit = target?.closest?.(CLICKABLE);
      if (hit && !(hit as HTMLButtonElement).disabled) playSound('tap');
    },
    true,
  );
}

export function playSound(name: string): void {
  if (!ctx) return;
  switch (name) {
    case 'chime':
      tone(880, 0, 0.35, 0.08);
      tone(1320, 0.12, 0.45, 0.06);
      break;
    case 'error':
      tone(220, 0, 0.25, 0.08, 'square');
      break;
    case 'crt_off':
      sweep(900, 50, 0, 0.45, 0.07, 'sawtooth');
      tone(60, 0.3, 0.3, 0.06);
      break;
    case 'spot': // a stage light switching on
      tone(90, 0, 0.18, 0.08, 'square');
      tone(2400, 0.02, 0.05, 0.03, 'triangle');
      break;
    case 'pop':
      sweep(300, 900, 0, 0.12, 0.07, 'triangle');
      tone(1500, 0.05, 0.2, 0.03);
      tone(2000, 0.1, 0.25, 0.025);
      break;
    case 'whoosh':
      sweep(200, 1400, 0, 0.5, 0.04, 'sawtooth');
      break;
    case 'talk': // one tiny blip per couple of letters while OTTO speaks
      tone(520 + Math.random() * 180, 0, 0.05, 0.025, 'square');
      break;
    case 'click':
      tone(1200, 0, 0.05, 0.04, 'triangle');
      break;
    case 'tap':
      tap();
      break;
    case 'glitch':
      for (let i = 0; i < 7; i++) tone(90 + Math.random() * 1400, i * 0.05, 0.05, 0.035, 'sawtooth');
      break;
    case 'drone':
      tone(55, 0, 4, 0.12, 'sawtooth');
      tone(58.5, 0, 4, 0.1);
      break;
    case 'heartbeat':
      for (const t of [0, 0.22, 1, 1.22]) tone(52, t, 0.18, 0.25);
      break;
    default:
      break;
  }
}
