import { CAUSES } from '../../shared/types.ts';
import type { EchoPoint, Grave, StoredGrave } from '../../shared/types.ts';
import { parseCause } from '../../shared/validate.ts';

export const toHash = (g: StoredGrave): Record<string, string> => ({
  id: g.id,
  userId: g.userId,
  username: g.username,
  x: String(g.x),
  y: String(g.y),
  text: g.text,
  score: String(g.score),
  createdAt: String(g.createdAt),
  cause: g.cause,
  ...(g.echo ? { echo: JSON.stringify(g.echo) } : {}),
});

const parseStoredEcho = (raw: string | undefined): EchoPoint[] | undefined => {
  if (!raw) return undefined;
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return undefined;
    const out: EchoPoint[] = [];
    for (const p of v) {
      if (Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number') out.push([p[0], p[1]]);
    }
    return out.length > 0 ? out : undefined;
  } catch {
    return undefined;
  }
};

export const fromHash = (h: Record<string, string>): StoredGrave | null => {
  const { id, userId, username, text } = h;
  const cause = parseCause(h.cause) ?? CAUSES[4];
  if (!id || !userId || !username || !text) return null;
  const x = Number(h.x);
  const y = Number(h.y);
  const score = Number(h.score ?? 0);
  const createdAt = Number(h.createdAt);
  if (![x, y, score, createdAt].every(Number.isFinite)) return null;
  const echo = parseStoredEcho(h.echo);
  return { id, userId, username, x, y, text, score, createdAt, cause, ...(echo ? { echo } : {}) };
};

export const toPublic = (g: StoredGrave): Grave => {
  const { userId: _userId, ...rest } = g;
  return rest;
};
