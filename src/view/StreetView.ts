import type * as Phaser from 'phaser';
import { FIREWORKS, NIGHT } from '../config/content';
import type { Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box } from './ArtSheet';
import { CALM, follow, lerp } from './motion';
import { picture } from './pictures';
import { streetPlaces } from './streetLayout';
import { DEPTH, type DayView } from './View';

const { parade } = TUNING.street9;

export function evening(day: DaySnapshot): boolean {
  return day.screen === 'dayEnd' || day.ending || day.party > 0 || NIGHT.has(day.day) || FIREWORKS.has(day.day);
}

/** A small procession glimpsed beyond the gate. Nothing here takes input. */
export class StreetView implements DayView {
  private readonly art;
  private readonly lamps;
  private readonly fish;
  private readonly drum;
  private layoutNow!: Layout;
  private places!: ReturnType<typeof streetPlaces>;
  private tables = 0;
  private bamboo = false;
  private clock = 0;
  private glow = 0;

  constructor(scene: Phaser.Scene) {
    const art = this.art = new ArtSheet(scene);
    art.add('warm', box(32), pen => {
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, 32);
      light.addColorStop(0, '#fff6ae');
      light.addColorStop(1, 'rgba(255,198,93,0)');
      pen.fillStyle = light;
      pen.fillRect(-32, -32, 64, 64);
    });
    const prop = (key: 'street-lamp' | 'street-fish' | 'street-drum') =>
      picture(scene, key).setDepth(DEPTH.scenery + 1).setVisible(false);
    this.lamps = ['left', 'right'].map(() => ({
      image: prop('street-lamp'), halo: art.image('warm').setDepth(DEPTH.scenery + 1.1).setVisible(false),
    }));
    this.fish = prop('street-fish');
    this.drum = prop('street-drum');
  }

  layout(layout: Layout): void {
    this.layoutNow = layout;
    this.tables = 0;
  }

  private place(tables: number, bamboo: boolean): void {
    this.tables = tables;
    this.bamboo = bamboo;
    this.art.paint(this.layoutNow.density);
    const places = this.places = streetPlaces(this.layoutNow, tables, bamboo);
    this.lamps.forEach(({ image, halo }, i) => {
      const { x, y, w, h } = i ? places.right : places.left;
      image.setPosition(x, y).setDisplaySize(w, h);
      halo.setPosition(x, y - h / 4).setDisplaySize(h * parade.halo, h * parade.halo);
    });
    this.fish.setDisplaySize(places.fish.w, places.fish.h);
    this.drum.setDisplaySize(places.drum.w, places.drum.h);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const level = day.screen === 'service' && !day.tasting ? day.upgrades.street : 0;
    this.fish.setVisible(level >= 2);
    this.drum.setVisible(level >= 3);
    for (const { image, halo } of this.lamps) {
      image.setVisible(level >= 1);
      halo.setVisible(level >= 1);
    }
    if (!level) return;
    if (this.tables !== day.tables.length || this.bamboo !== !!day.wishes) this.place(day.tables.length, !!day.wishes);
    const dt = day.home || day.paused || day.recipe ? 0 : dtMs / 1000;
    this.glow = follow(this.glow, evening(day) ? 1 : 0, parade.ease, dt);
    if (!CALM) this.clock += dt * this.glow;
    const alpha = lerp(parade.pale, parade.lit, this.glow);
    for (const { image, halo } of this.lamps) {
      image.setAlpha(alpha);
      halo.setAlpha(this.glow * parade.warmth);
    }
    const { fish, drum, travel } = this.places;
    const roll = travel * Math.sin(this.clock * Math.PI * 2 / parade.seconds);
    this.fish.setPosition((level === 2 ? (fish.x + drum.x) / 2 : fish.x) + roll, fish.y).setAlpha(alpha);
    this.drum.setPosition(drum.x + roll, drum.y).setAlpha(alpha);
  }

  destroy(): void {
    for (const { image, halo } of this.lamps) {
      image.destroy();
      halo.destroy();
    }
    this.fish.destroy();
    this.drum.destroy();
    this.art.destroy();
  }
}
