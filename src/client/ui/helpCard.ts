import { h, hn, overlay } from './dom.ts';
import { icon } from './icons.ts';
import type { IconName } from './icons.ts';

const isTouch = (): boolean => window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

/** The controls, in the wording for this device: [the input, shown as a keycap; what it does]. */
const controls = (): readonly (readonly [string, string])[] =>
  isTouch()
    ? [
        ['Left thumb', 'steer'],
        ['Hold right side', 'boost'],
        ['LUNGE button', 'lunge'],
      ]
    : [
        ['Mouse', 'steer'],
        ['Hold click / Space', 'boost'],
        ['Right-click / Shift', 'lunge'],
      ];

/** The legend: icon, name (in its colour, see help.css) and one line. */
const LEGEND: readonly (readonly [IconName, string, string, string])[] = [
  ['orb', 'ORBS', 'eat to grow', 'orb'],
  ['magnet', 'MAGNET', 'pull nearby food to you', 'magnet'],
  ['hexagon', 'SHIELD', 'pass through snakes, bounce off walls', 'shield'],
  ['apex', 'APEX', 'slice through snakes', 'apex'],
];

/**
 * The ? card: the only place "how to play" lives. Controls first, then the legend of what is on the field, then the
 * "Play training" button. Closes with the X, by tapping outside it, or with Escape.
 */
export const openHelp = (onReplay: () => void): void => {
  const back = h('div', 'skin-modal help-modal');
  const box = h('div', 'tcard help-box');
  const close = (): void => {
    back.remove();
    window.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);
  back.addEventListener('click', close);
  box.addEventListener('click', (e) => e.stopPropagation());

  const x = hn('button', 'help-close', icon('close', 18));
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  x.addEventListener('click', close);

  const keys = h('div', 'help-controls');
  for (const [what, does] of controls()) keys.append(hn('div', 'help-row', h('span', 'help-key', what), h('span', 'help-does', does)));

  const legend = h('div', 'help-legend');
  for (const [name, label, line, cls] of LEGEND) {
    legend.append(hn('div', `help-item help-${cls}`, hn('span', 'help-icon', icon(name, 16)), h('span', 'help-name', label), h('span', 'help-line', line)));
  }

  const play = hn('button', 'btn help-replay', icon('play', 14), 'Play training');
  play.type = 'button';
  play.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
    onReplay();
  });
  // The title and the X share the top row.
  const head = hn('div', 'help-head', h('div', 'panel-title', 'HOW TO PLAY'), x);
  box.append(head, keys, h('div', 'help-divider'), h('div', 'panel-title help-sub', 'ON THE FIELD'), legend, play);
  back.append(box);
  overlay().append(back);
};
