// Forces a death with ?die=2 and takes screenshots through the ghost phase and the respawn card.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const device = process.argv[2] ?? 'desktop';
const out = process.argv[3] ?? `tmp-shots-death-${device}`;
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5290/game.html?as=alice&die=2', { waitUntil: 'load', timeout: 60000 });
await wait(2000);
await page.click('.play-btn');
await wait(2300);
for (let i = 0; i < 40; i++) {
  await page.screenshot({ path: `${out}/d${i}.png` });
  const card = await page.$('.respawn-card').catch(() => null);
  console.log(i, card ? 'card: ' + (await page.$eval('.respawn-card', (e) => e.innerText.replace(/\n/g, ' | '))) : 'no card');
  await wait(250);
}
console.log('errors:', errors.length ? errors : 'none');
await browser.close();


