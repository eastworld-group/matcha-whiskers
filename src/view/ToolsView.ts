import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { BOWL_TILT, BOWL_UNITS, type Layout, teaDepth } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GameSnapshot, MixId, Phase } from '../shared/types';
import { ArtSheet, finish, line, type Pen } from './ArtSheet';
import { ApplePeel, brushArt } from './applePeel';
import { CALM, follow, lerp } from './motion';
import { picture, scaleFor, swap, toolArt } from './pictures';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

const { ui } = TUNING;

const SIFTER_Y = -58;
/** The kettle turns around its spout tip, so the stream always starts there. All tools stay low: the guests behind them must be seen. */
const SPOUT = { x: 4, y: -58 };
/** Where the spout tip is in the kettle picture, as shares of its width and height. */
const SPOUT_TIP = { x: 0.03, y: 0.45 };
/** Sizes of the painted tools, in drawing units. */
const SIFTER_WIDTH = 124;
/** Roasted powder in the player's own sieve. */
const BROWN: Partial<Record<ArtName, ArtName>> = { 'sifter-1': 'hojicha-sifter-1', 'sifter-2': 'hojicha-sifter-2', 'sifter-3': 'hojicha-sifter-3' };
const KETTLE_WIDTH = 92;
const WHISK_HEIGHT = 112;
const STREAM = 100;
/** Where the milk leaves the jug, as shares of its picture, and how high it is held. */
const LIP = { x: 0.06, y: 0.16, up: 34, width: 88, aside: { x: 82, y: -74 } };
/** Top of the whisk handle above its tip, and half its width. */
const HANDLE = { height: 104, half: 11 };
/** What is in hand for each move: its picture, its height, the point that touches the tea, how it leans, and how far it goes along. */
const HELD: Readonly<Record<MixId, { readonly art: ArtName; readonly height: number; readonly x: number; readonly y: number; readonly lean: number; readonly up: number; readonly goes: { readonly x: number; readonly y: number } }>> = {
  cheese: { art: 'cheese-spatula', ...TUNING.mix.cheese.tool },
  honey: { art: 'honey-dipper', height: 100, x: 0.5, y: 1, lean: 0.22, up: 4, goes: { x: 1, y: 1 } },
  soda: { art: 'soda', height: 88, x: 0.06, y: 0.36, lean: 0, up: 34, goes: { x: 0.25, y: 0.55 } },
  ube: { art: 'ube-jug', height: 84, x: LIP.x, y: LIP.y, lean: 0, up: 34, goes: { x: 0.45, y: 0.35 } },
  berry: { art: 'masher', height: 104, x: 0.5, y: 0.98, lean: 0.12, up: 4, goes: { x: 0.3, y: 0.3 } },
  sugar: { art: 'sugar-spoon', height: 98, x: 0.5, y: 1, lean: 0.1, up: 2, goes: { x: 0.85, y: 0.85 } },
  sesame: { art: 'pestle', height: 104, x: 0.5, y: 0.98, lean: 0.14, up: 2, goes: { x: 1, y: 1 } },
  apple: { art: 'peeler-1', height: 0, x: 0.5, y: 0.5, lean: 0, up: 0, goes: { x: 0, y: 0 } },
  spring: { art: 'spring-twig', height: 0, x: 0.5, y: 1, lean: 0, up: 0, goes: { x: 0, y: 0 } },
  chestnut: { art: 'piping-bag', height: 94, x: 0.5, y: 333 / 340, lean: 0, up: 0, goes: { x: 1, y: 1 } },
  // Turned on the press, see `moveLemon`.
  lemon: { art: 'lemon-half', height: 0, x: 0.5, y: 0.5, lean: 0, up: 0, goes: { x: 0, y: 0 } },
};
/** The lemon press over the bowl, seen from above like the tea: how wide, how flat, and how high. */
const PRESS = { width: 122, half: 72, flat: 0.74, y: -6 };

