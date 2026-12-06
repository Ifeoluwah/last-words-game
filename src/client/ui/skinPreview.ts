import * as Phaser from 'phaser';
import { css } from '../../shared/theme.ts';
import type { SkinDef, SkinId } from '../../shared/skins.ts';
import { lengthFor } from '../../shared/snake/constants.ts';
import { Trail } from '../../shared/snake/trail.ts';
import { ORB } from '../../shared/snake/types.ts';
import type { World } from '../../shared/snake/types.ts';
import { addOrb, addSnake, createWorld, refreshBody } from '../../shared/snake/world.ts';
import { SnakeView } from '../snakeView.ts';

const PREVIEW_MASS = 46;
/** World units shown across one card's shortest side, before its own camera zoom is set from its pixel size. */
const WORLD_SPAN = 170;

/** An S-curve trail, centred on `originX`, so the body reads as a real snake, not a straight bar. */
const sCurveTrail = (originX: number): Trail => {
  const t = new Trail(originX, 0, 0, 1);
  const len = lengthFor(PREVIEW_MASS) + 40;
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = originX - len / 2 + u * len;
    const y = Math.sin(u * Math.PI * 1.6) * (len * 0.16);
    t.push(x, y);
  }
  return t;
};

type Card = { camera: Phaser.Cameras.Scene2D.Camera; active: boolean; t: number; originX: number; snakeId: number };

/**
 * Every open skin card's mini snake, drawn by the exact code the arena uses (`SnakeView`), as extra cameras on the
 * scene that is already running (the title screen's Arena scene) and its one WebGL context, not a second one. A
 * phone (and software-rendered headless Chrome) has a low limit on simultaneous WebGL contexts, so the picker
 * never creates a `Phaser.Game` of its own: every card is just another camera "window" into one shared world,
 * each snake far apart from the others (2000 units) so no card's view can ever reach into another's.
 */
export class SkinPreviewBoard {
  private readonly view: SnakeView;
  private readonly world: World;
  private readonly cards = new Map<SkinId, Card>();
  private nextOriginX = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.world = createWorld(1);
    this.world.mods.ambientOrbs = 0;
    this.view = new SnakeView(scene);
    this.view.showLabels = false;
    this.view.calm = false;
  }

  /** Add one card's live snake and the camera that frames it: a 1x1 viewport until place() positions it for real. */
  add(def: SkinDef): void {
    const originX = this.nextOriginX;
    this.nextOriginX += 2000;
    const s = addSnake(this.world, 'player', `preview-${def.id}`, null);
    s.mass = PREVIEW_MASS;
    s.peak = PREVIEW_MASS;
    s.skin = def.id;
    s.spawnedAt = -10;
    s.x = originX;
    s.y = 0;
    s.angle = 0;
    s.trail = sCurveTrail(originX);
    refreshBody(s);
    addOrb(this.world, originX - 90, 46, 1, ORB.AMBIENT);
    addOrb(this.world, originX + 70, -40, 1, ORB.AMBIENT);
    const camera = this.scene.cameras.add(0, 0, 1, 1).setBackgroundColor(css('backdrop')).centerOn(originX, 0);
    console.error('[skinpreview] added camera for', def.id, 'total cameras', this.scene.cameras.cameras.length);
    this.cards.set(def.id, { camera, active: false, t: 0, originX, snakeId: s.id });
  }

  /** Move a card's camera window to sit exactly over its card element, in canvas pixels. */
  place(id: SkinId, x: number, y: number, w: number, h: number): void {
    console.error('[skinpreview] place', id, x, y, w, h, 'found card?', this.cards.has(id));
    this.cards.get(id)?.camera.setViewport(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).setZoom(Math.min(w, h) / WORLD_SPAN);
  }

  setActive(id: SkinId, active: boolean): void {
    const card = this.cards.get(id);
    if (card) card.active = active;
  }

  /** Drive the snakes' gentle slither and redraw. Call every frame while the picker is open. */
  update(delta: number): void {
    console.error('[skinpreview] update tick, cards', this.cards.size, 'world snakes', this.world.snakes.length);
    for (const card of this.cards.values()) {
      const s = this.world.snakes.find((o) => o.id === card.snakeId);
      if (!s) continue;
      if (card.active) card.t += delta / 1000;
      s.x = card.originX + Math.sin(card.t * 1.6) * 6;
      s.y = Math.cos(card.t * 1.1) * 3;
    }
    const view = new Phaser.Geom.Rectangle(-200000, -400, 400000, 800);
    for (const card of this.cards.values()) this.view.update(this.world, view, card.camera.zoom, null);
  }

  /** Remove every camera and snake. Call once when the picker closes. */
  destroy(): void {
    for (const card of this.cards.values()) this.scene.cameras.remove(card.camera);
    this.cards.clear();
  }
}
