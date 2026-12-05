import { requestExpandedMode } from '@devvit/web/client';
import { modifierFor } from '../shared/daily.ts';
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

// Today's rule: shown at once from the date, then confirmed (with the day number) by the server.
const line = document.getElementById('daily');
const show = (day: string, n?: number): void => {
  if (line) line.textContent = `${n ? `DAY ${n}  \u00b7  ` : ''}${modifierFor(day).name.toUpperCase()}`;
};
show(utcDay());
void api
  .daily()
  .then((d) => show(d.day, d.dayNumber))
  .catch(() => undefined);
