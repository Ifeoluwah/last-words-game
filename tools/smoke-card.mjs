import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5290/game.html?as=alice&die=2&round=24', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await page.click('.play-btn');
await page.waitForSelector('.respawn-card', { timeout: 60000 });
console.log('card text:', await page.$eval('.respawn-card', (e) => e.innerText.replace(/\n/g, ' | ')));
await wait(6000);
console.log('still there after 6 s:', !!(await page.$('.respawn-card')), await page.$eval('.respawn-card .play-btn', (e) => e.textContent).catch(() => 'gone'));
if (process.argv[2] !== 'stay') {
  await page.keyboard.press('Space');
  await wait(400);
  console.log('Space respawns:', !(await page.$('.respawn-card')));
}
await page.waitForSelector('.rank', { timeout: 120000 }).then(() => console.log('round end -> results'));
await browser.close();
