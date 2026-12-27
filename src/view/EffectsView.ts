import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, GameEvents, GameSnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { clamp01, lerp, pop } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

const FONT = '"Chalkboard SE", "Comic Sans MS", "Segoe Print", casual, sans-serif';
const WORDS = ['swish', 'fwip', 'plip'] as const;
type Word = (typeof WORDS)[number];

/** One reusable flying picture. Distances in drawing units, times in seconds. */
interface Bit {
  readonly image: Phaser.GameObjects.Image;
  age: number;
  life: number;
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  gravity: number;
  from: number;
  to: number;
  /** Bits with a pop jump in, others grow evenly. */
  popping: boolean;
}

/** Puffs, splashes, sound words, sparkles, hearts and paw prints. Everything comes from pools. */
export class EffectsView implements View {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly bits: Bit[] = [];
  private readonly pools = new Map<string, { bits: Bit[]; next: number }>();
  private readonly paws: Phaser.GameObjects.Image[] = [];
  private readonly offs: (() => void)[];

  private wordWait = 0;
  private pawCount = 0;
  private pawClock = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    this.space = scene.add.container(0, 0).setDepth(DEPTH.effects);
    art.add('paw', box(22), drawPawPrint);
    art.add('puff', box(26), drawPuff);
    art.add('drop', box(8, 10), drawDrop);
    art.add('sparkle', box(12), drawSparkle);
    art.add('heart', box(14), drawHeart);
    for (const word of WORDS) art.add(word, box(46, 20), (pen) => drawWord(pen, word));
    for (let i = 0; i < 3; i++) this.paws.push(art.image('paw').setVisible(false));
    this.space.add(this.paws);
    this.fill('puff', 18);
    this.fill('drop', 24);
    this.fill('sparkle', TUNING.effects.silkySparkles);
    this.fill('heart', TUNING.effects.servedHearts);
    for (const word of WORDS) this.fill(word, 2);

    this.offs = [
      bus.on('sift', () => this.puff()),
      bus.on('pourEnd', ({ nearLine }) => nearLine && this.sparkle(4)),
      bus.on('stroke', ({ at, speed, quality }) => {
        if (quality !== 'good' || Math.random() > TUNING.effects.wordChance) return;
        this.say(speed > TUNING.effects.fwipAbove ? 'fwip' : 'swish', at);
      }),
      bus.on('splash', ({ at, strength }) => this.splash(at, strength)),
      bus.on('foamStage', ({ stage }) => stage === 3 && this.sparkle(TUNING.effects.silkySparkles)),
      bus.on('served', ({ paws }) => this.thank(paws)),
      bus.on('replay', () => this.clear()),
    ];
  }

  layout({ bowl, density }: Layout): void {
    const scale = bowl.rx / BOWL_UNITS;
    this.art.paint(scale * density);
    this.space.setPosition(bowl.x, bowl.y).setScale(scale);
  }

  update(_snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.wordWait = Math.max(0, this.wordWait - dt);
    for (const bit of this.bits) if (bit.age < bit.life) this.moveBit(bit, dt);
    if (this.pawCount > 0) this.stampPaws(dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.space.destroy();
    this.art.destroy();
  }

  private fill(name: string, count: number): void {
    const bits: Bit[] = [];
    for (let i = 0; i < count; i++) {
      const image = this.art.image(name).setVisible(false);
      this.space.add(image);
      bits.push({
        image, age: 0, life: 0, x: 0, y: 0, speedX: 0, speedY: 0, gravity: 0, from: 1, to: 1, popping: false,
      });
    }
    this.pools.set(name, { bits, next: 0 });
    this.bits.push(...bits);
  }

  /** Takes the oldest picture from a pool and starts it. A negative age waits before showing. */
  private launch(name: string, x: number, y: number, life: number, delay = 0): Bit {
    const pool = this.pools.get(name)!;
    const bit = pool.bits[pool.next]!;
    pool.next = (pool.next + 1) % pool.bits.length;
    bit.age = -delay;
    bit.life = life;
    bit.x = x;
    bit.y = y;
    bit.speedX = bit.speedY = bit.gravity = 0;
    bit.from = bit.to = 1;
    bit.popping = false;
    bit.image.setVisible(false).setRotation(0);
    return bit;
  }

  private moveBit(bit: Bit, dt: number): void {
    bit.age += dt;
    if (bit.age < 0) return;
    const t = clamp01(bit.age / bit.life);
    bit.speedY += bit.gravity * dt;
    bit.x += bit.speedX * dt;
    bit.y += bit.speedY * dt;
    const size = bit.popping ? bit.to * pop(t * 4) : lerp(bit.from, bit.to, t);
    bit.image
      .setVisible(t < 1)
      .setPosition(bit.x, bit.y)
      .setScale(size * this.art.unit)
      .setAlpha(t < 0.6 ? 1 : (1 - t) / 0.4);
  }

  private puff(): void {
    for (let i = 0; i < TUNING.effects.puffsPerSift; i++) {
      const bit = this.launch('puff', spread(56), -40 + spread(26), 0.55 + Math.random() * 0.3);
      bit.speedX = bit.x * 0.7;
      bit.speedY = 34 - Math.random() * 46;
      bit.from = 0.35;
      bit.to = 0.9 + Math.random() * 0.4;
    }
  }

  private splash(at: BowlPoint, strength: number): void {
    const count = Math.ceil(TUNING.effects.splashDrops * strength);
    for (let i = 0; i < count; i++) {
      const bit = this.launch('drop', at.x * BOWL_UNITS, at.y * BOWL_UNITS * BOWL_TILT, 0.5 + Math.random() * 0.2);
      bit.speedX = at.x * 70 + spread(170);
      bit.speedY = -110 - Math.random() * 130;
      bit.gravity = 620;
      bit.from = 0.7 + Math.random() * 0.6;
      bit.to = bit.from * 0.7;
    }
    if (Math.random() < 0.5) this.say('plip', at);
  }

  private say(word: Word, at: BowlPoint): void {
    if (this.wordWait > 0) return;
    this.wordWait = TUNING.effects.wordGap;
    // Beside the stroke rather than under the finger, and always on the screen.
    const x = Math.max(-74, Math.min(74, at.x * 95));
    const bit = this.launch(word, x, at.y * BOWL_UNITS * BOWL_TILT - 46, TUNING.effects.wordSeconds);
    bit.image.setRotation(spread(0.4));
    bit.speedY = -26;
    bit.popping = true;
  }

  private sparkle(count: number): void {
    for (let i = 0; i < count; i++) {
      const turn = (i / count) * Math.PI * 2 + spread(0.4);
      const bit = this.launch('sparkle', Math.cos(turn) * 92, Math.sin(turn) * 60, 0.7, i * 0.05);
      bit.speedY = -24;
      bit.popping = true;
      bit.to = 0.8 + Math.random() * 0.5;
    }
  }

  private thank(paws: number): void {
    this.pawCount = paws;
    this.pawClock = 0;
    for (let i = 0; i < TUNING.effects.servedHearts; i++) {
      const bit = this.launch('heart', spread(150), -95 - Math.random() * 25, 1.5, 0.15 + i * 0.16);
      bit.speedX = spread(16);
      bit.speedY = -38;
      bit.popping = true;
      bit.to = 0.7 + Math.random() * 0.4;
    }
  }

  /** Paw prints land on the tea one after another and stay until replay. */
  private stampPaws(dt: number): void {
    const { pawGap } = TUNING.effects;
    if (this.pawClock > (this.pawCount + 2) * pawGap) return;
    this.pawClock += dt;
    for (let i = 0; i < this.pawCount; i++) {
      const t = this.pawClock / pawGap - i - 1;
      const place = i - (this.pawCount - 1) / 2;
      this.paws[i]!.setVisible(t > 0)
        .setPosition(place * 52, Math.abs(place) * -8)
        .setRotation(place * 0.2)
        .setScale(this.art.unit * pop(t));
    }
  }

  private clear(): void {
    for (const bit of this.bits) {
      bit.age = bit.life = 0;
      bit.image.setVisible(false);
    }
    for (const paw of this.paws) paw.setVisible(false);
    this.pawCount = 0;
  }
}

