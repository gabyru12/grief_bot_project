import { el, img } from '../dom';
import type { DiskFile } from '../content/types';
import type { Game } from '../game';
import { escapeHtml, markClues } from '../engine/text';

/** Opens a file in the matching viewer. Text, "PDF" documents, images, audio and video only. */
export function openFileWindow(game: Game, file: DiskFile): void {
  const id = `file:${file.path}`;
  if (game.wm.has(id)) {
    game.wm.restore(id);
    return;
  }
  const corrupted = game.state.flags.includes('corrupted');
  const memory = (file.memory ? ' memory' : '') + (corrupted ? ' corrupted' : '');
  let content: HTMLElement;
  let width = 560;
  let height = 440;

  switch (file.kind) {
    case 'text': {
      content = el('div', `viewer-text${memory}`);
      // Escaped first, so the file and the names typed by the player are shown as text; then the story tokens,
      // the corrupted chats and the **clues** work on that escaped HTML.
      let html = game.fill(escapeHtml(file.text ?? ''), { html: true });
      // After everything is fed to OTTO, the chats answer back.
      if (corrupted && file.category === 'chats') {
        const replies = [game.ui('corrupted_1'), game.ui('corrupted_2')].map(escapeHtml);
        let n = 0;
        html = html.replace(/^([^:\n]{1,30}):.*$/gm, (_, who: string) => `${who}: ${replies[n++ % 2]}`);
      }
      const pre = el('pre');
      pre.innerHTML = markClues(html);
      content.append(pre);
      break;
    }
    case 'document': {
      content = el('div', 'viewer-doc-wrap');
      const scroller = el('div', 'viewer-doc');
      const page = el('article', `doc-page${memory}`);
      page.innerHTML = game.fill(file.html ?? '', { html: true }); // built from escaped Markdown
      scroller.append(page);
      content.append(scroller);
      width = 640;
      height = 580;
      break;
    }
    case 'image': {
      content = el('div', `viewer-image${memory}`);
      content.append(img(file.src ?? '', undefined, file.name));
      width = 660;
      height = 480;
      break;
    }
    case 'audio': {
      content = el('div', 'viewer-media');
      const audio = el('audio');
      audio.controls = true;
      audio.src = file.src ?? '';
      content.append(audio);
      width = 420;
      height = 150;
      break;
    }
    case 'video': {
      content = el('div', 'viewer-media');
      const video = el('video');
      video.controls = true;
      video.src = file.src ?? '';
      content.append(video);
      width = 680;
      height = 440;
      break;
    }
    default:
      return;
  }

  game.wm.open({
    id,
    title: file.name,
    icon: game.iconFor(file),
    width,
    height,
    content,
    meta: { app: 'viewer', file: file.path },
  });
}
