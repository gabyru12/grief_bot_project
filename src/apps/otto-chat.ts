import { el, img, sleep } from '../dom';
import type { ChatSpeaker } from '../content/types';
import { STAGE_W } from '../os/stage';
import type { Game } from '../game';
import { findEvidence } from './evidence';

const WINDOW_ID = 'otto';

/**
 * OTTO's chat window. Conversations come from otto.yaml and play line by line. The player's
 * own texts are written by the story team: the player sends each one with a click (nothing
 * is typed, so nothing personal is collected). A big decision opens a decision box in the
 * dialogue box, and the chat goes on according to the choice.
 *
 * Where the chat is (which conversation, which line) is part of the saved state, so a
 * refresh picks the conversation up again.
 */
export class OttoChat {
  private playing = false;
  private typingName: string | null = null;
  private pendingSend: { text: string; send: () => void } | null = null;
  private log: HTMLElement | null = null;
  private replies: HTMLElement | null = null;

  constructor(private game: Game) {}

  open(): void {
    const g = this.game;
    if (g.wm.has(WINDOW_ID)) {
      g.wm.restore(WINDOW_ID);
      return;
    }
    const root = el('div', 'otto-chat');
    const header = el('div', 'otto-header');
    const names = el('div');
    names.append(el('div', 'otto-name', g.state.profile.friend.name), el('div', 'otto-sub', g.ui('otto_subtitle')));
    const uninstall = el('button', 'otto-uninstall', g.ui('otto_uninstall'));
    uninstall.addEventListener('click', () => void g.requestUninstall());
    header.append(img(g.ottoLogo(), 'otto-avatar'), names, uninstall);
    this.log = el('div', 'otto-log');
    this.replies = el('div', 'otto-replies');
    root.append(header, this.log, this.replies);
    g.wm.open({
      id: WINDOW_ID,
      title: g.content.theme.otto_name,
      icon: g.ottoLogo(),
      width: 380,
      height: 540,
      x: STAGE_W - 380 - 70,
      y: 50,
      content: root,
      className: 'win-otto',
      meta: { app: 'otto' },
      onClose: () => {
        this.log = null;
        this.replies = null;
      },
    });
    this.render();
  }

  /** Opens the window and starts a conversation (if it hasn't played yet). */
  openAt(id: string): void {
    this.open();
    this.start(id);
  }

  /** Queues a conversation; each one plays once. */
  start(id: string): void {
    const chat = this.game.state.chat;
    if (!this.game.content.otto[id]) {
      console.warn(`OTTO conversation "${id}" does not exist`);
      return;
    }
    if (chat.started.includes(id)) return;
    chat.started.push(id);
    chat.queue.push(id);
    void this.pump();
  }

  /** Lets a conversation play again (the captcha lead-in, offered a second time). */
  replay(id: string): void {
    const chat = this.game.state.chat;
    chat.started = chat.started.filter((c) => c !== id);
    this.openAt(id);
  }

  /** OTTO's own lines outside any conversation (the plea against uninstalling). */
  async say(lines: string[]): Promise<void> {
    const g = this.game;
    const generation = g.generation;
    this.open();
    for (const text of lines) {
      await this.type('otto', text);
      if (generation !== g.generation || !g.state.ottoInstalled) return;
      g.state.chatLog.push({ speaker: 'otto', text });
      this.render();
    }
    await sleep(900); // time to read before the decision box covers the screen
  }

  /** After a refresh: carries on with the conversation that was playing. */
  resume(): void {
    const chat = this.game.state.chat;
    if (chat.active || chat.queue.length) void this.pump();
  }

  private async pump(): Promise<void> {
    if (this.playing) return;
    this.playing = true;
    const g = this.game;
    const generation = g.generation;
    const chat = g.state.chat;
    try {
      while (generation === g.generation) {
        if (!chat.active) {
          const next = chat.queue.shift();
          if (!next) break;
          chat.active = { id: next, line: 0 };
        }
        const active = chat.active;
        const line = g.content.otto[active.id]?.lines[active.line];
        if (!line) {
          chat.active = null;
          g.emit({ event: 'chat_finished', chat: active.id });
          continue;
        }

        if ('ask_decision' in line) {
          await g.askDecision(line.ask_decision, (option) => {
            const next = line.next?.[option];
            if (next && g.content.otto[next]) {
              chat.active = { id: next, line: 0 };
              if (!chat.started.includes(next)) chat.started.push(next);
            } else {
              chat.active = { id: active.id, line: active.line + 1 };
            }
          });
          continue;
        }

        if ('show_dialogue' in line) {
          await g.showDialogue(line.show_dialogue);
          if (generation !== g.generation) return;
          if (chat.active !== active) continue;
          active.line += 1;
          continue;
        }

        if ('find_evidence' in line) {
          await findEvidence(g, line.find_evidence.file, line.find_evidence.highlight);
          if (generation !== g.generation) return;
          if (chat.active !== active) continue;
          this.open();
          active.line += 1;
          continue;
        }

        const text = g.fill(line.text);
        if (line.speaker === 'player') await this.waitForSend(text);
        else await this.type(line.speaker, text);
        if (generation !== g.generation) return;
        if (chat.active !== active) continue; // OTTO was uninstalled meanwhile
        g.state.chatLog.push({ speaker: line.speaker, text });
        active.line += 1;
        this.render();
        if (line.speaker !== 'player' && !g.wm.has(WINDOW_ID)) {
          g.toast(line.speaker, undefined, text, () => this.open());
        }
      }
    } finally {
      this.playing = false;
    }
  }

  private async type(speaker: Exclude<ChatSpeaker, 'player'>, text: string): Promise<void> {
    const g = this.game;
    this.typingName = speaker === 'otto' ? g.content.theme.otto_name : g.state.profile.friend.name;
    this.render();
    await sleep(700 + Math.min(text.length * 15, 1500));
    this.typingName = null;
  }

  private waitForSend(text: string): Promise<void> {
    return new Promise((resolve) => {
      this.pendingSend = {
        text,
        send: () => {
          this.pendingSend = null;
          resolve();
        },
      };
      this.render();
    });
  }

  private render(): void {
    const g = this.game;
    if (!this.log || !this.replies) return;

    const lines = g.state.chatLog.map((line) => {
      const bubble = el('div', `msg msg-${line.speaker}`);
      if (line.speaker === 'otto') bubble.append(el('span', 'msg-label', g.content.theme.otto_name));
      bubble.append(document.createTextNode(line.text));
      return bubble;
    });
    if (this.typingName) lines.push(el('div', 'typing', `${this.typingName} · ${g.ui('otto_typing')}`));
    this.log.replaceChildren(...lines);
    this.log.scrollTop = this.log.scrollHeight;

    const pending = this.pendingSend;
    if (pending) {
      const compose = el('div', 'otto-compose');
      const send = el('button', 'otto-send', g.ui('otto_send'));
      send.addEventListener('click', () => pending.send());
      compose.append(el('div', 'otto-draft', pending.text), send);
      this.replies.replaceChildren(compose);
    } else {
      this.replies.replaceChildren(el('div', 'otto-waiting', g.ui('otto_waiting')));
    }
  }
}
