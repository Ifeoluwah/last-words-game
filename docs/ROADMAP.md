# Roadmap

## Not in the MVP (by design)
Level editor, community-designed levels, ghost replays beyond the 0.25 s echoes, leaderboards, cosmetics, more sound than the death thud.

## Fun layer: minimum shipped, full version not built
- **Hivemind gate (full)**: gate as a bridge of stacked gravestones that grows with deaths. Now a bar gate with a "N / 100 deaths" sign.
- **Cursed modifiers (full)**: mod menu action to force a modifier on any day.
- **Auto-eulogy (full)**: offer a one-tap "post my legendary final message" when a grave reaches +15.
- **Heatmap**: inline preview is dynamic, so it already shows in the feed. A cached server-rendered image could make it cheaper.

## Visual polish left
- Hand-drawn pixel font (OFL). The UI uses the system monospace stack; no font file was available.
- Multi-frame player animation. The player is one sprite with procedural run bob, squash/stretch and dust puffs.
- 9-slice PNG tablets; the panels use CSS stepped corners instead.
- Levels 5+. Four levels rotate (fake door, fake spikes, lift, gate).

## Tuning
- Bot clears take 8 to 18 s; skilled humans are about 2x that. Lengthen levels 1 and 2 if the daily loop feels short.
- Gate threshold (100 deaths) assumes a lively subreddit; lower it in `level-004.json` for small ones.
