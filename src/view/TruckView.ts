import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { DAYS, FIREWORKS, FOG, NIGHT, RAIN, SNOW, TIDE } from '../config/content';
import { ENDINGS } from '../config/story';
import type { Layout } from '../config/layout';
import type { DaySnapshot, GameEvents, StopId } from '../shared/types';
import { picture, swap } from './pictures';
import { follow } from './motion';
import { BranchView } from './BranchView';
import { StreetView, evening } from './StreetView';
import { LIGHT_FROM, lightPlace } from './streetLayout';
import { COLOUR } from './palette';
import { DEPTH, type DayView } from './View';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';

const ROOF = lightPlace(0, 0, 900);
type Image = Phaser.GameObjects.Image;

const BACKDROP: Readonly<Record<StopId, ArtName>> = { hills: 'wide-hills', tokyo: 'wide-tokyo', hokkaido: 'wide-hokkaido', fuji: 'wide-fuji', kyoto: 'wide-kyoto', nara: 'wide-nara', osaka: 'wide-osaka', okinawa: 'wide-okinawa', yame: 'wide-yame', hiroshima: 'wide-harbour', miyajima: 'wide-gate', nagano: 'wide-inn', aomori: 'wide-aomori', sendai: 'wide-sendai' };
const FOGGY: Partial<Record<StopId, ArtName>> = { fuji: 'wide-fuji-fog' };
/** Painted in the rain. Every other place only gets a cooler light. */
const RAINY: Partial<Record<StopId, ArtName>> = { okinawa: 'wide-okinawa-rain', yame: 'wide-yame-rain', miyajima: 'wide-gate-rain' };
/** The same place when the sea has gone away. */
const LOW: Partial<Record<StopId, ArtName>> = { miyajima: 'wide-gate-low' };
function outside(stop: StopId, day: number): ArtName {
  // The inn already has its own light. Queue only the painting for this day.
  if (NIGHT.has(day)) return stop === 'aomori' ? 'wide-aomori-night' : stop === 'sendai' ? 'wide-sendai-night' : 'wide-inn-night';
  if (stop === 'nagano' && SNOW[day] === 'heavy') return 'wide-inn-snow';
  return (TIDE[day] === 'low' && LOW[stop]) || (RAIN.has(day) && RAINY[stop]) || BACKDROP[stop];
}
/** Phaser's own clear picture. */
const NOTHING = '__DEFAULT';

