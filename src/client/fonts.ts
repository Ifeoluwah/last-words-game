/**
 * The bundled font: Outfit (SIL Open Font License, see CREDITS.md), Latin subset in five weights. The files live in
 * public/assets/fonts and are loaded from our own origin: nothing is fetched from a font service.
 */
export const FONT_FILES = [
  { weight: '300', file: 'fonts/outfit-300.woff2' },
  { weight: '500', file: 'fonts/outfit-500.woff2' },
  { weight: '700', file: 'fonts/outfit-700.woff2' },
  { weight: '800', file: 'fonts/outfit-800.woff2' },
  { weight: '900', file: 'fonts/outfit-900.woff2' },
] as const;

const BASE = '../assets/';

/**
 * Load the font before anything is drawn (canvas text needs it ready). Never throws and never waits long: if the font
 * is slow or missing the game simply starts with the fallback sans-serif.
 */
export const loadFonts = async (): Promise<void> => {
  if (typeof FontFace === 'undefined') return;
  const load = Promise.all(
    FONT_FILES.map(async ({ weight, file }) => {
      const face = new FontFace('Outfit', `url(${BASE}${file}) format('woff2')`, { weight, style: 'normal', display: 'swap' });
      document.fonts.add(await face.load());
    }),
  ).then(() => undefined);
  const patience = new Promise<void>((resolve) => window.setTimeout(resolve, 2500));
  try {
    await Promise.race([load, patience]);
  } catch {
    // Fall back to the system font.
  }
};
