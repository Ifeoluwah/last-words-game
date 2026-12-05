// Checks pause: button, Esc, freeze, 3-2-1, auto-pause on blur and hidden tab, quit to results.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import crypto from 'node:crypto';
const device = process.argv[2] ?? 'desktop';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = async () => crypto.createHash('md5').update(await page.screenshot({ clip: { x: 0, y: 0, width: device === 'phone' ? 40 : 400, height: 300 } })).digest('hex');
const has = (sel) => page.$(sel).then((e) => !!e);
const ok = (name, v) => console.log(v ? 'PASS' : 'FAIL', name);
await page.goto('http://localhost:5290/game.html?as=alice', { waitUntil: 'load', timeout: 60000 });
await wait(2000);
ok('no pause button on splash', !(await page.$eval('.pause-btn', (e) => e.offsetParent !== null).catch(() => false)));
console.log('early errors', errors);
await page.click('.play-btn');
await wait(1500);
ok('pause button visible in play', await page.$eval('.pause-btn', (e) => e.offsetParent !== null));
const box = await page.$eval('.pause-btn', (e) => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.right, r.top]; });
console.log('button', box);
await page.click('.pause-btn');
await wait(300);
ok('panel shown', await has('.pause .pause-title'));
const a = await hash(); await wait(1500); const b = await hash();
ok('frozen while paused (identical frames)', a === b);
if (device === 'desktop') {
  await page.screenshot({ path: 'tmp-pause.png' });
  await page.keyboard.press('Escape'); await wait(300);
  ok('Esc resumes into countdown', await has('.count'));
  await page.keyboard.press('Escape');
  await wait(4500);
  ok('countdown ends and play resumes', !(await has('.pause')));
  await page.keyboard.press('KeyP'); await wait(300);
  ok('P pauses', await has('.pause-title'));
  await page.keyboard.press('KeyP'); await wait(4500);
} else {
  await page.click('.pause .play-btn'); await wait(300);
  ok('countdown after Resume', await has('.count'));
  await wait(4500);
}
await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await wait(300);
ok('blur auto-pauses', await has('.pause-title'));
await page.click('.pause .play-btn'); await wait(4500);
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await wait(300);
ok('hidden tab auto-pauses', await has('.pause-title'));
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });
const btns = await page.$$eval('.pause .ghost-btn', (els) => els.map((e) => e.textContent));
console.log('buttons', btns);
await page.click('.pause .ghost-btn'); 
ok('mute toggles', (await page.$$eval('.pause .ghost-btn', (els) => els[0].textContent)) === 'Sound: OFF');
await page.click('.pause .ghost-btn');
await page.$$eval('.pause .ghost-btn', (els) => els[1].click());
await wait(500);
ok('quit goes to results', (await page.$eval('.splash .title', (e) => e.textContent).catch(() => '')) === 'ROUND OVER');
console.log('errors:', errors.length ? errors : 'none');
await browser.close();


