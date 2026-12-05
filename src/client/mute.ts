const KEY = 'ss.muted';
const read = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
let muted = read();

/** The one place that knows if sound is off. Sound effects (Phase 2) must check isMuted() before playing. */
export const isMuted = (): boolean => muted;

export const setMuted = (value: boolean): void => {
  muted = value;
  try {
    window.localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // Storage can be blocked in a webview. The choice then lasts until the page closes.
  }
};
