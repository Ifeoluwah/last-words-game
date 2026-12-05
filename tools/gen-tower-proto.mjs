// Generates the movement-test tower and its starter graves. Run: node tools/gen-tower-proto.mjs
import fs from 'node:fs';

const W = 540;
const H = 3000;
const platforms = [{ x: 0, y: 2960, w: W, h: 40 }];
const add = (x, y, w = 90) => platforms.push({ x, y, w, h: 12 });

// A) zig-zag warm-up, single jumps.
[300, 120, 330, 110, 340, 100, 320].forEach((x, i) => add(x, 2960 - 80 * (i + 1)));
// B) taller steps: needs the double jump.
[380, 100, 380].forEach((x, i) => add(x, 2400 - 135 * (i + 1), 80));
// C) dash gaps.
add(20, 1930, 80);
add(270, 1930, 80);
add(440, 1860, 80);
// D) wall-jump shaft: two columns, 150 px apart, with a floor between them.
add(195, 1720, 150);
platforms.push({ x: 0, y: 1250, w: 195, h: 450 }, { x: 345, y: 1250, w: 195, h: 450 });
// E) mixed climb.
[250, 380, 300, 180, 100, 200].forEach((x, i) => add(x, 1250 - 90 * (i + 1), 80));
// F) final stretch to the exit.
[280, 380, 300, 200, 250].forEach((x, i) => add(x, 700 - 100 * (i + 1), 80));
add(200, 140, 140);

const level = {
  id: 'tower-proto',
  name: 'The Long Climb',
  width: W,
  height: H,
  tileSize: 16,
  spawn: { x: 60, y: 2960 },
  goal: { x: 254, y: 92, w: 32, h: 48 },
  platforms,
  spikes: [],
  fakeSpikes: [],
  movingPlatforms: [],
  fakeDoors: [],
  edgeWalls: true,
  fog: { startY: 3060, delay: 4, speed: 14, accel: 0.6, maxSpeed: 95 },
  chips: ['dash the gap', 'wall jump up the shaft', 'never stop climbing'],
};
fs.writeFileSync('src/shared/levels/tower-proto.json', JSON.stringify(level, null, 2) + '\n');

// Starter graves: [platformIndex, text, cause, kind]. They stand on the middle of that platform.
const rows = [
  [0, 'run. the fog is coming.', 'fog', 'tip'],
  [2, 'tap jump twice. you have two.', 'other', 'tip'],
  [4, 'zig. zag. zig. zag.', 'other', 'tip'],
  [7, 'next ones need both jumps', 'fall', 'tip'],
  [8, 'too high? double jump', 'fall', 'tip'],
  [10, 'one more double jump', 'fall', 'tip'],
  [11, 'gaps too wide? dash!', 'fall', 'tip'],
  [12, 'shift or X to dash', 'other', 'tip'],
  [13, "don't stand still here", 'fog', 'tip'],
  [14, 'the shaft is the shortcut', 'other', 'tip'],
  [15, 'lean into the wall to slide', 'other', 'tip'],
  [16, 'jump off the wall, then again', 'other', 'tip'],
  [18, 'rest here? the fog says no', 'fog', 'lie'],
  [21, 'almost halfway. maybe.', 'other', 'lie'],
  [24, 'keep going left, always left', 'other', 'lie'],
  [26, 'dash early, not late', 'fall', 'tip'],
  [28, 'the exit is right above you', 'other', 'tip'],
];
const starters = rows.map(([i, text, cause, kind]) => {
  const p = platforms[i];
  return { x: Math.round(p.x + p.w / 2), y: p.y, text, cause, kind };
});
fs.mkdirSync('src/shared/levels/starters', { recursive: true });
fs.writeFileSync('src/shared/levels/starters/tower-proto.json', JSON.stringify(starters, null, 2) + '\n');
console.log(`platforms: ${platforms.length}, starters: ${starters.length}`);
