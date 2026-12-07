// Skin picker: SVG snake previews, locked ones dimmed under a lock, the equipped border, the Done pill, and the 3x2 phone fit.
// Usage: npm run build; CAREER=alice:10,10,5,1 node tools/harness.mjs 5305  (separate shell)
//        node tools/smoke-skinpicker.mjs
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
mkdirSync('tmp-shots-skinpicker', { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

const SIZES = {
  phone: { width: 360, height: 740, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  desktop: { width: 1280, height: 720 },
};

const open = async (key, as) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(SIZES[key]);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:${process.env.PORT ?? 5305}/game.html?as=${as}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.skin-btn');
  await wait(1200);
  await page.click('.skin-btn');
  await page.waitForSelector('.skin-item');
  await wait(600);
  return { page, ctx };
};

// ---- Layout: all six cards fit without the box needing to scroll, on a phone.
{
  const { page, ctx } = await open('phone', 'alice');
  const info = await page.evaluate(() => {
    const box = document.querySelector('.skin-box');
    const list = document.querySelector('.skin-list');
    const items = [...document.querySelectorAll('.skin-item')];
    const cols = new Set(items.map((e) => Math.round(e.getBoundingClientRect().left)));
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      scrolls: box.scrollHeight > box.clientHeight + 1,
      boxHeight: Math.round(box.getBoundingClientRect().height),
      vh: innerHeight,
      itemCount: items.length,
      columns: cols.size,
      doneOnScreen: (() => { const d = document.querySelector('.skin-done'); const r = d.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; })(),
    };
  });
  console.log('phone layout', JSON.stringify(info));
  await page.screenshot({ path: 'tmp-shots-skinpicker/phone.png' });
  await ctx.close();
}

// ---- Every card shows its own SVG snake; only the worn one is animated; nothing is added to the Phaser scene.
{
  const { page, ctx } = await open('desktop', 'alice');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.skin-item')].map((e) => {
    const seg = e.querySelector('.sk-body .sk-seg');
    return {
      name: e.querySelector('.skin-name')?.textContent,
      locked: e.classList.contains('locked'),
      on: e.classList.contains('on'),
      svg: !!e.querySelector('.skin-art svg.snake-preview'),
      segments: e.querySelectorAll('.sk-body .sk-seg').length,
      animated: seg ? getComputedStyle(seg).animationName !== 'none' : false,
    };
  }));
  console.log('cards (career unlocked; expect svg true everywhere, animated only where on)', JSON.stringify(rows));
  const onBorder = await page.evaluate(() => { const on = document.querySelector('.skin-item.on'); return on ? getComputedStyle(on).borderColor : null; });
  console.log('equipped border colour', onBorder, '(expect close to white)');
  await page.screenshot({ path: 'tmp-shots-skinpicker/desktop.png' });
  await ctx.close();
}

// ---- A player with nothing unlocked: every non-default card is locked, shows a silhouette and the unlock text; tapping one toasts it, never equips it.
{
  const { page, ctx } = await open('desktop', 'nobody');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.skin-item')].map((e) => ({
    name: e.querySelector('.skin-name')?.textContent,
    locked: e.classList.contains('locked'),
    hasLock: !!e.querySelector('.skin-lock'),
    dimmed: getComputedStyle(e.querySelector('.snake-preview')).opacity,
    how: e.querySelector('.skin-how')?.textContent,
  })));
  console.log('cards (nothing unlocked)', JSON.stringify(rows));
  const locked = await page.$$('.skin-item.locked');
  await locked[0].click();
  await wait(200);
  const toastText = await page.evaluate(() => document.querySelector('.toast')?.textContent ?? null);
  console.log('tapping a locked card toasts:', toastText);
  const stillOn = await page.evaluate(() => document.querySelector('.skin-item.on')?.querySelector('.skin-name')?.textContent);
  console.log('still equipped after tapping a locked card:', stillOn, '(expect Classic)');
  await ctx.close();
}

await browser.close();
