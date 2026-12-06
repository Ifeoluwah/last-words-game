/* global __BUILD_ID__, __PLAYTEST__ */
/** Which commit and what time this build was made, like "bce765a at 19:48". Shown on the title screen in playtest builds only. */
export const BUILD_STAMP: string | null = typeof __PLAYTEST__ === 'boolean' && __PLAYTEST__ ? __BUILD_ID__ : null;
