import { DEFAULT_MODE, parseMode } from '../shared/mode.ts';
import type { GameMode } from '../shared/mode.ts';

const KEY = 'vr.mode';

const read = (): GameMode => {
  try {
    return parseMode(window.localStorage.getItem(KEY)) ?? DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
};

let current: GameMode = read();

/** The mode picked on the title screen: Team War for new players, then whatever was used last. */
export const getMode = (): GameMode => current;

export const setMode = (mode: GameMode): void => {
  current = mode;
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    // Storage can be blocked in a webview. The choice then lasts until the page closes.
  }
};
