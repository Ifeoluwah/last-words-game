import { button, h, overlay } from './dom.ts';

let current: HTMLElement | null = null;

/** Put a full-screen card on the overlay, replacing the previous one. */
export const showScreen = (el: HTMLElement): void => {
  current?.remove();
  current = el;
  overlay().append(el);
};
const show = showScreen;

export const clearOverlay = (): void => {
  current?.remove();
  current = null;
};

/** Three small glowing life flames. */
export const lifeFlames = (): HTMLElement => {
  const el = h('span', 'flames');
  for (let i = 0; i < 3; i++) el.append(h('i'));
  return el;
};

export type DeathInfo = { by: string | null; length: number; best: number; lives: number };

/**
 * The small card after a failed reclaim. It stays until you respawn (button, Space or Enter) or the round ends.
 * `lastWords` is the optional chips and text box; skipping it is just tapping Respawn.
 */
export const showDeathCard = (info: DeathInfo, onRespawn: () => void, lastWords?: HTMLElement): void => {
  const el = h('div', 'death');
  const card = h('div', 'card');
  card.append(h('div', 'death-title', info.by ? `Killed by ${info.by}` : 'Hit the wall'));
  card.append(h('div', 'card-stats', `Length ${Math.round(info.length)}  \u00b7  Best ${Math.round(info.best)}`));
  const last = info.lives === 1;
  card.append(h('div', last ? 'lives-left last' : 'lives-left', `${info.lives} ${last ? 'life' : 'lives'} left`));
  if (lastWords) card.append(lastWords);
  card.append(button('Respawn', 'play-btn big', onRespawn));
  el.append(card);
  show(el);
};

/** Remove any banner still on screen (the round start and mission banners). */
export const clearBanners = (): void => {
  for (const el of overlay().querySelectorAll('.round-banner, .mod-banner')) el.remove();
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
