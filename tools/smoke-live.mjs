// Two accounts, two pages, one local room: do they see each other, and does the game survive losing the server?
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async (name, extra = '') => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1000, height: 640 });
  const logs = [];
  page.on('console', (m) => { if (m.text().startsWith('[live]')) logs.push(m.text()); });
  page.on('pageerror', (e) => logs.push(`pageerror ${e.message}`));
  await page.goto(`http://localhost:5290/game.html?as=${name}${extra}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn', { timeout: 30000 });
  await wait(2500);
  await page.click('.play-btn');
  return { page, logs };
};
const a = await open('alice');
const b = await open('bob');
await wait(9000);
console.log('alice sees:', a.logs.slice(-2));
console.log('bob sees:', b.logs.slice(-2));
await a.page.screenshot({ path: 'tmp-live-alice.png' });
await a.page.screenshot({ path: 'tmp-live-alice.png' });
// Lose the server: the game must keep running and live must switch itself off.
const { execSync } = await import('node:child_process');
const port = execSync('powershell -NoProfile -Command "(Get-NetTCPConnection -LocalPort 5290 -State Listen).OwningProcess"').toString().trim();
execSync(`powershell -NoProfile -Command "Stop-Process -Id ${port} -Force"`);
console.log('server stopped');
const s1 = await a.page.screenshot({ encoding: 'base64' });
await wait(1500);
const s2 = await a.page.screenshot({ encoding: 'base64' });
console.log('frames still changing after the server died:', s1 !== s2);
await wait(7000);
console.log('alice log:', a.logs.slice(-3));
console.log('page errors:', a.logs.filter((l) => l.startsWith('pageerror')));
await browser.close();