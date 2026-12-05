import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.goto('http://localhost:5290/game.html?as=alice', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await page.click('.play-btn');
let found = false;
for (let i = 0; i < 100 && !found; i++) {
  await page.mouse.move(640 + Math.cos(i / 3) * 300, 360 + Math.sin(i / 3) * 200);
  await new Promise((r) => setTimeout(r, 600));
  const t = await page.$$eval('.banner-title', (els) => els.map((e) => e.textContent)).catch(() => []);
  if (t.some((x) => x && x.includes('CHAMPION'))) { found = true; await page.screenshot({ path: 'tmp-champ.png' }); }
}
console.log('champion banner seen:', found);
await browser.close();
