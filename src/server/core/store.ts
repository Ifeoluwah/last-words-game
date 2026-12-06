import { redis } from '@devvit/web/server';
import type { Store, WriteOp } from './storeTypes.ts';

const inSeconds = (s: number): Date => new Date(Date.now() + s * 1000);

/** The only module allowed to import `redis`. */
export const devvitStore: Store = {
  get: (key) => redis.get(key),
  set: async (key, value, expireSeconds) => {
    await redis.set(key, value, expireSeconds ? { expiration: inSeconds(expireSeconds) } : undefined);
  },
  setNX: async (key, value, expireSeconds) => {
    const res = await redis.set(key, value, {
      nx: true,
      ...(expireSeconds ? { expiration: inSeconds(expireSeconds) } : {}),
    });
    return res === 'OK';
  },
  del: async (...keys) => {
    if (keys.length > 0) await redis.del(...keys);
  },
  incrBy: (key, by) => redis.incrBy(key, by),
  expire: (key, seconds) => redis.expire(key, seconds),
  hGet: (key, field) => redis.hGet(key, field),
  hGetAll: (key) => redis.hGetAll(key),
  hSet: async (key, fields) => {
    await redis.hSet(key, fields);
  },
  hIncrBy: (key, field, by) => redis.hIncrBy(key, field, by),
  zScore: (key, member) => redis.zScore(key, member),
  zAdd: async (key, member, score) => {
    await redis.zAdd(key, { member, score });
  },
  zRem: async (key, members) => {
    if (members.length > 0) await redis.zRem(key, members);
  },
  zCard: (key) => redis.zCard(key),
  zRank: (key, member) => redis.zRank(key, member),
  zTop: (key, count) => redis.zRange(key, 0, count - 1, { by: 'rank', reverse: true }),
  zBottom: (key, count) => redis.zRange(key, 0, count - 1, { by: 'rank' }),
  atomic: async (watch, ops) => {
    if (ops.length === 0) return;
    const tx = await redis.watch(...watch);
    await tx.multi();
    for (const o of ops) await queue(tx, o);
    await tx.exec();
  },
};

type Tx = Awaited<ReturnType<typeof redis.watch>>;

const queue = async (tx: Tx, o: WriteOp): Promise<void> => {
  switch (o.op) {
    case 'set':
      await tx.set(o.key, o.value);
      return;
    case 'del':
      await tx.del(...o.keys);
      return;
    case 'hSet':
      await tx.hSet(o.key, o.fields);
      return;
    case 'hDel':
      await tx.hDel(o.key, o.fields);
      return;
    case 'hIncrBy':
      await tx.hIncrBy(o.key, o.field, o.by);
      return;
    case 'zAdd':
      await tx.zAdd(o.key, { member: o.member, score: o.score });
      return;
    case 'zRem':
      await tx.zRem(o.key, o.members);
      return;
    case 'expire':
      await tx.expire(o.key, o.seconds);
      return;
  }
};
