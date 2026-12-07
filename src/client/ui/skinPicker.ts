import { SKINS, progressText } from '../../shared/skins.ts';
import type { Career, SkinId } from '../../shared/skins.ts';
import { button, h, hn, overlay, toast } from './dom.ts';
import { icon } from './icons.ts';
import { snakeSvg } from './snakeSvg.ts';
import { addTooltip } from './tooltip.ts';

export type SkinPickerState = {
  unlocked: readonly SkinId[];
  equipped: SkinId;
  career: Career;
  /** Skins earned that the player has not looked at yet: they put a dot on the button. */
  unseen: SkinId[];
  equip: (id: SkinId) => void;
};

/** The popup: every skin, a lock and the unlock condition on the ones you have not earned. */
const openPicker = (s: SkinPickerState, onClose: () => void): void => {
  const back = h('div', 'skin-modal');
  const box = h('div', 'tcard skin-box');
  const close = (): void => {
    back.remove();
    onClose();
  };
  back.addEventListener('click', close);
  box.addEventListener('click', (e) => e.stopPropagation());
  box.append(h('div', 'panel-title', 'CHOOSE YOUR SNAKE'));
  const list = h('div', 'skin-list');
  let worn = s.equipped;
  for (const def of SKINS) {
    const open = s.unlocked.includes(def.id);
    const cell = h('button', `skin-item${open ? '' : ' locked'}${def.id === worn ? ' on' : ''}`);
    cell.type = 'button';
    // Every card shows its snake. A locked one is dimmed (CSS) under a lock; the worn one slithers (CSS, .on).
    const art = hn('div', 'skin-art', snakeSvg(def));
    if (!open) art.append(hn('span', 'skin-lock', icon('lock', 22)));
    const p = progressText(def, s.career);
    const note = open ? (s.unseen.includes(def.id) ? 'NEW' : '') : `${def.how}${p ? ` (${p})` : ''}`;
    cell.append(art, h('div', 'skin-name', def.name), h('div', 'skin-sig', `Signature: ${def.signature.label}`), h('div', open ? 'skin-new' : 'skin-how', note));
    cell.addEventListener('click', () => {
      if (!open) return toast(`${def.how}${p ? ` (${p})` : ''}`);
      worn = def.id;
      s.equip(def.id);
      for (const c of Array.from(list.children)) c.classList.toggle('on', c === cell);
      toast(`${def.name} equipped`, true);
    });
    list.append(cell);
  }
  box.append(list, button('Done', 'btn primary skin-done', close));
  back.append(box);
  overlay().append(back);
};

/** The small palette button for the title screen's top-left corner. */
export const skinButton = (s: SkinPickerState): HTMLElement => {
  const b = hn('button', 'skin-btn', icon('palette', 18));
  b.type = 'button';
  b.setAttribute('aria-label', 'Skins');
  addTooltip(b, () => 'Skins');
  if (s.unseen.length > 0) b.append(h('span', 'new-dot'));
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    openPicker(s, () => {
      s.unseen.length = 0;
      b.querySelector('.new-dot')?.remove();
    });
  });
  return b;
};
