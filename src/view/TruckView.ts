import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { DAYS, FIREWORKS, FOG } from '../config/content';
import { ENDINGS } from '../config/story';
import type { Layout } from '../config/layout';
import type { DaySnapshot, GameEvents, StopId } from '../shared/types';
import { picture, swap } from './pictures';
import { COLOUR } from './palette';
import { DEPTH, type DayView } from './View';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';

const BACKDROP: Readonly<Record<StopId, ArtName>> = { hills: 'bg-hills', tokyo: 'bg-tokyo', hokkaido: 'bg-hokkaido', fuji: 'bg-fuji', kyoto: 'bg-kyoto', osaka: 'bg-osaka' };
const FOGGY: Partial<Record<StopId, ArtName>> = { fuji: 'bg-fuji-fog' };
/** Phaser's own clear picture. */
const NOTHING = '__DEFAULT';

/** What can lie outside the truck on this day. */
export function backdropsFor(day: number): readonly ArtName[] {
  const stop = DAYS.find((plan) => plan.day === day)?.stop;
  if (!stop) return [];
  const foggy = FOG[day] ? FOGGY[stop] : undefined;
  return [BACKDROP[stop], ...(foggy ? [foggy] : [])];
}

/** Where the terrace floor starts in the painted backdrops, from the top. */
const HORIZON = 0.55;
/** The same line in the view through the window. */
const FLOOR = 0.5;
/** Height of the curtain rod in the hatch picture. */
const ROD = 60;

/** The truck around the player: what lies outside, the open hatch, the sill and the kitchen. */
export class TruckView implements DayView {
  private readonly backdrop: Phaser.GameObjects.Image;
  private readonly hatch: Phaser.GameObjects.Image;
  /** The curtain hangs in front of the hatch in three pieces that swing on their own. */
  private readonly curtain: readonly Phaser.GameObjects.Image[];
  private readonly offs: (() => void)[];
  private readonly sill: Phaser.GameObjects.Graphics;
  private clock = 0;
  private gust = 0;
  private size = 1;
  private place: Layout | null = null;
  private late = false;
  private shown: ArtName | null = null;

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.backdrop = scene.add.image(0, 0, NOTHING).setDepth(DEPTH.scenery).setVisible(false);
    this.hatch = picture(scene, 'hatch').setDepth(DEPTH.hatch);
    this.curtain = (['curtain-1', 'curtain-2', 'curtain-3'] as const).map((name) => picture(scene, name).setDepth(DEPTH.hatch + 0.1));
    this.offs = [bus.on('guestArrived', () => (this.gust = 1)), bus.on('party', () => (this.gust = 1))];
    this.sill = scene.add.graphics().setDepth(DEPTH.sill);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.fitBackdrop();
    const { width, height, view, stripY, kitchenY, stage } = layout;
    const sillY = view.y + view.h;
    // The hatch is a little wider than the window, so its struts stand at the edges.
    this.hatch.setPosition(stage.x + stage.w / 2, view.y - 6).setScale((this.size = (stage.w * 1.02) / this.hatch.width));
    this.curtain.forEach((piece, i) => piece.setPosition(this.hatch.x + (i - 1) * 200 * this.size, this.hatch.y + ROD * this.size));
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

  update({ stop, day, screen, storyLine, ending }: DaySnapshot, dtMs: number): void {
    const { curtain, curtainSeconds, curtainStretch, gust, gustSeconds } = TUNING.air;
    this.clock += dtMs / 1000;
    this.gust = Math.max(0, this.gust - dtMs / 1000 / gustSeconds);
    this.curtain.forEach((piece, i) => {
      const wave = Math.sin((this.clock / curtainSeconds + i * 0.13) * Math.PI * 2);
      const flap = Math.sin(this.clock * 9 + i * 0.8) * this.gust * this.gust * gust;
      piece.setRotation(wave * curtain + flap).setScale(this.size, this.size * (1 + Math.sin((this.clock / curtainSeconds) * 9 + i) * curtainStretch - Math.abs(flap)));
    });
    const fog = FOG[day];
    const clear = screen === 'dayEnd' || (ending && storyLine >= sunriseOf(day));
    const hidden = fog === 'stays' || (fog === 'lifts' && !clear);
    const late = FIREWORKS.has(day);
    if (late !== this.late) this.backdrop.setTint((this.late = late) ? COLOUR.night : 0xffffff);
    const wish = (hidden && FOGGY[stop]) || BACKDROP[stop];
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
    this.hatch.destroy();
    for (const off of this.offs) off();
    for (const piece of this.curtain) piece.destroy();
    this.sill.destroy();
  }

  /** Fills the window, with the floor always starting at the same height. */
  private fitBackdrop(): void {
    if (!this.place || !this.shown) return;
    const { view } = this.place;
    const { width, height } = this.backdrop;
    const scale = Math.max(view.w / width, (view.h * FLOOR) / (height * HORIZON), (view.h * (1 - FLOOR)) / (height * (1 - HORIZON)));
    this.backdrop.setScale(scale).setPosition(view.x + view.w / 2, view.y + view.h * FLOOR - height * HORIZON * scale);
  }
}

/** The line of the evening story with which the clouds let go. */
function sunriseOf(day: number): number {
  return ENDINGS[day]?.findIndex(({ shot }) => shot === 'sunrise') ?? 0;
}
