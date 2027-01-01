import type * as Phaser from 'phaser';
import { TUNING } from '../config/tuning';
import { type ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { CALM } from './motion';
import { INK, PAINT } from './palette';

const { pairs: feel } = TUNING;
const MILK = '#fff4df';
const TAU = Math.PI * 2;

// Drawn in head widths of 100 using the front cat reference. Each head pivots at its chin.
// The face, ears and body have separate layers so the cats can blink, tip their ears and bow.
function oval(p: Pen, x: number, y: number, w: number, h: number, fill: string, outline = true) {
  ellipse(p, x, y, w, h);
  finish(p, fill, outline ? INK : null, 2.8);
}

function paintHost(art: ArtSheet, id: string, mame: boolean) {
  const fur = mame ? '#f7b460' : '#9aaecb';
  const stripe = mame ? '#d67a39' : '#6379a1';
  const apron = mame ? '#92bf76' : '#ed9091';
  art.add(id + 'body', box(54, 72), p => {
    p.beginPath();
    p.moveTo(-31, -12);
    p.bezierCurveTo(-40, 1, -55, 46, -45, 56);
    p.bezierCurveTo(-32, 68, 32, 68, 45, 56);
    p.bezierCurveTo(55, 46, 40, 1, 31, -12);
    p.closePath();
    finish(p, apron, INK, 2.8);
    p.beginPath();
    p.moveTo(-39, 6);
    p.quadraticCurveTo(0, 26, 39, 6);
    finish(p, null, INK, 7);
    finish(p, null, MILK, 3);
    if (mame) {
      for (const side of [-1, 1]) {
        ellipse(p, side * 7, 20, 10, 6, side * -0.55);
        finish(p, '#508855', INK, 2.3);
      }
    } else {
      oval(p, 0, 21, 10, 10, PAINT.gold);
      line(p, [-9, 21, 9, 21], INK, 2);
      oval(p, 0, 26, 2, 2, INK, false);
    }
    for (const side of [-1, 1]) {
      oval(p, side * 14, 59, 12, 8, MILK);
      oval(p, side * 28, 35, 11, 8, MILK);
    }
  });
  art.add(id + 'ear', box(22, 22), p => {
    p.beginPath();
    p.moveTo(-15, 18);
    p.quadraticCurveTo(-17, -9, -8, -18);
    p.quadraticCurveTo(-1, -24, 18, 3);
    p.closePath();
    finish(p, fur, INK, 2.8);
    p.beginPath();
    p.moveTo(-10, 7);
    p.quadraticCurveTo(-7, -22, 7, 0);
    finish(p, '#ffaaa0', null);
  });
  art.add(id + 'head', box(58, 75), p => {
    p.beginPath();
    p.moveTo(0, -72);
    p.bezierCurveTo(28, -72, 49, -55, 49, -30);
    p.bezierCurveTo(49, 10, -49, 10, -49, -30);
    p.bezierCurveTo(-49, -55, -28, -72, 0, -72);
    finish(p, MILK, INK, 2.8);
    p.save();
    p.clip();
    p.beginPath();
    p.moveTo(-54, -32);
    p.quadraticCurveTo(-10, -33, mame ? -6 : 8, -53);
    p.quadraticCurveTo(20, -30, 54, -32);
    p.lineTo(54, -80);
    p.lineTo(-54, -80);
    finish(p, fur, null);
    for (const x of [-10, 0, 10]) line(p, [x, -73, x - 3, x ? -62 : -59], stripe, 5.5);
    p.restore();
    for (const s of [-1, 1]) {
      oval(p, s * 31, -22, 6, 3.6, '#ffb2a0', false);
      line(p, [s * 38, -25, s * 56, -27], INK, 2);
      line(p, [s * 38, -19, s * 54, -14], INK, 2);
    }
    oval(p, 0, -28, 3.3, 2.3, INK, false);
    p.beginPath();
    p.moveTo(-8, -23);
    p.quadraticCurveTo(-3, -19, 0, -26);
    p.quadraticCurveTo(3, -19, 8, -23);
    finish(p, null, INK, 2.5);
    if (!mame) {
      for (let n = 0; n < 5; n++) oval(p, 32 + 7 * Math.cos(n * TAU / 5), -59 + 7 * Math.sin(n * TAU / 5), 5, 5, '#ffc1c7', false);
      oval(p, 32, -59, 4, 4, PAINT.gold, false);
    }
  });
  for (const happy of [false, true]) art.add(id + (happy ? 'smile' : 'eyes'), box(30, 9), p => {
    for (const x of [-20, 20]) {
      if (!happy) oval(p, x, 0, 3.9, 4.7, INK, false);
      else {
        p.beginPath();
        p.arc(x, 2, 6, Math.PI, TAU);
        finish(p, null, INK, 3.2);
      }
    }
  });
}

export class PairCat {
  readonly body: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Container;
  private readonly eyes: Phaser.GameObjects.Image;
  private readonly smile: Phaser.GameObjects.Image;
  private readonly ear: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, art: ArtSheet, private readonly mame: boolean) {
    const id = mame ? 'mame' : 'suzu';
    paintHost(art, id, mame);
    this.ear = scene.add.container(-26, -66, [art.image(id + 'ear')]);
    this.eyes = art.image(id + 'eyes').setY(-32);
    this.smile = art.image(id + 'smile').setY(-32);
    this.head = scene.add.container(0, 0, [
      this.ear, art.image(id + 'ear').setFlipX(true).setPosition(26, -66),
      art.image(id + 'head'), this.eyes, this.smile,
    ]);
    this.body = scene.add.container(mame ? 142 : 264, 0, [art.image(id + 'body'), this.head]).setScale(0.79);
  }

  pose(time: number, cheer: number, curious: boolean): void {
    const t = time + (this.mame ? 0 : 1.3);
    const joy = cheer > 0;
    const blink = !CALM && t % feel.blinkEvery < feel.blink;
    this.eyes.setVisible(!joy && !blink);
    this.smile.setVisible(joy || blink);
    if (CALM) return;
    const wave = Math.sin(TAU * t / feel.breathe);
    const bounce = joy ? Math.abs(Math.sin(TAU * cheer)) : 0;
    this.body.setY(-feel.hop * bounce * (this.mame ? 1 : 0.4));
    this.ear.setRotation(wave * feel.tilt);
    this.head.setY(wave * feel.rise + (this.mame ? 0 : bounce * feel.hop));
    this.head.setRotation(feel.tilt * (curious ? (this.mame ? 1 : -1) : wave * 0.4));
  }
}
