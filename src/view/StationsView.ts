import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type Layout, onButton, stationPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import { freshPowder, nextDrink, nextTaste, type Taste } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, StationId } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line } from './ArtSheet';
import { follow } from './motion';
import { INK, PAINT } from './palette';
import { fit, owned, picture, swap } from './pictures';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;
const RADIUS = 50;
const MOST = 6;
/** Some drinks are named after what goes in, so the pictures for that are called differently. */
const iconOf = (station: StationId, upgrades: DaySnapshot['upgrades']): ArtName =>
  station === 'spring' ? 'spring-twig' : station === 'cheese' ? 'cheese-crock' : station === 'roast' ? 'hojicha-jar' : station === 'apple' ? 'apple-crate' : station === 'honey' ? 'honey-pot' : station === 'ube' ? 'ube-yam' : station === 'sugar' ? 'sugar-jar' : station === 'sesame' ? 'sesame-jar' : station === 'lemon' ? 'lemon-crate' : station === 'chestnut' ? 'chestnut-basket' : owned(station, upgrades);
/** Where each taste comes from. */
const FROM: Readonly<Record<Taste, StationId>> = { spring: 'spring', snowcheese: 'cheese', latte: 'milk', iced: 'ice', float: 'soda', strawberry: 'berry', honey: 'honey', hojicha: 'roast', ube: 'ube', sugar: 'sugar', sesame: 'sesame', lemon: 'lemon', chestnut: 'chestnut' };


