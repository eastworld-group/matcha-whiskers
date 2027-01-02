import type * as Phaser from 'phaser';
import { BOWL_TILT, BOWL_UNITS, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, DaySnapshot, GameEvents, GameSnapshot, MixId } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { CALM, clamp01, lerp, pop } from './motion';
import { FONT, HOJICHA, INK, MATCHA, PAINT, type TeaPaint } from './palette';
import { DEPTH, type View } from './View';

const fx = TUNING.effects;
const FLAVOURS: Record<Exclude<MixId, 'apple'>, string> = {
  honey: '#ffc34d', ube: '#bb90de', soda: '#adede1', berry: '#f67580', sugar: '#ad6734',
  sesame: '#53434a', lemon: '#ffe969', chestnut: '#d99a5f', spring: '#93cf5e', cheese: '#fff8cf',
};
const WORDS = ['swish', 'fwip', 'plip', 'Just right!'] as const;
type Word = (typeof WORDS)[number];
/** Over the far rim. */
const TOP: BowlPoint = { x: 0, y: -0.6 };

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

/** Puffs, splashes, sound words, and sparkles. Everything comes from pools. */
export class EffectsView implements View {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly bits: Bit[] = [];
  private readonly pools = new Map<string, { bits: Bit[]; next: number }>();
  private readonly offs: (() => void)[];

  private wordWait = 0;
  private firstTurn = true;

