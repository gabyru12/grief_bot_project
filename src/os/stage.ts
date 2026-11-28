import { el } from '../dom';

export const STAGE_W = 960;
export const STAGE_H = 720;
export const TASKBAR_H = 36;
const MIN_WIDTH = 1024;
const MONITOR_W = STAGE_W + 48;
const MONITOR_H = STAGE_H + 80;

let scale = 1;

/** Current scale of the 1280×720 stage (needed to convert mouse movement into stage pixels). */
export function getScale(): number {
  return scale;
}

/** A fixed 1280×720 "monitor" that scales to fit the browser window, with black bars. */
export function createStage(root: HTMLElement, brand: string): { stage: HTMLElement; tooSmall: HTMLElement } {
  const viewport = el('div', 'viewport');
  const monitor = el('div', 'monitor');
  const stage = el('div', 'stage');
  const controls = el('div', 'monitor-controls');
  controls.append(el('span', 'monitor-badge', brand), el('span', 'monitor-light'), el('span', 'monitor-light'));
  const tooSmall = el('div', 'too-small');
  monitor.append(stage, controls);
  viewport.append(monitor);
  root.append(viewport, tooSmall);

  const fit = () => {
    scale = Math.min(window.innerWidth / MONITOR_W, window.innerHeight / MONITOR_H);
    monitor.style.transform = `scale(${scale})`;
    monitor.style.left = `${(window.innerWidth - MONITOR_W * scale) / 2}px`;
    monitor.style.top = `${(window.innerHeight - MONITOR_H * scale) / 2}px`;
    tooSmall.hidden = window.innerWidth >= MIN_WIDTH;
  };
  window.addEventListener('resize', fit);
  fit();
  return { stage, tooSmall };
}
