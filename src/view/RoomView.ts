import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import { COLOUR } from './palette';
import { DEPTH, type View } from './View';

/** Wall, window and wooden counter. Never moves, so it is drawn only when the layout changes. */
export class RoomView implements View {
  private readonly wall: Phaser.GameObjects.Graphics;
  private readonly counter: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.wall = scene.add.graphics().setDepth(DEPTH.room);
    this.counter = scene.add.graphics().setDepth(DEPTH.counter);
  }

  layout({ width, height, counterY, stage, cat, serve }: Layout): void {
    const { wall, counter } = this;
    const windowRadius = Math.min(stage.w * 0.42, (counterY - stage.y) * 0.48);
    const windowY = counterY - 100 * cat.scale;
    wall.clear();
    wall.fillStyle(COLOUR.wall).fillRect(0, 0, width, height);
    wall.fillStyle(COLOUR.wallLight).fillCircle(cat.x, windowY, windowRadius);
    wall.lineStyle(5, COLOUR.wallShade).strokeCircle(cat.x, windowY, windowRadius);

    const frontY = serve.y - serve.h / 2 - 6;
    counter.clear();
    counter.fillStyle(COLOUR.woodLight).fillRect(0, counterY, width, frontY - counterY);
    counter.lineStyle(2, COLOUR.wood, 0.45);
    for (const share of [0.17, 0.42, 0.71, 0.9]) {
      const y = counterY + (frontY - counterY) * share;
      counter.lineBetween(0, y, width, y + 3);
    }
    counter.fillStyle(COLOUR.wood).fillRect(0, frontY, width, height - frontY);
    counter.lineStyle(2.5, COLOUR.woodDark, 0.8);
    counter.lineBetween(0, counterY, width, counterY);
    counter.lineBetween(0, frontY, width, frontY);
  }

  update(): void {}

  destroy(): void {
    this.wall.destroy();
    this.counter.destroy();
  }
}
