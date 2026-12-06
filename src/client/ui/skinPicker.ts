import * as Phaser from 'phaser';
import { SKINS, progressText } from '../../shared/skins.ts';
import type { Career, SkinId } from '../../shared/skins.ts';
import { button, h, hn, overlay, toast } from './dom.ts';
import { icon } from './icons.ts';
import { skinSwatch } from './splashExtras.ts';
import { SkinPreviewBoard } from './skinPreview.ts';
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
const openPicker = (s: SkinPickerState, scene: Phaser.Scene, onClose: () => void): void => {
  const back = h('div', 'skin-modal');
  const box = h('div', 'tcard skin-box');
  // Extra cameras on the scene that is already running, not a second Phaser.Game (a phone's WebGL context limit
  // would not survive one): one card's live snake per camera, each a window cut out over its own art slot.
  const board = new SkinPreviewBoard(scene);
  const onUpdate = (_time: number, delta: number): void => board.update(delta);
  scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
  const close = (): void => {
    back.remove();
    board.destroy();
    scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    window.removeEventListener('resize', replace);
    onClose();
  };
  back.addEventListener('click', close);
  box.addEventListener('click', (e) => e.stopPropagation());
  box.append(h('div', 'panel-title', 'CHOOSE YOUR SNAKE'));
  const list = h('div', 'skin-list');
  let worn = s.equipped;
  const artSlots = new Map<SkinId, HTMLElement>();
  // Cameras read the canvas's own screen rect, so every card's window is placed relative to that, not the DOM card.
  const canvasRect = (): DOMRect => scene.game.canvas.getBoundingClientRect();
  const replace = (): void => {
    const c = canvasRect();
    for (const [id, art] of artSlots) {
      const r = art.getBoundingClientRect();
      board.place(id, r.left - c.left, r.top - c.top, r.width, r.height);
    }
  };
  const setActivePreview = (activeId: SkinId | null): void => {
    for (const id of artSlots.keys()) board.setActive(id, id === activeId);
  };
  for (const def of SKINS) {
    const open = s.unlocked.includes(def.id);
    const cell = h('button', `skin-item${open ? '' : ' locked'}${def.id === worn ? ' on' : ''}`);
    cell.type = 'button';
    const art = h('div', 'skin-art');
    if (open) {
      // A transparent slot: its screen position tells the board where to put this card's camera window.
      board.add(def);
      artSlots.set(def.id, art);
      cell.addEventListener('pointerenter', () => setActivePreview(def.id));
      cell.addEventListener('pointerleave', () => setActivePreview(worn));
    } else {
      // Locked: a dark silhouette (the flat swatch, dimmed) with a lock icon over it. No live preview to earn first.
      art.append(skinSwatch(def, 72));
      art.append(hn('span', 'skin-lock', icon('lock', 22)));
    }
    const p = progressText(def, s.career);
    const note = open ? (s.unseen.includes(def.id) ? 'NEW' : '') : `${def.how}${p ? ` (${p})` : ''}`;
    cell.append(art, h('div', 'skin-name', def.name), h('div', open ? 'skin-new' : 'skin-how', note));
    cell.addEventListener('click', () => {
      if (!open) return toast(`${def.how}${p ? ` (${p})` : ''}`);
      worn = def.id;
      s.equip(def.id);
      for (const c of Array.from(list.children)) c.classList.toggle('on', c === cell);
      setActivePreview(worn);
      toast(`${def.name} equipped`, true);
    });
    list.append(cell);
  }
  box.append(list, button('Done', 'btn primary skin-done', close));
  back.append(box);
  overlay().append(back);
  setActivePreview(worn);
  // Lay the camera windows out once the cards are actually in the document and sized, then keep them lined up.
  requestAnimationFrame(replace);
  window.addEventListener('resize', replace);
  back.addEventListener('transitionend', replace);
};

/** The small palette button for the title screen's top-left corner. */
export const skinButton = (s: SkinPickerState, scene: Phaser.Scene): HTMLElement => {
  const b = hn('button', 'skin-btn', icon('palette', 18));
  b.type = 'button';
  b.setAttribute('aria-label', 'Skins');
  addTooltip(b, () => 'Skins');
  if (s.unseen.length > 0) b.append(h('span', 'new-dot'));
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    openPicker(s, scene, () => {
      s.unseen.length = 0;
      b.querySelector('.new-dot')?.remove();
    });
  });
  return b;
};
