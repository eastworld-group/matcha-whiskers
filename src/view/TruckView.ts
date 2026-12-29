import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { DAYS, FIREWORKS, FOG, RAIN } from '../config/content';
import { ENDINGS } from '../config/story';
import type { Layout } from '../config/layout';
import type { DaySnapshot, GameEvents, StopId } from '../shared/types';
import { picture, swap } from './pictures';
import { COLOUR } from './palette';
import { DEPTH, type DayView } from './View';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';

const BACKDROP: Readonly<Record<StopId, ArtName>> = { hills: 'wide-hills', tokyo: 'wide-tokyo', hokkaido: 'wide-hokkaido', fuji: 'wide-fuji', kyoto: 'wide-kyoto', nara: 'wide-nara', osaka: 'wide-osaka', okinawa: 'wide-okinawa', yame: 'wide-yame' };
const FOGGY: Partial<Record<StopId, ArtName>> = { fuji: 'wide-fuji-fog' };
/** Painted in the rain. Every other place only gets a cooler light. */
const RAINY: Partial<Record<StopId, ArtName>> = { okinawa: 'wide-okinawa-rain', yame: 'wide-yame-rain' };
const outside = (stop: StopId, day: number): ArtName => (RAIN.has(day) && RAINY[stop]) || BACKDROP[stop];
/** Phaser's own clear picture. */
const NOTHING = '__DEFAULT';

/** What can lie outside the truck on this day. */
export function backdropsFor(day: number): readonly ArtName[] {
  const stop = DAYS.find((plan) => plan.day === day)?.stop;
  if (!stop) return [];
  const foggy = FOG[day] ? FOGGY[stop] : undefined;
  return [outside(stop, day), ...(foggy ? [foggy] : [])];
}

/** Where the terrace floor starts in the painted backdrops, from the top. */
const HORIZON = 0.45;
/** The same line in the view over the counter. */
const FLOOR = 0.55;
/** Height of the short curtain, as a share of the view, and how many pieces it can take to cross the widest screen. */
const CURTAIN = 0.17;
const PIECES = 16;
/** The counter's rounded edge, in pixels. */
const EDGE = 9;

/** The truck around the player: what lies outside, the short curtain along the top, and the counter. */
export class TruckView implements DayView {
  private readonly backdrop: Phaser.GameObjects.Image;
  /** The curtain hangs in pieces that swing on their own. */
  private readonly curtain: readonly Phaser.GameObjects.Image[];
  private readonly offs: (() => void)[];
  private readonly counter: Phaser.GameObjects.Graphics;
  private clock = 0;
  private gust = 0;
  private size = 1;
  private place: Layout | null = null;
  private light: number = 0xffffff;
  private shown: ArtName | null = null;

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.backdrop = scene.add.image(0, 0, NOTHING).setDepth(DEPTH.scenery).setVisible(false);
    this.curtain = Array.from({ length: PIECES }, () => picture(scene, 'valance').setDepth(DEPTH.hatch));
    this.offs = [bus.on('guestArrived', () => (this.gust = 1)), bus.on('party', () => (this.gust = 1))];
    this.counter = scene.add.graphics().setDepth(DEPTH.sill);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.fitBackdrop();
    const { width, height, view, kitchenY, bowl } = layout;
    const first = this.curtain[0]!;
    this.size = (view.h * CURTAIN) / first.height;
    const w = first.width * this.size;
    this.curtain.forEach((piece, i) => piece.setVisible(i * w < width).setPosition(i * w, 0).setScale(this.size));
    const g = this.counter.clear();
    g.fillStyle(COLOUR.wall).fillRect(0, kitchenY, width, height - kitchenY);
    g.fillStyle(COLOUR.woodLight).fillRect(0, kitchenY, width, EDGE);
    g.lineStyle(2.4, COLOUR.ink).lineBetween(0, kitchenY, width, kitchenY);
    g.lineStyle(1.6, COLOUR.woodDark, 0.55).lineBetween(0, kitchenY + EDGE, width, kitchenY + EDGE);
    // A cloth under the bowl, in the colour of the curtain.
    const half = bowl.rx * 1.34;
    const top = kitchenY + EDGE + 7;
    g.fillStyle(COLOUR.indigo).fillRoundedRect(bowl.x - half, top, half * 2, height - top + 30, 16);
    g.lineStyle(2, COLOUR.wallLight, 0.8).strokeRoundedRect(bowl.x - half + 6, top + 6, half * 2 - 12, height - top + 30, 12);
  }

  update({ stop, day, screen, storyLine, ending }: DaySnapshot, dtMs: number): void {
    const { curtainSeconds, curtainStretch, gustSeconds, gust } = TUNING.air;
    this.clock += dtMs / 1000;
    this.gust = Math.max(0, this.gust - dtMs / 1000 / gustSeconds);
    this.curtain.forEach((piece, i) => {
      if (!piece.visible) return;
      const flap = Math.sin(this.clock * 9 + i * 0.8) * this.gust * this.gust * gust;
      piece.scaleY = this.size * (1 + Math.sin((this.clock / curtainSeconds) * Math.PI * 2 + i * 0.9) * curtainStretch + flap);
    });
    const fog = FOG[day];
    const clear = screen === 'dayEnd' || (ending && storyLine >= sunriseOf(day));
    const hidden = fog === 'stays' || (fog === 'lifts' && !clear);
    const light = FIREWORKS.has(day) ? COLOUR.night : RAIN.has(day) && !RAINY[stop] ? COLOUR.rain : 0xffffff;
    if (light !== this.light) this.backdrop.setTint((this.light = light));
    const wish = (hidden && FOGGY[stop]) || outside(stop, day);
    if (wish === this.shown) return;
    // It may still be on its way, and the one before is about to go.
    const here = this.scene.textures.exists(wish);
    this.shown = here ? wish : null;
    this.backdrop.setVisible(here);
    if (!here) return void this.backdrop.setTexture(NOTHING);
    swap(this.backdrop, wish);
    this.fitBackdrop();
  }

  destroy(): void {
    this.backdrop.destroy();
    for (const off of this.offs) off();
    for (const piece of this.curtain) piece.destroy();
    this.counter.destroy();
  }

  /** Fills the screen above the counter, with the floor always starting at the same height. */
  private fitBackdrop(): void {
    if (!this.place || !this.shown) return;
    const { view, width } = this.place;
    const tall = view.y + view.h;
    const floor = view.y + view.h * FLOOR;
    const { width: w, height: h } = this.backdrop;
    const scale = Math.max(width / w, floor / (h * HORIZON), (tall - floor) / (h * (1 - HORIZON)));
    this.backdrop.setScale(scale).setPosition(width / 2, floor - h * HORIZON * scale);
  }
}

/** The line of the evening story with which the clouds let go. */
function sunriseOf(day: number): number {
  return ENDINGS[day]?.findIndex(({ shot }) => shot === 'sunrise') ?? 0;
}
