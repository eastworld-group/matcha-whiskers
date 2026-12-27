import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { GameEvents, GameSnapshot } from '../shared/types';
import { ArtSheet, box, cloud, ellipse, finish, line, type Pen } from './ArtSheet';
import { clamp01, follow, lerp } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

const HEAD_Y = -106;
const PAW_Y = -1;

/** Placeholder Chasen: a round old cat who whisks along with the player and is always pleased. */
export class ChasenView implements View {
  private readonly art: ArtSheet;
  private readonly cat: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Container;
  private readonly paws: Phaser.GameObjects.Container;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly openEyes: Phaser.GameObjects.Image;
  private readonly happyEyes: Phaser.GameObjects.Image;
  private readonly whiskPaw: Phaser.GameObjects.Image;
  private readonly offs: (() => void)[];

  private baseY = 0;
  private scale = 1;
  private clock = 0;
  /** Flips with every stroke the player makes. */
  private side = 1;
  private swing = 0;
  private gaze = 0;
  private happyLeft = 0;
  private hopLeft = 0;
  private blinkIn: number = TUNING.chasen.blinkGap[0];

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('tail', { left: -62, top: -96, right: 12, bottom: 14 }, drawTail);
    art.add('body', { left: -66, top: -106, right: 66, bottom: 6 }, drawBody);
    art.add('head', { left: -66, top: -70, right: 66, bottom: 52 }, drawHead);
    art.add('open', box(30, 9), drawOpenEyes);
    art.add('happy', box(32, 10), drawHappyEyes);
    art.add('foam', { left: -44, top: 2, right: 44, bottom: 36 }, drawMustache);
    art.add('paw', box(18, 14), drawPaw);
    art.add('whiskPaw', { left: -20, top: -46, right: 20, bottom: 14 }, drawWhiskPaw);

    this.tail = art.image('tail').setPosition(-44, -16);
    this.openEyes = art.image('open').setPosition(0, -3);
    this.happyEyes = art.image('happy').setPosition(0, -3).setVisible(false);
    this.head = scene.add.container(0, HEAD_Y, [
      art.image('head'),
      this.openEyes,
      this.happyEyes,
      art.image('foam'),
    ]);
    this.cat = scene.add.container(0, 0, [this.tail, art.image('body'), this.head]).setDepth(DEPTH.chasen);
    this.whiskPaw = art.image('whiskPaw').setPosition(28, PAW_Y);
    this.paws = scene.add.container(0, 0, [art.image('paw').setPosition(-30, PAW_Y), this.whiskPaw]);
    this.paws.setDepth(DEPTH.chasenPaws);