/** What can lie outside the truck on this day. */
export function backdropsFor(day: number): readonly ArtName[] {
  const stop = DAYS.find((plan) => plan.day === day)?.stop;
  if (!stop) return [];
  const foggy = FOG[day] ? FOGGY[stop] : undefined;
  const low = TIDE[day] === 'falls' ? LOW[stop] : undefined;
  return [outside(stop, day), ...(foggy ? [foggy] : []), ...(low ? [low] : [])];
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
  private readonly street;
  private readonly branch;
  private readonly roofs: { rig: Image; light: Image }[] = [];
  private fitted = false;
  private readonly backdrop: Phaser.GameObjects.Image;
  /** The same place at low tide, coming through while the guests are served. */
  private readonly ebb: Phaser.GameObjects.Image;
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
    this.street = new StreetView(scene);
    this.branch = new BranchView(scene, bus);
    this.backdrop = scene.add.image(0, 0, NOTHING).setDepth(DEPTH.scenery).setVisible(false);
    this.ebb = scene.add.image(0, 0, NOTHING).setDepth(DEPTH.scenery + 0.01).setVisible(false);
    this.curtain = Array.from({ length: PIECES }, () => picture(scene, 'valance').setDepth(DEPTH.hatch));
    this.offs = [bus.on('guestArrived', () => (this.gust = 1)), bus.on('party', () => (this.gust = 1))];
    this.counter = scene.add.graphics().setDepth(DEPTH.sill);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.street.layout(layout);
    this.branch.layout(layout);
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

  update(snapshot: DaySnapshot, dtMs: number): void {
    this.street.update(snapshot, dtMs);
    this.branch.update(snapshot, dtMs);
    this.showLight(snapshot);
    const { stop, day, screen, storyLine, ending, served, totalGuests } = snapshot;
    const { curtainSeconds, curtainStretch, gustSeconds, gust } = TUNING.air;
    this.clock += dtMs / 1000;
    this.gust = Math.max(0, this.gust - dtMs / 1000 / gustSeconds);
    this.curtain.forEach((piece, i) => {
      if (!piece.visible) return;
      const flap = Math.sin(this.clock * 9 + i * 0.8) * this.gust * this.gust * gust;
      piece.scaleY = this.size * (1 + Math.sin((this.clock / curtainSeconds) * Math.PI * 2 + i * 0.9) * curtainStretch + flap);
    });
    this.showEbb(TIDE[day] === 'falls' ? LOW[stop] : undefined, screen === 'dayEnd' || ending ? 1 : totalGuests > 0 ? served / totalGuests : 0, dtMs / 1000);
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
    this.street.destroy();
    this.branch.destroy();
    if (this.roofs.length) this.scene.events.off('postupdate', this.followRigs, this);
    for (const { light } of this.roofs) light.destroy();
    this.backdrop.destroy();
    this.ebb.destroy();
    for (const off of this.offs) off();
    for (const piece of this.curtain) piece.destroy();
    this.counter.destroy();
  }

  /** The two outside views own the rigs. Find their bottom-centred pictures
   * once in Phaser's display list, keeping the lamp in the same moving layer
   * as its truck, immediately above the cab and behind the crew. */
  private attachRoof(layer: Phaser.GameObjects.Container): void {
    const { list } = layer;
    for (let i = list.length - 1; i >= 0; i--) {
      const object = list[i]!;
      if (object.type === 'Container') this.attachRoof(object as Phaser.GameObjects.Container);
      if (object.type !== 'Image') continue;
      const rig = object as Image;
      // Shop thumbnails are centred. The truck itself can already be driving away.
      if (rig.originY !== 1 || !rig.texture.key.startsWith('rig-')) continue;
      const light = picture(this.scene, 'big-light').setVisible(false);
      layer.addAt(light, i + 1);
      this.roofs.push({ rig, light });
    }
  }

  private showLight(day: DaySnapshot): void {
    this.fitted = day.day >= LIGHT_FROM && !!day.upgrades.bigLight;
    if (!this.fitted) return;
    if (!this.roofs.length) {
      for (const object of this.scene.children.list) {
        if (object.type !== 'Container') continue;
        const layer = object as Phaser.GameObjects.Container;
        if (layer.depth === DEPTH.home || layer.depth === DEPTH.dayEnd + 1) this.attachRoof(layer);
      }
      if (this.roofs.length) this.scene.events.on('postupdate', this.followRigs, this);
    }
    for (const { light } of this.roofs) swap(light, evening(day) ? 'big-light-on' : 'big-light');
  }

  /** Runs after both page views, including when only the home page is ticking. */
  private followRigs(): void {
    for (const { rig, light } of this.roofs) {
      light.setVisible(this.fitted && rig.visible);
      if (!light.visible) continue;
      light.setPosition(rig.x + ROOF.x * rig.scaleX, rig.y + ROOF.y * rig.scaleY)
        .setDisplaySize(ROOF.w * rig.scaleX, ROOF.h * rig.scaleY);
    }
  }

  /** The sea goes away a little with every guest, slower than anybody can see. */
  private showEbb(name: ArtName | undefined, out: number, dt: number): void {
    const { ebb } = this;
    const here = !!name && this.scene.textures.exists(name);
    if (!here) return void (ebb.visible && ebb.setVisible(false).setAlpha(0).setTexture(NOTHING));
    if (ebb.texture.key !== name) swap(ebb, name).setAlpha(out);
    const alpha = follow(ebb.alpha, out, TUNING.air.tideSeconds, dt);
    ebb.setAlpha(alpha).setVisible(alpha > 0.01).setPosition(this.backdrop.x, this.backdrop.y).setScale(this.backdrop.scaleX);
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
