import { touch } from './input.ts';

export const isTouchDevice = (): boolean =>
  window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/** Capture can throw if the pointer already ended; the controls still work without it. */
const safeCapture = (el: HTMLElement, id: number): void => {
  try {
    el.setPointerCapture(id);
  } catch {
    // ignore
  }
};

const div = (cls: string, text = ''): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = cls;
  d.textContent = text;
  return d;
};

/** Build on-screen Left/Right/Jump controls. Shown only on touch devices. */
export const installTouchControls = (root: HTMLElement): void => {
  if (!isTouchDevice()) return;
  document.body.classList.add('touch');

  const pad = div('pad');
  const left = div('pad-btn', '◀');
  const right = div('pad-btn', '▶');
  pad.append(left, right);
  const dash = div('dash-btn', 'DASH');
  const jump = div('jump-btn', 'JUMP');
  const actions = div('actions');
  actions.append(dash, jump);
  root.append(pad, actions);

  const setDir = (x: number | null): void => {
    if (x === null) {
      touch.left = false;
      touch.right = false;
      left.classList.remove('on');
      right.classList.remove('on');
      return;
    }
    const r = pad.getBoundingClientRect();
    const isLeft = x < r.left + r.width / 2;
    touch.left = isLeft;
    touch.right = !isLeft;
    left.classList.toggle('on', isLeft);
    right.classList.toggle('on', !isLeft);
  };
  pad.addEventListener('pointerdown', (e) => {
    safeCapture(pad, e.pointerId);
    setDir(e.clientX);
    e.preventDefault();
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.buttons > 0 || pad.hasPointerCapture(e.pointerId)) setDir(e.clientX);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    pad.addEventListener(ev, () => setDir(null));
  }

  /** A button that is "down" while a finger is on it. */
  const holdButton = (el: HTMLElement, set: (v: boolean) => void): void => {
    el.addEventListener('pointerdown', (e) => {
      safeCapture(el, e.pointerId);
      set(true);
      el.classList.add('on');
      e.preventDefault();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      el.addEventListener(ev, () => {
        set(false);
        el.classList.remove('on');
      });
    }
  };
  holdButton(jump, (v) => (touch.jump = v));
  holdButton(dash, (v) => (touch.dash = v));

  // Long-press must not open a context menu or select text.
  root.addEventListener('contextmenu', (e) => e.preventDefault());
};
