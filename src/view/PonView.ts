import type * as Phaser from 'phaser';
import { CONTEST } from '../config/content';
import { MOST_TABLES, ponSpot } from '../config/floor';
import { seatSpot, guestHeight, type Layout, spotPlace, tablePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import { isDrink } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { CALM, lerp, smooth } from './motion';
import { INK } from './palette';
import { blink, picture, swap } from './pictures';
import { type DayView, floorDepth } from './View';

const { pon: motion } = TUNING;
type Image = Phaser.GameObjects.Image;

/** Pon, the small sailor. He waits at the back with his bag, and carries a glass of lemon water to whoever has waited longest. */
export class PonView implements DayView {
  private readonly art: ArtSheet;
  private readonly image: Image;
  private readonly shadow: Image;
  /** The glass he carries, and those he has put down. */
  private readonly glass: Image;
  private readonly glasses: readonly { readonly image: Image; age: number }[];
  private readonly offs: (() => void)[];
  private place: Layout | null = null;
  private clock = 0;
  private steps = 0;
  private side = 1;
  private happy = 0;
  /** Where he is, as shares of the view. */
  private u = 0;
  private v = 0;
  private tables = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('shadow', box(52, 12), (pen) => {
      pen.globalAlpha = 0.16;
      ellipse(pen, 0, 0, 50, 9);
      finish(pen, INK, null);
      pen.globalAlpha = 1;
    });
    this.shadow = art.image('shadow').setVisible(false);
    this.image = picture(scene, 'pon-wait').setVisible(false);
    this.glass = picture(scene, 'lemon-water').setVisible(false);
    this.glasses = Array.from({ length: MOST_TABLES }, () => ({ image: picture(scene, 'lemon-water').setVisible(false), age: Infinity }));
    this.offs = [
      bus.on('water', ({ table }) => {
        this.happy = motion.happySeconds;
        if (this.glasses[table]) this.glasses[table].age = 0;
      }),
      bus.on('party', ({ on }) => on && (this.happy = motion.happySeconds)),
    ];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { place, image, shadow, glass } = this;
    if (!place) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    const count = day.tables.length;
    const busy = count >= 3 && (CONTEST.has(day.day) || day.guests.some(g => g.stage === 'line'));
    const here = day.upgrades.pon > 0 && !day.tasting && (!busy || day.water !== null);
    for (const one of [image, shadow]) one.setVisible(here);
    this.showGlasses(day, count, dt);
    if (!here) return void glass.setVisible(false);
    const home = count >= 3 ? { u: 0.158, v: 0.56 } : ponSpot(count, CONTEST.has(day.day));
    if (count !== this.tables) {
      this.tables = count;
      this.u = home.u;
      this.v = home.v;
    }
    this.happy = Math.max(0, this.happy - dt);
    const before = this.u;
    let walks = false;
    if (day.water) {
      // He is there a moment before he puts it down.
      const seat = seatSpot(place, day.water.table, count);
      const way = smooth(Math.min(1, day.water.progress * motion.early));
      // At the last table there is only room on its left.
      this.u = lerp(home.u, seat.u + (seat.u > motion.beside.last ? -motion.beside.u : motion.beside.u), way);
      this.v = lerp(home.v, count >= 3 ? 0.99 : seat.v + motion.beside.v, way);
      walks = way > 0 && way < 1;
    } else if (this.happy === 0) {
      const [du, dv] = [home.u - this.u, home.v - this.v];
      const far = Math.hypot(du, dv);
      const step = Math.min(1, (motion.speed * dt) / Math.max(far, 1e-6));
      this.u += du * step;
      this.v += dv * step;
      walks = far > motion.near;
    }
    if (Math.abs(this.u - before) > 1e-5) this.side = this.u > before ? 1 : -1;
    this.steps = walks ? this.steps + dt * motion.steps : 0;
    swap(image, walks ? (Math.floor(this.steps * 2) % 2 ? 'pon-step' : 'pon-walk') : this.happy > 0 ? 'pon-happy' : blink('pon-wait', this.clock, motion.blink));
    const { x, y } = spotPlace(place, { u: this.u, v: this.v });
    const tall = guestHeight(place, count);
    const size = tall / motion.canvas;
    const hop = CALM ? 0 : walks ? Math.abs(Math.sin(this.steps * Math.PI)) * motion.hop : this.happy > 0 ? Math.abs(Math.sin(this.happy * motion.joy)) * motion.hop * 2 : 0;
    const breath = CALM || walks ? 0 : Math.sin(this.clock * motion.breathing) * motion.breath;
    const depth = floorDepth(this.v);
    const deliver = !CALM && day.water ? smooth((day.water.progress * motion.early - 1) / (motion.early - 1)) : 0;
    const tilt = CALM ? 0 : walks ? Math.sin(this.steps * Math.PI) * TUNING.acting.roll : deliver * TUNING.acting.bow;
    image.setRotation(tilt * this.side).setPosition(x, y - hop * tall).setScale(size * (walks ? this.side : 1) * (1 - breath), size * (1 + breath)).setDepth(depth);
    shadow.setPosition(x, y).setScale((tall / 150) * this.art.unit).setDepth(depth - 0.002);
    glass.setVisible(day.water !== null);
    if (day.water) {
      const seat = tablePlace(place, day.water.table, count);
      const lx = lerp(x + this.side * tall * motion.glass.x, seat.x + seat.w * motion.table.x, deliver);
      const ly = lerp(y - (motion.glass.y + hop) * tall, seat.y - seat.h * motion.table.y, deliver);
      glass.setPosition(lx, ly - Math.sin(deliver * Math.PI) * tall * TUNING.acting.lift)
        .setScale(lerp(tall * motion.glass.tall, seat.h * motion.table.tall, deliver) / glass.height)
        .setDepth(deliver ? floorDepth(seatSpot(place, day.water.table, count).v, 1) : depth + 0.001);
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const one of [this.image, this.shadow, this.glass, ...this.glasses.map(({ image }) => image)]) one.destroy();
    this.art.destroy();
  }

  /** A glass stays until the tea comes. Sweets go well with it. */
  private showGlasses({ guests }: DaySnapshot, count: number, dt: number): void {
    this.glasses.forEach((one, table) => {
      if (one.age === Infinity) return;
      if (table >= count || !guests.some((guest) => guest.table === table && guest.stage === 'waiting' && !guest.order.some(({ item, served }) => served && isDrink(item)))) one.age = Infinity;
      one.image.setVisible(one.age < Infinity);
      if (one.age === Infinity) return;
      one.age += dt;
      const { x, y, w, h } = tablePlace(this.place!, table, count);
      one.image.setPosition(x + w * motion.table.x, y - h * motion.table.y).setScale(((h * motion.table.tall) / one.image.height) * (CALM ? 1 : 1 + TUNING.acting.lift * Math.sin(Math.min(1, one.age * motion.pop) * Math.PI))).setDepth(floorDepth(seatSpot(this.place!, table, count).v, 1));
    });
  }
}
