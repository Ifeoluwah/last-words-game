import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await page.goto('http://localhost:5290/game.html?as=alice&die=3&dies=2', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await page.click('.play-btn');
await page.waitForSelector('.respawn-card', { timeout: 200000 });
await page.click('.respawn-card .play-btn');
// second death: wait for the card again, then the last-life pulse is on while we play on
await page.waitForSelector('.respawn-card', { timeout: 200000 });
await page.click('.respawn-card .play-btn');
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: 'tmp-lastlife.png' });
await browser.close();
