import * as Phaser from 'phaser';
import { formatTime, ordinal, shareText } from '../../shared/race.ts';
import { css, textStyle } from '../../shared/theme.ts';
import { Backdrop } from '../backdrop.ts';
import { startMode } from '../modeStart.ts';
import { session } from '../session.ts';
import { button, h, overlay, toast } from '../ui/dom.ts';
import { VIEW_H, VIEW_W } from '../view.ts';

const CX = VIEW_W / 2;

/** Race the Crowd result: how many ghosts you beat, your place, and a line to share. Never touches the Solo board. */
export class RaceEnd extends Phaser.Scene {
  private backdrop!: Backdrop;
  private panel: HTMLElement | null = null;

  constructor() {
    super('RaceEnd');
  }

  create(): void {
    const sess = session();
    const { race } = sess;
    this.scale.setGameSize(VIEW_W, VIEW_H);
    this.backdrop = new Backdrop(this, VIEW_W, VIEW_H);
    if (!race) {
      this.scene.start('Splash');
      return;
    }
    const { me, standing: st } = race;
    const t = (y: number, text: string, size: number, color: Parameters<typeof css>[0] = 'white'): void => {
      this.add.text(CX, y, text, { ...textStyle(size, color), wordWrap: { width: VIEW_W - 50 } }).setOrigin(0.5);
    };

    t(90, me.finished ? 'YOU ESCAPED' : 'THE FOG GOT YOU', 38, me.finished ? 'candle' : 'blood');
    t(160, st.rivals === 0 ? 'No ghosts to beat yet' : `You beat ${st.beat} of ${st.rivals} ghosts`, 26);
    t(230, `${ordinal(st.place)} of ${st.total}`, 58, 'candle');
    t(290, `▲ ${me.height}m   ⏱ ${formatTime(me.ticks)}`, 20, 'lavender');
    if (st.rivals === 0) t(340, 'Play Solo Climb to leave the first ghost.', 16, 'lavender');

    st.rows.slice(0, 10).forEach((row, i) => {
      const y = 350 + i * 36;
      const color = row.you ? 'candle' : st.rows.indexOf(row) < st.place - 1 ? 'lavender' : 'mint';
      const left = this.add.text(70, y, `${i + 1}. ${row.name}`, textStyle(18, color)).setOrigin(0, 0.5);
      left.setFontStyle(row.you ? 'bold' : 'normal');
      const right = row.result.finished ? `🏁 ${formatTime(row.result.ticks)}` : `▲ ${row.result.height}m`;
      this.add.text(VIEW_W - 70, y, right, textStyle(18, color)).setOrigin(1, 0.5);
    });

    const text = shareText(sess.data.dayNumber, me, st);
    const panel = h('div', 'panel');
    panel.style.top = 'auto';
    panel.style.bottom = '12px';
    panel.append(h('div', 'quote', text.split('\n').join(' · ')));
    const row = h('div', 'row');
    row.append(
      button('Race again', 'btn primary', () => void startMode(this, 'race')),
      button('Solo Climb', 'btn ghost', () => void startMode(this, 'solo')),
    );
    const share = h('div', 'row');
    share.append(button('Copy result to share', 'btn ghost', () => void this.copy(text)));
    panel.append(row, share);
    overlay().append(panel);
    this.panel = panel;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.panel?.remove());
  }

  private async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      toast('Result copied. Paste it anywhere.', true);
    } catch {
      toast('Could not copy. Select the text above instead.');
    }
  }

  override update(_t: number, delta: number): void {
    this.backdrop.update(delta);
  }
}
