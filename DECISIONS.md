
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