    const { happySilky, happySmall } = TUNING.chasen;
    this.offs = [
      bus.on('stroke', () => (this.side = -this.side)),
      bus.on('splash', () => this.cheer(happySmall, 0)),
      bus.on('pourEnd', ({ nearLine }) => nearLine && this.cheer(happySmall, 1)),
      bus.on('foamStage', ({ stage }) => stage === 3 && this.cheer(happySilky, 3)),
      bus.on('served', ({ paws }) => this.cheer(Infinity, paws + 1)),
      bus.on('replay', () => (this.happyLeft = this.hopLeft = 0)),
    ];
  }

  layout({ cat, density }: Layout): void {
    this.art.paint(cat.scale * density);
    this.baseY = cat.y;
    this.scale = cat.scale;
    this.cat.setPosition(cat.x, cat.y).setScale(cat.scale);
    this.paws.setPosition(cat.x, cat.y).setScale(cat.scale);
  }

  update({ strokeSpeed, whisk, whisking }: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const { pawSwing, tailSwing, follow: lag, breathSeconds, hopHeight, hopSeconds } = TUNING.chasen;
    this.clock += dt;

    const energy = clamp01(strokeSpeed / (TUNING.stroke.goodFrom * 2));
    const breath = Math.sin((this.clock * 2 * Math.PI) / breathSeconds);
    this.swing = follow(this.swing, this.side * energy, lag, dt);
    this.gaze = follow(this.gaze, whisking ? whisk.x : 0, lag * 3, dt);
    this.whiskPaw.x = 28 + this.swing * pawSwing;
    this.whiskPaw.rotation = this.swing * 0.22;
    this.tail.rotation = -this.swing * tailSwing + breath * 0.05;
    this.head.rotation = this.swing * 0.03;
    this.head.y = HEAD_Y + breath * 1.2;
    this.openEyes.x = this.gaze * 2.5;

    this.hopLeft = Math.max(0, this.hopLeft - dt / hopSeconds);
    this.cat.y = this.baseY - Math.abs(Math.sin(this.hopLeft * Math.PI)) * hopHeight * this.scale;
    this.updateFace(dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.cat.destroy();
    this.paws.destroy();
    this.art.destroy();
  }

  private cheer(seconds: number, hops: number): void {
    this.happyLeft = Math.max(this.happyLeft, seconds);
    this.hopLeft = Math.max(this.hopLeft, hops);
  }

  private updateFace(dt: number): void {
    this.happyLeft = Math.max(0, this.happyLeft - dt);
    const happy = this.happyLeft > 0;
    this.happyEyes.setVisible(happy);
    this.openEyes.setVisible(!happy);

    const { blinkGap, blinkLength } = TUNING.chasen;
    this.blinkIn -= dt;
    if (this.blinkIn < -blinkLength) this.blinkIn = lerp(blinkGap[0], blinkGap[1], Math.random());
    this.openEyes.scaleY = this.art.unit * (this.blinkIn < 0 ? 0.12 : 1);
  }
}

/** A tail that ends like a bamboo whisk: a tied stem and splayed tines. */
function drawTail(pen: Pen): void {
  const stem = () => {
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.bezierCurveTo(-26, 4, -34, -14, -34, -44);
  };
  stem();
  finish(pen, null, INK, 19);
  stem();
  finish(pen, null, PAINT.cream, 14.5);
  for (let i = -4; i <= 4; i++) {
    const lean = i / 4;
    pen.beginPath();
    pen.moveTo(-34 + lean * 5, -44);
    pen.bezierCurveTo(-34 + lean * 15, -60, -34 + lean * 23, -72, -34 + lean * 17, -88 + Math.abs(lean) * 9);
    finish(pen, null, INK, 5);
    finish(pen, null, i % 2 ? PAINT.bamboo : PAINT.cream, 2.6);
  }
  line(pen, [-42, -45, -26, -45], INK, 8);
  line(pen, [-42, -45, -26, -45], PAINT.indigoLight, 4.5);
}

function drawBody(pen: Pen): void {
  const body = () => ellipse(pen, 0, -44, 61, 58);
  body();
  finish(pen, PAINT.cream, null);
  pen.save();
  body();
  pen.clip();
  ellipse(pen, 0, 22, 74, 58);
  finish(pen, PAINT.indigo, INK);
  pen.beginPath();
  pen.moveTo(-25, -62);
  pen.quadraticCurveTo(0, -56, 25, -62);
  pen.quadraticCurveTo(29, -40, 32, -26);
  pen.lineTo(-32, -26);
  pen.quadraticCurveTo(-29, -40, -25, -62);
  finish(pen, PAINT.indigo, null);
  pen.beginPath();
  pen.moveTo(-32, -29);
  pen.quadraticCurveTo(-29, -42, -25, -62);
  pen.quadraticCurveTo(0, -56, 25, -62);
  pen.quadraticCurveTo(29, -42, 32, -29);
  finish(pen, null, INK);
  line(pen, [-25, -62, -36, -96], INK, 6.5);
  line(pen, [-25, -62, -36, -96], PAINT.indigoLight, 3.2);
  line(pen, [25, -62, 36, -96], INK, 6.5);
  line(pen, [25, -62, 36, -96], PAINT.indigoLight, 3.2);
  // A small tea leaf on the bib.
  ellipse(pen, 0, -36, 9, 5, -0.7);
  finish(pen, PAINT.matcha, PAINT.creamShade, 1.4);
  pen.restore();
  body();
  finish(pen, null, INK, 2.8);
}

