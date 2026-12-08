import { sleep } from '../dom';
import type { Game } from '../game';

const STEP_MS = 250;

/**
 * Theme C, "Find the evidence": highlights what to double-click, one step at a time, until the
 * file is open, then highlights the passage in it. Resolves 1 s later.
 */
export async function findEvidence(game: Game, path: string, passage: string): Promise<void> {
  const generation = game.generation;
  const file = path.normalize('NFC');
  const windowId = `file:${file}`;
  const stage = game.stageEl;
  const previous = game.state.objective === 'find_evidence' ? 'feed_otto' : game.state.objective;
  const clear = () => stage.querySelectorAll('.guide').forEach((n) => n.classList.remove('guide'));

  await game.dialogue.whenIdle();
  game.wm.close(windowId, true); // so the player opens it again, following the guide
  game.setObjective('find_evidence');
  while (!game.wm.has(windowId)) {
    if (generation !== game.generation || !game.state.ottoInstalled) return clear();
    const target = nextStep(game, file);
    if (target && !target.classList.contains('guide')) {
      clear();
      target.classList.add('guide');
    }
    await sleep(STEP_MS);
  }
  clear();
  highlight(game.wm.element(windowId), game.fill(passage));
  await sleep(1000);
  if (generation !== game.generation || !game.state.ottoInstalled) return;
  if (previous) game.setObjective(previous);
}

/** The element to click next: the "This laptop" icon, a folder or file in the explorer, or Up. */
function nextStep(game: Game, file: string): HTMLElement | null {
  const explorer = game.wm.element('explorer');
  if (!explorer || explorer.hidden) return game.stageEl.querySelector<HTMLElement>('[data-guide="laptop"]');
  const here = game.explorer.current;
  if (here && !file.startsWith(`${here}/`)) return explorer.querySelector<HTMLElement>('.explorer-up');
  const parts = file.split('/');
  const next = parts.slice(0, here ? here.split('/').length + 1 : 1).join('/');
  return [...explorer.querySelectorAll<HTMLElement>('[data-path]')].find((n) => n.dataset.path === next) ?? null;
}

function highlight(root: HTMLElement | null, passage: string): void {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const at = node.data.indexOf(passage);
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + passage.length);
    const mark = document.createElement('mark');
    mark.className = 'evidence';
    range.surroundContents(mark);
    mark.scrollIntoView({ block: 'nearest' });
    return;
  }
  console.warn(`The evidence "${passage}" was not found`);
}
