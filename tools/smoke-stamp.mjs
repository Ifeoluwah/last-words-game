// A playtest-mode build shows its stamp on the title screen; a normal build does not. Usage: node tools/smoke-stamp.mjs
// (build with `npx vite build --mode playtest` or `npm run build`, with the harness on :5290)
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
await page.goto('http://localhost:5290/game.html?as=stamp', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn');
await new Promise((r) => setTimeout(r, 1500));
console.log('build stamp on the title screen:', await page.evaluate(() => document.querySelector('.build-stamp')?.textContent ?? 'none'));
await page.screenshot({ path: 'tmp-stamp.png' });
await browser.close();
