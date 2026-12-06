const KEY = 'vr.tutorial';
/** The browser's own memory of the tutorial: the fallback when the server cannot say (offline, logged out). */
export const tutorialSeenLocally = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const rememberTutorialLocally = (): void => {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    // Private mode: the server flag still counts.
  }
};
