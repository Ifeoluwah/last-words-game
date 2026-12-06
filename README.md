# Viper Rush

A daily snake arena on Reddit (Devvit Web + Phaser). Eat orbs, boost, lunge, and bite other snakes' glowing tails to snip them.
Rounds last 3 minutes with 16 snakes: you, bots, and ghost snakes that replay other Redditors' best runs of the day.
Each UTC day has one arena rule (Tail Frenzy, Turbo Day, Feast Day, Lights Out, Big Hot Zones), one mission and a leaderboard.
You get 3 lives per round. Die and you become a fast ghost for 4 seconds: grab 40% of your own death orbs to come back
and keep the life.

![title screen](docs/media/splash.png)

## Run it
```
npm install
npm run check      # types, lint, unit tests
npm run dev        # devvit playtest on your test subreddit (dev.subreddit in devvit.json)
npm run deploy     # check + devvit upload
```
`npm run launch` publishes for review. Do not run it until you mean it.
The app is registered as `viper-rush` (`name` in `devvit.json`) and installed on r/ViperRush. Playtest:
`https://www.reddit.com/r/ViperRush/?playtest=viper-rush`. To install elsewhere: `npx devvit install <subreddit> viper-rush`.
Redis data belongs to one installation, so a new app or a new subreddit starts with an empty board.

Local run without Reddit: `npm run build`, then `node --experimental-strip-types tools/harness.mjs 5290` and open
`http://localhost:5290/game.html?as=alice`. Handy URL flags: `?mod=lights-out` (force a daily rule), `?round=30`
(short round), `?die=3&dies=3` (force deaths), `?perf=1` (frame timings). `SEEDRUNS=6` on the harness adds fake ghost runs.
Headless checks live in `tools/smoke-*.mjs` (`npm i --no-save puppeteer-core`).

## Layout
- `src/client` Phaser scene, DOM overlays (title, results, pause, kill feed), controls. No storage access.
- `src/server` Hono routes, Redis (only `core/store.ts` imports it), validation, scheduler, menu actions.
- `src/shared` types, the fixed 60 Hz snake sim (`snake/`), daily rules (`daily.ts`), missions, theme, UTC day helper.
- Rules for contributors: `.kiro/steering/`. Decisions: `DECISIONS.md` and `docs/DECISIONS.md`.

## Tuning
- Feel and forgiveness numbers (collisions, spawn protection, ghost reclaim, snip, lives, pause): `src/shared/snake/tuning.ts`.
- Speeds, sizes, round length: `src/shared/snake/constants.ts`.
- Daily rules: `src/shared/daily.ts`. Missions: `src/shared/mission.ts`.
- Colours: `src/shared/theme.ts` only.

## Moderation
Mod menu actions are in `devvit.json`. The scheduler creates the daily post at 00:05 UTC, once per day, titled
"Viper Rush - Day N: {modifier}".

See `docs/ROADMAP.md` for what is not built.
