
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
- Daily post title: `Viper Rush - Day N: {modifier}` from `dailyTitle`.

## Lives
- 3 lives per round (TUNING.lives). A failed ghost reclaim costs one (in updateGhost); a saved one costs none. At 0 lives the round ends for you and goes to the results; respawn is blocked in the sim. Bots and ghost snakes never use lives.
- Survive to 0:00 alive and you get 30 points per life left (survivorBonus). The server adds it from the reported stats (lives, survived), and the plausibility cap leaves room for it.
- Last life: your glow and halos pulse red. Flames sit above the score line; a spent life goes dark.

## Rename: Viper Rush
- The game is called Viper Rush everywhere players can see it: title screens (game and in-feed card), page titles, daily post titles ("Viper Rush - Day N: {modifier}"), results, share text, banners and mod menu labels.
- Naming history, kept here on purpose: the project started as "Last Words" (a gravestone platformer), then became "Soul Serpent", then Viper Rush. Git tags v1-calm-platformer and v2-last-words-climber keep the old names because tags are history.
- The lives mechanic is called **lives**, not souls. "Souls" fitted Soul Serpent; with Viper Rush it reads as leftover. The flame icons are unchanged. Code: `TUNING.lives`, `world.lives`, `LivesView`, `stats.lives` in the round request.
- Redis keys were NOT renamed. None contain the app name (`board:`, `names:`, `runs:`, `run:`, `mission:`, `roundstart:` and the older per-day keys), so existing data keeps working. The round request field `souls` became `lives`; client and server ship together, so only a stale open tab would be rejected once.
- At the time of this rename the app slug stayed `last-words-game`; it was switched to `viper-rush` later (see "App switched to viper-rush" below).

