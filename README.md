# 🐍 Viper Rush

**The daily snake arena, inside Reddit.**

Viper Rush is a slither.io-style arena game that runs inside a Reddit post, built on **Devvit Web** with **Phaser 4** and **TypeScript**. Every day brings a new post, a new arena rule, a new mission and a fresh leaderboard. The snakes you fight are real Redditors: some play live alongside you, and the rest are ghost replays of other players' best runs from that day.

- **Play:** [r/ViperRush](https://www.reddit.com/r/ViperRush/)
- **App page:** [developers.reddit.com/apps/viper-rush](https://developers.reddit.com/apps/viper-rush)
- **Built for:** Reddit's Game of the Day Hackathon (2026)

![Viper Rush title screen](docs/media/splash.png)

![Gameplay](docs/media/gameplay.gif)

---

## Contents

- [Why it's fun](#why-its-fun)
- [How to play](#how-to-play)
- [Features](#features)
  - [Game modes](#game-modes)
  - [The daily cycle](#the-daily-cycle)
  - [Pickups](#pickups)
  - [Death is a comeback](#death-is-a-comeback)
  - [Sudden Death](#sudden-death)
  - [Play with a friend](#play-with-a-friend)
  - [Live players](#live-players)
  - [Skins and signatures](#skins-and-signatures)
  - [New players](#new-players)
  - [Polish](#polish)
- [Scoring](#scoring)
- [Architecture](#architecture)
- [Data model (Redis)](#data-model-redis)
- [API routes](#api-routes)
- [Running it](#running-it)
- [Testing](#testing)
- [Tuning](#tuning)
- [Moderation](#moderation)
- [Project history](#project-history)
- [Credits and licence](#credits-and-licence)

---

## Why it's fun

| | |
|---|---|
| **Every snake is a real Redditor** | Live players share your arena in real time. Every other snake is a ghost replay of a real player's best run that day. |
| **A new game every day** | One of five arena rules each day, one mission and a fresh daily leaderboard. Yesterday's #1 picks the rule. |
| **Bosses with names** | Yesterday's champion comes back as today's molten-gold **Raid Boss**, 1.5× bigger and worth 3× loot. |
| **Your run keeps playing** | Your best run becomes a ghost in other people's arenas, and the game tells you how many Redditors it took down while you were away. |
| **Death isn't the end** | Die and you become a fast ghost for 4 seconds. Reclaim your own orbs and you come back in the same spot. |
| **Play together** | Team War splits the subreddit into Team Upvote vs Team Downvote. Friend rooms let you play a Co-op duo or a Rivalry match with one 4-letter code. |
| **Under three minutes** | Rounds last 3 minutes, with a closing wall in the last 45 seconds. |

---

## How to play

| Input | Desktop | Phone |
|---|---|---|
| Steer | Move the mouse | Left thumb |
| Boost (costs length) | Hold click or **Space** | Hold the right side |
| Lunge (short dash, cooldown) | Right-click or **Shift** | LUNGE button |
| Emotes (GG, NICE, RIP, OOF) | Keys **1** to **4** | — |
| Pause | **Esc** or **P** | Pause button |

**Goal:** grow as long as you can, eat other snakes, and snip glowing tails.

- **Eat orbs** to grow.
- **Crash into a body** and you die; **make others crash into yours** and you eat their loot.
- **Bite the glowing tail** (the last 10% of a snake) to **snip** it: you steal 15% of its length and it can't boost for 1.5 s.
- **Hot Zones** appear three times a round and give double orbs.
- Your score is your **best moment** (peak length plus kills, snips and bonuses). Dying never lowers it.

New players get a ~20 second guided training on their first PLAY (steer, boost, bite the tail, lunge). The **?** button on the home screen opens the How to Play card, and **Play training** replays it any time.

---

## Features

### Game modes

```mermaid
flowchart LR
    Home([Home screen]) --> Toggle{Mode toggle<br/>above PLAY}
    Toggle -->|Team War| TW[Drafted to the team<br/>with the lower total<br/>locked for the day]
    Toggle -->|Solo Rush| SR[No team<br/>personal board only]
    Home --> Friend[Play with a friend]
    Friend --> Coop[Co-op duo<br/>pass through each other]
    Friend --> Riv[Rivalry<br/>normal combat]
    TW --> Arena[(Shared 16-snake arena)]
    SR --> Arena
```

- **Team War** (default): your first Team War round of the day drafts you, server-side, onto whichever team has the lower total, and you stay on it for the day. Eating a rival scores **+50** (Rival KO), and while your team is behind, every point earns **+20%** (underdog bonus). Each round adds to the team bar, and the arena floor tints toward the leading team.
- **Solo Rush:** no team and no rival bonuses. It's just you and the daily board, with your best score, best kills and rank shown.
- **Play with a friend:** a private 2-player room (see [below](#play-with-a-friend)).

### The daily cycle

Every UTC day is a new game. At 00:05 UTC the scheduler creates the day's post and its recap comment.

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler (00:05 UTC)
    participant R as Redis
    participant P as Reddit post
    participant C as Yesterday's #1

    Note over C,R: During day N-1
    C->>R: Opens the game: "You were yesterday's champion!"<br/>picks 1 of 3 rules for day N (rule:{N})
    Note over S,P: Day N begins
    S->>R: ruleFor(N): champion's pick, else hash of the date
    S->>P: Create "Viper Rush - Day N: Turbo Day (Rule chosen by u/name)"
    S->>R: Read yesterday's board, hunts, team totals
    S->>P: Post one daily recap comment
    Note over P: All day: same rule, mission and board for everyone
```

**Arena rules** (one per day; all five defined in `src/shared/daily.ts`):

| Rule | Effect |
|---|---|
| Tail Frenzy | Snips are worth 2× (10 points) |
| Turbo Day | +30% speed for everyone |
| Feast Day | 2× orbs on the field |
| Lights Out | Dark arena: snakes are lit only by their own glow |
| Big Hot Zones | Hot Zones are 1.8× wider |

**Daily missions:** one of Snip 3 tails, Snip 5 tails, Reach length 100, Reach length 150, Eat 3 snakes or Survive Sudden Death.

**Champion picks the rule:** when yesterday's #1 opens the game, a one-time card offers three rules for tomorrow. The server checks they really are yesterday's champion, that the pick is one of the three, and that it's the first pick. Once tomorrow's post exists, picks are refused, so the post title always matches the rule.

**Daily Raid Boss:** in board rounds, yesterday's champion's ghost becomes the **Raid Boss**. It's drawn in molten gold over any skin, 1.5× thicker (it's also hit as 1.5× thicker), and it drops 3× loot, all gold, when it dies. A banner announces it ("TODAY'S RAID BOSS ... TAKE THEM DOWN FOR 3x LOOT") and "RAID BOSS DOWN" when you get it. It never appears in a player's first-ever round.

**Daily recap comment:** the app posts exactly one comment under each day's post. Each line appears only if there's data for it:

1. Yesterday's champion: u/ann with 912 points
2. Top ghost hunter: u/bob's ghost took down 3 Redditors
3. Today's Raid Boss: u/ann. Take them down for 3x loot
4. The Team War result
5. Today's rule: Turbo Day, chosen by u/name

**Ghost snakes:** your best run of the day is recorded (10 samples a second, about 14 KB a round) and joins the top 20. Other players' arenas pull up to 8 random runs from that top 20 (never their own), plus yesterday's champion, and up to 6 of them replace bots. If a ghost kills you, its owner's counter goes up. They'll see how many Redditors their ghost took down the next time they open the game.

**Post my run** (from the results screen) posts a challenge comment as you, once a day, built on the server from your stored best. Posting also puts a **BOUNTY** on your ghost: anyone who kills it gets **+10** extra.

### Pickups

At most one of each pickup is on the field at a time. Each has its own shape and colour, so you can read it at a glance.

| Pickup | Look | Effect | Duration |
|---|---|---|---|
| **Phase Shield** | Cyan hexagon | Phase through every snake's body; bounce off the wall instead of dying | 15 s (bots 6 s) |
| **Magnet** | Violet horseshoe | Food and loot within 300 px glide into your head | 6 s |
| **Apex Blade** | Crimson-gold star | Your head slices through any unshielded body; you win every head-to-head. Sliced snakes drop gold 2× loot | 6 s |

- The first time a pickup appears in a round, its name and a one-line explanation hang beside it.
- An active pickup shows as a pill near your score ("SHIELD 12", "MAGNET 4", "APEX 3") and blinks near the end.
- Bots never take the magnet or the blade. They detour for a shield only now and then, so players usually get there first.

### Death is a comeback

You have **3 lives** per round.

```mermaid
flowchart TD
    A[Crash] --> SD{Sudden Death<br/>and 2+ lives?}
    SD -->|Yes| SW[SECOND WIND<br/>lose a life, keep 75% length<br/>2.5 s phase]
    SW --> Play[Keep playing]
    SD -->|No| G[Become a fast ghost for 4 s<br/>0.5 s slow-mo + zoom kick]
    G --> R{Collected 40% of<br/>your own death orbs?}
    R -->|Yes| Rev[Revive on the spot at 50% length<br/>life kept]
    Rev --> Play
    R -->|No| L[Lose a life]
    L --> Left{Lives left?}
    Left -->|Yes| Card[Respawn card:<br/>Killed by X · lives left]
    Card -->|Tap / Enter| Play
    Left -->|No| Res[Results screen]
```

- Spawning and reviving give 2 s of blinking protection.
- Survive to 0:00 and you earn **+30 per life left**.
- On your last life your glow and halos pulse red.
- **Revenge:** the ghost or live player that last killed you is marked; get them back for **+15**.

### Sudden Death

The last **45 seconds** of every round:

- The wall closes in, stopping at 45% of the arena, so the final showdown still has room.
- Bots and ghosts no longer come back: the field only thins out.
- One Phase Shield appears at the centre of the arena.
- **Second Wind:** a crash costs a life but keeps you alive and in place (needs 2+ lives).
- The wall only kills once your head's centre crosses it, which makes wall deaths fairer.

### Play with a friend

Private 2-player rooms on the live layer, with a 4-letter code (no O or I, so nobody confuses them with 0 or 1).

```mermaid
stateDiagram-v2
    [*] --> Waiting: Host creates code
    Waiting --> Waiting: "Code expires in 4:32"<br/>New code in the last 30 s
    Waiting --> Expired: 5 minutes, nobody joined
    Expired --> [*]: Play solo / Cancel
    Waiting --> Lobby: Friend enters code
    Lobby --> Lobby: Host switches Co-op / Rivalry
    Lobby --> Match: Host presses START
    Match --> Summary: 0:00 or out of lives
    Summary --> Lobby: Both press Rematch
    Summary --> [*]: Home
    Lobby --> Waiting: Friend leaves (fresh 5 minutes)
```

- **Co-op duo:** you pass through each other, both heads wear a matching cyan ring, and the summary shows your team total.
- **Rivalry:** normal combat, and the summary shows who won.
- An arrow at the screen edge points to your friend when they're off screen.
- Friend matches **never touch** the daily board, team totals or missions.
- Clear messages for expired, unknown and closed codes. A friend who disconnects is replaced by a bot after 5 s.

### Live players

```mermaid
sequenceDiagram
    participant A as Client A
    participant S as Devvit server (Hono)
    participant R as Redis
    participant RT as Realtime channel vr_{day}_{room}
    participant B as Client B

    A->>S: POST /api/live/join
    S->>R: Find a room with space (hash, 5 s expiry)
    S-->>A: slot, channel, who's already there
    loop 4 times a second
        A->>S: POST /api/live/state (12-char packed state)
        S->>R: Refresh entry
        S->>RT: realtime.send (stamped with A's slot)
        RT-->>B: State → drawn 0.35 s behind, smooth glide
    end
    A->>S: POST /api/live/event (death / snip / lunge / emote)
    S->>RT: Relay
    RT-->>B: Loot spills, kill feed line
```

- **Each client runs its own world.** The simulation is deterministic and local; live snakes are a thin overlay that replaces bots one for one, so the arena always holds about 16 snakes.
- **Clients only receive; the server sends.** Devvit realtime is server → client, so every message goes through the server, which validates it and stamps the sender's slot. User IDs never leave the server.
- **Each player's own client decides their death.** A live snake can only die on its owner's screen; tail snips are reported by the biter and applied by the victim.
- **Within budget:** public rooms of 4 × 2 rooms, plus up to 4 friend matches. Worst case is about 72 messages a second, under 75% of Devvit's 100 per installation, and a unit test enforces this.
- **Graceful fallback:** if joining, posting or the socket fails (or goes quiet for 5 s), live play switches itself off, bots come back, and the round carries on without a hitch.

### Skins and signatures

Skins are purely cosmetic and unlock by playing. Each has one **signature effect**.

| Skin | Unlock | Signature |
|---|---|---|
| Classic | Start | Cyan spark trail while boosting |
| Solar Viper | 10 kills | Flame trail while boosting, fire burst on lunge |
| Frost Phantom | 10 tail snips | Frost mist trail, ice-shard burst on death |
| Synthwave Wyrm | Play 3 days in a row | Neon grid ripple, neon pulse on each kill |
| Glitch Serpent | Complete 5 daily missions | Glitch flicker on lunge, pixel scatter on death |
| Gilded Fang | Finish #1 in a round | Golden sparks on each kill (gold body, scales, horns) |

Ghosts wear the skin their player had on, and the skin picker shows live SVG previews.

**Living snakes:** eyes track the nearest head, every meal sends a swallow bulge down the body, and kills briefly freeze the screen (longer for the Raid Boss).

### New players

- **Training** on the first PLAY. It's skippable and can be replayed from the ? card.
- **Smart hints** the first time something matters: a BITE THE TAIL ring, a line from your ghost to your orbs, and a Sudden Death warning.
- **Silent new-player ease:** for the first 3 rounds, bots wait longer before hunting you and never reach full aggression. This fades out by round 11. Scoring is untouched.

### Polish

- **Sound** made entirely with the Web Audio API (no audio files): orb blips that climb in pitch with combos, boost hum, snip, clock pulses and a final 10-second tick. Capped at 8 voices.
- **Auto-pause** on tab switch, window blur or scrolling the post out of view. Resuming runs a 3-2-1 with brief protection.
- **Fair scoring with pause:** the server checks scores against active play time, so pausing changes nothing.
- **Layouts** for desktop and phone (tested at 1920, 1366, 390 and 360 px wide).
- **All art drawn in code** and exported to PNG. No third-party art or audio.

---

## Scoring

```mermaid
flowchart LR
    Peak[Peak length] --> Sum((Round score))
    K[Kills × 10] --> Sum
    Sn[Snips × 5<br/>×10 on Tail Frenzy] --> Sum
    Sv[Survived: +30 per life left] --> Sum
    Bo[Bounty kills: +10] --> Sum
    Rv[Revenge kills: +15] --> Sum
    Sum --> M{Mode}
    M -->|Team War| T[+50 per Rival KO<br/>×1.2 if your team trails] --> Board[(Daily board<br/>keeps your best)]
    M -->|Solo Rush| Board
```

Scores are **worked out on the server** from the stats the client reports. `POST /api/round-start` stamps the start time, and `POST /api/round` checks that the stats are possible and that the claimed active play time fits inside the real time since the stamp. Only then does it keep your best.

---

## Architecture

```mermaid
flowchart TB
    subgraph Reddit["Reddit post (Devvit Web)"]
        Splash["splash.html<br/>inline feed card"]
        Game["game.html<br/>Phaser 4 + DOM overlays"]
    end

    subgraph Shared["src/shared (pure TypeScript)"]
        Sim["snake/<br/>fixed 60 Hz simulation<br/>world · step · combat · bots<br/>powerups · shield · raid · replay"]
        Rules["daily.ts · mission.ts · mode.ts<br/>team.ts · skins.ts · theme.ts<br/>live.ts · privateRoom.ts"]
    end

    subgraph Server["src/server (Hono, serverless)"]
        Routes["routes/<br/>api · daily · live · private<br/>social · menu · forms<br/>scheduler · triggers"]
        Core["core/<br/>board · runs · team · career<br/>rule · recap · live · privateRoom<br/>post · ratelimit · retention"]
        Store["core/store.ts<br/>(the only file that touches Redis)"]
    end

    Redis[(Redis)]
    RT{{Devvit Realtime}}
    RAPI[[Reddit API<br/>posts · comments]]

    Game --> Sim
    Game --> Rules
    Game -- fetch /api/* --> Routes
    Routes --> Core --> Store --> Redis
    Core --> Rules
    Core --> Sim
    Routes -- realtime.send --> RT -- connectRealtime --> Game
    Core --> RAPI
```

**Principles**

- **One simulation, shared.** The game logic is pure TypeScript in `src/shared/snake/`, with a fixed 60 Hz step and seeded randomness. The client renders it, the server uses it to validate, and the tests run it headless.
- **One place for each thing.** Every tunable number is in `tuning.ts` or `constants.ts`, every colour in `theme.ts`, every icon in `icons.ts`, every skin in `skins.ts`, and every daily rule in `daily.ts`.
- **Only `core/store.ts` talks to Redis.** An in-memory store (`memoryStore.ts`) with the same interface powers the tests and the local harness.
- **Never block the frame loop.** Network calls have timeouts, at most one state post is in flight at a time, and any failure degrades to offline play.

### Project layout

```
src/
├── client/                 Phaser scene, DOM overlays, input, sound, views
│   ├── scenes/Arena.ts     The game scene
│   ├── ui/                 Title, results, help card, skin picker, friend popover, icons
│   ├── liveNet.ts          Live layer (join, post state, receive)
│   ├── snakeView.ts …      One view file per thing drawn (snakes, orbs, shields, ghosts…)
│   ├── sound.ts            Web Audio sound effects
│   ├── splash.html/.ts     Inline feed card
│   └── game.html/.ts       Full game entry
├── server/
│   ├── index.ts            Hono app
│   ├── routes/             HTTP endpoints
│   ├── core/               Game logic on the server + store.ts (Redis)
│   └── *.test.ts           Unit tests (node:test)
└── shared/
    ├── snake/              The simulation
    ├── daily.ts            Arena rules
    ├── mission.ts          Daily missions
    ├── skins.ts            Skins and signatures
    ├── theme.ts            Every colour
    ├── live.ts             Live-play numbers and wire format
    └── privateRoom.ts      Friend-room numbers
tools/                      Local harness, headless smoke tests, bot sims, art export
docs/                       Decisions, roadmap, testing notes, media
public/assets/              Sprites (generated), fonts
```

---

## Data model (Redis)

Devvit Redis supports hashes, sorted sets and strings (no plain sets, lists or pipelining). Per-day keys expire after **14 days** and per-user keys after **90 days**.

| Key | Type | Holds |
|---|---|---|
| `board:{day}` | zset | userId → best score |
| `names:{day}` | hash | userId → username |
| `kills:{day}` | hash | Best kills (Solo Rush card) |
| `runs:{day}` | zset | Top 20 runs by score |
| `run:{day}:{userId}` | hash | Recorded path and skin of a run |
| `best:{day}` | hash | Each player's stored best (for Post my run) |
| `mission:{day}` | hash | userId → 1 when the mission is done |
| `teamof:{day}:{user}` | string | Team for the day (set-if-absent) |
| `teamscore:{day}` | hash | Team totals |
| `bounty:{day}` | hash | Players who posted their run |
| `hunts:{day}` | hash | Ghost kills per run owner (recap) |
| `rule:{day}` | string | Champion's rule pick `{id, by}` |
| `roundstart:{userId}` | string | Round start stamp (1 h) |
| `career:{user}` | hash | Lifetime kills, snips, missions, wins, rounds |
| `skins:{user}` | hash | Unlocked skins |
| `streak:{user}` | hash | Daily streak |
| `tutorial:{userId}` | string | Training done |
| `live:{day}:{room}` | hash | Live room entries (5 s expiry) |
| `privateres:{code}:{match}` | hash | Friend match scores |

---

## API routes

| Route | Purpose |
|---|---|
| `GET /api/daily` | Today's rule, mission, board, teams, career, champion, ghost-kill count |
| `GET /api/runs` | Ghost runs for this arena (top 20 sample + yesterday's champion) |
| `POST /api/round-start` | Stamp the start of a board round |
| `POST /api/round` | Submit stats; the server validates and scores them |
| `POST /api/mission` | Mission completion |
| `POST /api/team` | Team War draft |
| `POST /api/skin` | Equip a skin |
| `POST /api/rule` | Champion picks tomorrow's rule |
| `POST /api/post-run` | Post my run (comment as the user) |
| `POST /api/ghost-kill` · `/api/ghost-kills/seen` | Ghost hunt tally |
| `POST /api/tutorial/done` | Mark training done |
| `POST /api/live/join` · `state` · `event` · `leave` | Live layer |
| `POST /api/private/*` | Friend rooms: create, join, status, mode, start, results, rematch, leave |
| `POST /internal/scheduler/daily-post` | Daily post + recap (cron `5 0 * * *`) |
| `POST /internal/menu/post-create` · `post-create-custom` | Mod menu actions |
| `POST /internal/form/create-post` | Custom post title form |
| `POST /internal/triggers/on-app-install` | First post on install |

---

## Running it

**Requirements:** Node.js 24+, a Reddit account, and the Devvit CLI (`npm run login`).

```bash
npm install
npm run check      # type-check, lint and unit tests
npm run dev        # devvit playtest on the test subreddit (dev.subreddit in devvit.json)
npm run deploy     # check + devvit upload
```

> ⚠️ `npm run launch` runs `devvit publish` and submits the app for review. Don't run it until you mean to.

- The app is registered as `viper-rush` (`name` in `devvit.json`) and installed on r/ViperRush.
- Playtest URL: `https://www.reddit.com/r/ViperRush/?playtest=viper-rush`
- Install elsewhere: `npx devvit install <subreddit> viper-rush`
- Redis data belongs to one installation, so a new subreddit starts with an empty board.

### Local, without Reddit

```bash
npm run build
node --experimental-strip-types tools/harness.mjs 5290
# open http://localhost:5290/game.html?as=alice
```

The harness stands in for Devvit (in-memory store, server-sent events in place of realtime).

| URL flag | Does |
|---|---|
| `?as=alice` | Play as a test user |
| `?mod=lights-out` | Force a daily rule |
| `?round=30` | Short round (seconds) |
| `?die=3&dies=3` | Force deaths |
| `?tut=N` | Start training at step N |
| `?hint=tail\|wall` | Force a hint |
| `?live=0` / `?livefail=1` | No live play / join then fail |
| `?at=x,y` | Start at a position |
| `?perf=1` | Frame timings |

| Harness env | Does |
|---|---|
| `SEEDRUNS=6` | Adds fake ghost runs |
| `CHAMP=alice` | Makes alice yesterday's #1 (with `SEEDRUNS=1`) |
| `ROUNDS=alice:2` | Records finished rounds (so the Raid Boss shows) |

---

## Testing

```mermaid
flowchart LR
    U["Unit tests<br/>src/server/*.test.ts<br/>node:test, in-memory store"] --> C{npm run check}
    T[tsc --build] --> C
    L[eslint] --> C
    C --> D[npm run deploy]
    S["Headless smoke tests<br/>tools/smoke-*.mjs<br/>puppeteer-core"] -.-> D
    B["Bot sims<br/>botsim · tune-bots · count-snips"] -.-> Tuning[(tuning.ts)]
```

- **Unit tests** (34 files) cover the simulation, combat, pickups, Sudden Death, Second Wind, scoring and plausibility, the board, teams, missions, the champion rule, the Raid Boss, the recap, live rooms, the realtime budget, friend rooms, rematch, co-op and more.
- **Smoke tests** (`tools/smoke-*.mjs`, needs `npm i --no-save puppeteer-core`) drive the real game in headless Chrome: title, death, lives, pause, results, live (two accounts, with the server killed mid-round), emotes, skin picker, tutorial and sound.
- **Bot sims** (`tools/botsim.mjs`, `tune-bots.mjs`, `count-snips.mjs`) play full rounds headless to balance difficulty.
- `npm run look` builds and checks the look at several screen sizes.

---

## Tuning

| What | Where |
|---|---|
| Feel and forgiveness (collisions, protection, reclaim, snip, lives, pickups, Raid Boss, new-player ease, sound) | `src/shared/snake/tuning.ts` |
| Speeds, sizes, arena radius, round length, Sudden Death | `src/shared/snake/constants.ts` |
| Daily rules | `src/shared/daily.ts` |
| Missions | `src/shared/mission.ts` |
| Live play / friend rooms | `src/shared/live.ts`, `src/shared/privateRoom.ts` |
| Colours | `src/shared/theme.ts` only |

Key numbers: 16 snakes, a 180 s round, the last 45 s Sudden Death, arena radius 1000, 3 lives, Hot Zones at 20 s / 65 s / 110 s.

---

## Moderation

- **Scheduler:** creates the daily post at 00:05 UTC, once per day, titled `Viper Rush - Day N: {rule}` (plus `(Rule chosen by u/name)` when the champion picked it), and posts the recap comment.
- **Mod menu** (subreddit): *Create today's Viper Rush post* (skipped if it already exists) and *Create Viper Rush post* with a custom title.
- **No player text in the game:** players can only use the four preset emotes, so there's nothing to moderate in the arena. The only user-posted content is the opt-in Post my run comment, which the server builds.
- **Rate limits** on the live endpoints, and every request body is validated on the server.

---

## Project history

```mermaid
timeline
    title From gravestones to snakes
    Last Words : Gravestone platformer : Players left last words where they died
    Chase climber : Rising-hazard climber redesign
    Soul Serpent : Pivot to a slither-style arena : Souls, ghost reclaim
    Viper Rush : Daily rules, Team War, live players : Pickups, Sudden Death, friend rooms : Champion rule, Raid Boss, daily recap
```

Design decisions, with the reasoning behind them, are logged in [`DECISIONS.md`](DECISIONS.md) and [`docs/DECISIONS.md`](docs/DECISIONS.md). What's not built yet is in [`docs/ROADMAP.md`](docs/ROADMAP.md).

---

## Credits and licence

- Built with [Phaser](https://phaser.io) (MIT), [Hono](https://hono.dev) (MIT) and [Reddit Devvit](https://developers.reddit.com).
- Font: Outfit (SIL Open Font License 1.1). Icons: shapes from [Lucide](https://lucide.dev) (ISC).
- All sprites are drawn in code and all sounds are synthesised in the browser. See [`CREDITS.md`](CREDITS.md).
- Licence: BSD-3-Clause, see [`LICENSE`](LICENSE).

Made by [Ife Jayeola](https://ifeoluwah.github.io/).
