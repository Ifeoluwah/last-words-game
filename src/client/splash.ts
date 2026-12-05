import { css, rgba } from '../shared/theme.ts';
import { applyThemeCss } from './themeCss.ts';
import { requestExpandedMode } from '@devvit/web/client';
import type { SplashResponse } from '../shared/api.ts';
import { heatBins } from '../shared/heat.ts';
import { LEVELS } from '../shared/levels/index.ts';
import { MODIFIER_NAMES } from '../shared/modifiers.ts';
import { api } from './api.ts';

applyThemeCss();

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el;
};

const canvasEl = (id: string): HTMLCanvasElement => {
  const el = $(id);
  if (!(el instanceof HTMLCanvasElement)) throw new Error(`#${id} is not a canvas`);
  return el;
};

const show = (el: HTMLElement, text: string): void => {
  el.textContent = text;
  el.hidden = false;
};

const drawHeat = (canvas: HTMLCanvasElement, s: SplashResponse): void => {
  const k = Math.min(288 / s.levelWidth, 170 / s.levelHeight);
  canvas.width = Math.round(s.levelWidth * k);
  canvas.height = Math.round(s.levelHeight * k);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const level = LEVELS.find((l) => l.name === s.levelName);
  ctx.lineWidth = 1;
  ctx.strokeStyle = css('lilac');
  for (const r of level?.platforms ?? []) ctx.strokeRect(r.x * k + 0.5, r.y * k + 0.5, Math.max(1, r.w * k), Math.max(1, r.h * k));
  ctx.strokeStyle = css('purple');
  for (const r of level?.spikes ?? []) ctx.strokeRect(r.x * k + 0.5, r.y * k + 0.5, Math.max(1, r.w * k), Math.max(1, r.h * k));
  if (level) {
    ctx.strokeStyle = css('lavender');
    ctx.strokeRect(level.goal.x * k, level.goal.y * k, Math.max(2, level.goal.w * k), Math.max(3, level.goal.h * k));
  }
  // Deaths glow like candles; additive so busy spots brighten without a solid fill.
  ctx.globalCompositeOperation = 'lighter';
  const cols = 36;
  const rows = Math.max(1, Math.round(cols * (s.levelHeight / s.levelWidth)));
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;
  heatBins(s.heat, s.levelWidth, s.levelHeight, cols, rows).forEach((v, i) => {
    if (v <= 0) return;
    const cx = ((i % cols) + 0.5) * cw;
    const cy = (Math.floor(i / cols) + 0.5) * ch;
    const r = 5 + v * 9;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, rgba(v > 0.55 ? 'candle' : 'ember', 0.35 + v * 0.45));
    g.addColorStop(1, rgba('ember', 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  });
};
const render = (s: SplashResponse): void => {
  show($('day'), `Day ${s.dayNumber}: ${s.levelName}`);
  show($('deaths'), `${s.deaths} Redditors died here today`);
  if (s.modifier) show($('modifier'), `CURSED SUNDAY: ${MODIFIER_NAMES[s.modifier]}`);
  const y = s.yesterdayTopGrave;
  if (y) show($('yesterday'), `Yesterday's top grave: “${y.text}” by u/${y.username}`);
  if (s.hook) {
    show(
      $('hook'),
      s.hook.score >= 0
        ? `Your last words “${s.hook.text}” got ${s.hook.score} upvotes`
        : `Your last words “${s.hook.text}” were called a lie ${-s.hook.score} times`,
    );
  }
  drawHeat(canvasEl('heat'), s);
};

$('start-button').addEventListener('click', (e) => {
  requestExpandedMode(e, 'game');
});

api
  .splash()
  .then(render)
  .catch(() => show($('day'), 'Tap play to enter the graveyard'));
