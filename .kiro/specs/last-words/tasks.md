# Tasks: Last Words

Each task is small, testable, and ends in a commit.

## Foundation
- [x] 1. Specs, steering, DECISIONS.md, `npm run check`, tsconfig `.ts` imports
- [x] 2. Shared types, UTC day helper, ranking, text sanitiser, coord validation (+ unit tests)
- [x] 3. Level schema validator + level-001 JSON

## Core game
- [x] 4. Shared fixed-step sim + Game scene: level 1 renders, player moves
- [x] 5. Hazards and death (spike/door/fall/crush), goal, instant respawn
- [x] 6. Store interface, memory store, Devvit store; keys; days; moderation; rate limit (+ tests)
- [x] 7. Graves/votes core logic (+ tests); `/api/init`, `/api/death`, `/api/clear`, `/api/vote`
- [x] 8. Client api module; Boot/Preload/Splash/Game/Clear scene flow
- [x] 9. Graves rendering: bucketing, alpha, glow, proximity peek, grave card
- [x] 10. Death panel and posting graves (optimistic)
- [x] 11. Voting UI (optimistic + rollback)
- [x] 12. Stats, splash and clear screens, inline preview
- [x] 13. Touch controls and responsive layout
- [x] 14. Daily rotation, scheduler post, mod create-post action, post→day mapping
- [x] 15. Levels 2 and 3 (then 4 and 5), bot verification test
- [x] 16. Moderation: blocklist, mod remove/wipe actions, auto-hide
- [x] 17. Seed script/menu for 200+ test graves; perf check

## Fun layer
- [x] 18. A1 death juice
- [x] 19. A2 cause skins
- [x] 20. A3 quick chips
- [x] 21. A4 reputation badges
- [x] 22. A5 vote reactions (+ realtime if simple)
- [x] 23. A6 return hook and streak
- [x] 24. B7 hivemind gate
- [x] 25. B8 cursed Sunday modifiers
- [x] 26. B9 ghost echoes
- [x] 27. B10 auto-eulogy comment
- [x] 28. B11 graveyard heatmap

## Ship
- [x] 29. Docs: README, TESTING, ROADMAP
- [ ] 30. Type-check, lint, tests green; playtest with user; fixes
- [ ] 31. `npm run deploy` (upload). STOP before `npm run launch`.