/** Round buttons in thumb reach. The one the drink needs next glows softly. */
export class StationsView implements DayView {
  private readonly cross;
  private readonly art: ArtSheet;
  private readonly buttons: {
    readonly body: Phaser.GameObjects.Container;
    readonly glow: Phaser.GameObjects.Image;
    readonly icon: Phaser.GameObjects.Image;
    pressed: number;
    wiggle: number;
  }[];
  private readonly offs: (() => void)[];
  private screen: Layout | null = null;
  private stations: readonly StationId[] = [];
  private upgrades!: DaySnapshot['upgrades'];
  private held: StationId | null = null;
  private clock = 0;
  private scale = 1;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.art = new ArtSheet(scene);
    this.art.add('cancel', box(14), pen => {
      ellipse(pen, 0, 0, 11, 11);
      finish(pen, PAINT.cream, INK, 2);
      line(pen, [-4,-4,4,4], INK, 3);
      line(pen, [-4,4,4,-4], INK, 3);
    });
    this.cross = this.art.image('cancel').setDepth(DEPTH.ui + 1).setVisible(false);
    this.art.add('disc', box(54), (pen) => {
      ellipse(pen, 0, 0, RADIUS - 2, RADIUS - 2);
      finish(pen, PAINT.cream, INK, 3.4);
    });
    this.art.add('glow', box(60), (pen) => {
      ellipse(pen, 0, 0, 57, 57);
      finish(pen, PAINT.gold, null);
    });
    this.buttons = Array.from({ length: MOST }, () => {
      const glow = this.art.image('glow').setAlpha(0);
      const icon = picture(scene, 'sifter');
      const body = scene.add.container(0, 0, [glow, this.art.image('disc'), icon]).setDepth(DEPTH.ui).setVisible(false);
      return { body, glow, icon, pressed: 0, wiggle: 0 };
    });
    const bump = (station: StationId) => () => {
      const button = this.buttons[this.stations.indexOf(station)];
      if (button) button.pressed = 1.6;
    };
    this.offs = [
      bus.on('notYet', ({ what, index }) => {
        if (what === 'station' && index !== undefined && this.buttons[index]) this.buttons[index].wiggle = 1;
      }),
      bus.on('mix', ({ what, progress }) => (progress === 0 || progress === 1) && bump(what)()),
      bus.on('ice', bump('ice')),
      bus.on('roast', bump('roast')),
      bus.on('sift', bump('sifter')),
    ];
  }

  layout(layout: Layout): void {
    this.screen = layout;
    const { stations } = this;
    this.stations = [];
    if (stations.length > 0) this.place(stations);
  }

  cancelAt(x: number, y: number): boolean {
    return this.cross.visible && Math.hypot(x - this.cross.x, y - this.cross.y) <= TUNING.menuBoard.cancelRadius * this.cross.scaleX / this.art.unit;
  }

  stationAt(x: number, y: number): StationId | null {
    const { screen, stations } = this;
    if (!screen) return null;
    return stations.find((_, i) => onButton(stationPlace(screen, i, stations.length), x, y)) ?? null;
  }

  setHeld(station: StationId | null): void {
    this.held = station;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.upgrades = day.upgrades;
    if (day.stations !== this.stations) this.place(day.stations);
    const needed = neededStation(day);
    this.cross.setVisible(false);
    this.stations.forEach((station, i) => {
      const button = this.buttons[i]!;
      if (station === 'roast') {
        const jar = day.bowl.roast ? 'hojicha-open' : 'hojicha-jar';
        if (button.icon.texture.key !== jar) button.icon.setScale(fit(swap(button.icon, jar), 74, 66));
      }
      if (day.day >= 64 && day.bowl.mix?.what === station && station !== 'apple') {
        const edge = 34 * this.scale;
        this.cross.setPosition(button.body.x + edge, button.body.y - edge).setScale(this.screen!.ui * this.art.unit).setVisible(true);
      }
      button.body.setAlpha(station === 'roast' && !this.stations.includes('milk') ? 0.45 : 1);
      const wanted = station === needed;
      button.wiggle = Math.max(0, button.wiggle - dt * ui.wiggleSpeed);
      button.pressed = follow(button.pressed, this.held === station ? 1 : 0, ui.pressLag, dt);
      button.glow.setAlpha(follow(button.glow.alpha, wanted ? 0.75 + 0.25 * Math.sin(this.clock * ui.glowPulse) : 0, ui.glowLag, dt));
      button.body.setScale(this.scale * (1 - ui.pressDepth * button.pressed));
      button.body.rotation = Math.sin(button.wiggle * Math.PI * ui.wiggleTurns) * button.wiggle * ui.wiggleSway;
    });
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const { body } of this.buttons) body.destroy();
    this.cross.destroy();
    this.art.destroy();
  }

  private place(stations: readonly StationId[]): void {
    this.stations = stations;
    if (!this.screen) return;
    this.buttons.forEach(({ body, icon }, i) => {
      const station = stations[i];
      body.setVisible(!!station);
      if (!station) return;
      const place = stationPlace(this.screen!, i, stations.length);
      this.scale = place.w / (RADIUS * 2);
      body.setPosition(place.x, place.y);
      icon.setScale(fit(swap(icon, iconOf(station, this.upgrades)).setOrigin(0.5), 74, 66));
    });
    this.art.paint(this.scale * this.screen.density);
  }
}

/** The station that brings the guest's drink one step on, or null when it is only whisking or the player's own choice. */
export function neededStation({ screen, bowl, guests, target }: DaySnapshot): StationId | null {
  if (screen !== 'service' || bowl.mix || bowl.phase === 'served') return null;
  const guest = target < 0 ? undefined : guests.find(one => one.table === target);
  const taste = nextTaste(nextDrink(guest, bowl), bowl);
  if (taste === 'hojicha') return 'roast';
  // Brown powder that nobody asked for. Changing it back is still free.
  const asked = (drink: string) => guests.some(({ stage, order }) => stage !== 'eating' && stage !== 'leaving' && order.some(({ item, sent }) => !sent && item === drink));
  if (guest && bowl.roast && freshPowder(bowl) && nextDrink(guest) && !asked('hojicha')) return 'roast';
  if (bowl.phase === 'sift') return 'sifter';
  if (bowl.phase === 'pour') return 'kettle';
  if (bowl.foamStage < TUNING.serve.done) return null;
  // Once the jug is in the paw, the bowl is the next place to touch.
  if (bowl.roast) return bowl.phase === 'whisk' ? 'milk' : null;
  if (taste === 'snowcheese') return FROM[taste];
  return bowl.phase === 'whisk' && taste ? FROM[taste] : null;
}
