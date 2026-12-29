import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type Layout, onButton, stationPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import { isDrink, kindOf } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, DrinkId, GameEvents, StationId } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow } from './motion';
import { INK, PAINT } from './palette';
import { fit, picture, swap } from './pictures';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;
const RADIUS = 50;
const MOST = 6;
/** Two drinks are named after what goes in, so the pictures for that are called differently. */
const iconOf = (station: StationId): ArtName => (station === 'honey' ? 'honey-pot' : station === 'ube' ? 'ube-yam' : station);
/** What finishes each drink. */
const FINISH: Partial<Record<DrinkId, StationId>> = { latte: 'milk', iced: 'ice', float: 'soda', strawberry: 'berry', honey: 'honey', hojicha: 'roast', ube: 'ube' };

/** From the mildest to the strongest taste. */
const STRENGTH: readonly DrinkId[] = ['usucha', 'latte', 'iced', 'honey', 'hojicha', 'ube', 'strawberry', 'float'];

/** Round buttons in thumb reach. The one the drink needs next glows softly. */
export class StationsView implements DayView {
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
  private held: StationId | null = null;
  private clock = 0;
  private scale = 1;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.art = new ArtSheet(scene);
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
      bus.on('ice', bump('ice')),
      bus.on('fizz', bump('soda')),
      bus.on('berry', bump('berry')),
      bus.on('honey', bump('honey')),
      bus.on('roast', bump('roast')),
      bus.on('ube', bump('ube')),
      bus.on('sift', bump('sifter')),
    ];
  }

  layout(layout: Layout): void {
    this.screen = layout;
    const { stations } = this;
    this.stations = [];
    if (stations.length > 0) this.place(stations);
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
    if (day.stations !== this.stations) this.place(day.stations);
    const needed = neededStation(day);
    this.stations.forEach((station, i) => {
      const button = this.buttons[i]!;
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
      icon.setScale(fit(swap(icon, iconOf(station)).setOrigin(0.5), 74, 66));
    });
    this.art.paint(this.scale * this.screen.density);
  }
}

/** The station that brings the guest's drink one step on, or null when it is only whisking or the player's own choice. */
export function neededStation({ screen, bowl, guests, target }: DaySnapshot): StationId | null {
  if (screen !== 'service') return null;
  if (bowl.phase === 'sift') return 'sifter';
  if (bowl.phase === 'pour') return 'kettle';
  if (bowl.phase !== 'whisk' || bowl.foamStage < TUNING.serve.done) return null;
  const drink = guests.find((guest) => guest.table === target)?.order[0]?.item;
  if (!drink || !isDrink(drink)) return null;
  // The strongest taste names the drink (see `kindOf`), so what is already in the bowl may leave nothing to add.
  const made = STRENGTH.indexOf(kindOf(bowl));
  return made >= STRENGTH.indexOf(drink) ? null : (FINISH[drink] ?? null);
}
