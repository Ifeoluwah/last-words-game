// Portrait tower smoke test: movement, camera, fog. Usage: node tools/smoke-tower.mjs [url] [outDir]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5290/game.html?as=alice';
const out = process.argv[3] ?? 'tmp-shots-tower';
fs.mkdirSync(out, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 540, height: 960 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const tap = async (key, ms = 60) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };

await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await wait(1200);
await shot('1-splash');
await page.keyboard.press('Space');
await wait(700);
await shot('2-start');
// Run right, jump, double jump, then dash.
await page.keyboard.down('ArrowRight');
await tap('Space', 160);
await wait(140);
await tap('Space', 80);
await wait(60);
await shot('3-doublejump');
await tap('ShiftLeft', 40);
await wait(60);
await shot('4-dash');
await page.keyboard.up('ArrowRight');
// Stand still until the fog gets us.
await wait(6500);
await shot('5-fog-near');
for (let i = 0; i < 40 && !(await page.$('.panel')); i++) await wait(500);
await shot('6-dead');
console.log('death panel after waiting:', Boolean(await page.$('.panel')));
await page.keyboard.press('Enter');
await wait(700);
await shot('7-respawn');
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
