import type { FeedLine } from '../../shared/snake/feed.ts';
import { h, overlay } from './dom.ts';

const MAX_LINES = 2;
const LINE_SECONDS = 5;
const BOT_GAP_MS = 1500;

/** A two-line ticker in the top-left corner. Names go in as text only. */
export class KillFeed {
  private el: HTMLElement | null = null;
  private lastBotLine = 0;

  private root(): HTMLElement {
    if (!this.el || !this.el.isConnected) {
      this.el = h('div', 'feed');
      overlay().append(this.el);
    }
    return this.el;
  }

  push(line: FeedLine): void {
    const now = Date.now();
    if (!line.major) {
      if (now - this.lastBotLine < BOT_GAP_MS) return;
      this.lastBotLine = now;
    }
    const root = this.root();
    const cls = line.you === true ? 'feed-line you' : line.you === false ? 'feed-line me-hit' : 'feed-line';
    const item = h('div', cls);
    for (const p of line.parts) {
      const span = h('span', p.team ? `team-${p.team}` : '', p.text);
      item.append(span);
    }
    root.append(item);
    while (root.children.length > MAX_LINES) root.firstElementChild?.remove();
    window.setTimeout(() => item.remove(), LINE_SECONDS * 1000);
  }

  clear(): void {
    this.el?.replaceChildren();
  }
}
