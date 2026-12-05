# Design: Last Words

## Layout (follows the Devvit Phaser template)
```
src/shared/            types.ts day.ts ranking.ts text.ts validate.ts presets.ts modifiers.ts
                       levels/*.json + levels/index.ts, sim/ (fixed-step physics, pure)
src/server/            index.ts routes/{api,menu,scheduler,triggers}.ts
                       core/{store,keys,moderation,graves,votes,stats,days,ratelimit,retention,post,identity}.ts
src/client/            api.ts game.ts splash.ts scenes/{Boot,Preloader,Splash,Game,Clear}.ts
                       player.ts hazards.ts graves.ts touchControls.ts ui/{deathPanel,graveCard,...}.ts
docs/                  DECISIONS.md ROADMAP.md TESTING.md
```
Tests are `src/server/**/*.test.ts` run with `node --test` (template runner). They also cover shared code.

## Data flow
Client → `src/client/api.ts` (only `fetch` caller) → Hono `/api/*` → `core/*` → `Store` interface → Devvit `redis`.
Server derives `userId`, `username`, `postId` from `context`; the day comes from `postday:{postId}` (fallback: today).

## Store abstraction
`Store` exposes the subset of Redis commands we allow (get/set/del/expire, hash get/set/getAll/del/incrBy,
zAdd/zRem/zScore/zCard/zRangeTop, `atomic(watch, ops)`). `devvitStore` wraps `redis`; `memoryStore` backs unit tests.
`atomic` takes a list of write ops and runs them in one `watch → multi → exec` transaction.

## Redis keys (all per-day keys expire after 14 days)
`grave:{day}:{id}` hash, `graves:{day}` zset, `usergrave:{day}` hash, `votes:{id}` hash, `stats:{day}` hash,
`post:{day}`, `postday:{postId}`, `config:launchDay`, `ratelimit:{uid}:{action}:{minute}`,
`lastgrave:{uid}`, `streak:{uid}` hash, `commented:{day}` hash.
Rank score = `createdAtSec + net * 3600`. Auto-hide at net <= -10 (filtered on read; hash kept for mods).

## Endpoints
`GET /api/init`, `GET /api/splash` (light, for the inline preview), `POST /api/death`, `POST /api/clear`,
`POST /api/vote`, `POST /api/comment` (eulogy), `GET /api/gate` (poll deaths and gate state).
Internal: `/internal/scheduler/daily-post`, `/internal/menu/{create-post,remove-grave,wipe-day,force-modifier}`,
`/internal/form/*`, `/internal/triggers/on-app-install`.

## Client
- Phaser canvas (960x540 logical, `Scale.FIT`, centred) draws the world. DOM overlays handle everything needing text
  input, taps or multi-touch: death panel, grave card, touch controls.
- `shared/sim`: AABB physics at 60 Hz; moving platforms are pure functions of tick, so they are deterministic.
- Graves: textures generated once per cause; one `Image` per visible grave, no per-grave update. Proximity and
  bucketing computed on add or vote change, never per frame.
- Death: hit-stop 60 ms, 12 pixel particles, 120 ms shake, panel opens; skip respawns in a single frame.

## Fun layer hooks
Cause skin, chips, badges, vote reactions (realtime channel `votes_{postId}`), return hook (`lastgrave`, `streak`),
gate (`gate` in level JSON, `gateOpen` from server), modifiers (shared `modifierForDay`), echoes (ring buffer → `echo`),
eulogy comment (`runAs: 'USER'`, `permissions.reddit.asUser`), heatmap (canvas in inline splash and Splash scene).

## Risks
Playtest-only behaviours: user-action comments act as the app owner until the app is approved; Redis storage cap is
100 MB unpublished. Level beatability is verified by a bot-search test over the shared sim.
