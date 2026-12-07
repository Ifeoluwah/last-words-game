/** Tiny DOM builder. Text always goes through textContent, never innerHTML. */
export const h = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
};

/** Like `h`, with child nodes or text strings (icons next to words). */
export const hn = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...kids: (string | Node)[]): HTMLElementTagNameMap[K] => {
  const el = h(tag, className);
  el.append(...kids);
  return el;
};
export const overlay = (): HTMLElement => {
  const el = document.getElementById('overlay');
  if (!el) throw new Error('#overlay missing');
  return el;
};

export const button = (label: string, className: string, onClick: () => void): HTMLButtonElement => {
  const b = h('button', className, label);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
};

let toastTimer: number | undefined;
export const toast = (text: string, good = false, extra = ''): void => {
  overlay().querySelector('.toast')?.remove();
  const t = h('div', `${good ? 'toast good' : 'toast'}${extra ? ` ${extra}` : ''}`, text);
  overlay().append(t);
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), 2600);
};
