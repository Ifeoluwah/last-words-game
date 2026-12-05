// Regenerates public/assets/sprites/*.png from the code-drawn art in src/client/artgen.ts.
// Needs: npm run build && harness running (node --experimental-strip-types tools/harness.mjs 5290)
//        npm i --no-save puppeteer-core
// Usage: node tools/export-art.mjs [harnessUrl]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const base = process.argv[2] ?? 'http://localhost:5290';
const outDir = path.join('public', 'assets', 'sprites');
fs.mkdirSync(outDir, { recursive: true });
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(`${base}/game.html?exportArt=1`);
await page.waitForFunction(() => document.body.dataset.art, { timeout: 20000 });
const art = JSON.parse(await page.evaluate(() => document.body.dataset.art));
for (const [key, url] of Object.entries(art)) {
  const file = key.replace(/([A-Z])/g, '-$1').toLowerCase() + '.png';
  fs.writeFileSync(path.join(outDir, file), Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', file);
}
await browser.close();
