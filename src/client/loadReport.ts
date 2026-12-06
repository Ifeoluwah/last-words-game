/** Sprites that did not load and were drawn by the built-in art instead (see the Preloader). Empty when all is well. */
const missing: string[] = [];

export const noteMissing = (key: string): void => {
  if (!missing.includes(key)) missing.push(key);
};

export const missingSprites = (): readonly string[] => missing;