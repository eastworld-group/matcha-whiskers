import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout, teaDepth, teaSize } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, DaySnapshot, DrawWish, GameEvents, GameSnapshot, MixId } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, type Pen } from './ArtSheet';
import { drawingWish } from './applePeel';
import { drawGlint } from './falling';
import { drawBlend, drawCurl } from './honeyCurl';
import { along, CALM, clamp01, follow, lerp, mixColour, pop, seeded, smooth } from './motion';
import { BOWLS, drawBowl, drawChestnut } from './bowls';
import { MilkCat } from './MilkCat';
import { COLOUR, HOJICHA, INK, MATCHA, PAINT, type TeaPaint } from './palette';
import { fit, picture } from './pictures';
import { DEPTH, type View } from './View';

const RX = BOWL_UNITS;
const RY = BOWL_UNITS * BOWL_TILT;
const { bowl: motion, ui } = TUNING;

type Stops = readonly (readonly [foam: number, value: number])[];
type BubbleLook = { readonly share: Stops; readonly size: Stops; readonly alpha: Stops };

const LOOK = TUNING.foamLook;
const flourish = TUNING.whisk.flourish;
/** The rim that fills up, in drawing units, and its two colours. */
const RIM = { rx: 111, ry: 76, y: -4, width: 8, steps: 120, done: 0x8cc06a, silky: 0xfbd868, water: 0x8fcfe6, near: 0xd6ecb8, right: 0x8cc06a, mark: 0x4f7f3a };
/** Its colour while something is worked in. */
const MIXES: Readonly<Record<MixId, number>> = { spring: 0xa3cd72, cheese: 0xbbe1ed, apple: 0xe76a58, honey: 0xf6b13c, ube: 0xa978d4, soda: 0x8fd3d6, berry: 0xf2808e, sugar: 0x8a5230, sesame: 0x6d625c, lemon: 0xf2cc3e, chestnut: 0xcda271 };
const BUBBLES = 14;
/** Stripes of brown sugar, side by side on the tea. */
const STRIPES = [-34, 0, 34];
/** How far out the sesame seeds lie, as a share of the tea. */
const SEEDS = 0.9;
/** Radius each bubble picture is drawn at. */
const BIG = 16;
const SMALL = 6.5;

/** Keep these marks in the same bowl coordinates as the nozzle. */
function drawGuide(g: Phaser.GameObjects.Graphics, wish: DrawWish): void {
  const { width, radius, space } = TUNING.applePeel.guide;
  g.clear();
  for (let layer = 0; layer < 2; layer++) {
    const colour = layer ? 0xfff3cd : 0x975c3a;
    const thick = layer ? width : width + 4;
    g.fillStyle(colour).lineStyle(thick, colour);
    if (wish === 'ring') g.strokeEllipse(0, 0, 2 * RX * radius, 2 * RY * radius);
    else for (let i = -1; i <= 1; i++) {
      if (wish === 'dots') g.fillCircle(i * RX * space, 0, thick / 2);
      else g.lineBetween(-RX * radius, i * RY * space, RX * radius, i * RY * space);
    }
  }
}

/** Baked once at screen sharpness. A pale matcha lip, shadow, thick scalloped edge and three turned peaks. */
function drawCap(p: Pen): void {
  ellipse(p, 0, 0, RX * motion.cheese.reach, RY * motion.cheese.reach);
  finish(p, '#dceba9', null);
  ellipse(p, 0, 4, 86, 52);
  finish(p, 'rgba(77,104,47,0.29)', null);
  for (const offset of [6, 0]) {
    p.save();
    p.translate(0, offset);
    p.beginPath();
    p.moveTo(-84, -3);
    p.bezierCurveTo(-84, -32, -51, -53, -23, -50);
    p.bezierCurveTo(-1, -62, 26, -55, 39, -47);
    p.bezierCurveTo(68, -45, 92, -18, 82, 7);
    p.bezierCurveTo(78, 25, 66, 34, 48, 34);
    p.quadraticCurveTo(29, 51, 7, 43);
    p.quadraticCurveTo(-16, 54, -36, 37);
    p.bezierCurveTo(-64, 41, -84, 18, -84, -3);
    finish(p, offset ? '#dce6ef' : '#fffefa', offset ? '#9ca981' : '#e4e4db', 1.6);
    p.restore();
  }
  for (const [x, y, size] of [[-47, -4, 0.74], [34, -13, 0.82], [0, 20, 1]] as const) {
    p.save();
    p.translate(x, y);
    p.scale(size, size);
    p.beginPath();
    p.moveTo(-22, 0);
    p.bezierCurveTo(-20, -14, -5, -8, 1, -26);
    p.bezierCurveTo(5, -11, 22, -13, 21, 0);
    p.quadraticCurveTo(5, 15, -22, 0);
    finish(p, '#e1ebf2', null);
    p.beginPath();
    p.moveTo(-22, 0);
    p.quadraticCurveTo(-4, -5, 1, -26);
    p.quadraticCurveTo(1, -8, 21, 0);
    finish(p, '#fffefa', '#eadfcf', 1.8);
    p.restore();
  }
}

function drawCrystal(p: Pen): void {
  p.beginPath();
  for (let i = 0; i < 6; i++) {
    p.rotate(Math.PI / 3);
    p.moveTo(0, 0);
    p.lineTo(0, -8);
    p.moveTo(-3, -6);
    p.lineTo(0, -4);
    p.lineTo(3, -6);
  }
  finish(p, null, '#92bdda', 3.6);
  finish(p, null, '#ffffff', 1.8);
}

/** Precompute the tint ramp once so colour blending allocates nothing during strokes. */
function teaRamp(flat: number, bubblyTea: number, fineTea: number, silkyTea: number): Uint32Array {
  return Uint32Array.from({ length: Math.ceil(1 / LOOK.tintStep) + 1 }, (_, i) => {
    const foam = i * LOOK.tintStep;
    const [bubbly, fine, silky] = TUNING.foam.stages;
    if (foam < bubbly) return mixColour(flat, bubblyTea, foam / bubbly);
    if (foam < fine) return mixColour(bubblyTea, fineTea, (foam - bubbly) / (fine - bubbly));
    return mixColour(fineTea, silkyTea, clamp01((foam - fine) / (silky - fine)));
  });
}
const green = teaRamp(COLOUR.teaFlat, COLOUR.teaBubbly, COLOUR.teaFine, COLOUR.teaSilky);
const brown = teaRamp(0x925435, 0xa9704a, 0xbe855e, 0xd9ab84);

/** Where ice cubes float, in drawing units. */
const CUBES = [{ x: -38, y: 4, turn: -0.2 }, { x: 2, y: -22, turn: 0.35 }, { x: 34, y: 16, turn: 0.1 }];

/** Where strawberry halves float, and the pink they leave in the tea. */
const BERRIES = [{ x: -26, y: -12, turn: -0.4 }, { x: 24, y: -4, turn: 0.5 }, { x: -4, y: 20, turn: 0.1 }];

