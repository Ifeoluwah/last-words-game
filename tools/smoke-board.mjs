// Seeds a few players on the board, then plays a short round as alice and shows the results screen.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const device = process.argv[2] ?? 'desktop';
const base = 'http://localhost:5290';
const names = ['bob', 'cara', 'dev', 'eli', 'fay', 'gus', 'hal', 'ivy', 'jon', 'kim', 'lou', 'max'];
for (const [i, n] of names.entries()) {
  const h = { 'content-type': 'application/json', cookie: `as=${n}` };
  await fetch(`${base}/api/round-start`, { method: 'POST', headers: h, body: '{}' });
  await fetch(`${base}/api/round`, { method: 'POST', headers: h, body: JSON.stringify({ mode: 'solo', stats: { peak: 30 + i * 9, kills: i % 4, snips: i % 3, survived: false, activeSeconds: 1 } }) });
}
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(`${base}/game.html?as=alice&round=12`, { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await wait(1500);
await page.screenshot({ path: `tmp-board-${device}-splash.png` });
await page.click('.play-btn');
await page.waitForSelector('.rank', { timeout: 200000 });
await wait(1500);
await page.screenshot({ path: `tmp-board-${device}-results.png` });
console.log(await page.$eval('.board', (e) => e.innerText.replace(/\n/g, ' | ')));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
