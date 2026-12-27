import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout, teaDepth } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { GameEvents, GameSnapshot, Phase } from '../shared/types';
import { ArtSheet, ellipse, finish, line, type Pen } from './ArtSheet';
import { follow } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

const SIFTER_Y = -86;
/** The kettle turns around its spout tip, so the stream always starts there. */
const SPOUT = { x: 4, y: -112 };
const STREAM = 100;
/** Top of the whisk handle above its tip, and half its width. */
const HANDLE = { height: 124, half: 11 };

/** The things the player holds: sifter, kettle and whisk. */
export class ToolsView implements View {
  private readonly art: ArtSheet;
  private readonly tools: Phaser.GameObjects.Container;
  private readonly sifter: Phaser.GameObjects.Image;
  private readonly kettle: Phaser.GameObjects.Image;
  private readonly stream: Phaser.GameObjects.Image;
  private readonly whisk: Phaser.GameObjects.Image;
  private readonly offs: (() => void)[];

  private shake = 0;
  private pouring = false;
  private lastX = 0;
  /** Right edge of the screen, in drawing units from the middle of the bowl. */
  private edge = BOWL_UNITS;
  private lean: number = TUNING.whisk.lean;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('sifter', { left: -58, top: -34, right: 98, bottom: 36 }, drawSifter);
    art.add('kettle', { left: -10, top: -60, right: 124, bottom: 52 }, drawKettle);
    art.add('stream', { left: -7, top: 0, right: 7, bottom: STREAM }, drawStream);
    art.add('whisk', { left: -24, top: -132, right: 24, bottom: 5 }, drawWhisk);
    this.sifter = art.image('sifter').setPosition(0, SIFTER_Y).setAlpha(0);
    this.stream = art.image('stream').setPosition(SPOUT.x, SPOUT.y).setVisible(false);
    this.kettle = art.image('kettle').setPosition(SPOUT.x, SPOUT.y).setAlpha(0);
    this.whisk = art.image('whisk').setAlpha(0);
    this.tools = scene.add.container(0, 0, [this.stream, this.kettle, this.sifter, this.whisk]);
    this.tools.setDepth(DEPTH.tools);
    this.offs = [
      bus.on('sift', () => (this.shake = 1)),
      bus.on('pourStart', () => (this.pouring = true)),
      bus.on('pourEnd', () => (this.pouring = false)),
    ];
  }

  layout({ bowl, density, width }: Layout): void {
    const scale = bowl.rx / BOWL_UNITS;
    this.edge = (width - bowl.x) / scale;
    this.art.paint(scale * density);
    this.tools.setPosition(bowl.x, bowl.y).setScale(scale);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.sifter.x = Math.sin(this.shake * Math.PI * 5) * this.shake * 9;
    this.showDuring(this.sifter, 'sift', snapshot.phase, dt);
    this.moveKettle(snapshot, dt);
    this.moveWhisk(snapshot, dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.tools.destroy();
    this.art.destroy();
  }

  private showDuring(image: Phaser.GameObjects.Image, wanted: Phase, phase: Phase, dt: number): void {
    // Wait for the sifter's last shake to finish before it leaves.
    const leaving = image === this.sifter && this.shake > 0.3;
    image.setAlpha(follow(image.alpha, phase === wanted || leaving ? 1 : 0, 0.07, dt));
    image.setVisible(image.alpha > 0.01);
  }

  private moveKettle({ phase, water }: GameSnapshot, dt: number): void {
    this.showDuring(this.kettle, 'pour', phase, dt);
    this.kettle.rotation = follow(this.kettle.rotation, this.pouring ? -0.3 : 0.12, 0.07, dt);
    this.stream.setVisible(this.pouring);
    if (!this.pouring) return;
    const length = teaDepth(water) - SPOUT.y;
    const wobble = 1 + 0.12 * Math.sin(water * 150);
    this.stream.setScale(this.art.unit * wobble, (this.art.unit * length) / STREAM);
  }

  /** The whisk itself never lags behind the finger. Only its lean does. */
  private moveWhisk({ phase, whisk, whisking }: GameSnapshot, dt: number): void {
    const { lean, leanPerSpeed, leanLimit, leanLag } = TUNING.whisk;
    this.whisk.setVisible(phase === 'whisk');
    if (phase !== 'whisk') {
      this.whisk.setAlpha(0);
      this.lastX = whisk.x;
      return;
    }
    // At once under the finger, softly when it first arrives by itself.
    this.whisk.setAlpha(whisking ? 1 : follow(this.whisk.alpha, 1, 0.1, dt));
    this.whisk.setPosition(whisk.x * BOWL_UNITS, whisk.y * BOWL_UNITS * BOWL_TILT);
    const speed = dt > 0 ? (whisk.x - this.lastX) / 2 / dt : 0;
    this.lastX = whisk.x;
    const extra = whisking ? Math.min(leanLimit, Math.max(-leanLimit, speed * leanPerSpeed)) : 0;
    // Near the right edge the handle stands up, so it stays on screen.
    const room = Math.asin(Math.min(1, Math.max(0, (this.edge - HANDLE.half - this.whisk.x) / HANDLE.height)));
    this.lean = Math.min(room, follow(this.lean, Math.min(room, lean + extra), leanLag, dt));
    this.whisk.rotation = this.lean;
  }
}

