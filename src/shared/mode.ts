/** The two ways to play. Both share one arena; they differ in scoring and what is shown. */
export type GameMode = 'team' | 'solo';
export const MODES: readonly GameMode[] = ['team', 'solo'];
export const MODE_INFO: Record<GameMode, { label: string; emoji: string }> = {
  team: { label: 'TEAM WAR', emoji: '\u2694\uFE0F' },
  solo: { label: 'SOLO RUSH', emoji: '\u{1F451}' },
};
export const DEFAULT_MODE: GameMode = 'team';
export const parseMode = (v: unknown): GameMode | null => (v === 'team' || v === 'solo' ? v : null);
