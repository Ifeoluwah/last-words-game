import { TUNING } from '../../shared/snake/tuning.ts';
import { button, h } from './dom.ts';
import { showScreen } from './overlay.ts';

export type RespawnInfo = {
  /** Who killed you, or null when you hit the wall. */
  by: string | null;
  /** Lives you still have, after this death. */
  lives: number;
};

/** One flame per life in a round: lit for each life you have left, dim for the ones already spent. */
const flames = (left: number): HTMLElement => {
  const row = h('span', 'flames');
  for (let i = 0; i < TUNING.lives.perRound; i++) row.append(h('i', i < left ? '' : 'lost'));
  return row;
};

/**
 * The small card after a failed reclaim, with lives left: who killed you, the lives you have, and one big RESPAWN.
 * It stays until you respawn (tap, click or Enter; the scene also takes Space) or the round ends.
 */
export const showRespawnCard = (info: RespawnInfo, onRespawn: () => void): void => {
  const el = h('div', 'respawn');
  const card = h('div', 'respawn-card');
  const title = h('div', 'respawn-title');
  title.append(info.by ? 'Killed by ' : 'Hit the wall', ...(info.by ? [h('b', '', info.by)] : []));
  const last = info.lives === 1;
  const left = h('div', last ? 'respawn-lives last' : 'respawn-lives');
  left.append(flames(info.lives), h('span', '', `${info.lives} ${last ? 'life' : 'lives'} left`));
  card.append(title, left, button('RESPAWN', 'play-btn big respawn-btn', onRespawn));
  el.append(card);
  showScreen(el);
};
