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
import { SoftCat } from './SoftCat';
import { type DayView, floorDepth } from './View';

const { hana: motion, terrace } = TUNING;
const TAU = Math.PI * 2;

/** Grandma on her cushion beside the truck, from the first departure on. She keeps the player company, and nothing about her needs a tap. */
export class HanaView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: SoftCat;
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
    this.cat = new SoftCat(scene, 'hana-sit', 0.2);
    this.cat.mesh.setVisible(false);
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
    cat.mesh.setVisible(now === 'here');
    cushion.setVisible(now === 'out');
    shadow.setVisible(now !== 'home');
    if (now === 'home') return;
    const { x, y, height } = hanaPlace(place, tables.length);
    const depth = floorDepth(hanaSpot(tables.length).v);
    cat.mesh.setDepth(depth);
    cushion.setDepth(depth);
    shadow.setDepth(depth - 0.002).setPosition(x, y - height * 0.03).setScale((height / 108) * this.art.unit);
    if (now === 'out') return void cushion.setPosition(x, y).setScale(height / cushion.height);

    if (screen === 'service') this.since += dt;
    this.glad = Math.max(0, this.glad - dt);
    const glad = this.glad > 0;
    const does = hanaDoes(day, Math.floor(this.since / motion.turnSeconds));
    cat.show(glad ? 'hana-happy' : does === 'sit' ? blink('hana-sit', this.clock, 0.6) : `hana-${does}`);
    const { pose } = cat;
    const naps = !glad && does === 'nap';
    const swing = Math.sin((this.clock / (terrace.rockSeconds * (naps ? 1.8 : 1.2))) * TAU);
    pose.breath = Math.sin((this.clock / terrace.breathSeconds) * (naps ? 0.6 : 1) * TAU) * terrace.breath * (naps ? 1.6 : 1);
    pose.tilt = swing * terrace.headRock * (glad ? 1.8 : naps ? 0.4 : 0.8);
    // Needles click softly: a tiny nod with every stitch.
    pose.nod = naps ? terrace.napNod * 0.5 : !glad && does === 'knit' ? Math.sin(this.clock * motion.stitch) * motion.stitchNod : 0;
    pose.sway = glad ? Math.sin(this.clock * 9) * terrace.rock : 0;
    cat.settle(dt);
    cat.mesh.setPosition(x, y).setScale(height / cat.height);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.cat.destroy();
    this.cushion.destroy();
    this.shadow.destroy();
    this.art.destroy();
  }
}

