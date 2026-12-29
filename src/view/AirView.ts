import type * as Phaser from 'phaser';
import { SNOW } from '../config/content';
import { MOST_TABLES } from '../config/floor';
import { bathPlace, type Box, cupOffset, type Layout, PATH_LIGHTS, pathLight, tablePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestSnapshot, ItemId, StopId } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { drawFlake, drawGlint, drawMaple, drawPetal } from './falling';
import { PAINT } from './palette';
import { picture, swap, toolArt } from './pictures';
import { DEPTH, type DayView } from './View';

const { air } = TUNING;
const TAU = Math.PI * 2;
const WISPS = 2;
const HOT: ReadonlySet<ItemId> = new Set(['usucha', 'latte', 'honey', 'hojicha', 'sesame', 'lemon', 'honeylemon', 'chestnut']);

/** A second bowl can arrive before the first. A closed bowl keeps its steam. */
export function steaming(guest: Pick<GuestSnapshot, 'order' | 'holds'>, index: number): boolean {
  const part = guest.order[index];
  return !guest.holds && part?.served === true && HOT.has(part.item);
}
/** What falls at a stop. Cities without an entry have warm little lights instead. */
const FALLS: Partial<Record<StopId, string>> = { hills: 'petal', hokkaido: 'snow', fuji: 'petal', kyoto: 'maple', nagano: 'snow' };
type Image = Phaser.GameObjects.Image;

