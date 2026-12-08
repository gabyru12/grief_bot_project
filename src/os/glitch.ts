/** Makes part of the screen glitch for a few seconds ("Reduce flashing" turns it into a dim tint). */
export function glitch(target: HTMLElement, seconds: number): void {
  target.classList.add('glitching');
  window.setTimeout(() => target.classList.remove('glitching'), seconds * 1000);
}
