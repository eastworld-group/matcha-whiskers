import type * as Phaser from 'phaser';
import { type Layout, spotPlace, walkerHeight } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow } from './motion';
import { INK } from './palette';
import { blink, fit, picture, scaleFor, served, swap } from './pictures';
import { floorDepth, type DayView } from './View';

const { chasen: motion } = TUNING;
/** The tray in his paws, as shares of the picture from its bottom middle. */
const TRAY = { x: 0.29, y: 0.425 };
/** The root of his tail, in pixels of the picture from its bottom middle. */
const TAIL = { x: -133, y: -160 };
const PUFFS = 5;

/** Chasen the waiter: he steps, bobs and leans, and the cups on his tray trail a little behind. */
export class WaiterView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly dust: readonly Phaser.GameObjects.Image[];
  private readonly ages: number[] = Array.from({ length: PUFFS }, () => 1);
  private puff = 0;
  private foot = 0;
  private wag = 0;
  private readonly cups: readonly Phaser.GameObjects.Image[];
  private readonly offs: (() => void)[];
  private place!: Layout;
  private clock = 0;
  private lean = 0;
  private turn = 1;
  private trail = 0;
  private nod = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.art = new ArtSheet(scene).add('shadow', box(52, 12), (pen) => {
      pen.globalAlpha = 0.16;
      ellipse(pen, 0, 0, 44, 9);
      finish(pen, INK, null);
      pen.globalAlpha = 1;
    });
    this.art.add('dust', box(9), (pen) => {
      ellipse(pen, 0, 0, 8, 7);
      finish(pen, '#fff6e6', null);
    });
    this.shadow = this.art.image('shadow');
    this.dust = Array.from({ length: PUFFS }, () => this.art.image('dust').setVisible(false));
    this.tail = picture(scene, 'chasen-tail-up');
    this.cat = picture(scene, 'chasen-stand');
    this.cups = [picture(scene, 'usucha'), picture(scene, 'usucha')];
    this.offs = [bus.on('pickedUp', () => (this.nod = 1)), bus.on('guestServed', () => (this.nod = 1))];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update({ waiter, party, tables }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    const tall = walkerHeight(this.place, waiter.v, tables.length, true);
    const { x, y } = spotPlace(this.place, waiter);
    const { walking, carrying } = waiter;
    const facing = walking || carrying.length > 0 ? waiter.facing : Math.floor(this.clock / motion.lookSeconds) % 2 ? 1 : -1;
    const step = this.clock / motion.stepSeconds;
    swap(this.cat, !walking ? blink('chasen-stand', this.clock, 0.4) : Math.floor(step) % 2 ? 'chasen-walk-1' : 'chasen-walk-2');
    this.lean = follow(this.lean, walking ? motion.lean * facing : Math.sin((this.clock / motion.rockSeconds) * Math.PI * 2) * motion.rock, motion.leanLag, dt);
    this.turn = follow(this.turn, facing, motion.turnLag, dt);
    this.nod = Math.max(0, this.nod - dt / motion.nodSeconds);
    const breath = Math.sin((this.clock / motion.breathSeconds) * Math.PI * 2) * motion.breath;
    const nod = Math.sin(this.nod * Math.PI) * motion.nod;
    const dance = party > 0 && !walking ? Math.abs(Math.sin(this.clock * motion.danceSpeed)) * motion.dance : 0;
    const bob = walking ? Math.abs(Math.sin(step * Math.PI)) * motion.bob : dance;
    const scale = scaleFor(this.cat, tall);
    // Turning is a quick squeeze through the middle instead of a hard flip.
    const wide = Math.sign(this.turn || 1) * Math.max(0.6, Math.abs(this.turn));
    const depth = floorDepth(waiter.v, 2);
    this.cat.setPosition(x, y - bob * tall).setRotation(this.lean).setDepth(depth);
    this.cat.setScale(scale * wide * (1 + nod), scale * (1 + breath - nod));
    this.showTail(walking || carrying.length > 0 || party > 0, dt);
    this.showDust(walking, Math.floor(step), tall, dt);
    this.shadow.setPosition(x, y).setScale((tall / 110) * this.art.unit).setDepth(depth - 0.001);

    this.trail = follow(this.trail, bob, motion.cupLag, dt);
    this.cups.forEach((cup, i) => {
      const parcel = carrying[i];
      cup.setVisible(!!parcel);
      if (!parcel) return;
      const dango = parcel.item === 'dango';
      swap(cup, served(parcel.item));
      const width = tall * (this.cat.width / this.cat.height);
      const side = carrying.length > 1 ? (i === 0 ? -0.09 : 0.1) : 0;
      cup.setPosition(x + (TRAY.x + side) * width * wide, y - (TRAY.y + this.trail) * tall - (dango ? tall * 0.05 : 0));
      cup.setRotation(dango ? 1.3 : -this.lean).setDepth(depth + 0.001 * (i + 1));
      cup.setScale(fit(cup, tall * (dango ? 1 : 0.27), tall * (dango ? 0.34 : 0.25)));
    });
  }

  /** Hangs the tail on his back and wags it from the root. */
  private showTail(busy: boolean, dt: number): void {
    const { cat, tail } = this;
    this.wag += (dt / (busy ? motion.tailBusySeconds : motion.tailSeconds)) * Math.PI * 2;
    const x = TAIL.x * cat.scaleX;
    const y = TAIL.y * cat.scaleY;
    const cos = Math.cos(cat.rotation);
    const sin = Math.sin(cat.rotation);
    tail.setPosition(cat.x + x * cos - y * sin, cat.y + x * sin + y * cos).setScale(cat.scaleX, cat.scaleY).setDepth(cat.depth - 0.0005);
    tail.setRotation(cat.rotation + Math.sin(this.wag) * (busy ? motion.tailBusy : motion.tail) * Math.sign(cat.scaleX));
  }

  /** Every step leaves one small puff. */
  private showDust(walking: boolean, step: number, tall: number, dt: number): void {
    if (walking && step !== this.foot) {
      this.foot = step;
      this.puff = (this.puff + 1) % PUFFS;
      this.ages[this.puff] = 0;
      this.dust[this.puff]!.setPosition(this.shadow.x, this.shadow.y).setDepth(this.shadow.depth);
    }
    for (let i = 0; i < PUFFS; i++) {
      const image = this.dust[i]!;
      const age = (this.ages[i] = Math.min(1, this.ages[i]! + dt / motion.dustSeconds));
      image.setVisible(age < 1).setAlpha((1 - age) * 0.8).setScale((tall / 130) * this.art.unit * (0.5 + age));
      image.y -= dt * tall * 0.12;
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const image of [this.cat, this.tail, this.shadow, ...this.dust, ...this.cups]) image.destroy();
    this.art.destroy();
  }
}