/** The things the player holds: sifter, kettle and whisk. */
export class ToolsView implements View {
  private readonly art: ArtSheet;
  private readonly apple: ApplePeel;
  private brush: ArtName = 'piping-bag';
  private readonly tools: Phaser.GameObjects.Container;
  private readonly sifter: Phaser.GameObjects.Image;
  private readonly kettle: Phaser.GameObjects.Image;
  private readonly stream: Phaser.GameObjects.Image;
  private readonly whisk: Phaser.GameObjects.Image;
  private readonly jug: Phaser.GameObjects.Image;
  /** 0 at the finger, 1 at its place beside the tea. */
  private jugAside = 0;
  private readonly milk: Phaser.GameObjects.Image;
  private readonly cream: Phaser.GameObjects.Image;
  /** Whatever is worked into the tea right now. */
  private readonly held: Phaser.GameObjects.Image;
  /** The press, and half a lemon that is turned on it. */
  private readonly press: Phaser.GameObjects.Container;
  private readonly half: Phaser.GameObjects.Image;
  private piping = false;
  private heldX = 0;
  private heldY = 0;
  private shown: MixId | null = null;
  /** The masher has just come down, from 1. */
  private mash = 0;
  private clock = 0;
  private readonly offs: (() => void)[];

  private shake = 0;
  private pouring = false;
  private lastX = 0;
  /** Right edge of the screen, in drawing units from the middle of the bowl. */
  private edge = BOWL_UNITS;
  private lean: number = TUNING.whisk.lean;

