import type * as Phaser from 'phaser';
import { type Layout, onButton, stationPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, Phase, StationId } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow } from './motion';
import { picture } from './pictures';
import { INK, LEVELS, PAINT } from './palette';
import { DEPTH, type DayView } from './View';

const NEEDED: Partial<Record<Phase, StationId>> = { sift: 'sifter', pour: 'kettle' };
const { ui } = TUNING;
const RADIUS = 50;

interface Button {
  readonly station: StationId;
  readonly body: Phaser.GameObjects.Container;
  readonly glow: Phaser.GameObjects.Image;
  readonly icon: Phaser.GameObjects.Image;
  /** Coloured rims, one for each level bought. */
  readonly rims: readonly Phaser.GameObjects.Image[];
  pressed: number;
}

/** Round buttons in thumb reach. The one that is needed next glows softly. */
export class StationsView implements DayView {
  private readonly art: ArtSheet;
  private readonly buttons: Button[];
  private readonly off: () => void;
  private screen: Layout | null = null;
  private held: StationId | null = null;
  private wiggle = 0;
  private clock = 0;
  private scale = 1;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, stations: readonly StationId[]) {
    this.art = new ArtSheet(scene);
    this.art.add('disc', box(54), (pen) => {
      ellipse(pen, 0, 0, RADIUS - 2, RADIUS - 2);
      finish(pen, PAINT.cream, INK, 3.4);
    });
    this.art.add('glow', box(60), (pen) => {
      ellipse(pen, 0, 0, 55, 55);
      finish(pen, PAINT.gold, null);
    });
    LEVELS.forEach((colour, i) => {
      this.art.add(`rim${i}`, box(54), (pen) => {
        ellipse(pen, 0, 0, RADIUS - 6, RADIUS - 6);
        finish(pen, null, colour, 6);
      });
    });
    this.buttons = stations.map((station) => {
      const glow = this.art.image('glow');
      const icon = picture(scene, station);
      const rims = station === 'kettle' ? LEVELS.map((_, i) => this.art.image(`rim${i}`).setVisible(false)) : [];
      const body = scene.add.container(0, 0, [glow, this.art.image('disc'), ...rims, icon]).setDepth(DEPTH.ui);
      return { station, body, glow, icon, rims, pressed: 0 };
    });
    this.off = bus.on('notYet', ({ what }) => what === 'station' && (this.wiggle = 1));
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.buttons.forEach(({ body, icon }, i) => {
      const place = stationPlace(layout, i, this.buttons.length);
      this.scale = place.w / (RADIUS * 2);
      body.setPosition(place.x, place.y);
      icon.setScale(Math.min(74 / icon.width, 66 / icon.height));
    });
    this.art.paint(this.scale * layout.density);
  }

  stationAt(x: number, y: number): StationId | null {
    const { screen, buttons } = this;
    if (!screen) return null;
    const found = buttons.findIndex((_, i) => onButton(stationPlace(screen, i, buttons.length), x, y));
    return buttons[found]?.station ?? null;
  }

  setHeld(station: StationId | null): void {
    this.held = station;
  }

  update({ screen, bowl, served, totalGuests, upgrades }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.wiggle = Math.max(0, this.wiggle - dt * ui.wiggleSpeed);
    const needed = screen === 'service' && served < totalGuests ? NEEDED[bowl.phase] : undefined;
    for (const button of this.buttons) {
      const wanted = button.station === needed;
      for (let i = 0; i < button.rims.length; i++) button.rims[i]!.setVisible(i + 1 === upgrades.kettle);
      button.pressed = follow(button.pressed, this.held === button.station ? 1 : 0, ui.pressLag, dt);
      button.glow.setAlpha(follow(button.glow.alpha, wanted ? 0.75 + 0.25 * Math.sin(this.clock * ui.glowPulse) : 0, ui.glowLag, dt));
      button.body.setScale(this.scale * (1 - ui.pressDepth * button.pressed));
      button.body.rotation = wanted ? Math.sin(this.wiggle * Math.PI * ui.wiggleTurns) * this.wiggle * ui.wiggleSway : 0;
    }
  }

  destroy(): void {
    this.off();
    for (const { body } of this.buttons) body.destroy();
    this.art.destroy();
  }
}
