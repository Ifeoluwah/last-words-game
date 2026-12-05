import type { InitResponse } from '../shared/api.ts';
import type { Cause } from '../shared/types.ts';

/** Client-side state shared between scenes. Server data lives in `data`. */
export type Session = {
  data: InitResponse;
  /** Deaths this session on this post. */
  deaths: number;
  causes: Record<Cause, number>;
  /** Last words the player left this session (for the eulogy comment). */
  lastWords: string | null;
  cleared: boolean;
  commented: boolean;
};

const emptyCauses = (): Record<Cause, number> => ({ spike: 0, door: 0, fall: 0, crush: 0, fog: 0, other: 0 });

let current: Session | null = null;

export const startSession = (data: InitResponse): Session => {
  current = { data, deaths: 0, causes: emptyCauses(), lastWords: null, cleared: false, commented: !data.me.canComment };
  return current;
};

export const session = (): Session => {
  if (!current) throw new Error('Session not started');
  return current;
};

export const resetRun = (): void => {
  const s = session();
  s.deaths = 0;
  s.causes = emptyCauses();
  s.cleared = false;
};
