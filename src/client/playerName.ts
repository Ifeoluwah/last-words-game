import { context } from '@devvit/web/client';

/** The Reddit username of the player. `?as=name` overrides it for local testing. */
export const playerName = (): string => {
  const override = new URLSearchParams(window.location.search).get('as');
  if (override && /^[\w-]{1,20}$/.test(override)) return override;
  try {
    return context.username ?? 'player';
  } catch {
    return 'player';
  }
};
