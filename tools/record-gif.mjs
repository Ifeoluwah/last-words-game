// Records death -> grave -> respawn as docs/media/gameplay.gif.
// Needs: npm i --no-save puppeteer-core gifenc pngjs, the harness running, and a fresh build.
// Usage: node tools/record-gif.mjs [url] [out.gif]
import puppeteer from 'puppeteer-core';
import gifenc from 'gifenc';
const { GIFEncoder, quantize, applyPalette } = gifenc;
import pngjs from 'pngjs';
const { PNG } = pngjs;
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5290/game.html?as=gifmaker';
const out = process.argv[3] ?? 'docs/media/gameplay.gif';
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const W = 960;
const H = 540;
const OUT_W = 480;
const OUT_H = 270;

const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = [];
const grab = async (hold = 1) => {
  const png = PNG.sync.read(Buffer.from(await page.screenshot({ type: 'png' })));
  const rgba = new Uint8Array(OUT_W * OUT_H * 4);
  for (let y = 0; y < OUT_H; y++) {
    for (let x = 0; x < OUT_W; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) sum += png.data[((y * 2 + dy) * W + (x * 2 + dx)) * 4 + c];
        rgba[(y * OUT_W + x) * 4 + c] = sum >> 2;
      }
    }
  }
  for (let i = 0; i < hold; i++) frames.push(rgba);
};

await page.goto(url, { waitUntil: 'networkidle0' });
await wait(1500);
for (let i = 0; i < 4; i++) { await grab(); await wait(60); }   // splash
await page.keyboard.press('Space');
await wait(500);
await page.keyboard.down('ArrowRight');
let panel = null;
for (let i = 0; i < 60 && !panel; i++) {                          // run until we die
  await grab();
  panel = await page.$('.panel');
}
await page.keyboard.up('ArrowRight');
for (let i = 0; i < 4; i++) { await grab(); await wait(60); }   // panel appears
await page.type('.panel input', 'jump EARLY', { delay: 60 });
for (let i = 0; i < 3; i++) { await grab(); await wait(60); }
await page.keyboard.press('Enter');                               // leave last words, respawn
for (let i = 0; i < 14; i++) { await grab(); await wait(30); }  // respawn + grave drops in
await grab(8);                                                    // linger on the result

if (process.env.DEBUG_FRAMES) {
  fs.mkdirSync('tmp-shots-gif', { recursive: true });
  for (const i of [12, 22, 28, frames.length - 1]) {
    const p = new PNG({ width: OUT_W, height: OUT_H });
    p.data = Buffer.from(frames[i] ?? frames[0]);
    fs.writeFileSync('tmp-shots-gif/f' + i + '.png', PNG.sync.write(p));
  }
}
const gif = GIFEncoder();
for (const rgba of frames) {
  const palette = quantize(rgba, 128);
  gif.writeFrame(applyPalette(rgba, palette), OUT_W, OUT_H, { palette, delay: 110 });
}
gif.finish();
fs.writeFileSync(out, gif.bytes());
console.log(`wrote ${out}: ${frames.length} frames, ${(gif.bytes().length / 1024).toFixed(0)} KB`);
await browser.close();
