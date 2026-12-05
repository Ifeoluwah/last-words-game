import { FONT_FAMILY, PALETTE } from '../shared/theme.ts';

/** Install the palette as CSS variables (--c-teal, ...) and the font on :root. */
export const applyThemeCss = (root: HTMLElement = document.documentElement): void => {
  for (const [name, hex] of Object.entries(PALETTE)) root.style.setProperty('--c-' + name, hex);
  root.style.setProperty('--font', FONT_FAMILY);
};