interface Bubble {
  readonly image: Phaser.GameObjects.Image;
  readonly homeX: number;
  readonly homeY: number;
  readonly size: number;
  /** Appears once this share of bubbles is out. */
  readonly turn: number;
  offsetX: number;
  offsetY: number;
}

interface Ripple {
  readonly image: Phaser.GameObjects.Image;
  age: number;
  reach: number;
  strength: number;
}

/** The bowl and everything in it. The foam tells the whole story: colour, bubble size, smoothness. */
export class BowlView implements View {
  private readonly art: ArtSheet;
  private readonly bowl: Phaser.GameObjects.Container;
  /** One for each level of the bowls. */
  private readonly bowls: Phaser.GameObjects.Image[];
  private readonly tea: Phaser.GameObjects.Container;
  private readonly surface: Phaser.GameObjects.Image;
  private readonly powder: Phaser.GameObjects.Image;
  private readonly clumps: Phaser.GameObjects.Image;
  private readonly fine: Phaser.GameObjects.Image;
  private readonly cream: Phaser.GameObjects.Image;
  private readonly crescent: Phaser.GameObjects.Image;
  private glide = 1;
  private readonly sheen: Phaser.GameObjects.Image;
  private readonly big: Bubble[];
  private readonly small: Bubble[];
  private readonly ripples: Ripple[] = [];
  /** Milk that just landed. It runs into the cat of milk, and the oldest dab is used again when all are out. */
  private readonly dabs: Phaser.GameObjects.Image[];
  private readonly milkCat: MilkCat;
  private readonly cubes: Phaser.GameObjects.Image[];
  private readonly berries: Phaser.GameObjects.Image[];
  private readonly blushes: Phaser.GameObjects.Image[];
  private readonly guide: Phaser.GameObjects.Graphics;
  private wish?: DrawWish;
  private readonly rope: Phaser.GameObjects.Image;
  private readonly cap: Phaser.GameObjects.Image;
  private readonly crystals: readonly Phaser.GameObjects.Image[];
  private snowAge = Infinity;
  private readonly nut: Phaser.GameObjects.Image;
  private readonly drawing: BowlPoint[] = [];
  private painted = 0;
  private nutAge = Infinity;
  private readonly scoop: Phaser.GameObjects.Image;
  private readonly curl: Phaser.GameObjects.Image;
  private readonly stripes: readonly Phaser.GameObjects.Image[];
  private readonly seeds: { readonly whole: Phaser.GameObjects.Image; readonly crumb: Phaser.GameObjects.Image; age: number }[];
  private readonly blends: Readonly<Record<'ube' | 'berry' | 'sesame' | 'lemon', Phaser.GameObjects.Image>>;
  /** Soda bubbles that rise and pop. */
  private readonly bubbles: readonly Phaser.GameObjects.Image[];
  /** The rim of the bowl fills up while the player whisks: green until the tea is done, then gold until it is silky. */
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly crown: Phaser.GameObjects.Image;
  private ringAt = -1;
  private markAt = -1;
  private flourishLevel = -1;
  private flourishAge = 1;
  private flourishX = 0;
  private flourishY = 0;
  private crownAge = 0;
  private refusal = 0;
  private tools: Phaser.GameObjects.Container | null = null;
  private nextDab = 0;
  private topAge = 0;
  /** How much the soda bubbles, 0 to 1. */
  private fizzing = 0;
  private clock = 0;
  private readonly offs: (() => void)[];

  private scale = 1;
  private centre!: Layout['bowl'];
  private lifting = false;
  private travel = 1;
  private nextRipple = 0;
  private travelled = 0;
  /** Whisk tip on the tea surface, -1 to 1. Reused every frame. */
  private readonly tip = { x: 0, y: 0 };
  /** False while the whisk brushes the dry bowl wall. */
  private tipInTea = true;
  private lastX = 0;
  private lastY = 0;
  private wasWhisking = false;
  private tintedAt = -1;
  private roasted = false;
  /** Counts down from 1 for a little squash of the whole bowl. */
  private bounce = 0;

