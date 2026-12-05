// Headless smoke test against tools/harness.mjs. Needs: npm i --no-save puppeteer-core
// Usage: node tools/smoke.mjs [url] [outDir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/game.html?as=alice';
const out = process.argv[3] ?? 'tmp-shots';
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 540 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', (r) => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

await page.goto(url, { waitUntil: 'networkidle0' });
await wait(1200);
await shot('1-splash');
await page.keyboard.press('Space');
await wait(1200);
await shot('2-game');
await page.keyboard.down('ArrowRight');
await wait(2600);
await shot('3-running');
await page.keyboard.up('ArrowRight');
const panel = await page.$('.panel');
console.log('death panel present after run:', Boolean(panel));
if (panel) {
  await shot('4-panel');
  await page.type('.panel input', 'the spikes are fake');
  await page.keyboard.press('Enter');
  await wait(900);
  await shot('5-respawned');
}
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
