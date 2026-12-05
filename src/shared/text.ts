import { MAX_TEXT } from './types.ts';

const TAGS = /<[^>]*>?/g;
// C0/C1 controls, zero-width and bidi override characters.
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

/**
 * Clean user text: strip HTML and control characters, collapse whitespace, trim, cap length.
 * Returns null when nothing is left. Not a moderation check; see server moderation.
 */
export const sanitizeText = (input: unknown): string | null => {
  if (typeof input !== 'string') return null;
  const stripped = input
    .normalize('NFC')
    .replace(TAGS, ' ')
    .replace(/[<>]/g, '')
    .replace(INVISIBLE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const capped = Array.from(stripped).slice(0, MAX_TEXT).join('').trim();
  return capped.length > 0 ? capped : null;
};
