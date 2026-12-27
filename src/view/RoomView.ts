import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import type { DaySnapshot } from '../shared/types';
import { picture, scaleFor } from './pictures';
import { COLOUR } from './palette';
import { DEPTH, type DayView } from './View';

const DAYS = 5;
const POST = 16;

/** The tea house front: hills outside, curtain, lanterns and counter. Drawn again only when the layout changes. */
export class RoomView implements DayView {
  private readonly wall: Phaser.GameObjects.Graphics;
  private readonly counter: Phaser.GameObjects.Graphics;
  private readonly noren: Phaser.GameObjects.Image;
  private readonly lanterns: Phaser.GameObjects.Image[] = [];
  private day = 0;

  constructor(scene: Phaser.Scene) {
    this.wall = scene.add.graphics().setDepth(DEPTH.room);
    this.counter = scene.add.graphics().setDepth(DEPTH.counter);
    this.noren = picture(scene, 'noren').setDepth(DEPTH.room + 1);
    for (let i = 0; i < DAYS; i++) this.lanterns.push(picture(scene, 'lantern').setDepth(DEPTH.room + 2));
  }

  layout(layout: Layout): void {
    const { width, stage, counterY, purse, mute } = layout;
    const beamY = purse.y + purse.h / 2 + 12;
    this.drawOutside(layout, beamY);
    this.drawCounter(layout);

    const norenWidth = Math.min(stage.w * 0.64, (counterY - beamY) * 1.5);
    this.noren.setPosition(stage.x + stage.w / 2, beamY - 4);
    this.noren.setScale(norenWidth / this.noren.width);

    const left = purse.x + purse.w / 2 + 6;
    const right = mute.x - mute.w / 2 - 6;
    const step = (right - left) / DAYS;
    this.lanterns.forEach((lantern, i) => {
      lantern.setPosition(left + step * (i + 0.5), 0);
      lantern.setScale(Math.min(scaleFor(lantern, purse.y + purse.h * 0.5), (step * 0.94) / lantern.width));
      lantern.y = purse.y + purse.h * 0.5 - lantern.displayHeight;
    });
    // The cords reach up to the edge of the screen.
    this.wall.lineStyle(2, COLOUR.woodDark, 1);
    for (const lantern of this.lanterns) this.wall.lineBetween(lantern.x, 0, lantern.x, lantern.y + 4);
    this.wall.setVisible(width > 0);
  }

  update({ day }: DaySnapshot): void {
    if (day === this.day) return;
    this.day = day;
    // One lantern is lit for each day of the chapter.
    this.lanterns.forEach((lantern, i) => lantern.setAlpha(i < day ? 1 : 0.35));
  }

  destroy(): void {
    this.wall.destroy();
    this.counter.destroy();
    this.noren.destroy();
    for (const lantern of this.lanterns) lantern.destroy();
  }

  private drawOutside({ width, counterY, stage }: Layout, beamY: number): void {
    const { wall } = this;
    const tall = counterY - beamY;
    wall.clear();
    wall.fillStyle(COLOUR.sky).fillRect(0, 0, width, counterY);
    wall.fillStyle(0xffffff, 0.9);
    const cloud = { x: stage.x + stage.w * 0.8, y: beamY + tall * 0.42, r: stage.w * 0.045 };
    wall.fillEllipse(cloud.x, cloud.y, cloud.r * 4.4, cloud.r * 1.2);
    wall.fillCircle(cloud.x - cloud.r * 0.5, cloud.y - cloud.r * 0.4, cloud.r);
    wall.fillCircle(cloud.x + cloud.r * 0.7, cloud.y - cloud.r * 0.2, cloud.r * 0.75);
    wall.fillStyle(COLOUR.hillFar).fillEllipse(stage.x + stage.w * 0.12, counterY + tall * 0.12, stage.w * 1.25, tall * 0.95);
    wall.fillStyle(COLOUR.hillNear).fillEllipse(stage.x + stage.w * 0.92, counterY + tall * 0.16, stage.w * 1.35, tall * 0.8);

    // Wooden frame. On a wide screen the plain wall goes on beside it.
    const left = stage.x;
    const right = stage.x + stage.w;
    wall.fillStyle(COLOUR.wall).fillRect(0, 0, width, beamY);
    if (left > 0) wall.fillRect(0, 0, left, counterY).fillRect(right, 0, width - right, counterY);
    wall.fillStyle(COLOUR.wood).fillRect(0, beamY - 12, width, 12);
    wall.fillStyle(COLOUR.woodLight).fillRect(left, beamY, POST, tall).fillRect(right - POST, beamY, POST, tall);
    wall.lineStyle(2, COLOUR.woodDark, 0.9);
    wall.lineBetween(0, beamY - 12, width, beamY - 12).lineBetween(0, beamY, width, beamY);
    wall.lineBetween(left + POST, beamY, left + POST, counterY).lineBetween(right - POST, beamY, right - POST, counterY);
  }

  private drawCounter({ width, height, counterY, stripY, stage }: Layout): void {
    const { counter } = this;
    const lip = Math.max(10, stage.h * 0.022);
    counter.clear();
    counter.fillStyle(COLOUR.woodLight).fillRect(0, counterY, width, stripY - counterY);
    counter.fillStyle(COLOUR.wood).fillRect(0, counterY, width, lip);
    counter.fillStyle(COLOUR.indigo).fillRect(0, stripY, width, height - stripY);
    counter.lineStyle(2.5, COLOUR.ink, 1);
    counter.lineBetween(0, counterY, width, counterY);
    counter.lineStyle(2, COLOUR.woodDark, 0.8);
    counter.lineBetween(0, counterY + lip, width, counterY + lip);
    counter.lineStyle(2.5, COLOUR.ink, 1);
    counter.lineBetween(0, stripY, width, stripY);
  }
}
