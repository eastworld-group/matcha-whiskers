import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import type { DaySnapshot, StopId } from '../shared/types';
import { picture, swap } from './pictures';
import { COLOUR } from './palette';
import { DEPTH, type DayView } from './View';

const BACKDROP: Readonly<Record<StopId, 'bg-hills' | 'bg-tokyo'>> = { hills: 'bg-hills', tokyo: 'bg-tokyo' };
/** Where the terrace floor starts in the painted backdrops, from the top. */
const HORIZON = 0.55;
/** The same line in the view through the window. */
const FLOOR = 0.5;

/** The truck around the player: what lies outside, the open hatch, the sill and the kitchen. */
export class TruckView implements DayView {
  private readonly backdrop: Phaser.GameObjects.Image;
  private readonly hatch: Phaser.GameObjects.Image;
  private readonly sill: Phaser.GameObjects.Graphics;
  private place: Layout | null = null;
  private stop: StopId = 'hills';

  constructor(scene: Phaser.Scene) {
    this.backdrop = picture(scene, 'bg-hills').setDepth(DEPTH.scenery);
    this.hatch = picture(scene, 'hatch').setDepth(DEPTH.hatch);
    this.sill = scene.add.graphics().setDepth(DEPTH.sill);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.fitBackdrop();
    const { width, height, view, stripY, kitchenY, stage } = layout;
    const sillY = view.y + view.h;
    // The hatch is a little wider than the window, so its struts stand at the edges.
    this.hatch.setPosition(stage.x + stage.w / 2, view.y - 6).setScale((stage.w * 1.02) / this.hatch.width);
    const g = this.sill.clear();
    g.fillStyle(COLOUR.wall).fillRect(0, sillY, width, height - sillY);
    g.fillStyle(COLOUR.woodLight).fillRect(0, sillY, width, kitchenY - sillY);
    g.fillStyle(COLOUR.wood).fillRect(0, kitchenY - 7, width, 7);
    g.fillStyle(COLOUR.indigo).fillRect(0, stripY, width, height - stripY);
    g.lineStyle(2.4, COLOUR.ink);
    for (const y of [sillY, kitchenY, stripY]) g.lineBetween(0, y, width, y);
    // The header above the hatch, and the truck's wall beside the window on wide screens.
    g.fillStyle(COLOUR.wall).fillRect(0, 0, width, view.y);
    g.lineBetween(0, view.y, width, view.y);
    if (stage.x > 1) {
      for (const x of [0, stage.x + stage.w]) g.fillStyle(COLOUR.wall).fillRect(x, view.y, stage.x, view.h);
      for (const x of [stage.x, stage.x + stage.w]) g.lineBetween(x, view.y, x, sillY);
    }
  }

  update({ stop }: DaySnapshot): void {
    if (stop === this.stop) return;
    this.stop = stop;
    swap(this.backdrop, BACKDROP[stop]);
    this.fitBackdrop();
  }

  destroy(): void {
    this.backdrop.destroy();
    this.hatch.destroy();
    this.sill.destroy();
  }

  /** Fills the window, with the floor always starting at the same height. */
  private fitBackdrop(): void {
    if (!this.place) return;
    const { view } = this.place;
    const { width, height } = this.backdrop;
    const scale = Math.max(view.w / width, (view.h * FLOOR) / (height * HORIZON), (view.h * (1 - FLOOR)) / (height * (1 - HORIZON)));
    this.backdrop.setScale(scale).setPosition(view.x + view.w / 2, view.y + view.h * FLOOR - height * HORIZON * scale);
  }
}
