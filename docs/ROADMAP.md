# Roadmap

## Not built
- Per-player replays beyond the day's best run, and a full run history.
- More modes than Team War and Solo Rush.
- A real-phone frame-rate check: only headless Chrome has been tested so far.

## Cleanup left
- `src/client/scenes/Arena.ts` is over the ~200 line guideline and should be split (death, pause and results handling are the natural seams).
- Old CSS for removed screens still sits in `game.css` (`pad-btn`, `jump-btn`, `team-picker` and a few more). Delete when touching it.