function drawSifter(pen: Pen): void {
  line(pen, [46, 0, 90, -14], INK, 12);
  line(pen, [46, 0, 90, -14], PAINT.bamboo, 7.5);
  pen.beginPath();
  pen.moveTo(-48, -2);
  pen.bezierCurveTo(-42, 40, 42, 40, 48, -2);
  finish(pen, PAINT.ironLight, INK, 2.6);
  pen.save();
  pen.clip();
  for (let i = -9; i < 10; i++) {
    line(pen, [i * 10, -5, i * 10 + 22, 34], 'rgba(255, 250, 236, 0.4)', 1.2);
    line(pen, [i * 10, -5, i * 10 - 22, 34], 'rgba(255, 250, 236, 0.4)', 1.2);
  }
  pen.restore();
  ellipse(pen, 0, -3, 49, 17);
  finish(pen, PAINT.matchaDark, INK, 2.6);
  ellipse(pen, 0, -4, 38, 11);
  finish(pen, PAINT.matcha, null);
}

function drawKettle(pen: Pen): void {
  pen.beginPath();
  pen.ellipse(78, -12, 27, 36, 0, Math.PI, 0);
  finish(pen, null, INK, 9);
  finish(pen, null, PAINT.bamboo, 5);
  pen.beginPath();
  pen.moveTo(-3, -4);
  pen.quadraticCurveTo(20, 4, 44, 26);
  pen.lineTo(50, 2);
  pen.quadraticCurveTo(24, -8, 2, -8);
  pen.closePath();
  finish(pen, PAINT.iron, INK, 2.6);
  ellipse(pen, 78, 12, 41, 33);
  finish(pen, PAINT.iron, INK, 2.8);
  ellipse(pen, 66, 2, 15, 9, -0.5);
  finish(pen, PAINT.ironLight, null);
  ellipse(pen, 78, -18, 20, 6);
  finish(pen, PAINT.ironLight, INK, 2.4);
  ellipse(pen, 78, -26, 5, 4.5);
  finish(pen, PAINT.bamboo, INK, 2);
}

function drawStream(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(-3, 0);
  pen.lineTo(3, 0);
  pen.lineTo(4.5, STREAM);
  pen.lineTo(-4.5, STREAM);
  pen.closePath();
  finish(pen, PAINT.water, 'rgba(107, 79, 58, 0.45)', 1.4);
  line(pen, [-0.5, 2, -1, STREAM - 2], '#f6fbf5', 1.8);
}

/** Bamboo whisk standing on its tine tips. */
function drawWhisk(pen: Pen): void {
  for (const [ink, extra] of [[INK, 2.6], [null, 0]] as const) {
    for (let i = -5; i <= 5; i++) {
      const lean = i / 5;
      pen.beginPath();
      pen.moveTo(lean * 8, -58);
      pen.bezierCurveTo(lean * 20, -42, lean * 23, -20, lean * 15, -Math.abs(lean) * 4);
      finish(pen, null, ink ?? (i % 2 ? PAINT.bamboo : PAINT.bambooShade), 2.2 + extra);
    }
  }
  line(pen, [0, -66, 0, -124], INK, 21);
  line(pen, [0, -66, 0, -124], PAINT.bamboo, 16);
  line(pen, [4.5, -68, 4.5, -122], PAINT.bambooShade, 4);
  line(pen, [-7, -94, 7, -94], INK, 1.6);
  line(pen, [-9, -60, 9, -60], INK, 8);
  line(pen, [-9, -60, 9, -60], PAINT.indigoLight, 4.4);
}
