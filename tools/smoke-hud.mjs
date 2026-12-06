import puppeteer from 'puppeteer-core';
const device = process.argv[2] ?? 'desktop';
const user = process.argv[3] ?? 'ann1';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(`http://localhost:5290/game.html?as=${user}`, { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn'); await wait(2500);
const box = (s) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null; }, s);
console.log('panel', await box('.hud-panel'), 'play', await box('.play-btn'), 'left', await box('.corner-pill.left'), 'right', await box('.corner-pill.right'), 'skin', await box('.skin-btn'), 'sound', await box('.sound-btn'), 'vh', page.viewport().height);
console.log('pills:', await page.$$eval('.corner-main', (b) => b.map((x) => x.textContent)), '| mini:', await page.$$eval('.mini-pill', (b) => b.map((x) => x.textContent)), '| play:', await page.$eval('.play-btn', (e) => e.innerText.replace(/\n/g, ' / ')));
console.log('cards left:', await page.$$eval('.scores, .teams, .main-card', (e) => e.length), 'scrollH', await page.$eval('.title-screen', (e) => [e.scrollHeight, e.clientHeight]));
await page.screenshot({ path: `tmp-h-${device}.png` });
if (device === 'desktop') { await page.hover('.corner-pill.left'); await wait(300); await page.screenshot({ path: `tmp-h-${device}-left.png` }); await page.hover('.corner-pill.right'); await wait(300); await page.screenshot({ path: `tmp-h-${device}-right.png` }); }
else { await page.tap('.corner-pill.right .corner-main'); await wait(300); await page.screenshot({ path: `tmp-h-${device}-right.png` }); await page.tap('.corner-pill.left .corner-main'); await wait(300); console.log('open pills:', await page.$$eval('.corner-pill.open', (e) => e.length)); await page.screenshot({ path: `tmp-h-${device}-left.png` }); }
const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(Math.round(n / 2)); }; requestAnimationFrame(f); }));
console.log('fps (headless, software GL):', fps);
await browser.close();
