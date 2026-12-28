import type * as Phaser from 'phaser';
import type { Box } from '../config/layout';
import { TUNING } from '../config/tuning';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';

const { fireworks } = TUNING;
const TAU = Math.PI * 2;
/** Outer petals, inner petals and middle of each flower. */
const COLOURS = [
  ['#f7879f', '#ffd9a0', '#fff6dc'],
  ['#f6b64a', '#fff3c4', '#ffffff'],
  ['#62bd98', '#e4f6b8', '#fffbe0'],
  ['#7c9df0', '#cfe6ff', '#ffffff'],
  ['#fff8e6', '#f9b1c2', '#ffe9a8'],
] as const;
const RADIUS = 64;
type Image = Phaser.GameObjects.Image;

interface Flower {
  readonly outer: Image;
  readonly inner: Image;
  readonly spark: Image;
  age: number;
  x: number;
  y: number;
  /** Where the spark starts. */
  from: number;
  size: number;
  opened: boolean;
}

/** Summer fireworks as soft flowers: a spark climbs, opens, hangs for a moment and falls asleep. A few are reused for ever. */
export class Fireworks {
  readonly images: Image[] = [];
  private readonly art: ArtSheet;
  private readonly flowers: Flower[];
  private next = 0;
  private wait = 0;
  private count = 0;

  constructor(scene: Phaser.Scene, private readonly bloomed: (size: number) => void) {
    const art = (this.art = new ArtSheet(scene));
    COLOURS.forEach(([petal, heart, middle], i) => {
      art.add(`outer-${i}`, box(RADIUS + 4), (pen) => {
        ring(pen, 16, 30, RADIUS, 4.6, petal);
        for (let k = 0; k < 16; k++) dot(pen, ((k + 0.5) / 16) * TAU, RADIUS * 0.86, 2.3, heart);
      });
      art.add(`inner-${i}`, box(36), (pen) => {
        ring(pen, 10, 11, 32, 3.8, heart);
        dot(pen, 0, 0, 5, middle);
      });
    });
    art.add('spark', box(5, 14), (pen) => {
      pen.beginPath();
      pen.moveTo(0, -10);
      pen.quadraticCurveTo(4.5, -4, 0, 12);
      pen.quadraticCurveTo(-4.5, -4, 0, -10);
      finish(pen, '#fff3c4', null);
    });
    this.flowers = Array.from({ length: fireworks.most }, () => {
      const [spark, outer, inner] = [art.image('spark'), art.image('outer-0'), art.image('inner-0')].map((image) => image.setVisible(false)) as [Image, Image, Image];
      this.images.push(spark, outer, inner);
      return { spark, outer, inner, age: Infinity, x: 0, y: 0, from: 0, size: 1, opened: true };
    });
  }

  paint(sharpness: number): void {
    this.art.paint(sharpness);
  }

  /** Lets one climb from the bottom of `sky`. Without a place it finds its own, never twice on the same side. */
  launch(sky: Box, size: number): void {
    const flower = this.flowers[this.next]!;
    this.next = (this.next + 1) % this.flowers.length;
    const n = this.count++;
    const colour = n % COLOURS.length;
    this.art.use(flower.outer, `outer-${colour}`);
    this.art.use(flower.inner, `inner-${(colour + (n % 2)) % COLOURS.length}`);
    flower.age = 0;
    flower.opened = false;
    flower.size = size;
    flower.x = sky.x + (0.14 + ((n * 0.618) % 1) * 0.72) * sky.w;
    flower.y = sky.y + (0.2 + ((n * 0.37) % 1) * 0.5) * sky.h;
    flower.from = sky.y + sky.h;
  }

  /** `every` is the seconds between two that climb by themselves. Zero lets only the last ones finish. */
  update(dt: number, sky: Box, every: number, size: number): void {
    if (every > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.launch(sky, size * (0.75 + ((this.count * 0.43) % 1) * 0.5));
        this.wait = every * (0.7 + ((this.count * 0.29) % 1) * 0.6);
      }
    } else this.wait = 0;
    for (const flower of this.flowers) this.play(flower, dt);
  }

  clear(): void {
    for (const flower of this.flowers) {
      flower.age = Infinity;
      flower.opened = true;
    }
    for (const image of this.images) image.setVisible(false);
  }

  destroy(): void {
    for (const image of this.images) image.destroy();
    this.art.destroy();
  }

  private play(flower: Flower, dt: number): void {
    const { outer, inner, spark, x, y, from, size } = flower;
    const { climb, open, hang, fall, drop, turn } = fireworks;
    flower.age += dt;
    const rise = flower.age / climb;
    spark.setVisible(rise < 1);
    if (rise < 1) {
      const eased = 1 - (1 - rise) ** 2;
      spark.setPosition(x + Math.sin(rise * 7) * 2, from + (y - from) * eased).setScale(this.art.unit * size, this.art.unit * size * (1.5 - eased)).setAlpha(Math.min(1, rise * 5) * 0.9);
      return;
    }
    if (!flower.opened) {
      flower.opened = true;
      this.bloomed(size);
    }
    const age = flower.age - climb;
    const gone = Math.max(0, age - open - hang) / fall;
    const shows = gone < 1;
    outer.setVisible(shows);
    inner.setVisible(shows);
    if (!shows) return;
    const wide = opening(age / open);
    const deep = opening((age - 0.1) / open);
    const low = y + gone * gone * drop * size;
    // It fades in softly, so the sky never flashes.
    const alpha = Math.min(1, (age / open) * 4) * (1 - gone) ** 1.3;
    outer.setPosition(x, low).setAlpha(alpha).setRotation(age * turn).setScale(this.art.unit * size * (0.12 + 0.88 * wide + gone * 0.06));
    inner.setPosition(x, low).setAlpha(alpha).setRotation(-age * turn).setScale(this.art.unit * size * (0.1 + 0.9 * deep));
  }
}

function opening(t: number): number {
  return 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
}

/** Drops that point to the middle, like petals. */
function ring(pen: Pen, count: number, from: number, to: number, width: number, colour: string): void {
  for (let i = 0; i < count; i++) {
    pen.save();
    pen.rotate((i / count) * TAU);
    pen.beginPath();
    pen.moveTo(from, 0);
    pen.quadraticCurveTo(to * 0.8, -width * 0.7, to - width, -width);
    pen.quadraticCurveTo(to + width, 0, to - width, width);
    pen.quadraticCurveTo(to * 0.8, width * 0.7, from, 0);
    finish(pen, colour, null);
    pen.restore();
  }
}

function dot(pen: Pen, angle: number, away: number, radius: number, colour: string): void {
  ellipse(pen, Math.cos(angle) * away, Math.sin(angle) * away, radius, radius);
  finish(pen, colour, null);
}
