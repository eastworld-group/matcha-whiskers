import type * as Phaser from 'phaser';
import {
  BOWL_UNITS, type Box, type FoodId, foodPlace, foodsOf, guestPlace, inside, kittenPlace, type Layout, menderPlace, onButton, pawPlace, plantPlace, railPlace, staffPlace, stationPlace, trayPlace,
} from '../config/layout';
import { OVEN_FROM, STAND_ART } from '../config/content';
import { TUNING } from '../config/tuning';
import { finished, nextDrink, wantedNow } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { CookerId, CookSlot, DaySnapshot, GameEvents, ItemId, Parcel, Source } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { brushArt } from './applePeel';
import { Drawings } from './drawing';
import { CALM, clamp01, follow, lerp, pop, smooth } from './motion';
import { COLOUR, PAINT } from './palette';
import { fit, picture, scaleFor, served, swap, toolArt } from './pictures';
import { cookArt, CookView } from './CookView';
import { DEPTH, type DayView } from './View';

const { kitchen: motion, ui, staff: crew } = TUNING;
const TRAYS = 3;
const SLOTS = 3;
const PARCELS = 10;
/** The most slices that were painted on the stand. More of them lie behind these. */
const PAINTED_SLICES = 3;
const { applePeel: apple } = TUNING;
// Centres of the pastry tops in the shared 420 by 360 stand frame.
const TOPS = [[210, 145, 0.28], [93, 82, 0.23], [327, 82, 0.23]] as const;
// Window centres in the 300 by 300 oven frames.
const WINDOWS = [[113, 191], [135, 196], [124, 137], [124, 137]] as const;
type Stand = NonNullable<DaySnapshot['cake']>;

export function standArt({ item, slices }: Stand) {
  return STAND_ART[item].stand[Math.min(PAINTED_SLICES, slices)]!;
}
type Image = Phaser.GameObjects.Image;

export type KitchenButton = 'paw' | 'pair' | CookerId | 'cake' | 'kitten' | `tray-${number}`;

/** One spot on the ribbon for thumb and hint, whichever tray is lit.
 * This box includes the outer stroke of the chip. */
export function pairPlace(place: Layout): Box {
  const { right } = place;
  const paw = pawPlace(place);
  const h = Math.max(24, Math.min(28, Math.ceil(right.h / 6)));
  const end = paw.x - paw.w / 2;
  const x = Math.min(lerp(right.x, end, 0.72), end - h - 10);
  return { x, y: right.y + right.h / 2, w: h * 2, h };
}

const LINK_HEIGHT = 36;
const LINK_INK = 0x639756;
const LINK_PAPER = COLOUR.paper;

/** What is made on each cooker, and the picture of it while it is still pale. */
const COOKS = {
  grill: { item: 'dango', raw: 'dango-raw', turn: 1.4 },
  iron: { item: 'taiyaki', raw: 'taiyaki-raw', turn: 0 },
} as const;

/** Sweets that are handed out hot through the second window. */
const isHot = (item: ItemId): boolean => item === 'dango' || item === 'taiyaki';

interface Flyer {
  readonly image: Image;
  id: number;
  item: ItemId;
  table: number;
  age: number;
  x: number;
  y: number;
}

interface Cooker {
  readonly id: CookerId;
  /** One plate for the whole grill, or an iron for each fish. */
  readonly plates: readonly Image[];
  readonly foods: readonly Image[];
  readonly glow: Image;
  readonly steam: readonly Image[];
  readonly ages: number[];
  wiggle: number;
}

interface Helper {
  cook?: CookView;
  work: number;
  readonly name: 'soba' | 'sumi' | 'kiku';
  readonly side: 0 | 1 | 2;
  happy: number;
  shown: number;
}

