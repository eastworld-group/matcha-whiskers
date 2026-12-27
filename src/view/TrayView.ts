import type * as Phaser from 'phaser';
import { type Layout, onButton, trayPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, Paws } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow, pop } from './motion';
import { picture, scaleFor } from './pictures';
import { INK, PAINT } from './palette';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;
const HALF = { w: 50, h: 17 };

/** A small tray on the counter that keeps one finished drink for a later guest. */
export class TrayView implements DayView {
  private readonly art: ArtSheet;
  private readonly body: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly drink: Phaser.GameObjects.Image;
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private readonly off: () => void;
  private screen: Layout | null = null;
  private scale = 1;
  private shown = 0;
  private paws: 0 | Paws = 0;
  private wiggle = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('glow', box(HALF.w + 9, HALF.h + 9), (pen) => {
      ellipse(pen, 0, 0, HALF.w + 7, HALF.h + 7);
      finish(pen, PAINT.gold, null);
    });
    art.add('tray', box(HALF.w + 3, HALF.h + 8), (pen) => {
      ellipse(pen, 0, 5, HALF.w, HALF.h);
      finish(pen, PAINT.indigo, INK, 3);
      ellipse(pen, 0, 0, HALF.w, HALF.h);
      finish(pen, PAINT.indigoLight, INK, 3);
      ellipse(pen, 0, 0, HALF.w - 8, HALF.h - 5);
      finish(pen, null, PAINT.indigo, 2);
    });
    art.add('dot', box(5), (pen) => {
      ellipse(pen, 0, 0, 3.6, 3.6);
      finish(pen, PAINT.seal, null);
    });
    this.glow = art.image('glow').setAlpha(0);
    this.drink = picture(scene, 'usucha').setPosition(0, 5).setVisible(false);
    for (let i = 0; i < 3; i++) this.dots.push(art.image('dot').setVisible(false));
    this.body = scene.add
      .container(0, 0, [this.glow, art.image('tray'), this.drink, ...this.dots])
      .setDepth(DEPTH.drinks);
    this.off = bus.on('notYet', ({ what }) => what === 'tray' && (this.wiggle = 1));
  }

  layout(layout: Layout): void {
    this.screen = layout;
    const place = trayPlace(layout);
    this.scale = place.w / ((HALF.w + 3) * 2);
    this.body.setPosition(place.x, place.y + place.h * 0.2).setScale(this.scale);
    this.art.paint(this.scale * layout.density);
  }

  onTray(x: number, y: number): boolean {
    return this.screen !== null && onButton(trayPlace(this.screen), x, y);
  }

  update({ screen, tray, bowl }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.body.setVisible(screen !== 'story');
    if (tray && !this.paws) this.shown = 0;
    if (tray !== this.paws) {
      this.paws = tray;
      this.dots.forEach((dot, i) => dot.setVisible(i < tray).setPosition((i - (tray - 1) / 2) * 11, 12));
    }
    this.shown = tray ? Math.min(1, this.shown + dt * ui.slipIn) : 0;
    this.drink.setVisible(tray > 0).setScale(scaleFor(this.drink, 46) * pop(this.shown));

    const useful = screen === 'service' && !tray && bowl.phase === 'whisk' && bowl.foamStage >= 2;
    this.glow.setAlpha(follow(this.glow.alpha, useful ? 0.6 + 0.25 * Math.sin(this.clock * ui.glowPulse) : 0, ui.glowLag, dt));
    this.wiggle = Math.max(0, this.wiggle - dt * ui.wiggleSpeed);
    this.body.rotation = Math.sin(this.wiggle * Math.PI * ui.wiggleTurns) * this.wiggle * ui.wiggleSway;
  }

  destroy(): void {
    this.off();
    this.body.destroy();
    this.art.destroy();
  }
}
