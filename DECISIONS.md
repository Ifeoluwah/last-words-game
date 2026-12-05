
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