function drawHead(pen: Pen): void {
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(side * 51, -16);
    pen.quadraticCurveTo(side * 55, -52, side * 45, -61);
    pen.quadraticCurveTo(side * 38, -65, side * 14, -38);
    finish(pen, PAINT.cream, INK, 2.8);
    pen.beginPath();
    pen.moveTo(side * 44, -28);
    pen.quadraticCurveTo(side * 47, -46, side * 42, -51);
    pen.quadraticCurveTo(side * 36, -50, side * 26, -38);
    finish(pen, PAINT.earInside, null);
  }
  ellipse(pen, 0, 0, 60, 44);
  finish(pen, PAINT.cream, null);
  // Outline everywhere except where the ears join.
  pen.beginPath();
  pen.ellipse(0, 0, 60, 44, 0, -0.52, Math.PI + 0.52);
  finish(pen, null, INK, 2.8);
  pen.beginPath();
  pen.ellipse(0, 0, 60, 44, 0, -Math.PI / 2 - 0.27, -Math.PI / 2 + 0.27);
  finish(pen, null, INK, 2.8);
  for (const side of [-1, 1]) {
    ellipse(pen, side * 39, 9, 9, 6);
    finish(pen, PAINT.blush, null);
    // Bushy old brows, always lifted kindly.
    line(pen, [side * 15, -19, side * 22, -22, side * 30, -19], PAINT.creamShade, 7);
    line(pen, [side * 15, -19, side * 22, -22, side * 30, -19], '#fffaf0', 4);
    line(pen, [side * 46, 15, side * 62, 11], INK, 1.5);
    line(pen, [side * 45, 21, side * 61, 23], INK, 1.5);
  }
}

function drawOpenEyes(pen: Pen): void {
  for (const side of [-1, 1]) {
    ellipse(pen, side * 21, 0, 4.4, 5.4);
    finish(pen, INK, null);
    ellipse(pen, side * 21 + 1.4, -2, 1.5, 1.7);
    finish(pen, '#fffaf0', null);
  }
}

function drawHappyEyes(pen: Pen): void {
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(side * 21, 3.5, 7, Math.PI * 1.12, Math.PI * 1.88);
    finish(pen, null, INK, 3);
  }
}

/** Foam mustache with the nose on top. The ends curl up, so he always seems to smile. */
function drawMustache(pen: Pen): void {
  cloud(
    pen,
    [
      [-8, 17, 9],
      [8, 17, 9],
      [-21, 20, 8],
      [21, 20, 8],
      [-32, 16, 5.5],
      [32, 16, 5.5],
    ],
    PAINT.foam,
    INK,
  );
  for (const [x, y, r] of [[-10, 15, 3], [9, 14, 2.4], [-22, 18, 2.2], [23, 18, 2.6]] as const) {
    ellipse(pen, x, y, r, r);
    finish(pen, PAINT.foamLight, null);
  }
  ellipse(pen, 0, 8, 5, 3.6);
  finish(pen, '#b9806a', INK, 1.6);
}

function drawPaw(pen: Pen): void {
  ellipse(pen, 0, 0, 16, 11.5);
  finish(pen, PAINT.cream, INK, 2.6);
  line(pen, [-5, 4, -5, 9], INK, 1.8);
  line(pen, [5, 4, 5, 9], INK, 1.8);
}

/** The paw that copies the player, holding a tiny whisk of its own. */
function drawWhiskPaw(pen: Pen): void {
  line(pen, [0, 0, 0, -22], INK, 10);
  line(pen, [0, 0, 0, -22], PAINT.bamboo, 6);
  for (let i = -2; i <= 2; i++) {
    line(pen, [i * 1.2, -20, i * 4.5, -32, i * 3.6, -42], INK, 3.6);
    line(pen, [i * 1.2, -20, i * 4.5, -32, i * 3.6, -42], PAINT.bamboo, 1.8);
  }
  drawPaw(pen);
}
