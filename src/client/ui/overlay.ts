import { button, h, overlay } from './dom.ts';

export type RoundResult = { peak: number; kills: number; snips: number; score: number };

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
  el.append(h('div', 'hint', 'mouse: steer, hold click to boost, right-click to lunge  ·  phone: drag to steer, hold right side to boost'));
  show(el);
};

/** Shown for a moment after you die, with auto-respawn. */
export const showDeath = (by: string, onRespawn: () => void): void => {
  const el = h('div', 'death');
  el.append(h('div', 'death-title', by ? `Eaten by ${by}` : 'You hit the wall'));
  el.append(button('Respawn', 'play-btn small', onRespawn));
  show(el);
};

export const showResults = (r: RoundResult, onAgain: () => void): void => {
  const el = h('div', 'splash');
  el.append(h('div', 'title small', 'ROUND OVER'));
  el.append(h('div', 'score', `${r.score}`));
  el.append(h('div', 'note', `peak mass ${Math.round(r.peak)}  ·  kills ${r.kills}  ·  snips ${r.snips}`));
  el.append(button('PLAY AGAIN', 'play-btn', onAgain));
  show(el);
};
