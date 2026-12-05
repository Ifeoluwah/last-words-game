# Last Words

A daily one-screen pixel platformer on Reddit (Devvit Web + Phaser). When you die you can leave a 40-character
gravestone where you fell. Everyone after you sees the graves, votes on them, and decides who to trust. Some advice
is true, some is a lie. A new level and a fresh graveyard every UTC day.

![splash](docs/media/splash.png)

![death, grave, respawn](docs/media/gameplay.gif)

## Run it
```
npm install
npm run check      # types, lint, unit tests (includes a bot that proves every level is beatable)
npm run dev        # devvit playtest on your test subreddit (set "dev.subreddit" in devvit.json or DEVVIT_SUBREDDIT)
npm run deploy     # check + devvit upload
```
`npm run launch` publishes for review. Do not run it until you mean it.

Local run without Reddit: see `docs/TESTING.md` (`tools/harness.mjs` serves the build with the real server logic on an in-memory store).

## Layout
- `src/client` Phaser scenes, DOM overlays (death panel, grave card, touch controls). No storage access.
- `src/server` Hono routes, Redis (only `core/store.ts` imports it), validation, moderation, scheduler, menu actions.
- `src/shared` types, UTC day helper, ranking, text sanitiser, levels (JSON), the fixed-step physics sim, theme.
- Specs: `.kiro/specs/last-words/`. Rules: `.kiro/steering/`. Decisions: `docs/DECISIONS.md`.

## Add a level
1. Copy `src/shared/levels/level-001.json` to `level-005.json` and edit it. Pieces: `platforms`, `spikes`, `fakeSpikes`,
   `movingPlatforms`, `fakeDoors`, `goal`, optional `gate` and `chips`. `width`/`height` can be any size; tall levels suit phones.
2. Import it in `src/shared/levels/index.ts` and add it to `LEVELS`.
3. `npm run test:unit`. The bot must find a clear between 8 and 45 seconds.

Day 1 is the first day the app ran (`config:launchDay`); day N plays `LEVELS[(N-1) % LEVELS.length]`.

## Reskin
- Colours: `src/shared/theme.ts` only. Code and CSS refer to colour names.
- Sprites: `src/client/assets.ts` is the manifest (key to file). Replace the PNGs in `public/assets/sprites/` or edit the paths.
  `tools/export-art.mjs` regenerates the stock PNGs from code.

## Moderation
- Text is cleaned (HTML, control characters, whitespace, 40 chars) and checked against `src/server/core/moderation.ts`
  (slurs, links, emails, phone numbers, `u/` and `r/` mentions). Extend the lists there.
- Graves at net score -10 or lower are hidden. Per-user limits: 10 graves and 30 votes per minute.
- Mod menu (post): remove a grave by id (shown as a tiny `#id` on its card), wipe the post's day, seed test graves.
  Mod menu (subreddit): create today's post. The scheduler creates it daily at 00:05 UTC, once per day.
- "Post my run" comments are only posted when the player taps the button, as the user, once per day.

See `docs/ROADMAP.md` for what is not built and `docs/TESTING.md` for the manual checklist.