## Social hooks
- **Last words** reuse the old grave records, rules, moderation, voting and ranking: the arena is shifted into positive coordinates (`shared/tags.ts`) so `recordDeath` and `castVote` work unchanged. One tag per player per day (a new one replaces the old), the top 30 are shown, older ones fade. Chips are in `shared/presets.ts`. Tapping a chip sends at once; Respawn skips, so skipping is still one tap. Typing in the box never steers, pauses or respawns.
- **Come-back hook:** when a ghost snake kills the human, the client tells the server which run it was (`/api/ghost-kill`); the server only counts runs that are on today's board and never your own. The counter is a plain string per user (90-day expiry), shown on the title screen and cleared with `/api/ghost-kills/seen`. The streak is the existing `streak:{user}` hash.
- **Post my run** builds the comment on the server from the stored best (`best:{day}`), once a day, as the user, only from the button. Posting puts the player on `bounty:{day}`; their ghost is marked BOUNTY for others if it made the top 20 (only top-20 runs are stored). Bounty kill: +10 on top of the normal 10. Revenge (the ghost that killed you last, on your next life): +15. Both counts are sent as `bounty`/`revenge` in the round stats, capped by kills, and score on the server.
- **Teams:** `teamof:{day}:{user}` is claimed with set-if-absent, so the choice is final. No choice goes to the team with fewer members (then the team behind on score, then Upvote). Every accepted round adds its score to `teamscore:{day}` (hIncrBy). Yesterday's winner is read from yesterday's totals; its members get a medal on their name. The scheduler also comments the result under the new daily post (best effort).
- **Skins** (`shared/skins.ts`, the only place they are defined) unlock from lifetime counters in `career:{user}` (kills, snips, missions, wins) and the streak. An unlock is announced once (`skins:{user}`). The equipped skin is saved with each stored run, so ghosts wear it. `won` (finished #1 in a full round) is reported by the client and only sanity-checked (round length); it is cosmetic only. Drawn procedurally from theme colours; the chevron texture is made in code (`skinArt.ts`).
- Redis rules kept: hashes, sorted sets and plain strings only; every per-day key expires in 14 days; per-user keys in 90.

## Live players: what Devvit realtime gives us (checked against the docs for Devvit 0.15, installed 0.15.6)
- **API.** Server: `realtime.send(channel, jsonValue)`. Client: `connectRealtime({ channel, onConnect, onDisconnect, onMessage })`, `disconnectRealtime(channel)` and `isRealtimeConnected(channel)` (the connection's own `disconnect()` is deprecated). Clients can only receive; every send goes through our server, so the server can validate and rate-limit. The `realtime` permission is already on in `devvit.json`.
- **Channel names** may not contain `:`. Ours are `vr_<day>_<room>`.
- **Not documented:** message rate, message size, channels per app or connections per channel. I found no published number, so nothing here depends on one; the design stays small (about 12 bytes per state, 4 per second per player, rooms of at most 9) and treats any send error as "live is off".
- **Devvit Web limits that matter:** endpoints are serverless (no websockets, no streaming), max request time 30 s, request payload 4 MB, response 10 MB. Hence clients POST their state and the server fans it out with `realtime.send`.
- **Redis limits that matter:** 40,000 commands/s per installation, no pipelining, 5 MB request, 100 MB storage while the app is unpublished, transactions limited (the docs say both 20 and 30 concurrent blocks, 5 s timeout), no plain sets or lists. We use one hash per room, a few commands per state post, and no transactions on the hot path.
- **Design:** the server hands out rooms of up to 9 humans (you plus up to 8 others). A room is a Redis hash with a 5 s expiry that is refreshed on every state post; each player's entry carries a timestamp and entries older than 5 s are ignored, so a closed app drops out. Realtime messages carry state and events (join, death, snip, lunge, emote). Bots and ghost snakes stay local to each client; live snakes replace some of them so the arena stays at about 16.
- **Collisions** are decided by the client of the snake that dies, which reports its own death. A live snake can kill you only by being hit by you (you die locally), and you can never kill a live snake locally. A tail snip is reported by the biter and applied by the victim.
- **Fallback:** if joining, posting or the socket fails (or stays silent for 5 s) the live layer shuts itself off, live snakes vanish and bots come back. Every network call is non-blocking and has a timeout, and at most one state post is in flight at a time.

## Live players: how it works
- **Numbers** live in `LIVE` in `shared/live.ts`: 9 humans per room (you plus 8), 4 state posts a second, snakes drawn 0.35 s behind their newest state, 1 emote per 2 s, 3 s request timeout, off after 5 failed posts in a row.
- **Wire format:** a state is 8 bytes packed into 12 base64 characters (x, y, angle, length x 10, boosting/alive flags). Events are tiny JSON: death (`d`, with where, how long, and who killed them as a room slot or a name), tail snip (`n`), lunge (`l`), emote (`e`). The server stamps the sender's slot on every message, so nobody can speak as someone else. User ids never leave the server.
- **Rooms:** `POST /api/live/join` finds the first room with space (`live:{day}:{room}` hash, entries older than 5 s ignored, hash expires 5 s after the last write) and returns your slot, the room's channel name and who is already there. State and events go to `/api/live/state` and `/api/live/event`; the hot path uses only the request context and Redis (no Reddit API calls).
- **In the arena** a live player is a `live` snake: drawn, a solid obstacle for your head, never killable by your client. A bot or ghost snake is retired for each live player so the total stays about 16, and comes back when they leave. Their death report makes loot spill locally and credits the killer. Their tail snips on you arrive as an event and cost you 15% once.
- **Fallback:** `LiveNet` never awaits the network in the frame loop. Join failure, "all rooms full", a channel that never connects or stays down for 5 s, or 5 failed posts turn live off: live snakes vanish, bots return, the game goes on. Tested by stopping the server mid-round (frames kept rendering, no page errors, log line "[live] off: too many failures").
- **Revenge** (`shared/snake/revenge.ts`) covers ghosts and live players alike; a live player is remembered by room slot, so they stay your target if they reconnect. Killing them pays +15. Bounty is only for ghost snakes.
- **Kill feed:** live kills and snips show with team badges and colours. When a live player is killed by something only their screen has (a bot, a ghost), their client sends its name and the line reads "Wisp ate u/Sam".
- **Testing locally:** `tools/harness.mjs` stands in for Devvit realtime with server-sent events (`/api/live/stream`). URL flags: `?live=0` (never go live), `?livefail=1` (join, then fail), `?at=x,y` (start somewhere, to put two test players next to each other). `tools/smoke-live.mjs` runs two accounts and kills the server; `tools/smoke-emote.mjs` checks emotes and the rate limit.
- **Not verified on Reddit itself:** the real `connectRealtime` / `realtime.send` path, and real-world latency. The docs give no message or connection limits.

## Sound
- `client/sound.ts` makes every sound with the Web Audio API (no audio files): orb blip, boost hum, lunge, tail snip, life lost / ghost start, life saved, deep pulse at 1:00 and 2:00, and a tick for each of the last 10 seconds. One master gain (`TUNING.sound.volume`) and a gentle compressor; at most `TUNING.sound.maxVoices` (8) sounds at once, extras are skipped; orb blips are limited to 6 a second and climb a semitone when pickups come quickly. The rules that need no audio hardware (voice cap, orb combo, clock cues) are in `shared/soundRules.ts` and unit-tested.
- The AudioContext is created on the first tap, click or key. It is suspended while paused or when the page is hidden, and resumed after. The speaker button (top right, next to pause) and the pause menu share one saved setting (`ss.muted`, in try/catch). Phaser's own audio is switched off so there is a single context.
- Fixed on the way: the full-screen title, results and death cards sat on top of the corner buttons, so pause and speaker could not be clicked while a card was up. The buttons now have a higher z-index.
- Not checked by ear: I can only see what the browser is asked to play (contexts, oscillators, suspend and resume), not how it sounds. Volume and the gain of each effect are the first things to tune.

## Title screen v2
- Font: Rubik 500/700/900 (OFL), Latin woff2 files in public/assets/fonts, loaded with FontFace in src/client/fonts.ts before Phaser starts (2.5 s patience, falls back to system sans). Listed in CREDITS.md.
- Layout: wide = top scores | main card | team battle; phone = main card, top 3, team battle, then PLAY (teams sit between top 3 and PLAY). Cards use backdrop-filter blur, so the HTML menu stays readable over the snakes.
- PLAY is in the DOM twice (in-card and dock); CSS shows one. Styles live in src/client/title.css; classes are tcard / pod-badge because .panel and .badge already exist in game.css.
- showSplash was removed from overlay.ts; ui/titleScreen.ts replaces it.

## Title screen v3
- Cards share one height (grid stretch), overflow hidden, z-index 5 above the arena. Left: top 3 + divider + your best and rank. Right: totals, bar, your side. No team switch on the title; unpicked players get a one-time 'Pick your side' prompt when they press PLAY (src/client/ui/teamPrompt.ts), with 'Choose for me'.
- Skins moved out of the main card into a popup (ui/skinPicker.ts) opened from a palette button in the top-left corner. The new-skin dot lasts for the current visit only (DailyState.unseenSkins), because the client may not store anything.
- Phones: main card with PLAY first, then top scores, then team battle. The separate PLAY dock was removed.
- Controls hint is a dark pill fixed at the bottom.

## Home button
- Pause menu is now Resume, Sound and Home. Home asks 'Leave this round? Your best score is saved.' [Leave] [Stay]. It replaces the old 'Quit round', which went to the results screen.
- Leave submits the round exactly like a finished one (not a win), then Arena.goHome() stops the live relay, boost sound and touch input and shows the title over a fresh attract arena. The title repaints when the server answers, unless a popup is open.
- Results: PLAY AGAIN plus a small Home button. No Home button in the HUD; the pause button is the only way in.

## Game modes: Team War and Solo Rush
- The right title card is a mode selector (pill tabs). The last mode is kept in localStorage (src/client/mode.ts, try/catch, same pattern as mute.ts); new players start on Team War. Both modes share one arena.
- Team War: the first round of the day drafts you to the team with the lower total (tie: random), server side, locked for the day even if you also play Solo. The old pick-your-side prompt is gone. Rival KO +50, and +20% on every point while your team trails, decided by the totals when the round is submitted. Only Team War rounds add to the team bar. Badges and teammate name colours exist only in Team War (World.teamWar).
- Solo Rush: no team, no rival KOs, no underdog bonus; the score still goes to the personal daily board. The card shows best score, best kills (new hash kills:<day>, 14-day expiry) and rank.
- The server validates the cap on the score without rival KOs (rival KOs are limited by the kill count), then applies rival points and the underdog bonus.
- Config in TUNING.team (underdogBonus, rivalKo, draftSeconds) and TUNING.arena (tintStrength, tintFullLead). The arena floor tint leans toward the leading team in both modes.
- Behind the title screen no snake names or bounty marks are drawn, and the controls pill is rgba(10,14,24,0.85) with blur above everything.
- ui/teamPrompt.ts is no longer used (deleting it was blocked in the tool session); remove it with git rm.

## Mode toggle joined to PLAY
- The Team War / Solo Rush toggle moved into the centre card, directly above PLAY. PLAY reads PLAY TEAM WAR or PLAY SOLO RUSH; the choice is remembered (localStorage).
- The right card is live context for the selected mode: DAILY TEAM WAR (bar with each total at its end, one status pill: 'Your team' once drafted, otherwise the draft promise, and the underdog tag only when your team trails) or SOLO RUSH STATS. The old pill tabs and label rows are gone.
- Phones: centre card (toggle + PLAY), then the status card, then top scores.

## App switched to viper-rush
- Posts showed the author as "last-words-game � App", so the app was registered again as **viper-rush** (the app account is u/viper-rush). `name` in devvit.json and package.json, the starter-grave author (`APP_USERNAME` in `src/shared/levels/starters.ts`) and the docs use the new slug. The repo folder and GitHub repo keep their old names; they are not shown to players.
- Steps taken: created the app at developers.reddit.com (the CLI asks you to open a link), `devvit upload` (v0.0.2), `devvit install ViperRush viper-rush`, then `devvit uninstall ViperRush last-words-game`. Installing triggers `onAppInstall`, which creates today's post.
- **Data does not carry over.** Redis data belongs to one app installation, so the daily board, careers and skins, team totals and streaks start empty under viper-rush. The old app's data stays with the old app.
- The playtest URL is now `https://www.reddit.com/r/ViperRush/?playtest=viper-rush`.
- The old post is deleted by hand by a moderator; the new post is pinned by hand (post menu, Add to highlights / Pin).

## Title screen: floating HUD
- The three cards are gone. One glass panel (mode toggle, PLAY, a row of small pills for the day and the mission) sits under the wordmark. The leaderboard moved to a top-left pill and the mode status (team scores, or the mission) to a top-right pill; both open a dropdown on click, tap or desktop hover. On phones the pills drop to a second row under the round buttons so both fit. Yesterday's winner, ghost kills and streak now live in the status dropdown. The full leaderboard and stats are on the results screen.
- All sizes, alphas and the new colours (glass, snow, emerald, inkDeep, slate, ambient) are in theme.ts (PALETTE and the new UI table) and reach CSS as --c-* and --ui-* variables. No cyan borders: the .tcard class is now the same glass.
- PLAY is the one emerald action colour. Amber stays reserved for the snip fuse: behind the title the tail glow wears the snake's own colour (SnakeView.calm), with a smooth taper and a light trail of five soft glows. Software-rendered headless Chrome showed no frame-rate loss against the previous build (about 20 fps vs 15 to 18 under SwiftShader); real phones are untested.
- arena.css adds the soft centre light and the vignette over the canvas.

## Luxury minimalist pass
- **Font:** Outfit (OFL) replaces Rubik everywhere, bundled in public/assets/fonts (300, 500, 700, 800, 900) and loaded through fonts.ts. Space Grotesk was the other option, but it stops at weight 700 and the wordmark needs 800 and 300. Rubik's files were removed.
- **Wordmark:** VIPER 800 white, RUSH 300 silver, 0.12em tracking, an emerald hairline under both. The panel is smoked crystal (48% glass, 20px blur, brighter top edge, deep shadow). PLAY is deep emerald glass with a breathing aura and a sheen that sweeps about every 4 s and on hover; every PLAY-style button (Respawn, PLAY AGAIN, Resume) shares it. All values are in theme.ts (PALETTE, UI, FX).
- **No emoji in the UI.** Icons are in ui/icons.ts (Lucide paths, ISC, credited in CREDITS.md; the team marks are plain triangles). Snake name labels, the kill feed and the draft banner use team marks instead of arrow emoji (FeedPart.mark, the 'mark' sprite); emotes are short text (GG, NICE, RIP, OOF). Emoji stay only in text posted to Reddit comments (TeamInfo.commentEmoji, resultLine with withEmoji). ui/graveCard.ts is an unused leftover from the old gravestone game and still has emoji; it is not reachable from the game.
- **One mission label:** it is in the panel only. The top-right pill shows team totals, or best and rank in Solo Rush.
- **Arena:** hex grid is 0.5px at 4% white (the tile is drawn at 2x and shown at half size); gridLight.ts draws only the hexagons near snakes, brighter, once each. Snakes are flat soft discs (the 'ribbon' sprite) with a bright core, a soft bloom every few segments, a smooth tail taper, and a pooled particle wake (wakeView.ts). Name labels stay hidden behind the title.
- **Performance:** cheaper arena effects on touch screens and small windows (MOBILE_FX in fx.ts): one lit grid ring instead of two and at most 5 lit snakes instead of 12, a bloom every 6th segment instead of every 4th, cores on every other segment for bots, a wake pool of 56 at 4 per second instead of 120 at 9. Measured only in headless Chrome with software rendering (SwiftShader), in a round with 16 snakes: desktop about 7 fps against 8 before; phone-sized about 12.5 to 13 against 12 to 15.5. That shows the cost is small, not that a phone holds 60 fps, which needs a real device. If it does not, lower FX.ribbon and FX.wake in theme.ts first.

## First-run training and smart hints

- First PLAY with no finished round runs a ~20 s guided intro (STEER, HOLD TO BOOST, BITE THE GLOWING TAIL, LUNGE, then READY? and 3-2-1). Skip is always visible. A small ? button on the title screen replays it and returns to the title. No new menu buttons.
- The tutorial world is the shared sim with only the player. `World.forgiving` makes the player unkillable (the wall turns them back). Dummies follow a scripted `DummyPlan` (`shared/snake/dummy.ts`). Each step gives up waiting after 18 s.
- Flag: Redis string `tutorial:<userId>` (TTL like other user keys), set by `POST /api/tutorial/done`, returned by `/api/daily`. Players with career rounds above 0 count as done. The client keeps `vr.tutorial` in localStorage as a fallback. PLAY waits up to 1.2 s for the daily load.
- Smart hints (first real round, once each, remembered in localStorage): BITE THE TAIL ring, a faint line from the ghost to its nearest glowing orbs, and a Sudden Death line.
- The Sudden Death text is "WALL CLOSING · STAY IN THE MIDDLE", not "NO RECLAIMS", because reclaiming still works during Sudden Death.
- Test flags: `?tut=N` starts the tutorial at step N. `?hint=tail|wall` forces a hint. The reclaim pointer needs a real death (`?die=N`).

## Mod post action, results screen, bot balance

- Mod menu: "Create Viper Rush post" (subreddit menu, moderators only) opens a form with a Title field and creates a playable post with the same splash and PLAY screen as the daily post. There is no duplicate guard on purpose. Because the post is not registered to a day, it plays today's day. The existing "Create today's Viper Rush post" item stays.
- Results screen (`ui/results.ts`, `results.css`): one smoked-glass card over a dimmed arena. Timer, act label, in-game board, mission badge and kill feed are hidden while it is open. The team bar became a pill ("+N for Team X"). If the card is too tall it first tightens spacing, then collapses the top 3 into one line. The Home and Play Again row is outside the scrolling part, so it always shows.
- "Post my run" only posts from a tap. Before, the button read "Run posted" whenever the round was not accepted, even if nothing was posted. It is now always present (disabled until the server answers), so nothing shifts under a finger, and it only says "Posted" after a real post or when the server says you already posted today.
- Bot balance: bots alone died about 133 times per round, nearly all on bodies. That is where 36 kills came from: every body a bot blundered into counted for its owner. Bots now steer along the arc they will actually fly (`botSteer.ts`), look further ahead, allow for other snakes' next moves, skip orbs lying against bodies, keep more room, and only boost or lunge along a clear path. Bots alone now die about 40 times per round. Measure with `tools/botdeaths.mjs` and `tools/botsim.mjs`.
- The server's plausibility cap (kills up to half the active seconds, score cap) is unchanged. A test checks that a huge legitimate round still passes.

## Last words removed, respawn card, pause

- Last words are gone: the preset pills, text box, Leave it button, the floating tombstone tags in the arena, voting on them, and everything that only served them: `/api/last-words`, `/api/tags`, `/api/tag-vote`, the grave and vote stores, the starter graves, the seed/remove/wipe mod actions, and the `grave:*`, `graves:*`, `votes:*`, `usergrave:*`, `lastgrave:*` and `stats:*` Redis keys. Nothing in the game takes player text any more, so the text sanitiser, the moderation filter and the ranking helper went too. `shared/validate.ts` stays (it is used everywhere), trimmed to what is still used.
- The old platformer layer went with it, because it only existed to serve graves and nothing called it: `/api/init`, `/splash`, `/gate`, `/death`, `/clear`, `/vote`, `/run`, `/ghosts`, `/comment`, the level files, the climber run validator, and their tests. Stale `.js.map` files and tracked `tmp-*` folders were removed.
- Respawn card: smoked glass, "Killed by {name}" (or "Hit the wall"), the lives you have left as flames plus "{N} lives left", and one big RESPAWN. UI text says "lives", not "souls", as agreed earlier.
- Respawn input: tap, click or Enter. Space (the boost key) only counts if it was up when the card appeared or has been released and pressed again, and key auto-repeat never counts, so a held boost cannot respawn you.
- A death and a revive that land in one frame batch used to put the card up while you were alive (with the wrong life count). The card now only shows when you really are dead with no ghost.
- PAUSED hides the respawn card while it is open (`#overlay.is-paused .respawn`), so Home and Respawn never overlap, and the card comes back when play resumes.

## Results screen v2, leaderboard best, bot balance (round 2)

- Results card: dimmed, blurred arena behind one card (max 580 px). Wide screens use two columns (stats and one combined pill | top 3 and a slim Team War bar). Phones use one column with the stats as 3 + 2. Timer, act label, mission, board, kill feed and all snake name labels are hidden while it is open. The post link is a small text line that becomes plain text once posted. Screenshots at 1920x880, 1366x768, 390x844 and 360x740 are in `docs/media/results-*.png`, checked by `tools/smoke-results.mjs` (buttons on screen, no overlaps, nothing outside the card, no scrolling, no post request before a tap).
- A round the server does not count now says why on the results card ("Not saved: ..."), and the server logs it. Before, the reason was dropped, so a missing best looked like a bug.
- Leaderboard best: a higher score now always replaces the stored best. The old code wrote the best (and the ghost run) inside a WATCH transaction on the shared board key; any other player's write at the same instant cancels such a transaction without an error, so the new best was silently lost. Both writes are now plain writes, read back and repeated if the score did not land (`writeBest` in `core/board.ts`, `saveRun` in `core/runs.ts`). Tests in `best.test.ts`: higher replaces lower, a worse round never lowers it, an aborted transaction cannot lose it, a dropped write is repeated.
- Bot balance, what was really going on. Kills are bots dying on your body or head. Measured with `tools/botdeaths.mjs` and `tools/botsim.mjs`:
  - Bots planned their turns for normal speed, but Turbo Day makes everyone 30% faster without turning faster. They now plan with the day's speed (68 bot deaths per round before, about 47 now).
  - More than half of all bot deaths happened in the last 30 seconds: Sudden Death shrank the wall to 35% of the arena and crammed every snake into a tiny circle. The wall now stops at 55%.
  - Ambushers attacked snakes up to 1.4x their size and lost the head-on. They now only pick targets up to 1.1x.
  - Dead bots wait 6 s (was 2.5 s) before coming back, so fresh mass-10 bots are not an endless supply of easy kills.
  - Result for a player who just survives with a 300-mass snake on Turbo Day: 10.3 kills on average (best round 17) before, 2.3 (best 4) now. An invincible 400-mass rammer farming bots: 8.7 before, 7.2 now.

## Tooltips and wrapping pills

- Frosted tooltips under the round buttons: "Skins", "How to play" and "Sound on" / "Muted" (it follows the state, even while shown). They show on mouse hover and on keyboard focus (focus-visible only). On a touchscreen a tap just acts; holding a finger on the button for 0.45 s shows the tip for about 2 s, and that press does not trigger the button. One shared element (`ui/tooltip.ts`, `tooltip.css`); the pointer type decides, so a tap on a phone never counts as hover.
- Pills never show "...": the day, the mission and the two corner pills wrap onto a second line (long unbroken names too, with `overflow-wrap: anywhere`). The panel is 420 px wide on desktop. On phones the title screen leaves more room under the round buttons for wrapped corner pills. Text stays 11 px or more.
- Check: `tools/smoke-tips.mjs` (layout at 360, 390, 1280 and 1920 with normal and worst-case text, hover, keyboard, tap and long-press).

## Playtest fixes (spawn, wall glow, length and score, death beat, training pace, cues)

- Spawns and respawns land inside the inner 60% of the current arena radius (`SPAWN_ZONE`, so the Sudden Death shrink is respected), facing the middle within about 15 degrees, away from big snakes. A reclaim that succeeds out at the wall now brings you back inside that zone too (it used to return you where the ghost was, which is how you could die at the wall again at once). Spawn protection stays at 2 s (`TUNING.spawn.protectSeconds`; the 1.5 s in the request is the pause-resume protection) with the existing 8 Hz blink.
- Wall warning: within 150 px of the wall a crimson glow pulses on the screen edge that faces it, stronger the closer you are (`shared/snake/wallWarn.ts`, `client/wallGlow.ts`).
- HUD: "LENGTH" under the big top number (always shown, dimmed while you are a ghost). SCORE sits beside the lives flames. The old bottom line now shows only kills.
- Death beat: 0.8 s of slow motion with the camera leaning in 8% on the crash and a third of the way toward the killer (never so far that the killer leaves the screen). The ghost is held for that time (`Ghost.hold`): it does not move and its clock does not start, so the full reclaim time (still `TUNING.reclaim.seconds`, 4 s) begins after the beat. The respawn card still shows only when the reclaim fails.
- Training pace: a step shows a pulsing arrow toward its target after 5 s and moves on by itself after 10 s (`ARROW_AFTER`, `STEP_PATIENCE`).
- One cue for training and live rounds (`shared/snake/cues.ts`, `client/cueView.ts`): a faint white ring (rgba 255,255,255,0.25, 1.5 px) that flashes when the action lands. Lunge ring on a head only if you are at least 20% bigger (you win the head-to-head, `HEAD_WIN_RATIO`), the lunge is off cooldown and the head is within 200 px and ahead; otherwise rings on the glowing tail tips (within 240 px) of snakes that can be bitten. The bite lesson shows the tail ring and the lunge lesson the head ring through the same function; steer and boost show none (the arrow helps there).
- `?perf=1` also exposes `window.__vr` (mode, zoom, beat time left, ghost clock) for `tools/smoke-polish.mjs`.

## "Tooltip does not show in the real playtest" (hash-named files, build stamp, hover fallback)

- Checked: the tooltip code is in `bce765a` (source and built files). Nothing sits on top of the round buttons (`elementFromPoint` at five points on each returns the button; the stacking chain is clean). Hover works for Skins, ? and Sound in headless Chrome, directly and inside a cross-origin iframe, at 1280, 1920 and a narrow 700 px window (`tools/smoke-hover.mjs`). So nothing in the code explains it.
- What could: the playtest updates a version in place ("Updating... Success!" under the same v0.0.2.xxx), and the build wrote plain file names (`game.js`, `game.css`). The same URL with new content can be served from a cache, so an old bundle keeps running.
- Fixes: client files are now content-hashed (`assets/game-<hash>.js`), so a changed build is always a new URL. Playtest builds show a small "build <commit> at <time>" in the bottom-left of the title screen (`buildInfo.ts`, `vite.config.ts`); normal builds do not. Tooltips also react to plain mouse events, for a browser that does not deliver pointer events for hover (a tap on a touchscreen still shows nothing).
- Also fixed: a stray non-UTF-8 byte in this file, and a build failure caused by writing a file with PowerShell's default encoding (use UTF-8).
## Reverted the difficulty changes made in `9903cb9`
- Restored: `WALL_MIN_FRACTION` (0.55 -> 0.35, Sudden Death's wall), `BOT_RESPAWN_SECONDS` (6 -> 2.5), bot `PREY_LIMIT` (1.1 -> 1.4), and bot steering/wall-approach no longer scaled by `w.mods.speed` (so Turbo Day no longer widens bots' look-ahead or turning margins, and the Sudden-Death "ring around the shrinking wall" behaviour is gone; bots head straight for the middle again, as before). `TUNING.collision.headHit`, `TUNING.bots.graceSeconds` and `TUNING.bots.rampSeconds` were already unchanged since before that commit. Everything else from it and later (results card v2, leaderboard fix, tooltips, playtest fixes) is untouched. Ghost reclaim and lives were not touched either.
## Phase Shield pickup
- One pickup on the field at a time (`World.round.shield`), a cyan (`PALETTE.phase`) hexagon drawn in code (`artgen.ts`, exported to `public/assets/sprites/shield.png`), the only hexagon shape in the game. It spawns away from the wall and every snake's body (`findShieldSpot`), never during Sudden Death, and a pickup still on the field when Sudden Death starts is cleared.
- Spawning: the first pickup appears `firstSpawnSeconds` (5 s) into the round. Once one is picked up the field stays empty (`round.shieldRespawnAt = Infinity`) until that shield ends, then the next is due `respawnSeconds` (10 s) later (`shield.ts: endShield`), timed from the end, not the pickup.
- Effect: touching it with the head activates it at once (`shield.ts: collectPickup`): phasing through every snake's body both ways (`passesThroughBodies`, read by `combat.ts`'s head-to-head and body-hit checks). Orbs and tail snips still work; the wall check in `resolveCombat` never consults the shield, so the wall still killed. Since the pickups overhaul a shielded snake bounces off the wall instead (see below).
- Duration: `playerSeconds` (15 s) for the player, `botSeconds` (6 s) for anyone else. `s.shieldTotal` records which one this activation got, so the countdown arc and flicker use the right length.
- Ending: a rapid flicker in the last `rapidFlickerSeconds` (2 s), then the slower `flickerSeconds` (0.75 s) one, and a particle burst on expiry (`DeathFx.burst(..., 'phase', ...)`, bigger for the player). If it ends while still overlapping a body, `shieldGraceLeft` (`graceSeconds`, 0.35 s) keeps `passesThroughBodies` true so the snake can slide clear. Sudden Death starting ends an active shield at once, with the same grace.
- Bots: `bots.ts: shieldAngle` makes a bot sometimes (`botChance`, 0.12) detour for a shield within `botNoticeRange`, but only when no snake at least `botRivalSizeRatio` bigger is about as close, and never while fleeing a closer threat. So players usually reach it first.
- Pickup look: `pickupScale` 2.2, a bright ring and white core, a rotating glint, a pulsing outer halo, and a "SHIELD" tag above it while on screen. The first time a player sees one, a label showed once ever. Since the pickups overhaul it shows the first time a shield appears in each round (see below).
- Active look: a cyan bubble around the head (`bubbleScale` 3x head radius, `bubbleFillAlpha` 15% fill, a pulsing `bubbleBorderWidth` border) with the countdown arc on its edge (`ShieldView`), the body glow turns cyan and brighter (`snakeView.ts`), and a "SHIELD <seconds>" pill sits near the score (`hud.ts`). Shielded bots look the same.
- Sound: `sound.shieldUp()` / `sound.shieldDown()`.
- All numbers in `TUNING.shield`. Tests: `src/server/shield.test.ts` (11 cases). Two tests that depended on exact bot wander positions (which shift when per-tick RNG use changes) were made independent of them: `replay.test.ts`'s ghost-kill scenario retires ambient bots before its 1-on-1 placement, and the `shield.test.ts` cases that run a full `playerSeconds` window set `mods.speed = 0` so the test snake cannot wander into the wall.

## Neon Fireflies (removed)
- Removed in the pickups overhaul (below): the sim (`firefly.ts`, `World.fireflies`), the view, the sprite, the sound, the colour, the bot detour, `TUNING.firefly` and its tests. The field now has ordinary food, death loot and three special pickups only.

## Skin picker previews: inline SVG
- The camera-window previews (`ui/skinPreview.ts`) drew nothing in the cards, logged every frame, and leaked: closing the picker removed the cameras but never the preview snakes' sprites, so the Classic preview stayed frozen at the arena centre (world 0,0) during real rounds. The file is deleted.
- Each card now shows an inline SVG snake (`ui/snakeSvg.ts`) built from the skin definition (`shared/skins.ts`) and theme.ts colours, copying the arena look: dark-rimmed round segments, head-to-tail colour blend, lighter core, soft glow, and the decoration (chevrons, frosted mist, glitch wire, crown). No WebGL, nothing added to the Phaser scene.
- Locked skins show their snake at 30% opacity under the lock. Only the worn skin animates (a CSS slither wave, off under prefers-reduced-motion). `skinButton` and `splashExtras` no longer take the scene.
- Leftover root logs and screenshots were removed; `.gitignore` now ignores `/*.log`, `/*.err` and `/tmp-*`. `tools/smoke-skinpicker.mjs` writes to `tmp-shots-skinpicker/` and takes `PORT`.

## Sudden Death: a final showdown, not a pile-up
- From the moment Sudden Death starts, no bot respawns (including one whose 2.5 s comeback was still pending, and a bot retired for a live player who then leaves), and a ghost snake whose recorded player died and came back stays out. Ghost snakes killed by someone already stayed dead. The field only thins. The player still respawns as usual while lives are left. One switch: `TUNING.suddenDeath.othersRespawn` (false), read through `othersMayReturn` in `world.ts` by `step.ts` (bots) and `replayStep.ts` (ghost snakes).
- The wall stops shrinking at 45% of the starting radius (`WALL_MIN_FRACTION` 0.35 -> 0.45), for room at the end.
- Sudden Death itself is unchanged: the last `SUDDEN_DEATH_SECONDS` (45) of the round.
- Tests: `src/server/suddendeath.test.ts` (6 cases); the round test in `snake.test.ts` reads the wall floor from the constant.

## Sudden Death centre shield
- When Sudden Death starts (`shield.ts: beginSuddenDeath`, once, flagged by `round.suddenDeathBegun`): active shields end with their slide-out grace as before, any leftover pickup is cleared, and if `TUNING.shield.suddenDeathCentre` (default true) one pickup is placed at the arena centre (0, 0). No other pickup appears for the rest of the round.
- A shield taken from it runs its normal full time (15 s player, 6 s bot), as agreed: Sudden Death no longer cuts a running shield short after its first tick.
- Tests: `shield.test.ts` (centre pickup on the first Sudden Death tick; full duration; nothing replaces it).

## Kill feed on narrow screens
- At 600 px wide and under, the kill feed starts at 156 px instead of 118 px, below the centred SUDDEN DEATH / 2X HOT ZONE banner (120 px, `hud.ts`), which it overlapped at 390 and 360. Desktop is unchanged.

## Silent new-player ease
- Bots go easy on a player's first rounds, without saying so. The server counts finished (accepted) rounds in `career:{user}` field `rounds` and sends `roundsPlayed` with the daily data; the client adds one per accepted round. `newPlayerEase` (`shared/snake/newPlayer.ts`) turns it into `world.botEase`: 1 for rounds 1 to 3, then even steps down to 0 from round 11. Guests count as new. Only rounds with the player in them get it; behind the title it is 0.
- At full ease (all numbers in `TUNING.newPlayer`): bots wait 30 s longer before they may hunt you, build up twice as slowly, never pass half aggression, skip their safety check 3x as often, and treat your head as something to steer clear of within 260 px whatever your size. Scoring is untouched.
- Measured with a scratch sim (16 to 24 full rounds each, ease 0 vs 1): a blind orb-chaser 20.8 -> 17.5 deaths a round; a late-reacting beginner 12.9 -> 11.5 deaths, first death 60 -> 63 s; a skilled bot-brain player 1.5 -> 1.4. The effect is modest because beginners mostly die steering into bodies, not from being hunted. A smaller head hitbox was tried and dropped: it applies to every snake, so it did not help.
- Tests: `newplayer.test.ts`.

## Gold Crown Wyrm is now Gilded Fang
- Its crown looked like the leader's and yesterday's champion's crowns, so the crown is now theirs alone. The skin is Gilded Fang: a metallic gold body (`skinGildA` to `skinGildB`), darker diamond scales along the back (`skinGildScale`, texture `scale`), and two curved gold horns on the head (texture `horns`, both drawn in `skinArt.ts`). One horn shape (`HORN` in `shared/skins.ts`) feeds both the arena texture and the picker SVG. Same unlock (finish #1 in a round).
- Unlike the other renames, the id changed too: `gold-crown` -> `gilded-fang`. `LEGACY_SKIN_IDS` maps the old id everywhere one is read (`parseSkin`, `skinById`), so stored ghost runs and old clients in live rooms still work. The server rewrites a player's saved data the first time it reads it: the kept-skins hash field moves to the new id (old field deleted), and an equipped `gold-crown` is saved as `gilded-fang`. Nobody is told about a "new" skin they already had.
- The leader crown (depth 60) and champion crown (62) draw above every snake layer (about 10), so a leading or champion Gilded Fang shows horns and crown together. The tools/harness.mjs champion run is saved under the old id on purpose, to show that path.
- Its signature (golden sparks on each kill) comes with the per-skin signatures.
- Tests: `gildedfang.test.ts`.

## Skin signatures
- Each skin has one signature effect, defined with the skin (`signature` in `shared/skins.ts`); sizes, rates and lives are in `FX.signature` (theme.ts), colours are palette names. Cosmetic only: nothing in the sim reads it, so play and score are unchanged.
  - Classic: cyan spark trail while boosting. Solar Viper: flame trail while boosting, fire burst on lunge. Frost Phantom: frost mist off the body, ice-shard burst on death. Synthwave Wyrm: a ring of grid dots spreading from under the head (dots, not a hexagon: the hexagon is the Phase Shield's), neon pulse on each kill. Glitch Serpent: glitch bars flicker on lunge, pixel scatter on death. Gilded Fang: golden sparks on each kill.
- Shown on the player, ghost snakes and live players wearing the skin; never on bots (they all wear Classic and would bury the effect). A live player's lunge comes in as a message, so it is passed on too.
- Trails come off the tail (along the body they were hidden under it); mist comes off the whole body.
- Cost: one fixed pool of images (`client/signatureView.ts`), 140 on desktop and 64 on phones, with half the emit rate on phones; when it is full, new particles are skipped. Only snakes on screen emit. Lights Out dims them like the snakes.
- The picker shows "Signature: ..." under every name, locked cards included (above the unlock condition).

## Pickups overhaul and a clean home screen
- Removed: Neon Fireflies (everything, see above). Boost and lunge drops are now ordinary food (`ORB.AMBIENT`): same look, same rules, no 25 s expiry. `ORB` is just `AMBIENT` and `LOOT`. Hot zones stay (an arena event, not a pickup; your call).
- Ordinary food is a little larger and fully bright so its glow reads on the dark floor (`orbView.ts`). Death loot is unchanged, except loot from a snake the Apex Blade sliced, which is gold (`Orb.gold`) and worth `TUNING.blade.lootMul` (2x).
- Three special pickups, each a distinct shape and colour: magnet = violet horseshoe (`PALETTE.magnet`), shield = cyan hexagon (`phase`), blade = crimson-gold star (`apex`, `apexCore`). Art is drawn in code (`powerArt.ts`). At most one of each on the field, placed by `findPickupSpot` (clear of the wall, of bodies and of the other pickups; `TUNING.pickups`). One the Sudden Death wall closes in on moves.
- Magnet (`TUNING.magnet`, `powerups.ts`): player only, 6 s. Food and loot within 300 px glide into your head (`step.ts: magnetPull`), never your own reclaim orbs (`owner`). The first appears 12 s in; the next 25 s after the last one ends. Dying ends it at once, before the ghost reclaim.
- Apex Blade (`TUNING.blade`): player only, 6 s, first at 30 s, then 35 s after the last ends. Never spawns in Sudden Death; one running ends when Sudden Death starts. In `combat.ts`: your head on any unshielded body (tail too) kills that snake (cause `slice`, feed says "sliced"); you win every head-to-head against an unshielded snake. Walls still kill you, and a snake that rams your body dies as usual (the normal rule; your call over "the body is a weak spot"). A shielded snake cannot be sliced: you pass through each other.
- Shield: unchanged, plus a wall bounce (`shield.ts: bounceOffWall`). A shielded snake touching the wall is put back just inside and its heading mirrored off the wall, turned at least `bounceMinDegrees` (25) inward; `bounceCooldown` (0.15 s) means one `shield-bounce` event (cyan ripple, short sound) per bounce. Sudden Death too. Bots that hold a shield bounce as well.
- Live players: they run their own pickups on their own screens. Only their own client can kill their snake, so your blade does not slice a live player.
- Bots never take the magnet or blade, and those never spawn without a player (so the title screen's arena stays clean) or in training.
- HUD: one pill per active pickup in a row near the score ("SHIELD 12", "MAGNET 4", "APEX 3"), blinking in the last stretch, raised above the lives row (the old shield pill overlapped it on phones).
- In-game explaining: each pickup's name and one line hang beside it the first time it appears in a round, for `TUNING.pickups.explainSeconds`. The shield's no longer uses `localStorage`.
- Home screen: only the corner buttons, the two top pills, the title and the console. The controls strip that ran along the bottom moved into the ? card (`ui/helpCard.ts`, `help.css`): controls, a legend (orbs, magnet, shield, apex, with icons from `icons.ts`) and "Replay training". It closes with X, a tap outside, or Escape. The ? button no longer starts training directly.
- Tests: `powerups.test.ts` (14 cases). The old "walls still kill while shielded" test is replaced by the bounce tests.

## The ? card, polished
- Header row: "HOW TO PLAY" and the round X share one line; the card has 20 px padding. A 1 px divider (snow at 8%) sits above "ON THE FIELD".
- Legend icons use the pickups' real colours (`help.css`, from theme.ts variables): a lime orb, a violet magnet with white pole tips, a cyan hexagon, a crimson star with a gold core. Each name is in its accent colour.
- Pickup rows are a 3-column grid (20px icon, 72px name, description), so every description starts on the same line. The controls rows have no icon and a longer key ("Right-click / Shift"), so they get their own aligned two-column grid (140px key, action).
- "Replay training" is now "Play training", with a replay icon (Lucide rotate-ccw), a faint cyan border and a soft cyan glow on hover or keyboard focus.
- Final polish: each control is a row with its input as a small glass keycap (snow 6% fill, 12% border, 6px radius) and the action right beside it in slate, no column gap. Each pickup icon sits in a 26x26 rounded badge tinted 10% with its own colour and a soft glow in it (`--k` in `help.css`). The button uses a play icon (Lucide "play"), a faint cyan glass fill (phase 8%) and a phase 30% border, with the hover glow kept.

## Fair Sudden Death deaths
- Second Wind (`TUNING.secondWind`, `combat.ts: secondWind`): in Sudden Death a crash by the player that would kill them instead spends one life, keeps them in place at `massFraction` (75%) of their length and gives `phaseSeconds` (2.5 s) of the shield's phase: through snakes, off the wall, the cyan bubble, and the HUD's SHIELD pill. A shield already running longer is kept. No death event, no ghost: a `second-wind` event brings a gold and cyan flash, a short rising sound and a "SECOND WIND - N LIVES LEFT" callout over the snake (sized to fit a phone and kept inside the view).
- It needs `minLives` (2) lives, so it never spends the last one. On the last life a Sudden Death crash is handled as before: ghost reclaim, and if that fails the round ends. Outside Sudden Death nothing changed. Bots and ghost snakes get no Second Wind.
- Score: already safe. The round score is peak length + kills (+ snips and bonuses), and `peak` only ever rises (nothing resets it on death, respawn or Second Wind), so a late death cannot lower it. A test pins this.
- Forgiving wall (`TUNING.collision.wallEdge`, 0): the wall kills only once the head's centre is past the wall line, not when the edge of the head touches it. Applies to every snake. The shield's bounce still turns you at the head's edge.
- Balance (tools/botsim.mjs, mixed policy, 12 rounds): before, kills 1.3 and deaths 1.7 a round; after, kills 2.0 and deaths 0.7. Players win more, as intended.
- Tests: `secondwind.test.ts` (7 cases); the Sudden Death player test now covers the last-life path and an ordinary respawn; two wall tests start the snake where its centre crosses the line.

## Live play: realtime budget and diagnostics
- Devvit's documented limits (devvit-docs FAQ, "Limits and Policies"): realtime 1 MB per message and 100 messages a second per installation, shared by every channel; server requests 30 s, 4 MB. Not documented: per-channel limits, a cap on subscriptions, latency, mobile-app behaviour, what happens over the cap.
- Our cost: every live player posts 4 states a second and the server relays each as one realtime message, plus emotes (at most one per 2 s). The old public rooms (9 players x 20 rooms) could ask for about 810 messages a second; about 25 live players would already hit the cap, after which sends fail and the live layer turns itself off.
- Now: rooms of 4 (`LIVE.roomSize`) and 3 rooms per day post (`LIVE.maxRooms`), so at most 12 live players in the subreddit. With every room full that is about 54 messages a second (`liveBudget()`), under 60% of the cap (`LIVE.publicShare`), leaving room for other channels such as private rooms. A test holds the budget. Player 13 onwards gets "rooms full" and plays with ghosts and bots, as before; a slot frees up 5 s after a player leaves.
- Diagnostics (`server/core/liveLog.ts`): each join is logged ("live join <channel> slot N, M others already in the room"), a refused join is logged, and relayed messages are counted per channel and logged as one line every 10 s (sent, failed, rate, and by kind: s state, j join, d death, e emote, l leave). No user ids or names. The local harness logs the same lines. Gameplay is unchanged.
- Live play has not yet been confirmed in a real Reddit post; these logs are for that test.

## Play with a friend
- Two players only, on the existing live layer: no shared simulation. Each player keeps their own bots, orbs and pickups; the friend is a live snake (LIVE tag, u/name) as in public rooms, and each client decides its own deaths.
- Home screen: a quiet "Play with a friend" link under PLAY, inside the existing panel (no new card). It opens a 340px popover in the How to play card's glass, with Create | Join tabs. The backdrop follows `visualViewport`, so the card stays above a phone keyboard.
- Codes (`shared/privateRoom.ts`): 4 letters from A-Z without O and I (digits are never used, so no 0/1 either). Typing is forgiving: lower case becomes capitals, other characters are dropped, a pasted code fills all four boxes, and the 4th letter submits.
- Server (`core/privateRoom.ts`, one handler `core/privateApi.ts` used by the Devvit route and the local harness): the room is one JSON value at `private:{code}`, claimed with SETNX. Its lifetime is set out under "Friend room codes" below. Only the host sets the mode and starts; only the two members can see it or join its match. Joining your own code, a full room, or an unknown or expired code is refused with a clear message.
- Each match runs in its own live space `p{code}{match}`: its own Redis room and its own realtime channel (`vr_p{code}{n}_1`). It is relayed and logged like the public rooms.
- Realtime budget: at most `PRIVATE.maxActive` (4) friend matches at once (a sorted set of end times), alongside the public rooms, now 2 rooms of 4. Worst case: (8 + 8 players) x 4.5 messages a second = 72 a second, under 75% of Devvit's 100 (a test holds this). A 5th START gets "Lots of friend matches are running right now. Try again in a minute." A host leaving frees the slot at once.
- Co-op (`world.coop`): the player and the live snake skip each other in combat (head-to-head, body, tail) and a partner's snip message is ignored. Both heads get a matching cyan ring. Rivalry: the normal rules.
- Off-screen friend: a small cyan arrow at the screen edge pointing to them, with their name (`friendView.ts`). If their join message was missed, the snake still gets the friend's name and skin.
- Scores: a friend round never opens a board round (no `/round-start`), never submits, and skips mission checks. START also deletes any open solo round for both players, so nothing from a friend match can reach the board, team totals or missions (tested). Each player's final score goes only to `privateres:{code}:{match}`, for the summary.
- 0:00 (or out of lives): the match summary shows both scores, the team total in Co-op (or who won in Rivalry), Rematch and Home. If the friend is still playing it says so and fills their score in when it arrives. The host's Rematch starts the next match for both; the friend's Rematch waits for the host, and joins at once if the host already started. Home leaves the room.
- Problems: when the code expires with no friend in, "Friend didn't join" shows with Play solo and Cancel (see below). A friend who disconnects disappears after 5 s (the live layer's staleness rule) and a bot comes back. If live play switches itself off in a friend match, a small "Live connection lost" note shows above the score.
- Logs (devvit logs): "private create CODE", "private join CODE: 2/2", "private start CODE match N (mode), k/4 friend matches running", "private leave CODE", and the live join and relay lines for the match's channel.
- Tests: `private.test.ts` (codes, create, join, expiry, start rules, the match channel, the budget cap, scores kept off the board and team totals) and `coop.test.ts` (Rivalry crash kills; Co-op passes through; partner snips ignored).

## Friend room codes: 5 minutes, with a countdown
- A code is good for `PRIVATE.codeSeconds` (300 s) from when it was made, while the room waits for a friend. Polling no longer stretches it. The room stores `expiresAt`, and every status says `expiresIn` (seconds left, 0 once expired, null once both are in), so the device's clock never decides.
- The waiting screen shows "Code expires in 4:32" under "Waiting for friend... 1/2". In the last `renewSeconds` (30 s) the countdown turns pink and a "New code" button appears: it leaves the old room and makes a new code in place, without closing the popover.
- "Friend didn't join" (Play solo / Cancel) appears only when the code actually runs out, not after a fixed wait.
- An expired room is kept in Redis `expiredNoticeSeconds` (1 h) longer, so a late join gets "That code has expired. Ask your friend for a new one." Unknown codes ("No room with that code. Check the letters with your friend.") and closed rooms ("That room has closed. Ask your friend for a new code.") each get their own message.
- With both players in, the code no longer matters: the room stays open `pairedSeconds` (600 s) past the last poll, and the popover polls every second, so it lasts until START. A match then keeps it for the round plus `afterRoundSeconds`. If the friend leaves before START, the host's code gets a fresh 5 minutes.
- Tests (private.test.ts): the countdown and expiry at 5:00 despite polling; joining at 4:59 works and the pair's room then outlives the 5 minutes; the separate messages for unknown, closed and expired codes; the fresh 5 minutes after a friend leaves.

## Friend rooms: Rematch goes back to the lobby
- Rematch no longer starts the next match by itself. Each player who presses it goes back to the same room's lobby (same code, both still in), with both names and snakes and the Co-op | Rivalry switch on the last mode. The host can switch it (the friend sees it on the next poll) and presses START. The friend sees "Waiting for host to start...".
- The server keeps `back1` / `back2` per room: the match each player last came back from. Status sends `back: {1, 2}`. START needs both back. Before the first match, joining counts as being in the lobby.
- If only one has pressed Rematch, the lobby shows the other as "DECIDING...", START is greyed out with "Waiting for u/name to come back...", and the other's summary shows "u/name wants a rematch" with Join (goes to the lobby) and Leave (leaves the room).
- If the friend leaves, the host gets "Friend left" with Play solo and Home, in the lobby or on the summary. If the host leaves, the friend gets the same.
- The lobby has no 5-minute limit once both are in: polls keep the room open (see "Friend room codes"). Tests: `src/server/rematch.test.ts`.

## Play with a friend: out of Beta
- After a two-device test with a friend on Reddit, the BETA label is gone from the home screen link (now just "Play with a friend"), the popover title and the match summary. The layout is otherwise unchanged.

## Champion picks tomorrow's rule
- When yesterday's #1 opens the game, a small one-time card ("You were yesterday's champion! Choose tomorrow's arena rule") offers three rules, `ruleOptions(day)` (the same three all day, from the date). One tap saves the pick under tomorrow's date (`rule:{day}`, JSON {id, by}). The card shows once per day on that device (closing it counts).
- The server checks the caller is really yesterday's #1 (`yesterdaysChampion`), the pick is one of the three, and it is the first pick (setNX). It refuses once tomorrow's post exists, so the title can never disagree with the rule.
- `ruleFor(day)` is now the one source of a day's rule: the champion's pick, or `modifierFor(day)` from the date. Scoring, daily info (`modifier`, `ruleBy`), the post title ("Viper Rush - Day 12: Turbo Day (Rule chosen by u/name)"), the Post my run text and the splash line all use it. The client trusts the server's `modifier` and only falls back to the date while offline.
- No pick by the time the daily post is created: the usual rule from the date, no "chosen by".
- Local testing: `CHAMP=alice` (with SEEDRUNS=1) makes that ?as= user yesterday's #1 in the harness.

## Living snakes and the Daily Raid Boss
- Eyes look around: the pupils are their own sprite (`pupils.png`; `eyes.png` is now just the whites, both exported from artgen.ts). Your snake watches the nearest head in range; others watch you when close, else look where they are turning (`lifeView.ts`, values in `TUNING.life`).
- Swallow bulge: each meal sends a bulge from head to tail (bigger for loot), at most `bulgeMax` per snake. Drawn only; the simulation is unchanged.
- Hit-stop: taking a snake down holds the screen still for `hitStopKill` (0.07 s), `hitStopBoss` (0.16 s) for the Raid Boss. It uses the same freeze as a snip.
- Daily Raid Boss: in board rounds (not friend matches), yesterday's champion's ghost is the Raid Boss: `TUNING.raidBoss.scale` (1.5x) as thick, drawn and hit; molten gold (`RAID` in theme.ts) over any skin; and `lootMul` (3x) loot, all gold, when it dies. Once per round, since a slain ghost stays down. Never in a player's first-ever round (`minRoundsPlayed`). A banner says "TODAY'S RAID BOSS ... TAKE THEM DOWN FOR 3x LOOT" when it comes into view, after the rule banner has gone, and "RAID BOSS DOWN" when you get it.
- Harness: `ROUNDS=alice:2` records finished rounds for a test user, so the Raid Boss shows without playing a round first.

## Daily recap comment
- The single comment the app posts under each day's post (it used to be just the Team War line) is now a recap, built by `core/recap.ts`, one line each, blank lines between:
  1. "Yesterday's champion: u/ann with 912 points"
  2. "Top ghost hunter: u/bob's ghost took down 3 Redditors" (new per-day tally `hunts:{day}`, counted from the same ghost-kill reports as before)
  3. "Today's Raid Boss: u/ann. Take them down for 3x loot" (only if the champion's run was kept, so the boss can really appear)
  4. The Team War result, as before
  5. "Today's rule: Turbo Day, chosen by u/name" (only when the champion chose it)
- Lines with no data are left out; with nothing at all there is no comment. Still exactly one comment a day, never a reply to anyone, and a failure never stops the post.
