import type * as Phaser from 'phaser';
import { MOST_TABLES } from '../config/floor';
import { type Layout, tablePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, StopId } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { drawFlake, drawMaple, drawPetal } from './falling';
import { PAINT } from './palette';
import { DEPTH, type DayView } from './View';

const { air } = TUNING;
const TAU = Math.PI * 2;
const WISPS = 2;
/** What falls at a stop. Cities without an entry have warm little lights instead. */
const FALLS: Partial<Record<StopId, string>> = { hills: 'petal', hokkaido: 'snow', fuji: 'petal', kyoto: 'maple' };
type Image = Phaser.GameObjects.Image;

/** The air outside: petals at home, warm little lights in the city, and steam over fresh cups. */
export class AirView implements DayView {
  private readonly art: ArtSheet;
  private readonly petals: readonly Image[];
  private readonly lights: readonly Image[];
  private readonly steam: readonly Image[];
  private place!: Layout;
  private clock = 0;
  private stop: StopId | null = null;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    art.add('petal', box(11, 8), drawPetal);
    art.add('snow', box(9), drawFlake);
    art.add('maple', box(12), drawMaple);
    art.add('light', box(9), (pen) => {
      pen.globalAlpha = 0.35;
      ellipse(pen, 0, 0, 8, 8);
      finish(pen, PAINT.gold, null);
      pen.globalAlpha = 1;
      ellipse(pen, 0, 0, 3.2, 3.2);
      finish(pen, '#fff3c4', null);
    });
    art.add('wisp', box(10, 14), (pen) => {
      pen.beginPath();
      pen.moveTo(0, 11);
      pen.bezierCurveTo(-8, 4, 8, -3, 0, -11);
      finish(pen, null, '#fffdf6', 4.5);
    });
    const many = (name: string, count: number, depth: number) => Array.from({ length: count }, () => art.image(name).setDepth(depth).setVisible(false));
    this.petals = many('petal', air.petals, DEPTH.hatch - 0.5);
    this.lights = many('light', air.petals, DEPTH.hatch - 0.5);
    this.steam = many('wisp', MOST_TABLES * WISPS, DEPTH.hatch - 0.4);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update({ stop, guests, tables }: DaySnapshot, dtMs: number): void {
    this.clock += dtMs / 1000;
    const falls = FALLS[stop];
    if (stop !== this.stop) {
      this.stop = stop;
      if (falls) for (const image of this.petals) this.art.use(image, falls);
    }
    this.petals.forEach((image, i) => this.drift(image, i, !!falls));
    this.lights.forEach((image, i) => this.glow(image, i, !falls));
    for (let table = 0; table < MOST_TABLES; table++) {
      const hot = guests.some((guest) => {
        const cup = guest.table === table && (guest.stage === 'waiting' || guest.stage === 'eating') ? guest.order[0] : undefined;
        return cup?.served === true && (cup.item === 'usucha' || cup.item === 'latte' || cup.item === 'honey' || cup.item === 'hojicha' || cup.item === 'sesame' || cup.item === 'lemon' || cup.item === 'honeylemon');
      });
      for (let i = 0; i < WISPS; i++) this.rise(this.steam[table * WISPS + i]!, i, hot, table, tables.length);
    }
  }

  destroy(): void {
    for (const image of [...this.petals, ...this.lights, ...this.steam]) image.destroy();
    this.art.destroy();
  }

  /** Each petal has its own fixed path, so nothing is ever created. */
  private drift(image: Image, i: number, shows: boolean): void {
    image.setVisible(shows);
    if (!shows) return;
    const { view } = this.place;
    const t = (this.clock / (air.petalSeconds * (1 + (i % 3) * 0.2)) + i / air.petals) % 1;
    const sway = Math.sin(t * TAU * 3 + i) * air.petalSway;
    const start = 1.15 - (i * 0.37) % 0.75;
    image.setPosition(view.x + (start - t * 0.55 + sway) * view.w, view.y + (0.15 + t * 0.85) * view.h);
    image.setRotation(t * TAU * 2 + i).setScale(this.art.unit * (0.8 + (i % 3) * 0.2), this.art.unit * (0.55 + 0.45 * Math.abs(Math.cos(t * TAU * 4 + i))));
    image.setAlpha(Math.min(1, t * 8, (1 - t) * 6));
  }

  private glow(image: Image, i: number, shows: boolean): void {
    image.setVisible(shows);
    if (!shows) return;
    const { view } = this.place;
    const t = this.clock / air.petalSeconds + i * 0.61;
    image.setPosition(view.x + (0.08 + ((i * 0.31) % 0.86) + Math.sin(t * TAU * 0.7) * air.petalSway) * view.w, view.y + (0.4 + ((i * 0.23) % 0.42) + Math.sin(t * TAU) * 0.03) * view.h);
    image.setAlpha(0.35 + 0.5 * Math.max(0, Math.sin(t * TAU * 1.3))).setScale(this.art.unit * (0.7 + (i % 3) * 0.2));
  }

  private rise(image: Image, i: number, shows: boolean, table: number, tables: number): void {
    image.setVisible(shows);
    if (!shows) return;
    const { x, y, w, h } = tablePlace(this.place, table, tables);
    const t = (this.clock / air.steamSeconds + i / WISPS) % 1;
    image.setPosition(x + (i - 0.5) * w * 0.14 + Math.sin(t * TAU) * 2, y - h * (1.15 + t * 0.5));
    image.setAlpha(Math.sin(t * Math.PI) * 0.85).setScale(this.art.unit * (w / 90));
  }
}
