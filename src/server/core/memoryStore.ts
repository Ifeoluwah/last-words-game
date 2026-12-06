import type { Store, WriteOp, ZEntry } from './storeTypes.ts';

/** In-memory Store for unit tests. Mirrors the commands Devvit Redis supports. */
export type MemoryStore = Store & { dump(): Record<string, unknown>; expiries: Map<string, number> };

export const createMemoryStore = (): MemoryStore => {
  const strings = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const expiries = new Map<string, number>();

  const exists = (k: string): boolean => strings.has(k) || hashes.has(k) || zsets.has(k);
  const remove = (k: string): void => {
    strings.delete(k);
    hashes.delete(k);
    zsets.delete(k);
    expiries.delete(k);
  };
  const hash = (k: string): Map<string, string> => {
    let h = hashes.get(k);
    if (!h) hashes.set(k, (h = new Map()));
    return h;
  };
  const zset = (k: string): Map<string, number> => {
    let z = zsets.get(k);
    if (!z) zsets.set(k, (z = new Map()));
    return z;
  };
  const sorted = (k: string): ZEntry[] =>
    [...(zsets.get(k) ?? new Map<string, number>())]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => a.score - b.score || a.member.localeCompare(b.member));

  const apply = (o: WriteOp): void => {
    switch (o.op) {
      case 'set':
        strings.set(o.key, o.value);
        return;
      case 'del':
        o.keys.forEach(remove);
        return;
      case 'hSet':
        for (const [f, v] of Object.entries(o.fields)) hash(o.key).set(f, v);
        return;
      case 'hDel': {
        const h = hashes.get(o.key);
        o.fields.forEach((f) => h?.delete(f));
        if (h && h.size === 0) remove(o.key);
        return;
      }
      case 'hIncrBy':
        hash(o.key).set(o.field, String(Number(hash(o.key).get(o.field) ?? 0) + o.by));
        return;
      case 'zAdd':
        zset(o.key).set(o.member, o.score);
        return;
      case 'zRem': {
        const z = zsets.get(o.key);
        o.members.forEach((m) => z?.delete(m));
        if (z && z.size === 0) remove(o.key);
        return;
      }
      case 'expire':
        if (exists(o.key)) expiries.set(o.key, o.seconds);
        return;
    }
  };

  return {
    expiries,
    get: async (k) => strings.get(k),
    set: async (k, v, ttl) => {
      apply({ op: 'set', key: k, value: v });
      if (ttl) expiries.set(k, ttl);
    },
    setNX: async (k, v, ttl) => {
      if (exists(k)) return false;
      apply({ op: 'set', key: k, value: v });
      if (ttl) expiries.set(k, ttl);
      return true;
    },
    del: async (...keys) => keys.forEach(remove),
    incrBy: async (k, by) => {
      const n = Number(strings.get(k) ?? 0) + by;
      strings.set(k, String(n));
      return n;
    },
    expire: async (k, s) => apply({ op: 'expire', key: k, seconds: s }),
    hGet: async (k, f) => hashes.get(k)?.get(f),
    hGetAll: async (k) => Object.fromEntries(hashes.get(k) ?? []),
    hSet: async (k, fields) => apply({ op: 'hSet', key: k, fields }),
    hIncrBy: async (k, f, by) => {
      apply({ op: 'hIncrBy', key: k, field: f, by });
      return Number(hash(k).get(f));
    },
    zScore: async (k, m) => zsets.get(k)?.get(m),
    zAdd: async (k, m, s) => apply({ op: 'zAdd', key: k, member: m, score: s }),
    zRem: async (k, ms) => apply({ op: 'zRem', key: k, members: ms }),
    zCard: async (k) => zsets.get(k)?.size ?? 0,
    zRank: async (k, m) => {
      const i = sorted(k).findIndex((e) => e.member === m);
      return i < 0 ? undefined : i;
    },
    zTop: async (k, n) => sorted(k).reverse().slice(0, n),
    zBottom: async (k, n) => sorted(k).slice(0, n),
    atomic: async (_watch, ops) => ops.forEach(apply),
    dump: () => ({
      strings: Object.fromEntries(strings),
      hashes: Object.fromEntries([...hashes].map(([k, v]) => [k, Object.fromEntries(v)])),
      zsets: Object.fromEntries([...zsets].map(([k, v]) => [k, Object.fromEntries(v)])),
    }),
  };
};