/** The counter beside the bowl: trays, grill, iron, cake, the paw button, things on their way to Chasen, the crew and the kitten. */
export class KitchenView implements DayView {
  private readonly art: ArtSheet;
  private readonly trays: { readonly tray: Image; readonly cup: Image; pop: number; wiggle: number }[];
  private readonly cookers: readonly Cooker[];
  private readonly cake: Image;
  private readonly oven: Image;
  private ovenLevel = -1;
  private readonly light: Image;
  private readonly flowers: Image[];
  private readonly rose: Image;
  private flight = 1;
  private readonly brush: Image;
  private stations?: DaySnapshot['stations'];
  private readonly cakeGlow: Image;
  private readonly extra: Phaser.GameObjects.Graphics;
  /** Grandma and Grandpa's picture keeps the empty shelf company until the first stand comes. */
  private readonly photo: Image;
  private cakePop = 1;
  private cakeWiggle = 0;
  private readonly timer: Phaser.GameObjects.Graphics;
  private readonly paw: Image;
  private readonly pawGlow: Image;
  private readonly link: Phaser.GameObjects.Graphics;
  private linked = -1;
  private pairDay = false;
  private readonly flyers: Flyer[];
  private readonly kitten: Image;
  private readonly helpers: Helper[];
  private readonly offs: (() => void)[];
  private place!: Layout;
  private foods: readonly FoodId[] = [];
  private upgrades!: DaySnapshot['upgrades'];
  private clock = 0;
  private count = 0;
  private kept: DaySnapshot['trays'] = [];
  private pawWiggle = 0;
  private kittenShown = 0;
  private held: string | null = null;
  private press = 0;

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly drawings = new Drawings(scene)) {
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
      pop: 1, wiggle: 0,
    }));
    this.cookers = (['grill', 'iron'] as const).map((id) => ({
      id,
      glow: art.image('glow').setDepth(DEPTH.kitchen).setVisible(false),
      plates: Array.from({ length: id === 'grill' ? 1 : SLOTS }, () => picture(scene, id).setDepth(DEPTH.kitchen).setVisible(false)),
      foods: Array.from({ length: SLOTS }, () => picture(scene, COOKS[id].raw).setDepth(DEPTH.kitchen + 0.1).setVisible(false)),
      steam: [0, 1].map(() => art.image('steam').setDepth(DEPTH.kitchen + 0.2).setVisible(false)),
      ages: Array.from({ length: SLOTS }, () => 1),
      wiggle: 0,
    }));
    this.cakeGlow = art.image('glow').setDepth(DEPTH.trays - 0.1).setVisible(false);
    this.oven = picture(scene, 'oven-1').setDepth(DEPTH.trays - 0.08).setVisible(false);
    this.light = picture(scene, 'oven-glow').setDepth(DEPTH.trays - 0.04).setVisible(false);
    this.rose = picture(scene, 'apple-flower').setDepth(DEPTH.effects).setVisible(false);
    this.flowers = Array.from({ length: Math.max(...TUNING.cake.slices) + 1 },
      () => picture(scene, 'apple-flower').setDepth(DEPTH.trays + 0.15).setVisible(false));
    this.brush = picture(scene, 'brush-1').setDepth(DEPTH.ui + 0.1).setVisible(false);
    this.cake = picture(scene, 'cake-3').setDepth(DEPTH.trays).setVisible(false);
    this.extra = scene.add.graphics().setDepth(DEPTH.trays + 0.1);
    this.photo = picture(scene, 'family-photo').setOrigin(0.5).setDepth(DEPTH.trays - 0.1).setVisible(false);
    this.timer = scene.add.graphics().setDepth(DEPTH.kitchen + 0.2);
    this.pawGlow = art.image('glow').setDepth(DEPTH.kitchen);
    this.link = scene.add.graphics().setDepth(DEPTH.kitchen + 0.05).setVisible(false);
    this.paw = picture(scene, 'paw-button').setDepth(DEPTH.kitchen + 0.1);
    this.flyers = Array.from({ length: PARCELS }, () => ({ image: picture(scene, 'usucha').setVisible(false), id: 0, item: 'usucha' as ItemId, table: -1, age: 0, x: 0, y: 0 }));
    this.kitten = picture(scene, 'kitten-sneak').setDepth(DEPTH.kitchen - 0.5).setVisible(false);
    cookArt(this.art);
    this.helpers = (['soba', 'sumi', 'kiku'] as const).map((name, i) => ({
      name, side: i as 0 | 1 | 2, happy: 0, shown: 0, work: 0,
    }));
    const [soba, sumi, kiku] = this.helpers as [Helper, Helper, Helper];
    this.offs = [
      bus.on('sent', ({ parcel, from }) => this.launch(parcel, from)),
      bus.on('parked', ({ tray }) => (this.trays[tray]!.pop = 0)),
      bus.on('grill', ({ stage, slot, on }) => {
        if (stage === 'golden') this.cookerOf(on).ages[slot] = 0;
        if (stage !== 'empty') kiku.happy = kiku.work = 1;
      }),
      bus.on('notYet', ({ what, index }) => {
        if (what === 'paw' || what === 'wrong') this.pawWiggle = 1;
        else if (what === 'grill' || what === 'iron') this.cookerOf(what).wiggle = 1;
        else if (what === 'cake') this.cakeWiggle = 1;
        else if (what === 'tray' && index !== undefined && this.trays[index]) this.trays[index].wiggle = 1;
      }),
      bus.on('peeled', ({ whole }) => { if (whole) this.flight = 0; }),
      bus.on('screen', () => {
        this.flight = 1;
        for (const helper of this.helpers) helper.happy = helper.work = 0;
      }),
      bus.on('cake', () => { this.cakePop = 0; kiku.happy = kiku.work = 1; }),
      bus.on('sift', () => (soba.happy = soba.work = 1)),
      bus.on('pourStart', () => (sumi.happy = sumi.work = 1)),
      bus.on('party', ({ on }) => on && this.helpers.forEach((helper) => (helper.happy = 1))),
      bus.on('screen', () => this.flyers.forEach((flyer) => this.land(flyer))),
    ];
  }

  /** Called after the day loader has supplied the hired cats, before the first frame. */
  prepareCrew(upgrades: DaySnapshot['upgrades']): void {
    for (const helper of this.helpers) {
      const { name, side } = helper;
      if (!upgrades[name] || helper.cook) continue;
      const depth = DEPTH.sill + (side === 2 ? 0.4 : 0.6 + side * 0.1);
      helper.cook = new CookView(this.scene, this.art, name, depth);
      helper.cook.cat.root.setVisible(false);
    }
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.stations = undefined;
    this.art.paint(layout.density);
    this.count = 0;
    this.linked = -1;
  }

  buttonAt(x: number, y: number, day: DaySnapshot): KitchenButton | null {
    const { place } = this;
    if (!place) return null;
    const { kitten, trays } = day;
    const pairDay = day.goal.feat === 'pair';
    const foods = foodsOf(day);
    if (kitten?.stage === 'sneak') {
      const spot = kittenPlace(place, foods, pairDay);
      const grill = foodPlace(place, 'grill', foods, pairDay);
      // The part of it that looks over the grill.
      const top = spot.y - spot.height;
      const bottom = Math.max(top + 30, grill.y - grill.h * 0.24);
      if (Math.abs(x - spot.x) < spot.height * 0.6 && y > top - 6 && y < bottom) return 'kitten';
    }
    if (onButton(pawPlace(place), x, y)) return 'paw';
    for (const food of foods) if (inside(foodPlace(place, food, foods, pairDay), x, y)) return food;
    for (let i = 0; i < trays.length; i++) if (inside(trayPlace(place, i, trays.length, pairDay), x, y)) return `tray-${i}`;
    const pair = day.pair;
    if (pair && !onButton(plantPlace(place), x, y)) {
      const tray = trayPlace(place, pair.tray, trays.length, pairDay);
      const paw = pawPlace(place);
      const join = pairPlace(place);
      // Include the ribbon and the seams between trays, after their own hits.
      const left = Math.min(tray.x, join.x - join.w / 2 - 4);
      if (x >= left && x <= paw.x && y >= join.y - LINK_HEIGHT / 2 && y <= tray.y + tray.h / 2) return 'pair';
    }
    return null;
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    const pairDay = day.goal.feat === 'pair';
    if (pairDay !== this.pairDay) {
      this.pairDay = pairDay;
      this.count = 0;
    }
    this.foods = foodsOf(day);
    this.upgrades = day.upgrades;
    this.timer.clear();
    this.showTrays(day, dt);
    for (const cooker of this.cookers) this.showCooker(cooker, day[cooker.id], dt);
    this.showCake(day, dt);
    this.showBrush(day);
    this.showPhoto(day);
    this.showPaw(day, dt);
    this.showPair(day);
    this.showParcels(day, dt);
    this.showKitten(day, dt);
    this.helpers.forEach((helper) => this.showHelper(helper, day, dt));
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const { tray, cup } of this.trays) [tray, cup].forEach((image) => image.destroy());
    for (const { plates, foods, steam, glow } of this.cookers) for (const image of [...plates, ...foods, ...steam, glow]) image.destroy();
    for (const image of [this.brush, this.oven, this.light, this.rose, ...this.flowers, this.cake, this.cakeGlow, this.paw, this.pawGlow, this.kitten, this.photo]) image.destroy();
    for (const { image } of this.flyers) image.destroy();
    for (const { cook } of this.helpers) cook?.destroy();
    this.timer.destroy();
    this.link.destroy();
    this.extra.destroy();
    this.art.destroy();
  }

  private cookerOf(id: CookerId): Cooker {
    return this.cookers.find((one) => one.id === id)!;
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
        const { x, y, w, h } = trayPlace(this.place, i, this.count, this.pairDay);
        tray.setPosition(x, y + h * 0.16).setScale(fit(tray, w, h * 0.8));
      });
    }
    trays.forEach((kept, i) => {
      const one = this.trays[i]!;
      const { x, y, w, h } = trayPlace(this.place, i, this.count, this.pairDay);
      one.wiggle = Math.max(0, one.wiggle - dt * ui.wiggleSpeed);
      one.pop = Math.min(1, one.pop + dt * motion.popSpeed);
      const sway = Math.sin(one.wiggle * Math.PI * ui.wiggleTurns) * one.wiggle * ui.wiggleSway * 0.5;
      const down = this.held === `tray-${i}` ? 2 : 0;
      one.tray.setRotation(sway).setY(y + h * 0.16 + down);
      one.cup.setVisible(!!kept);
      if (!kept) return;
      this.drawings.show(one.cup, kept, this.upgrades);
      // A drink that suits the guest it would go to nods: tap me.
      const wanted = target >= 0 && nextDrink(guests.find((guest) => guest.table === target)) === kept.item;
      const nod = wanted ? Math.abs(Math.sin(this.clock * motion.readyPulse)) * motion.readySize : 0;
      one.cup.setPosition(x, y + h * 0.27 + down - nod * h).setRotation(sway).setScale(fit(one.cup, w * 0.7, h * 0.72) * pop(one.pop));
    });
  }

  /** Skewers lie side by side on one grill. Every fish has an iron of its own. */
  private showCooker(cooker: Cooker, slots: readonly CookSlot[] | null, dt: number): void {
    const { id, plates, foods, glow, steam, ages } = cooker;
    glow.setVisible(false);
    steam.forEach((image) => image.setVisible(false));
    const many = slots?.length ?? 0;
    plates.forEach((image, i) => image.setVisible(id === 'grill' ? many > 0 : i < many));
    foods.forEach((image) => image.setVisible(false));
    if (!slots) return;
    const cell = foodPlace(this.place, id, this.foods, this.pairDay);
    const { x, y, w, h } = cell;
    cooker.wiggle = Math.max(0, cooker.wiggle - dt * ui.wiggleSpeed);
    const sway = Math.sin(cooker.wiggle * Math.PI * ui.wiggleTurns) * cooker.wiggle * ui.wiggleSway * 0.6;
    const down = this.held === id ? 1 - ui.pressDepth : 1;
    const { item, raw, turn } = COOKS[id];
    let shining = 0;
    if (id === 'grill') plates[0]!.setPosition(x, y).setScale(fit(plates[0]!, w, h * 0.96) * down).setRotation(sway);
    slots.forEach((slot, i) => {
      const spot = slotPlace(cell, id, i, many);
      if (id === 'iron') plates[i]!.setPosition(spot.x, spot.y).setScale(fit(plates[i]!, spot.w, spot.h) * down).setRotation(sway);
      if (slot.stage === 'empty') return;
      const golden = slot.stage === 'golden';
      const age = (ages[i] = golden ? ages[i]! + dt : 0);
      const hop = golden ? Math.max(0, Math.sin(Math.min(1, age * 3) * Math.PI)) * motion.goldenHop * h * 0.35 : 0;
      const shiver = golden ? 0 : Math.sin(this.clock * motion.sizzleSpeed + i) * motion.sizzle * slot.progress;
      const food = swap(foods[i]!, golden ? served(item, this.upgrades) : raw).setVisible(true);
      food.setPosition(spot.x + shiver, spot.y - hop).setRotation(turn + sway);
      // A skewer lies across the grill, a fish fills its mould.
      food.setScale(id === 'grill' ? scaleFor(food, spot.w) : (plates[i]!.displayWidth * 0.55) / food.width);
      if (golden) shining = Math.max(shining, Math.min(1, slot.fresh * 3));
      else this.pie(spot.x + spot.w * 0.4, spot.y - (id === 'grill' ? 0 : plates[i]!.displayHeight * 0.3), Math.max(6, w * 0.12), slot.progress);
    });
    if (!slots.some(({ stage }) => stage === 'golden')) return;
    const beat = 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse * 2);
    const size = Math.max(w, h);
    glow.setVisible(shining > 0).setPosition(x, y).setAlpha((0.35 + 0.4 * beat) * shining).setScale((size / 92) * this.art.unit * (1 + 0.05 * beat));
    steam.forEach((image, i) => {
      const t = (this.clock / motion.steamSeconds + i / 2) % 1;
      image.setVisible(true).setPosition(x + (i - 0.5) * w * 0.3, y - h * (0.34 + t * 0.3)).setAlpha(Math.sin(t * Math.PI) * 0.9).setScale(this.art.unit * (w / 80));
    });
  }

  /** The brush leans against its basket without changing the station's touch area. */
  private showBrush({ day, stations, upgrades, screen }: DaySnapshot): void {
    const index = stations.indexOf('chestnut');
    const name = index >= 0 ? brushArt(day, upgrades) : 'piping-bag';
    this.brush.setVisible(screen === 'service' && name !== 'piping-bag');
    if (!this.brush.visible || (stations === this.stations && this.brush.texture.key === name)) return;
    this.stations = stations;
    const { x, y, w } = stationPlace(this.place, index, stations.length);
    const brush = apple.brush;
    swap(this.brush, name).setPosition(x + brush.x * w, y + brush.y * w)
      .setScale(w * brush.width / this.brush.width).setRotation(brush.tilt);
  }

  private showOven({ x, y, w, h }: Box, height: number, progress: number, dt: number): void {
    const { oven, flower } = apple;
    const size = Math.min(oven.size * w, (h - height) / (1 - oven.overlap));
    const foot = y + h / 2 - height + size * oven.overlap;
    const centre = x + w * oven.offset;
    if (this.upgrades.oven !== this.ovenLevel) {
      this.ovenLevel = this.upgrades.oven;
      swap(this.oven, toolArt('oven', this.upgrades));
    }
    this.oven.setVisible(true).setScale(size / this.oven.width).setPosition(centre, foot);
    const [wx, wy] = WINDOWS[this.upgrades.oven]!;
    const toX = centre + (wx / 300 - 0.5) * size;
    const toY = foot + (wy / 300 - 1) * size;
    const pulse = Math.sin(this.clock * Math.PI * 2 / oven.seconds);
    this.light.setVisible(progress > 0).setPosition(toX, toY).setScale(size * oven.glow / this.light.width)
      .setAlpha(oven.light + pulse * oven.pulse);
    if (this.flight >= 1) return;
    const { bowl } = this.place;
    const t = this.flight = clamp01(this.flight + dt / flower.flight);
    const ease = smooth(t);
    this.rose.setVisible(t < 1).setPosition(lerp(bowl.x, toX, ease),
      lerp(bowl.y + bowl.rx * apple.y / BOWL_UNITS, toY, ease) - Math.sin(t * Math.PI) * bowl.rx * flower.lift)
      .setRotation(ease * Math.PI * 2).setAlpha(smooth((1 - t) / flower.fade))
      .setScale(lerp(bowl.rx * flower.width, size * flower.land, ease) / this.rose.width);
  }

  /** Flowers ride the stand through its hop. Additional pieces are counted
   * along the foot, in the same order as the dots for ordinary cake. */
  private garnish(count: number): void {
    const { cake } = this;
    const c = Math.cos(cake.rotation), s = Math.sin(cake.rotation);
    for (let i = 0; i < Math.min(count, TOPS.length); i++) {
      const [x, y, width] = TOPS[i]!;
      const dx = (x / 420 - 0.5) * cake.displayWidth, dy = (y / 360 - 1) * cake.displayHeight;
      const image = this.flowers[i]!;
      image.setVisible(true).setPosition(cake.x + c * dx - s * dy, cake.y + s * dx + c * dy)
        .setScale(cake.displayWidth * width / image.width, cake.displayHeight * 420 / 360 * width / image.width)
        .setRotation(cake.rotation);
    }
  }

  /** The stand glows while somebody waits for cake. An empty one fills its little clock until the next cake lands. */
  private showCake({ cake, guests, day }: DaySnapshot, dt: number): void {
    this.cake.setVisible(!!cake);
    this.cakeGlow.setVisible(false);
    this.extra.clear();
    this.oven.setVisible(false);
    this.light.setVisible(false);
    this.rose.setVisible(false);
    for (const image of this.flowers) image.setVisible(false);
    if (!cake) return;
    const cell = foodPlace(this.place, 'cake', this.foods, this.pairDay);
    const { x, y, w, h } = cell;
    // Before there is an oven on the truck, the food of a place stands there like the cake does.
    const local = cake.item !== 'cake' && (day >= OVEN_FROM || this.upgrades.oven > 0);
    this.cakeWiggle = Math.max(0, this.cakeWiggle - dt * ui.wiggleSpeed);
    this.cakePop = Math.min(1, this.cakePop + dt * motion.popSpeed * 0.6);
    swap(this.cake, standArt(cake));
    const land = pop(this.cakePop);
    const scale = fit(this.cake, w, h * (local ? apple.oven.stand : 0.96));
    if (local) this.showOven(cell, this.cake.height * scale, cake.progress, dt);
    const size = scale * (this.held === 'cake' ? 1 - ui.pressDepth : 1);
    this.cake.setPosition(x, y + h * 0.48).setScale(size * (2 - land), size * land);
    this.cake.setRotation(Math.sin(this.cakeWiggle * Math.PI * ui.wiggleTurns) * this.cakeWiggle * ui.wiggleSway * 0.5);
    if (cake.flowers) this.garnish(cake.flowers);
    if (cake.slices === 0) {
      if (cake.progress > 0) this.pie(x, y + h * (local ? 0.18 : -0.1), Math.min(w, h) * 0.17, cake.progress);
      return;
    }
    // A better stand holds more than three: a row of small dots counts them all.
    if (cake.most > PAINTED_SLICES) {
      const r = Math.min(3, w * 0.05);
      for (let i = 0; i < cake.most; i++) {
        const at = x + (i - (cake.most - 1) / 2) * r * 2.9;
        if (i >= PAINTED_SLICES && i < cake.flowers) {
          const flower = this.flowers[i]!;
          flower.setVisible(true).setPosition(at, y + h * 0.5).setScale(r * 3 / flower.width);
          continue;
        }
        this.extra.fillStyle(i < cake.slices ? 0x8cc06a : 0xf3dfc2).fillCircle(at, y + h * 0.5, r).lineStyle(1.2, 0x5b3a26).strokeCircle(at, y + h * 0.5, r);
      }
    }
    if (guests.some((guest) => guest.stage === 'waiting' && !guest.thinking && guest.order.some((part) => part.item === cake.item && !part.sent))) {
      const beat = 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse * 1.5);
      this.cakeGlow.setVisible(true).setPosition(x, y).setAlpha(0.35 + 0.35 * beat).setScale((Math.max(w, h) / 96) * this.art.unit * (1 + 0.05 * beat));
    }
  }

  private showPhoto({ screen }: DaySnapshot): void {
    const { photo, place } = this;
    photo.setVisible(screen === 'service' && this.foods.length === 0);
    if (!photo.visible) return;
    const { x, y, w, h } = foodPlace(place, 'cake', [], this.pairDay);
    photo.setPosition(x, y).setScale(fit(photo, w, h * 0.98)).setRotation(-0.04);
  }

  /** A small clock that fills up, so the player can plan. */
  private pie(x: number, y: number, r: number, progress: number): void {
    this.timer.fillStyle(0xfffdf6).fillCircle(x, y, r).fillStyle(0xfbd868).slice(x, y, r, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2).fillPath();
    this.timer.lineStyle(1.8, 0x5b3a26).strokeCircle(x, y, r);
  }

  private showPaw(day: DaySnapshot, dt: number): void {
    const { bowl, target, tasting } = day;
    const { x, y, w, h } = pawPlace(this.place);
    // Pale until the ring around the tea is full.
    const can = finished(bowl);
    // It only shines when somebody takes what is in the bowl.
    const ready = can && target >= 0 && (tasting !== null || wantedNow(day));
    this.pawWiggle = Math.max(0, this.pawWiggle - dt * ui.wiggleSpeed);
    this.press = follow(this.press, this.held === 'paw' ? 1 : 0, ui.pressLag, dt);
    const beat = ready ? 0.5 + 0.5 * Math.sin(this.clock * motion.readyPulse) : 0;
    const size = fit(this.paw, w, h) * (1 + beat * motion.readySize) * (1 - ui.pressDepth * 1.6 * this.press);
    this.paw.setPosition(x, y + this.press * 3).setScale(size).setAlpha(follow(this.paw.alpha, can ? 1 : 0.5, ui.glowLag, dt));
    this.paw.setRotation(Math.sin(this.pawWiggle * Math.PI * ui.wiggleTurns) * this.pawWiggle * ui.wiggleSway * 0.6);
    // Silky foam makes the button shine the most.
    this.pawGlow.setPosition(x, y).setScale((w / 90) * this.art.unit * (1 + 0.06 * beat));
    this.pawGlow.setAlpha(follow(this.pawGlow.alpha, ready ? (bowl.foamStage === 3 ? 0.95 : 0.5) : 0, ui.glowLag, dt));
  }

  /** A single ribbon around the two ends, running above any intervening
   * trays. Rebuild only when the layout or the selected tray changes. */
  private showPair(day: DaySnapshot): void {
    const { link, place } = this;
    const pair = day.pair;
    link.setVisible(!!pair);
    if (!pair) return;
    link.setAlpha(this.held === 'pair' ? 1 : 0.8);
    const key = pair.tray + day.trays.length * TRAYS;
    if (this.linked === key) return;
    this.linked = key;
    const tray = trayPlace(place, pair.tray, day.trays.length, true);
    const paw = pawPlace(place);
    const join = pairPlace(place);
    const y = tray.y - tray.h / 2;
    const shoulder = paw.x - paw.w / 2;
    const rim = paw.w * Math.SQRT1_2 / 2;
    link.clear();
    for (const [width, colour] of [[6, LINK_PAPER], [3, LINK_INK]] as const) {
      link.lineStyle(width, colour)
        .strokeRoundedRect(tray.x - tray.w / 2, y, tray.w, tray.h, Math.min(tray.w, tray.h) * 0.3)
        .strokeCircle(paw.x, paw.y, paw.w / 2)
        .beginPath().moveTo(tray.x, y).lineTo(Math.min(tray.x, join.x), join.y)
        .lineTo(shoulder - 4, join.y).lineTo(paw.x - rim, paw.y - rim).strokePath();
    }
    const left = join.x - join.w / 2 + 1;
    const top = join.y - join.h / 2 + 1;
    const radius = join.h / 2 - 1;
    link.fillStyle(LINK_PAPER).fillRoundedRect(left, top, join.w - 2, join.h - 2, radius)
      .lineStyle(2, LINK_INK).strokeRoundedRect(left, top, join.w - 2, join.h - 2, radius);
    // Two matcha bowls seen from above, joined across the middle.
    const r = join.h / 4;
    const offset = join.h * 0.39;
    link.lineStyle(2.5, LINK_INK).beginPath().moveTo(join.x - offset, join.y).lineTo(join.x + offset, join.y).strokePath();
    for (const x of [join.x - offset, join.x + offset]) {
      link.fillStyle(LINK_PAPER).fillCircle(x, join.y, r).strokeCircle(x, join.y, r)
        .fillStyle(COLOUR.teaFine).fillCircle(x, join.y, r - 2.5);
    }
  }

  /** Something new flies from the kitchen to the counter's edge, or straight to the guest through the second window. */
  private launch(parcel: Parcel, from: Source): void {
    const { place, foods } = this;
    let at: { readonly x: number; readonly y: number };
    if (from === 'bowl') at = { x: place.bowl.x, y: place.bowl.y - place.bowl.ry };
    else if (from === 'tray') at = trayPlace(place, Math.max(0, this.trays.findIndex(({ cup }, i) => cup.visible && !this.kept[i])), Math.max(1, this.count), this.pairDay);
    else at = foodPlace(place, from, foods, this.pairDay);
    this.take(parcel, at.x, at.y);
  }

  private take(parcel: Parcel, x: number, y: number): void {
    const { id, item, table } = parcel;
    const flyer = this.flyers.find((one) => one.id === 0);
    if (!flyer) return;
    Object.assign(flyer, { id, item, table, x, y, age: 0 });
    this.drawings.showParcel(flyer.image, parcel, this.upgrades);
    flyer.image.setRotation(item === 'dango' ? 1.3 : 0).setVisible(true);
  }

  private land(flyer: Flyer): void {
    flyer.id = 0;
    flyer.image.setVisible(false);
  }

  private showParcels({ rail, waiter, guests, tables }: DaySnapshot, dt: number): void {
    // After a break of the whole game, what waited on the counter waits there again.
    rail.forEach((parcel, i) => {
      if (this.flyers.some(({ id }) => id === parcel.id)) return;
      const { x, y } = railPlace(this.place, i);
      this.take(parcel, x, y);
    });
    for (const flyer of this.flyers) {
      if (!flyer.id) continue;
      const { image, item, table } = flyer;
      const index = rail.findIndex(({ id }) => id === flyer.id);
      if (index >= 0 && rail[index]!.cream) this.drawings.show(image, rail[index]!, this.upgrades);
      const carried = waiter.carrying.some(({ id }) => id === flyer.id);
      flyer.age += dt;
      const open = index < 0 && !carried && isHot(item) && guests.some((guest) => guest.table === table && guest.order.some((part) => part.item === item && part.sent && !part.served));
      if (index < 0 && (!open || flyer.age > 3)) {
        this.land(flyer);
        continue;
      }
      const spot = index >= 0 ? railPlace(this.place, index) : guestPlace(this.place, table, tables.length);
      const lag = index >= 0 ? motion.flyLag : TUNING.waiter.windowSeconds / 4;
      flyer.x = follow(flyer.x, spot.x, lag, dt);
      flyer.y = follow(flyer.y, spot.y, lag, dt);
      const size = railPlace(this.place, 0).height;
      const near = clamp01(1 - Math.hypot(flyer.x - spot.x, flyer.y - spot.y) / 120);
      const dango = item === 'dango';
      const middle = dango ? 0.3 : item === 'taiyaki' ? 0.45 : 0;
      image.setPosition(flyer.x, flyer.y - Math.sin(near * Math.PI) * size * 0.5 - size * middle);
      image.setDepth(DEPTH.trays + 2).setScale(fit(image, size * (dango ? 4 : 1.15), size * (dango ? 1.25 : 1)) * lerp(motion.launchSize, 1, near));
    }
  }

  private showKitten({ kitten }: DaySnapshot, dt: number): void {
    const { kitten: image } = this;
    this.kittenShown = follow(this.kittenShown, kitten ? 1 : 0, 1 / motion.kittenRise / 2, dt);
    image.setVisible(this.kittenShown > 0.03);
    if (!image.visible) return;
    const { x, y, height } = kittenPlace(this.place, this.foods, this.pairDay);
    if (!kitten) {
      image.setPosition(x, y + (1 - this.kittenShown) * height);
      return;
    }
    swap(image, `kitten-${kitten.stage}`).setScale(scaleFor(image, height));
    const t = kitten.progress;
    if (kitten.stage === 'run') {
      image.setPosition(x + smooth(t) * this.place.stage.w * motion.kittenRun, y - Math.abs(Math.sin(t * Math.PI * 4)) * height * 0.25).setFlipX(false);
      return;
    }
    const peek = kitten.stage === 'sneak' ? this.kittenShown * (0.9 + 0.1 * Math.sin(this.clock * 5)) : 1 - smooth((t - 0.6) / 0.4);
    const jump = kitten.stage === 'caught' ? Math.sin(Math.min(1, t * 2.5) * Math.PI) * 0.2 : 0;
    image.setFlipX(false).setPosition(x, y + (1 - peek) * height - jump * height);
  }

  private showHelper(helper: Helper, { upgrades, screen, bowl, recipe }: DaySnapshot, dt: number): void {
    const { name, side } = helper;
    const { x, y, height } = side === 2 ? menderPlace(this.place) : staffPlace(this.place, side);
    const visible = upgrades[name] > 0 && height > 24 && screen === 'service';
    helper.shown = follow(helper.shown, visible ? 1 : 0, motion.helperLag, dt);
    if (helper.shown <= 0.02) {
      helper.cook?.cat.root.setVisible(false);
      return;
    }
    const { cook } = helper;
    if (!cook) return;
    const elapsed = recipe ? 0 : dt / crew.happySeconds;
    helper.happy = Math.max(0, helper.happy - elapsed);
    helper.work = Math.max(0, helper.work - elapsed);
    if (name === 'sumi' && bowl.phase === 'pour' && bowl.water > 0) {
      helper.work = Math.max(helper.work, TUNING.acting.pouring);
    }
    const breath = CALM ? 0 : Math.sin(Math.PI * 2 * (this.clock / crew.breathSeconds + side * TUNING.acting.offset)) * crew.breath;
    const stretch = CALM ? 0 : Math.sin(helper.happy * Math.PI * 2) * helper.happy * crew.hop;
    const scale = height / cook.cat.height;
    cook.cat.root.setVisible(true).setPosition(x, y).setScale(scale, scale * (1 + breath + stretch)).setAlpha(helper.shown);
    cook.update(name, side, this.clock, dt, helper.happy, helper.work, upgrades);
  }
}

/** One place on a cooker, by centre. */
function slotPlace({ x, y, w, h }: Box, id: CookerId, slot: number, many: number): Box {
  const row = slot - (many - 1) / 2;
  if (id === 'grill') return { x, y: y - h * 0.08 + row * h * 0.17, w: w * 0.9, h: h * 0.2 };
  const tall = many > 1 ? Math.min(h / many + 6, h * 0.62) : h;
  return { x, y: y + row * (h / many), w: w * (many > 2 ? 0.86 : 1), h: tall };
}
