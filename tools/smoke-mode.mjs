import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const device = process.argv[2] ?? 'desktop';
const user = process.argv[3] ?? 'fay';
const flow = process.argv[4] ?? 'team';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport(device === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = `tmp-m-${device}-${flow}`;
const daily = async () => page.evaluate(async (u) => (await (await fetch(`/api/daily?as=${u}`)).json()).teams, user);
await page.goto(`http://localhost:5290/game.html?as=${user}&round=12`, { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn');
await wait(2000);
const tabs = async () => page.$$eval('.mode-tab', (b) => b.map((x) => `${x.textContent}${x.classList.contains('on') ? ' [on]' : ''}`));
console.log('tabs:', await tabs());
console.log('card text:', await page.$eval('.tcard.teams .mode-body', (e) => e.innerText.replace(/\n/g, ' | ')));
await page.screenshot({ path: `${out}-title-team.png` });
const click = async (text) => { const h = await page.evaluateHandle((t) => [...document.querySelectorAll('.mode-tab')].find((b) => b.textContent.includes(t)), text); await h.click(); await wait(300); };
await click('SOLO');
console.log('solo card:', await page.$eval('.tcard.teams .mode-body', (e) => e.innerText.replace(/\n/g, ' | ')));
await page.screenshot({ path: `${out}-title-solo.png` });
await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.play-btn'); await wait(1500);
console.log('after reload (remembered):', await tabs());
if (flow === 'team') await click('TEAM');
console.log('teams before:', JSON.stringify(await daily()));
await page.click('.play-btn');
if (flow === 'team') {
  const fast = (name) => page.screenshot({ path: `${out}-${name}.jpg`, type: 'jpeg', quality: 70, optimizeForSpeed: true });
  await page.waitForSelector('.draft', { timeout: 5000 });
  await fast('draft-shuffle');
  await page.waitForFunction(() => document.querySelector('.draft-line')?.textContent?.startsWith('DRAFTED'), { timeout: 3000, polling: 30 });
  await fast('draft');
  console.log('draft text:', await page.$eval('.draft-line', (e) => e.textContent).catch(() => 'gone'));
} else {
  await wait(400);
  console.log('draft shown in solo:', !!(await page.$('.draft')));
}
await wait(1800);
for (let i = 0; i < 6; i++) { await page.mouse.move(600 + i * 25, 300 + i * 12); await wait(300); }
await page.screenshot({ path: `${out}-play.png` });
for (let i = 0; i < 60; i++) { await page.mouse.move(500 + (i % 10) * 20, 300 + (i % 7) * 15); if (await page.$('.result-actions')) break; await wait(500); }
await wait(2500);
console.log('results mode line:', await page.$eval('.mode-line', (e) => e.textContent).catch(() => 'none'));
console.log('team-added line:', await page.$eval('.team-added', (e) => e.textContent).catch(() => 'none'));
console.log('team bar on results:', !!(await page.$('.team-slot .team-bar')));
await page.screenshot({ path: `${out}-results.png` });
console.log('teams after:', JSON.stringify(await daily()));
await page.goto(`http://localhost:5290/game.html?as=${user}`, { waitUntil: 'load' }); await page.waitForSelector('.play-btn'); await wait(2000);
console.log('title after round:', await page.$eval('.tcard.teams .mode-body', (e) => e.innerText.replace(/\n/g, ' | ')));
await page.screenshot({ path: `${out}-title-after.png` });
await browser.close();
