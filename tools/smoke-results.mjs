// Results screen: plays a short round, then screenshots the card at four screen sizes and checks the layout.
// Usage: node tools/smoke-results.mjs [all|1920|1366|390|360|worst|post]   (needs the harness on :5290 and `npm run build`)
// It checks: buttons fully on screen, nothing overlapping, nothing sticking out of the card, no scrolling, "Post my run" only on tap.
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = {
  1920: { width: 1920, height: 880 },
  1366: { width: 1366, height: 768 },
  390: { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  360: { width: 360, height: 740, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const posts = [];
const run = async (key, size) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(size);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('request', (r) => { if (r.url().includes('/api/post-run')) posts.push(key); });
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?as=res${key}&round=10`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn'); await wait(1500);
  if (size.hasTouch) await page.tap('.play-btn'); else await page.click('.play-btn');
  for (let i = 0; i < 120 && !(await page.$('.res-card')); i++) {
    await page.mouse.move(400 + (i % 7) * 40, 250 + (i % 5) * 30);
    await wait(500);
  }
  await wait(2500);
  return { page, ctx };
};
const check = (page) => page.evaluate(() => {
  const vw = innerWidth;
  const vh = innerHeight;
  const R = (sel) => document.querySelector(sel)?.getBoundingClientRect();
  const card = R('.res-card');
  if (!card) return { error: 'no card' };
  const overlap = (a, b) => !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
  const parts = ['.res-head', '.res-stats', '.res-pill-slot', '.res-top', '.res-team-slot', '.res-actions', '.res-post'].map((s) => [s, R(s)]).filter(([, r]) => r && r.width > 0 && r.height > 0);
  const overlaps = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (overlap(parts[i][1], parts[j][1])) overlaps.push(`${parts[i][0]}~${parts[j][0]}`);
  const sticking = [...document.querySelectorAll('.res-card *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < card.left - 1 || r.right > card.right + 1 || r.top < card.top - 1 || r.bottom > card.bottom + 1); }).map((e) => e.className || e.tagName);
  const onScreen = (r) => r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh;
  const body = document.querySelector('.res-body');
  const home = R('.res-home');
  const again = R('.res-again');
  const post = R('.res-post');
  return {
    viewport: `${vw}x${vh}`,
    card: `${Math.round(card.width)}x${Math.round(card.height)} at ${Math.round(card.left)},${Math.round(card.top)}`,
    cardOnScreen: onScreen(card),
    buttonsFullyVisible: onScreen(home) && onScreen(again) && onScreen(post),
    home: `${Math.round(home.width)}x${Math.round(home.height)}`,
    again: `${Math.round(again.width)}x${Math.round(again.height)}`,
    scrolls: body.scrollHeight > body.clientHeight + 1,
    classes: document.querySelector('.res-card').className,
    overlaps: overlaps.length ? overlaps : 'none',
    sticksOut: sticking.length ? sticking : 'none',
    columns: getComputedStyle(document.querySelector('.res-cols')).display,
    hud: [...document.querySelectorAll('.feed, .mod-banner, .round-banner, .lives, .pause-btn')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map((e) => e.className),
    postLabel: document.querySelector('.res-post')?.textContent,
  };
});
const only = process.argv[2] ?? 'all';
for (const key of Object.keys(SIZES)) {
  if (only !== 'all' && only !== key) continue;
  const { page, ctx } = await run(key, SIZES[key]);
  console.log(key, JSON.stringify(await check(page)));
  console.log('  post requests before any tap:', posts.length);
  await page.screenshot({ path: `tmp-r-${SIZES[key].width}x${SIZES[key].height}.png` });
  if (only === 'post') {
    await (SIZES[key].hasTouch ? page.tap('.res-post') : page.click('.res-post'));
    await wait(1500);
    console.log('  after one tap:', posts.length, 'request(s);', JSON.stringify(await check(page)));
  }
  await ctx.close();
}
if (only === 'worst') {
  // Every part at once on a short phone: the worst case for height.
  const { page, ctx } = await run('w', { width: 360, height: 600, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.evaluate(() => {
    const slot = document.querySelector('.res-pill-slot');
    slot.innerHTML = '<div class="res-pill"><span class="res-part">+90 Survivor</span><span class="res-dot">\u00b7</span><span class="res-part">+20 Bounty x2</span><span class="res-dot">\u00b7</span><span class="res-part">+15 Revenge x1</span><span class="res-dot">\u00b7</span><span class="res-part">Mission complete</span><span class="res-dot">\u00b7</span><span class="res-part">New skin: Gold Crown Wyrm</span></div>';
    window.dispatchEvent(new Event('resize'));
  });
  await wait(300);
  console.log('worst 360x600', JSON.stringify(await check(page)));
  await page.screenshot({ path: 'tmp-r-worst.png' });
  await ctx.close();
}
await browser.close();
