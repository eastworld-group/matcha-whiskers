import type * as Phaser from 'phaser';
import { hanaSpot } from '../config/floor';
import { hanaDoes, hanaOn } from '../config/hana';
import { hanaPlace, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import { isDrink } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { INK } from './palette';
import { blink, picture } from './pictures';
import { LayeredCat } from './LayeredCat';
import { CALM } from './motion';
import { type DayView, floorDepth } from './View';

const { hana: motion, terrace } = TUNING;
const TAU = Math.PI * 2;

/** Grandma on her cushion beside the truck, from the first departure on. She keeps the player company, and nothing about her needs a tap. */
export class HanaView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: LayeredCat;
  private readonly nap: Phaser.GameObjects.Image;
  private readonly cushion: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly offs: (() => void)[];
  private place: Layout | null = null;
  private clock = 0;
  /** Seconds since the truck opened, for what she does. */
  private since = 0;
  private glad = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('shadow', box(52, 12), (pen) => {
      pen.globalAlpha = 0.16;
      ellipse(pen, 0, 0, 50, 9);
      finish(pen, INK, null);
      pen.globalAlpha = 1;
    });
    this.shadow = art.image('shadow').setVisible(false);
    this.cushion = picture(scene, 'hana-away').setVisible(false);
    this.nap = picture(scene, 'hana-nap').setVisible(false);
    this.cat = new LayeredCat(scene, 'hana');
    this.cat.root.setVisible(false);
    const cheer = () => (this.glad = motion.gladSeconds);
    this.offs = [
      bus.on('heart', cheer),
      bus.on('party', ({ on }) => on && cheer()),
      bus.on('sent', ({ parcel }) => parcel.paws === 3 && isDrink(parcel.item) && cheer()),
      bus.on('screen', () => (this.since = this.glad = 0)),
    ];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update({ day, screen, tables, tasting }: DaySnapshot, dtMs: number): void {
    const { place, cat, cushion, shadow } = this;
    if (!place) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    const now = screen === 'story' || tasting ? 'home' : hanaOn(day);
    cat.root.setVisible(now === 'here');
    this.nap.setVisible(false);
    cushion.setVisible(now === 'out');
    shadow.setVisible(now !== 'home');
    if (now === 'home') return;
    const { x, y, height } = hanaPlace(place, tables.length);
    const depth = floorDepth(hanaSpot(tables.length).v);
    cat.root.setDepth(depth);
    cushion.setDepth(depth);
    shadow.setDepth(depth - 0.002).setPosition(x, y - height * 0.03).setScale((height / 108) * this.art.unit);
    if (now === 'out') return void cushion.setPosition(x, y).setScale(height / cushion.height);

    if (screen === 'service') this.since += dt;
    this.glad = Math.max(0, this.glad - dt);
    const glad = this.glad > 0;
    const does = hanaDoes(day, Math.floor(this.since / motion.turnSeconds));
    const naps = !glad && does === 'nap';
    const knit = !glad && does === 'knit';
    const swing = Math.sin((this.clock / (terrace.rockSeconds * (naps ? 1.8 : 1.2))) * TAU);
    const breath = CALM ? 0 : Math.sin((this.clock / terrace.breathSeconds) * (naps ? 0.6 : 1) * TAU) * terrace.breath;
    cat.root.setVisible(!naps);
    if (naps) {
      const scale = height / this.nap.height;
      this.nap.setVisible(true).setPosition(x, y).setScale(scale, scale * (1 + breath)).setDepth(depth);
      return;
    }
    const beat = Math.sin(this.clock * motion.stitch);
    cat.hanaHands(knit, glad, beat);
    cat.pose(dt, blink('hana-sit', this.clock, 0.6) === 'hana-sit-blink', glad,
      swing * terrace.headRock + (glad ? beat * TUNING.acting.bow : 0), swing, knit || glad ? beat : 0);
    const scale = height / cat.height;
    cat.root.setPosition(x, y).setScale(scale, scale * (1 + breath));
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.cat.destroy();
    this.nap.destroy();
    this.cushion.destroy();
    this.shadow.destroy();
    this.art.destroy();
  }
}

