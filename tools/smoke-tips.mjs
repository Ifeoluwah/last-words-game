// Title screen polish: tooltips on the round buttons, and pills that wrap instead of showing "...".
// Usage: node tools/smoke-tips.mjs   (needs the harness on :5290 and `npm run build`)
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = {
  360: { width: 360, height: 740, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  390: { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  1280: { width: 1280, height: 720 },
  1920: { width: 1920, height: 880 },
};
const open = async (key, query = '') => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(SIZES[key]);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?as=tip${key}${query}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn');
  await wait(2000);
  return { page, ctx };
};
const tip = (page) => page.evaluate(() => { const t = document.querySelector('.tip'); return t && t.classList.contains('on') ? t.textContent : null; });

// ---- Pills: nothing cut off, nothing overlapping, at least 11px, within the screen.
const layout = (page, label) => page.evaluate((label) => {
  const vw = innerWidth;
  const R = (el) => el.getBoundingClientRect();
  const pills = [...document.querySelectorAll('.mini-pill, .corner-main')];
  const cut = pills.filter((e) => { const cs = getComputedStyle(e); return e.scrollWidth > e.clientWidth + 1 || cs.textOverflow === 'ellipsis' || (cs.overflow === 'hidden' && e.scrollHeight > e.clientHeight + 1); }).map((e) => e.textContent);
  const small = pills.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 11).map((e) => e.className);
  const offscreen = pills.filter((e) => R(e).left < 0 || R(e).right > vw).map((e) => e.textContent);
  const named = { skin: '.skin-btn', help: '.help-btn', sound: '.sound-btn', leader: '.corner-pill.left', status: '.corner-pill.right', title: '.title', panel: '.hud-panel' };
  const boxes = Object.entries(named).map(([k, s]) => [k, document.querySelector(s)]).filter(([, e]) => e).map(([k, e]) => [k, R(e)]);
  const hit = (a, b) => !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i][1], boxes[j][1])) overlaps.push(`${boxes[i][0]}~${boxes[j][0]}`);
  const panel = document.querySelector('.hud-panel');
  const rows = [...document.querySelectorAll('.mini-pill')].map((e) => Math.round(R(e).top));
  return { label, viewport: `${vw}x${innerHeight}`, panelWidth: Math.round(R(panel).width), pillTops: rows, cut: cut.length ? cut : 'none', small: small.length ? small : 'none', offscreen: offscreen.length ? offscreen : 'none', overlaps: overlaps.length ? overlaps : 'none' };
}, label);
for (const key of Object.keys(SIZES)) {
  const { page, ctx } = await open(key);
  console.log(JSON.stringify(await layout(page, 'as is')));
  await page.screenshot({ path: `tmp-t-${key}.png` });
  // Worst case: a long mission, a long day line, long corner labels.
  await page.evaluate(() => {
    const pills = document.querySelectorAll('.mini-pill');
    if (pills[0]) pills[0].textContent = 'Day 128 \u00b7 Big Hot Zones \u00b7 Wider hot zones';
    if (pills[1]) pills[1].textContent = 'Mission \u00b7 Eat three snakes without losing a single life';
    const l = document.querySelector('.corner-pill.left .corner-main');
    if (l) l.textContent = '#1 u/AVeryLongRedditUsername_2024 123456 \u00b7 You: 98765';
    const r = document.querySelector('.corner-pill.right .corner-main');
    if (r) r.textContent = 'Best 98765 \u00b7 Rank #12 of 3456';
  });
  await wait(200);
  console.log(JSON.stringify(await layout(page, 'long text')));
  await page.screenshot({ path: `tmp-t-${key}-long.png` });
  await ctx.close();
}

// ---- Tooltips, desktop: hover and keyboard focus. The sound tip follows the state.
{
  const { page, ctx } = await open('1280');
  const at = async (sel) => { const b = await page.$(sel); const r = await b.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, bottom: r.y + r.height }; };
  for (const [sel, want] of [['.skin-btn', 'Skins'], ['.help-btn', 'How to play'], ['.sound-btn', 'Sound on']]) {
    const p = await at(sel);
    await page.mouse.move(p.x, p.y);
    await wait(300);
    const t = await page.evaluate(() => { const e = document.querySelector('.tip'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { text: e.textContent, on: e.classList.contains('on'), top: Math.round(r.top), left: Math.round(r.left), font: cs.fontSize, pad: cs.padding, radius: cs.borderRadius, border: cs.borderTopWidth, bg: cs.backgroundColor, right: Math.round(r.right), vw: innerWidth }; });
    console.log(`hover ${sel}: want "${want}" got ${JSON.stringify(t)}; button bottom ${Math.round(p.bottom)}`);
    if (sel === '.sound-btn') await page.screenshot({ path: 'tmp-t-hover-sound.png' });
    await page.mouse.move(640, 400);
    await wait(250);
    console.log('  after leaving, visible:', await tip(page));
  }
  // Click the sound button while hovered: the tip changes to "Muted".
  const s = await at('.sound-btn');
  await page.mouse.move(s.x, s.y);
  await wait(200);
  await page.mouse.click(s.x, s.y);
  await wait(200);
  console.log('after clicking sound, tip says:', await tip(page));
  await page.mouse.click(s.x, s.y);
  await wait(200);
  console.log('after clicking again, tip says:', await tip(page));
  await page.mouse.move(640, 400);
  // Keyboard: Tab to each button.
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  const seen = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    await wait(200);
    const t = await tip(page);
    if (t) seen.push(t);
  }
  console.log('Tab shows tips for:', JSON.stringify(seen));
  await ctx.close();
}

// ---- Tooltips, touch: a tap acts, a long press shows the tip for about 2 s and does not act.
{
  const { page, ctx } = await open('390');
  const centre = async (sel) => { const r = await (await page.$(sel)).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const muted = () => page.evaluate(() => localStorage.getItem('ss.muted'));
  const s = await centre('.sound-btn');
  const before = await muted();
  await page.touchscreen.tap(s.x, s.y);
  await wait(300);
  console.log(`tap on sound: muted ${before} -> ${await muted()}, tip showing: ${await tip(page)}`);
  await page.touchscreen.tap(s.x, s.y);
  await wait(300);
  const m0 = await muted();
  await page.touchscreen.touchStart(s.x, s.y);
  await wait(800);
  console.log('long press (finger still down): tip says', await tip(page));
  await page.screenshot({ path: 'tmp-t-longpress.png' });
  await page.touchscreen.touchEnd();
  await wait(300);
  console.log(`after lifting: muted ${m0} -> ${await muted()} (should be unchanged), tip still showing: ${await tip(page)}`);
  await wait(2300);
  console.log('2.5 s later, tip showing:', await tip(page));
  await page.touchscreen.tap(s.x, s.y);
  await wait(300);
  console.log(`a normal tap afterwards still works: muted ${m0} -> ${await muted()}`);
  const h = await centre('.help-btn');
  await page.touchscreen.touchStart(h.x, h.y);
  await wait(800);
  console.log('long press on ?:', await tip(page));
  await page.touchscreen.touchEnd();
  await wait(400);
  console.log('intro started by that long press (should be false):', await page.evaluate(() => !!document.querySelector('.tut-skip')));
  await ctx.close();
}
await browser.close();
