import { el, img } from '../dom';
import type { Game } from '../game';

interface DesktopItem {
  label: string;
  symbol: string;
  open: () => void;
}

/** The five story folders/files are desktop shortcuts into the existing disk tree. */
export function renderDesktop(game: Game, root: HTMLElement): void {
  const shortcut = (label: string, symbol: string, path: string): DesktopItem => {
    const node = game.content.disk[path];
    return {
      label: game.ui(label),
      symbol: game.ui(symbol),
      open: () => node?.type === 'folder' ? game.openApp('explorer', node.path) : game.openFile(path),
    };
  };
  const items: DesktopItem[] = [
    shortcut('desktop_photos', 'desktop_photos_icon', 'Pictures/Memórias'),
    shortcut('desktop_notes', 'desktop_notes_icon', 'Notes.txt'),
    shortcut('desktop_music', 'desktop_music_icon', 'Music'),
    shortcut('desktop_important', 'desktop_important_icon', 'Documents/Important Stuff'),
    shortcut('desktop_chats', 'desktop_chats_icon', 'Documents/Chats'),
  ];
  if (game.state.ottoInstalled) {
    items.push({ label: game.content.theme.otto_name, symbol: '🤖', open: () => game.openApp('otto') });
  }

  root.replaceChildren();
  for (const item of items) {
    const button = el('button', 'desk-icon');
    button.append(el('span', 'desk-emoji', item.symbol), el('span', undefined, item.label));
    button.addEventListener('click', () => {
      root.querySelectorAll('.desk-icon.selected').forEach((n) => n.classList.remove('selected'));
      button.classList.add('selected');
    });
    button.addEventListener('dblclick', item.open);
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') item.open();
    });
    root.append(button);
  }
}
