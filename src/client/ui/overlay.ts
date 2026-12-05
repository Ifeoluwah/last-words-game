import { button, h, overlay } from './dom.ts';

export type RoundResult = { rank: number; of: number; peak: number; kills: number; snips: number; score: number; activeSeconds: number };

let current: HTMLElement | null = null;

const show = (el: HTMLElement): void => {
  current?.remove();
  current = el;
  overlay().append(el);
};

export const clearOverlay = (): void => {
  current?.remove();
  current = null;
};

/** The first thing you see: the title over the live arena and one big button. No menus. */
export const showSplash = (username: string, onPlay: () => void, note = ''): void => {
  const el = h('div', 'splash');
  el.append(h('div', 'title', 'SOUL SERPENT'));
  el.append(h('div', 'tagline', 'eat. boost. snip. survive 3 minutes.'));
  if (note) el.append(h('div', 'note', note));
  el.append(button(`PLAY as u/${username}`, 'play-btn', onPlay));
  show(el);
};

export type DeathInfo = { by: string | null; length: number; best: number };

/**
 * The small card after a failed reclaim. A big respawn button with a countdown bar.
 * Returns a function that is told how many seconds are left.
 */
export const showDeathCard = (info: DeathInfo, total: number, onRespawn: () => void): ((left: number) => void) => {
  const el = h('div', 'death');
  const card = h('div', 'card');
  card.append(h('div', 'death-title', info.by ? `Killed by ${info.by}` : 'Hit the wall'));
  card.append(h('div', 'card-stats', `Length ${Math.round(info.length)}  ·  Best ${Math.round(info.best)}`));
  const btn = button('Tap to respawn', 'play-btn', onRespawn);
  const bar = h('div', 'card-bar');
  const fill = h('div', 'card-fill');
  bar.append(fill);
  card.append(btn, bar);
  el.append(card);
  show(el);
  return (left: number): void => {
    fill.style.width = `${Math.max(0, Math.min(1, left / total)) * 100}%`;
    btn.textContent = `Tap to respawn  ${Math.max(1, Math.ceil(left))}`;
  };
};

export const showResults = (r: RoundResult, onAgain: () => void): void => {
  const el = h('div', 'splash');
  el.append(h('div', 'title small', 'ROUND OVER'));
  el.append(h('div', 'rank', `#${r.rank} of ${r.of}`));
  const stats = h('div', 'stats');
  for (const [label, value] of [['BEST LENGTH', Math.round(r.peak)], ['KILLS', r.kills], ['SNIPS', r.snips], ['SCORE', r.score]] as const) {
    const cell = h('div', 'stat');
    cell.append(h('div', 'stat-value', String(value)), h('div', 'stat-label', label));
    stats.append(cell);
  }
  el.append(stats);
  el.append(button('PLAY AGAIN', 'play-btn', onAgain));
  show(el);
};