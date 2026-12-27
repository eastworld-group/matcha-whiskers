import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout, teaDepth, teaSize } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, GameEvents, GameSnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { along, clamp01, lerp, mixColour, pop, seeded, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

const RX = BOWL_UNITS;
const RY = BOWL_UNITS * BOWL_TILT;
const RIPPLES = 12;
/** Farthest from the middle of the tea that ripples start, as a share of its size. */
const TIP_REACH = 0.92;

type Stops = readonly (readonly [foam: number, value: number])[];
type BubbleLook = { readonly share: Stops; readonly size: Stops; readonly alpha: Stops };

const LOOK = TUNING.foamLook;
/** Radius each bubble picture is drawn at. */
const BIG = 16;
const SMALL = 6.5;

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
  private readonly tea: Phaser.GameObjects.Container;
  private readonly surface: Phaser.GameObjects.Image;
  private readonly powder: Phaser.GameObjects.Image;
  private readonly clumps: Phaser.GameObjects.Image;
  private readonly fine: Phaser.GameObjects.Image;
  private readonly cream: Phaser.GameObjects.Image;
  private readonly sheen: Phaser.GameObjects.Image;
  private readonly big: Bubble[];
  private readonly small: Bubble[];
  private readonly ripples: Ripple[] = [];
  private readonly offs: (() => void)[];

  private scale = 1;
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
  /** Counts down from 1 for a little squash of the whole bowl. */
  private bounce = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('bowl', { left: -120, top: -92, right: 120, bottom: 110 }, drawBowl);
    art.add('powder', box(52, 30), drawPowder);
    art.add('surface', box(RX + 2, RY + 2), drawSurface);
    art.add('clumps', box(RX, RY), drawClumps);
    art.add('ripple', box(34, 24), drawRipple);
    art.add('big', box(18), (pen) => drawBubble(pen, BIG, 1.6));
    art.add('small', box(8), (pen) => drawBubble(pen, SMALL, 1));
    art.add('fine', box(RX, RY), drawFineFoam);
    art.add('cream', box(RX, RY), drawCream);
    art.add('sheen', box(RX, RY), drawSheen);

    this.powder = art.image('powder').setPosition(0, 20);
    this.surface = art.image('surface');
    this.clumps = art.image('clumps');
    this.fine = art.image('fine');
    this.cream = art.image('cream');
    this.sheen = art.image('sheen');
    for (let i = 0; i < RIPPLES; i++) {
      this.ripples.push({ image: art.image('ripple').setVisible(false), age: 1, reach: 0, strength: 0 });
    }
    this.big = makeBubbles(art, 'big', 46, 11);
    this.small = makeBubbles(art, 'small', 170, 23);
    this.tea = scene.add.container(0, 0, [
      this.surface,
      this.clumps,
      this.fine,
      ...this.big.map((b) => b.image),
      ...this.small.map((b) => b.image),
      this.cream,
      this.sheen,
      ...this.ripples.map((r) => r.image),
    ]);
    this.bowl = scene.add.container(0, 0, [art.image('bowl'), this.powder, this.tea]).setDepth(DEPTH.bowl);

    const bounce = () => (this.bounce = 1);
    this.offs = [
      bus.on('sift', bounce),
      bus.on('served', bounce),
      bus.on('foamStage', bounce),
      bus.on('replay', () => this.reset()),
    ];
  }

  layout({ bowl, density }: Layout): void {
    this.scale = bowl.rx / BOWL_UNITS;
    this.art.paint(this.scale * density);
    this.bowl.setPosition(bowl.x, bowl.y);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const { powder, water, foam } = snapshot;

    this.bounce = Math.max(0, this.bounce - dt / TUNING.bowl.bounceSeconds);
    const squash = Math.sin(this.bounce * Math.PI * 2) * this.bounce * TUNING.bowl.bounce;
    this.bowl.setScale(this.scale * (1 + squash), this.scale * (1 - squash));

    const unit = this.art.unit;
    this.powder.setVisible(powder > 0 && water < 0.5);
    this.powder.setScale(unit * (0.45 + 0.55 * powder)).setAlpha(1 - water * 2);

    this.tea.setVisible(water > 0);
    if (water <= 0) return;
    this.tea.setScale(teaSize(water)).setPosition(0, teaDepth(water));

    this.clumps.setAlpha(1 - clamp01(foam / TUNING.foam.stages[0]));
    this.fine.setAlpha(along(LOOK.froth, foam));
    this.cream.setAlpha(along(LOOK.cream, foam));
    this.sheen.setAlpha(along(LOOK.sheen, foam));
    if (Math.abs(foam - this.tintedAt) > 0.002) this.tintTea(foam);

    this.placeTip(snapshot.whisk, water);
    this.trackWhisk(snapshot, dt);
    this.moveRipples(dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.bowl.destroy();
    this.art.destroy();
  }

  private reset(): void {
    for (const ripple of this.ripples) {
      ripple.age = 1;
      ripple.image.setVisible(false);
    }
    for (const group of [this.big, this.small]) for (const bubble of group) bubble.offsetX = bubble.offsetY = 0;
    this.travelled = 0;
    this.wasWhisking = false;
    this.tintedAt = -1;
  }

  private tintTea(foam: number): void {
    const [bubbly, fine, silky] = TUNING.foam.stages;
    this.tintedAt = foam;
    const colour =
      foam < bubbly
        ? mixColour(COLOUR.teaFlat, COLOUR.teaBubbly, foam / bubbly)
        : foam < fine
          ? mixColour(COLOUR.teaBubbly, COLOUR.teaFine, (foam - bubbly) / (fine - bubbly))
          : mixColour(COLOUR.teaFine, COLOUR.teaSilky, clamp01((foam - fine) / (silky - fine)));
    this.surface.setTint(colour);
  }

  /** Where the whisk tip touches the tea. The tea is smaller and lower than the bowl's rim. */
  private placeTip(whisk: BowlPoint, water: number): void {
    const size = teaSize(water);
    const x = whisk.x / size;
    const y = (whisk.y * RY - teaDepth(water)) / (size * RY);
    const out = Math.hypot(x, y);
    const inside = Math.max(1, out / TIP_REACH);
    this.tipInTea = out <= 1;
    this.tip.x = x / inside;
    this.tip.y = y / inside;
  }

  /** Ripples and dragged foam follow the whisk's own movement, so even slow strokes show. */
  private trackWhisk({ whisking, foam, strokeSpeed }: GameSnapshot, dt: number): void {
    const whisk = this.tip;
    const moving = whisking && this.wasWhisking;
    const dx = moving ? whisk.x - this.lastX : 0;
    const dy = moving ? whisk.y - this.lastY : 0;
    this.lastX = whisk.x;
    this.lastY = whisk.y;

    if (whisking && !this.wasWhisking) this.travelled = TUNING.bowl.rippleEvery;
    this.wasWhisking = whisking;
    this.travelled += Math.hypot(dx, dy) / 2;
    if (this.tipInTea && this.travelled >= TUNING.bowl.rippleEvery) {
      this.travelled = 0;
      this.startRipple(whisk.x, whisk.y, clamp01(strokeSpeed / TUNING.stroke.goodFrom));
    }

    this.moveBubbles(this.big, BIG, LOOK.bigBubbles, foam, whisk, dx, dy, dt);
    this.moveBubbles(this.small, SMALL, LOOK.smallBubbles, foam, whisk, dx, dy, dt);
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
  ): void {
    const { drag, dragReach, settle } = TUNING.bowl;
    const share = along(look.share, foam);
    const alpha = along(look.alpha, foam);
    const radius = along(look.size, foam);
    const scale = (radius / drawn) * this.art.unit;
    const calm = Math.exp(-dt / settle);
    for (const bubble of bubbles) {
      const shown = alpha > 0 ? clamp01((share - bubble.turn) / 0.06) : 0;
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

  private startRipple(x: number, y: number, strength: number): void {
    const ripple = this.ripples[this.nextRipple]!;
    this.nextRipple = (this.nextRipple + 1) % RIPPLES;
    ripple.age = 0;
    ripple.strength = lerp(TUNING.bowl.rippleFaintest, 1, strength);
    // Near the rim there is less room to spread.
    ripple.reach = lerp(0.45, 1.25, clamp01((1 - Math.hypot(x, y)) * 1.8));
    ripple.image.setPosition(x * RX, y * RY).setVisible(true);
  }

  private moveRipples(dt: number): void {
    for (const ripple of this.ripples) {
      if (ripple.age >= 1) continue;
      ripple.age = Math.min(1, ripple.age + dt / TUNING.bowl.rippleLife);
      ripple.image.setScale(this.art.unit * ripple.reach * lerp(0.3, 1, smooth(ripple.age)));
      ripple.image.setAlpha((1 - ripple.age) * ripple.strength);
      if (ripple.age >= 1) ripple.image.setVisible(false);
    }
  }
}

/** Spreads bubbles evenly over the tea, then lets them appear in a mixed order. */
function makeBubbles(art: ArtSheet, name: string, count: number, seed: number): Bubble[] {
  const random = seeded(seed);
  const bubbles: Bubble[] = [];
  for (let i = 0; i < count; i++) {
    const out = Math.sqrt((i + 0.5) / count) * 0.96;
    const turn = i * 2.399963 + random() * 0.5;
    bubbles.push({
      image: art.image(name).setVisible(false),
      homeX: Math.cos(turn) * out,
      homeY: Math.sin(turn) * out,
      size: 0.65 + random() * 0.7,
      turn: random() * 0.94,
      offsetX: 0,
      offsetY: 0,
    });
  }
  return bubbles.sort((a, b) => a.homeY - b.homeY);
}

function drawBowl(pen: Pen): void {
  ellipse(pen, 4, 97, 92, 11);
  finish(pen, 'rgba(107, 79, 58, 0.2)', null);
  const side = () => {
    pen.beginPath();
    pen.moveTo(-114, -8);
    pen.bezierCurveTo(-112, 48, -78, 80, -46, 88);
    pen.lineTo(-43, 98);
    pen.quadraticCurveTo(0, 106, 43, 98);
    pen.lineTo(46, 88);
    pen.bezierCurveTo(78, 80, 112, 48, 114, -8);
    pen.closePath();
  };
  side();
  finish(pen, PAINT.clay, null);
  pen.save();
  side();
  pen.clip();
  ellipse(pen, 66, 60, 60, 80, 0.4);
  finish(pen, PAINT.clayDark, null);
  // Cream glaze running down from the rim.
  pen.beginPath();
  pen.moveTo(-120, -10);
  pen.lineTo(-114, 16);
  pen.bezierCurveTo(-96, 52, -88, 60, -74, 56);
  pen.bezierCurveTo(-60, 52, -58, 78, -40, 78);
  pen.bezierCurveTo(-20, 78, -22, 70, 0, 72);
  pen.bezierCurveTo(24, 74, 26, 88, 42, 80);
  pen.bezierCurveTo(60, 70, 62, 56, 80, 52);
  pen.bezierCurveTo(100, 46, 108, 26, 120, -10);
  finish(pen, PAINT.glaze, PAINT.glazeShade, 2);
  pen.restore();
  side();
  finish(pen, null, INK, 3);
  ellipse(pen, 0, -8, 114, 79);
  finish(pen, PAINT.glaze, INK, 3);
  const inside = pen.createLinearGradient(0, -82, 0, 60);
  inside.addColorStop(0, '#cdb88f');
  inside.addColorStop(1, '#eadcbc');
  ellipse(pen, 0, -8, 107, 73);
  pen.fillStyle = inside;
  pen.fill();
  finish(pen, null, INK, 1.8);
  // Fill line on the far wall, where a surface at that level will touch it.
  const level = TUNING.pour.fillLine;
  const size = teaSize(level);
  pen.beginPath();
  pen.ellipse(0, teaDepth(level), RX * size, RY * size, 0, Math.PI * 1.2, Math.PI * 1.8);
  pen.setLineDash([7, 7]);
  finish(pen, null, PAINT.matchaDark, 3);
  pen.setLineDash([]);
}

function drawPowder(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(-44, 12);
  pen.bezierCurveTo(-30, 2, -18, -22, 2, -22);
  pen.bezierCurveTo(20, -20, 30, 2, 46, 11);
  pen.bezierCurveTo(36, 27, -34, 28, -44, 12);
  finish(pen, PAINT.matcha, PAINT.matchaDark, 2.2);
  const random = seeded(5);
  for (let i = 0; i < 26; i++) {
    const x = (random() - 0.5) * 60;
    ellipse(pen, x, 4 + random() * 14 - (30 - Math.abs(x)) * 0.3, 1.6, 1.2);
    finish(pen, i % 2 ? PAINT.matchaDark : '#b7ca7c', null);
  }
}

/** Drawn in near-white and tinted, so the tea colour can change smoothly. */
function drawSurface(pen: Pen): void {
  const light = pen.createRadialGradient(-20, -18, 10, 0, 0, RX);
  light.addColorStop(0, '#ffffff');
  light.addColorStop(0.75, '#f2f2ec');
  light.addColorStop(1, '#cfccbe');
  ellipse(pen, 0, 0, RX, RY);
  pen.fillStyle = light;
  pen.fill();
  finish(pen, null, '#8d8672', 1.8);
}

function drawClumps(pen: Pen): void {
  const random = seeded(9);
  for (let i = 0; i < 42; i++) {
    const out = Math.sqrt(random()) * 0.88;
    const turn = random() * Math.PI * 2;
    ellipse(pen, Math.cos(turn) * out * RX, Math.sin(turn) * out * RY, 1.5 + random() * 3.5, 1.2 + random() * 2, turn);
    finish(pen, i % 3 ? PAINT.matchaDark : PAINT.matcha, null);
  }
}

function drawRipple(pen: Pen): void {
  ellipse(pen, 0, 0, 31, 20.5);
  finish(pen, null, 'rgba(255, 253, 236, 0.85)', 3);
  ellipse(pen, 0, 0.8, 27, 17.5);
  finish(pen, null, 'rgba(107, 122, 62, 0.35)', 1.8);
}

function drawBubble(pen: Pen, radius: number, outline: number): void {
  ellipse(pen, 0, 0, radius, radius * 0.88);
  finish(pen, 'rgba(232, 239, 200, 0.72)', 'rgba(112, 128, 70, 0.75)', outline);
  ellipse(pen, -radius * 0.32, -radius * 0.34, radius * 0.24, radius * 0.17, -0.6);
  finish(pen, 'rgba(255, 255, 246, 0.95)', null);
}

function drawFineFoam(pen: Pen): void {
  ellipse(pen, 0, 0, RX * 0.95, RY * 0.95);
  finish(pen, 'rgba(203, 216, 154, 0.55)', null);
  const random = seeded(31);
  for (let i = 0; i < 900; i++) {
    const out = Math.sqrt(random()) * 0.94;
    const turn = random() * Math.PI * 2;
    const r = 0.7 + random() * 1.5;
    ellipse(pen, Math.cos(turn) * out * RX, Math.sin(turn) * out * RY, r, r * 0.85);
    finish(pen, i % 3 ? 'rgba(236, 242, 209, 0.9)' : 'rgba(142, 160, 92, 0.45)', null);
  }
}

/** Silky foam: one smooth, creamy surface with a soft edge. */
function drawCream(pen: Pen): void {
  const foam = pen.createRadialGradient(-18, -14, 8, 0, 0, RX * 0.97);
  foam.addColorStop(0, 'rgba(236, 241, 209, 1)');
  foam.addColorStop(0.7, 'rgba(219, 228, 180, 1)');
  foam.addColorStop(0.94, 'rgba(204, 216, 158, 0.95)');
  foam.addColorStop(1, 'rgba(204, 216, 158, 0)');
  pen.save();
  pen.scale(1, BOWL_TILT);
  ellipse(pen, 0, 0, RX * 0.97, RX * 0.97);
  pen.fillStyle = foam;
  pen.fill();
  pen.restore();
}

function drawSheen(pen: Pen): void {
  pen.beginPath();
  pen.ellipse(0, 0, RX * 0.8, RY * 0.78, 0, Math.PI * 1.08, Math.PI * 1.42);
  finish(pen, null, 'rgba(255, 255, 248, 0.6)', 7);
  pen.beginPath();
  pen.ellipse(0, 0, RX * 0.8, RY * 0.78, 0, Math.PI * 1.47, Math.PI * 1.52);
  finish(pen, null, 'rgba(255, 255, 248, 0.6)', 7);
}
