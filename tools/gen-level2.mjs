// Generates src/shared/levels/level-002.json (a tall zigzag climb). Re-run after tweaking the numbers.
import fs from 'node:fs';

const W = 540;
const H = 960;
const STEP = 52;
const xs = [100, 220, 340, 440, 330, 210, 90, 8, 110, 230, 350, 440, 330, 210, 90, 20];
const platforms = [{ x: 0, y: 928, w: W, h: 32 }];
const fakeSpikes = [];
const spikes = [];
xs.forEach((x, i) => {
  const y = 928 - STEP * (i + 1);
  platforms.push({ x, y, w: 72, h: 12 });
  // Fake spikes on most platforms; the 10th has the only real strip, on the side you would land on.
  if (i === 9) spikes.push({ x: x + 4, y: y - 10, w: 30, h: 10 });
  else if (i % 3 !== 2) fakeSpikes.push({ x: x + (i % 2 === 0 ? 4 : 38), y: y - 10, w: 30, h: 10 });
});
const top = platforms[platforms.length - 1];
const level = {
  id: 'level-002',
  name: "Liar's Lane",
  width: W,
  height: H,
  tileSize: 16,
  spawn: { x: 40, y: 928 },
  goal: { x: top.x + 20, y: top.y - 48, w: 32, h: 48 },
  platforms,
  spikes,
  fakeSpikes: [...fakeSpikes, { x: 300, y: 918, w: 60, h: 10 }, { x: 150, y: 918, w: 40, h: 10 }],
  movingPlatforms: [],
  fakeDoors: [],
  chips: ['the spikes are fake', 'all the spikes are fake'],
};
fs.writeFileSync('src/shared/levels/level-002.json', JSON.stringify(level, null, 2) + '\n');
console.log('goal', level.goal, 'real spike platform', platforms[10]);
