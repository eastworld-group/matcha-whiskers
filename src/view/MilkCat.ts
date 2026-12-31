import type * as Phaser from 'phaser';
import { TUNING } from '../config/tuning';
import { kindOf } from '../logic/DayRun';
import { surprise } from '../logic/moods';
import type { DaySnapshot } from '../shared/types';
import { type ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { clamp01, pop, smooth } from './motion';

const { milkCat: motion } = TUNING;
const MILK = '#fffdf6';
const TEA = '#8fb757';
const EYE = { x: 21, y: -2 };
export const SHOW_EGGS = typeof location !== 'undefined' && new URLSearchParams(location.search).has('eggs');

/** The cat of milk on a latte. It comes by itself while milk is poured, no matter where, and looks like the one on the picture `latte`. */
export class MilkCat {
  readonly cat: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Image;
  private readonly ears: readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  /** Dots, smiling arcs, or one of each: another cat for every latte. */
  private readonly eyes: readonly (readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image])[];
  private readonly mouth: Phaser.GameObjects.Image;
  private readonly cheeks: Phaser.GameObjects.Image;
  private readonly drops: Phaser.GameObjects.Image;
  private readonly pout: Phaser.GameObjects.Image;
  private grumpy = false;
  private drawn = false;
  private look = 0;
  /** Follows the milk, so that a cat that was poured in one go still grows. */
  private grown = 0;
  private age = 0;

  constructor(scene: Phaser.Scene, private readonly art: ArtSheet) {
    art.add('catHead', box(56, 34), (pen) => {
      ellipse(pen, 0, 0, 53, 30);
      finish(pen, MILK, null);
    });
    art.add('catEar', { left: -17, top: -30, right: 17, bottom: 6 }, drawEar);
    art.add('catDot', box(8, 7), (pen) => {
      ellipse(pen, 0, 0, 6, 4.8);
      finish(pen, '#ffffff', null);
    });
    art.add('catArc', box(10, 8), (pen) => {
      pen.beginPath();
      pen.ellipse(0, 3, 7, 6, 0, Math.PI, Math.PI * 2);
      finish(pen, null, '#ffffff', 3.4);
    });
    art.add('catMouth', box(14, 9), (pen) => {
      for (const x of [-5.5, 5.5]) {
        pen.beginPath();
        pen.ellipse(x, -2, 5.5, 5.5, 0, 0, Math.PI);
        finish(pen, null, '#ffffff', 3.2);
      }
    });
    art.add('catCheeks', box(48, 8), (pen) => {
      for (const x of [-37, 37]) {
        ellipse(pen, x, 0, 7.5, 4.6);
        finish(pen, '#ffd3cd', null);
      }
    });
    art.add('catDrops', box(84, 40), (pen) => {
      for (const [x, y, r] of [[-66, -18, 5], [-55, -28, 4], [68, -6, 5]] as const) {
        ellipse(pen, x, y, r, r * 0.74);
        finish(pen, MILK, null);
      }
    });
    art.add('catPout', box(60, 30), (pen) => {
      for (const side of [-1, 1]) {
        ellipse(pen, side * 40, 9, 16, 13);
        finish(pen, MILK, null);
        ellipse(pen, side * 39, 9, 10, 6);
        finish(pen, '#ffb6aa', null);
        line(pen, [side * 13, -11, side * 29, -11], TEA, 4);
      }
      pen.beginPath();
      pen.moveTo(-8, 13);
      pen.quadraticCurveTo(0, 5, 8, 13);
      finish(pen, null, TEA, 3.8);
    });
    const pair = (left: string, right = left) => [art.image(left).setPosition(-EYE.x, EYE.y), art.image(right).setPosition(EYE.x, EYE.y)] as const;
    this.drops = art.image('catDrops');
    this.ears = [art.image('catEar').setPosition(-33, -17), art.image('catEar').setPosition(33, -17)];
    this.head = art.image('catHead');
    this.eyes = [pair('catDot'), pair('catArc'), pair('catDot', 'catArc')];
    this.mouth = art.image('catMouth').setPosition(0, 11);
    this.cheeks = art.image('catCheeks').setPosition(0, 9);
    this.pout = art.image('catPout').setVisible(false);
    this.cat = scene.add.container(0, 3, [this.drops, ...this.ears, this.head, this.cheeks, ...this.eyes.flat(), this.mouth, this.pout]).setVisible(false);
  }

  /** `milk` is how much of the jug is in the bowl. */
  update(milk: number, dt: number, day?: DaySnapshot): void {
    const full = clamp01(milk / TUNING.art.least);
    if (full === 0) {
      // The next bowl gets another cat.
      if (this.grown > 0) this.look = (this.look + 1) % this.eyes.length;
      this.grown = this.age = 0;
      this.drawn = this.grumpy = false;
      return void this.cat.setVisible(false);
    }
    if (!this.grown) {
      const tea = day?.bowl.roast ? 0xa9704a : 0x8fb757;
      for (const pair of this.eyes) for (const eye of pair) eye.setTint(tea);
      this.mouth.setTint(tea);
    }
    // Keep this face even when the paw button points to the next guest.
    if (day && full === 1 && !this.drawn) {
      this.drawn = true;
      let id = 0;
      for (const guest of day.guests) if (guest.stage === 'waiting' && guest.table === day.target) id = guest.id;
      this.grumpy = SHOW_EGGS || surprise('latte', id, day.day);
    }
    const pout = this.grumpy && day && !day.bowl.helped && kindOf(day.bowl) === 'latte';
    this.grown = Math.min(full, this.grown + dt / motion.seconds);
    const { grown, art: { unit } } = this;
    const { head, ears, eyes, mouth, cheeks, drops, cat } = this;
    this.age = grown < 1 ? 0 : this.age + dt;

    // Once it is whole it wiggles its ears and blinks, and does so again now and then.
    const beat = this.age % motion.every;
    const joy = this.age > 0 && beat < motion.wiggle ? Math.sin((beat / motion.wiggle) * Math.PI * 6) * (1 - beat / motion.wiggle) : 0;
    const shut = this.age > 0 && beat > motion.blinkAt && beat < motion.blinkAt + motion.blink;

    cat.setVisible(true).setScale(motion.from + (1 - motion.from) * smooth(grown / motion.whole));
    head.setScale(unit * (1 + 0.03 * joy), unit * (1 - 0.03 * joy));
    const ear = since(grown, motion.ears) * unit;
    const fold = pout ? TUNING.moods.fold : 0.16 + joy * 0.2;
    ears[0].setScale(ear).setRotation(-fold);
    ears[1].setScale(-ear, ear).setRotation(fold);
    const open = since(grown, motion.eyes) * unit;
    for (let i = 0; i < eyes.length; i++) {
      for (const eye of eyes[i]!) eye.setVisible(i === (pout ? 0 : this.look) && open > 0).setScale(open, open * (shut ? 0.2 : 1));
    }
    const smiles = since(grown, motion.mouth) * unit;
    mouth.setVisible(!pout && smiles > 0).setScale(smiles);
    this.pout.setVisible(!!pout && smiles > 0).setScale(smiles);
    const blush = since(grown, motion.cheeks);
    cheeks.setVisible(!pout && blush > 0).setScale(unit * blush);
    drops.setVisible(blush > 0).setScale(unit * blush);
  }
}

function since(grown: number, from: number): number {
  return pop(clamp01((grown - from) / motion.each));
}

function drawEar(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(-15, 5);
  pen.quadraticCurveTo(-13, -16, -8, -25);
  pen.quadraticCurveTo(-6, -29, -2, -26);
  pen.quadraticCurveTo(9, -17, 15, 3);
  pen.closePath();
  finish(pen, MILK, null);
}
