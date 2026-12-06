import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async (query, phone = false, preset = false) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { width: 1280, height: 720 });
  const logs = [];
  page.on('console', (m) => { if (m.text().startsWith('[tutorial]')) logs.push(m.text()); });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  if (preset) await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  await page.goto(`http://localhost:5290/game.html?${query}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn'); await wait(1800);
  return { page, logs, ctx };
};
const press = async (page, phone) => { if (phone) await page.tap('.play-btn'); else await page.click('.play-btn'); };
const only = process.argv[2] ?? 'all';

if (only === 'all' || only === 'flow') {
  // First run: PLAY starts the intro, Skip leaves it, and it is remembered on the server and in the browser.
  const { page, logs, ctx } = await open('as=tutA');
  console.log('help button on title:', !!(await page.$('.help-btn')));
  await press(page, false); await wait(3000);
  console.log('after PLAY:', logs.join(' | '), '| skip button:', !!(await page.$('.tut-skip')));
  await page.screenshot({ path: 'tmp-u-step1-desktop.png' });
  await page.click('.tut-skip'); await wait(1200);
  console.log('after Skip:', logs.slice(-1)[0], '| round running (pause button):', await page.$eval('.pause-btn', (e) => getComputedStyle(e).display !== 'none'));
  console.log('server flag:', await page.evaluate(async () => (await (await fetch('/api/daily?as=tutA')).json()).tutorialDone));
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.play-btn'); await wait(1500);
  logs.length = 0; await press(page, false); await wait(2500);
  console.log('second PLAY starts a round, no intro:', logs.length === 0 && !(await page.$('.tut-skip')));
  await ctx.close();
}
if (only === 'all' || only === 'replay') {
  const { page, logs, ctx } = await open('as=tutB', false, true);
  logs.length = 0; await page.click('.help-btn'); await wait(1500);
  console.log('replay via ? :', logs.join(' | '));
  await page.click('.tut-skip'); await wait(1200);
  console.log('replay skip returns to title:', !!(await page.$('.play-btn')) && !(await page.$('.tut-skip')));
  await ctx.close();
}
if (only === 'all' || only === 'steps') {
  for (const [n, phone] of [[1, false], [2, false], [3, false], [4, false], [1, true], [3, true]]) {
    const { page, logs, ctx } = await open(`as=tutS${n}${phone ? 'p' : 'd'}&tut=${n}`, phone);
    await press(page, phone); await wait(3800);
    console.log(`step ${n} ${phone ? 'phone' : 'desktop'}:`, logs.join(' | '));
    await page.screenshot({ path: `tmp-u-step${n}-${phone ? 'phone' : 'desktop'}.png` });
    await ctx.close();
  }
}
if (only === 'all' || only === 'finish') {
  const { page, logs, ctx } = await open('as=tutF&tut=4');
  await press(page, false);
  for (let i = 0; i < 70 && !logs.some((l) => l.includes('finished')); i++) await wait(500);
  await wait(800);
  console.log('finish path:', logs.join(' | '), '| round running:', await page.$eval('.pause-btn', (e) => getComputedStyle(e).display !== 'none'));
  await ctx.close();
}
if (only === 'all' || only === 'hints') {
  for (const [name, q, phone] of [['tail', 'hint=tail', false], ['wall', 'hint=wall&round=60', false], ['reclaim', 'die=3', false], ['tail-phone', 'hint=tail', true], ['wall-phone', 'hint=wall&round=60', true]]) {
    const { page, ctx } = await open(`as=hint${name}&${q}`, phone, true);
    await press(page, phone); await wait(name === 'reclaim' ? 4200 : 2800);     for (let i = 0; i < (name === 'reclaim' ? 12 : 14); i++) { await page.mouse.move(520 + (i % 6) * 18, 300 + (i % 5) * 12); await wait(300); }
    await page.screenshot({ path: `tmp-u-hint-${name}.png` });
    await ctx.close();
  }
}
await browser.close();