/** Random number around zero, `width` wide in total. */
function spread(width: number): number {
  return (Math.random() - 0.5) * width;
}

function drawPuff(pen: Pen): void {
  const soft = pen.createRadialGradient(0, 0, 2, 0, 0, 25);
  soft.addColorStop(0, 'rgba(172, 194, 112, 0.75)');
  soft.addColorStop(0.55, 'rgba(172, 194, 112, 0.4)');
  soft.addColorStop(1, 'rgba(172, 194, 112, 0)');
  ellipse(pen, 0, 0, 25, 25);
  pen.fillStyle = soft;
  pen.fill();
}

function drawDrop(pen: Pen): void {
  ellipse(pen, 0, 0, 5.5, 6.5);
  finish(pen, PAINT.matcha, INK, 1.6);
  ellipse(pen, -1.6, -2, 1.4, 1.8);
  finish(pen, PAINT.foamLight, null);
}

function drawSparkle(pen: Pen): void {
  pen.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 3.4 : 10;
    pen.lineTo(Math.sin((i * Math.PI) / 4) * r, -Math.cos((i * Math.PI) / 4) * r);
  }
  pen.closePath();
  finish(pen, PAINT.gold, INK, 1.6);
}

function drawHeart(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(0, 10);
  pen.bezierCurveTo(-17, -2, -9, -14, 0, -5);
  pen.bezierCurveTo(9, -14, 17, -2, 0, 10);
  finish(pen, PAINT.heart, INK, 2);
}

function drawPawPrint(pen: Pen): void {
  const pads = [[0, 6, 10, 8.5], [-12.5, -3, 4.4, 5.6], [-4.6, -11, 4.4, 5.8], [4.6, -11, 4.4, 5.8], [12.5, -3, 4.4, 5.6]] as const;
  for (const [x, y, rx, ry] of pads) {
    ellipse(pen, x, y, rx, ry);
    finish(pen, PAINT.matchaDark, PAINT.foamLight, 2.2);
  }
}

function drawWord(pen: Pen, word: Word): void {
  pen.font = `bold 25px ${FONT}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.strokeStyle = PAINT.foamLight;
  pen.lineWidth = 6;
  pen.strokeText(word, 0, 0);
  pen.fillStyle = INK;
  pen.fillText(word, 0, 0);
}