  constructor(private readonly scene: Phaser.Scene & { readonly snapshot: DaySnapshot }, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    this.space = scene.add.container(0, 0).setDepth(DEPTH.effects);
    art.add('puff', box(26), pen => drawPuff(pen, MATCHA));
    art.add('drop', box(8, 10), pen => drawDrop(pen, MATCHA));
    art.add('brown-puff', box(26), pen => drawPuff(pen, HOJICHA));
    art.add('brown-drop', box(8, 10), pen => drawDrop(pen, HOJICHA));
    for (const [name, colour] of Object.entries(FLAVOURS)) {
      art.add('taste-' + name, box(10), pen => {
        const seed = name === 'sesame' || name === 'spring';
        const bubble = name === 'soda';
        ellipse(pen, 0, 0, seed ? 3 : 6, seed ? 7 : 6);
        finish(pen, bubble ? null : colour, bubble ? '#fffdf0' : INK, 1.5);
        ellipse(pen, -1, -2, 1.3, 1.8);
        finish(pen, '#fffdf0', null);
      });
    }
    this.fill('taste-honey', fx.garnish.count);
    this.fill('taste-soda', fx.foam.count);
    art.add('sparkle', box(12), drawSparkle);
    for (const word of WORDS) art.add(word, box(word === 'Just right!' ? 84 : 46, 20), (pen) => drawWord(pen, word));
    this.fill('puff', fx.puffsPerSift * TUNING.sift.taps[0]);
    this.fill('drop', fx.splashDrops * Math.ceil(fx.drop.life[1] / TUNING.splash.cooldown));
    this.fill('sparkle', Math.max(fx.silkySparkles, fx.pourSparkles));
    for (const word of WORDS) this.fill(word, 2);

    this.offs = [
      bus.on('mix', ({ what, progress }) => {
        if (progress === 1 && what !== 'apple' && !CALM) this.garnish(what);
      }),
      bus.on('foamStage', ({ stage }) => {
        if (CALM || stage !== 3) return;
        const f = fx.foam;
        for (let i = 0; i < f.count; i++) {
          const angle = i / f.count * 2 * Math.PI;
          const bit = this.launch('taste-soda', f.radius * Math.cos(angle), f.lift * Math.sin(angle), f.life, f.delay * i);
          bit.speedY = -f.rise;
          bit.to = fx.garnish.shrink;
        }
      }),
      bus.on('peeled', ({ whole }) => { if (whole) this.sparkle(fx.pourSparkles); }),
      bus.on('sift', () => this.puff()),
      bus.on('pourEnd', ({ pour, helped }) => {
        if (pour > 0) this.sparkle(pour === 2 ? fx.silkySparkles : fx.pourSparkles);
        if (pour === 2 && !helped) this.say('Just right!', TOP);
      }),
      bus.on('stroke', ({ at, speed, quality }) => {
        if (this.firstTurn) {
          this.firstTurn = false;
          this.wordWait = TUNING.whisk.flourish.seconds;
        }
        if (quality !== 'good' || Math.random() > fx.wordChance) return;
        this.say(speed > fx.fwipAbove ? 'fwip' : 'swish', at);
      }),
      bus.on('splash', ({ at, strength }) => this.splash(at, strength)),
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
    if (name === 'puff' || name === 'drop') this.art.use(bit.image, this.scene.snapshot.bowl.roast ? 'brown-' + name : name);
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
    const size = bit.popping ? bit.to * pop(t / fx.popShare) : lerp(bit.from, bit.to, t);
    bit.image
      .setVisible(t < 1)
      .setPosition(bit.x, bit.y)
      .setScale(size * this.art.unit)
      .setAlpha(clamp01((1 - t) / fx.fadeShare));
  }

  private garnish(what: keyof typeof FLAVOURS): void {
    const p = fx.garnish;
    for (let i = 0; i < p.count; i++) {
      const angle = Math.PI * 2 * i / p.count;
      const bit = this.launch('taste-honey', Math.cos(angle) * p.radius, Math.sin(angle) * p.lift, p.life, i * p.delay);
      this.art.use(bit.image, 'taste-' + what).setRotation(angle);
      bit.speedY = -p.speed;
      bit.speedX = Math.cos(angle) * p.drift;
      bit.gravity = what === 'soda' ? 0 : p.gravity;
      bit.from = p.scale;
      bit.to = p.shrink;
    }
  }

  private puff(): void {
    const p = fx.puff;
    for (let i = 0; i < fx.puffsPerSift; i++) {
      const bit = this.launch('puff', spread(p.xSpread), p.y + spread(p.ySpread), between(p.life));
      bit.speedX = bit.x * p.drift;
      bit.speedY = between(p.speed);
      bit.from = p.from;
      bit.to = between(p.to);
    }
  }

  private splash(at: BowlPoint, strength: number): void {
    const d = fx.drop;
    const count = Math.ceil(fx.splashDrops * strength);
    for (let i = 0; i < count; i++) {
      const bit = this.launch('drop', at.x * BOWL_UNITS, at.y * BOWL_UNITS * BOWL_TILT, between(d.life));
      bit.speedX = at.x * d.drift + spread(d.spread);
      bit.speedY = between(d.speed);
      bit.gravity = d.gravity;
      bit.from = between(d.size);
      bit.to = bit.from * d.shrink;
    }
    if (Math.random() < fx.plipChance) this.say('plip', at);
  }

  private say(word: Word, at: BowlPoint): void {
    if (CALM || this.scene.snapshot.bowl.oldFoam !== null || this.wordWait > 0) return;
    this.wordWait = fx.wordGap;
    const x = Math.max(-fx.wordLimit, Math.min(fx.wordLimit, at.x * fx.wordX));
    const bit = this.launch(word, x, at.y * BOWL_UNITS * BOWL_TILT - fx.wordRise, fx.wordSeconds);
    bit.image.setRotation(spread(fx.wordTilt));
    bit.speedY = fx.wordSpeed;
    bit.popping = true;
  }

  private sparkle(count: number): void {
    const s = fx.sparkle;
    for (let i = 0; i < count; i++) {
      const turn = (i / count) * Math.PI * 2 + spread(s.jitter);
      const bit = this.launch('sparkle', Math.cos(turn) * s.rx, Math.sin(turn) * s.ry, s.life, i * s.gap);
      bit.speedY = s.speed;
      bit.popping = true;
      bit.to = between(s.size);
    }
  }

  private clear(): void {
    this.firstTurn = true;
    this.wordWait = 0;
    for (const bit of this.bits) {
      bit.age = bit.life = 0;
      bit.image.setVisible(false);
    }
  }
}

/** Random number around zero, `width` wide in total. */
function spread(width: number): number {
  return (Math.random() - 0.5) * width;
}

function between(range: readonly [number, number]): number {
  return lerp(range[0], range[1], Math.random());
}

function drawPuff(pen: Pen, paint: TeaPaint): void {
  pen.beginPath();
  pen.arc(-9, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
  pen.arc(1, -6, 11, Math.PI, 0);
  pen.arc(11, 3, 9, -Math.PI * 0.5, Math.PI * 0.5);
  pen.closePath();
  pen.globalAlpha = 0.55;
  finish(pen, paint.foam, paint.powder, 1.6);
  ellipse(pen, -16, 18, 3, 3);
  finish(pen, paint.powder, null);
  ellipse(pen, 17, -14, 2, 2);
  finish(pen, paint.shade, null);
}

function drawDrop(pen: Pen, paint: TeaPaint): void {
  ellipse(pen, 0, 0, 5.5, 6.5);
  finish(pen, paint.powder, INK, 1.6);
  ellipse(pen, -1.6, -2, 1.4, 1.8);
  finish(pen, paint.light, null);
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

function drawWord(pen: Pen, word: Word): void {
  pen.font = `bold 25px ${FONT}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.strokeStyle = PAINT.paper;
  pen.lineWidth = 6;
  pen.strokeText(word, 0, 0);
  pen.fillStyle = INK;
  pen.fillText(word, 0, 0);
}
