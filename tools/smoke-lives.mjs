import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:5290/game.html?as=alice&die=3&dies=3', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await page.click('.play-btn');
let last = '';
for (let i = 0; i < 240; i++) {
  const s = await page.evaluate(() => `${document.querySelector('.respawn-card')?.innerText.replace(/\n/g, ' | ') ?? '-'} || rank:${!!document.querySelector('.rank')} lives:${document.querySelectorAll('.lives .flames i:not(.lost)').length}`);
  if (s !== last) { console.log(i, s); last = s; }
  if (s.includes('rank:true')) break;
  if (s.startsWith('Hit') || s.startsWith('Killed')) await page.click('.respawn-card .play-btn').catch(() => 0);
  await new Promise((r) => setTimeout(r, 700));
}
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: 'tmp-lives-results.png' });
console.log(await page.$eval('.splash', (e) => e.innerText.replace(/\n/g, ' | ')).catch(() => 'no splash'));
await browser.close();
