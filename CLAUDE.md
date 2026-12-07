# Viper Rush: rules for Claude

Also follow `AGENTS.md` (Devvit Web template rules) and `.kiro/steering/last-words-rules.md` (folder separation,
Redis rules, no `as` casts, `.ts` imports, files under ~200 lines). Record decisions in `DECISIONS.md` (root).

## Publishing
- Never run `npm run launch` or `devvit publish`. The hackathon rules say don't publish.
- Only run `npm run deploy` (or `devvit upload`) when the user explicitly asks for it in that message.

## Where things live
- All gameplay values go in the tuning/config files: `src/shared/snake/tuning.ts` (feel, forgiveness, pickups, bots)
  and `src/shared/snake/constants.ts` (speeds, sizes, arena, round). No magic gameplay numbers in views or scenes.
- All colours go in `src/shared/theme.ts`. Code uses palette names, never hex; CSS uses the `--c-*` / `--ui-*` variables.

## Don't touch unless the user asks
- The arena background: dark, with a faint large hex grid (reference: `docs/media/reference-arena.png`).
- The hover tooltips (`ui/tooltip.ts`, `tooltip.css`).
- Ghost reclaim (`TUNING.reclaim`, `shared/snake/ghost.ts`) and lives (`TUNING.lives`).

## Design rules
- Bots must stay beatable. Players should win often. Check balance with `tools/botsim.mjs` / `tools/botdeaths.mjs`
  before and after any bot or difficulty change.
- No emojis anywhere in the UI. Use the SVG icons in `src/client/ui/icons.ts`.
- Everything must fit on phones at 360x740 and 390x844 with no scrolling.

## After every change
1. `npm run check` (types, lint, unit tests) must pass.
2. Screenshot desktop (e.g. 1366x768) and phone (360x740 and 390x844) sizes and look at them:
   `npm run build`, `node --experimental-strip-types tools/harness.mjs 5290`, open
   `http://localhost:5290/game.html?as=alice`, drive it with puppeteer-core (see `tools/smoke-*.mjs`).
   Save screenshots to the scratchpad or `tmp-shots*/` (gitignored), never loose in the repo root.
3. Commit with a clear message and push.
4. Explain the change to the user in plain language.