  constructor(private readonly scene: Phaser.Scene & { readonly snapshot: DaySnapshot }, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    this.bowls = BOWLS.map((look, i) => {
      art.add(`bowl${i}`, { left: -120, top: -92, right: 120, bottom: 110 }, (pen) => drawBowl(pen, look));
      return art.image(`bowl${i}`).setVisible(i === 0);
    });
    art.add('surface', box(RX + 2, RY + 2), drawSurface);
    for (const paint of [MATCHA, HOJICHA]) {
      const key = paint === MATCHA ? '' : 'brown-';
      art.add(key + 'powder', box(52, 30), pen => drawPowder(pen, paint));
      art.add(key + 'clumps', box(RX, RY), pen => drawClumps(pen, paint));
      art.add(key + 'ripple', box(34, 24), pen => drawRipple(pen, paint));
      art.add(key + 'big', box(18), pen => drawBubble(pen, BIG, 1.6, paint));
      art.add(key + 'small', box(8), pen => drawBubble(pen, SMALL, 1, paint));
      art.add(key + 'fine', box(RX, RY), pen => drawFineFoam(pen, paint));
      art.add(key + 'cream', box(RX, RY), pen => drawCream(pen, paint));
      art.add(key + 'sheen', box(RX, RY), pen => drawSheen(pen, paint));
    }
    art.add('crescent', box(24, 42), (pen) => {
      pen.beginPath();
      pen.moveTo(-17, -39);
      pen.bezierCurveTo(32, -18, 28, 19, -15, 39);
      pen.bezierCurveTo(10, 17, 13, -15, -17, -39);
      finish(pen, '#fffef0', null);
    });
    this.crescent = art.image('crescent').setVisible(false);
    art.add('dab', box(12, 9), (pen) => {
      ellipse(pen, 0, 0, 11, 8);
      finish(pen, '#fffdf6', null);
    });
    art.add('rope', box(RX + motion.chestnut.width, RY + motion.chestnut.width), (pen) => drawRope(pen, this.drawing));
    this.rope = art.image('rope').setVisible(false);
    art.add('nut', box(18, 16), drawChestnut);
    this.nut = art.image('nut').setVisible(false);
    art.add('scoop', box(40, 36), drawScoop);
    art.add('blush', box(46, 28), (pen) => {
      ellipse(pen, 0, 0, 45, 27);
      finish(pen, '#ffb9c0', null);
      ellipse(pen, 4, 2, 31, 17);
      finish(pen, '#ffa3ae', null);
    });

    this.powder = art.image('powder').setPosition(0, teaDepth(0)).setVisible(false);
    this.surface = art.image('surface');
    this.clumps = art.image('clumps');
    this.fine = art.image('fine');
    this.cream = art.image('cream');
    this.sheen = art.image('sheen');
    for (let i = 0; i < motion.rippleCount; i++) {
      this.ripples.push({ image: art.image('ripple').setVisible(false), age: 1, reach: 0, strength: 0 });
    }
    this.big = makeBubbles(art, 'big', LOOK.bigBubbles.count, 11);
    this.small = makeBubbles(art, 'small', LOOK.smallBubbles.count, 23);
    this.milkCat = new MilkCat(scene, art);
    this.dabs = Array.from({ length: motion.dabs }, () => art.image('dab').setVisible(false));
    this.cubes = CUBES.map(({ turn }) => picture(scene, 'ice-cube').setRotation(turn).setVisible(false));
    this.blushes = BERRIES.map(({ x, y }) => art.image('blush').setPosition(x, y).setVisible(false));
    this.berries = BERRIES.map(({ turn }) => picture(scene, 'berry-one').setRotation(turn).setVisible(false));
    this.scoop = art.image('scoop').setPosition(22, -8).setVisible(false);
    art.add('curl', box(60, 40), drawCurl);
    this.curl = art.image('curl').setPosition(0, 2).setVisible(false);
    art.add('stripe', box(14, 48), drawStripe);
    this.stripes = STRIPES.map((x) => art.image('stripe').setPosition(x, 0).setVisible(false));
    art.add('ube', box(RX, RY), (pen) => drawBlend(pen, RX * 0.93, RY * 0.93, '#b283d6', '#e4cbf3'));
    art.add('grey', box(RX, RY), (pen) => drawBlend(pen, RX * 0.93, RY * 0.93, '#bccb94', '#857d74'));
    art.add('lemon', box(RX, RY), (pen) => drawBlend(pen, RX * 0.93, RY * 0.93, '#c6d868', '#f4e58c'));
    art.add('pink', box(RX, RY), (pen) => drawBlend(pen, RX * 0.93, RY * 0.93, '#f0a0ad', '#fbd3d8'));
    this.blends = { ube: art.image('ube').setVisible(false), berry: art.image('pink').setVisible(false), sesame: art.image('grey').setVisible(false), lemon: art.image('lemon').setVisible(false) };
    art.add('cap', box(RX, RY), drawCap);
    art.add('sparkle', box(10), drawGlint);
    art.add('crystal', box(10), drawCrystal);
    this.cap = art.image('cap').setVisible(false);
    this.crystals = motion.cheese.crystals.map((_, i) => art.image(i ? 'crystal' : 'sparkle').setVisible(false));
    art.add('seed', box(9), (pen) => {
      ellipse(pen, 0, 0, 6.6, 4.4);
      finish(pen, '#4b433f', INK, 1.6);
    });
    art.add('crumb', box(9), (pen) => {
      for (const [x, y, r] of [[-4, 1, 2.2], [1, -2, 1.8], [4, 2, 2]] as const) {
        ellipse(pen, x, y, r, r * 0.8);
        finish(pen, '#6d625c', null);
      }
    });
    this.seeds = TUNING.mix.sesame.seeds.map(({ x, y }) => ({ whole: art.image('seed').setPosition(x * RX * SEEDS, y * RY * SEEDS).setRotation(x * 5).setVisible(false), crumb: art.image('crumb').setPosition(x * RX * SEEDS, y * RY * SEEDS).setVisible(false), age: 0 }));
    this.bubbles = Array.from({ length: BUBBLES }, () => art.image('small').setVisible(false));
    art.add('done', box(19), (pen) => {
      ellipse(pen, 0, 0, 16, 16);
      finish(pen, PAINT.matcha, INK, 2.6);
      drawPaw(pen, 0.9, '#fffdf6');
    });
    this.crown = art.image('done').setPosition(0, RIM.y - RIM.ry).setVisible(false);
    this.ring = scene.add.graphics();
    this.guide = scene.add.graphics().setVisible(false);
    this.tea = scene.add.container(0, 0, [
      this.surface,
      this.clumps,
      this.fine,
      ...this.big.map((b) => b.image),
      ...this.small.map((b) => b.image),
      this.cream,
      this.sheen,
      this.crescent,
      this.blends.ube,
      this.blends.berry,
      this.blends.sesame,
      this.blends.lemon,
      this.curl,
      ...this.stripes,
      ...this.seeds.flatMap(({ crumb, whole }) => [crumb, whole]),
      ...this.bubbles,
      ...this.dabs,
      this.milkCat.cat,
      ...this.blushes,
      ...this.cubes,
      ...this.berries,
      this.cap,
      ...this.crystals,
      this.scoop,
      ...this.ripples.map((r) => r.image),
    ]);
    this.tea.setVisible(false);
    this.bowl = scene.add.container(0, 0, [...this.bowls, this.ring, this.powder, this.tea, this.guide, this.rope, this.nut, this.crown])
      .setDepth(DEPTH.bowl).setVisible(false);

    const bounce = () => (this.bounce = 1);
    this.offs = [
      bus.on('sift', bounce),
      bus.on('stroke', ({ at }) => {
        if (this.flourishLevel !== -1) return;
        const { water, whiskLevel } = scene.snapshot.bowl;
        this.flourishLevel = whiskLevel;
        if (!whiskLevel) return;
        this.placeTip(at, water);
        const pull = Math.max(1, Math.hypot(this.tip.x, this.tip.y) / flourish.reach);
        this.flourishX = RX * this.tip.x / pull;
        this.flourishY = RY * this.tip.y / pull;
        this.flourishAge = 0;
        if (whiskLevel === 5) this.glints(true);
      }),
      bus.on('served', () => {
        this.lifting = true;
        this.travel = 0;
        bounce();
      }),
      bus.on('foamStage', ({ stage }) => {
        bounce();
        if (stage === 3) this.glide = 0;
      }),
      bus.on('notYet', ({ what }) => {
        if (what !== 'mix') return;
        this.refusal = 1;
        // Both the press and the bag move with the one tools container, centred on the bowl.
        this.tools ??= scene.children.getFirst('depth', DEPTH.tools) as Phaser.GameObjects.Container | null;
      }),
      bus.on('ice', bounce),
      bus.on('fizz', bounce),
      bus.on('berry', bounce),
      bus.on('honey', bounce),
      bus.on('roast', bounce),
      bus.on('ube', bounce),
      bus.on('sugar', bounce),
      bus.on('sesame', bounce),
      bus.on('lemon', bounce),
      bus.on('mix', ({ what, progress }) => {
        if (what === 'chestnut' && progress === 0) this.drawing.length = this.painted = 0;
      }),
      bus.on('clearCream', () => (this.drawing.length = this.painted = 0)),
      bus.on('cream', ({ at }) => this.drawing.push(at)),
      bus.on('cheese', () => (this.snowAge = 0)),
      bus.on('chestnut', () => (this.nutAge = 0)),
      bus.on('pourEnd', ({ pour }) => pour === 2 && bounce()),
      bus.on('milk', ({ at }) => this.dab(at)),
      bus.on('replay', () => this.reset()),
    ];
  }

  /** How lovely the bowls are, from 0. */
  setLevel(level: number): void {
    if (this.bowls[level]!.visible) return;
    this.bowls.forEach((image, i) => image.setVisible(i === level));
  }

