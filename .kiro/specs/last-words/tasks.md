# Tasks: Last Words

Each task is small, testable, and ends in a commit.

## Foundation
- [ ] 1. Specs, steering, DECISIONS.md, `npm run check`, tsconfig `.ts` imports
- [ ] 2. Shared types, UTC day helper, ranking, text sanitiser, coord validation (+ unit tests)
- [ ] 3. Level schema validator + level-001 JSON

## Core game
- [ ] 4. Shared fixed-step sim + Game scene: level 1 renders, player moves
- [ ] 5. Hazards and death (spike/door/fall/crush), goal, instant respawn
- [ ] 6. Store interface, memory store, Devvit store; keys; days; moderation; rate limit (+ tests)
- [ ] 7. Graves/votes core logic (+ tests); `/api/init`, `/api/death`, `/api/clear`, `/api/vote`
- [ ] 8. Client api module; Boot/Preload/Splash/Game/Clear scene flow
- [ ] 9. Graves rendering: bucketing, alpha, glow, proximity peek, grave card
- [ ] 10. Death panel and posting graves (optimistic)
- [ ] 11. Voting UI (optimistic + rollback)
- [ ] 12. Stats, splash and clear screens, inline preview
- [ ] 13. Touch controls and responsive layout
- [ ] 14. Daily rotation, scheduler post, mod create-post action, post→day mapping
- [ ] 15. Levels 2 and 3 (then 4 and 5), bot verification test
- [ ] 16. Moderation: blocklist, mod remove/wipe actions, auto-hide
- [ ] 17. Seed script/menu for 200+ test graves; perf check

## Fun layer
- [ ] 18. A1 death juice
- [ ] 19. A2 cause skins
- [ ] 20. A3 quick chips
- [ ] 21. A4 reputation badges
- [ ] 22. A5 vote reactions (+ realtime if simple)
- [ ] 23. A6 return hook and streak
- [ ] 24. B7 hivemind gate
- [ ] 25. B8 cursed Sunday modifiers
- [ ] 26. B9 ghost echoes
- [ ] 27. B10 auto-eulogy comment
- [ ] 28. B11 graveyard heatmap

## Ship
- [ ] 29. Docs: README, TESTING, ROADMAP
- [ ] 30. Type-check, lint, tests green; playtest with user; fixes
- [ ] 31. `npm run deploy` (upload). STOP before `npm run launch`.
