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
  // Viper Rush: neon snakes on a dark arena.
  arena: '#07060f',
  void: '#0b0309',
  /** Title-screen cards (shown at 82% over a blur) and the bronze badge. */
  card: '#0a0e18',
  bronze: '#d08a4a',
  /** The soft dark vignette behind the title screen text. */
  veil: '#0b0e14',
  grid: '#1b1745',
  cyan: '#19e6ff',
  magenta: '#ff2bd6',
  lime: '#9dff3a',
  orange: '#ff8a1f',
  gold: '#ffd23f',
  crimson: '#ff2b4a',
  violet: '#8a5cff',
  pink: '#ff7ab8',
  aqua: '#2bffb0',
  blue: '#3d7bff',
  amber: '#ffb02e',
  sky: '#6ec6ff',
  indigo: '#5b5bff',
  periwinkle: '#8fa2ff',
  silver: '#d4dcff',
  ice: '#b8f1ff',
  /** Team Upvote: a Reddit-style orange. Team Downvote: a periwinkle blue. No logos, no mascot. */
  upvote: '#ff5a1f',
  downvote: '#7a8cff',
  /** Skin accents. */
  synthPink: '#ff3df2',
  glitch: '#39ff88',
  /** Title HUD: the glass panel, the one action colour (PLAY), the text on it, and the wordmark's silver. */
  glass: '#080b12',
  snow: '#ffffff',
  emerald: '#22c55e',
  inkDeep: '#090d16',
  slate: '#94a3b8',
  /** The soft light in the middle of the arena grid. */
  ambient: '#38bdf8',
} as const;

export type ThemeColor = keyof typeof PALETTE;

/** '#rrggbb' string for CSS and canvas. */
export const css = (name: ThemeColor): string => PALETTE[name];

/** 0xRRGGBB number for Phaser tints and fills. */
export const num = (name: ThemeColor): number => parseInt(PALETTE[name].slice(1), 16);

/**
 * Sizes and strengths for the title HUD and the arena polish, as CSS values. They are installed as `--ui-<name>`
 * variables (see `applyThemeCss`), so the stylesheets hold no numbers of their own.
 */
export const UI = {
  'panel-max-width': '380px',
  'panel-alpha': '78%',
  'panel-blur': '14px',
  'panel-border-alpha': '10%',
  'panel-radius': '20px',
  'panel-pad': '28px 24px',
  /** Recessed things (the mode toggle, the small pills). */
  'recess-alpha': '6%',
  'pill-text-alpha': '62%',
  /** Round glass buttons in the corners. */
  'corner-size': '40px',
  'corner-alpha': '60%',
  /** PLAY: the glow around it and the pulse. */
  'play-glow-alpha': '45%',
  'play-pulse': '1.025',
  /** Wordmark: white at the top fading to silver. */
  'wordmark-white-stop': '20%',
  /** The arena: a soft light at the centre of the grid and a vignette at the edges. */
  'ambient-alpha': '8%',
  'ambient-stop': '70%',
  'vignette-from': '55%',
  'vignette-alpha': '45%',
} as const;

/** Rubik (bundled, see client/fonts.ts), with system fonts only as a fallback while it loads. */
export const FONT_FAMILY = "'Rubik', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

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

/**
 * What colours MEAN in Viper Rush. Use these roles, not raw colours, so the arena reads at a glance:
 *   green / gold  = food and good things (orbs, loot, the hot zone, your score)
 *   red / magenta = deadly (enemy bodies, the wall)
 *   amber         = a weak spot (the glowing tip of a tail you can snip)
 *   cyan          = you
 * Snake bodies are drawn only in cool blues and violets so they never look like food or danger.
 */
export const ROLE = {
  food: ['lime', 'gold'],
  good: 'gold',
  danger: 'crimson',
  dangerGlow: 'magenta',
  weak: 'amber',
  you: 'cyan',
} as const satisfies Record<string, ThemeColor | readonly ThemeColor[]>;

/** Body colours for snakes. Slot 0 is you. Every colour here is cool, so none can be mistaken for a role colour. */
export const SNAKE_COLORS: readonly ThemeColor[] = [
  'cyan', 'blue', 'violet', 'sky', 'indigo', 'lilac', 'periwinkle', 'lavender',
  'silver', 'ice', 'violet', 'blue', 'sky', 'lilac', 'indigo', 'periwinkle',
];

export const snakeColor = (index: number): ThemeColor => SNAKE_COLORS[index % SNAKE_COLORS.length] ?? 'cyan';

/** Colours that carry a meaning and so must never be used for a snake body. */
export const RESERVED_COLORS: readonly ThemeColor[] = ['lime', 'gold', 'crimson', 'magenta', 'amber', 'orange', 'ember', 'candle', 'moss', 'aqua', 'mint', 'teal'];