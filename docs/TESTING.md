# Manual test checklist

Run `npm run check` first (types, lint, unit tests).
Local run without Reddit: `npm run build`, then `node --experimental-strip-types tools/harness.mjs 5290`
and open `http://localhost:5290/game.html?as=alice` (add `?as=bob` for a second player).
Headless checks: `npm i --no-save puppeteer-core`, then the `tools/smoke-*.mjs` scripts (for example `smoke-respawn.mjs`, `smoke-results.mjs`, `smoke-tutorial.mjs`).
Use a test subreddit with `npm run dev` (devvit playtest). Do each on desktop and in the Reddit mobile app.

- [ ] **Posts**: mod menu "Create today's Viper Rush post" makes a post, and running it again says it already exists. "Create Viper Rush post" asks for a title and makes a playable post every time.
- [ ] **Title screen**: mode toggle, PLAY, the corner pills, the ? button (replays the intro and returns to the title).
- [ ] **First run**: a new account gets the guided intro (STEER, BOOST, BITE, LUNGE), Skip works, and the second PLAY goes straight to a round.
- [ ] **Controls**: mouse steers, hold click or Space boosts, right click or Shift lunges. On a phone, a floating joystick on the left and hold the right side to boost.
- [ ] **Death with lives left**: you become a ghost for 4 s. If you fail to reclaim, a small card shows "Killed by ..." (or "Hit the wall"), your flames, "N lives left" and RESPAWN.
- [ ] **Respawn input**: tap, click or Enter respawns. Space respawns only after it has been let go and pressed again, so holding the boost key through your death never respawns.
- [ ] **Pause over the card**: with the card up, pause. Only PAUSED shows (no card behind it, Home and Respawn never overlap). Resume brings the card back.
- [ ] **Results**: card fits without scrolling on a phone (portrait and landscape) and desktop, HUD hidden, HOME and PLAY AGAIN always visible. "Post my run" does nothing until tapped, posts once a day, then reads "Posted".
- [ ] **Daily rule, mission, leaderboard, ghosts**: the rule banner shows, the mission counts, the board updates after a round, ghost snakes appear (yesterday's champion wears the crown).
- [ ] **Teams and skins**: Team War drafts you once a day, skins unlock from the career counters and can be worn.
- [ ] **Live players**: two accounts in one post see each other; emotes work.
- [ ] **Scheduler**: after 00:05 UTC a new daily post exists.
- [ ] **Sound**: mute toggle works, nothing plays while paused.
