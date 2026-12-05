import { css } from '../shared/theme.ts';
import { applyThemeCss } from './themeCss.ts';
import { requestExpandedMode } from '@devvit/web/client';
import type { SplashResponse } from '../shared/api.ts';
import { heatBins, heatColor } from '../shared/heat.ts';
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
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const k = canvas.width / s.levelWidth;
  const level = LEVELS.find((l) => l.name === s.levelName);
  ctx.fillStyle = css('brown');
  for (const r of level?.platforms ?? []) ctx.fillRect(r.x * k, r.y * k, Math.max(1, r.w * k), Math.max(1, r.h * k));
  if (level) {
    ctx.fillStyle = css('teal');
    ctx.fillRect(level.goal.x * k, level.goal.y * k, Math.max(2, level.goal.w * k), Math.max(2, level.goal.h * k));
  }
  const cols = 48;
  const rows = Math.round(cols * (s.levelHeight / s.levelWidth));
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;
  heatBins(s.heat, s.levelWidth, s.levelHeight, cols, rows).forEach((v, i) => {
    if (v <= 0) return;
    ctx.fillStyle = heatColor(v);
    ctx.fillRect((i % cols) * cw, Math.floor(i / cols) * ch, cw + 0.5, ch + 0.5);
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
