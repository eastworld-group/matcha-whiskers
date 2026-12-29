import type * as Phaser from 'phaser';
import { STAND_ART } from '../config/content';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, OrderPart, Parcel } from '../shared/types';
import { ellipse, finish, type Pen } from './ArtSheet';
import { drawChestnut } from './bowls';
import { INK, PAINT } from './palette';
import { served, swap } from './pictures';
import type { DayView } from './View';

type Points = readonly number[];
interface Slot {
  readonly texture: Phaser.Textures.CanvasTexture;
  points?: Points;
  used: boolean;
}
const WIDTH = 240;
const HEIGHT = 192;

/** The same immutable stroke moves from the tray to the rail, Chasen and
 * the table. Hold its canvas even under a lid or behind the sipping pose. */
export class Drawings implements DayView {
  private flowerPie?: Phaser.Textures.CanvasTexture;
  private readonly live = new Map<Points, Slot>();
  private readonly slots: Slot[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  layout(): void {} // Already painted for an 80 px bowl at density three.

  /** Before the three views move their sprites, give each new bowl one picture. */
  update(day: DaySnapshot): void {
    if (!this.live.size && !day.stations.includes('chestnut')) return;
    for (const tray of day.trays) if (tray?.cream) this.keep(tray.cream);
    for (const parcel of day.rail) if (parcel.cream) this.keep(parcel.cream);
    for (const parcel of day.waiter.carrying) if (parcel.cream) this.keep(parcel.cream);
    for (const guest of day.guests) {
      if (guest.stage === 'leaving') continue;
      for (const part of guest.order) if (part.cream) this.keep(part.cream);
    }
    for (const slot of this.slots) {
      if (slot.points && !slot.used) {
        this.live.delete(slot.points);
        slot.points = undefined;
      }
      slot.used = false;
    }
  }

  private keep(points: Points): void {
    let slot = this.live.get(points);
    if (!slot) {
      slot = this.slots.find(one => !one.points);
      if (!slot) {
        const texture = this.scene.textures.createCanvas(`piped-${this.slots.length}`, WIDTH, HEIGHT)!;
        slot = { texture, used: false };
        this.slots.push(slot);
      }
      slot.points = points;
      paint(slot.texture.context, points);
      slot.texture.refresh();
      this.live.set(points, slot);
    }
    slot.used = true;
  }

  show(image: Phaser.GameObjects.Image, dish: Pick<OrderPart, 'item' | 'cream'>, upgrades: DaySnapshot['upgrades']): void {
    const texture = dish.cream && this.live.get(dish.cream)?.texture;
    if (!texture) swap(image, served(dish.item, upgrades));
    else if (image.texture.key !== texture.key) image.setTexture(texture.key).setOrigin(0.5, 1);
  }

  /** One composite for the rail and both paws. The flower stays attached
   * through every turn and bob, including parcels restored from a save. */
  showParcel(image: Phaser.GameObjects.Image, parcel: Parcel, upgrades: DaySnapshot['upgrades']): void {
    if (parcel.item !== 'pie' || !parcel.whole) return this.show(image, parcel, upgrades);
    if (!this.flowerPie) {
      const textures = this.scene.textures;
      const pie = textures.get(STAND_ART.pie.piece).getSourceImage() as HTMLImageElement;
      const flower = textures.get('apple-flower').getSourceImage() as HTMLImageElement;
      const width = pie.width * TUNING.applePeel.flower.garnish;
      const height = width * flower.height / flower.width;
      this.flowerPie = textures.createCanvas('flower-pie', pie.width, pie.height)!;
      const pen = this.flowerPie.context;
      pen.drawImage(pie, 0, 0);
      pen.drawImage(flower, (pie.width - width) / 2, pie.height * 0.3 - height / 2, width, height);
      this.flowerPie.refresh();
    }
    if (image.texture.key !== this.flowerPie.key) image.setTexture(this.flowerPie.key).setOrigin(0.5, 1);
  }

  destroy(): void {
    if (this.flowerPie) this.scene.textures.remove(this.flowerPie.key);
    for (const { texture } of this.slots) this.scene.textures.remove(texture.key);
    this.live.clear();
    this.slots.length = 0;
  }
}

// Two steps along even the outside of Sumi's spiral, plus coordinate rounding.
// A wider gap is a lifted paw, not a line across the picture.
const { reach, turns, way, kept } = TUNING.mix.chestnut;
const GAP = Math.max(way, reach * Math.hypot(1, 2 * Math.PI * turns)) / kept + Math.SQRT2 / 100;

/** The chestnut bowl tipped towards us. Keep its little nut on the back rim. */
function paint(pen: Pen, points: Points): void {
  pen.clearRect(0, 0, WIDTH, HEIGHT);
  pen.save();
  pen.translate(WIDTH / 2, 84);
  pen.lineJoin = pen.lineCap = 'round';
  ellipse(pen, 0, 90, 49, 14);
  finish(pen, PAINT.creamShade, INK, 6);
  pen.beginPath();
  pen.moveTo(-115, 0);
  pen.bezierCurveTo(-115, 128, 115, 128, 115, 0);
  finish(pen, PAINT.glaze, INK, 6);
  ellipse(pen, 0, 0, 115, 77);
  finish(pen, PAINT.cream, INK, 6);
  ellipse(pen, 0, 0, 103, 67);
  finish(pen, '#aacb69', null);
  pen.save();
  pen.clip();
  pen.scale(1, 67 / 103);
  pen.beginPath();
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]!, y = points[i + 1]!;
    if (!i || Math.hypot(x - points[i - 2]!, y - points[i - 1]!) > GAP) pen.moveTo(x * 96, y * 96);
    pen.lineTo(x * 96, y * 96);
  }
  finish(pen, null, '#975c3a', 19);
  finish(pen, null, '#ffda99', 11);
  pen.restore();
  pen.translate(0, -64);
  pen.scale(1.3, 1.3);
  drawChestnut(pen);
  pen.restore();
}
