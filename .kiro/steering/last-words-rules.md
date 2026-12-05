---
inclusion: always
---

# Last Words project rules

- Folder separation: `src/client` (Phaser, DOM, input, rendering; no storage), `src/server` (routes, Redis, validation, moderation), `src/shared` (types and pure logic used by both).
- No Redis calls outside `src/server/`. Inside it, only `core/store.ts` touches `redis`; everything else uses the `Store` interface.
- All shared types live in `src/shared/`. Client and server import API types from there. Client network calls only go through `src/client/api.ts`.
- Levels are data (JSON in `src/shared/levels/`), validated by one schema function. No hardcoded level coordinates in scene code.
- Redis: never use sets (`SADD`), lists (`LPUSH`), `KEYS`, Lua or pipelining. Use hashes and sorted sets. Expire every per-day key (~14 days).
- Every server input is validated at the route boundary. Never trust a user id from the client; read it from Devvit `context`.
- All day math uses UTC through `src/shared/day.ts`. Never call `new Date().getDay()` or local-time methods elsewhere.
- Keep files under ~200 lines; split when larger.
- TypeScript strict. No `any` without a comment. No type casts (`as`); use type guards or parse functions. Prefer `type` aliases and named exports.
- Relative imports use the `.ts` extension so `node --test` can run unit tests.
- Devvit Web only. Do not use `@devvit/public-api` or Blocks.
- Every new menu item or scheduler task needs its `devvit.json` entry.
