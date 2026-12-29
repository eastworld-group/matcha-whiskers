import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout, teaDepth } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { GameEvents, GameSnapshot, Phase } from '../shared/types';
import { ArtSheet, finish, line, type Pen } from './ArtSheet';
import { follow } from './motion';
import { picture, scaleFor } from './pictures';
import { INK, LEVELS, PAINT } from './palette';
import { DEPTH, type View } from './View';

const { ui } = TUNING;

const SIFTER_Y = -86;
/** The kettle turns around its spout tip, so the stream always starts there. */
const SPOUT = { x: 4, y: -112 };
/** Where the spout tip is in the kettle picture, as shares of its width and height. */
const SPOUT_TIP = { x: 0.03, y: 0.45 };
/** Sizes of the painted tools, in drawing units. */
const SIFTER_WIDTH = 142;
const KETTLE_WIDTH = 128;
const WHISK_HEIGHT = 134;
const STREAM = 100;
/** Top of the whisk handle above its tip, and half its width. */
/** Where the milk leaves the jug, as shares of its picture, and how high it is held. */
const LIP = { x: 0.06, y: 0.16, up: 34, width: 88 };
const DIPPER = { height: 118, seconds: 1.1, reach: 34, up: 16 };
const HANDLE = { height: 124, half: 11 };

/** The things the player holds: sifter, kettle and whisk. */
export class ToolsView implements View {
  private readonly art: ArtSheet;
  private readonly tools: Phaser.GameObjects.Container;
  private readonly sifter: Phaser.GameObjects.Image;
  private readonly kettle: Phaser.GameObjects.Image;
  private readonly stream: Phaser.GameObjects.Image;
  private readonly whisk: Phaser.GameObjects.Image;
  private readonly jug: Phaser.GameObjects.Image;
  private readonly milk: Phaser.GameObjects.Image;
  /** The cord around the whisk, one colour for each level bought. */
  private readonly cords: Phaser.GameObjects.Image[];
  /** The dipper that lets a thread of honey run into the tea. */
  private readonly dipper: Phaser.GameObjects.Image;
  private sweeten = 0;
  private level = 0;
  private readonly offs: (() => void)[];

