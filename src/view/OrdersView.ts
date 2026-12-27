import type * as Phaser from 'phaser';
import { type Box, type Layout, slipPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestSnapshot } from '../shared/types';
import { ArtSheet, box, finish, line, type Pen } from './ArtSheet';
import { lerp, pop } from './motion';
import { picture } from './pictures';
import { INK, PAINT } from './palette';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;
const SEATS = 3;
/** Drawing units of one slip. */
const HALF = { w: 43, h: 50 };
const CUP = { y: 27, w: 17, h: 11 };

interface Slip {
  readonly body: Phaser.GameObjects.Container;
  readonly drink: Phaser.GameObjects.Image;
  readonly tea: Phaser.GameObjects.Image;
  readonly steam: Phaser.GameObjects.Image;
  shown: number;
  place: Box;
  cut: number;
}

/** A paper slip above each guest: the drink they want, and a cup of tea that slowly empties while they wait. */
export class OrdersView implements DayView {
  private readonly art: ArtSheet;
  private readonly slips: Slip[] = [];
  private screen: Layout | null = null;
  private seats = 1;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    art.add('slip', box(HALF.w + 3, HALF.h + 3), drawSlip);
    art.add('tea', { left: -CUP.w, top: 0, right: CUP.w, bottom: CUP.h * 2 }, drawTea);
    art.add('cup', { left: -CUP.w - 3, top: -3, right: CUP.w + 13, bottom: CUP.h * 2 + 3 }, drawCup);
    art.add('steam', box(10, 8), (pen) => {
      for (const x of [-4, 4]) {
        pen.beginPath();
        pen.moveTo(x, 6);
        pen.bezierCurveTo(x - 5, 1, x + 5, -1, x, -6);
        finish(pen, null, INK, 2);
      }
    });
    for (let i = 0; i < SEATS; i++) {
      const drink = picture(scene, 'usucha').setPosition(0, -3);
      const tea = art.image('tea').setPosition(-3, CUP.y - CUP.h);
      const steam = art.image('steam').setPosition(-3, CUP.y - CUP.h - 10);
      const body = scene.add
        .container(0, 0, [art.image('slip'), drink, tea, art.image('cup').setPosition(-3, CUP.y - CUP.h), steam])
        .setDepth(DEPTH.ui)
        .setVisible(false);
      this.slips.push({ body, drink, tea, steam, shown: 0, place: { x: 0, y: 0, w: 0, h: 0 }, cut: -1 });
    }
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.placeSlips();
    const { h } = slipPlace(layout, 0, 1);
    this.art.paint((h / (HALF.h * 2)) * layout.density);
    for (const { drink } of this.slips) drink.setScale(Math.min(58 / drink.width, 38 / drink.height));
  }

  update({ screen, seats, guests, bowl, tray }: DaySnapshot, dtMs: number): void {
    if (!this.screen) return;
    const dt = dtMs / 1000;
    if (seats !== this.seats) {
      this.seats = seats;
      this.placeSlips();
    }
    this.clock += dt;
    const ready = tray > 0 || bowl.phase === 'whisk' && bowl.foamStage >= 2;
    for (let seat = 0; seat < SEATS; seat++) {
      const slip = this.slips[seat]!;
      const guest = screen === 'service' ? guestAt(guests, seat) : undefined;
      const wanted = guest?.stage === 'waiting';
      slip.shown = wanted ? Math.min(1, slip.shown + dt * ui.slipIn) : Math.max(0, slip.shown - dt * ui.slipOut);
      slip.body.setVisible(slip.shown > 0);
      if (slip.shown === 0) continue;

      const { place } = slip;
      // Nods gently once the bowl is good enough to hand over.
      const nod = ready && wanted ? Math.sin(this.clock * 6) : 0;
      slip.body.setPosition(place.x, place.y + nod * 2);
      slip.body.setScale((place.h / (HALF.h * 2)) * (wanted ? pop(slip.shown) : slip.shown) * (1 + nod * 0.025));
      if (guest && wanted) this.showWarmth(slip, guest.warmth);
    }
  }

  destroy(): void {
    for (const { body } of this.slips) body.destroy();
    this.art.destroy();
  }

  private placeSlips(): void {
    if (!this.screen) return;
    for (let seat = 0; seat < this.seats; seat++) {
      const slip = this.slips[seat]!;
      slip.place = slipPlace(this.screen, seat, this.seats);
      slip.cut = -1;
    }
  }

  private showWarmth(slip: Slip, warmth: number): void {
    const { tea, steam } = slip;
    const { width, height } = tea.frame;
    const top = Math.round(lerp(height * 0.86, height * 0.12, warmth));
    if (top !== slip.cut) tea.setCrop(0, (slip.cut = top), width, height - top);
    steam.setAlpha(warmth).setY(CUP.y - CUP.h - 10 + Math.sin(this.clock * 2.4) * 1.5);
  }
}

function guestAt(guests: readonly GuestSnapshot[], seat: number): GuestSnapshot | undefined {
  for (const guest of guests) if (guest.seat === seat) return guest;
  return undefined;
}

function drawSlip(pen: Pen): void {
  line(pen, [0, -HALF.h - 3, 0, -HALF.h + 6], INK, 3);
  pen.beginPath();
  pen.roundRect(-HALF.w + 2, -HALF.h + 4, HALF.w * 2 - 4, HALF.h * 2 - 6, 9);
  finish(pen, PAINT.paper, INK, 3);
}

function cupShape(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(-CUP.w + 1, 1);
  pen.lineTo(CUP.w - 1, 1);
  pen.bezierCurveTo(CUP.w - 1, CUP.h * 1.5, CUP.w * 0.6, CUP.h * 2 - 1, 0, CUP.h * 2 - 1);
  pen.bezierCurveTo(-CUP.w * 0.6, CUP.h * 2 - 1, -CUP.w + 1, CUP.h * 1.5, -CUP.w + 1, 1);
  pen.closePath();
}

function drawTea(pen: Pen): void {
  cupShape(pen);
  finish(pen, PAINT.gold, null);
}

function drawCup(pen: Pen): void {
  pen.beginPath();
  pen.arc(CUP.w + 2, 7, 6, -Math.PI * 0.5, Math.PI * 0.55);
  finish(pen, null, INK, 2.6);
  cupShape(pen);
  finish(pen, null, INK, 2.6);
}
