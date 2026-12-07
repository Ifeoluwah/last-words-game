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
  /** The arena's near-black base colour (the floor and the vignette), and the dim behind the results card. */
  backdrop: '#05080e',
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
  glass: '#06090f',
  snow: '#ffffff',
  emerald: '#22c55e',
  emeraldGlow: '#34d399',
  emeraldDeep: '#065f46',
  crisp: '#f8fafc',
  inkDeep: '#090d16',
  slate: '#94a3b8',
  /** The soft light in the middle of the arena grid. */
  ambient: '#38bdf8',
  /** The Phase Shield: the only hexagon in the game, and the translucent shell it gives while active. */
  phase: '#38bdf8',
  /** Play with a friend: the code tiles, the arrow to your friend and the co-op ring. */
  friend: '#38bdf8',
  /** The Magnet: a violet horseshoe with white pole tips, and the violet swirl it gives while active. */
  magnet: '#a855f7',
  /** The Apex Blade: a crimson four-point star with a gold core, and the crimson-gold sawtooth aura while active. */
  apex: '#f43f5e',
  apexCore: '#facc15',
  /** Skins: each one's own exact colour, so no two read alike on the snake or in the picker. */
  skinClassic: '#22d3ee',
  skinSolar: '#ff4500',
  skinFrost: '#7193ff',
  skinSynthA: '#22d3ee',
  skinSynthB: '#ec4899',
  skinGlitch: '#10b981',
  /** Gilded Fang: a metallic gold body (bright at the head, deeper toward the tail) with darker diamond scales on its back. */
  skinGildA: '#facc15',
  skinGildB: '#ca8a04',
  skinGildScale: '#7a4f05',
  /** The Daily Raid Boss: a molten gold body (bright head, deep amber tail) with a hot gold glow. */
  raidHead: '#ffe27a',
  raidTail: '#d99a0b',
  raidGlow: '#ffc53d',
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
  /** The smoked-crystal panel: dark glass, a hairline border that is brighter along the top edge, a deep shadow. */
  'panel-max-width': '420px',
  'panel-alpha': '48%',
  'panel-blur': '20px',
  'panel-border-alpha': '8%',
  'panel-top-alpha': '22%',
  'panel-shadow': '0 24px 64px rgba(0, 0, 0, 0.7)',
  'panel-radius': '20px',
  'panel-pad': '28px 24px',
  /** Popups and dropdowns sit over busy art, so their glass is denser. */
  'popup-alpha': '90%',
  /** Recessed things (the mode toggle, the small pills) and the round corner buttons. */
  'recess-alpha': '6%',
  'corner-size': '40px',
  'corner-alpha': '6%',
  /** Micro-labels: day, mission, status. */
  'micro-size': '11px',
  'micro-tracking': '0.12em',
  'micro-alpha': '65%',
  'toggle-tracking': '0.08em',
  /** Wordmark: VIPER heavy and white, RUSH light and silver, with an emerald hairline under both. */
  'wordmark-tracking': '0.12em',
  'wordmark-weight-heavy': '800',
  'wordmark-weight-light': '300',
  /** PLAY: deep emerald glass, a breathing aura, and a light sheen that sweeps across now and then. */
  'play-highlight-alpha': '45%',
  'play-aura-alpha': '30%',
  'play-aura-size': '30px',
  'play-breath': '3.6s',
  'play-sheen': '4s',
  /** The results card: smoked glass, a little denser than the title panel, over a dimmed arena. */
  'results-max-width': '580px',
  'results-alpha': '90%',
  'results-blur': '20px',
  'results-border-alpha': '10%',
  'results-radius': '20px',
  'results-pad': '20px 24px',
  /** The arena behind the card: dimmed and blurred. */
  'results-dim': '85%',
  'results-dim-blur': '16px',
  /** The arena: a soft spotlight in the middle and a vignette at the edges. */
  'ambient-alpha': '8%',
  'ambient-stop': '70%',
  'vignette-from': '50%',
  'vignette-alpha': '55%',
} as const;

