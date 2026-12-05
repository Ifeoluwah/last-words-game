# Requirements: Last Words

A daily one-screen pixel platformer on Reddit (Devvit Web + Phaser). When you die you may leave a
40-character gravestone message where you fell. Later players see, rate and (mis)trust those graves.

Terms: **day** = UTC date `YYYY-MM-DD`. **grave** = a user's message at a death position.
**net votes** = upvotes minus downvotes.

## R1 Daily level and rotation
1. WHEN a post is opened THE SYSTEM SHALL load the level for the day stored for that post, not today's.
2. THE SYSTEM SHALL pick the level as `levels[dayNumber % levels.length]`, with `dayNumber` counted from `config:launchDay` (set on first run).
3. THE SYSTEM SHALL compute days, day numbers, level choice and Sunday modifier in one shared helper used by client and server.
4. THE SYSTEM SHALL ship at least 3 levels as JSON data (5 if time allows). Pieces: spawn, platforms, spikes, moving platforms, fake doors, fake spikes, goal (+ optional gate).

## R2 Gameplay
1. Left, right and jump with keyboard (arrows/WASD + Space) and on-screen touch buttons (touch devices only).
2. Physics SHALL use a fixed 60 Hz timestep so desktop and mobile behave identically.
3. Touching a spike or fake door, falling out of the level, or being crushed SHALL kill the player. Fake spikes are harmless.
4. Reaching the goal SHALL show "You made it. You died X times." and record a clear.
5. Skipping the death panel SHALL respawn in under 1 second (Space/Enter or one tap).

## R3 Graves
1. On death the player MAY enter text (max 40 chars) or tap a preset chip (tap submits at once), or skip.
2. A death without text SHALL increment `deaths` and create no grave.
3. A user SHALL have at most one active grave per day; a new grave replaces the old one, its votes included.
4. The server SHALL return the top 200 graves by ranking, hiding any with net votes <= -10.
5. Standing within ~32 px of a grave SHALL show its message. Tapping/clicking a grave opens a card with message, author, score, thumbs up/down. No hover-only features.
6. Graves SHALL be bucketed on a 16x16 grid: top 3 by score per cell, plus a count marker for mass graves that cycles messages when inspected.
7. Opacity SHALL map score to alpha in [0.25, 1.0], with a glow for high scores. The player's own grave has a distinct marker.
8. Each death cause (`spike`, `door`, `fall`, `crush`, `other`) has its own gravestone look.

## R4 Voting
1. One vote per user per grave: up (1), down (-1), clear (0); tapping the same vote again removes it.
2. A user SHALL NOT vote on their own grave.
3. Votes update the grave score and the ranking `createdAtSeconds + netVotes * 3600` atomically.
4. The client SHALL update optimistically and roll back with a toast on error.

## R5 Server validation and safety
1. The server SHALL take user identity only from the Devvit request context.
2. `x`, `y` SHALL be numbers inside the level bounds; `cause` one of the allowed list; `echo` at most 15 in-bounds points.
3. Text SHALL be trimmed, stripped of control chars and HTML, whitespace-collapsed, capped at 40 chars, and rejected if empty.
4. Text SHALL pass a blocklist (slurs, hate speech, URLs, emails, phone numbers, `u/` and `r/` mentions) kept in one server file.
5. Rate limits: about 10 graves/min and 30 votes/min per user, returning a polite error.
6. Per-day keys SHALL expire after about 14 days. `graves:{day}` is trimmed to 2,000.
7. Moderators SHALL be able to remove a grave by id and wipe a day's graves from menu actions.

## R6 Posts and scheduling
1. A scheduler job SHALL create "Last Words — Day N: {level}" daily at 00:05 UTC; `post:{day}` guards against duplicates.
2. A moderator menu action SHALL create today's post with the same guard.
3. The inline preview SHALL show Day N, level name, death count, yesterday's top grave and a graveyard heatmap.

## R7 Counters and screens
Deaths and clears per day are counted with `hIncrBy`. Splash shows Day N, level, deaths, yesterday's top grave. Clear screen says "come back tomorrow for Day N+1".

## R8 Platform
Runs in the Reddit mobile webview and desktop, scaled with `Phaser.Scale.FIT`, 60 fps with 200 graves.

## R9 Fun layer (after the core ships)
Tier A: death juice; cause skins; quick chips; reputation badges; vote reactions; "while you were gone" hook.
Tier B: hivemind gate; Sunday cursed modifiers; ghost echoes; auto-eulogy comment (user-initiated only, once/day); graveyard heatmap.
Each has a minimum version; extras go to `docs/ROADMAP.md`.

## Out of scope (MVP)
Level editor, community levels, ghost replays, leaderboards, cosmetics, sound beyond one or two effects.