  constructor(private readonly scene: Phaser.Scene & { readonly snapshot: DaySnapshot }, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('stream', { left: -7, top: 0, right: 7, bottom: STREAM }, drawStream);
    art.add('milk', { left: -5, top: 0, right: 5, bottom: LIP.up }, (pen) => {
      line(pen, [0, 2, 0, LIP.up - 3], INK, 8);
      line(pen, [0, 2, 0, LIP.up - 3], '#fffdf6', 5);
    });
    art.add('cream', { left: -5, top: 0, right: 5, bottom: LIP.up }, (pen) => {
      line(pen, [0, 2, 0, LIP.up - 3], INK, 9);
      line(pen, [0, 2, 0, LIP.up - 3], '#d2ace9', 6);
    });
    this.sifter = picture(scene, 'sifter-1').setPosition(0, SIFTER_Y).setAlpha(0);
    this.stream = art.image('stream').setPosition(SPOUT.x, SPOUT.y).setVisible(false);
    this.kettle = picture(scene, 'kettle-1').setOrigin(SPOUT_TIP.x, SPOUT_TIP.y).setPosition(SPOUT.x, SPOUT.y).setAlpha(0);
    this.whisk = picture(scene, 'whisk-1').setAlpha(0);
    this.milk = art.image('milk').setVisible(false);
    this.cream = art.image('cream').setVisible(false);
    this.jug = picture(scene, 'milk', LIP.width).setOrigin(LIP.x, LIP.y).setAlpha(0);
    this.jug.setScale(LIP.width / this.jug.width);
    this.held = picture(scene, 'honey-dipper').setAlpha(0).setVisible(false);
    const press = picture(scene, 'squeezer', PRESS.width);
    this.half = picture(scene, 'lemon-half', PRESS.half);
    this.half.setScale(PRESS.half / this.half.width);
    this.press = scene.add.container(0, PRESS.y, [press.setScale(PRESS.width / press.width), this.half]).setAlpha(0).setVisible(false);
    this.sifter.setScale(SIFTER_WIDTH / this.sifter.width);
    this.kettle.setScale(KETTLE_WIDTH / this.kettle.width);
    this.whisk.setScale(scaleFor(this.whisk, WHISK_HEIGHT));
    this.tools = scene.add.container(0, 0, [this.stream, this.kettle, this.sifter, this.whisk, this.milk, this.jug, this.cream, this.press, this.held]);
    this.tools.setDepth(DEPTH.tools);
    this.apple = new ApplePeel(scene, art, this.tools);
    this.offs = [
      bus.on('peeled', ({ whole }) => this.apple.release(whole)),
      bus.on('screen', () => this.apple.reset()),
      bus.on('sift', () => (this.shake = 1)),
      bus.on('mix', ({ what, progress }) => what === 'berry' && progress > 0 && (this.mash = 1)),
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

  /** Every step of a tool is another picture in hand. */
  setTools(upgrades: DaySnapshot['upgrades']): void {
    const brush = brushArt(this.scene.snapshot.day, upgrades);
    if (this.brush !== brush && this.shown === 'chestnut') {
      this.shown = null;
      this.held.setAlpha(0);
    }
    this.brush = brush;
    const sieve = this.scene.snapshot.bowl.roast ? BROWN[toolArt('sieve', upgrades)] ?? 'hojicha-sifter' : toolArt('sieve', upgrades);
    if (this.sifter.texture.key !== sieve) swap(this.sifter, sieve).setScale(SIFTER_WIDTH / this.sifter.width);
    const { day, tasting } = this.scene.snapshot;
    if (day === 70 && tasting) this.smallWhisk();
    else swap(this.whisk, toolArt('whisk', upgrades)).setScale(scaleFor(this.whisk, WHISK_HEIGHT));
    if (this.kettle.texture.key !== toolArt('kettle', upgrades)) swap(this.kettle, toolArt('kettle', upgrades)).setOrigin(SPOUT_TIP.x, SPOUT_TIP.y);
  }

  /** Lift the keepsake off its folded cloth, pivoting at the middle of the bristles. */
  private smallWhisk(): void {
    const key = 'keepsake-in-use';
    if (this.whisk.texture.key === key) return;
    const { textures } = this.scene;
    if (!textures.exists(key)) {
      const canvas = textures.createCanvas(key, 300, 300)!;
      const pen = canvas.getContext();
      pen.translate(150, 239);
      pen.rotate(-Math.PI / 5);
      pen.translate(-110, -201);
      pen.clip(new Path2D('M 51 158 Q 50 141 76 135 L 133 94 L 145 88 L 190 17 L 240 44 L 193 119 L 177 137 L 161 220 Q 151 234 126 229 Q 67 218 51 158 Z'));
      pen.drawImage(textures.get('small-whisk').getSourceImage() as HTMLImageElement, 0, 0);
      canvas.refresh();
    }
    this.whisk.setTexture(key).setOrigin(0.5,239/300).setScale(WHISK_HEIGHT / 300);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.apple.update(snapshot, dt);
    if (snapshot.peel) {
      this.sifter.setVisible(false);
      this.kettle.setVisible(false);
      this.whisk.setVisible(false);
      this.jug.setVisible(false);
      this.held.setVisible(false).setAlpha(0);
      this.press.setVisible(false).setAlpha(0);
      this.stream.setVisible(false);
      this.milk.setVisible(false);
      this.cream.setVisible(false);
      this.shown = null;
      return;
    }
    this.shake = Math.max(0, this.shake - dt * ui.siftSpeed);
    this.sifter.x = Math.sin(this.shake * Math.PI * ui.siftTurns) * this.shake * ui.siftSway;
    this.showDuring(this.sifter, 'sift', snapshot.phase, dt);
    this.moveKettle(snapshot, dt);
    this.moveWhisk(snapshot, dt);
    this.moveJug(snapshot, dt);
    if ((snapshot.chestnut || snapshot.cheese) && !snapshot.pouringMilk) this.jug.setVisible(false);
    this.moveHeld(snapshot, dt);
    this.moveLemon(snapshot, dt);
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

  /** Honey dipper, soda bottle, ube jug and masher go with the finger, each in its own way. */
  private moveHeld({ mix, whisk }: GameSnapshot, dt: number): void {
    const { held } = this;
    this.clock += dt;
    const what = mix && HELD[mix.what].height > 0 ? mix.what : null;
    if (mix) {
      this.whisk.setAlpha(0);
      this.jug.setAlpha(0).setVisible(false);
    }
    if (what !== 'chestnut') this.piping = false;
    if (what && what !== this.shown) {
      const { art, x, y, height } = HELD[what];
      // The brushes are painted diagonally, with the cream at the lower left.
      const brush = what === 'chestnut' && this.brush !== 'piping-bag';
      swap(held, brush ? this.brush : art).setOrigin(brush ? 0.25 : x, brush ? 0.92 : y)
        .setScale(scaleFor(held, height)).setAlpha(0);
      this.heldX = this.heldY = 0;
      if (what === 'chestnut') held.setPosition(ui.piping.aside, 0).setRotation(ui.piping.rest + (brush ? TUNING.applePeel.brush.hold : 0));
    }
    if (what) this.shown = what;
    held.setAlpha(follow(held.alpha, what ? 1 : 0, ui.toolFade, dt)).setVisible(held.alpha > 0.02);
    this.mash = Math.max(0, this.mash - dt * ui.mashSpeed);
    const pours = what === 'ube' && mix!.held;
    this.cream.setVisible(pours);
    if (!held.visible) return void (this.shown = what);
    const { lean, up, goes, height } = HELD[this.shown!];
    const works = mix?.held === true;
    // While nobody holds it, it moves a little by itself: pick me up.
    const idle = works || (CALM && what === 'cheese') ? 0 : Math.sin(this.clock * ui.heldIdleSpeed) * ui.heldIdle;
    const x = mix ? whisk.x * BOWL_UNITS * goes.x : this.heldX;
    const y = mix ? whisk.y * BOWL_UNITS * BOWL_TILT * goes.y : this.heldY;
    const speed = dt > 0 ? (x - this.heldX) / dt / BOWL_UNITS : 0;
    if (this.shown === 'chestnut') {
      const drawing = what === 'chestnut' && works;
      moveBag(held, x, y, this.piping ? speed : 0, drawing, idle, dt, this.brush === 'piping-bag' ? 0 : TUNING.applePeel.brush.hold);
      this.heldX = x;
      this.piping = drawing;
      return;
    }
    this.heldX = x;
    this.heldY = y;
    const lift = this.shown === 'berry' ? ui.mashLift * (1 - this.mash) : 0;
    held.setPosition(Math.min(x, this.edge - height * 0.5), y - up - lift + idle);
    this.cream.setPosition(held.x, held.y);
    const tip = this.shown === 'ube' ? (pours ? ui.jugPour : ui.jugRest) : lean;
    held.rotation = follow(held.rotation, tip + Math.max(-ui.heldLean, Math.min(ui.heldLean, speed * ui.heldLeanPerSpeed)), ui.kettleLag, dt);
  }

  /** Half a lemon turns with the finger, back and forth. Untouched, it rocks a little by itself. */
  private moveLemon({ mix, whisk }: GameSnapshot, dt: number): void {
    const { press, half } = this;
    const works = mix?.what === 'lemon';
    press.setAlpha(follow(press.alpha, works ? 1 : 0, ui.toolFade, dt)).setVisible(press.alpha > 0.02);
    if (!press.visible) return;
    const turn = mix?.held ? whisk.x * ui.lemonTurn : Math.sin(this.clock * ui.heldIdleSpeed) * ui.lemonIdle;
    half.rotation = follow(half.rotation, turn, ui.lemonLag, dt);
    press.setScale(1, PRESS.flat);
    press.y = PRESS.y + (mix?.held ? ui.lemonPush : 0);
  }

  /** The jug follows the finger and tips while it pours. After that it makes room for the cat of milk. */
  private moveJug({ phase, whisk, milk, pouringMilk }: GameSnapshot, dt: number): void {
    this.showDuring(this.jug, 'milk', phase, dt);
    this.milk.setVisible(pouringMilk);
    if (phase !== 'milk') return void (this.jugAside = 0);
    const y = whisk.y * BOWL_UNITS * BOWL_TILT + teaDepth(TUNING.pour.fillLine);
    this.jugAside = follow(this.jugAside, milk > 0 && !pouringMilk ? 1 : 0, ui.kettleLag, dt);
    const right = this.edge - LIP.width * 0.7;
    this.jug.setPosition(lerp(Math.min(whisk.x * BOWL_UNITS, right), Math.min(LIP.aside.x, right), this.jugAside), lerp(y - LIP.up, LIP.aside.y, this.jugAside));
    this.jug.rotation = follow(this.jug.rotation, pouringMilk ? ui.jugPour : ui.jugRest, ui.kettleLag, dt);
    this.milk.setPosition(this.jug.x, y - LIP.up);
  }

  /** The whisk itself never lags behind the finger. Only its lean does. */
  private moveWhisk({ phase, whisk, whiskLevel, whisking, ice, fizz, berries, honey, ube, sugar, sesame, lemon, chestnut, cheese, spring, mix }: GameSnapshot, dt: number): void {
    const { leanPerSpeed, leanLimit, leanLag, quickerPerLevel } = TUNING.whisk;
    const lean = whisking ? TUNING.whisk.lean : TUNING.whisk.restLean;
    this.whisk.setVisible(phase === 'whisk');
    if (phase !== 'whisk') {
      this.whisk.setAlpha(0);
      this.lastX = whisk.x;
      return;
    }
    // At once under the finger, softly when it first arrives by itself.
    // Once something is in, the drink is shown without a whisk on top of it.
    const topped = ice > 0 || fizz || berries > 0 || honey || ube || sugar || sesame || lemon || chestnut || cheese || spring || mix?.what === 'spring';
    this.whisk.setAlpha(whisking ? 1 : follow(this.whisk.alpha, topped ? 0 : 1, ui.whiskFade, dt));
    this.whisk.setPosition(whisk.x * BOWL_UNITS, whisk.y * BOWL_UNITS * BOWL_TILT);
    // Nobody holds it: it leans on the rim, out of the way.
    const speed = dt > 0 ? (whisk.x - this.lastX) / 2 / dt : 0;
    this.lastX = whisk.x;
    const extra = whisking && !CALM ? Math.min(leanLimit, Math.max(-leanLimit, speed * leanPerSpeed)) : 0;
    // Near the right edge the handle stands up, so it stays on screen.
    const room = Math.asin(Math.min(1, Math.max(0, (this.edge - HANDLE.half - this.whisk.x) / HANDLE.height)));
    this.lean = Math.min(room, follow(this.lean, Math.min(room, lean + extra), whisking ? leanLag - quickerPerLevel * whiskLevel : ui.kettleLag, dt));
    this.whisk.rotation = this.lean;
  }
}

/** The nozzle is the pivot. Only the top trails the finger, and only the width is squeezed. */
export function moveBag(held: Pick<Phaser.GameObjects.Image, 'x' | 'y' | 'rotation' | 'scaleX' | 'scaleY'>,
  x: number, y: number, speed: number, drawing: boolean, idle: number, dt: number, angle = 0): void {
  const bag = ui.piping;
  const tilt = Math.max(-bag.lean, Math.min(bag.lean, -speed * ui.heldLeanPerSpeed));
  held.x = drawing ? x : follow(held.x, bag.aside, bag.lag, dt);
  held.y = drawing ? y : follow(held.y, idle, bag.lag, dt);
  held.rotation = follow(held.rotation, angle + (drawing ? tilt : bag.rest), bag.lag, dt);
  held.scaleX = follow(held.scaleX, held.scaleY * (drawing ? 1 - bag.squeeze : 1), bag.lag, dt);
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
