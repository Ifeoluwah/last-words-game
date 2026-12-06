// Does hovering the round buttons show their tooltip? Directly, and inside a cross-origin iframe the way Reddit embeds the game.
// Also reports what element is on top of each button. Usage: node tools/smoke-hover.mjs   (needs the harness on :5290 and `npm run build`)
import http from 'node:http';
import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// A page on another origin (port 5291) that embeds the game, like Reddit's webview does.
const wrapper = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html');
  const q = new URL(req.url, 'http://x').searchParams.get('q') ?? '';
  res.end(`<!doctype html><html><body style="margin:0;background:#222"><iframe id="g" src="http://localhost:5290/game.html?${q}" style="position:fixed;inset:0;width:100%;height:100%;border:0" allow="autoplay" sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-pointer-lock"></iframe></body></html>`);
}).listen(5291);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const BUTTONS = [['.skin-btn', 'Skins'], ['.help-btn', 'How to play'], ['.sound-btn', 'Sound on']];
const run = async (label, embedded, size) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(size);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  const q = 'as=hover1';
  await page.goto(embedded ? `http://localhost:5291/?q=${encodeURIComponent(q)}` : `http://localhost:5290/game.html?${q}`, { waitUntil: 'load', timeout: 60000 });
  const frame = embedded ? page.frames().find((f) => f !== page.mainFrame()) : page.mainFrame();
  await frame.waitForSelector('.play-btn');
  await wait(2500);
  console.log(`--- ${label} (${size.width}x${size.height})`);
  for (const [sel, want] of BUTTONS) {
    const info = await frame.evaluate((sel) => {
      const b = document.querySelector(sel);
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const pts = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.15], [0.5, 0.85]];
      const tops = pts.map(([fx, fy]) => { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); return e === b || b.contains(e) ? 'self' : `${e?.tagName}.${e?.className}`; });
      const chain = [];
      for (let e = b; e && e !== document.documentElement; e = e.parentElement) { const cs = getComputedStyle(e); chain.push(`${e.id ? '#' + e.id : e.className || e.tagName}[z=${cs.zIndex},pe=${cs.pointerEvents},pos=${cs.position}]`); }
      return { box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], onTop: [...new Set(tops)], chain: chain.slice(0, 5).join(' < ') };
    }, sel);
    if (!info) { console.log(sel, 'NOT FOUND'); continue; }
    // Real mouse moves over the top-level page (into the iframe when embedded).
    const x = info.box[0] + info.box[2] / 2;
    const y = info.box[1] + info.box[3] / 2;
    await page.mouse.move(640, 500);
    await wait(150);
    await page.mouse.move(x - 12, y + 2, { steps: 4 });
    await page.mouse.move(x, y, { steps: 6 });
    await wait(350);
    const tip = await frame.evaluate(() => { const t = document.querySelector('.tip'); return t && t.classList.contains('on') ? t.textContent : null; });
    console.log(`${sel}: tooltip ${tip === want ? 'SHOWN' : `MISSING (got ${JSON.stringify(tip)})`}; on top at 5 points: ${info.onTop.join(', ')}`);
    if (sel === '.help-btn') console.log(`   stacking chain: ${info.chain}`);
    await page.mouse.move(640, 500);
    await wait(200);
  }
  await ctx.close();
};
const only = process.argv[2] === 'fallback';
if (!only) await run('direct', false, { width: 1280, height: 720 });
if (!only) await run('embedded in a cross-origin iframe', true, { width: 1280, height: 720 });
if (!only) await run('direct', false, { width: 1920, height: 880 });
if (!only) await run('embedded in a cross-origin iframe', true, { width: 1920, height: 880 });
// A narrow window (Reddit's expanded view can be much narrower than the screen): the phone layout, still with a mouse.
if (!only) await run('embedded, narrow window', true, { width: 700, height: 560 });

// Fallbacks: hover through plain mouse events only (no pointer events), and a tap on a touchscreen must not show a tip.
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto('http://localhost:5290/game.html?as=hover2', { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.help-btn');
  await wait(2000);
  const tip = () => page.evaluate(() => { const t = document.querySelector('.tip'); return t && t.classList.contains('on') ? t.textContent : null; });
  await page.evaluate(() => document.querySelector('.help-btn').dispatchEvent(new MouseEvent('mouseenter')));
  await wait(200);
  console.log('--- fallback: a plain mouseenter (no pointer events) on ? ->', await tip());
  await page.evaluate(() => document.querySelector('.help-btn').dispatchEvent(new MouseEvent('mouseleave')));
  await wait(200);
  console.log('    and mouseleave hides it ->', await tip());
  await ctx.close();
}
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto('http://localhost:5290/game.html?as=hover3', { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.help-btn');
  await wait(2000);
  const b = await (await page.$('.sound-btn')).boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await wait(400);
  console.log('--- a tap on a touchscreen shows no tip ->', await page.evaluate(() => { const t = document.querySelector('.tip'); return t && t.classList.contains('on') ? t.textContent : null; }));
  await ctx.close();
}
await browser.close();
wrapper.close();
