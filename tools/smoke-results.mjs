// Results screen: plays a short round, then screenshots the card on a desktop, a phone and a short landscape phone.
// Usage: node tools/smoke-results.mjs [desktop|phone|short|worst|hud]   (needs the harness on :5290 and `npm run build`)
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = {
  desktop: { width: 1280, height: 720 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  short: { width: 740, height: 360, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const posts = [];
const run = async (name, size, extra = '') => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(size);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('request', (r) => { if (r.url().includes('/api/post-run')) posts.push(name); });
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?as=res${name}&round=${extra || 10}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn'); await wait(1500);
  if (size.hasTouch) await page.tap('.play-btn'); else await page.click('.play-btn');
  for (let i = 0; i < 40 && !(await page.$('.res-card')); i++) {
    await page.mouse.move(400 + (i % 7) * 40, 250 + (i % 5) * 30);
    await wait(500);
  }
  await wait(2500);
  return { page, ctx };
};
const info = async (page, label) => {
  const r = await page.evaluate(() => {
    const card = document.querySelector('.res-card');
    const act = document.querySelector('.res-actions');
    if (!card || !act) return null;
    const c = card.getBoundingClientRect();
    const a = act.getBoundingClientRect();
    const hud = [...document.querySelectorAll('.feed, .mod-banner, .round-banner, .lives')].filter((e) => getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0).map((e) => e.className);
    return { card: `${Math.round(c.width)}x${Math.round(c.height)} top ${Math.round(c.top)} bottom ${Math.round(c.bottom)}`, vh: innerHeight, actionsBottom: Math.round(a.bottom), classes: card.className, post: document.querySelector('.res-post')?.textContent, postDisabled: document.querySelector('.res-post')?.disabled, scoll: card.querySelector('.res-body').scrollHeight > card.querySelector('.res-body').clientHeight + 1, hud };
  });
  console.log(label, JSON.stringify(r));
};
const only = process.argv[2] ?? 'all';
if (only === 'all' || only === 'desktop') {
  const { page, ctx } = await run('d', SIZES.desktop);
  await info(page, 'desktop');
  await page.screenshot({ path: 'tmp-r-desktop.png' });
  console.log('post requests so far (no tap yet):', posts.length);
  await ctx.close();
}
if (only === 'all' || only === 'phone') {
  const { page, ctx } = await run('p', SIZES.phone);
  await info(page, 'phone');
  await page.screenshot({ path: 'tmp-r-phone.png' });
  await page.tap('.res-post'); await wait(1500);
  await info(page, 'phone after tapping Post');
  console.log('post requests after one tap:', posts.length);
  await page.screenshot({ path: 'tmp-r-phone-posted.png' });
  await ctx.close();
}
if (only === 'all' || only === 'short') {
  const { page, ctx } = await run('s', SIZES.short);
  await info(page, 'short landscape');
  await page.screenshot({ path: 'tmp-r-short.png' });
  await ctx.close();
}
if (only === 'worst') {
  // Every pill at once plus a long name, on a short phone: the worst case for height.
  const { page, ctx } = await run('w', { width: 390, height: 600, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.evaluate(() => {
    const pills = document.querySelector('.res-pills');
    for (const t of ['Survivor +90', 'Bounty x2 +20', 'Revenge x1 +15', 'Mission complete', '+20% UNDERDOG', '+240 for Team Upvote', 'New skin: Gold Crown Wyrm']) {
      const s = document.createElement('span'); s.className = 'res-pill gold'; s.textContent = t; pills.append(s);
    }
    window.dispatchEvent(new Event('resize'));
  });
  await wait(300);
  await info(page, 'worst 390x600');
  await page.screenshot({ path: 'tmp-r-worst.png' });
  await ctx.close();
}
await browser.close();
