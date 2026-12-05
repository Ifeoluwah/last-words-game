import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:5290/game.html?as=dana&die=6', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await new Promise((r) => setTimeout(r, 3000));
await page.screenshot({ path: 'tmp-bounty-splash.png' });
await page.click('.play-btn');
for (let i = 0; i < 14; i++) { await page.mouse.move(640 + Math.cos(i / 2) * 300, 360 + Math.sin(i / 2) * 200); await new Promise((r) => setTimeout(r, 700)); }
await page.screenshot({ path: 'tmp-bounty-play.png' });
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
