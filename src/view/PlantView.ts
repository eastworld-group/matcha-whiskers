import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type Layout, onButton, pawPlace, plantPlace, trayPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import { spoiled } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, DrinkId, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow, lerp, pop, smooth } from './motion';
import { INK, PAINT } from './palette';
import { fit, picture, served, swap } from './pictures';
import { label, sharpen, textScale } from './text';
import { DEPTH, type DayView } from './View';

const { plant: motion, ui } = TUNING;
const SIZES: readonly ArtName[] = ['plant-0', 'plant-1', 'plant-2', 'plant-3'];
const TAG = { w: 78, h: 24 };

/** How big the plant is after this many waterings: a number for `SIZES`. */
export const sizeOf = (waterings: number): number => motion.grows.filter((from) => waterings >= from).length;

/** The little tea plant beside the paw button. A drink that went wrong is poured out here, and the plant grows from it. */
export class PlantView implements DayView {
  private readonly art: ArtSheet;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly plant: Phaser.GameObjects.Image;
  private readonly cup: Phaser.GameObjects.Image;
  private readonly tag: Phaser.GameObjects.Container;
  private readonly words: Phaser.GameObjects.Text;
  private readonly offs: (() => void)[];
  private place: Layout | null = null;
  private held = false;
  private shows = false;
  private clock = 0;
  private wiggle = 0;
  private hop = 0;
  private press = 0;
  /** Seconds in which one more tap pours out a good drink. */
  private asks = 0;
  /** How far the cup is on its way, and where it started. 1 when there is none. */
  private way = 1;
  private readonly from = { x: 0, y: 0 };
  /** What is poured out, and the tray it stood on, or -1 for the big bowl. */
  private poured: { tray: number; item: DrinkId } = { tray: -1, item: 'usucha' };
  private size = -1;
  private grown = 1;
  /** How far the little tag is open, 0 to 1. */
  private open = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('glow', box(54), (pen) => {
      ellipse(pen, 0, 0, 50, 50);
      finish(pen, PAINT.gold, null);
    });
    art.add('tag', box(TAG.w / 2 + 2, TAG.h / 2 + 2), (pen) => {
      pen.beginPath();
      pen.roundRect(-TAG.w / 2, -TAG.h / 2, TAG.w, TAG.h, TAG.h / 2);
      finish(pen, '#fffdf6', INK, 2.2);
    });
    this.glow = art.image('glow').setDepth(DEPTH.kitchen).setAlpha(0);
    this.plant = picture(scene, SIZES[0]!).setDepth(DEPTH.kitchen + 0.1);
    this.cup = picture(scene, 'bowl-1').setOrigin(0.5).setDepth(DEPTH.effects).setVisible(false);
    this.words = label(scene, 13);
    this.tag = scene.add.container(0, 0, [art.image('tag'), this.words]).setDepth(DEPTH.ui).setVisible(false).setScale(0);
    this.offs = [
      bus.on('notYet', ({ what, index }) => {
        if (what !== 'out') return;
        this.wiggle = 1;
        this.asks = index === undefined ? 0 : motion.sure;
      }),
      bus.on('pouredOut', (poured) => {
        this.poured = poured;
        this.way = 0;
        this.asks = 0;
      }),
      bus.on('sent', () => (this.asks = 0)),
      bus.on('parked', () => (this.asks = 0)),
      bus.on('screen', () => {
        this.way = 1;
        this.asks = this.hop = 0;
      }),
    ];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
    sharpen([this.words], layout.density);
  }

  at(x: number, y: number): boolean {
    return this.shows && !!this.place && onButton(plantPlace(this.place), x, y);
  }

  setHeld(button: string | null): void {
    this.held = button === 'out';
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { place, plant, glow, tag, cup } = this;
    if (!place) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    this.shows = day.screen === 'service' && !day.tasting;
    for (const image of [plant, glow]) image.setVisible(this.shows);
    if (!this.shows) {
      tag.setVisible(false);
      cup.setVisible(false);
      return;
    }
    const { x, y, w, h } = plantPlace(place);
    const useless = spoiled(day);
    this.asks = Math.max(0, this.asks - dt);
    this.wiggle = Math.max(0, this.wiggle - dt * ui.wiggleSpeed);
    this.press = follow(this.press, this.held ? 1 : 0, ui.pressLag, dt);
    this.showCup(day, x, y - h * 0.3, h, dt);

    // It only grows once the water has arrived.
    const size = sizeOf(day.plant);
    if (size !== this.size && this.way >= 1) {
      this.grown = this.size < 0 ? 1 : 0;
      this.size = size;
      swap(plant, SIZES[size]!);
    }
    this.grown = Math.min(1, this.grown + dt * 2);
    this.hop = Math.max(0, this.hop - dt * motion.hopSpeed);
    const beat = useless ? 0.5 + 0.5 * Math.sin(this.clock * ui.glowPulse) : 0;
    const squash = Math.sin(this.hop * Math.PI * 3) * this.hop * motion.hop;
    const scale = fit(plant, w, h) * (0.8 + 0.2 * pop(this.grown)) * (1 + beat * 0.05) * (1 - ui.pressDepth * this.press);
    plant.setPosition(x, y + h / 2).setScale(scale * (1 - squash), scale * (1 + squash));
    plant.setRotation(Math.sin(this.clock * 1.3) * 0.015 + Math.sin(this.wiggle * Math.PI * ui.wiggleTurns) * this.wiggle * ui.wiggleSway * 0.6);
    glow.setPosition(x, y).setScale((Math.max(w, h) / 88) * this.art.unit * (1 + 0.06 * beat));
    glow.setAlpha(follow(glow.alpha, useless ? 0.6 + 0.3 * beat : 0, ui.glowLag, dt));

    const text = this.asks > 0 ? 'Tap again' : useless ? 'Pour out' : '';
    if (text && this.words.text !== text) this.words.setText(text);
    this.open = follow(this.open, text ? 1 : 0, ui.pressLag * 1.5, dt);
    // Between the plant and the paw button, so that it covers no food and never leaves the screen.
    const paw = pawPlace(place);
    const grown = textScale(place);
    const right = place.right.x + place.right.w;
    tag.setVisible(this.open > 0.04).setScale(this.open * grown).setPosition(Math.min(x, right - (TAG.w / 2) * grown), (y + h / 2 + paw.y - paw.h / 2) / 2);
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const image of [this.glow, this.plant, this.cup]) image.destroy();
    this.tag.destroy();
    this.art.destroy();
  }

  /** The bowl flies over, tips and is gone. */
  private showCup(day: DaySnapshot, x: number, y: number, h: number, dt: number): void {
    const { cup, from, place } = this;
    cup.setVisible(this.way < 1);
    if (this.way >= 1) return;
    if (this.way === 0) {
      const { tray, item } = this.poured;
      swap(cup, served(item, day.upgrades)).setOrigin(0.5);
      const start = tray < 0 ? place!.bowl : trayPlace(place!, tray, day.trays.length, day.goal.feat === 'pair');
      from.x = start.x;
      from.y = start.y;
    }
    this.way = Math.min(1, this.way + dt / motion.pourSeconds);
    const t = smooth(Math.min(1, this.way / 0.7));
    const tip = smooth((this.way - 0.6) / 0.4);
    cup.setPosition(lerp(from.x, x - h * 0.3, t), lerp(from.y, y - h * 0.3, t) - Math.sin(t * Math.PI) * h * motion.arc);
    cup.setScale(fit(cup, h * 0.8, h * 0.8) * lerp(1.5, 1, t)).setRotation(tip * motion.tip).setAlpha(1 - smooth((this.way - 0.85) / 0.15));
    if (this.way >= 1) this.hop = 1;
  }
}
