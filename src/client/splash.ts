import { requestExpandedMode } from '@devvit/web/client';
import { applyThemeCss } from './themeCss.ts';

applyThemeCss();

const start = document.getElementById('start-button');
if (start) {
  start.addEventListener('click', (e) => {
    requestExpandedMode(e, 'game');
  });
}
