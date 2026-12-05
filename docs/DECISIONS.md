# Decisions

One line each: decision, then the reason.

- App slug stays `last-words-game` for now (see "Rename: Viper Rush" in the root DECISIONS.md). The slug is the app account name and the CLI is already set up for it. Everything players see says Viper Rush.
- Tests use the template's `node --test` runner, not Vitest. Template CI already runs `test:unit`; avoids a new dependency. Relative imports use `.ts` (enabled with `rewriteRelativeImportExtensions`).
- Added `npm run check` (types + lint + unit tests). Template had none. `deploy` now runs it before `devvit upload`.
- Template uses Phaser 4.2.1, Node >= 24, Vite 8, Hono. Prompt said Node 22; template wins.
- `devvit.json` needed `permissions` (redis, realtime, reddit asUser SUBMIT_COMMENT). Template had none.
- Scheduler uses `scheduler.tasks` with a cron string in `devvit.json`, as the current docs describe.
- Physics sim lives in `src/shared/sim` (pure, no Phaser) so server-side unit tests can prove levels are beatable. `player.ts`/`hazards.ts` in the client are thin views over it.
- Touch controls, death panel and grave card are DOM overlays on top of the canvas. Mobile text input and reliable multi-touch need DOM.
- Phaser `Scale.FIT` with a fixed 960x540 world, centred. In portrait the free band under the canvas holds the touch controls.
- Inline `splash.html` stays plain HTML (fast, no Phaser) and fetches `/api/splash`. The Phaser `Splash` scene serves the expanded view.
- Day for a post comes from `postday:{postId}` in Redis (fallback: today). Post data was skipped to keep one source of truth.
- Redis reads happen before the transaction; `watch` guards the keys that matter (votes, user grave). Reads inside a transaction are not used because `exec` results are untyped.
- Colours: one palette in src/shared/theme.ts; CSS reads it as --c-* variables (	hemeCss.ts). Code uses names, never hex.
- Sprites: manifest in src/client/assets.ts (key -> file). PNGs live in public/assets/sprites/ and are exported from the code-drawn art with 	ools/export-art.mjs; rtgen.ts is only loaded in that tool mode.
- Splash uses a DOM keydown listener; Phaser's keyboard plugin did not fire in headless Chrome.
- No pixel font file: none supplied and binary downloads are not possible from here; UI uses the system monospace stack. Logged in ROADMAP.
- Day 1 plays level 0 ((dayNumber-1) % levels), not dayNumber % levels as the prompt says, so the first post shows the first level.
- Four levels ship (fake door, fake spikes, lift that drops you, gate). Level 2 is 540x960 portrait because wide levels shrink to ~0.4x on a phone; the canvas resizes per level (scale.setGameSize) and menu scenes reset to 960x540.
- Level checks use a bot (beam search over the shared sim) instead of hand-made replays. Bot clears are 8 to 18 s; a human is about 2x. The prompt's 30-45 s is not met yet; logged in ROADMAP.
- Gate threshold is 100 deaths (level 4) so a small test subreddit can open it.
- Echoes play at 1/5 speed so the 0.25 s path is readable.
- 'Skip' on the death panel ignores keys for 350 ms so a held jump key does not skip it by accident.
- Realtime vote events are best effort; failure to connect is logged and ignored.
- deploy runs check first, which includes the slow bot tests (~30 s).
- Scheduler runs 5 0 * * * (00:05 UTC). onAppInstall also creates today's post (same duplicate guard).
- Seed action refuses to run unless the subreddit is the dev subreddit, r/ViperRush (checked server-side). Menu items cannot be hidden per build, so the guard is at runtime.
- Starter graves are virtual: added to /api/init from src/shared/levels/starters/level-00N.json, never stored, author u/last-words-game, not votable, official: true.

## Chase-climber redesign (v2)
- Tag v1-calm-platformer keeps the calm platformer. The four one-screen levels were removed in v2; get them back from the tag.
- View is portrait 540x960 for every scene. The tower scrolls inside it. Camera keeps the player 60% down the screen.
- Movement (shared sim, 60 Hz): run 200 px/s with instant turns, jump rises ~105 px, falls faster than it rises, variable jump height, double jump, dash (9 frames, 48-frame cooldown), wall slide and wall jump on solid blocks and the level edges, 7-frame coyote time and jump buffer.
- Reaper fog is a pure function of the tick (sim/fog.ts), so every player faces the same fog. Death by fog is a new cause og with its own gravestone.
- The old bot-based level test is gone (too slow for tall levels with dash and wall jumps). 	ower.test.ts checks reachability from the movement constants; sim.test.ts pins the movement feel.
- Steps 1 and 2 (movement, fog) were committed together because the fog needed the new sim and camera to be testable.

## Pivot: snake arena (v3)
- Tags keep the earlier games: v1-calm-platformer, v2-last-words-climber. The climber client, its sim and tests were deleted on main.
- The whole simulation is pure TypeScript in src/shared/snake/ at a fixed 60 Hz with a seeded RNG, so a round is reproducible, unit-tested, and bot difficulty is tuned headlessly (	ools/tune-bots.mjs).
- Rendering: pooled images per body segment (a dark outline layer under a coloured body layer) instead of Graphics strokes or Phaser Rope. Rope keeps its width on a fixed axis, so it pinches on winding paths.
- Scale mode is RESIZE with a camera zoom that depends on screen size and mass, so phones get a tight view and desktops see more. Phaser camera zoom also scales scroll-factor-0 objects, so HUD and touch controls are placed at the world point under their screen anchor and scaled 1/zoom each frame.
- Round length is world.mods.roundSeconds (default 180). ?round=30 shortens it for testing only; ?perf=1 logs sim/draw ms.
- Bot mix is fixed per slot: 7 scavengers, 5 ambushers, 3 tail-hunters (15 bots + you = 16). New-player survival: median ~37 s over 24 seeds (target 30-60 s).
- Sim hot spot was Math.hypot in the orb loop (59% of time); squared distances cut a tick from 0.98 ms to 0.38 ms.
- Server and shared code from earlier games (graves, votes, ghosts board, climber levels) stays until Phase 3 reshapes it for snakes.
- App slug stays last-words-game for now; the visible name is Viper Rush.

### Phase 1 additions
- Colour roles live in theme.ts (ROLE): green/gold = food and good, red/magenta = deadly (enemy bodies get a red rim, the wall is crimson), amber = weak spots (reserved for tail tips in Phase 2), cyan = you. Snake bodies use only cool blues and violets (SNAKE_COLORS), and a test fails if a reserved colour sneaks in.
- Every orb now curves toward a head within 38 units of its body edge (loot: 95, harder). The first try (55 / speed 140) made everyone grow too fast and the scripted new-player survived 17 s; 38 / 90 plus shorter bodies (length = 50 + 4 x mass) and less pushy ambushers brings it back to ~24 s (blind orb-chaser) to ~38 s (dodges bodies). A human should land near 30 s. Re-check with real players.
- The only tutorial text is a floating HOLD TO BOOST (touch or mouse wording), shown once you are big enough to boost and removed for good (localStorage) after your first boost. The control paragraph on the splash was removed.
