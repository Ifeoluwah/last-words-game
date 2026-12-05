import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const device = process.argv[2] ?? 'desktop';
const out = `tmp-shots-combat-${device}`;
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5290/game.html?as=alice&round=90', { waitUntil: 'load', timeout: 60000 });
await wait(2500);
await page.waitForSelector('.play-btn', { timeout: 30000 });
await page.click('.play-btn');
await wait(2500);
await page.screenshot({ path: `${out}/1-start.png` });
for (let i = 0; i < 31; i++) {
  if (await page.$('.rank')) break;
  await page.mouse.move(640 + Math.cos(i / 3) * 300, 360 + Math.sin(i / 3) * 200);
  await wait(900);
  if (i >= 14 && i <= 30 && i % 2 === 0) await page.screenshot({ path: `${out}/hot-${i}.png` });
}
await wait(500);
await page.screenshot({ path: `${out}/3-results.png` });
console.log('results:', await page.$eval('.splash', (e) => e.innerText.replace(/\n/g, ' | ')).catch(() => 'none'));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();