  private shake = 0;
  private pouring = false;
  private lastX = 0;
  /** Right edge of the screen, in drawing units from the middle of the bowl. */
  private edge = BOWL_UNITS;
  private lean: number = TUNING.whisk.lean;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('stream', { left: -7, top: 0, right: 7, bottom: STREAM }, drawStream);
    art.add('milk', { left: -5, top: 0, right: 5, bottom: LIP.up }, (pen) => {
      line(pen, [0, 2, 0, LIP.up - 3], INK, 8);
      line(pen, [0, 2, 0, LIP.up - 3], '#fffdf6', 5);
    });
    this.cords = LEVELS.map((colour, i) => {
      art.add(`cord${i}`, { left: -24, top: -76, right: 24, bottom: -58 }, (pen) => drawCord(pen, colour));
      return art.image(`cord${i}`).setVisible(false);
    });
    this.sifter = picture(scene, 'sifter').setPosition(0, SIFTER_Y).setAlpha(0);
    this.stream = art.image('stream').setPosition(SPOUT.x, SPOUT.y).setVisible(false);
    this.kettle = picture(scene, 'kettle').setOrigin(SPOUT_TIP.x, SPOUT_TIP.y).setPosition(SPOUT.x, SPOUT.y).setAlpha(0);
    this.whisk = picture(scene, 'whisk').setAlpha(0);
    this.milk = art.image('milk').setVisible(false);
    this.jug = picture(scene, 'milk').setOrigin(LIP.x, LIP.y).setAlpha(0);
    this.jug.setScale(LIP.width / this.jug.width);
    this.dipper = picture(scene, 'honey-dipper').setOrigin(0.5, 1).setVisible(false);
    this.dipper.setScale(scaleFor(this.dipper, DIPPER.height));
    this.sifter.setScale(SIFTER_WIDTH / this.sifter.width);
    this.kettle.setScale(KETTLE_WIDTH / this.kettle.width);
    this.whisk.setScale(scaleFor(this.whisk, WHISK_HEIGHT));
    this.tools = scene.add.container(0, 0, [this.stream, this.kettle, this.sifter, this.whisk, ...this.cords, this.milk, this.jug, this.dipper]);
    this.tools.setDepth(DEPTH.tools);
    this.offs = [
      bus.on('sift', () => (this.shake = 1)),
      bus.on('honey', () => (this.sweeten = 1)),
      bus.on('pourStart', () => (this.pouring = true)),
      bus.on('pourEnd', () => (this.pouring = false)),
    ];
  }

  layout({ bowl, density, width }: Layout): void {
    const scale = bowl.rx / BOWL_UNITS;
    this.edge = (width - bowl.x) / scale;
    this.art.paint(scale * density);
    this.tools.setPosition(bowl.x, bowl.y).setScale(scale);
    // A held kettle never leaves the screen on the right.
    this.kettle.x = this.stream.x = Math.min(SPOUT.x, this.edge - KETTLE_WIDTH);
  }

  /** How fine the whisk is, from 0. */
  setLevel(level: number): void {
    this.level = level;
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.shake = Math.max(0, this.shake - dt * ui.siftSpeed);
    this.sifter.x = Math.sin(this.shake * Math.PI * ui.siftTurns) * this.shake * ui.siftSway;
    this.showDuring(this.sifter, 'sift', snapshot.phase, dt);
    this.moveKettle(snapshot, dt);
    this.moveWhisk(snapshot, dt);
    this.moveJug(snapshot, dt);
    this.sweeten = Math.max(0, this.sweeten - dt / DIPPER.seconds);
    this.dipper.setVisible(this.sweeten > 0);
    if (this.sweeten > 0) {
      // It draws the same curl that appears on the tea.
      const turn = this.sweeten * Math.PI * 3;
      const away = DIPPER.reach * this.sweeten;
      this.dipper.setPosition(Math.cos(turn) * away, Math.sin(turn) * away * BOWL_TILT - DIPPER.up).setAlpha(Math.min(1, this.sweeten * 5));
      this.whisk.setAlpha(0);
    }
    this.cords.forEach((cord, i) => {
      cord.setVisible(this.whisk.visible && i + 1 === this.level);
      cord.setPosition(this.whisk.x, this.whisk.y).setRotation(this.whisk.rotation).setAlpha(this.whisk.alpha);
    });
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.tools.destroy();
    this.art.destroy();
  }

  private showDuring(image: Phaser.GameObjects.Image, wanted: Phase, phase: Phase, dt: number): void {
    // Wait for the sifter's last shake to finish before it leaves.
    const leaving = image === this.sifter && this.shake > 0.3;
    image.setAlpha(follow(image.alpha, phase === wanted || leaving ? 1 : 0, ui.toolFade, dt));
    image.setVisible(image.alpha > 0.01);
  }

  private moveKettle({ phase, water }: GameSnapshot, dt: number): void {
    this.showDuring(this.kettle, 'pour', phase, dt);
    this.kettle.rotation = follow(this.kettle.rotation, this.pouring ? ui.kettlePour : ui.kettleRest, ui.kettleLag, dt);
    this.stream.setVisible(this.pouring);
    if (!this.pouring) return;
    const length = teaDepth(water) - SPOUT.y;
    const wobble = 1 + 0.12 * Math.sin(water * 150);
    this.stream.setScale(this.art.unit * wobble, (this.art.unit * length) / STREAM);
  }

  /** The jug follows the finger and tips while it pours. */
  private moveJug({ phase, whisk, pouringMilk }: GameSnapshot, dt: number): void {
    this.showDuring(this.jug, 'milk', phase, dt);
    this.milk.setVisible(pouringMilk);
    if (phase !== 'milk') return;
    const x = whisk.x * BOWL_UNITS;
    const y = whisk.y * BOWL_UNITS * BOWL_TILT + teaDepth(TUNING.pour.fillLine);
    this.jug.setPosition(Math.min(x, this.edge - LIP.width * 0.7), y - LIP.up);
    this.jug.rotation = follow(this.jug.rotation, pouringMilk ? ui.jugPour : ui.jugRest, ui.kettleLag, dt);
    this.milk.setPosition(this.jug.x, y - LIP.up);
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
    this.whisk.setAlpha(whisking ? 1 : follow(this.whisk.alpha, 1, ui.whiskFade, dt));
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

function drawCord(pen: Pen, colour: string): void {
  pen.beginPath();
  pen.roundRect(-21.5, -73.5, 43, 13, 5);
  finish(pen, colour, INK, 2.4);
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
