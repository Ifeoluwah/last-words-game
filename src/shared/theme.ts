/**
 * The one palette. Every colour in the game comes from here, by name.
 * To reskin, change the hex values (or the names' meaning) in this file only.
 * CSS uses the same names as variables: `var(--c-teal)`; see `applyThemeCss`.
 */
export const PALETTE = {
  night: '#0d0720',
  ink: '#120a1f',
  deep: '#1b1030',
  plum: '#2a1650',
  brown: '#4b2e5e',
  purple: '#6b3fa0',
  lilac: '#9b6bd6',
  lavender: '#cbb8f0',
  teal: '#2fd6c0',
  mint: '#8ff5e6',
  white: '#f3ecff',
  stone: '#8a8aa8',
  stoneDark: '#55557a',
  charcoal: '#2a2a33',
  ember: '#ff9a3c',
  candle: '#fff2a8',
  blood: '#d94a6a',
  moss: '#9fe08f',
} as const;

export type ThemeColor = keyof typeof PALETTE;

/** '#rrggbb' string for CSS and canvas. */
export const css = (name: ThemeColor): string => PALETTE[name];

/** 0xRRGGBB number for Phaser tints and fills. */
export const num = (name: ThemeColor): number => parseInt(PALETTE[name].slice(1), 16);

export const FONT_FAMILY = "ui-monospace, 'Cascadia Mono', 'Courier New', monospace";

/** Phaser text style helper: size in px and a palette colour name. */
export const textStyle = (size: number, color: ThemeColor = 'white'): { fontFamily: string; fontSize: string; color: string; align: string } => ({
  fontFamily: FONT_FAMILY,
  fontSize: `${size}px`,
  color: css(color),
  align: 'center',
});

/** 'rgba(r,g,b,a)' string for a palette colour, for canvas gradients. */
export const rgba = (name: ThemeColor, alpha: number): string => {
  const n = parseInt(PALETTE[name].slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
