// The respawn card and the pause overlay: Enter and tap respawn, a held Space never does, and PAUSED hides the card.
// Usage: node tools/smoke-respawn.mjs [desktop|phone|all]   (needs the harness on :5290 and `npm run build`)
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const SIZES = {
  desktop: { width: 1280, height: 720 },
  phone: { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
};
const open = async (name, size) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(size);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?as=rs${name}&die=3`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn');
  await wait(1500);
  if (size.hasTouch) await page.tap('.play-btn'); else await page.click('.play-btn');
  return { page, ctx };
};
const hasCard = (page) => page.evaluate(() => !!document.querySelector('.respawn-card'));
const text = (page) => page.evaluate(() => document.querySelector('.respawn-card')?.innerText.replace(/\n/g, ' | ') ?? '-');
const playing = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.pause-btn')).display !== 'none' && !document.querySelector('.respawn-card'));
const which = process.argv[2] ?? 'all';

for (const name of which === 'all' ? ['desktop', 'phone'] : [which]) {
  const size = SIZES[name];
  console.log(`--- ${name}`);
  // 1. Space held from before the death (the boost key) must not respawn; let go and press again must.
  if (name === 'desktop') {
    const { page, ctx } = await open('a' + name, size);
    await wait(1500);
    await page.keyboard.down('Space');
    await page.waitForSelector('.respawn-card', { timeout: 60000 });
    console.log('card:', await text(page));
    for (let i = 0; i < 20; i++) { await page.keyboard.down('Space'); await wait(100); }
    console.log('still showing after 2 s of held Space:', await hasCard(page));
    await page.keyboard.up('Space');
    await wait(500);
    console.log('still showing after letting go:', await hasCard(page));
    await page.keyboard.down('Space');
    await wait(500);
    console.log('respawned by a fresh Space press:', await playing(page));
    await page.keyboard.up('Space');
    await ctx.close();
  }
  // 2. Enter, or a tap/click on RESPAWN.
  {
    const { page, ctx } = await open('b' + name, size);
    await page.waitForSelector('.respawn-card', { timeout: 60000 });
    await wait(800);
    await page.screenshot({ path: `tmp-rs-${name}-card.png` });
    const box = await page.evaluate(() => { const r = document.querySelector('.respawn-card').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width) }; });
    console.log('card box', JSON.stringify(box));
    if (name === 'desktop') { await page.keyboard.press('Enter'); console.log('Enter respawns:', await (async () => { await wait(500); return playing(page); })()); }
    else { await page.tap('.respawn-btn'); await wait(500); console.log('tap respawns:', await playing(page)); }
    await ctx.close();
  }
  // 3. PAUSED over the card: the card hides, nothing overlaps, and it comes back after Resume.
  {
    const { page, ctx } = await open('c' + name, size);
    await page.waitForSelector('.respawn-card', { timeout: 60000 });
    await wait(600);
    if (size.hasTouch) await page.tap('.pause-btn'); else await page.click('.pause-btn');
    await wait(500);
    const state = await page.evaluate(() => {
      const card = document.querySelector('.respawn-card');
      const cs = getComputedStyle(card.closest('.respawn'));
      return { cardVisibility: cs.visibility, pauseShown: !!document.querySelector('.pause'), home: !!([...document.querySelectorAll('.pause button')].find((b) => /Home/.test(b.textContent))) };
    });
    console.log('while paused:', JSON.stringify(state));
    await page.screenshot({ path: `tmp-rs-${name}-paused.png` });
    const resume = await page.$('.pause .play-btn');
    if (size.hasTouch) await resume.tap(); else await resume.click();
    for (let i = 0; i < 40 && (await page.$('.pause')); i++) await wait(500);
    await wait(300);
    const back = await page.evaluate(() => ({ visibility: getComputedStyle(document.querySelector('.respawn') ?? document.body).visibility, pause: !!document.querySelector('.pause') }));
    console.log('after Resume:', JSON.stringify(back), 'card there:', await hasCard(page));
    await ctx.close();
  }
}
await browser.close();
