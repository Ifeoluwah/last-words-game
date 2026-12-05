// Phone-portrait smoke test with touch emulation. Usage: node tools/smoke-phone.mjs [url] [outDir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5291/game.html?as=alice';
const out = process.argv[3] ?? 'tmp-shots-phone';
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
await page.goto(url, { waitUntil: 'networkidle0' });
await wait(1200);
await shot('1-splash');
await page.tap('canvas');
await wait(300);
await page.keyboard.press('Enter');
await wait(1200);
await shot('2-game');
// Hold the touch pad's right half, then tap jump.
const hold = async (sel, ms, fx = 0.75) => {
  await page.evaluate((s, f) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX: r.left + r.width * f, clientY: r.top + r.height / 2, bubbles: true }));
  }, sel, fx);
  await wait(ms);
  await page.evaluate((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true })), sel);
};
await hold('.pad', 1500);
await shot('3-moved');
console.log('controls visible:', await page.evaluate(() => getComputedStyle(document.getElementById('controls')).display));
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
