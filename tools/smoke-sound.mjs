// Wraps the Web Audio API to see what the game asks for: contexts, oscillators, the master volume, suspend and resume.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=document-user-activation-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 640 });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
await page.evaluateOnNewDocument(() => {
  window.__audio = { contexts: 0, osc: 0, noise: 0, states: [], ctx: null };
  const Orig = window.AudioContext;
  window.AudioContext = class extends Orig {
    constructor(...a) {
      super(...a);
      window.__audio.contexts++;
      window.__audio.ctx = this;
      const co = this.createOscillator.bind(this);
      this.createOscillator = () => { window.__audio.osc++; return co(); };
      const cs = this.createBufferSource.bind(this);
      this.createBufferSource = () => { window.__audio.noise++; return cs(); };
    }
  };
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5290/game.html?as=sound1', { waitUntil: 'load', timeout: 60000 });
await page.waitForSelector('.play-btn', { timeout: 30000 });
await wait(2500);
const read = () => page.evaluate(() => ({ ...window.__audio, ctx: undefined, state: window.__audio.ctx?.state ?? 'none' }));
console.log('before any tap:', await read());
console.log('speaker button:', await page.$eval('.sound-btn', (e) => e.textContent).catch(() => 'missing'));
await page.click('.play-btn');
await wait(600);
console.log('after PLAY:', await read());
for (let i = 0; i < 24; i++) { await page.mouse.move(500 + Math.cos(i / 3) * 250, 320 + Math.sin(i / 3) * 150); await wait(250); }
await page.mouse.down(); await wait(1500); await page.mouse.up();
const playing = await read();
console.log('after play + boost (oscillators created, noise sources):', playing.osc, playing.noise, playing.state);
await page.keyboard.press('Escape'); await wait(500);
console.log('paused:', (await read()).state);
await page.keyboard.press('Escape'); await wait(4500);
console.log('resumed:', (await read()).state);
console.log('death pointer-events:', await page.evaluate(() => { const d = document.querySelector('.respawn'); return d ? getComputedStyle(d).pointerEvents : 'no card'; }));
console.log('covering element:', await page.evaluate(() => { const r = document.querySelector('.sound-btn').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e ? e.className + ' / ' + e.tagName : 'none'; }));
await page.evaluate(() => document.querySelector('.sound-btn').click()); await wait(200);
console.log('muted button shows:', await page.$eval('.sound-btn', (e) => e.textContent), 'stored:', await page.evaluate(() => localStorage.getItem('ss.muted')));
const gain = await page.evaluate(() => window.__audio.ctx?.state);
console.log('errors:', errors.length ? errors : 'none');
await browser.close();
