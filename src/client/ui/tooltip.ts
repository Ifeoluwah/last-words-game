import { h, overlay } from './dom.ts';

/** How long a finger must rest on a button before the tip shows, and how long that tip then stays. */
const LONG_PRESS_MS = 450;
const TOUCH_SHOW_MS = 2000;
/** A finger that drifts further than this is scrolling or dragging, not pressing. */
const DRIFT_PX = 10;
/** Gap between the button and its tip. */
const GAP = 6;

let tip: HTMLElement | null = null;
let owner: HTMLElement | null = null;
let hideTimer = 0;
let watch = 0;

const tipEl = (): HTMLElement => {
  if (!tip || !tip.isConnected) {
    tip = h('div', 'tip');
    tip.setAttribute('role', 'tooltip');
    overlay().append(tip);
  }
  return tip;
};

export const hideTip = (target?: HTMLElement): void => {
  if (target && owner !== target) return;
  window.clearTimeout(hideTimer);
  window.cancelAnimationFrame(watch);
  tip?.classList.remove('on');
  owner = null;
};

/** The button can disappear under a visible tip (the title screen is replaced); take the tip down with it. */
const keepWatching = (): void => {
  watch = window.requestAnimationFrame(() => {
    if (owner && !owner.isConnected) hideTip();
    else if (owner) keepWatching();
  });
};

const showTip = (target: HTMLElement, text: string, forMs = 0): void => {
  const t = tipEl();
  window.clearTimeout(hideTimer);
  t.textContent = text;
  t.classList.add('on');
  owner = target;
  // Centred under the button, kept inside the screen.
  const r = target.getBoundingClientRect();
  const o = overlay().getBoundingClientRect();
  const left = r.left + r.width / 2 - t.offsetWidth / 2 - o.left;
  t.style.left = `${Math.max(6, Math.min(o.width - t.offsetWidth - 6, left))}px`;
  t.style.top = `${r.bottom - o.top + GAP}px`;
  window.cancelAnimationFrame(watch);
  keepWatching();
  if (forMs > 0) hideTimer = window.setTimeout(() => hideTip(target), forMs);
};

/**
 * A small frosted label under a round button. It shows on mouse hover and on keyboard focus. On a touchscreen a normal
 * tap just does the button's job; holding a finger on it for a moment shows the label for about two seconds (and that
 * press does not also trigger the button). `text` is read each time, so it can follow the button's state.
 * Returns a function that re-reads the text while the tip is showing.
 */
export const addTooltip = (el: HTMLElement, text: () => string): (() => void) => {
  el.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') showTip(el, text());
  });
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hideTip(el);
  });
  // Plain mouse events as well, for a browser or webview that does not deliver pointer events for hover. A real mouse only:
  // a tap on a touchscreen also makes the browser fire mouse events, and those must not show the tip.
  let touching = false;
  const mouseLike = (): boolean => !touching;
  el.addEventListener('mouseenter', () => {
    if (mouseLike()) showTip(el, text());
  });
  el.addEventListener('mouseleave', () => {
    if (mouseLike()) hideTip(el);
  });
  el.addEventListener('focus', () => {
    if (el.matches(':focus-visible')) showTip(el, text());
  });
  el.addEventListener('blur', () => hideTip(el));
  let timer = 0;
  let swallow = false;
  let startX = 0;
  let startY = 0;
  const cancel = (): void => window.clearTimeout(timer);
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touching = true;
    startX = e.clientX;
    startY = e.clientY;
    cancel();
    timer = window.setTimeout(() => {
      swallow = true;
      showTip(el, text(), TOUCH_SHOW_MS);
    }, LONG_PRESS_MS);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && Math.hypot(e.clientX - startX, e.clientY - startY) > DRIFT_PX) cancel();
  });
  el.addEventListener('pointerup', () => {
    cancel();
    window.setTimeout(() => (touching = false), 800);
    // The click that follows a long press is not a tap: drop it. If no click comes, forget it soon, so the next tap works.
    if (swallow) window.setTimeout(() => (swallow = false), 350);
  });
  el.addEventListener('pointercancel', () => {
    cancel();
    window.setTimeout(() => (touching = false), 800);
  });
  // The phone's own long-press menu would cover the tip.
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener(
    'click',
    (e) => {
      if (!swallow) return;
      swallow = false;
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true,
  );
  return () => {
    if (owner === el) showTip(el, text(), 0);
  };
};
