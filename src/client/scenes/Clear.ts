import { css } from '../../shared/theme.ts';
import * as Phaser from 'phaser';
import { CAUSES } from '../../shared/types.ts';
import type { Cause } from '../../shared/types.ts';
import { api } from '../api.ts';
import { Backdrop } from '../backdrop.ts';
import { session } from '../session.ts';
import { button, h, overlay, toast } from '../ui/dom.ts';

const font = (size: number, color = css('white')) => ({ fontFamily: 'monospace', fontSize: `${size}px`, color, align: 'center' });

const CAUSE_WORD: Record<Cause, [string, string]> = {
  spike: ['spike', 'spikes'],
  door: ['door', 'doors'],
  fall: ['fall', 'falls'],
  crush: ['crush', 'crushes'],
  other: ['skill issue', 'skill issues'],
};

/** "You died 7 times: 4 spikes, 2 doors, 1 skill issue". */
export const breakdown = (causes: Record<Cause, number>): string =>
  CAUSES.filter((c) => causes[c] > 0)
    .map((c) => `${causes[c]} ${CAUSE_WORD[c][causes[c] === 1 ? 0 : 1]}`)
    .join(', ');

export class Clear extends Phaser.Scene {
  private panel: HTMLElement | null = null;
  private backdrop!: Backdrop;

  constructor() {
    super('Clear');
  }

  create(): void {
    const sess = session();
    const { data } = sess;
    this.scale.setGameSize(960, 540);
    this.backdrop = new Backdrop(this, 960, 540);
    const t = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): void => {
      this.add.text(480, y, text, style).setOrigin(0.5);
    };
    t(110, 'You made it.', font(54, css('mint')));
    const n = sess.deaths;
    t(180, n === 0 ? 'Without dying. Show-off.' : `You died ${n} ${n === 1 ? 'time' : 'times'}.`, font(28));
    if (n > 0) t(218, breakdown(sess.causes), font(18, css('lavender')));
    t(262, `${data.stats.clears} cleared today · ${data.stats.deaths} deaths`, font(16, css('lilac')));
    t(296, `Come back tomorrow for Day ${data.dayNumber + 1}`, font(20, css('candle')));

    const panel = h('div', 'panel');
    panel.style.top = 'auto';
    panel.style.bottom = '12px';
    const row = h('div', 'row');
    const again = button('Play again', 'btn', () => this.scene.start('Splash'));
    row.append(again);
    if (data.me.loggedIn) {
      const post = button('Post my run to the thread', 'btn ghost', () => void this.post(post));
      post.disabled = sess.commented;
      row.append(post);
    }
    panel.append(row);
    overlay().append(panel);
    this.panel = panel;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.panel?.remove());
  }

  override update(_t: number, delta: number): void {
    this.backdrop.update(delta);
  }

  /** Only runs when the player taps the button. The server limits it to once per user per day. */
  private async post(btn: HTMLButtonElement): Promise<void> {
    const sess = session();
    btn.disabled = true;
    try {
      await api.comment({ deaths: sess.deaths });
      sess.commented = true;
      toast('Posted to the thread.', true);
    } catch (e) {
      btn.disabled = false;
      toast(e instanceof Error ? e.message : 'Could not post.');
    }
  }
}
