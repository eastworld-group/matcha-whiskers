import type * as Phaser from 'phaser';
import { tablePlace, type Box, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { CALM, lerp, smooth } from './motion';
import { picture } from './pictures';
import { branchPlace, stripPlace, TWIGS } from './streetLayout';
import { DEPTH, type DayView } from './View';

const { bamboo } = TUNING.street9;
const colours = ['wish-1', 'wish-2', 'wish-3', 'wish-4', 'wish-5'] as const;

/** The count restores a saved day instantly. Only a fresh event flies.
 * Each twig owns its strip, so two wishes can arrive together. */
export class BranchView implements DayView {
  private readonly branch;
  private readonly strips;
  private readonly offs;
  private layoutNow!: Layout;
  private tables = 0;
  private readonly starts: Box[] = [];
  private clock = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.branch = picture(scene, 'branch').setDepth(DEPTH.scenery + 7).setVisible(false);
    this.strips = TWIGS.map((_, i) => ({
      image: picture(scene, colours[i % colours.length]!).setOrigin(0.5, 13 / 150).setVisible(false),
      knot: undefined as Box | undefined, table: -1, age: Infinity,
    }));
    this.offs = [
      bus.on('wish', ({ count, table }) => {
        const strip = this.strips[count - 1];
        if (!strip || CALM) return;
        strip.table = table;
        strip.age = 0;
      }),
      bus.on('screen', () => {
        for (const strip of this.strips) strip.age = Infinity;
      }),
    ];
  }

  layout(layout: Layout): void {
    this.layoutNow = layout;
    this.tables = 0;
  }

  private place(tables: number): void {
    this.tables = tables;
    const box = branchPlace(this.layoutNow, tables);
    this.branch.setPosition(box.x, box.y).setDisplaySize(box.w, box.h);
    this.starts.length = 0;
    for (let i = 0; i < tables; i++) this.starts.push(tablePlace(this.layoutNow, i, tables));
    this.strips.forEach((strip, i) => { strip.knot = stripPlace(box, i); });
  }

  update({ wishes, screen, tables, paused, recipe, home }: DaySnapshot, dtMs: number): void {
    const here = wishes !== null && screen === 'service';
    this.branch.setVisible(here);
    if (here && this.tables !== tables.length) this.place(tables.length);
    const dt = CALM || paused || recipe || home ? 0 : dtMs / 1000;
    this.clock += dt;
    for (let i = 0; i < this.strips.length; i++) {
      const strip = this.strips[i]!;
      const { image, knot } = strip;
      image.setVisible(here && i < wishes.count);
      if (!image.visible || !knot) {
        strip.age = Infinity;
        continue;
      }
      strip.age += dt;
      const start = this.starts[strip.table];
      const t = smooth(strip.age / bamboo.seconds);
      const flying = start && t < 1;
      const size = flying ? lerp(bamboo.near, 1, t) : 1;
      const sway = CALM ? 0 : bamboo.sway * Math.sin(this.clock * Math.PI * 2 / bamboo.period + i * bamboo.phase);
      // Pass in front of the guests but under all slips. Hang behind the queue.
      const depth = flying ? DEPTH.hatch - 1 : this.branch.depth + 0.01;
      if (image.depth !== depth) image.setDepth(depth);
      image.setRotation(sway).setDisplaySize(knot.w * size, knot.h * size);
      if (!flying) image.setPosition(knot.x, knot.y);
      else image.setPosition(lerp(start.x, knot.x, t),
        lerp(start.y - start.h, knot.y, t) - Math.sin(t * Math.PI) * this.layoutNow.view.h * bamboo.lift);
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const strip of this.strips) strip.image.destroy();
    this.branch.destroy();
  }
}
