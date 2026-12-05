# Decisions

One line each: decision, then the reason.

- App slug stays `last-words-game`. Display name "Last Words" is used in titles and UI. The slug is the app account name and the CLI is already set up for it.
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
