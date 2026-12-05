import type { Board } from '../../shared/api.ts';
import { renderBoard } from './boardView.ts';
import { button, h, overlay } from './dom.ts';

export type RoundResult = { rank: number; of: number; peak: number; kills: number; snips: number; score: number; activeSeconds: number; souls: number; bonus: number; mission: { text: string; done: boolean } };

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
/** headline is the day and the modifier name only, with no explanation. The three soul flames sit beside it. */
export type DailyLine = { headline: string; mission: string; board: Board | null };

/** Three small glowing soul flames. */
export const soulFlames = (): HTMLElement => {
  const el = h('span', 'flames');
  for (let i = 0; i < 3; i++) el.append(h('i'));
  return el;
};

export const showSplash = (username: string, onPlay: () => void, daily?: DailyLine): void => {
  const el = h('div', 'splash');
  el.append(h('div', 'title', 'SOUL SERPENT'));
  el.append(h('div', 'tagline', 'eat. boost. snip.'));
  if (daily) {
    const line = h('div', 'daily-line');
    line.append(soulFlames(), h('span', '', daily.headline));
    el.append(line);
    el.append(h('div', 'mission', daily.mission));
    el.append(renderBoard(daily.board));
  }
  el.append(button(`PLAY as u/${username}`, 'play-btn', onPlay));
  show(el);
};

export type DeathInfo = { by: string | null; length: number; best: number; souls: number };

/** The small card after a failed reclaim. It stays until you respawn (button, Space or Enter) or the round ends. */
export const showDeathCard = (info: DeathInfo, onRespawn: () => void): void => {
  const el = h('div', 'death');
  const card = h('div', 'card');
  card.append(h('div', 'death-title', info.by ? `Killed by ${info.by}` : 'Hit the wall'));
  card.append(h('div', 'card-stats', `Length ${Math.round(info.length)}  \u00b7  Best ${Math.round(info.best)}`));
  const last = info.souls === 1;
  card.append(h('div', last ? 'souls-left last' : 'souls-left', `${info.souls} ${last ? 'soul' : 'souls'} left`));
  card.append(button('Respawn', 'play-btn big', onRespawn));
  el.append(card);
  show(el);
};
/** The results screen. Returns a function that fills in the daily board when the server has answered. */
export const showResults = (r: RoundResult, onAgain: () => void): ((board: Board | null, note?: string) => void) => {
  const el = h('div', 'splash');
  el.append(h('div', 'title small', 'ROUND OVER'));
  el.append(h('div', 'rank', `#${r.rank} of ${r.of}`));
  const stats = h('div', 'stats');
  for (const [label, value] of [['BEST LENGTH', Math.round(r.peak)], ['KILLS', r.kills], ['SNIPS', r.snips], ['SOULS', r.souls], ['SCORE', r.score]] as const) {
    const cell = h('div', 'stat');
    cell.append(h('div', 'stat-value', String(value)), h('div', 'stat-label', label));
    stats.append(cell);
  }
  el.append(stats);
  if (r.bonus > 0) el.append(h('div', 'bonus', `Survivor bonus +${r.bonus}  (${r.souls} souls left)`));
  el.append(h('div', r.mission.done ? 'mission done' : 'mission', r.mission.done ? `MISSION COMPLETE: ${r.mission.text}` : `Today's mission: ${r.mission.text}`));
  let boardEl = renderBoard(null, 'Sending your score...');
  el.append(boardEl);
  el.append(button('PLAY AGAIN', 'play-btn', onAgain));
  show(el);
  return (board, note) => {
    const next = renderBoard(board, note);
    boardEl.replaceWith(next);
    boardEl = next;
  };
};

/** "TODAY: TAIL FRENZY" for a few seconds at the start of a round. */
export const showRoundBanner = (headline: string, blurb: string, lower = false): void => {
  const el = h('div', lower ? 'round-banner lower' : 'round-banner');
  el.append(h('div', 'banner-title', headline), h('div', 'banner-blurb', blurb));
  overlay().append(el);
  window.setTimeout(() => el.remove(), 3400);
};

/** Top-of-screen banner at round start: "TURBO DAY · +30% SPEED". Call `fade` once the player is moving. */
export const showModifierBanner = (text: string): { fade: () => void } => {
  const el = h('div', 'mod-banner', text);
  overlay().append(el);
  let gone = false;
  return {
    fade: () => {
      if (gone) return;
      gone = true;
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 500);
    },
  };
};