/** Outfit (bundled, see client/fonts.ts) for the whole UI, with system fonts only as a fallback while it loads. */
export const FONT_FAMILY = "'Outfit', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

/**
 * Arena effects, as plain numbers. `Mobile` variants are the cheaper versions used on touch screens and small windows
 * (see client/fx.ts): fewer lit grid cells, fewer glow stops along each snake, fewer wake particles.
 */
export const FX = {
  /** The grid tile is drawn `detail` times larger and shown at 1/detail, so a 1px line comes out half a pixel wide. */
  grid: { detail: 2, lineWidth: 0.5, alpha: 0.04, litAlpha: 0.16, rings: 2, ringsMobile: 1, maxSnakes: 12, maxSnakesMobile: 5 },
  ribbon: {
    /** Width of the bright inner core as a share of the body, and its brightness. */
    core: 0.66,
    coreAlpha: 0.5,
    /** Soft outer bloom: a glow every `bloomStride` segments, `bloomSize` body radii wide. */
    bloomSize: 7,
    bloomAlpha: 0.15,
    bloomStride: 4,
    bloomStrideMobile: 6,
    /** Mobile: bots get a core only on every other segment. */
    coreStrideMobile: 2,
    /** How thin the tail gets (share of the body): in a round, and behind the title. */
    taperPlay: 0.45,
    taperCalm: 0.1,
  },
  wake: { perSecond: 9, perSecondMobile: 4, life: 0.7, size: 2.6, alpha: 0.5, pool: 120, poolMobile: 56 },
  /**
   * Skin signatures (cosmetic only; what each skin does is in shared/skins.ts). `pool` caps live particles: when it is
   * full, new ones are skipped. Trails emit `perSecond` while on, and only for snakes on screen. Lives are seconds;
   * sizes are multiples of the texture (spark is 4 px, glow 128 px, ripple 64 px, scale 32 px).
   */
  signature: {
    pool: 140,
    poolMobile: 64,
    mobileRate: 0.5,
    trail: {
      sparks: { perSecond: 34, life: 0.45, size: 1.8, alpha: 0.95, drift: 46 },
      flame: { perSecond: 30, life: 0.45, size: 0.2, alpha: 0.8, drift: 30 },
      mist: { perSecond: 10, life: 1.2, size: 0.42, alpha: 0.2, drift: 14 },
    },
    ripple: { every: 0.9, life: 1.1, from: 0.35, to: 1.5, alpha: 0.4 },
    burst: {
      fire: { count: 14, speed: 150, life: 0.45, size: 0.16, alpha: 0.9 },
      ice: { count: 12, speed: 170, life: 0.6, size: 0.55, alpha: 0.95 },
      neon: { count: 10, speed: 130, life: 0.5, size: 1.4, alpha: 0.95 },
      glitch: { count: 12, speed: 0, life: 0.34, size: 1.6, alpha: 0.95 },
      pixels: { count: 20, speed: 230, life: 0.75, size: 2.6, alpha: 1 },
      gold: { count: 16, speed: 160, life: 0.65, size: 1.3, alpha: 1 },
    },
  },
} as const;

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

/** The Daily Raid Boss's colours (palette names): body from head to tail, and its glow. */
export const RAID = { head: 'raidHead', tail: 'raidTail', glow: 'raidGlow' } as const satisfies Record<string, ThemeColor>;

export const snakeColor = (index: number): ThemeColor => SNAKE_COLORS[index % SNAKE_COLORS.length] ?? 'cyan';

/** Colours that carry a meaning and so must never be used for a snake body. */
export const RESERVED_COLORS: readonly ThemeColor[] = [
  'lime', 'gold', 'crimson', 'magenta', 'amber', 'orange', 'ember', 'candle', 'moss', 'aqua', 'mint', 'teal', 'phase', 'magnet', 'apex', 'apexCore',
  'skinClassic', 'skinSolar', 'skinFrost', 'skinSynthA', 'skinSynthB', 'skinGlitch', 'skinGildA', 'skinGildB', 'skinGildScale',
  'raidHead', 'raidTail', 'raidGlow',
];