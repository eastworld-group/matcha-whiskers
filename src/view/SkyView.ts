import type * as Phaser from 'phaser';
import { FIREWORKS } from '../config/content';
import type { Box, Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { Fireworks } from './Fireworks';
import { DEPTH, type DayView } from './View';

const { fireworks } = TUNING;

/** On the night of the big fireworks they bloom behind the tables. Every silky bowl sends up a big one. */
export class SkyView implements DayView {
  private readonly show: Fireworks;
  private readonly off: () => void;
  private sky: Box = { x: 0, y: 0, w: 1, h: 1 };
  private size = 1;
  private on = false;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, bloomed: (size: number) => void) {
    this.show = new Fireworks(scene, (size) => bloomed(size * fireworks.away));
    for (const image of this.show.images) image.setDepth(DEPTH.scenery + 1);
    this.off = bus.on('served', ({ paws }) => {
      if (this.on && paws === 3) this.show.launch(this.sky, this.size * fireworks.silky);
    });
  }

  layout({ view, density }: Layout): void {
    this.show.paint(density);
    this.size = view.h / fireworks.viewHeight;
    this.sky = { x: view.x, y: view.y + view.h * 0.19, w: view.w, h: view.h * 0.27 };
  }

  update({ day, screen }: DaySnapshot, dtMs: number): void {
    const on = FIREWORKS.has(day) && screen === 'service';
    if (!on && this.on) this.show.clear();
    this.on = on;
    if (on) this.show.update(dtMs / 1000, this.sky, fireworks.every, this.size);
  }

  destroy(): void {
    this.off();
    this.show.destroy();
  }
}
