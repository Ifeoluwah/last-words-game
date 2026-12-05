
## Death is a comeback (v3)
- All forgiveness and timing numbers live in `src/shared/snake/tuning.ts`. Change them there only.
- Collisions: head reach is 70% of its look, bodies are 72% of their radius. Spawn and revive give 2 s of protection (blinking).
- Bots leave the player alone for 30 s after spawn, then ramp up over 20 s.
- Score is the best moment (peak length + kills). Death never erases it; the HUD shows BEST.
- Death: sparks, a 0.5 s slow-motion (sim at 25%, easing back) and a small zoom kick. Then a fast see-through ghost for 4 s.
  Collect 40% of your own death orbs to revive on the spot at 50% length. Bots can eat them. If it fails, a card shows
  "Killed by X, Length, Best" and respawns at a safe spot after 2 s. Space, Enter or a tap respawns at once (after 0.25 s).
- Test it with `?die=2` on the game URL, which sends you into the wall 2 s after spawning. `tools/smoke-death.mjs` does this headless.

## Pause
- Pause is client-side: the scene stops stepping the sim (bots, ghost, orbs, round clock all live in it), tweens and the animation clock. Resume runs a 3-2-1, then 1.5 s protection (grantProtection, a separate protectedUntil so the bot ramp is unaffected).
- Auto-pause: Esc/P, tab hidden, window blur, and IntersectionObserver on the game stage (below 50% visible).
- Leaderboard rule: scores are checked against ACTIVE time (sim seconds, which do not advance while paused) with isPlausibleRun(score, activeSeconds, wallSeconds) in shared/snake/score.ts. The submit route (Phase 3) must send activeSeconds and call it.
- The sound toggle lives in client/mute.ts; SFX (Phase 2) must check isMuted().

## Combat depth
- Tail-snip: the last 10% of segments (	ailStart in hit.ts) is the fuse. A head touching only the tail snips instead of dying: victim loses 15% of mass (floor 7) to the biter, cannot boost for 1.5 s, and its new tail is safe for 1 s so one bite is one snip. Body contact still kills. Numbers are in TUNING.snip. Bots do not steer around tails; Tail-Hunters aim at the target's tail (about 6 snips per hunter per round, 2 per scavenger, in 	ools/count-snips.mjs).
- Client: amber tail with a glowing tip, shards, +15% text, and a 60 ms freeze when the snip involves you. Hints: boost and lunge are first-use (ss.boosted, ss.lunged); the Hot Zone arrow shows once (ss.hotseen).
- Round clock is top centre and pulses red in Sudden Death. Results show rank among all snakes by round score (standing in score.ts).

- Death card (update): no auto-respawn. It stays until you tap Respawn or press Space/Enter (after 0.25 s), or the round ends, which goes to the results. The 3-2-1 is only for resuming from pause.

## Daily game
- One shared file, `shared/daily.ts`, defines the five daily rules (Tail Frenzy, Turbo Day, Feast Day, Lights Out, Big Hot Zones). The rule and the mission (`shared/mission.ts`) are picked from an FNV hash of the UTC date, so every player gets the same and the client works without the server. `?mod=lights-out` forces a rule for testing.
- Lights Out has no offscreen drawing: a first version with a render texture failed with "Framebuffer Unsupported" in headless Chrome and blanked the whole game, so things simply fade with distance from a snake's light.
- Redis (hashes and sorted sets only, every per-day key expires in 14 days): `board:{day}` zset userId to best score, `names:{day}` hash, `mission:{day}` hash userId to 1, `runs:{day}` zset userId to score (top 20) and `run:{day}:{userId}` hash with the path, `roundstart:{userId}` string (1 h).
- Scores are worked out on the server from the reported stats. `POST /api/round-start` stamps the time; `POST /api/round` checks the stats are possible, that the claimed active play time fits inside the real time since the stamp, and then keeps your best. Pausing therefore changes nothing.
- A path is 10 samples a second of x, y and mass x 10 as Int16 (about 14 KB for a full round), validated for length, range and speed. `GET /api/runs` returns up to 8 random runs from the top 20 (never your own) plus yesterday's champion. Up to 6 replace bot slots as ghost snakes.
- Yesterday's champion is read from yesterday's board. Their ghost always plays and wears the big gold crown, and so does anyone logged in under that name.
- Daily post title: `Soul Serpent - Day N: {modifier}` from `dailyTitle`.

## Souls
- 3 souls per round (TUNING.souls). A failed ghost reclaim costs one (in updateGhost); a saved one costs none. At 0 souls the round ends for you and goes to the results; respawn is blocked in the sim. Bots and ghost snakes never use souls.
- Survive to 0:00 alive and you get 30 points per soul left (survivorBonus). The server adds it from the reported stats (souls, survived), and the plausibility cap leaves room for it.
- Last soul: your glow and halos pulse red. Flames sit above the score line; a spent soul goes dark.
