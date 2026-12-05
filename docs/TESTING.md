# Manual test checklist

Run `npm run check` first (types, lint, unit tests, including the level-beatability bot).
Local run without Reddit: `npm run build`, then `node --experimental-strip-types tools/harness.mjs 5290`
and open `http://localhost:5290/game.html?as=alice` (add `?as=bob` for a second player).
Headless checks: `npm i --no-save puppeteer-core`, then `node tools/smoke.mjs <url>` or `node tools/smoke-phone.mjs <url>`.

Use a test subreddit with `npm run dev` (devvit playtest). Do each on desktop and in the Reddit mobile app.

- [ ] **Post exists**: mod menu "Create today's Viper Rush post" creates a post; running it again says it already exists.
- [ ] **Splash**: shows Day N, level name, death count, yesterday's top grave (from day 2), heatmap. Inline feed card shows the same.
- [ ] **Die without a message**: Skip (tap, Space or Enter). Respawn is instant. Death counter goes up by 1; no grave appears.
- [ ] **Die with a message**: type text, Leave a message. Grave appears at once (drops in), respawn is instant. Reload on another device: grave is still there.
- [ ] **Chips**: tapping a chip saves that text immediately.
- [ ] **Bad text** (check each is refused with a toast and the grave rolls back): a link, `u/someone`, an email, a phone number, a slur. 41+ characters are cut to 40. `<b>hi</b>` becomes `hi`.
- [ ] **Replace**: a second grave from the same account replaces the first.
- [ ] **Vote / unvote**: 👍 raises the score and brightness; tapping 👍 again removes it; 👎 after 👍 switches. Reload keeps it.
- [ ] **Own grave**: its card has disabled vote buttons and your grave has a small ▼ marker.
- [ ] **Two accounts**: second account sees the first's grave, votes, and the first account's grave changes alpha. If realtime works, a grave sparkles live for the first account.
- [ ] **Badges**: +10 shows halo and "Guardian Angel"; −5 shows horns, green tint and "Certified Liar"; −10 hides the grave.
- [ ] **Mass grave**: use mod action "Viper Rush: seed test graves" (220 graves). Cells with more than 3 graves show ×N; tapping cycles the messages. Frame rate stays smooth.
- [ ] **Proximity peek**: walking near a grave shows its message with no tap.
- [ ] **Touch controls**: shown only on touch devices; left/right/jump work together; they do not cover the level (portrait: below it; landscape: bottom corners).
- [ ] **Clear the level**: "You made it. You died X times" with a cause breakdown; clears count rises; "come back tomorrow for Day N+1".
- [ ] **Post my run**: button posts one comment; a second tap the same day is refused. Not posted automatically.
- [ ] **Mod remove**: post menu "Viper Rush: remove a grave", enter the id from the card (tiny `#id`). Grave disappears.
- [ ] **Mod wipe**: "wipe this day's graves", tick the box. All graves gone.
- [ ] **Rate limit**: spam 11+ graves in a minute, or 31+ votes. A polite toast appears; nothing breaks.
- [ ] **Daily rotation**: after 00:05 UTC a new post exists; its graveyard is empty; the old post still shows its own level.
- [ ] **Gate level (day 4)**: sign shows N / 100 deaths; gate opens when deaths reach 100 (refresh within 30 s).
- [ ] **Cursed Sunday**: announced on splash and HUD; the effect matches (low gravity, ice, inverted, pitch black).
- [ ] **Echoes**: faint silhouettes replay deaths of the top graves; "▶ replay" on a card plays one.
