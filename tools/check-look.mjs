// The arena background must not change by accident. This plays the game in headless Chrome at desktop and phone sizes, on the title
// screen and in a round, on a normal day, Turbo Day and Lights Out, takes screenshots, and measures the floor:
//   - near-black base (about #05080E), not green and not bright;
//   - no bright green grid (the look of a missing sprite: Phaser's "missing texture" tiled over the floor);
//   - fine hex grid: the grid tile is 180x312 and every sprite arrived (or was drawn by the built-in art);
//   - the team tint never touches the grid lines;
//   - the centre is a little brighter than the corners (spotlight and vignette).
// It also checks that the built-in art takes over when the floor sprite file is blocked, and that the result still looks right.
// Usage: npm run look      (builds first; starts its own harness; --measure prints the numbers; --shots saves the screenshots)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = 5293;
const measureOnly = process.argv.includes('--measure');
const keepShots = process.argv.includes('--shots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const harness = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', 'tools/harness.mjs', String(PORT)], { env: { ...process.env, SEEDRUNS: '6', TEAMSEED: process.env.TEAMSEED ?? 'up,down' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('the harness did not start')), 20000);
  harness.stdout.on('data', (d) => { if (String(d).includes('harness on')) { clearTimeout(t); resolve(); } });
});
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

const SIZES = { desktop: { width: 1280, height: 720 }, phone: { width: 390, height: 844, deviceScaleFactor: 1, hasTouch: true, isMobile: true } };

/** Measure a screenshot in the page itself (no image libraries needed). Everything is read from the pixels. */
const measure = (page, b64) => page.evaluate(async (b64) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  const hist = new Array(256).fill(0);
  let n = 0;
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let green = 0;
  const total = width * height;
  const box = (x0, y0, x1, y1) => {
    let s = 0;
    let k = 0;
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
      const i = (y * width + x) * 4;
      const m = Math.max(data[i], data[i + 1], data[i + 2]);
      if (m < 90) { s += (data[i] + data[i + 1] + data[i + 2]) / 3; k++; }
    }
    return k ? s / k : 0;
  };
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const m = Math.max(r, g, b);
    if (g > 120 && r < 90 && b < 90) green++;
    if (m < 90) { hist[m]++; n++; sr += r; sg += g; sb += b; }
  }
  const pct = (p) => { let acc = 0; for (let v = 0; v < 90; v++) { acc += hist[v]; if (acc >= n * p) return v; } return 89; };
  const cw = Math.round(width * 0.14);
  const ch = Math.round(height * 0.14);
  const corners = (box(0, 0, cw, ch) + box(width - cw, 0, width, ch) + box(0, height - ch, cw, height) + box(width - cw, height - ch, width, height)) / 4;
  const centre = box(Math.round(width * 0.35), Math.round(height * 0.3), Math.round(width * 0.65), Math.round(height * 0.7));
  return { r: sr / n, g: sg / n, b: sb / n, p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), greenFrac: green / total, centre, corners, darkShare: n / total };
}, b64);

const SCENES = [];
for (const size of ['desktop', 'phone']) for (const view of ['title', 'round']) for (const mod of ['', 'turbo', 'lights-out']) SCENES.push({ size, view, mod });

