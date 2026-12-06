/** The two ways to play. Both share one arena; they differ in scoring and what is shown. */
export type GameMode = 'team' | 'solo';
export const MODES: readonly GameMode[] = ['team', 'solo'];
export const MODE_INFO: Record<GameMode, { label: string }> = {
  team: { label: 'TEAM WAR' },
  solo: { label: 'SOLO RUSH' },
};
export const DEFAULT_MODE: GameMode = 'team';
export const parseMode = (v: unknown): GameMode | null => (v === 'team' || v === 'solo' ? v : null);
