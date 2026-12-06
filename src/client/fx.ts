/** Touch screens and small windows get the cheaper arena effects (see FX in theme.ts). Decided once at load. */
export const MOBILE_FX: boolean = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 700;
