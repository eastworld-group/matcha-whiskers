import type * as Phaser from 'phaser';
import {
  cakePlace, grillPlace, guestPlace, kittenPlace, type Layout, onButton, pawPlace, railPlace, staffPlace, trayPlace,
} from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, Parcel } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { clamp01, follow, lerp, pop, smooth } from './motion';
import { PAINT } from './palette';
import { blink, fit, picture, scaleFor, served, swap } from './pictures';
import { SoftCat } from './SoftCat';
import { DEPTH, type DayView } from './View';

const { kitchen: motion, ui, staff: crew } = TUNING;
const TRAYS = 2;
const PARCELS = 6;
type Image = Phaser.GameObjects.Image;

export type KitchenButton = 'paw' | 'grill' | 'cake' | 'kitten' | `tray-${number}`;

interface Flyer {
  readonly image: Image;
  id: number;
  x: number;
  y: number;
}

interface Helper {
  readonly cat: SoftCat;
  readonly name: 'soba' | 'sumi';
  readonly side: 0 | 1;
  happy: number;
  shown: number;
}

/** The sill and the counter around the bowl: trays, grill, the paw button, things on their way to Chasen, the crew and the kitten. */
export class KitchenView implements DayView {
  private readonly art: ArtSheet;
  private readonly trays: { readonly tray: Image; readonly cup: Image; pop: number; wiggle: number; id: number }[];
  private readonly grill: Image;
  private readonly skewer: Image;
  private stand = { x: 0, y: 0, w: 0, height: 0 };
  private readonly cake: Image;
  private readonly cakeGlow: Image;
  private cakePop = 1;
  private cakeWiggle = 0;
  private readonly glow: Image;
  private readonly timer: Phaser.GameObjects.Graphics;
  private readonly steam: readonly Image[];
  private readonly paw: Image;
  private readonly pawGlow: Image;
  private readonly flyers: Flyer[];
  private readonly kitten: Image;
  private readonly helpers: Helper[];
  private readonly offs: (() => void)[];
  private place!: Layout;
  private clock = 0;
  private count = 0;
  private kept: DaySnapshot['trays'] = [];
  private pawWiggle = 0;
  private grillWiggle = 0;
  private goldenAge = 1;
  private kittenShown = 0;
  private held: string | null = null;
  private press = 0;
  /** Where the parcel that was sent last came from. */
  private readonly origin = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    art.add('glow', box(54), (pen) => {
      ellipse(pen, 0, 0, 50, 50);
      finish(pen, PAINT.gold, null);
    });
    art.add('steam', box(10, 14), (pen) => {
      pen.beginPath();
      pen.moveTo(0, 11);
      pen.bezierCurveTo(-8, 4, 8, -3, 0, -11);
      finish(pen, null, '#fffdf6', 5);
    });
    this.trays = Array.from({ length: TRAYS }, () => ({
      tray: picture(scene, 'tray').setDepth(DEPTH.trays),
      cup: picture(scene, 'usucha').setDepth(DEPTH.trays + 1).setVisible(false),
      pop: 1, wiggle: 0, id: 0,
    }));
    this.glow = art.image('glow').setDepth(DEPTH.kitchen).setVisible(false);
    this.grill = picture(scene, 'grill').setDepth(DEPTH.kitchen);
    this.skewer = picture(scene, 'dango-raw').setDepth(DEPTH.kitchen + 0.1).setVisible(false);
    this.cakeGlow = art.image('glow').setDepth(DEPTH.trays - 0.1).setVisible(false);
    this.cake = picture(scene, 'cake-3').setDepth(DEPTH.trays).setVisible(false);
    this.steam = [0, 1].map(() => art.image('steam').setDepth(DEPTH.kitchen + 0.2).setVisible(false));
    this.timer = scene.add.graphics().setDepth(DEPTH.kitchen + 0.2);
    this.pawGlow = art.image('glow').setDepth(DEPTH.kitchen);
    this.paw = picture(scene, 'paw-button').setDepth(DEPTH.kitchen + 0.1);
    this.flyers = Array.from({ length: PARCELS }, () => ({ image: picture(scene, 'usucha').setVisible(false), id: 0, x: 0, y: 0 }));
    this.kitten = picture(scene, 'kitten-sneak').setDepth(DEPTH.sill + 0.5).setVisible(false);
    this.helpers = (['soba', 'sumi'] as const).map((name, i) => ({
      name, side: i as 0 | 1, happy: 0, shown: 0, cat: new SoftCat(scene, `${name}-wait`, i * 0.5),
    }));
    for (const { cat } of this.helpers) cat.mesh.setDepth(DEPTH.sill + 0.6).setVisible(false);
    const [soba, sumi] = this.helpers as [Helper, Helper];
    const wiggle = (i: number | undefined) => i !== undefined && this.trays[i] && (this.trays[i].wiggle = 1);
    this.offs = [
      bus.on('sent', ({ parcel, from }) => this.launch(parcel, from)),
      bus.on('parked', ({ tray }) => (this.trays[tray]!.pop = 0)),
      bus.on('grill', ({ stage }) => stage === 'golden' && (this.goldenAge = 0)),
      bus.on('notYet', ({ what, index }) => {
        if (what === 'paw') this.pawWiggle = 1;
        if (what === 'grill') this.grillWiggle = 1;
        if (what === 'cake') this.cakeWiggle = 1;
        if (what === 'tray') wiggle(index);
      }),
      bus.on('cake', () => (this.cakePop = 0)),
      bus.on('sift', () => (soba.happy = 1)),
      bus.on('pourStart', () => (sumi.happy = 1)),
      bus.on('party', ({ on }) => on && this.helpers.forEach((helper) => (helper.happy = 1))),
    ];
  }

  layout(layout: Layout): void {
    this.stand = cakePlace(layout);
    this.place = layout;
    this.art.paint(layout.density);
    this.count = 0;
  }

  buttonAt(x: number, y: number, { kitten, trays, grill, cake }: DaySnapshot): KitchenButton | null {
    if (!this.place) return null;
    if (kitten?.stage === 'sneak') {
      const spot = kittenPlace(this.place);
      const stove = grillPlace(this.place);
      const top = cake ? cakePlace(this.place).y : 0;
      if (y > top && y < stove.y - stove.h / 2 && onButton({ x: spot.x, y: spot.y - spot.height / 2, w: spot.height * 1.3, h: spot.height }, x, y)) return 'kitten';
    }
    if (onButton(pawPlace(this.place), x, y)) return 'paw';
    if (grill && onButton(grillPlace(this.place), x, y)) return 'grill';
    if (cake) {
      const stand = cakePlace(this.place);
      if (onButton({ x: stand.x, y: stand.y - stand.height / 2, w: stand.w, h: stand.height }, x, y)) return 'cake';
    }
    for (let i = 0; i < trays.length; i++) if (onButton(trayPlace(this.place, i, trays.length), x, y)) return `tray-${i}`;
    return null;
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.showTrays(day, dt);
    this.showGrill(day, dt);
    this.showCake(day, dt);
    this.showPaw(day, dt);
    this.showParcels(day, dt);
    this.showKitten(day, dt);
    this.helpers.forEach((helper) => this.showHelper(helper, day, dt));
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const { tray, cup } of this.trays) [tray, cup].forEach((image) => image.destroy());
    for (const image of [this.grill, this.skewer, this.cake, this.cakeGlow, this.glow, ...this.steam, this.paw, this.pawGlow, this.kitten]) image.destroy();
    for (const { image } of this.flyers) image.destroy();
    for (const { cat } of this.helpers) cat.destroy();
    this.timer.destroy();
    this.art.destroy();
  }

  private showTrays({ trays, target, guests }: DaySnapshot, dt: number): void {
    this.kept = trays;
    if (this.count !== trays.length) {
      this.count = trays.length;
      this.trays.forEach(({ tray, cup }, i) => {
        tray.setVisible(i < this.count);
        if (i >= this.count) {
          cup.setVisible(false);
          return;
        }
        const { x, y, w, h } = trayPlace(this.place, i, this.count);
        tray.setPosition(x, y + h * 0.08).setScale(fit(tray, w, h * 0.96));
      });
    }
    trays.forEach((kept, i) => {
      const one = this.trays[i]!;
      const { x, y, h } = trayPlace(this.place, i, this.count);
      one.wiggle = Math.max(0, one.wiggle - dt * ui.wiggleSpeed);
      one.pop = Math.min(1, one.pop + dt * motion.popSpeed);
      const sway = Math.sin(one.wiggle * Math.PI * ui.wiggleTurns) * one.wiggle * ui.wiggleSway * 0.5;
      const down = this.held === `tray-${i}` ? 2 : 0;
      one.tray.setRotation(sway).setY(y + h * 0.08 + down);
      one.cup.setVisible(!!kept);
      if (!kept) return;
      swap(one.cup, kept.item);
      // A drink that suits the guest it would go to nods: tap me.
      const wanted = guests.find((guest) => guest.table === target)?.order[0]?.item === kept.item;
      const nod = wanted ? Math.abs(Math.sin(this.clock * motion.readyPulse)) * motion.readySize : 0;
      one.cup.setPosition(x, y + h * 0.3 + down - nod * h).setRotation(sway).setScale(fit(one.cup, h * 0.95, h * 0.9) * pop(one.pop));
    });
  }

  private showGrill({ grill }: DaySnapshot, dt: number): void {
    const { x, y, w, h } = grillPlace(this.place);
    this.grill.setVisible(!!grill);
    this.skewer.setVisible(!!grill && grill.stage !== 'empty');
    this.timer.clear();
    this.glow.setVisible(false);
    this.steam.forEach((image) => image.setVisible(false));
    if (!grill) return;
    this.grillWiggle = Math.max(0, this.grillWiggle - dt * ui.wiggleSpeed);
    const sway = Math.sin(this.grillWiggle * Math.PI * ui.wiggleTurns) * this.grillWiggle * ui.wiggleSway * 0.6;
    const down = this.held === 'grill' ? 1 - ui.pressDepth : 1;
    const size = fit(this.grill, w, h) * down;
    this.grill.setPosition(x, y).setScale(size).setRotation(sway);
    if (grill.stage === 'empty') return;
    const golden = grill.stage === 'golden';
    this.goldenAge = golden ? this.goldenAge + dt : 0;
    const top = y - this.grill.displayHeight * 0.18;
    const hop = golden ? Math.max(0, Math.sin(Math.min(1, this.goldenAge * 3) * Math.PI)) * motion.goldenHop * h * 0.5 : 0;
    const shiver = golden ? 0 : Math.sin(this.clock * motion.sizzleSpeed) * motion.sizzle * grill.progress;
    swap(this.skewer, golden ? 'dango-golden' : 'dango-raw').setPosition(x + shiver, top - hop).setRotation(1.4 + sway);
    this.skewer.setScale(scaleFor(this.skewer, w * 0.92));
    if (golden) {
      const beat = 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse * 2);
      this.glow.setVisible(grill.fresh > 0).setPosition(x, y).setAlpha((0.35 + 0.4 * beat) * Math.min(1, grill.fresh * 3)).setScale((w / 88) * this.art.unit * (1 + 0.05 * beat));
      this.steam.forEach((image, i) => {
        const t = (this.clock / motion.steamSeconds + i / 2) % 1;
        image.setVisible(true).setPosition(x + (i - 0.5) * w * 0.3, top - h * (0.18 + t * 0.35)).setAlpha(Math.sin(t * Math.PI) * 0.9).setScale(this.art.unit * (w / 80));
      });
    } else {
      this.pie(x + w * 0.38, y - h * 0.36, w * 0.15, grill.progress);
    }
  }

  /** The stand glows while somebody waits for cake. An empty one fills its little clock until the next cake lands. */
  private showCake({ cake, guests }: DaySnapshot, dt: number): void {
    this.cake.setVisible(!!cake);
    this.cakeGlow.setVisible(false);
    if (!cake) return;
    const { x, y, w, height } = this.stand;
    this.cakeWiggle = Math.max(0, this.cakeWiggle - dt * ui.wiggleSpeed);
    this.cakePop = Math.min(1, this.cakePop + dt * motion.popSpeed * 0.6);
    swap(this.cake, `cake-${cake.slices as 0 | 1 | 2 | 3}`);
    const land = pop(this.cakePop);
    const size = fit(this.cake, w, height) * (this.held === 'cake' ? 1 - ui.pressDepth : 1);
    this.cake.setPosition(x, y).setScale(size * (2 - land), size * land);
    this.cake.setRotation(Math.sin(this.cakeWiggle * Math.PI * ui.wiggleTurns) * this.cakeWiggle * ui.wiggleSway * 0.5);
    if (cake.slices === 0) {
      const r = w * 0.13;
      this.pie(x, y - height * 0.72, r, cake.progress);
    } else if (guests.some((guest) => guest.stage === 'waiting' && !guest.thinking && guest.order.some((part) => part.item === 'cake' && !part.sent))) {
      const beat = 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse * 1.5);
      this.cakeGlow.setVisible(true).setPosition(x, y - height * 0.45).setAlpha(0.35 + 0.35 * beat).setScale((w / 92) * this.art.unit * (1 + 0.05 * beat));
    }
  }

  /** A small clock that fills up, so the player can plan. */
  private pie(x: number, y: number, r: number, progress: number): void {
    this.timer.fillStyle(0xfffdf6).fillCircle(x, y, r).fillStyle(0xfbd868).slice(x, y, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2).fillPath();
    this.timer.lineStyle(2, 0x5b3a26).strokeCircle(x, y, r);
  }

  private showPaw({ bowl, target }: DaySnapshot, dt: number): void {
    const { x, y, w, h } = pawPlace(this.place);
    const can = bowl.phase === 'whisk' || bowl.phase === 'milk';
    const ready = can && target >= 0 && bowl.foamStage >= 1;
    this.pawWiggle = Math.max(0, this.pawWiggle - dt * ui.wiggleSpeed);
    this.press = follow(this.press, this.held === 'paw' ? 1 : 0, ui.pressLag, dt);
    const beat = ready ? 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse) : 0;
    const size = fit(this.paw, w, h) * (1 + beat * motion.readySize) * (1 - ui.pressDepth * 1.6 * this.press);
    this.paw.setPosition(x, y + this.press * 3).setScale(size).setAlpha(follow(this.paw.alpha, can ? 1 : 0.55, ui.glowLag, dt));
    this.paw.setRotation(Math.sin(this.pawWiggle * Math.PI * ui.wiggleTurns) * this.pawWiggle * ui.wiggleSway * 0.6);
    // The better the foam, the warmer the button.
    this.pawGlow.setPosition(x, y).setScale((w / 90) * this.art.unit * (1 + 0.06 * beat));
    this.pawGlow.setAlpha(follow(this.pawGlow.alpha, ready ? lerp(0.3, 0.9, (bowl.foamStage - 1) / 2) : 0, ui.glowLag, dt));
  }

  /** Something new flies from the kitchen to the sill, or straight to the guest through the second window. */
  private launch(parcel: Parcel, from: 'bowl' | 'tray' | 'grill' | 'cake'): void {
    const flyer = this.flyers.find(({ id }) => id === 0);
    if (!flyer) return;
    const { origin, place } = this;
    if (from === 'grill') Object.assign(origin, grillPlace(place));
    else if (from === 'cake') Object.assign(origin, { x: cakePlace(place).x, y: cakePlace(place).y - 20 });
    else if (from === 'bowl') Object.assign(origin, { x: place.bowl.x, y: place.bowl.y - place.bowl.ry });
    else {
      const tray = Math.max(0, this.trays.findIndex(({ cup }, i) => cup.visible && !this.kept[i]));
      Object.assign(origin, trayPlace(place, tray, Math.max(1, this.count)));
    }
    flyer.id = parcel.id;
    flyer.x = origin.x;
    flyer.y = origin.y;
    swap(flyer.image, served(parcel.item)).setRotation(parcel.item === 'dango' ? 1.3 : 0);
    flyer.image.setData('table', parcel.table).setData('age', 0).setVisible(true);
  }

  private showParcels({ rail, waiter, guests, tables }: DaySnapshot, dt: number): void {
    for (const flyer of this.flyers) {
      if (!flyer.id) continue;
      const { image } = flyer;
      const index = rail.findIndex(({ id }) => id === flyer.id);
      const carried = waiter.carrying.some(({ id }) => id === flyer.id);
      const table = image.getData('table') as number;
      const age = (image.getData('age') as number) + dt;
      image.setData('age', age);
      const open = index < 0 && !carried && guests.some((guest) => guest.table === table && guest.order.some((part) => part.item === 'dango' && part.sent && !part.served));
      if (index < 0 && (!open || age > 3)) {
        flyer.id = 0;
        image.setVisible(false);
        continue;
      }
      const spot = index >= 0 ? railPlace(this.place, index) : guestPlace(this.place, table, tables.length);
      const lag = index >= 0 ? motion.flyLag : TUNING.waiter.windowSeconds / 4;
      flyer.x = follow(flyer.x, spot.x, lag, dt);
      flyer.y = follow(flyer.y, spot.y, lag, dt);
      const size = railPlace(this.place, 0).height;
      const near = clamp01(1 - Math.hypot(flyer.x - spot.x, flyer.y - spot.y) / 120);
      const dango = image.texture.key === 'dango-golden';
      image.setPosition(flyer.x, flyer.y - Math.sin(near * Math.PI) * size * 0.5 - (dango ? size * 0.3 : 0));
      image.setDepth(DEPTH.trays + 2).setScale(fit(image, size * (dango ? 4 : 1.15), size * (dango ? 1.25 : 1)) * lerp(1.35, 1, near));
    }
  }

  private showKitten({ kitten }: DaySnapshot, dt: number): void {
    const { x, y, height } = kittenPlace(this.place);
    const { kitten: image } = this;
    this.kittenShown = follow(this.kittenShown, kitten ? 1 : 0, 1 / motion.kittenRise / 2, dt);
    image.setVisible(this.kittenShown > 0.03);
    if (!kitten) {
      image.setPosition(x, y + (1 - this.kittenShown) * height);
      return;
    }
    swap(image, `kitten-${kitten.stage}`).setScale(scaleFor(image, height));
    const t = kitten.progress;
    if (kitten.stage === 'run') {
      image.setPosition(x - smooth(t) * this.place.stage.w * motion.kittenRun, y - Math.abs(Math.sin(t * Math.PI * 4)) * height * 0.25).setFlipX(true);
      return;
    }
    const peek = kitten.stage === 'sneak' ? this.kittenShown * (0.9 + 0.1 * Math.sin(this.clock * 5)) : 1 - smooth((t - 0.6) / 0.4);
    const jump = kitten.stage === 'caught' ? Math.sin(Math.min(1, t * 2.5) * Math.PI) * 0.2 : 0;
    image.setFlipX(false).setPosition(x, y + (1 - peek) * height - jump * height);
  }

  private showHelper(helper: Helper, { upgrades, screen }: DaySnapshot, dt: number): void {
    const { cat, name, side } = helper;
    const { x, y, height } = staffPlace(this.place, side);
    helper.shown = follow(helper.shown, upgrades[name] > 0 && height > 24 && screen === 'service' ? 1 : 0, motion.helperLag, dt);
    cat.mesh.setVisible(helper.shown > 0.02);
    if (!cat.mesh.visible) return;
    helper.happy = Math.max(0, helper.happy - dt / crew.happySeconds);
    cat.show(helper.happy > 0 ? `${name}-happy` : blink(`${name}-wait`, this.clock, side * 0.5 + 0.2));
    const hop = helper.happy > 0 ? Math.abs(Math.sin((helper.happy * crew.happySeconds * Math.PI) / crew.hopSeconds)) * crew.hop : 0;
    const swing = Math.sin((this.clock / crew.swingSeconds + side * 0.4) * Math.PI * 2);
    const { pose } = cat;
    pose.breath = Math.sin((this.clock / crew.breathSeconds) * Math.PI * 2) * crew.breath;
    pose.tilt = swing * crew.tilt;
    // They mostly watch the bowl, and glance down at it while you work.
    pose.look = (side === 0 ? 1 : -1) * crew.look + swing * 0.3;
    pose.nod = Math.max(0, swing) * crew.nod;
    const scale = height / cat.height;
    cat.mesh.setPosition(x, y + (1 - helper.shown) * height - hop * height).setScale(scale * (1 - hop * 0.5), scale * (1 + hop * 0.5));
    cat.settle(dt);
  }
}
