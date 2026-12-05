import { badgeFor } from '../../shared/ranking.ts';
import type { Grave, VoteInput } from '../../shared/types.ts';
import { button, h, overlay } from './dom.ts';

export type CardHooks = {
  lookup: (id: string) => Grave | undefined;
  myVote: (id: string) => VoteInput;
  isMine: (id: string) => boolean;
  canVote: boolean;
  onVote: (id: string, value: 1 | -1) => void;
  onReplay: (id: string) => void;
  onClose: () => void;
};

export type GraveCard = { refresh: () => void; close: () => void; ids: () => readonly string[] };

const CAUSE_LABEL: Record<Grave['cause'], string> = {
  spike: 'impaled',
  door: 'scorched by a door',
  fall: 'fell',
  crush: 'flattened',
  fog: 'swallowed by the fog',
  other: 'died',
};

const CYCLE_MS = 3200;

/** Card for one grave, or a cycling list for a mass grave. */
export const openGraveCard = (ids: readonly string[], hooks: CardHooks): GraveCard => {
  const panel = h('div', 'panel');
  panel.style.top = 'auto';
  panel.style.bottom = '10px';
  let index = 0;
  let timer: number | undefined;

  const render = (): void => {
    panel.replaceChildren();
    const id = ids[index];
    const g = id ? hooks.lookup(id) : undefined;
    if (!id || !g) {
      panel.append(h('p', '', 'This grave faded away.'), button('Close', 'btn ghost', () => closeCard()));
      return;
    }
    const badge = g.official ? null : badgeFor(g.score);
    if (g.official) panel.append(h('span', 'badge official', '✦ From the game'));
    if (badge) {
      panel.append(h('span', `badge ${badge}`, badge === 'guardian' ? '😇 Guardian Angel' : '😈 Certified Liar'));
    }
    const quote = h('div', 'quote', `“${g.text}”`);
    quote.addEventListener('click', () => step(1));
    const mine = hooks.isMine(id);
    const meta = h('div', 'meta');
    meta.append(
      h('span', '', g.official ? `u/${g.username}` : `${mine ? 'You' : `u/${g.username}`}, ${CAUSE_LABEL[g.cause]}`),
      h('span', '', ids.length > 1 ? `${index + 1}/${ids.length} · score ${g.score}` : `score ${g.score}`),
    );
    const mv = hooks.myVote(id);
    const up = button('👍', `btn ${mv === 1 ? 'on' : ''}`, () => hooks.onVote(id, 1));
    const down = button('👎', `btn ${mv === -1 ? 'on' : ''}`, () => hooks.onVote(id, -1));
    up.disabled = down.disabled = mine || !hooks.canVote || Boolean(g.official);
    const row = h('div', 'row');
    if (ids.length > 1) row.append(button('‹', 'btn ghost small', () => step(-1)));
    row.append(up, down);
    if (ids.length > 1) row.append(button('›', 'btn ghost small', () => step(1)));
    if (g.echo) row.append(button('▶ replay', 'btn ghost small', () => hooks.onReplay(id)));
    row.append(button('✕', 'btn ghost small', () => closeCard()));
    panel.append(quote, meta, row, h('div', 'id', g.official ? "the game's own grave, no votes" : mine ? `your grave · #${id}` : `#${id}`));
  };

  const step = (d: number): void => {
    index = (index + d + ids.length) % ids.length;
    render();
  };
  const closeCard = (): void => {
    window.clearInterval(timer);
    panel.remove();
    hooks.onClose();
  };

  render();
  overlay().append(panel);
  if (ids.length > 1) timer = window.setInterval(() => step(1), CYCLE_MS);
  return { refresh: render, close: closeCard, ids: () => ids };
};
