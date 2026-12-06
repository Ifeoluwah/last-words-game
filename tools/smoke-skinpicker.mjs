// Skin picker: mini live previews, locked silhouettes, the equipped border, the Done pill, and the 3x2 phone fit.
// Usage: npm run build; CAREER=alice:10,10,5,1 node tools/harness.mjs 5305  (separate shell)
//        node tools/smoke-skinpicker.mjs
import puppeteer from 'puppeteer-core';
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
  await page.goto(`http://localhost:5305/game.html?as=${as}`, { waitUntil: 'load', timeout: 60000 });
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
  await page.screenshot({ path: 'tmp-skinpicker-phone.png' });
  await ctx.close();
}

// ---- Every unlocked card's camera window draws onto the main game canvas; locked ones show a lock icon only.
{
  const { page, ctx } = await open('desktop', 'alice');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.skin-item')].map((e) => ({
    name: e.querySelector('.skin-name')?.textContent,
    locked: e.classList.contains('locked'),
    on: e.classList.contains('on'),
    hasLock: !!e.querySelector('.skin-lock'),
  })));
  console.log('cards (career unlocked)', JSON.stringify(rows));
  // Pixel-sample the main canvas at each open card's art slot: it must not be solid white or empty (tinting must be working).
  const samples = await page.evaluate(() => {
    const canvas = document.querySelector('#game-container canvas');
    const cRect = canvas.getBoundingClientRect();
    const out = [];
    for (const e of document.querySelectorAll('.skin-item:not(.locked)')) {
      const name = e.querySelector('.skin-name')?.textContent;
      const r = e.querySelector('.skin-art').getBoundingClientRect();
      out.push({ name, cx: r.left + r.width / 2 - cRect.left, cy: r.top + r.height / 2 - cRect.top });
    }
    return out;
  });
  // Scan each card's patch and report the most saturated (least grey/white) pixel found: that is the snake's
  // true body colour, if tinting is working, rather than the near-white highlight at its very centre.
  const pixelReport = await page.evaluate((pts) => {
    const canvas = document.querySelector('#game-container canvas');
    const snap = document.createElement('canvas');
    snap.width = canvas.width;
    snap.height = canvas.height;
    const sctx = snap.getContext('2d');
    sctx.drawImage(canvas, 0, 0);
    const scaleX = canvas.width / canvas.getBoundingClientRect().width;
    const scaleY = canvas.height / canvas.getBoundingClientRect().height;
    return pts.map((p) => {
      const cx = Math.round(p.cx * scaleX);
      const cy = Math.round(p.cy * scaleY);
      const half = Math.round(20 * scaleX);
      const data = sctx.getImageData(Math.max(0, cx - half), Math.max(0, cy - half), half * 2, half * 2).data;
      let best = null;
      let bestSat = -1;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        if (max < 20) continue; // background
        const sat = max - min; // 0 for grey/white, high for a real colour
        if (sat > bestSat) { bestSat = sat; best = [r, g, b]; }
      }
      return { name: p.name, mostColourful: best, saturation: bestSat };
    });
  }, samples);
  console.log('most saturated pixel per card (expect each skin\'s own hue, saturation clearly above 0)', JSON.stringify(pixelReport));
  const onBorder = await page.evaluate(() => { const on = document.querySelector('.skin-item.on'); return on ? getComputedStyle(on).borderColor : null; });
  console.log('equipped border colour', onBorder, '(expect close to white, e.g. rgb(243, 236, 255) or rgb(255,255,255))');
  const doneStyle = await page.evaluate(() => { const d = document.querySelector('.skin-done'); const cs = getComputedStyle(d); return { bg: cs.backgroundImage || cs.backgroundColor, color: cs.color }; });
  console.log('Done button style', JSON.stringify(doneStyle), '(background must not be the old cream #fff2a8)');
  await page.screenshot({ path: 'tmp-skinpicker-desktop.png' });
  await ctx.close();
}

// ---- A player with nothing unlocked: every non-default card is locked, shows a silhouette and the unlock text; tapping one toasts it, never equips it.
{
  const { page, ctx } = await open('desktop', 'nobody');
  const rows = await page.evaluate(() => [...document.querySelectorAll('.skin-item')].map((e) => ({
    name: e.querySelector('.skin-name')?.textContent,
    locked: e.classList.contains('locked'),
    hasLock: !!e.querySelector('.skin-lock'),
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