/** The air outside: petals at home, warm little lights in the city, and steam over fresh cups. */
export class AirView implements DayView {
  private readonly art: ArtSheet;
  private readonly petals: readonly Image[];
  private readonly glint: Image;
  private readonly lights: readonly Image[];
  private readonly steam: readonly Image[];
  private readonly seats: Box[] = [];
  private readonly path: readonly { lamp: Image; glow: Image }[];
  private readonly bath: Image;
  private readonly mist: readonly Image[];
  private bathLevel = -1;
  private place!: Layout;
  private clock = 0;
  private stop: StopId | null = null;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    art.add('petal', box(11, 8), drawPetal);
    art.add('snow', box(9), drawFlake);
    art.add('glint', box(10), drawGlint);
    this.glint = art.image('glint').setDepth(DEPTH.hatch - 0.5).setVisible(false);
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
    art.add('halo', box(32), (pen) => {
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, 32);
      light.addColorStop(0, '#fff4b4');
      light.addColorStop(0.5, 'rgba(255,201,113,0.58)');
      light.addColorStop(1, 'rgba(255,201,113,0)');
      pen.fillStyle = light;
      pen.fillRect(-32, -32, 64, 64);
    });
    // Low scenery always lies behind the guests, even while they walk past.
    this.path = Array.from({ length: PATH_LIGHTS }, () => ({
      lamp: picture(scene, 'path-lamp').setVisible(false).setDepth(DEPTH.scenery + 5),
      glow: art.image('halo').setVisible(false).setDepth(DEPTH.scenery + 4),
    }));
    this.bath = picture(scene, 'foot-bath-1').setVisible(false).setDepth(DEPTH.scenery + 5);
    const many = (name: string, count: number, depth: number) => Array.from({ length: count }, () => art.image(name).setDepth(depth).setVisible(false));
    this.mist = many('wisp', WISPS, DEPTH.scenery + 6);
    this.petals = many('petal', air.snow.heavy, DEPTH.hatch - 0.5);
    this.lights = many('light', air.petals, DEPTH.hatch - 0.5);
    this.steam = many('wisp', MOST_TABLES * WISPS * 2, DEPTH.hatch - 0.4);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
    this.seats.length = 0;
    this.stop = null;
    this.bathLevel = -1;
  }

  update({ stop, guests, tables, day, upgrades }: DaySnapshot, dtMs: number): void {
    this.clock += dtMs / 1000;
    const falls = FALLS[stop];
    const inn = stop === 'nagano';
    if (stop !== this.stop || this.bathLevel !== upgrades.footbath) {
      this.stop = stop;
      this.bathLevel = upgrades.footbath;
      if (falls) for (const image of this.petals) this.art.use(image, falls);
      this.setPath(inn, upgrades);
    }
    if (this.seats.length !== tables.length) {
      this.seats.length = 0;
      for (let i = 0; i < tables.length; i++) this.seats.push(tablePlace(this.place, i, tables.length));
    }
    this.warmth(upgrades.lamps > 0);
    const flakes = inn ? snowCount(day) : 0;
    if (flakes === 1) this.snow(this.glint, 0, true);
    else this.glint.setVisible(false);
    for (let i = 0; i < this.petals.length; i++) {
      const image = this.petals[i]!;
      if (flakes > 1 && i < flakes) this.snow(image, i, false);
      else this.drift(image, i, !!falls && !inn && i < air.petals);
    }
    for (let i = 0; i < this.lights.length; i++) this.glow(this.lights[i]!, i, !falls);
    for (const image of this.steam) image.setVisible(false);
    for (const guest of guests) {
      if (guest.stage !== 'waiting' && guest.stage !== 'eating') continue;
      for (let cup = 0; cup < guest.order.length; cup++) {
        if (!steaming(guest, cup)) continue;
        const start = (guest.table * 2 + cup) * WISPS;
        const across = cupOffset(cup, guest.order.length);
        for (let i = 0; i < WISPS; i++) this.rise(this.steam[start + i]!, i, across, guest.table);
      }
    }
  }

  destroy(): void {
    for (const { lamp, glow } of this.path) {
      lamp.destroy();
      glow.destroy();
    }
    for (const image of [...this.petals, ...this.lights, ...this.steam, ...this.mist, this.bath, this.glint]) image.destroy();
    this.art.destroy();
  }

  private setPath(inn: boolean, upgrades: DaySnapshot['upgrades']): void {
    for (let i = 0; i < this.path.length; i++) {
      const { lamp, glow } = this.path[i]!;
      const { x, y, height } = pathLight(this.place, i);
      swap(lamp, inn ? 'snow-lantern' : 'path-lamp').setPosition(x, y).setScale(height / lamp.height);
      glow.setPosition(x, y - height * (inn ? 0.37 : 0.5)).setScale(height * air.lamps.spread / glow.width);
    }
    const { x, y, height } = bathPlace(this.place);
    const { bath } = this;
    if (upgrades.footbath) swap(bath, toolArt('footbath', upgrades)).setOrigin(0.5, 1)
      .setPosition(x, y).setScale(height / bath.height);
    bath.setVisible(upgrades.footbath > 0);
    for (const image of this.mist) image.setVisible(bath.visible);
  }

  private warmth(lit: boolean): void {
    const { lamps, bath } = air;
    for (let i = 0; i < this.path.length; i++) {
      const { lamp, glow } = this.path[i]!;
      lamp.setVisible(lit);
      glow.setVisible(lit);
      if (lit) glow.setAlpha(lamps.strength + lamps.breath * Math.sin(this.clock * lamps.pulse + i));
    }
    if (!this.bath.visible) return;
    const h = this.bath.displayHeight;
    for (let i = 0; i < WISPS; i++) {
      const t = (this.clock / bath.seconds + i / WISPS) % 1;
      const x = this.bath.x + h * ((i - 0.5) * bath.width + Math.sin(t * TAU) * bath.sway);
      this.mist[i]!.setPosition(x, this.bath.y - h * (bath.above + t * bath.rise))
        .setAlpha(Math.sin(t * Math.PI)).setScale(h * bath.width / this.mist[i]!.width);
    }
  }

  private snow(image: Image, i: number, clear: boolean): void {
    const { view } = this.place;
    const { snow } = air;
    const time = this.clock / (clear ? snow.glitter : snow.seconds) * (1 + (i % 5) * snow.pace) + i * 0.56984;
    const t = time % 1;
    const start = (i * 0.75488 + Math.floor(time) * 0.37 + 0.35) % 1;
    const x = start - t * snow.drift + Math.sin(t * TAU + i) * snow.sway;
    const alpha = clear ? Math.sin(Math.PI * Math.min(1, t / snow.shine)) : Math.min(1, t * 6, (1 - t) * 8);
    const scale = this.art.unit * (clear ? alpha : snow.small + (i % 4) * snow.step);
    image.setVisible(alpha > 0.01).setPosition(view.x + view.w * x, view.y + view.h * (clear ? 0.28 + t : t))
      .setAlpha(alpha).setScale(scale);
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

  private rise(image: Image, i: number, across: number, table: number): void {
    image.setVisible(true);
    const { x, y, w, h } = this.seats[table]!;
    const t = (this.clock / air.steamSeconds + i / WISPS) % 1;
    image.setPosition(x + (across + (i - 0.5) * 0.14) * w + Math.sin(t * TAU) * 2, y - h * (1.15 + t * 0.5));
    image.setAlpha(Math.sin(t * Math.PI) * 0.85).setScale(this.art.unit * (w / 90));
  }
}

/** Clear days have just one brief glint, never city lights. */
export function snowCount(day: number): number {
  const weather = SNOW[day];
  return weather ? air.snow[weather] : 1;
}
