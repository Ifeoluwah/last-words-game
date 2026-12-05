const KEY = 'ss.muted';
const read = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
let muted = read();

/** The one place that knows if sound is off. The sound engine and both mute buttons read it. */
export const isMuted = (): boolean => muted;

const listeners: ((muted: boolean) => void)[] = [];

/** Be told whenever sound is switched on or off (the speaker button and the pause menu both change it). */
export const onMuteChange = (fn: (muted: boolean) => void): void => {
  listeners.push(fn);
};

export const setMuted = (value: boolean): void => {
  muted = value;
  for (const fn of listeners) fn(value);
  try {
    window.localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // Storage can be blocked in a webview. The choice then lasts until the page closes.
  }
};