  layout({ bowl, density }: Layout): void {
    this.scale = bowl.rx / BOWL_UNITS;
    this.art.paint(this.scale * density);
    this.centre = bowl;
    this.moveBowl(0);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = snapshot.peel ? 0 : dtMs / 1000;
    const { powder, water, foam } = snapshot;
    if (this.roasted !== snapshot.roast) this.changeTea(snapshot.roast);
    this.clock += dt;

    if (this.refusal > 0) {
      this.refusal = snapshot.mix ? Math.max(0, this.refusal - dt * ui.wiggleSpeed) : 0;
      this.tools?.setRotation(Math.sin(this.refusal * Math.PI * ui.wiggleTurns) * this.refusal * ui.wiggleSway);
      this.ring.setScale(1 + ui.mixPulse * Math.sin(this.refusal * Math.PI));
    }
    // A clean bowl may still be settling when the crate is tapped.
    this.moveBowl(dtMs / 1000);
    if (!this.bowl.visible) return;

    const unit = this.art.unit;
    this.powder.setVisible(powder > 0 && water < motion.powderGone);
    this.powder.setScale(unit * lerp(motion.powderScale, 1, powder)).setAlpha(1 - water / motion.powderGone);

    this.showRing(snapshot, dt);
    this.tea.setVisible(water > 0);
    if (water <= 0) return;
    this.tea.setScale(teaSize(water)).setPosition(0, teaDepth(water));

    this.clumps.setAlpha(1 - clamp01(foam / TUNING.foam.stages[0]));
    this.fine.setAlpha(along(LOOK.froth, foam));
    this.cream.setAlpha(along(LOOK.cream, foam));
    this.sheen.setAlpha(along(LOOK.sheen, foam));
    if (this.glide < 1) {
      const { seconds, travel, alpha } = ui.crescent;
      this.glide = Math.min(1, this.glide + dt / seconds);
      this.crescent.setVisible(this.glide < 1).setX(lerp(-travel, travel, smooth(this.glide))).setAlpha(alpha * Math.sin(Math.PI * this.glide));
    }
    const tint = Math.round(foam / LOOK.tintStep);
    if (tint !== this.tintedAt) {
      this.surface.setTint((this.roasted ? brown : green)[tint]!);
      this.tintedAt = tint;
    }

    this.placeTip(snapshot.whisk, water);
    this.trackWhisk(snapshot, dt);
    this.moveRipples(dt);
    if (this.flourishAge < 1) this.firstWake(this.flourishLevel, dt);
    this.melt(dt);
    this.milkCat.update(snapshot.milk, dt, this.scene.snapshot);
    this.showToppings(snapshot, dt);
    this.showDrawing(snapshot, dt);
    this.showCap(snapshot, dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.bowl.destroy();
    this.art.destroy();
  }

  /** Keep the path relative to the current rim, including halfway through a resize. */
  private moveBowl(dt: number): void {
    const { x, y, rx } = this.centre;
    const seconds = this.lifting ? TUNING.serve.clearSeconds : motion.settleSeconds;
    this.travel = clamp01(this.travel + dt / seconds);
    const t = this.travel;
    const eased = this.lifting ? smooth(t) : pop(t);
    const dx = this.lifting ? -motion.arc * Math.sin(Math.PI * t) : 0;
    const dy = this.lifting ? -motion.lift * eased : motion.settleFrom * (1 - eased);
    const scale = this.scale * (this.lifting ? lerp(1, motion.liftScale, eased) : lerp(motion.settleScale, 1, eased));
    const alpha = this.lifting ? 1 - smooth((t - motion.fadeFrom) / (1 - motion.fadeFrom)) : clamp01(eased);
    this.bounce = Math.max(0, this.bounce - dt / motion.bounceSeconds);
    const squash = Math.sin(this.bounce * Math.PI * 2) * this.bounce * motion.bounce;
    this.bowl.setVisible(alpha > 0).setAlpha(alpha).setPosition(x + rx * dx, y + rx * dy)
      .setScale(scale * (1 + squash), scale * (1 - squash));
  }

  /** Keep the same pools and motion. Only a change of powder swaps their drawings. */
  private changeTea(roast: boolean): void {
    this.roasted = roast;
    this.tintedAt = -1;
    const key = roast ? 'brown-' : '';
    this.art.use(this.powder, key + 'powder');
    this.art.use(this.clumps, key + 'clumps');
    this.art.use(this.fine, key + 'fine');
    this.art.use(this.cream, key + 'cream');
    this.art.use(this.sheen, key + 'sheen');
    for (const ripple of this.ripples) this.art.use(ripple.image, key + 'ripple');
    for (const bubble of this.big) this.art.use(bubble.image, key + 'big');
    for (const bubble of this.small) this.art.use(bubble.image, key + 'small');
  }

  private reset(): void {
    if (this.flourishAge < 1 && this.flourishLevel === 5) this.glints(false);
    this.flourishLevel = -1;
    this.flourishAge = 1;
    this.lifting = false;
    this.glide = 1;
    this.crescent.setVisible(false);
    this.travel = this.bounce = 0;
    this.tea.setVisible(false);
    this.powder.setVisible(false);
    this.milkCat.update(0, 0);
    this.drawing.length = this.painted = 0;
    this.nutAge = Infinity;
    this.guide.setVisible(false);
    this.rope.setVisible(false);
    this.nut.setVisible(false);
    for (const image of [...this.dabs, ...this.cubes, this.scoop, this.curl, ...this.stripes, ...this.berries, ...this.blushes, ...this.bubbles, ...this.seeds.flatMap(({ whole, crumb }) => [whole, crumb]), ...Object.values(this.blends)]) image.setVisible(false);
    this.fizzing = 0;
    for (const ripple of this.ripples) {
      ripple.age = 1;
      ripple.image.setVisible(false);
    }
    for (const group of [this.big, this.small]) for (const bubble of group) bubble.offsetX = bubble.offsetY = 0;
    this.travelled = 0;
    this.wasWhisking = false;
    this.tintedAt = -1;
  }

  /** First the rim tells how much water is in, with a green part where it is just right. Then one turn is a finished matcha, and a second one in gold is silky foam. */
  private showRing({ phase, foam, oldFoam, foamStage, mix, water, band }: GameSnapshot, dt: number): void {
    const { ring, crown } = this;
    const pours = phase === 'pour' && !mix;
    const shows = mix?.what === 'apple' || pours || phase === 'whisk' || phase === 'milk';
    ring.setVisible(shows);
    const done = shows && !mix && foamStage >= TUNING.serve.done;
    this.crownAge = done ? this.crownAge + dt : 0;
    crown.setVisible(done).setScale(this.art.unit * pop(Math.min(1, this.crownAge * 3)));
    if (!shows) return void (this.ringAt = -1);
    // While something is worked in, the ring shows how far that is.
    const at = pours ? -1000 - Math.round(water * RIM.steps * 2) : mix ? -2 - Math.round(mix.progress * RIM.steps) : foamStage + Math.round(foam * RIM.steps);
    const mark = oldFoam === null ? -1 : Math.round(oldFoam * RIM.steps);
    if (at === this.ringAt && mark === this.markAt) return;
    this.markAt = mark;
    this.ringAt = at;
    const [, fine, silky] = TUNING.foam.stages;
    ring.clear();
    arc(ring, 1, RIM.width + 5, COLOUR.ink);
    arc(ring, 1, RIM.width, COLOUR.wallLight);
    if (pours) {
      const { fillLine, nearRange } = TUNING.pour;
      arc(ring, fillLine + nearRange, RIM.width, RIM.near, fillLine - nearRange);
      arc(ring, water, RIM.width, RIM.water);
      arc(ring, fillLine + band, RIM.width + 5, RIM.mark, fillLine - band);
      return arc(ring, fillLine + band - 0.006, RIM.width, RIM.right, fillLine - band + 0.006);
    }
    if (mix) return arc(ring, mix.progress, RIM.width, MIXES[mix.what]);
    const green = clamp01(foam / fine);
    const gold = clamp01((foam - fine) / (silky - fine));
    arc(ring, green, RIM.width, RIM.done);
    arc(ring, gold, RIM.width, RIM.silky);
    // Two pairs of raised stitches on either side of the crown once the gold lap closes.
    if (foamStage === 3) {
      for (let i = -2; i <= 2; i++) if (i) {
        const tick = i * 0.04;
        arc(ring, tick + 0.006, RIM.width + 5, COLOUR.ink, tick - 0.006);
        arc(ring, tick + 0.004, RIM.width + 2, COLOUR.paper, tick - 0.004);
      }
    }
    if (oldFoam === null || oldFoam >= silky) return;
    // On the second lap the old whisk can still be finishing its first.
    const tick = oldFoam < fine ? oldFoam / fine : (oldFoam - fine) / (silky - fine);
    const { tickGap, tickWidth, tickLength } = TUNING.whisk;
    if (tick < tickGap || tick > 1 - tickGap || Math.abs(tick - green) < tickGap || Math.abs(tick - gold) < tickGap) return;
    const angle = tick * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    const half = tickLength / 2;
    ring.lineStyle(tickWidth, COLOUR.paper).beginPath();
    ring.moveTo(x * (RIM.rx - half), RIM.y + y * (RIM.ry - half));
    ring.lineTo(x * (RIM.rx + half), RIM.y + y * (RIM.ry + half));
    ring.strokePath();
  }

  /** The nozzle and the drawing share bowl space, even when the tea sits low. */
  private showDrawing({ mix, chestnut, water, easyToppings }: GameSnapshot, dt: number): void {
    if (!chestnut && mix?.what !== 'chestnut') this.drawing.length = this.painted = 0;
    const wish = mix?.what === 'chestnut' ? drawingWish(this.scene.snapshot) : undefined;
    this.guide.setVisible(!!wish && !easyToppings);
    if (wish && !easyToppings && mix) {
      const { alpha, fade } = TUNING.applePeel.guide;
      // A tapped dot uses just one dab, far less than a third of the bag.
      const progress = wish === 'dots' ? Math.max(mix.progress, this.drawing.length / TUNING.mix.drawing.strokes) : mix.progress;
      if (wish !== this.wish) drawGuide(this.guide, wish);
      this.wish = wish;
      this.guide.setAlpha(alpha * (1 - smooth(progress / fade)));
    }
    this.rope.setVisible(this.drawing.length > 0 && !(easyToppings && wish));
    if (this.painted !== this.drawing.length) {
      // Many events can arrive together. Upload just once, and only on a stroke.
      const texture = this.rope.texture as Phaser.Textures.CanvasTexture;
      const { width } = motion.chestnut;
      texture.context.clearRect(-RX - width, -RY - width, texture.width * this.art.unit, texture.height * this.art.unit);
      drawRope(texture.context, this.drawing);
      texture.refresh();
      this.painted = this.drawing.length;
    }
    this.nut.setVisible(chestnut);
    if (!chestnut) return;
    this.nutAge += dt;
    const { drop, fall, bounce, settle } = motion.chestnut;
    const t = this.nutAge / fall;
    const up = t < 1 ? drop * (1 - t * t) : bounce * Math.sin(Math.PI * clamp01((this.nutAge - fall) / settle));
    const size = teaSize(water);
    this.nut.setPosition(46 * size, teaDepth(water) - 35 * size - up).setRotation(-0.25);
  }

  private dab(at: BowlPoint): void {
    const image = this.dabs[this.nextDab]!;
    this.nextDab = (this.nextDab + 1) % this.dabs.length;
    const size = teaSize(TUNING.pour.fillLine);
    const out = Math.max(1, Math.hypot(at.x, at.y) / (size * 0.9));
    image.setPosition((at.x / out / size) * RX, (at.y / out / size) * RY).setScale(this.art.unit * motion.dabSize).setAlpha(1).setVisible(true);
  }

  private melt(dt: number): void {
    const stay = Math.exp(-dt / motion.dabMelts);
    for (const dab of this.dabs) {
      if (!dab.visible) continue;
      dab.setPosition(dab.x * stay, dab.y * stay).setAlpha(dab.alpha - dt / (motion.dabMelts * 2.5));
      if (dab.alpha <= 0) dab.setVisible(false);
    }
  }

  /** Expand around the first touch. Its distance to the centre shrinks as the cap reaches the rim. */
  private showCap({ cheese, mix, fizz, water }: GameSnapshot, dt: number): void {
    const spreading = mix?.what === 'cheese';
    const progress = cheese && !fizz ? 1 : spreading ? mix.progress : 0;
    const { reach, seconds, rise, drift, turn, crystals } = motion.cheese;
    this.cap.setVisible(progress > 0);
    if (progress > 0) {
      const radius = Math.sqrt(progress);
      let x = 0, y = 0;
      if (spreading && mix.origin) {
        const size = teaSize(water);
        x = mix.origin.x / size;
        y = (mix.origin.y - teaDepth(water) / RY) / size;
        const pull = (1 - radius) * reach / Math.max(1, Math.hypot(x, y));
        x *= RX * pull;
        y *= RY * pull;
      }
      this.cap.setPosition(x, y).setScale(this.art.unit * radius);
    }
    if (this.snowAge >= seconds) return;
    this.snowAge = cheese && !fizz ? Math.min(seconds, this.snowAge + dt) : seconds;
    const t = this.snowAge / seconds;
    for (let i = 0; i < crystals.length; i++) {
      const sprite = this.crystals[i]!;
      const { x, y, scale } = crystals[i]!;
      const travel = CALM ? 0 : t;
      sprite.setVisible(t < 1).setPosition(x + Math.sign(x) * drift * travel, y - rise * travel)
        .setScale(scale * this.art.unit).setRotation(i ? turn * travel : 0).setAlpha(Math.sin(t * Math.PI));
    }
  }

  private showToppings({ ice, fizz, berries, honey, ube, sugar, sesame, lemon, cracked, mix }: GameSnapshot, dt: number): void {
    this.topAge = ice > 0 || fizz || berries > 0 || honey || ube || sugar || sesame || lemon || mix ? this.topAge + dt : 0;
    /** How much of it is in: some while it is worked in, and then all of it. */
    const share = (what: MixId, done: boolean) => (done ? 1 : mix?.what === what ? mix.progress : 0);
    const mash = share('berry', berries > 0);
    this.cubes.forEach((cube, i) => this.drop(cube, CUBES[i]!, i, ice, 40));
    this.berries.forEach((berry, i) => {
      this.drop(berry, BERRIES[i]!, i, mix?.what === 'berry' ? TUNING.berries.most : berries, 44);
      // Each squeeze makes them flatter, and the tea blushes around them.
      const flat = Math.max((berry.getData('flat') as number | undefined) ?? 0, 0);
      const now = berry.visible ? follow(flat, mash, motion.mashLag, dt) : 0;
      berry.setData('flat', now);
      if (berry.visible) berry.setScale(berry.scaleX * (1 + now * 0.12), berry.scaleY * (1 - now * 0.42));
      this.blushes[i]!.setVisible(now > 0.02).setScale(this.art.unit * now).setAlpha(0.85);
    });
    this.blend(this.blends.ube, share('ube', ube), dt);
    this.blend(this.blends.berry, mash, dt);
    this.blend(this.curl, share('honey', honey), dt);
    // One stripe after the other, from the far rim to the near one.
    const drawn = share('sugar', sugar) * STRIPES.length;
    this.stripes.forEach((stripe, i) => {
      const part = clamp01(drawn - i);
      stripe.setVisible(part > 0).setScale(this.art.unit, this.art.unit * Math.max(0.05, part)).setY(-(1 - part) * 40);
    });
    this.showSeeds(mix?.what === 'sesame', sesame, cracked, dt);
    this.blend(this.blends.sesame, share('sesame', sesame), dt);
    this.blend(this.blends.lemon, share('lemon', lemon), dt);
    this.showFizz(share('soda', fizz), fizz, dt);
    if (fizz && !this.scoop.visible) this.scoop.setVisible(true).setData('from', this.topAge);
    if (!fizz) this.scoop.setVisible(false);
    else this.scoop.setScale(this.art.unit * pop((this.topAge - (this.scoop.getData('from') as number)) * 3)).setY(-8 + Math.sin(this.clock * 2) * 1.5);
  }

  /** Whole seeds wait for the pestle, and jump apart when it comes by. A few crumbs stay on the finished tea. */
  private showSeeds(working: boolean, done: boolean, cracked: number, dt: number): void {
    this.seeds.forEach((seed, i) => {
      const broken = done || (cracked & (1 << i)) !== 0;
      const shows = working || done;
      seed.age = shows && broken ? seed.age + dt : 0;
      seed.whole.setVisible(working && !broken).setScale(this.art.unit * pop(this.topAge * 3));
      seed.crumb.setVisible(shows && broken).setScale(this.art.unit * (1 + 0.6 * Math.max(0, 1 - seed.age * 4)));
    });
  }

  /** Spreads from the middle as far as it is worked in. */
  private blend(image: Phaser.GameObjects.Image, share: number, dt: number): void {
    if (share <= 0) return void image.setVisible(false).setData('size', 0);
    const size = follow((image.getData('size') as number | undefined) ?? 0, share, motion.blendLag, dt);
    image.setVisible(true).setData('size', size).setScale(this.art.unit * Math.max(0.05, size)).setAlpha(clamp01(size * 3));
  }

  /** Bubbles rise faster and faster while the bottle is pumped, and calm down in the finished soda. */
  private showFizz(share: number, done: boolean, dt: number): void {
    this.fizzing = follow(this.fizzing, done ? 0.35 : share > 0 ? 0.35 + share * 0.65 : 0, motion.blendLag * 2, dt);
    this.bubbles.forEach((bubble, i) => {
      const t = (this.clock * (0.7 + (i % 5) * 0.16) + i * 0.37) % 1;
      const turn = i * 2.4;
      const out = Math.sqrt((i + 0.5) / BUBBLES) * 0.82;
      bubble.setVisible(i < this.fizzing * BUBBLES).setPosition(Math.cos(turn) * out * RX, Math.sin(turn) * out * RY - t * 9).setScale(this.art.unit * (0.5 + t * 0.9)).setAlpha(Math.min(1, t * 5, (1 - t) * 4));
    });
  }

  /** Something falls into the tea and floats there. `count` of its kind are in the bowl. */
  private drop(image: Phaser.GameObjects.Image, { x, y }: { readonly x: number; readonly y: number }, i: number, count: number, size: number): void {
    if (i >= count) return void image.setVisible(false);
    if (!image.visible) image.setVisible(true).setData('from', this.topAge);
    const t = Math.min(1, (this.topAge - (image.getData('from') as number)) * 3.5);
    const float = Math.sin(this.clock * 2.2 + i * 2) * 1.6;
    image.setPosition(x, y + float - (1 - t) * 90).setScale(fit(image, size, size * 0.95) * (t < 1 ? 1.15 : 1));
  }

  /** Where the whisk tip touches the tea. The tea is smaller and lower than the bowl's rim. */
  private placeTip(whisk: BowlPoint, water: number): void {
    const size = teaSize(water);
    const x = whisk.x / size;
    const y = (whisk.y * RY - teaDepth(water)) / (size * RY);
    const out = Math.hypot(x, y);
    const inside = Math.max(1, out / motion.rippleTipReach);
    this.tipInTea = out <= 1;
    this.tip.x = x / inside;
    this.tip.y = y / inside;
  }

  /** Ripples and dragged foam follow the whisk's own movement, so even slow strokes show. */
  private trackWhisk({ whisking, foam, strokeSpeed, whiskLevel }: GameSnapshot, dt: number): void {
    const whisk = this.tip;
    const moving = whisking && this.wasWhisking;
    const dx = moving ? whisk.x - this.lastX : 0;
    const dy = moving ? whisk.y - this.lastY : 0;
    this.lastX = whisk.x;
    this.lastY = whisk.y;

    const spacing = motion.rippleEvery - whiskLevel * motion.closerPerLevel;
    if (whisking && !this.wasWhisking) this.travelled = spacing;
    this.wasWhisking = whisking;
    this.travelled += Math.hypot(dx, dy) / 2;
    if (this.tipInTea && this.travelled >= spacing) {
      this.travelled %= spacing;
      this.startRipple(whisk.x, whisk.y, clamp01(strokeSpeed / TUNING.stroke.goodFrom));
    }

    this.moveBubbles(this.big, BIG, LOOK.bigBubbles, foam, whisk, dx, dy, dt, whiskLevel);
    this.moveBubbles(this.small, SMALL, LOOK.smallBubbles, foam, whisk, dx, dy, dt, whiskLevel);
  }

  private moveBubbles(
    bubbles: Bubble[],
    drawn: number,
    look: BubbleLook,
    foam: number,
    whisk: BowlPoint,
    dx: number,
    dy: number,
    dt: number,
    level: number,
  ): void {
    const { drag, settle } = motion;
    const dragReach = motion.dragReach + level * motion.reachPerLevel;
    const share = along(look.share, foam);
    const alpha = along(look.alpha, foam);
    const radius = along(look.size, foam) * (drawn === SMALL ? 1 - level * motion.finerPerLevel : 1);
    const scale = (radius / drawn) * this.art.unit;
    const calm = Math.exp(-dt / settle);
    for (const bubble of bubbles) {
      const shown = alpha > 0 ? clamp01((share - bubble.turn) / LOOK.bubblePop) : 0;
      bubble.image.setVisible(shown > 0);
      if (shown === 0) continue;
      let x = bubble.homeX + bubble.offsetX;
      let y = bubble.homeY + bubble.offsetY;
      const away = Math.hypot(x - whisk.x, y - whisk.y);
      const pull = away < dragReach ? drag * (1 - away / dragReach) : 0;
      bubble.offsetX = (bubble.offsetX + dx * pull) * calm;
      bubble.offsetY = (bubble.offsetY + dy * pull) * calm;
      x = bubble.homeX + bubble.offsetX;
      y = bubble.homeY + bubble.offsetY;
      const inside = Math.max(1, Math.hypot(x, y));
      // Bigger bubbles keep farther in, so none sits on the bowl wall.
      const margin = radius * bubble.size;
      bubble.image.setPosition((x / inside) * (RX - margin), (y / inside) * (RY - margin));
      bubble.image.setScale(scale * bubble.size * pop(shown)).setAlpha(alpha);
    }
  }

  /** Borrow the same images after their normal update. The next frame puts each
   * bubble back in its usual place. Only the first reversal signs the bowl. */
  private firstWake(level: number, dt: number): void {
    const { seconds, open, fade, twins, fan, curl, arcs, glints, bead } = flourish;
    const age = this.flourishAge = clamp01(this.flourishAge + dt / seconds);
    const spread = CALM ? 1 : smooth(age / open);
    const alpha = clamp01((1 - age) / fade);
    if (level === 1) {
      for (let i = 0; i < twins.length; i++) {
        const ripple = this.ripples[i]!;
        ripple.age = 1;
        ripple.image.setPosition(this.flourishX, this.flourishY).setVisible(age < 1)
          .setAlpha(alpha).setScale(this.art.unit * twins[i]! * lerp(motion.rippleStart, 1, spread));
      }
    } else if (level === 2) {
      for (let i = 0; i < fan.count; i++) {
        const angle = (i / (fan.count - 1) - 0.5) * fan.spread;
        this.bead(i, Math.sin(angle) * fan.width * spread, -Math.cos(angle) * fan.height * spread, alpha, fan.size);
      }
    } else if (level === 3) {
      const spring = CALM ? 1 : pop(age / open);
      for (let i = 0; i < curl.count; i++) {
        const t = i / (curl.count - 1);
        const angle = t * curl.turns * Math.PI * 2;
        const radius = lerp(1, curl.inner, t) * spring;
        this.bead(i, Math.cos(angle) * radius * curl.width, Math.sin(angle) * radius * curl.height, alpha, bead);
      }
    } else if (level === 5) {
      if (age === 1) this.glints(false);
      for (let i = 0; i < glints.count; i++) {
        const offset = i - (glints.count - 1) / 2;
        const x = offset * glints.gap + (spread - 1) * glints.travel;
        const y = -offset * glints.rise;
        const size = glints.long * spread;
        this.bead(i * 2, x, y, alpha, size, glints.short);
        this.bead(i * 2 + 1, x, y, alpha, glints.short, size);
      }
    } else {
      // Master's two open arcs meet in a point. Shade closes the other end too.
      for (let i = 0; i <= arcs.steps; i++) {
        const t = i / arcs.steps * spread;
        const x = (2 * t - 1) * arcs.width * (this.flourishX < 0 ? -1 : 1);
        const y = level === 4 ? 0 : -x * arcs.slope;
        const bow = arcs.height * (level === 4 ? Math.cos(t * Math.PI / 2) : Math.sin(t * Math.PI));
        this.bead(i * 2, x, y - bow, alpha, bead);
        this.bead(i * 2 + 1, x, y + bow, alpha, bead);
      }
    }
  }

  /** The Golden whisk borrows the smooth cream texture for its crossed highlights. */
  private glints(on: boolean): void {
    for (let i = 0; i < flourish.glints.count * 2; i++) this.art.use(this.small[i]!.image, on ? 'dab' : this.roasted ? 'brown-small' : 'small');
  }

  private bead(i: number, x: number, y: number, alpha: number, width: number, height = width): void {
    const image = this.small[i]!.image;
    image.setVisible(alpha > 0).setPosition(this.flourishX + x, this.flourishY + y)
      .setScale(this.art.unit * width, this.art.unit * height).setAlpha(alpha);
  }

  private startRipple(x: number, y: number, strength: number): void {
    const ripple = this.ripples[this.nextRipple]!;
    this.nextRipple = (this.nextRipple + 1) % motion.rippleCount;
    ripple.age = 0;
    ripple.strength = lerp(TUNING.bowl.rippleFaintest, 1, strength);
    // Near the rim there is less room to spread.
    ripple.reach = lerp(motion.rippleReach[0], motion.rippleReach[1],
      clamp01((1 - Math.hypot(x, y)) * motion.rippleSpread));
    ripple.image.setPosition(x * RX, y * RY).setVisible(true);
  }

  private moveRipples(dt: number): void {
    for (const ripple of this.ripples) {
      if (ripple.age >= 1) continue;
      ripple.age = Math.min(1, ripple.age + dt / TUNING.bowl.rippleLife);
      const spread = CALM ? 1 : lerp(motion.rippleStart, 1, smooth(ripple.age));
      ripple.image.setScale(this.art.unit * ripple.reach * spread);
      ripple.image.setAlpha((1 - ripple.age) * ripple.strength * (this.flourishAge < 1 ? flourish.wakeAlpha : 1));
      if (ripple.age >= 1) ripple.image.setVisible(false);
    }
  }
}

/** Part of the bowl's rim, from the back middle once around, clockwise. */
/** A part of the rim, clockwise from the top: `from` one share of it to another. */
function arc(pen: Phaser.GameObjects.Graphics, share: number, width: number, colour: number, from = 0): void {
  if (share <= from) return;
  const steps = Math.max(2, Math.round(RIM.steps * (share - from)));
  pen.lineStyle(width, colour).beginPath();
  for (let i = 0; i <= steps; i++) {
    const turn = -Math.PI / 2 + (from + (i / steps) * (share - from)) * Math.PI * 2;
    const x = Math.cos(turn) * RIM.rx;
    const y = RIM.y + Math.sin(turn) * RIM.ry;
    if (i === 0) pen.moveTo(x, y);
    else pen.lineTo(x, y);
  }
  if (share - from >= 1) pen.closePath();
  pen.strokePath();
}

/** Spreads bubbles evenly over the tea, then lets them appear in a mixed order. */
function makeBubbles(art: ArtSheet, name: string, count: number, seed: number): Bubble[] {
  const random = seeded(seed);
  const bubbles: Bubble[] = [];
  for (let i = 0; i < count; i++) {
    const out = Math.sqrt((i + 0.5) / count) * LOOK.bubbleSpread;
    const turn = i * 2.399963 + random() * 0.5;
    bubbles.push({
      image: art.image(name).setVisible(false),
      homeX: Math.cos(turn) * out,
      homeY: Math.sin(turn) * out,
      size: lerp(LOOK.bubbleSizes[0], LOOK.bubbleSizes[1], random()),
      turn: random() * (1 - LOOK.bubblePop),
      offsetX: 0,
      offsetY: 0,
    });
  }
  return bubbles.sort((a, b) => a.homeY - b.homeY);
}

// The widest step is on the outer turn of the assisted spiral. A longer gap means a lifted paw.
const { way, dabs, turns, reach } = TUNING.mix.chestnut;
const STEP = Math.max(way, reach * Math.hypot(1, Math.PI * 2 * turns)) / dabs;

/** Stroke each colour end to end, with round joins even on a sharp turn. */
export function drawRope(pen: Pen, points: readonly BowlPoint[]): void {
  const { width } = motion.chestnut;
  ropeLayer(pen, points, '#975c3a', width, 1.5);
  ropeLayer(pen, points, '#cda271', width, 0);
  ropeLayer(pen, points, '#e6c79c', width * 0.27, -width * 0.29);
}

function ropeLayer(pen: Pen, points: readonly BowlPoint[], ink: string, width: number, dy: number): void {
  pen.beginPath();
  let last: BowlPoint | undefined;
  for (const at of points) {
    const x = at.x * RX;
    const y = at.y * RY + dy;
    if (!last || Math.hypot(at.x - last.x, at.y - last.y) > STEP) pen.moveTo(x, y);
    pen.lineTo(x, y);
    last = at;
  }
  finish(pen, null, ink, width);
}

/** A round scoop of vanilla ice cream. */
function drawScoop(pen: Pen): void {
  ellipse(pen, 0, 10, 36, 19);
  finish(pen, '#fff3d2', INK, 2.6);
  ellipse(pen, 0, -4, 28, 26);
  finish(pen, '#fff8e2', INK, 2.6);
  ellipse(pen, 0, 12, 33, 14);
  finish(pen, '#fff8e2', null);
  ellipse(pen, -9, -14, 7, 5, -0.4);
  finish(pen, '#ffffff', null);
}

/** Fine enough that the runs of glaze look round. */

/** A thick, soft line of syrup. */
function drawStripe(pen: Pen): void {
  for (const [colour, width] of [['#6b3d22', 11], ['#96592f', 7.5], ['#c98a52', 2]] as const) {
    pen.beginPath();
    for (let i = 0; i <= 24; i++) pen.lineTo(Math.sin(i * 0.62) * 4, -41 + (i / 24) * 82);
    finish(pen, null, colour, width);
  }
}

function drawPowder(pen: Pen, paint: TeaPaint): void {
  pen.beginPath();
  pen.moveTo(-44, 12);
  pen.bezierCurveTo(-30, 2, -18, -22, 2, -22);
  pen.bezierCurveTo(20, -20, 30, 2, 46, 11);
  pen.bezierCurveTo(36, 27, -34, 28, -44, 12);
  finish(pen, paint.powder, paint.shade, 2.2);
  const random = seeded(5);
  for (let i = 0; i < 26; i++) {
    const x = (random() - 0.5) * 60;
    ellipse(pen, x, 4 + random() * 14 - (30 - Math.abs(x)) * 0.3, 1.6, 1.2);
    finish(pen, i % 2 ? paint.shade : paint.foam, null);
  }
}

/** Flat white takes the exact palette tint as the tea changes. */
function drawSurface(pen: Pen): void {
  ellipse(pen, 0, 0, RX, RY);
  finish(pen, '#ffffff', null);
}

function drawClumps(pen: Pen, paint: TeaPaint): void {
  const random = seeded(9);
  for (let i = 0; i < 42; i++) {
    const out = Math.sqrt(random()) * 0.88;
    const turn = random() * Math.PI * 2;
    ellipse(pen, Math.cos(turn) * out * RX, Math.sin(turn) * out * RY, 1.5 + random() * 3.5, 1.2 + random() * 2, turn);
    finish(pen, i % 3 ? paint.shade : paint.powder, null);
  }
}

function drawRipple(pen: Pen, paint: TeaPaint): void {
  ellipse(pen, 0, 0, 31, 20.5);
  finish(pen, null, paint.light, 3);
  ellipse(pen, 0, 0.8, 27, 17.5);
  finish(pen, null, paint.powder, 1.8);
}

function drawBubble(pen: Pen, radius: number, outline: number, paint: TeaPaint): void {
  ellipse(pen, 0, 0, radius, radius * 0.88);
  pen.globalAlpha = 0.78;
  finish(pen, paint.foam, paint.shade, outline);
  pen.globalAlpha = 1;
  ellipse(pen, -radius * 0.32, -radius * 0.34, radius * 0.24, radius * 0.17, -0.6);
  finish(pen, paint.light, null);
}

function drawFineFoam(pen: Pen, paint: TeaPaint): void {
  ellipse(pen, 0, 0, RX * 0.95, RY * 0.95);
  pen.globalAlpha = 0.38;
  finish(pen, paint.foam, null);
  pen.globalAlpha = 0.7;
  const random = seeded(31);
  for (let i = 0; i < 900; i++) {
    const out = Math.sqrt(random()) * 0.94;
    const turn = random() * Math.PI * 2;
    const r = 0.7 + random() * 1.5;
    ellipse(pen, Math.cos(turn) * out * RX, Math.sin(turn) * out * RY, r, r * 0.85);
    finish(pen, i % 3 ? paint.light : paint.powder, null);
  }
}

/** Silky foam: one smooth, creamy surface with a soft edge. */
function drawCream(pen: Pen, paint: TeaPaint): void {
  ellipse(pen, 0, 0, RX * 0.94, RY * 0.94);
  finish(pen, paint.foam, null);
}

/** A single curved ribbon, leaving the centre clear for the whisk. */
function drawSheen(pen: Pen, paint: TeaPaint): void {
  pen.beginPath();
  pen.moveTo(45, -27);
  pen.bezierCurveTo(-44, -70, -114, 19, -8, 30);
  pen.bezierCurveTo(-66, 13, -41, -44, 45, -27);
  finish(pen, paint.light, null);
  ellipse(pen, 59, -21, 5, 3, 0.42);
  finish(pen, paint.light, null);
}