const shoot = async ({ size, view, mod }, { block = null, query = '' } = {}) => {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(SIZES[size]);
  await page.evaluateOnNewDocument(() => localStorage.setItem('vr.tutorial', '1'));
  if (block) {
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().includes(block) ? r.abort() : r.continue()));
  }
  await page.goto(`http://localhost:${PORT}/game.html?as=look${size}&perf=1${mod ? `&mod=${mod}` : ''}${query}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForSelector('.play-btn');
  await wait(2500);
  if (view === 'round') {
    await (SIZES[size].hasTouch ? page.tap('.play-btn') : page.click('.play-btn'));
    // Past the round banners and the spawn protection, with the snake moving.
    for (let i = 0; i < 8; i++) { await page.mouse.move(300 + i * 70, 260 + (i % 3) * 60); await wait(450); }
    await wait(1500);
  }
  const vr = await page.evaluate(() => window.__vr ?? null);
  const png = await page.screenshot({ encoding: 'base64' });
  const stats = await measure(page, png);
  await ctx.close();
  return { stats, vr, png };
};

// What the floor must look like. Bounds are about #05080E plus the soft glow, with room for snakes' glow and the panels.
const LIMITS = {
  /** No colour channel's average over the dark pixels goes above this: near-black, never bright. */
  meanMax: 34,
  /** Green must not lead: the average green may be at most this much above the average blue and red. */
  greenLead: 2,
  /** The brightest 10% of the dark pixels (grid lines, glows) stay below this. */
  p90Max: 60,
  /** The middle of a round is clearly brighter than its corners: the soft spotlight and the edge vignette. */
  spotlight: 1.2,
  /** A bright green grid covers a large share of the screen; the lime orbs cover very little. */
  greenFracMax: 0.012,
  /** Lights Out is darker still. */
  darkMeanMax: 24,
};

const failures = [];
let selfTest = -1;
const rows = [];
const problems = [];
const check = (label, ok, detail) => { if (!ok) problems.push(`${label}: ${detail}`); };
const run = async (scene, opts, label) => {
  problems.length = 0;
  const { stats: s, vr, png } = await shoot(scene, opts);
  rows.push({ label, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v.toFixed(3))])), hex: vr?.hex, missing: (vr?.missing ?? []).join(',') });
  if (keepShots) fs.mkdirSync('tmp-look', { recursive: true }), fs.writeFileSync(`tmp-look/${label.replace(/[^\w-]+/g, '_')}.png`, Buffer.from(png, 'base64'));
  if (measureOnly) return;
  check(label, Math.max(s.r, s.g, s.b) <= LIMITS.meanMax, `floor too bright: average ${s.r.toFixed(1)},${s.g.toFixed(1)},${s.b.toFixed(1)}`);
  check(label, s.g <= Math.max(s.r, s.b) + LIMITS.greenLead, `floor looks green: average ${s.r.toFixed(1)},${s.g.toFixed(1)},${s.b.toFixed(1)}`);
  check(label, s.p90 <= LIMITS.p90Max, `grid or glow too bright: 90th percentile ${s.p90}`);
  check(label, s.greenFrac <= LIMITS.greenFracMax, `bright green over ${(s.greenFrac * 100).toFixed(1)}% of the screen (a missing floor sprite looks like this)`);
  if (scene.mod === 'lights-out') check(label, Math.max(s.r, s.g, s.b) <= LIMITS.darkMeanMax, `Lights Out is not dark enough: ${s.r.toFixed(1)},${s.g.toFixed(1)},${s.b.toFixed(1)}`);
  if (scene.view === 'round') check(label, s.centre >= s.corners * LIMITS.spotlight, `no spotlight/vignette: centre ${s.centre.toFixed(1)}, corners ${s.corners.toFixed(1)}`);
  if (vr) {
    check(label, vr.hex === '180x312', `the grid tile is ${vr.hex}, not the hex tile (180x312)`);
    if (!opts?.block) check(label, (vr.missing ?? []).length === 0, `sprites missing: ${vr.missing.join(', ')}`);
    check(label, vr.floorTint === 0xffffff, `the floor (grid lines) is tinted ${vr.floorTint?.toString(16)}`);
  }
  return [...problems];
};

try {
  for (const scene of SCENES) failures.push(...(await run(scene, {}, `${scene.size} ${scene.view} ${scene.mod || 'normal'}`)));
  // The floor sprite blocked: the built-in art must take over and the look must hold.
  failures.push(...(await run({ size: 'desktop', view: 'title', mod: '' }, { block: 'hex.png' }, 'desktop title, hex.png blocked')));
  failures.push(...(await run({ size: 'phone', view: 'round', mod: '' }, { block: 'sprites/' }, 'phone round, every sprite file blocked')));
  // Self-test: with the fallback switched off, the same blocked file is the green grid, and this check has to say so.
  const broken = await run({ size: 'desktop', view: 'title', mod: '' }, { block: 'hex.png', query: '&noart=1' }, 'SELF-TEST desktop title, hex.png blocked, no fallback');
  selfTest = broken.length;
} finally {
  await browser.close();
  harness.kill();
}
console.table(rows);
if (!measureOnly) {
  if (selfTest === 0) failures.push('the self-test did not catch a missing floor sprite: this check is broken');
  if (failures.length) {
    console.log(`\nLOOK CHECK FAILED (${failures.length}):\n - ${failures.join('\n - ')}`);
    process.exitCode = 1;
  } else console.log(`\nLook check passed: ${rows.length - 1} scenes, and it noticed the deliberately broken one (${selfTest} problems).`);
}
