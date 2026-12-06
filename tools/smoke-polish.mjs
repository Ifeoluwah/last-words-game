// Playtest fixes: the HUD (LENGTH, SCORE by the flames), the wall glow, the death beat, the training pace and the cue rings.
// Usage: node tools/smoke-polish.mjs [hud|wall|beat|train|cue|all] [desktop|phone]   (needs the harness on :5290 and `npm run build`)
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const which = process.argv[2] ?? 'all';
const device = process.argv[3] ?? 'desktop';
const phone = device === 'phone';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (query, tutorialDone = true) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
  const logs = [];
  page.on('console', (m) => { if (m.text().startsWith('[tutorial]')) logs.push([Date.now(), m.text()]); });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  if (tutorialDone) await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?as=pol${device}&perf=1&${query}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn');
  await wait(1800);
  if (phone) await page.tap('.play-btn'); else await page.click('.play-btn');
  return { page, ctx, logs };
};
const vr = (page) => page.evaluate(() => window.__vr ?? null);

if (which === 'all' || which === 'hud') {
  const { page, ctx } = await open('round=60');
  await wait(4500);
  const info = await page.evaluate(() => ({ lives: document.querySelector('.lives')?.innerText.replace(/\n/g, ' | '), livesVisible: !!document.querySelector('.lives') && getComputedStyle(document.querySelector('.lives')).display !== 'none' }));
  console.log('hud:', JSON.stringify(info));
  await page.screenshot({ path: `tmp-p-${device}-hud.png` });
  await ctx.close();
}

if (which === 'all' || which === 'wall') {
  const { page, ctx } = await open('round=60&at=900,0');
  await wait(1200);
  const read = () => page.evaluate(() => { const e = document.querySelector('.wall-glow'); return e ? { opacity: e.style.opacity, gx: e.style.getPropertyValue('--gx'), gy: e.style.getPropertyValue('--gy') } : null; });
  console.log('wall glow near the wall:', JSON.stringify(await read()));
  await page.screenshot({ path: `tmp-p-${device}-wall.png` });
  await ctx.close();
  const b = await open('round=60&at=0,0');
  await wait(1200);
  console.log('wall glow in the middle:', JSON.stringify(await (async () => b.page.evaluate(() => { const e = document.querySelector('.wall-glow'); return e ? { opacity: e.style.opacity } : null; }))()));
  await b.ctx.close();
}

if (which === 'all' || which === 'beat') {
  // Dies into the wall 3 s after spawning; watch the beat, then the ghost clock.
  const { page, ctx } = await open('round=120&die=3');
  const samples = [];
  const t0 = Date.now();
  let shot = false;
  for (let i = 0; i < 400; i++) {
    const s = await vr(page);
    if (s) {
      samples.push({ ms: Date.now() - t0, ...s });
      if (!shot && s.mode === 'ghost' && s.slowLeft > 0.3) { shot = true; await page.screenshot({ path: `tmp-p-${device}-beat.png` }); }
    }
    if (s && s.mode === 'dead') break;
    await wait(40);
  }
  const ghost = samples.filter((s) => s.mode === 'ghost');
  const beat = ghost.filter((s) => s.slowLeft > 0);
  const after = ghost.filter((s) => s.slowLeft === 0);
  const base = samples.find((s) => s.mode === 'playing')?.zoom ?? 0;
  const peak = Math.max(...beat.map((s) => s.zoom));
  console.log(`beat: ${beat.length} samples with slow motion, ghost clock during the beat: ${[...new Set(beat.map((s) => s.ghostLeft))].join(',')}, held: ${[...new Set(beat.map((s) => s.hold))].join(',')}`);
  console.log(`zoom: before ${base.toFixed(3)}, peak in the beat ${peak.toFixed(3)} (x${(peak / base).toFixed(2)})`);
  console.log(`after the beat the clock starts from ${after[0]?.ghostLeft?.toFixed(2)} and is running: ${after.length > 3 && after[after.length - 1].ghostLeft < after[0].ghostLeft}; card shown only at the end: ${samples[samples.length - 1]?.mode}`);
  await ctx.close();
}

if (which === 'all' || which === 'train') {
  // Do nothing in the lesson: the arrow comes after 5 s of lesson time, the next lesson after 10 s. (Headless Chrome runs the
  // game slower than the clock, so this waits for the game's own log lines and reports lesson time from them.)
  const { page, ctx, logs } = await open('tut=2', false);
  const has = (re) => logs.some(([, m]) => re.test(m));
  for (let i = 0; i < 400 && !has(/arrow/); i++) await wait(100);
  await wait(300);
  await page.screenshot({ path: `tmp-p-${device}-arrow.png` });
  for (let i = 0; i < 600 && !has(/step bite/); i++) await wait(100);
  const frames = await page.evaluate(() => window.__vr ? 'fps ok' : 'no perf');
  const at = (re) => { const e = logs.find(([, m]) => re.test(m)); return e ? e[0] : null; };
  const t0 = at(/step boost/);
  console.log(`lesson changes with no input: ${logs.map(([t, m]) => `${((t - logs[0][0]) / 1000).toFixed(1)}s wall ${m.replace('[tutorial] ', '')}`).join(' | ')}`);
  const wallArrow = (at(/arrow/) - t0) / 1000;
  const wallNext = (at(/step bite/) - t0) / 1000;
  console.log(`the arrow came ${wallArrow.toFixed(1)} s after the lesson began (the first seconds include start-up); the lesson moved on ${(wallNext - wallArrow).toFixed(1)} s after the arrow (should be 5.0: arrow at 5 s, advance at 10 s); ${frames}`);
  await ctx.close();
}
if (which === 'all' || which === 'cue') {
  // The lunge lesson: walk toward the dummy; the ring shows once a lunge there would win. Same view as a live round.
  const { page, ctx } = await open('tut=4', false);
  await wait(1200);
  const w = phone ? 390 : 1280;
  const h = phone ? 844 : 720;
  await page.mouse.move(w / 2 - 70, h / 2 - 170);
  await wait(2200);
  await page.screenshot({ path: `tmp-p-${device}-cue.png` });
  await ctx.close();
}
await browser.close();
