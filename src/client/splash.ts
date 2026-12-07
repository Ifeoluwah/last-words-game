import { requestExpandedMode } from '@devvit/web/client';
import { modifierById, modifierFor } from '../shared/daily.ts';
import { utcDay } from '../shared/day.ts';
import { api } from './api.ts';
import { loadFonts } from './fonts.ts';
import { applyThemeCss } from './themeCss.ts';

applyThemeCss();
void loadFonts();

const start = document.getElementById('start-button');
if (start) {
  start.addEventListener('click', (e) => {
    requestExpandedMode(e, 'game');
  });
}

// Today's rule: shown at once from the date, then confirmed (with the day number, and yesterday's champion's pick) by the server.
const line = document.getElementById('daily');
const show = (day: string, n?: number, id?: string): void => {
  const m = (id ? modifierById(id) : undefined) ?? modifierFor(day);
  if (line) line.textContent = `${n ? `DAY ${n}  ·  ` : ''}${m.name.toUpperCase()}`;
};
show(utcDay());
void api
  .daily()
  .then((d) => show(d.day, d.dayNumber, d.modifier))
  .catch(() => undefined);
