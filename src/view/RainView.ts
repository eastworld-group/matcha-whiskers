import type * as Phaser from 'phaser';
import { RAIN } from '../config/content';
import { hanaSpot, MOST_TABLES } from '../config/floor';
import { hanaOn } from '../config/hana';
import { guestHeight, guestPlace, hanaPlace, type Layout, spotPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line } from './ArtSheet';
import { picture } from './pictures';
import { DEPTH, type DayView, floorDepth } from './View';

const { rain } = TUNING;
const PUDDLES = [{ u: 0.06, v: 0.93, w: 0.1 }, { u: 0.55, v: 0.68, w: 0.09 }, { u: 0.8, v: 0.99, w: 0.12 }] as const;
type Image = Phaser.GameObjects.Image;

/** A soft rainy day: thin drops behind the orders, rings on the wet ground, and paper umbrellas for everybody who sits. */
export class RainView implements DayView {
  private readonly art: ArtSheet;
  private readonly drops: readonly Image[];
  private readonly rings: readonly Image[];
  private readonly puddles: readonly Image[];
  private readonly umbrellas: readonly Image[];
  private readonly glow: Image;
  private place!: Layout;
  private readonly spots: number[] = [];
  private clock = 0;
  private wet: boolean | null = null;
  private seats = 0;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    art.add('drop', box(4, 15), (pen) => line(pen, [2.4, -13, -2.4, 13], '#eef6fb', 1.9));
    art.add('ring', box(16, 7), (pen) => {
      ellipse(pen, 0, 0, 14, 4.6);
      finish(pen, null, '#f4fafd', 1.6);
    });
    art.add('glow', box(100, 40), (pen) => {
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, 100);
      light.addColorStop(0, 'rgba(255, 214, 130, 0.75)');
      light.addColorStop(1, 'rgba(255, 214, 130, 0)');
      pen.save();
      pen.scale(1, 0.4);
      ellipse(pen, 0, 0, 100, 100);
      pen.fillStyle = light;
      pen.fill();
      pen.restore();
    });
    const many = (name: string, count: number, depth: number) => Array.from({ length: count }, () => art.image(name).setDepth(depth).setVisible(false));
    this.drops = many('drop', rain.drops, DEPTH.hatch - 0.45);
    this.rings = many('ring', rain.rings, DEPTH.scenery + 2);
    this.glow = art.image('glow').setDepth(DEPTH.scenery + 1.5).setVisible(false);
    this.puddles = PUDDLES.map(() => picture(scene, 'puddle').setDepth(DEPTH.scenery + 1).setVisible(false));
    // One for each table, and one for Grandma.
    this.umbrellas = Array.from({ length: MOST_TABLES + 1 }, () => picture(scene, 'umbrella').setVisible(false));
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
    this.wet = null;
    this.spots.length = 0;
  }

  update({ day, tables, screen }: DaySnapshot, dtMs: number): void {
    const wet = RAIN.has(day);
    if (wet !== this.wet || tables.length !== this.seats) this.put(wet, tables.length, hanaOn(day) === 'here');
    if (!wet || screen === 'story') return;
    this.clock += dtMs / 1000;
    const { view } = this.place;
    const { unit } = this.art;
    this.drops.forEach((image, i) => {
      // Each drop has its own fixed path, so nothing is ever created.
      const at = (this.clock * (1 + (i % 4) * 0.12)) / rain.fallSeconds + i * 0.381;
      const t = at % 1;
      const u = (i * 0.618 + Math.floor(at) * 0.27) % 1;
      image.setPosition(view.x + (u * 1.1 - t * rain.slant) * view.w, view.y + t * view.h).setAlpha(rain.alpha * Math.min(1, t * 6, (1 - t) * 8));
    });
    this.rings.forEach((image, i) => {
      const at = this.clock / rain.ringSeconds + i / rain.rings;
      const t = at % 1;
      const n = i * 7 + Math.floor(at) * 13;
      // Each ring finds a new place only when it starts again.
      if (this.spots[i] !== n) {
        this.spots[i] = n;
        const { x, y } = spotPlace(this.place, { u: (n * 0.618) % 1, v: 0.6 + ((n * 0.37) % 0.38) });
        image.setPosition(x, y);
      }
      image.setScale(unit * (0.35 + t * 0.9)).setAlpha((1 - t) * 0.7);
    });
    this.glow.setAlpha(0.8 + 0.2 * Math.sin(this.clock * 1.3));
    this.umbrellas.forEach((image, i) => image.setRotation(Math.sin(this.clock * 0.9 + i * 1.7) * 0.012));
  }

  destroy(): void {
    for (const image of [...this.drops, ...this.rings, ...this.puddles, ...this.umbrellas, this.glow]) image.destroy();
    this.art.destroy();
  }

  /** What stands and lies there on a wet day. */
  private put(wet: boolean, tables: number, hana: boolean): void {
    this.wet = wet;
    this.seats = tables;
    const { place } = this;
    const { view } = place;
    for (const image of [...this.drops, ...this.rings, this.glow]) image.setVisible(wet).setScale(this.art.unit);
    this.glow.setPosition(view.x + view.w / 2, view.y + view.h).setScale((view.w * 0.6 / 100) * this.art.unit);
    this.puddles.forEach((image, i) => {
      const { x, y } = spotPlace(place, PUDDLES[i]!);
      image.setVisible(wet).setPosition(x, y).setScale((PUDDLES[i]!.w * view.w) / image.width).setAlpha(0.75);
    });
    // Behind every cat, also behind those who are just coming or leaving.
    const behind = floorDepth(hanaSpot(tables).v, -7);
    const tall = guestHeight(place, tables) * rain.umbrella;
    this.umbrellas.forEach((image, i) => {
      const own = i === MOST_TABLES;
      image.setVisible(wet && (own ? hana : i < tables));
      if (!image.visible) return;
      const { x, y } = own ? hanaPlace(place, tables) : guestPlace(place, i, tables);
      image.setPosition(x, y).setScale((tall * (own ? 0.84 : 1)) / image.height).setDepth(behind);
    });
  }
}
