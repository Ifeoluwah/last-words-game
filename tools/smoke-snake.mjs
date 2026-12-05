// Headless check of Soul Serpent. Usage: node tools/smoke-snake.mjs [phone|desktop] [url] [outDir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const device = process.argv[2] ?? 'desktop';
const url = process.argv[3] ?? 'http://localhost:5290/game.html?as=alice&perf=1';
const out = process.argv[4] ?? `tmp-shots-snake-${device}`;
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
const phone = device === 'phone';
await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const errors = [];
const perf = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.text().startsWith('[perf]')) perf.push(m.text());
  else if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });

await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await wait(2500);
await shot('1-splash');
await page.click('.play-btn');
await wait(1500);
await shot('2-playing');
if (phone) {
  const x = 120, y = 560;
  await page.touchscreen.touchStart(x, y);
  await page.touchscreen.touchMove(x + 60, y - 30);
  await wait(2500);
  await shot('3-joystick');
  await page.touchscreen.touchEnd();
} else {
  for (let i = 0; i < 20; i++) {
    await page.mouse.move(640 + Math.cos(i / 3) * 300, 360 + Math.sin(i / 3) * 200);
    await wait(150);
  }
  await page.mouse.down();
  await wait(1200);
  await shot('3-boost');
  await page.mouse.up();
}
await wait(12000);
await shot('4-later');
console.log('errors:', errors.length ? errors : 'none');
console.log(perf.slice(-3).join('\n') || 'no perf lines yet');
await browser.close();
