import { h, overlay } from './dom.ts';

let current: HTMLElement | null = null;

/** Put a full-screen card on the overlay, replacing the previous one. */
export const showScreen = (el: HTMLElement): void => {
  current?.remove();
  current = el;
  overlay().append(el);
};

export const clearOverlay = (): void => {
  current?.remove();
  current = null;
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
