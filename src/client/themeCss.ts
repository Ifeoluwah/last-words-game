import { FONT_FAMILY, PALETTE, UI } from '../shared/theme.ts';

/** Install the palette (--c-teal, ...), the UI values from theme.ts (--ui-panel-radius, ...) and the font on :root. */
export const applyThemeCss = (root: HTMLElement = document.documentElement): void => {
  for (const [name, hex] of Object.entries(PALETTE)) root.style.setProperty('--c-' + name, hex);
  for (const [name, value] of Object.entries(UI)) root.style.setProperty('--ui-' + name, value);
  root.style.setProperty('--font', FONT_FAMILY);
};
