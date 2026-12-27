import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type Layout, staffPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { picture, scaleFor } from './pictures';
import { DEPTH, type DayView } from './View';

const { staff: motion } = TUNING;

interface Helper {
  readonly id: 'soba' | 'sumi';
  readonly side: 0 | 1;
  readonly image: Phaser.GameObjects.Image;
  happy: number;
  hop: number;
  smiling: boolean;
  x: number;
  y: number;
  height: number;
}

/** Hired cats beside the stations. Each hops along with the chore they do. */
export class StaffView implements DayView {
  private readonly helpers: Helper[];
  private readonly offs: (() => void)[];
  private clock = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly stations: number) {
    const make = (id: Helper['id'], side: Helper['side']): Helper => ({
      id,
      side,
      image: picture(scene, `${id}-wait`).setDepth(DEPTH.ui).setVisible(false),
      happy: 0,
      hop: 0,
      smiling: false,
      x: 0,
      y: 0,
      height: 0,
    });
    const soba = make('soba', 0);
    const sumi = make('sumi', 1);
    this.helpers = [soba, sumi];
    const cheer = (helper: Helper) => {
      helper.happy = motion.happySeconds;
      helper.hop = 1;
    };
    this.offs = [
      bus.on('sift', () => cheer(soba)),
      bus.on('pourStart', () => cheer(sumi)),
      bus.on('guestServed', () => this.helpers.forEach(cheer)),
    ];
  }

  layout(layout: Layout): void {
    for (const helper of this.helpers) {
      const { x, y, height } = staffPlace(layout, helper.side, this.stations);
      helper.x = x;
      helper.y = y;
      helper.height = height;
    }
  }

  update({ screen, upgrades }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    for (const helper of this.helpers) {
      const { id, image, x, y, height } = helper;
      image.setVisible(screen !== 'story' && upgrades[id] > 0 && height > 0);
      if (!image.visible) continue;
      helper.happy = Math.max(0, helper.happy - dt);
      helper.hop = Math.max(0, helper.hop - dt / motion.hopSeconds);
      if (helper.smiling !== helper.happy > 0) {
        helper.smiling = helper.happy > 0;
        const name: ArtName = `${id}-${helper.smiling ? 'happy' : 'wait'}`;
        image.setTexture(name);
      }
      const breath = motion.breath * Math.sin((this.clock / motion.breathSeconds + helper.side / 2) * Math.PI * 2);
      const scale = scaleFor(image, height);
      // Stretches up from the shelf, so the paws never leave it.
      image.setPosition(x, y).setScale(scale, scale * (1 + breath + motion.hop * Math.sin(helper.hop * Math.PI)));
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const { image } of this.helpers) image.destroy();
  }
}
