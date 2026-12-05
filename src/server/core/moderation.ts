import { sanitizeText } from '../../shared/text.ts';

/**
 * Moderation lists. Extend here only.
 * - HARD_WORDS: matched as substrings after normalising leetspeak and removing separators.
 * - WORD_BOUNDARY_WORDS: short words matched only as whole words (avoids false hits inside normal words).
 */
const HARD_WORDS = [
  'nigger',
  'nigga',
  'faggot',
  'tranny',
  'kike',
  'chink',
  'wetback',
  'towelhead',
  'killyourself',
  'killurself',
  'heilhitler',
  'whitepower',
  'gasthejews',
  'rapeher',
  'rapehim',
];
const WORD_BOUNDARY_WORDS = ['fag', 'spic', 'gook', 'coon', 'kys', 'retard', 'retarded', 'beaner', 'dyke'];

const URL_RE = /(https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|gg|ly|me|tv|co|xyz|ru|cn|app|dev|link|to)\b)/i;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}|\bat\s+\w+\s+dot\s+\w+/i;
const MENTION_RE = /(^|[^a-z0-9])\/?(u|r)\/[a-z0-9_-]+/i;
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };

const hasPhone = (t: string): boolean => (t.match(/\d/g)?.length ?? 0) >= 7;

const normalise = (t: string): string =>
  t
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] ?? c);

export type ModerationResult = { ok: true; text: string } | { ok: false; reason: string };

/** Returns a rejection reason, or null when the (already sanitised) text is acceptable. */
export const blockReason = (text: string): string | null => {
  if (URL_RE.test(text)) return 'No links, please.';
  if (EMAIL_RE.test(text)) return 'No contact details, please.';
  if (hasPhone(text)) return 'No contact details, please.';
  if (MENTION_RE.test(text)) return 'No mentions, please.';
  const n = normalise(text);
  const squashed = n.replace(/[^a-z]/g, '');
  if (HARD_WORDS.some((w) => squashed.includes(w))) return 'Keep it friendly.';
  const joined = n.replace(/\b[a-z](?: [a-z])+\b/g, (m) => m.replace(/ /g, ''));
  const words = joined.split(/[^a-z]+/);
  if (WORD_BOUNDARY_WORDS.some((w) => words.includes(w))) return 'Keep it friendly.';
  return null;
};

/** Sanitise then moderate user-supplied last words. */
export const moderateText = (raw: unknown): ModerationResult => {
  const text = sanitizeText(raw);
  if (!text) return { ok: false, reason: 'Say something first.' };
  const reason = blockReason(text);
  return reason ? { ok: false, reason } : { ok: true, text };
};
