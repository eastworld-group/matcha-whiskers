import type * as Phaser from 'phaser';
import { EXTRAS } from '../config/content';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, DrawWish, GameSnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { CALM, clamp01, follow, lerp, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { picture } from './pictures';

const apple = TUNING.applePeel;
const { ribbon, ring } = apple;
const TAU = Math.PI * 2;
const brush = EXTRAS.find(extra => extra.id === 'brush')!;

export function brushArt(day: number, upgrades: DaySnapshot['upgrades']) {
  if (day < brush.from) return 'piping-bag';
  const steps = brush.steps!;
  return steps[Math.min(upgrades.brush, steps.length - 1)]!.icon;
}

export function drawingWish({ target, guests }: DaySnapshot): DrawWish | undefined {
  if (target < 0) return;
  for (const guest of guests) {
    if (guest.table !== target) continue;
    for (const part of guest.order) if (!part.sent && part.item === 'chestnut') return part.draw;
  }
}

/** Keep the angle unwrapped for smooth motion through twelve o'clock.
 * Only the leading edge follows the finger. The amount of bare flesh
 * follows total progress, even after a cut, reversal or button tap. */
export function peelEdge(turn: number): number {
  return TAU * turn - Math.PI / 2;
}

export function peelSweep(progress: number, direction: number): number {
  return TAU * clamp01(progress) * (direction < 0 ? -1 : 1);
}

/** A hanging S with a rolled tip. The vertical reach contracts near the
 * bottom of the apple. Both coordinates are relative to the cut. */
export function ribbonX(t: number, length: number, direction: number): number {
  const size = ribbon.curl * Math.sqrt(clamp01(length));
  const { straight, loop } = ribbon;
  const bend = t <= straight ? Math.sin(t * TAU / straight) : 1 - Math.cos((t - straight) / (1 - straight) * TAU * loop);
  return size * bend * (direction < 0 ? -1 : 1);
}

export function ribbonY(t: number, length: number, top: number): number {
  const reach = Math.min(ribbon.reach, ribbon.bottom - top) * Math.sqrt(clamp01(length));
  const { straight, loop, bend } = ribbon;
  return reach * (t <= straight ? t / straight * bend : bend + (1 - bend) * Math.sin((t - straight) / (1 - straight) * TAU * loop));
}

type Band = { image: Phaser.GameObjects.Graphics; age: number; x: number; y: number; swing: number };

/** A small canvas for the aligned apple paintings, refreshed only on a
 * change of angle or progress. A released band keeps its last drawing. */
export class ApplePeel {
  private readonly fruit: Phaser.GameObjects.Image;
  private readonly knife: Phaser.GameObjects.Image;
  private readonly guide: Phaser.GameObjects.Image;
  private readonly board: Phaser.GameObjects.Image;
  private readonly bands: Band[];
  private next = 0;
  private turn = 0;
  private start = 0;
  private progress = 0;
  private direction = 0;
  private length = 0;
  private lag = 0;
  private stay = 0;

  constructor(private readonly scene: Phaser.Scene, art: ArtSheet, tools: Phaser.GameObjects.Container) {
    art.add('fruit', box(apple.size / 2), pen => this.paint(pen));
    this.fruit = art.image('fruit').setY(apple.y).setVisible(false);
    art.add('peel-ring', box(ring.radius + 4), pen => {
      for (let i = 0; i < ring.count; i++) {
        const angle = TAU * i / ring.count;
        ellipse(pen, ring.radius * Math.cos(angle), ring.radius * Math.sin(angle), ring.dot, ring.dot);
        finish(pen, PAINT.cream, INK, 1);
      }
    });
    this.guide = art.image('peel-ring').setY(apple.y).setVisible(false);
    // A round board across the bowl keeps the apple out of the tea and catches the peel.
    const { x: rx, y: ry, edge } = apple.board;
    art.add('board', box(rx + 4, ry + edge + 4), pen => {
      ellipse(pen, 0, edge, rx, ry);
      finish(pen, '#d19464', INK, 2.5);
      ellipse(pen, 0, 0, rx, ry);
      finish(pen, '#ffdcae', INK, 2.5);
      for (const size of [0.86, 0.6]) {
        ellipse(pen, 0, 0, rx * size, ry * size);
        finish(pen, null, '#f0bf86', 1.5);
      }
    });
    this.board = art.image('board').setVisible(false);
    this.knife = picture(scene, 'peeler-1').setOrigin(0.76, 0.1).setVisible(false);
    this.bands = Array.from({ length: ribbon.pool }, () => ({
      image: scene.add.graphics().setVisible(false), age: Infinity, x: 0, y: 0, swing: 0,
    }));
    tools.add([this.board, this.guide, this.fruit, ...this.bands.map(b => b.image), this.knife]);
  }

  private paint(pen: Pen): void {
    if (!this.scene.textures.exists('apple-whole') || !this.scene.textures.exists('apple-bare')) return;
    const size = apple.size, half = size / 2;
    const whole = this.scene.textures.get('apple-whole').getSourceImage() as HTMLImageElement;
    const bare = this.scene.textures.get('apple-bare').getSourceImage() as HTMLImageElement;
    pen.clearRect(-half, -half, size, size);
    pen.drawImage(whole, -half, -half, size, size);
    if (!this.progress) return;
    const end = this.start + peelEdge(this.turn) - this.fruit.rotation;
    const sweep = peelSweep(this.progress, this.direction);
    pen.save();
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.arc(0, 0, size, end - sweep, end, sweep < 0);
    pen.closePath();
    pen.clip();
    pen.drawImage(bare, -half, -half, size, size);
    pen.restore();
  }

  release(whole: boolean): void {
    // Sumi has no fruit here. A whole ribbon becomes the flying flower.
    if (!this.fruit.visible) return;
    const band = this.bands[this.next]!;
    if (whole) band.image.setVisible(false);
    else {
      if (!this.length) this.hang(1 / TUNING.mix.buttonTaps);
      band.age = 0;
      band.x = band.image.x;
      band.y = band.image.y;
      band.swing = band.image.rotation;
      this.next = (this.next + 1) % this.bands.length;
    }
    this.length = 0;
  }

  reset(): void {
    for (const band of this.bands) {
      band.age = Infinity;
      band.image.setVisible(false);
    }
    this.fruit.setVisible(false);
    this.board.setVisible(false);
    this.guide.setVisible(false);
    this.knife.setVisible(false);
    this.length = this.direction = 0;
  }

  update({ peel, mix, whisk }: GameSnapshot, dt: number): void {
    if (!peel && !this.board.visible) return;
    const was = this.fruit.visible;
    this.fruit.setVisible(!!peel);
    this.guide.setVisible(false);
    this.knife.setVisible(!!peel && !!mix?.held);
    // Once the apple is done the tea is wanted: board and peel leave at once.
    this.stay = peel ? 1 : this.stay - dt / apple.board.leave;
    if (this.stay <= 0) return this.reset();
    this.board.setVisible(true).setAlpha(this.stay);
    for (const band of this.bands) {
      if (band.age === Infinity) continue;
      band.age += dt;
      const fall = clamp01(band.age / ribbon.fall);
      const fade = clamp01((band.age - ribbon.fall - ribbon.stay) / ribbon.fade);
      if (fade === 1) {
        band.image.setVisible(false);
        band.age = Infinity;
        continue;
      }
      band.image.setPosition(lerp(band.x, ribbon.boardX, smooth(fall)), lerp(band.y, ribbon.boardY, fall * fall))
        .setScale(lerp(1, ribbon.shrink, fall), lerp(1, ribbon.squash, fall))
        .setRotation(band.swing * (1 - fall)).setAlpha((1 - fade) * this.stay);
    }
    if (!peel) {
      this.bands[this.next]!.image.setVisible(false);
      this.direction = this.length = 0;
      return;
    }
    const { turn } = peel;
    const progress = mix?.progress ?? 0;
    if (!was) {
      this.lag = turn;
      this.start = 0;
    }
    // Any point on the dotted circle can be the first cut.
    if (mix?.held && !progress) this.start = Math.atan2(whisk.y, whisk.x) - peelEdge(turn);
    if (!was || turn !== this.turn || progress !== this.progress) {
      // Lifting the paw must not mirror the flesh that is already bare.
      this.direction ||= Math.sign(was ? turn - this.turn : turn);
      this.turn = turn;
      this.progress = progress;
      this.fruit.setRotation(CALM ? 0 : Math.sin(turn * TAU) * apple.roll);
      const texture = this.fruit.texture as Phaser.Textures.CanvasTexture;
      this.paint(texture.context);
      texture.refresh();
    }
    const fraction = progress * TUNING.mix.apple.turns / ring.until;
    this.guide.setVisible(fraction < 1).setAlpha(ring.alpha * (1 - smooth(fraction)));
    this.lag = follow(this.lag, turn, ribbon.lag, dt);
    this.hang(peel.ribbon);
  }

  private hang(length: number): void {
    const band = this.bands[this.next]!;
    const g = band.image;
    const angle = this.start + peelEdge(this.turn);
    const x = apple.contact * Math.cos(angle), y = apple.y + apple.contact * Math.sin(angle);
    this.knife.setPosition(x, y).setScale(apple.knife / this.knife.width).setRotation(angle - Math.PI * apple.bladeAngle);
    if (length !== this.length || (length && g.y !== y)) {
      this.length = length;
      band.age = Infinity;
      g.clear().setVisible(length > 0).setScale(1).setAlpha(1);
      if (length) drawBand(g, length, this.direction, y);
    }
    const swing = CALM ? 0 : ribbon.sway * Math.sin((this.turn - this.lag) * TAU);
    if (length) g.setPosition(x, y).setRotation(swing);
  }
}

function drawBand(g: Phaser.GameObjects.Graphics, length: number, direction: number, top: number): void {
  const { samples, width } = ribbon;
  for (let layer = 0; layer < 3; layer++) {
    const inside = layer === 2;
    const offset = inside ? (direction < 0 ? -1 : 1) * width / 4 : 0;
    g.lineStyle(inside ? width / 3 : layer ? width : width + 3,
      inside ? 0xffe4aa : layer ? 0xf06150 : COLOUR.ink).beginPath().moveTo(offset, 0);
    for (let i = 1; i <= samples; i++) {
      const t = i / samples;
      g.lineTo(offset + ribbonX(t, length, direction), ribbonY(t, length, top));
    }
    g.strokePath();
  }
}
