import type * as Phaser from 'phaser';
import { CONTEST, QUARREL, SNOW } from '../config/content';
import { EYES } from '../config/eyes';
import { GUESTS, MANNERS } from '../config/guests';
import { GATE, kittySpot, lineSpot, MOST_TABLES } from '../config/floor';
import { seatSpot, sharesTable, cupOffset, guestHeight, guestPlace, type Box, type Layout, slipPlace, spotPlace, tablePlace, walkerHeight } from '../config/layout';
import { TUNING } from '../config/tuning';
import { isDrink } from '../logic/DayRun';
import { joyTime, moodOf, type WaitingMood } from '../logic/moods';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GuestId, GuestSnapshot, HabitId, ItemId, OrderPart, TableSnapshot } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, line } from './ArtSheet';
import { Drawings } from './drawing';
import { gameHop } from './GameView';
import { drawHabit, drawNote, drawTalk, drawZ, HABITS } from './habitSigns';
import { SHOW_EGGS } from './MilkCat';
import { CALM as reducedMotion, follow, lerp, pop, smooth } from './motion';
import { Greeting, Greetings, sipTime } from './moments';
import { INK, PAINT } from './palette';
import { ART, type ArtName, evenHead, STANDS } from '../config/art';
import { blink, fit, picture, served, swap, toolArt } from './pictures';
import { TeaProfile } from './TeaProfile';
import { SoftCat } from './SoftCat';
import { onGrid } from './soft';
import { FESTIVAL, festivalSlip, sealPlace, gateNote, yamaSlip } from './streetLayout';
import { DEPTH, floorDepth, type DayView } from './View';

const { terrace: motion, moods: waiting } = TUNING;
const { yama, slip: note } = TUNING.street9;
const { delight } = waiting;
const TAU = Math.PI * 2;
/** Guests at the tables, in line, and still on their way out. */
const MAX_GUESTS = 14;
/** Flower pots, from the first level to the third: where they stand, and how tall they are next to a guest. */
const POTS = [{ u: 0.045, v: 0.63 }, { u: 0.965, v: 0.64 }, { u: 0.5, v: 0.6 }] as const;
const POT = 0.62;
/** The strings of lanterns: how far down the first one hangs, and the size of a string next to the terrace. */
const STRING = { v: 0.21, w: 0.52, more: 0.045 };
const CHIME = { u: 0.235, v: 0.16, height: 0.4 };
type Image = Phaser.GameObjects.Image;

interface Table {
  readonly paw: Image;
  readonly cushion: Image;
  readonly table: Image;
  readonly shadow: Image;
  readonly dishes: Image;
  readonly coins: Image;
  dirtyAge: number;
  bump: number;
  wiggle: number;
}

/** Widths of an order for one thing and for two, at 100 units high. */
const NARROW = 98;
const WIDE = 162;

interface Slip {
  readonly body: Phaser.GameObjects.Container;
  readonly cards: readonly [Image, Image];
  readonly aims: readonly [Image, Image];
  readonly parts: readonly { readonly icon: Image; readonly wish: Image; readonly check: Image }[];
  readonly bar: Image;
  readonly barBack: Image;
  /** What this guest is like. */
  readonly sign: Image;
  /** Three dots while the guest is still choosing. */
  readonly dots: Image;
  readonly cups: Image;
  shown: number;
  readonly checks: [number, number];
}

interface Actor {
  profile?: TeaProfile;
  readonly greeting: Greeting;
  /** The guest on show, or 0. */
  id: number;
  readonly cat: SoftCat;
  /** Where the face looks, -1 to 1. */
  look: number;
  readonly shadow: Image;
  /** Rays behind a guest who just got the tea, and seconds since then. */
  readonly burst: Image;
  joyAge: number;
  wait: WaitingMood;
  aromaAge: number;
  brightAge: number;
  delightAge: number;
  readonly glint: Image;
  readonly stars: readonly [Image, Image];
  readonly items: readonly [Image, Image];
  readonly flower: Image;
  readonly closed: Image;
  readonly cap: Image;
  sip: number;
  gameLean: number;
  gameHop: number;
  readonly slip: Slip;
  /** Little signs that drift up: asleep, humming, telling stories. */
  readonly moods: readonly [Image, Image];
  mood: string;
  moodAge: number;
  /** Seconds since the last stroke, and since somebody else's drink was held out. */
  petAge: number;
  noAge: number;
  /** Seconds since sitting down. */
  satAge: number;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  age: number;
  table: number;
  /** The table this guest sits at, also while eating. */
  seat: number;
  rewrite: boolean;
}

/** Everything outside the window except Chasen: tables, guests on their way in and out, and their order slips. */
export class TerraceView implements DayView {
  private readonly art: ArtSheet;
  private readonly tables: Table[];
  private preview!: Box;
  private readonly summerNotes: Box[] = [];
  private readonly summerSeals: { x: number; y: number }[] = [];
  private readonly highNotes: Box[] = [];
  private readonly actors: Actor[];
  private readonly profiles = new Map<GuestId, TeaProfile>();
  private readonly greetings = new Greetings();
  private readonly offs: (() => void)[];
  private place!: Layout;
  private count = 0;
  private seats = -1;
  private clock = 0;
  private readonly shared: Image[];
  private readonly puff: Image;
  private sighAge = Infinity;
  private sighId = 0;
  private staringAt = -1;
  private upgrades!: DaySnapshot['upgrades'];
  private readonly strings: readonly Image[];
  private readonly pots: readonly Image[];
  private readonly chime: Image;
  /** Grandma, only for the very first bowl. */
  private readonly grandma: { readonly cat: SoftCat; readonly cup: Image; readonly burst: Image; readonly slip: Slip; age: number };
  private kitty = kittySpot(2);
  /** The kitten that was hired: where it is, and how far it still turns. */
  private readonly helper: { readonly image: Image; readonly shadow: Image; x: number; y: number; v: number; side: number; steps: number };

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly drawings = new Drawings(scene)) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    this.shared = Array.from({ length: Math.floor(MOST_TABLES / 2) }, () => picture(scene, 'table').setVisible(false));
    this.puff = art.image('puff').setVisible(false);
    this.tables = Array.from({ length: MOST_TABLES }, () => ({
      paw: art.image('paw').setVisible(false),
      shadow: art.image('shadow'),
      cushion: picture(scene, 'seat-1'),
      table: picture(scene, 'table'),
      dishes: picture(scene, 'dishes'),
      coins: art.image('coins'),
      dirtyAge: 0,
      bump: 0,
      wiggle: 0,
    }));
    this.strings = [0, 1, 2].map(() => picture(scene, 'decor-lights').setDepth(DEPTH.scenery + 2).setVisible(false));
    this.pots = POTS.map(({ v }) => picture(scene, 'decor-flowers').setDepth(floorDepth(v, -5)).setVisible(false));
    this.chime = picture(scene, 'decor-chime').setDepth(DEPTH.scenery + 3).setVisible(false);
    this.helper = { image: picture(scene, 'helper-sit').setVisible(false), shadow: art.image('shadow').setVisible(false), x: 0, y: 0, v: this.kitty.v, side: 1, steps: 0 };
    this.grandma = { cat: softCat(scene, 0.4), cup: picture(scene, 'usucha').setVisible(false), burst: art.image('burst').setVisible(false), slip: this.makeSlip(), age: 0 };
    this.actors = Array.from({ length: MAX_GUESTS }, (_, i) => ({
      greeting: new Greeting(),
      id: 0,
      shadow: art.image('shadow').setVisible(false),
      burst: art.image('burst').setVisible(false),
      joyAge: Infinity,
      wait: 'happy', aromaAge: Infinity, brightAge: Infinity, delightAge: Infinity,
      glint: art.image('glint').setVisible(false),
      stars: [art.image('star').setVisible(false), art.image('star').setVisible(false)] as const,
      cat: softCat(scene, i / MAX_GUESTS),
      look: 0,
      items: [picture(scene, 'usucha').setVisible(false), picture(scene, 'dango-golden').setVisible(false)] as const,
      flower: picture(scene, 'apple-flower').setVisible(false),
      slip: this.makeSlip(),
      closed: art.image('closed').setVisible(false), cap: art.image('snowCap').setVisible(false), sip: 0, gameLean: 0, gameHop: 0,
      moods: [art.image('mood-nap').setVisible(false).setDepth(DEPTH.slips), art.image('mood-nap').setVisible(false).setDepth(DEPTH.slips)] as const,
      mood: '', moodAge: 0, petAge: Infinity, noAge: Infinity, satAge: 0,
      x: 0, y: 0, fromX: 0, fromY: 0, age: 0, table: -1, seat: -1, rewrite: false,
    }));
    this.offs = [
      bus.on('sent', ({ parcel }) => {
        if (!isDrink(parcel.item) || reducedMotion) return;
        const guest = this.actors.find(actor => actor.id && actor.table === parcel.table);
        if (guest) guest.aromaAge = 0;
      }),
      bus.on('guestServed', ({ table }) => this.served(table)),
      bus.on('pet', ({ table }) => {
        if (table < 0) return;
        const actor = this.actors.find((one) => one.id && one.seat === table);
        if (actor) actor.petAge = 0;
      }),
      // One more bowl: a new slip for the same guest.
      bus.on('ordered', ({ id }) => {
        const actor = this.actors.find((one) => one.id === id);
        if (actor) actor.rewrite = true;
      }),
      bus.on('notYet', ({ what, index }) => {
        const table = what === 'table' && index !== undefined ? this.tables[index] : undefined;
        if (table) table.wiggle = 1;
        const other = what === 'wrong' ? this.actors.find((one) => one.id && one.seat === index) : undefined;
        if (other) other.noAge = 0;
      }),
      bus.on('sent', ({ parcel }) => {
        if (!isDrink(parcel.item)) return;
        for (const actor of this.actors) {
          if (actor.id && actor.table === parcel.table && actor.wait === 'sad') actor.brightAge = 0;
        }
      }),
      bus.on('screen', () => this.actors.forEach((actor) => this.dismiss(actor))),
    ];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
    this.count = 0;
    const { view } = layout;
    this.strings.forEach((image, i) => {
      const w = view.w * STRING.w;
      // One in the middle, then a pair over the whole terrace.
      image.setScale(w / image.width).setPosition(view.x + view.w * [0.26, 0.74, 0.5][i]!, view.y + view.h * (STRING.v + (i === 2 ? STRING.more : 0)));
    });
    this.chime.setPosition(view.x + CHIME.u * view.w, view.y + CHIME.v * view.h).setScale((view.h * CHIME.height) / this.chime.height);
  }

  /** The table whose order is under the finger, or -1. The one drawn last lies on top. */
  orderAt(x: number, y: number): number {
    let found = -1;
    for (const { id, seat, slip: { body, cards } } of this.actors) {
      if (!id || seat < 0 || !body.visible) continue;
      const half = (cards[1].visible ? WIDE : NARROW) / 2;
      if (Math.abs(x - body.x) <= half * body.scaleX && Math.abs(y - body.y) <= 50 * body.scaleY) found = seat;
    }
    return found;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.upgrades = day.upgrades;
    if (this.count !== day.tables.length || this.seats !== day.upgrades.cushions) this.setTables(day.tables.length);
    day.tables.forEach((table, i) => this.showTable(this.tables[i]!, table, dt));
    this.showDecor(day);
    this.showGrandma(day, dt);
    this.showHelper(day, dt);
    this.sighAge += dt;
    this.puff.setVisible(false);
    this.staringAt = -1;
    for (const guest of day.guests) {
      if (celebration(guest, day.day) < delight.seconds) {
        this.staringAt = guest.table;
        break;
      }
    }
    for (const actor of this.actors) if (actor.id && !day.guests.some(({ id }) => id === actor.id)) this.dismiss(actor);
    for (const guest of day.guests) {
      const actor = this.actors.find(({ id }) => id === guest.id) ?? this.welcome(guest);
      if (actor) this.showGuest(actor, guest, day, dt);
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.puff.destroy();
    for (const profile of this.profiles.values()) profile.destroy();
    for (const top of this.shared) top.destroy();
    for (const { cushion, table, shadow, dishes, coins, paw } of this.tables) {
      for (const image of [cushion, table, shadow, dishes, coins, paw]) image.destroy();
    }
    for (const image of [...this.strings, ...this.pots, this.chime, this.helper.image, this.helper.shadow]) image.destroy();
    const { grandma } = this;
    for (const one of [grandma.cat, grandma.cup, grandma.burst, grandma.slip.body]) one.destroy();
    for (const { cat, shadow, burst, items, slip, moods, stars, glint, closed, cap, flower } of this.actors) {
      cat.destroy();
      for (const image of [shadow, burst, cap, closed, flower, ...items, ...moods, ...stars, glint]) image.destroy();
      slip.body.destroy();
    }
    this.art.destroy();
  }

  private setTables(count: number): void {
    this.count = count;
    this.seats = this.upgrades.cushions;
    this.kitty = kittySpot(count, this.place.pairs);
    this.highNotes.length = this.summerNotes.length = this.summerSeals.length = 0;
    if (count > 1) this.preview = gateNote(this.place, count);
    for (let i = 0; count > 1 && i < count; i++) {
      for (const items of [1, 2]) {
        const note = festivalSlip(this.place, i, count, items);
        this.summerNotes.push(note);
        this.summerSeals.push(sealPlace(this.place, note, items));
      }
      this.highNotes.push(yamaSlip(this.place, i, count, 1), yamaSlip(this.place, i, count, 2));
    }
    Object.assign(this.helper, spotPlace(this.place, this.kitty));
    for (const top of this.shared) top.setVisible(false);
    this.tables.forEach((one, i) => {
      const { cushion, table, shadow, dishes, coins } = one;
      one.paw.setVisible(false);
      for (const image of [cushion, table, shadow]) image.setVisible(i < count);
      for (const image of [dishes, coins]) image.setVisible(false);
      if (i >= count) return;
      const { x, y, w, h } = tablePlace(this.place, i, count);
      const { v } = seatSpot(this.place, i, count);
      const { unit } = this.art;
      shadow.setPosition(x, y - 2).setScale((w / 100) * 1.12 * unit, (w / 100) * unit).setDepth(floorDepth(v, -4));
      swap(cushion, toolArt('cushions', this.upgrades)).setPosition(x, y - h * 1.02).setScale((w * 0.8) / cushion.width).setDepth(floorDepth(v, -3));
      table.setPosition(x, y).setScale(w / table.width).setDepth(floorDepth(v, 0));
      // Retain the two anchors for the cups, taps, seat bumps and separate bills.
      if (sharesTable(this.place, i, count)) {
        const seat = guestPlace(this.place, i, count);
        cushion.setPosition(seat.x, seat.y + seat.height * 0.05).setScale(seat.height / cushion.width);
        table.setVisible(false);
        shadow.setVisible(i % 2 === 0);
        if (i % 2 === 0) {
          const other = tablePlace(this.place, i + 1, count);
          const centre = (x + other.x) / 2;
          const top = this.shared[i / 2]!;
          const width = h / 0.48;
          top.setPosition(centre, y).setDepth(table.depth).setVisible(true).setScale(width / top.width);
          shadow.setPosition(centre, y - 2).setScale(width / 100 * unit);
        }
      }
      dishes.setPosition(x - w * 0.14, y - h * 0.62).setScale((w * 0.32) / dishes.width).setDepth(floorDepth(v, 1));
      coins.setPosition(x + w * 0.2, y - h * 0.66).setScale((w / 100) * unit).setDepth(floorDepth(v, 1.1));
    });
  }

  private showTable(one: Table, { state }: TableSnapshot, dt: number): void {
    one.paw.setVisible(false);
    const { cushion, dishes, coins, table } = one;
    const { unit } = this.art;
    const size = (table.displayWidth || 1) / 100;
    one.wiggle = Math.max(0, one.wiggle - dt * motion.wiggleSpeed);
    const sway = Math.sin(one.wiggle * Math.PI * motion.wiggleTurns) * one.wiggle * motion.wiggle;
    cushion.setRotation(sway).setVisible(true);
    table.setRotation(sway * 0.3);
    one.bump = Math.max(0, one.bump - dt * motion.bumpSpeed);
    const give = Math.sin(one.bump * Math.PI) * motion.bump;
    table.setScale(table.scaleX, table.scaleX * (1 - give));
    const dirty = state === 'dirty';
    one.dirtyAge = dirty ? one.dirtyAge + dt : 0;
    dishes.setVisible(dirty);
    coins.setVisible(dirty);
    if (!dirty) return;
    const land = pop(one.dirtyAge * 4);
    const hop = Math.max(0, Math.sin((one.dirtyAge / motion.dirtySeconds) * TAU)) * motion.dirtyHop;
    dishes.setScale(((size * 32) / dishes.width) * land);
    coins.setScale(size * unit * land * (1 + hop));
  }

  /** What was bought for the terrace can be seen on it. */
  private showDecor({ upgrades, wishes }: DaySnapshot): void {
    const { lights, flowers, chime } = upgrades;
    this.strings.forEach((image, i) => {
      image.setVisible(lights === 1 ? i === 2 : lights === 2 ? i < 2 : lights > 2);
      image.setRotation(Math.sin(this.clock * 0.9 + i * 2) * 0.006);
    });
    const size = guestHeight(this.place, this.count) * POT;
    this.pots.forEach((image, i) => {
      // On small terraces the couple uses the right corner. Put the flowers behind them.
      const { view } = this.place;
      const { u, v } = POTS[i]!;
      const x = view.x + (wishes && i === 0 ? TUNING.street9.bamboo.pot : u) * view.w;
      const y = view.y + (i === 1 && upgrades.couple && this.count <= 3 ? 0.47 : v) * view.h;
      image.setVisible(flowers > i).setPosition(x, y).setScale(size / image.height).setRotation(Math.sin(this.clock * 1.1 + i * 2) * 0.012);
    });
    this.chime.setVisible(chime > 0).setRotation(Math.sin(this.clock * 1.3) * 0.05 * (1 + chime * 0.3));
  }

  /** The hired kitten sits by the counter, pads to the coins and comes back. */
  private showHelper({ helper, upgrades, party }: DaySnapshot, dt: number): void {
    const one = this.helper;
    const { image, shadow } = one;
    const here = upgrades.kitty > 0;
    image.setVisible(here);
    shadow.setVisible(here);
    if (!here) return;
    const table = helper ? seatSpot(this.place, helper.table, this.count) : null;
    const goal = table ? { u: table.u + 0.045, v: table.v + 0.05 } : this.kitty;
    const { x: goalX, y: goalY } = spotPlace(this.place, goal);
    const [beforeX, beforeY] = [one.x, one.y];
    one.x = follow(one.x, goalX, motion.lineLag * 0.7, dt);
    one.y = follow(one.y, goalY, motion.lineLag * 0.7, dt);
    one.v = follow(one.v, goal.v, motion.lineLag * 0.7, dt);
    const pace = Math.hypot(one.x - beforeX, one.y - beforeY) / Math.max(dt, 0.001);
    const walks = pace > 12;
    if (Math.abs(one.x - beforeX) > 0.05) one.side = one.x > beforeX ? 1 : -1;
    one.steps += walks ? dt * 5 : 0;
    const tall = guestHeight(this.place, this.count) * 1.02;
    const hop = reducedMotion ? 0 : walks ? Math.abs(Math.sin(one.steps * Math.PI)) * 0.05 : party > 0 ? Math.abs(Math.sin(this.clock * 7)) * 0.12 : 0;
    const breath = reducedMotion || walks ? 0 : Math.sin(this.clock * 2.4) * 0.015;
    const size = tall / image.height;
    swap(image, walks ? (Math.floor(one.steps * 2) % 2 ? 'helper-step' : 'helper-walk') : 'helper-sit');
    const reach = !reducedMotion && helper ? Math.sin(Math.PI * smooth(helper.progress)) : 0;
    const roll = reducedMotion ? 0 : walks ? Math.sin(one.steps * Math.PI) * TUNING.acting.roll * one.side : -reach * TUNING.acting.bow;
    image.setPosition(one.x, one.y - hop * tall).setRotation(roll)
      .setScale(size * (walks ? one.side : 1) * (1 - breath), size * (1 + breath - reach * TUNING.acting.lift)).setDepth(floorDepth(one.v, 1.5));
    shadow.setPosition(one.x, one.y).setScale((tall / 150) * this.art.unit).setDepth(floorDepth(one.v, 1.4));
  }

  private welcome(guest: GuestSnapshot): Actor | undefined {
    const actor = this.actors.find(({ id }) => id === 0);
    if (!actor) return undefined;
    const gate = spotPlace(this.place, GATE);
    actor.id = guest.id;
    actor.x = actor.fromX = gate.x;
    actor.y = actor.fromY = gate.y;
    actor.age = actor.sip = 0;
    actor.look = actor.gameLean = actor.gameHop = 0;
    for (const image of actor.items) image.setData('age', 0);
    actor.cat.calm();
    actor.greeting.reset();
    actor.slip.shown = 0;
    actor.petAge = actor.joyAge = actor.noAge = Infinity;
    actor.wait = 'happy';
    actor.aromaAge = actor.brightAge = actor.delightAge = Infinity;
    // A saved guest with cool tea has already had time to settle in.
    actor.satAge = guest.stage === 'waiting' && guest.warmth <= waiting.looking ? waiting.calm : 0;
    actor.mood = '';
    this.writeSlip(actor.slip, guest);
    return actor;
  }

  private dismiss(actor: Actor): void {
    if (this.sighId === actor.id) this.sighAge = Infinity;
    actor.id = 0;
    actor.profile?.hide();
    actor.profile = undefined;
    for (const image of [actor.cat.mesh, actor.shadow, actor.burst, actor.closed, actor.flower, actor.cap, ...actor.items, ...actor.moods, ...actor.stars, actor.glint]) image.setVisible(false);
    actor.slip.body.setVisible(false);
  }

  private showGuest(actor: Actor, guest: GuestSnapshot, day: DaySnapshot, dt: number): void {
    actor.age += dt;
    actor.petAge += dt;
    actor.noAge += dt;
    actor.aromaAge += dt;
    actor.brightAge += dt;
    actor.delightAge = celebration(guest, day.day);
    actor.table = guest.stage === 'waiting' ? guest.table : -1;
    actor.seat = guest.stage === 'waiting' || guest.stage === 'eating' ? guest.table : -1;
    if (actor.rewrite) {
      actor.rewrite = false;
      this.writeSlip(actor.slip, guest);
    }
    const { place, clock } = this;
    const { cat, shadow } = actor;
    const { mesh, pose } = cat;
    const phase = guest.habit === 'twins' ? waiting.rhythm.twins : guest.id * 0.73;
    const breath = 1 + Math.sin((clock / motion.breathSeconds + phase) * TAU) * motion.breath;
    mesh.setVisible(true).setAlpha(1).setRotation(0);
    pose.sway = pose.tilt = pose.nod = pose.ear = 0;
    pose.breath = breath - 1;
    let look = 0;
    let squash = 1;
    const { landing } = TUNING.acting;
    let landingNow = false;
    let { v } = lineSpot(Math.max(0, guest.place));
    if (guest.stage === 'walking') v = lerp(v, seatSpot(this.place, guest.table, this.count).v - 0.03, smooth(guest.progress / (1 - motion.jump)));
    // A bow is made on the cushion, behind the table.
    const bows = guest.stage === 'leaving' && guest.progress < motion.bow;
    if (guest.stage === 'leaving') v = seatSpot(this.place, guest.table, this.count).v - (bows ? 0 : 0.05);
    const walking = walkerHeight(place, v, this.count);
    const tall = this.count >= 3 && guest.stage === 'line' && guest.guest !== 'yama' ? Math.min(walking, place.view.w * 0.078, place.view.h * 0.32) : walking;
    const size = Math.min(place.pairs ? 1.12 : Infinity, GUESTS[guest.guest].size ?? 1);
    const big = size > 1;
    const liftStep = big ? yama.lift : 1;

    if (guest.stage === 'line') {
      const goal = spotPlace(place, this.count >= 3 ? { u: 0.183 - guest.place * 0.073, v: 0.94 } : lineSpot(guest.place));
      const before = actor.x;
      actor.x = follow(actor.x, goal.x, motion.lineLag, dt);
      actor.y = follow(actor.y, goal.y, motion.lineLag, dt);
      actor.fromX = actor.x;
      actor.fromY = actor.y;
      const pace = Math.min(1, Math.abs(actor.x - before) / Math.max(dt, 0.001) / 40);
      const time = actor.age * (big ? yama.queuePace : 1);
      const hop = Math.abs(Math.sin(time * 11)) * motion.hop * pace * liftStep;
      this.stand(cat, guest.guest, false, pace > 0.2 ? time * 7 : 0);
      mesh.setPosition(actor.x, actor.y - hop * tall);
      pose.tilt = Math.sin((clock / motion.rockSeconds + phase) * TAU) * motion.headRock;
      look = Math.sin((clock / motion.tiltSeconds + phase) * TAU * 0.5) * motion.look;
      this.size(cat, tall, squash);
      shadow.setPosition(actor.x, actor.y);
    } else if (guest.stage === 'walking') {
      const seat = guestPlace(place, guest.table, this.count);
      const t = guest.progress;
      const walk = smooth(t / (1 - motion.jump));
      const jump = Math.max(0, (t - 1 + motion.jump) / motion.jump);
      actor.x = lerp(actor.fromX, seat.x, walk);
      actor.y = lerp(actor.fromY, seat.y + tall * 0.2, walk);
      const steps = walk * (big ? yama.strides : motion.hops);
      const hop = liftStep * (jump > 0 ? Math.sin(jump * Math.PI) * motion.jumpHeight : Math.abs(Math.sin(steps * Math.PI)) * motion.hop);
      const sits = landingNow = jump > landing.turn;
      this.stand(cat, guest.guest, sits, jump > 0 ? 0 : steps);
      mesh.setPosition(actor.x, lerp(actor.y, seat.y, smooth(jump)) - hop * tall);
      pose.sway = jump > 0 ? 0 : liftStep * (motion.stepLean + Math.sin(steps * Math.PI * 2) * motion.lean * 0.5);
      pose.ear = -hop * 2;
      pose.nod = jump > 0 ? 0 : Math.abs(Math.sin(steps * Math.PI)) * motion.stepNod * liftStep;
      squash = 1 + (jump > 0.85 ? -0.12 * Math.sin(((jump - 0.85) / 0.15) * Math.PI) : hop * 0.3);
      // The head keeps its size when the cat sits down.
      this.size(cat, sits ? seat.height : lerp(tall, seat.height * STANDS, smooth(jump / landing.turn)), squash);
      shadow.setPosition(actor.x, actor.y);
    } else if (guest.stage === 'leaving') {
      const seat = guestPlace(place, guest.table, this.count);
      const gate = spotPlace(place, GATE);
      // First a bow and a last smile for the kitchen, then off they go. Whoever got the wish skips.
      const bow = Math.min(1, guest.progress / motion.bow);
      const t = Math.max(0, (guest.progress - motion.bow) / (1 - motion.bow));
      if (bow < 1) {
        const deep = Math.sin(bow * Math.PI);
        cat.show(`${guest.guest}-happy`);
        actor.x = seat.x;
        actor.y = seat.y;
        mesh.setPosition(seat.x, seat.y);
        pose.nod = deep * 1.3;
        pose.tilt = deep * motion.headRock;
        this.size(cat, seat.height, 1 - deep * motion.bowDeep);
      } else {
        actor.x = lerp(seat.x, lerp(seat.x, gate.x, 0.62), t);
        actor.y = lerp(seat.y + tall * 0.2, gate.y, t);
        const steps = t * (big ? yama.leaving : 4);
        this.stand(cat, guest.guest, false, steps);
        mesh.setPosition(actor.x, actor.y - Math.abs(Math.sin(steps * Math.PI)) * liftStep * motion.hop * (guest.glad && !big ? motion.skip : 1) * tall).setAlpha(1 - smooth((t - 0.6) / 0.4));
        pose.sway = motion.stepLean;
        pose.nod = Math.abs(Math.sin(steps * Math.PI)) * liftStep * motion.stepNod;
        this.size(cat, lerp(seat.height * STANDS, tall, smooth(t * 3)), 1, -1);
      }
      shadow.setPosition(actor.x, actor.y);
    } else {
      const seat = guestPlace(place, guest.table, this.count);
      v = seatSpot(this.place, guest.table, this.count).v;
      const happy = guest.stage === 'eating';
      if (actor.satAge === 0) this.settleIn(guest.table);
      actor.satAge += dt;
      if (!happy) actor.joyAge = Infinity;
      else actor.joyAge = actor.joyAge === Infinity ? 0 : actor.joyAge + dt;
      const joy = joyOf(actor.joyAge);
      const petted = !happy && actor.petAge < motion.petSeconds;
      const t = guest.progress * TUNING.day.eatSeconds;
      const stars = actor.delightAge < delight.seconds;
      const glancing = !stars && actor.delightAge < delight.seconds + delight.glance;
      const pair = guest.habit === 'couple';
      const otherSeat = pair ? partnerOf(guest, day.guests) : undefined;
      const together = pair && guest.glad;
      const shared = together ? sharedTime(guest, otherSeat) : Infinity;
      const turning = shared < motion.couple.turn;
      const manner = MANNERS[guest.guest];
      const friend = (day.friends[guest.guest] ?? 0) >= TUNING.habits.friend;
      const picture = guest.order[0]?.cream ? 0 : guest.order[1]?.cream ? 1 : -1;
      const pause = picture < 0 ? 0 : motion.drawing.look;
      // The couple already pause together. Let the nod overlap that glance.
      const lookTime = together ? shared : glancing ? actor.delightAge - delight.seconds - delight.glance + pause : t;
      const admiring = happy && !stars && lookTime >= 0 && lookTime < pause;
      const delay = Math.max(pause, guest.habit ? manner.sip : 0);
      actor.sip = guest.holds || stars || glancing ? 0 : together ? sharedSip(shared) : happy ? lift(sipTime(t, delay)) : 0;
      const sipping = actor.sip > motion.sipFrom;
      const player = day.game?.tables.indexOf(guest.table) ?? -1;
      const playing = player >= 0 && day.game!.progress >= TUNING.gameView.trip;
      actor.wait = petted || playing || guest.habit === 'late' ? 'happy' : moodOf(guest, day.practice, actor.satAge);
      const sad = actor.wait === 'sad';
      const coming = !happy && guest.order.some((part) => part.sent && !part.served);
      const bright = actor.brightAge / waiting.brighten.seconds;
      const { greeting } = actor;
      const quiet = friend && !happy && !petted && !playing && !guest.asleep && !guest.holds && !together &&
        actor.wait === 'happy' && actor.noAge >= motion.noSeconds && bright >= 1 && this.staringAt < 0 &&
        (guest.habit !== 'bow' || actor.satAge >= motion.bowSeconds);
      if (quiet && !coming && actor.satAge >= greeting.next && this.greetings.start(guest.table, clock, manner)) {
        greeting.start = clock;
        greeting.next = actor.satAge + manner.seconds + motion.greeting.rest;
      }
      if (!quiet) greeting.start = -Infinity;
      const greetingNow = clock - greeting.start < manner.seconds;
      if (greetingNow) greeting.sample(manner, clock - greeting.start);
      // The painted sip has a tea bowl in it. Tall glasses only rise from the table.
      const bowl = inBowl(guest.order[0]!.item);
      if (sipping && bowl) cat.show(known(`${guest.guest}-sip`, `${guest.guest}-happy`));
      else if (sad) cat.show(known(`${guest.guest}-sad`, `${guest.guest}-wait`));
      else if (glancing || turning || admiring) cat.show(`${guest.guest}-wait`);
      else if (happy || petted || actor.brightAge < waiting.brighten.seconds) cat.show(`${guest.guest}-happy`);
      else if (guest.asleep) cat.show(known(`${guest.guest}-nap`, known(`${guest.guest}-wait-blink`, `${guest.guest}-wait`)));
      else if (greetingNow) cat.show(greeting.blink ? known(`${guest.guest}-wait-blink`, `${guest.guest}-wait`) : `${guest.guest}-wait`);
      else cat.show(blink(`${guest.guest}-wait`, clock, phase));
      const aroma = TUNING.aroma;
      const excited = !happy && !guest.asleep && !sad && !playing && !petted && !greetingNow && actor.aromaAge < aroma.seconds;
      const sniff = ((actor.satAge + phase * aroma.every) % aroma.every) / aroma.sniff;
      const curious = !reducedMotion && !happy && !coming && !sad && !playing && !guest.asleep && !greetingNow &&
        !petted && !guest.holds && actor.noAge >= motion.noSeconds && sniff < 1;
      if (excited && actor.aromaAge > aroma.blink) cat.show(`${guest.guest}-happy`);
      else if (curious) cat.show(known(`${guest.guest}-wait-blink`, `${guest.guest}-wait`));
      const cheer = happy && !sipping && !turning ? Math.abs(Math.sin(guest.progress * Math.PI * motion.happyHops)) * motion.happyHop * (1 - guest.progress * 0.6) : 0;
      const { rock, hops, gaze } = RHYTHMS[guest.habit ?? 'patient'] ?? CALM;
      const swing = Math.sin((clock / (motion.rockSeconds / rock) + phase) * TAU);
      // Now and then a little bounce, as if to look for the tea.
      const every = motion.bounceEvery / hops;
      const beat = ((clock + phase * every) % every) / motion.bounceSeconds;
      let hop = 0;
      if (bright < 1) hop = Math.sin(bright * Math.PI) * waiting.brighten.hop;
      else if (coming && actor.wait === 'happy') hop = Math.abs(Math.sin(clock * motion.eagerSpeed)) * motion.eager;
      else if (!friend && !happy && !guest.asleep && actor.wait === 'happy' && beat < 1) hop = Math.abs(Math.sin(beat * TAU)) * motion.bounce;
      pose.sway = swing * motion.rock;
      pose.tilt = swing * motion.headRock + (happy && !sipping ? Math.sin(clock * motion.eagerSpeed) * motion.headRock : 0);
      // After the tea comes the sweet, one small bite after the other.
      const chews = happy && t > motion.sipSeconds * 6 && guest.order.some((part) => !isDrink(part.item));
      pose.nod = sipping ? motion.sipNod : chews ? Math.max(0, Math.sin(t * motion.chewSpeed)) * motion.chew : guest.asleep ? motion.napNod : 0;
      // Ears flick now and then, more often in the rain.
      const flick = ((clock + phase * 2.3) % motion.flickEvery) / motion.flickSeconds;
      pose.ear = (bright < 1 ? -waiting.brighten.ear * Math.sin(bright * TAU) : 0) + (flick < 1 ? Math.sin(flick * Math.PI * 3) * motion.flick * (1 - flick) : 0);
      // A head that leans into the hand, from side to side.
      if (actor.petAge < motion.petSeconds) pose.tilt += Math.sin((actor.petAge / motion.petSeconds) * TAU * 1.5) * motion.petLean * (1 - actor.petAge / motion.petSeconds);
      // Bows first, then orders. And bows back.
      const polite = GUESTS[guest.guest].habit === 'bow' && !happy ? Math.min(actor.satAge, actor.petAge) / motion.bowSeconds : 1;
      const bent = polite < 1 ? Math.sin(polite * Math.PI) : 0;
      pose.nod += bent * 1.3;
      // All eyes on the waiter.
      if (!happy && !guest.asleep && actor.wait === 'happy') {
        const glad = this.actors.find((one) => one !== actor && one.id && one.seat >= 0 && one.joyAge < motion.joySeconds);
        // Two who do not speak look the other way.
        const other = day.day < QUARREL.until && QUARREL.cats.includes(guest.guest) && this.actors.find((one) => one !== actor && one.seat >= 0 && one.id && day.guests.some(({ id, guest: who }) => id === one.id && who !== guest.guest && QUARREL.cats.includes(who)));
        // A new place: look around first. And who would not turn to somebody who is so happy?
        if (!friend && actor.satAge < motion.aroundSeconds) look = Math.sin((actor.satAge / motion.aroundSeconds) * TAU) * motion.look;
        else if (other) look = -Math.sign(other.x - seat.x) * motion.look;
        else if (glad) look = Math.sign(glad.x - seat.x) * motion.look * Math.abs(gaze);
        else look = Math.max(-1, Math.min(1, (spotPlace(place, day.waiter).x - seat.x) / (place.stage.w * 0.3))) * motion.look * gaze;
      }
      if (actor.wait !== 'happy') look = this.waitingPose(actor, guest, seat.height * size, seat.y, dt);
      if (this.staringAt >= 0 && !guest.asleep && !stars && !glancing) {
        look = Math.sign(this.staringAt - guest.table) * delight.stare;
        pose.tilt = look * delight.tilt;
      }
      if (glancing) look = Math.sin((actor.delightAge - delight.seconds) / delight.glance * TAU) * delight.stare;
      // Tablemates exchange a look when they settle in together.
      if (!reducedMotion && !pair && !happy && !guest.asleep && sharesTable(place, guest.table, this.count)) {
        const neighbour = this.actors.find(one => one.id && one.seat === (guest.table ^ 1));
        if (neighbour) {
          const age = Math.min(neighbour.satAge, actor.satAge);
          const nod = Math.sin(Math.PI * smooth(age / motion.aroundSeconds));
          const direction = Math.sign(neighbour.seat - guest.table);
          look = lerp(look, direction, nod);
          pose.tilt += direction * TUNING.acting.bow * nod;
        }
      }
      const glance = motion.couple;
      if (pair && (guest.holds || turning || (!happy && !together && (clock + phase) % glance.every < glance.gaze))) {
        const partner = otherSeat && otherSeat.table >= 0 ? seatSpot(this.place, otherSeat.table, this.count) : GATE;
        look = Math.sign(partner.u - seatSpot(this.place, guest.table, this.count).u);
        pose.tilt = look * glance.tilt;
        pose.sway = look * glance.lean;
        hop = 0;
      }
      if (guest.habit === 'late' && !happy) {
        hop = 0;
        pose.tilt *= motion.late.rock;
        pose.sway *= motion.late.rock;
        look *= motion.late.gaze;
      }
      if (greetingNow) {
        look = greeting.look;
        // Canvas has no head mesh. Let the whole cat lean into a head tilt.
        pose.sway = greeting.sway || (!mesh.vertices ? greeting.tilt * motion.greeting.lean / motion.greeting.tilt : 0);
        pose.tilt = greeting.tilt;
        pose.nod = greeting.nod;
        hop = greeting.hop;
      }
      const play = TUNING.gameView;
      if (playing) {
        const other = day.game!.tables[player === 0 ? 1 : 0];
        look = Math.sign(other - guest.table);
        actor.gameLean = follow(actor.gameLean, look * play.lean, play.ease, dt);
        actor.gameHop = gameHop(day.game!.progress, day.upgrades.gameSkill, player);
        pose.tilt = pose.sway = hop = 0;
        pose.nod = motion.stepNod;
      } else if (actor.gameLean || actor.gameHop) {
        actor.gameLean = follow(actor.gameLean, 0, play.ease, dt);
        actor.gameHop = follow(actor.gameHop, 0, play.ease, dt);
        if (Math.abs(actor.gameLean) + actor.gameHop < 0.001) actor.gameLean = actor.gameHop = 0;
      }
      if (excited || curious) {
        const t = excited ? actor.aromaAge / aroma.seconds : sniff;
        const pulse = Math.sin(t * Math.PI);
        pose.tilt += pulse * manner.strength * aroma.tilt;
        pose.ear += Math.sin(t * TAU) * aroma.ear;
        pose.nod += pulse * aroma.nod;
        if (excited) hop += Math.abs(Math.sin(t * Math.PI * manner.beats)) * (1 - t) * aroma.lift;
        else hop -= pulse * aroma.lift / 2;
      }
      pose.sway += actor.gameLean;
      pose.tilt += actor.gameLean;
      hop += actor.gameHop;
      // No, thank you: that is not mine.
      if (actor.noAge < motion.noSeconds) look = Math.sin((actor.noAge / motion.noSeconds) * TAU * motion.noTurns) * motion.no * (1 - actor.noAge / motion.noSeconds);
      if (stars) {
        // The cup stays on the table. Each regular has a favourite way to celebrate.
        const wave = Math.sin(actor.delightAge / delight.seconds * Math.PI);
        const melts = MELTS.has(guest.guest);
        mesh.setPosition(seat.x, seat.y - (melts ? 0 : wave * delight.float * seat.height));
        this.size(cat, seat.height, melts ? 1 - wave * delight.melt : 1);
        look = pose.sway = pose.tilt = pose.nod = 0;
      } else {
        mesh.setPosition(seat.x, seat.y - hop * seat.height);
        let lower = sad ? waiting.droop.lower * Math.max(0, pose.nod) : greetingNow ? motion.greeting.lower * pose.nod : 0;
        if (admiring) {
          const dip = Math.sin(Math.PI * lookTime / pause);
          pose.nod = dip * motion.drawing.nod;
          look = lerp(look, cupOffset(picture, guest.order.length), dip);
          lower = dip * motion.drawing.lower;
        }
        const settle = Math.min(1, actor.satAge / landing.seconds);
        const dip = reducedMotion ? 0 : landing.give * (1 - settle) * Math.sin(settle * TAU);
        this.size(cat, seat.height * (1 + joy * motion.joy), (1 + cheer + hop - lower - dip) * (1 - bent * motion.bowDeep));
      }
      this.shine(actor.burst, joy, seat.x, seat.y - seat.height * 0.5, seat.height, floorDepth(v, -3.5), guest.glad || guest.paws === 3);
      actor.x = seat.x;
      actor.y = seat.y;
    }
    // Enlarge every pose about its painted feet or seat, never the table.
    if (big) mesh.setScale(mesh.scaleX * size, mesh.scaleY * size);
    const seated = guest.stage === 'waiting' || guest.stage === 'eating';
    if (!seated) actor.burst.setVisible(false);
    actor.look = follow(actor.look, look, actor.noAge < motion.noSeconds ? motion.lookLag * 0.2 : motion.lookLag, dt);
    pose.look = actor.look;
    const paired = (seated || bows || landingNow) && sharesTable(place, guest.table, this.count);
    cat.settle(dt);
    mesh.setVisible(!paired);
    // Keep the coins in front while the builder walks past each table.
    const crossing = (big || this.count >= 3) && (guest.stage === 'walking' || (guest.stage === 'leaving' && !bows));
    const depth = crossing ? floorDepth(Math.min(v, seatSpot(this.place, 0, this.count).v), -2) : floorDepth(v, seated || bows ? -1 : 0.5);
    mesh.setDepth(depth);
    if (paired) {
      // DayRun admits a returning visitor only after their last bow.
      if (!actor.profile) {
        actor.profile = this.profiles.get(guest.guest);
        if (!actor.profile) {
          actor.profile = new TeaProfile(this.scene, guest.guest);
          this.profiles.set(guest.guest, actor.profile);
        }
      }
      const height = Math.min(cat.tall, guestHeight(place, this.count) * TUNING.acting.profile.maxHeight);
      actor.profile.show(cat, guest.table % 2 ? -1 : 1, height, clock + phase, actor.sip);
    } else if (actor.profile) {
      actor.profile.hide();
      actor.profile = undefined;
    }
    this.showFeelings(actor, guest, depth);
    const snow = TUNING.air.snow;
    const gathers = seated && day.stop === 'nagano' && SNOW[day.day] === 'heavy' && actor.satAge > snow.settle;
    actor.cap.setVisible(gathers);
    if (gathers) {
      const top = CROWN[guest.guest] ?? 0.1;
      const x = mesh.vertices ? onGrid(mesh.vertices, 0.5, top, 0) * mesh.scaleX : 0;
      const y = mesh.vertices ? onGrid(mesh.vertices, 0.5, top, 1) * mesh.scaleY : (top - 1) * cat.tall;
      const frost = smooth((actor.satAge - snow.settle) / snow.gather);
      actor.cap.setPosition(mesh.x + x, mesh.y + y).setRotation(pose.tilt).setDepth(depth + 0.005);
      actor.cap.setScale(cat.tall * snow.cap / actor.cap.width * frost);
    }
    shadow.setVisible(!seated && !bows && mesh.alpha === 1).setDepth(depth - 0.001).setScale((tall * size / 118) * this.art.unit);
    this.showItems(actor, guest, dt);
    this.showMood(actor, guest, day, dt);
    this.showSlip(actor, guest, day, dt);
  }

  /** A shared clock keeps the twins together, even if one sat down later. */
  private waitingPose(actor: Actor, guest: GuestSnapshot, height: number, y: number, dt: number): number {
    const { search, tap, droop, sigh, rhythm } = waiting;
    const phase = guest.habit === 'twins' ? rhythm.twins : (guest.id * rhythm.phase) % 1;
    const { pose } = actor.cat;
    const quick = guest.habit === 'impatient' || guest.habit === 'hurry';
    const gentle = guest.habit === 'nap' || guest.habit === 'dreamy' || guest.habit === 'patient';
    const strength = quick ? tap.quick : gentle ? tap.gentle : 1;
    const pace = 1 + (phase - 0.5) * rhythm.spread;
    const side = phase < 0.5 ? -1 : 1;
    const time = this.clock * pace;
    const turn = Math.sin((time / search.seconds + phase) * TAU);
    const away = actor.table < this.count / 2 ? -1 : 1;
    const gaze = guest.habit === 'grumpy' ? away * (1 - 2 * smooth((turn - 1 + search.glance) / search.glance)) : turn;
    pose.sway = gaze * search.lean;
    pose.tilt = gaze * motion.headRock;
    if (actor.wait === 'looking') return gaze * search.turn;

    const sad = actor.wait === 'sad';
    const every = (sad ? sigh.sadEvery : sigh.every) / (pace * strength);
    if (this.sighAge >= sigh.seconds && (this.clock + phase * every) % every < dt) {
      this.sighId = actor.id;
      this.sighAge = 0;
    }
    if (sad) {
      const t = ((time + phase * droop.every) % droop.every) / droop.seconds;
      const hope = t < 1 ? Math.sin(t * Math.PI) ** 2 : 0;
      pose.nod = droop.nod - hope * droop.lift;
      pose.breath = motion.breath * Math.sin((time / droop.breath + phase) * TAU);
      pose.sway = gaze * droop.sway;
      return gaze * hope * search.turn;
    }

    // Up, down, up, down, then rest the paw on the rim.
    const beat = (time + phase * tap.every) % (tap.every / strength);
    const stroke = (beat < tap.gap ? beat : beat - tap.gap) / tap.seconds;
    const up = stroke < 1 ? Math.sin(stroke * Math.PI) : 0;
    const bump = stroke > 0.5 && stroke < 1.5 ? Math.sin((stroke - 0.5) * Math.PI) * strength : 0;
    const { table, paw } = this.tables[guest.table]!;
    table.setRotation(table.rotation + side * bump * tap.turn).setScale(table.scaleX, table.scaleY * (1 - bump * tap.give));
    paw.setVisible(true).setDepth(table.depth + 0.001).setTint(PAWS[guest.guest] ?? 0xfffaf2);
    paw.setPosition(table.x + side * tap.side * height, y - (tap.above + up * tap.up * strength) * height);
    paw.setScale(height * tap.size / paw.width);
    pose.tilt += side * bump * tap.tilt;
    pose.sway = (gentle ? gaze * search.lean : Math.sin((time / tap.swaySeconds + phase) * TAU) * tap.sway) + side * bump * tap.lean;
    pose.nod = bump * motion.stepNod;
    return gaze * search.turn;
  }

  /** One breath of mist for the whole terrace. Keep it below the slips. */
  private showFeelings(actor: Actor, guest: GuestSnapshot, depth: number): void {
    const { cat, glint, stars, brightAge, delightAge } = actor;
    const { mesh, tall } = cat;
    const { sigh, brighten } = waiting;
    const eyes = EYES[guest.guest];
    const side = guest.table < this.count / 2 ? 1 : -1;
    if (this.sighId === actor.id && this.sighAge < sigh.seconds) {
      if (actor.wait !== 'impatient' && actor.wait !== 'sad') this.sighAge = Infinity;
      else {
        const t = this.sighAge / sigh.seconds;
        const x = mesh.x + tall * side * sigh.drift * Math.sqrt(t);
        const y = mesh.y - tall * (1 - eyes.left.y - sigh.mouth + t * t * sigh.rise);
        this.puff.setVisible(true).setDepth(depth + 0.001).setPosition(x, y);
        this.puff.setScale(tall * sigh.size * pop(t) / this.puff.width).setAlpha(sigh.alpha * Math.sin(t * Math.PI));
      }
    }
    const t = brightAge / brighten.seconds;
    glint.setVisible(t < 1);
    if (t < 1) {
      glint.setDepth(depth + 0.001).setPosition(mesh.x + side * tall * brighten.side, mesh.y - tall * (brighten.above + t * brighten.rise));
      glint.setScale(tall * brighten.size * Math.sin(t * Math.PI) / glint.width);
    }

    const show = delightAge < delight.seconds;
    stars[0].setVisible(show);
    stars[1].setVisible(show && !actor.profile);
    if (!show) return;
    const width = cat.width * mesh.scaleX;
    const size = Math.max(delight.minStar, eyes.size * delight.star) * width;
    const fade = smooth(Math.min(delightAge, delight.seconds - delightAge) / delight.fade);
    for (let i = 0; i < 2; i++) {
      const eye = i ? eyes.right : eyes.left;
      const star = stars[i]!;
      star.setDepth(depth + 0.001).setAlpha(fade).setScale(size / star.width, size / star.height * Math.sqrt(mesh.scaleY / mesh.scaleX));
      if (actor.profile) {
        star.setDepth(depth + 0.006).setPosition(actor.profile.eyeX, actor.profile.eyeY);
        break;
      }
      // Follow the painted eyes through the little spring in the head.
      if (mesh.vertices) {
        star.setPosition(mesh.x + mesh.scaleX * onGrid(mesh.vertices, eye.x, eye.y, 0),
          mesh.y + mesh.scaleY * onGrid(mesh.vertices, eye.x, eye.y, 1));
      } else star.setPosition(mesh.x + (eye.x - 0.5) * width, mesh.y - (1 - eye.y) * tall);
    }
  }

  /** Soft rays behind somebody who is happy: gold for silky foam or a wish that was met. */
  private shine(image: Image, joy: number, x: number, y: number, tall: number, depth: number, gold: boolean): void {
    image.setVisible(joy > 0.01);
    if (!image.visible) return;
    image.setPosition(x, y).setDepth(depth).setRotation(this.clock * motion.burstTurn).setTint(gold ? 0xffe08a : 0xfffaf0);
    image.setAlpha(joy).setScale((tall / 100) * this.art.unit * (0.7 + 0.5 * joy));
  }

  /** She waits for the first bowl of the story, and drinks it with closed eyes. */
  private showGrandma({ tasting, waiter }: DaySnapshot, dt: number): void {
    const { cat, cup, burst, slip } = this.grandma;
    const { mesh, pose } = cat;
    mesh.setVisible(tasting !== null);
    cup.setVisible(tasting === 'sip');
    if (!tasting) {
      this.grandma.age = slip.shown = 0;
      burst.setVisible(false);
      slip.body.setVisible(false);
      return;
    }
    const sips = tasting === 'sip';
    const before = this.grandma.age;
    this.grandma.age = sips ? before + dt : 0;
    const { x, y, height } = guestPlace(this.place, 0, 1);
    const { v } = seatSpot(this.place, 0, 1);
    const swing = Math.sin((this.clock / motion.rockSeconds) * TAU);
    const joy = sips ? joyOf(Math.max(0, this.grandma.age - motion.sipSeconds * 2)) : 0;
    cat.show(sips ? 'grandma-happy' : blink('grandma-idle', this.clock, 0.3));
    pose.sway = swing * motion.rock;
    pose.tilt = swing * motion.headRock;
    pose.breath = Math.sin((this.clock / motion.breathSeconds) * TAU) * motion.breath;
    pose.nod = sips ? motion.sipNod * lift(this.grandma.age) : 0;
    pose.look = sips ? 0 : Math.max(-1, Math.min(1, (spotPlace(this.place, waiter).x - x) / (this.place.stage.w * 0.3))) * motion.look;
    cat.settle(dt);
    const size = (height * GRANDMA * (1 + joy * motion.joy * 0.5)) / cat.height;
    mesh.setPosition(x, y + height * 0.06).setScale(size).setDepth(floorDepth(v, -1));
    this.shine(burst, joy, x, y - height * 0.6, height * 1.2, floorDepth(v, -3.5), true);
    if (sips) {
      const table = tablePlace(this.place, 0, 1);
      const up = lift(this.grandma.age);
      swap(cup, served('usucha', this.upgrades)).setDepth(floorDepth(v, 1)).setPosition(table.x, table.y - table.h * 0.55 - up * height * 0.32).setRotation(-up * 0.1);
      cup.setScale(fit(cup, table.w * motion.cupWide, table.h * motion.cupTall) * pop(this.grandma.age * 4));
    }
    if (!sips && slip.shown === 0) this.writeSlip(slip, FIRST_ORDER);
    slip.shown = follow(slip.shown, sips ? 0 : 1, 1 / motion.slipSpeed / 2, dt);
    const spot = slipPlace(this.place, 0, 1, 1);
    const beat = 1 + Math.sin(this.clock * motion.aimPulse * 2) * motion.aimSize;
    slip.body.setVisible(slip.shown > 0.03).setPosition(x + height * 0.78, y - height * 0.98).setScale((spot.h / 100) * pop(slip.shown) * beat);
    for (const one of [...slip.aims, slip.barBack, slip.bar, slip.dots]) one.setVisible(false);
  }

  /** Somebody drops onto the cushion, and it gives way. */
  private settleIn(table: number): void {
    const one = this.tables[table];
    if (one) one.wiggle = Math.max(one.wiggle, motion.settle);
  }

  /** The table gives a little, and its guest is startled in a nice way. */
  private served(table: number): void {
    const one = this.tables[table];
    if (one) one.bump = 1;
    for (const actor of this.actors) if (actor.id && actor.table === table) actor.cat.knock(motion.startle);
  }

  /** Sitting, or on its feet with one foot after the other. */
  private stand(cat: SoftCat, guest: GuestId, sits: boolean, steps: number): void {
    cat.show(sits ? `${guest}-wait` : Math.floor(steps * 2) % 2 ? known(`${guest}-step`, `${guest}-walk`) : `${guest}-walk`);
  }

  /** Sized by the head: no guest is bigger than the others because of how much body was painted. */
  private size(cat: SoftCat, height: number, squash: number, side = 1): void {
    const scale = (height / cat.height) * cat.even;
    cat.mesh.setScale(scale * (2 - squash) * side, scale * squash);
  }

  /** What has been brought already stands on the table. */
  private showItems({ items, flower, age, joyAge, delightAge, closed, profile, sip: liftCup }: Actor, { stage, order, table, progress, holds }: GuestSnapshot, dt: number): void {
    flower.setVisible(false);
    closed.setVisible(holds);
    if (holds) {
      const top = this.tables[table]!.table;
      closed.setPosition(top.x - (order.length > 1 ? top.displayWidth * 0.14 : 0), top.y - top.displayWidth * 0.22)
        .setScale(top.displayWidth * motion.cupWide / closed.width).setDepth(top.depth + 0.01);
    }
    const seated = stage === 'waiting' || stage === 'eating';
    items.forEach((image, i) => {
      const part = order[i];
      const shows = seated && part?.served === true && !(holds && isDrink(part.item));
      if (!shows) {
        image.setVisible(false).setData('age', 0);
        return;
      }
      const { x, y, w, h } = tablePlace(this.place, table, this.count);
      const { v } = seatSpot(this.place, table, this.count);
      image.setData('age', (image.getData('age') as number) + dt);
      const elapsed = image.getData('age') as number;
      const drop = part.cream ? (1 - smooth(elapsed / motion.drawing.land)) * motion.drawing.drop : 0;
      const land = part.cream ? (order.length === 1 ? motion.drawing.size : 1) : pop(elapsed * 4);
      this.drawings.show(image, part, this.upgrades);
      const dango = part.item === 'dango';
      const drink = isDrink(part.item);
      const spread = cupOffset(i, order.length);
      // A sip: the cup goes up to the mouth and comes back.
      const t = stage === 'eating' ? progress * TUNING.day.eatSeconds : 0;
      const sip = drink && i === 0 ? liftCup : 0;
      const inPaws = !profile && sip > motion.sipFrom && inBowl(part.item);
      image.setVisible(!inPaws).setDepth(floorDepth(v, 1)).setRotation(dango ? 1.25 : -sip * 0.12);
      // Make room for a guest who melts right down to the rim.
      const room = 1 - smooth((delightAge - delight.seconds) / delight.glance);
      const across = lerp(spread, i ? delight.cupSide : -delight.cupSide, room);
      const forward = part.cream ? motion.drawing.forward * (1 - sip) : 0;
      image.setPosition(x + across * w, y - h * ((dango ? 0.78 : 0.55) - Math.max(forward, room * delight.cupLower) + drop) - sip * h * 0.22);
      // A sweet gets smaller, bite by bite. The last one stays for the plate.
      const bites = drink ? 0 : Math.max(0, t - motion.sipSeconds * 6) / Math.max(0.1, TUNING.day.eatSeconds - motion.sipSeconds * 6);
      const grow = drink ? 1 + joyOf(joyAge) * motion.joyCup : 1 - Math.floor(bites * 3) * motion.bite;
      image.setScale(fit(image, dango ? w : w * (drink ? motion.cupWide : 0.4), dango ? h * 0.78 : drink ? h * motion.cupTall : h * 0.74) * land * lerp(grow, delight.cupSize, room));
      if (profile && sip > 0) profile.drink(image, sip, inBowl(part.item));
      if (age < 0) image.setVisible(false);
      if (!drink) garnish(flower, image, part);
    });
  }

  /** What the guest is doing while it sits there, without a word. */
  private showMood(actor: Actor, guest: GuestSnapshot, day: DaySnapshot, dt: number): void {
    const { moods } = actor;
    const { stage } = this.place;
    const seated = guest.stage === 'waiting' || guest.stage === 'eating';
    const company = guest.habit === 'chat' && day.guests.some((one) => one !== guest && (one.stage === 'waiting' || one.stage === 'eating'));
    const mood = !seated ? '' : guest.asleep ? 'nap' : guest.habit === 'hum' && guest.stage === 'waiting' && guest.paws === 0 ? 'hum' : company ? 'chat' : '';
    if (mood !== actor.mood) {
      actor.mood = mood;
      actor.moodAge = 0;
      if (mood) for (const image of moods) this.art.use(image, `mood-${mood}`);
    }
    actor.moodAge += dt;
    const tall = guestHeight(this.place, this.count);
    moods.forEach((image, i) => {
      // The second one follows half a breath later.
      const age = actor.moodAge / motion.moodSeconds - i * 0.5;
      const t = age % 1;
      const quiet = mood === 'hum' && actor.wait !== 'happy' && (i > 0 || Math.floor(age) % waiting.humEvery !== 0);
      image.setVisible(mood !== '' && age >= 0 && !quiet && actor.wait !== 'sad');
      if (!image.visible) return;
      const side = (i ? 0.62 : 0.5) + Math.sin(t * TAU) * motion.moodSway;
      // At the edge of the screen the signs rise on the inner side.
      image.setPosition(actor.x + tall * (actor.x + tall * 0.95 > stage.x + stage.w ? -side : side), actor.y - tall * (0.55 + t * motion.moodRise));
      image.setScale(((tall * motion.moodSize) / 20) * this.art.unit * (0.7 + 0.5 * t)).setAlpha(Math.min(1, t * 5, (1 - t) * 3));
    });
  }

  private makeSlip(): Slip {
    const { art, scene } = this;
    const aims = [art.image('aim1'), art.image('aim2')] as const;
    const cards = [art.image('slip1'), art.image('slip2')] as const;
    const parts = [0, 1].map(() => ({ icon: picture(scene, 'usucha').setOrigin(0.5), wish: scene.add.image(0, 0, '__DEFAULT').setVisible(false), check: art.image('check') }));
    const barBack = art.image('barBack');
    const bar = art.image('bar').setOrigin(0, 0.5);
    const sign = art.image('patient');
    const cups = art.image('couple').setVisible(false);
    const dots = art.image('dots').setPosition(0, -9);
    const body = scene.add.container(0, 0, [...aims, ...cards, ...parts.flatMap(({ icon, wish, check }) => [icon, wish, check]), cups, dots, barBack, bar, sign]);
    return { body: body.setDepth(DEPTH.slips).setVisible(false), aims, cards, parts, barBack, bar, sign, dots, cups, shown: 0, checks: [0, 0] };
  }

  /** Slips are drawn 100 units high. */
  private writeSlip({ cards, parts, sign, checks }: Slip, { order, habit }: { readonly order: readonly OrderPart[]; readonly habit: HabitId | null }): void {
    const two = order.length > 1;
    checks[0] = checks[1] = 0;
    sign.setVisible(habit !== null);
    if (habit) this.art.use(sign, habit).setPosition(two ? -75 : -43, -44);
    cards[0].setVisible(!two);
    cards[1].setVisible(two);
    parts.forEach(({ icon, wish, check }, i) => {
      const part = order[i];
      wish.setVisible(false);
      icon.setVisible(!!part);
      check.setVisible(false);
      if (!part) return;
      const x = two ? (i === 0 ? -36 : 38) : 0;
      swap(icon, served(part.item, this.upgrades)).setOrigin(0.5).setPosition(x, -9);
      icon.setRotation(part.item === 'dango' ? 0.5 : 0).setScale(fit(icon, 66, 66));
      check.setPosition(x + 20, 12);
      if (part.draw) swap(wish, `icon-${part.draw}`).setPosition(x + 18, 4).setScale(fit(wish, note.badge, note.badge));
    });
  }

  private showSlip(actor: Actor, guest: GuestSnapshot, day: DaySnapshot, dt: number): void {
    const { slip } = actor;
    const { unit } = this.art;
    const front = guest.stage === 'line' && guest.place === 0;
    const wanted = guest.stage === 'waiting' || (front && !CONTEST.has(day.day) && day.guests.every((one) => one.stage !== 'walking'));
    slip.shown = follow(slip.shown, wanted ? 1 : 0, 1 / motion.slipSpeed / 2, dt);
    const shows = slip.shown > 0.03;
    slip.body.setVisible(shows);
    if (!shows) return;
    const small = guest.stage === 'line' || guest.stage === 'walking';
    const items = guest.order.length;
    const big = (GUESTS[guest.guest].size ?? 1) > 1;
    if (this.count >= 3 && small) {
      // Preview the front order in the gap between the crew and the first table.
      const { view } = this.place;
      const height = Math.min(this.preview.h, view.w * 0.041);
      slip.sign.setPosition(items > 1 ? -60 : -28, -28);
      slip.body.setPosition(view.x + view.w * 0.177, view.y + view.h * 0.445).setScale(height / 100 * smooth(slip.shown));
    } else if (this.count >= 3 && (!big || this.place.pairs)) {
      const box = this.summerNotes[guest.table * 2 + items - 1]!;
      slip.sign.setPosition(items > 1 ? -60 : -28, -28);
      slip.body.setPosition(box.x, box.y).setScale(box.h / 100 * smooth(slip.shown));
    } else if (big || (small && day.day >= FESTIVAL)) {
      const box = small ? this.preview : this.highNotes[guest.table * 2 + items - 1]!;
      const y = small ? Math.max(box.y, actor.y - actor.cat.tall - box.h / 2) : box.y;
      slip.sign.setPosition(items > 1 ? -60 : -28, -28);
      slip.body.setPosition(box.x, y).setScale(box.h / 100 * smooth(slip.shown));
    } else if (small) {
      const { tall } = actor.cat;
      const { stage } = this.place;
      const size = guestHeight(this.place, this.count) * 0.5;
      slip.body.setPosition(Math.max(stage.x + size * (items > 1 ? 0.84 : 0.52), actor.x), actor.y - tall * 1.02 - size / 2).setScale((size / 100) * pop(slip.shown));
    } else {
      const summer = day.day >= FESTIVAL && !GUESTS[guest.guest].tall;
      const seal = summer ? this.summerSeals[guest.table * 2 + items - 1] : undefined;
      if (seal) slip.sign.setPosition(seal.x, seal.y);
      const spot = summer
        ? this.summerNotes[guest.table * 2 + items - 1]
        : slipPlace(this.place, guest.table, this.count, items, GUESTS[guest.guest].tall);
      const aimed = day.target === guest.table;
      const beat = aimed ? 1 + Math.sin(this.clock * motion.aimPulse * 2) * motion.aimSize : 1;
      // It hangs right above the ears, also of a small cat.
      const lower = guestPlace(this.place, guest.table, this.count).height * (1 - evenHead(guest.guest));
      slip.body.setPosition(spot.x, spot.y + lower).setScale((spot.h / 100) * pop(slip.shown) * beat);
    }
    // The slip says no as well: on a small screen it can hide the face.
    const no = actor.noAge / motion.noSeconds;
    slip.body.setRotation(!big && no < 1 ? Math.sin(no * TAU * motion.noTurns) * motion.noSlip * (1 - no) : 0);
    const aimed = !small && day.target === guest.table;
    slip.aims[0].setVisible(aimed && items === 1);
    slip.aims[1].setVisible(aimed && items > 1);
    slip.cups.setVisible(guest.holds).setPosition(slip.parts[0]!.icon.x, -9).setScale(unit * 1.6);
    slip.sign.setVisible(guest.habit !== null && !guest.holds);
    guest.order.forEach((part, i) => {
      const { icon, wish, check } = slip.parts[i]!;
      wish.setVisible(!!part.draw && !part.sent && !guest.thinking && !guest.holds);
      if (wish.visible && big && !small) {
        const h = this.highNotes[guest.table * 2 + items - 1].h;
        wish.setScale(Math.max(note.badge, note.minBadge * 100 / h) / wish.width);
      }
      slip.checks[i] = Math.min(1, slip.checks[i]! + (part.sent ? dt * motion.partSpeed : 0));
      const held = guest.holds && isDrink(part.item);
      icon.setAlpha(guest.thinking || held ? 0 : part.sent ? 0.35 : 1);
      check.setVisible(part.sent && !held).setScale(unit * pop(slip.checks[i]!));
    });
    const newSign = guest.habit === 'atOnce' || guest.habit === 'other';
    slip.sign.setScale(unit * (big ? note.compactSign : newSign ? note.sign : 1));
    slip.dots.setVisible(guest.thinking).setScale(unit * (1 + 0.08 * Math.sin(this.clock * motion.aimPulse * 2)));
    const width = items > 1 ? 128 : 68;
    slip.barBack.setVisible(!small).setScale(unit * (width / 100), unit).setPosition(0, 38);
    slip.bar.setVisible(!small && guest.warmth > 0.02).setPosition(-width / 2, 38).setScale(unit * (width / 100) * guest.warmth, unit);
    slip.bar.setTint(guest.warmth > 0.5 ? 0x8cc06a : guest.warmth > 0.2 ? 0xf6c453 : 0xe3c9a4);
  }
}

/** Follow any sweet through its landing and each bite. */
function garnish(flower: Image, sweet: Image, part: OrderPart): void {
  if (!part.whole || !sweet.visible) return;
  flower.setVisible(true).setDepth(sweet.depth + 0.001)
    .setPosition(sweet.x, sweet.y + (1 - sweet.originY - note.petalY) * sweet.displayHeight)
    .setScale(sweet.displayWidth * note.flower / flower.width);
}

// Height of the first painted pixel in the middle of the waiting picture.
const CROWN: Partial<Record<GuestId, number>> = {
  anko: 0.01, fuku: 0.05, goya: 0.05, kaede: 0.04, minato: 0.06, nami: 0.07, natsu: 0.04,
  ohagi: 0.13, umi: 0.07, yone: 0.06, yuzu: 0.03,
};

/** The couple arrives on consecutive visits. A guest still in line looks back from the gate. */
function partnerOf(guest: GuestSnapshot, guests: readonly GuestSnapshot[]): GuestSnapshot | undefined {
  for (const other of guests) {
    if (other.habit === 'couple' && other.guest !== guest.guest && other.stage !== 'leaving'
      && Math.abs(other.id - guest.id) === 1 && other.glad === guest.glad) return other;
  }
}

/** A missing sweet can leave one partner in 'waiting'. Both follow the earlier meal, even after a reload. */
export function sharedTime(guest: Pick<GuestSnapshot, 'holds' | 'glad' | 'progress'>, partner?: Pick<GuestSnapshot, 'holds' | 'glad' | 'progress'>): number {
  if (!partner || guest.holds || partner.holds || !guest.glad || !partner.glad) return Infinity;
  return Math.max(guest.progress, partner.progress) * TUNING.day.eatSeconds;
}

export function sharedSip(seconds: number): number {
  const t = seconds - motion.couple.turn;
  return t > 0 && t < motion.sipSeconds * 2 ? lift(t) : 0;
}

/** Even a rare starry-eyed reaction waits for their shared sip. */
function celebration(guest: GuestSnapshot, day: number): number {
  const age = joyTime(guest, day, SHOW_EGGS);
  if (guest.habit !== 'couple') return age;
  const after = age - motion.couple.turn - motion.sipSeconds * 2;
  return after < 0 ? Infinity : after;
}

/** How the body tells what a guest is like: how fast it rocks, how often it bounces, and how much it looks at the waiter. Below zero it looks away. */
interface Rhythm {
  readonly rock: number;
  readonly hops: number;
  readonly gaze: number;
}
const MELTS = new Set<GuestId>(['mochi', 'anko', 'ohagi', 'kumo', 'kabocha', 'goya', 'goma', 'gen', 'kaede', 'tako', 'yuki', 'yone', 'haru']);
/** Most paws are cream. These guests have their own colour. */
const PAWS: Readonly<Partial<Record<GuestId, number>>> = {
  anko: 0x905246, gen: 0x795045, kabocha: 0x5a4c4e, kasa: 0xb59f94, nami: 0x99664e, sakura: 0xeab49e,
  // Centre of the left mitten at (170, 520) in the 529 by 560 waiting pictures.
  yone: 0xfff9ef, haru: 0xfff9ef, natsu: 0xfff9ef,
  goma: 0xffedd3, kuri: 0xffedd3, yuzu: 0xfff0d4,
};
const CALM: Rhythm = { rock: 1, hops: 1, gaze: 1 };
const RHYTHMS: Readonly<Partial<Record<HabitId, Rhythm>>> = {
  impatient: { rock: 2.6, hops: 3.4, gaze: 1.3 }, hurry: { rock: 1.7, hops: 2, gaze: 1.2 }, grumpy: { rock: 0.6, hops: 0.2, gaze: -0.9 },
  nap: { rock: 0.6, hops: 0.3, gaze: 0.4 }, dreamy: { rock: 0.7, hops: 0.3, gaze: -0.4 }, hum: { rock: 1.6, hops: 1.4, gaze: 0.7 },
  room: yama, late: motion.late, couple: motion.pair,
  exact: { rock: 0.35, hops: 0.1, gaze: 0.9 }, two: { rock: 1.3, hops: 0.9, gaze: 0.8 }, first: { rock: 1.9, hops: 1.2, gaze: 1.3 }, byHand: { rock: 0.5, hops: 0.2, gaze: 0.6 },
  cheer: { rock: 1.5, hops: 1.8, gaze: 1 }, giving: { rock: 1, hops: 0.6, gaze: 0.5 }, encore: { rock: 1.1, hops: 1.7, gaze: 1.2 },
};

function softCat(scene: Phaser.Scene, phase: number): SoftCat {
  const cat = new SoftCat(scene, 'kasa-wait', phase);
  cat.mesh.setVisible(false);
  return cat;
}

/** Grandma sits taller than the guests: her picture has a scarf and a wide skirt. */
const GRANDMA = 1.25;
const FIRST_ORDER = { order: [{ item: 'usucha', sent: false, served: false }], habit: null } as const;

/** Rises quickly and fades slowly, 0 to 1, after `age` seconds. */
function joyOf(age: number): number {
  const t = age / motion.joySeconds;
  return t >= 1 ? 0 : t < 0.18 ? pop(t / 0.18) : 1 - smooth((t - 0.45) / 0.55);
}

/** How high the cup is, 0 to 1, after `t` seconds of eating: three sips. */
function lift(t: number): number {
  return t < motion.sipSeconds * 6 ? Math.max(0, Math.sin((t / motion.sipSeconds / 2) * Math.PI)) : 0;
}

/** Drinks in a tea bowl, like the one in the painted sip. */
const inBowl = (item: ItemId): boolean => item === 'usucha' || item === 'latte' || item === 'honey' || item === 'hojicha' || item === 'snowcheese' || item === 'chestnut';

/** The special drawing if this cat has one. */
function known(name: string, otherwise: ArtName): ArtName {
  return name in ART ? (name as ArtName) : otherwise;
}

function drawParts(art: ArtSheet): void {
  art.add('snowCap', box(18, 7), (pen) => {
    for (const [x, y, r] of [[-9, 0, 6], [0, -1, 9], [9, 0, 6]] as const) {
      ellipse(pen, x, y, r, r * 0.52);
      finish(pen, '#fff', '#d2e4f7', 1.5);
    }
    ellipse(pen, 0, 0, 13, 3);
    finish(pen, '#fff', null);
  });
  art.add('closed', box(25, 18), (pen) => {
    pen.beginPath();
    pen.arc(0, -5, 19, 0, Math.PI);
    pen.closePath();
    finish(pen, PAINT.cream, INK, 3);
    ellipse(pen, 0, -6, 20, 5);
    finish(pen, PAINT.glaze, INK, 3);
    ellipse(pen, 0, -12, 5, 3);
    finish(pen, PAINT.glazeShade, INK, 2.5);
    for (const side of [-1, 1]) {
      ellipse(pen, side * 17, 2, 5.5, 6);
      finish(pen, '#fff9ef', INK, 2.4);
    }
  });
  art.add('paw', box(12, 9), (pen) => {
    ellipse(pen, 0, 0, 10, 7);
    finish(pen, '#ffffff', INK, 2);
  });
  art.add('puff', box(16, 12), (pen) => {
    for (const x of [-7, 0, 7]) {
      ellipse(pen, x, x ? 2 : -2, 7, 7);
      finish(pen, '#fffdf5', null);
    }
  });
  art.add('glint', box(13), (pen) => {
    pen.beginPath();
    pen.moveTo(0, -11);
    pen.quadraticCurveTo(2, -2, 10, 0);
    pen.quadraticCurveTo(2, 2, 0, 11);
    pen.quadraticCurveTo(-2, 2, -10, 0);
    pen.quadraticCurveTo(-2, -2, 0, -11);
    finish(pen, '#fff59b', '#fffdf6', 2);
  });
  art.add('star', box(18), (pen) => {
    pen.beginPath();
    pen.moveTo(-5, -9);
    pen.quadraticCurveTo(0, -22, 5, -9);
    pen.quadraticCurveTo(6, -7, 12, -7);
    pen.quadraticCurveTo(21, -6, 10, 4);
    pen.quadraticCurveTo(16, 21, 0, 12);
    pen.quadraticCurveTo(-16, 21, -10, 4);
    pen.quadraticCurveTo(-21, -6, -12, -7);
    pen.quadraticCurveTo(-6, -7, -5, -9);
    pen.closePath();
    finish(pen, '#ffda49', '#854215', 2);
    ellipse(pen, -3, -4, 3, 2);
    finish(pen, '#fffbd1', null);
  });
  for (const habit of HABITS) art.add(habit, box(22), (pen) => drawHabit(pen, habit, 19));
  art.add('burst', box(104), (pen) => {
    for (let i = 0; i < 12; i++) {
      const at = (i / 12) * TAU;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(Math.cos(at - 0.13) * 100, Math.sin(at - 0.13) * 100);
      pen.quadraticCurveTo(Math.cos(at) * 107, Math.sin(at) * 107, Math.cos(at + 0.13) * 100, Math.sin(at + 0.13) * 100);
      pen.closePath();
      finish(pen, 'rgba(255, 255, 255, 0.72)', null);
    }
  });
  art.add('mood-nap', box(12), (pen) => {
    drawZ(pen, 0, 0, 5.5, 5.5, '#fffdf6');
    drawZ(pen, 0, 0, 5.5, 2.8);
  });
  art.add('mood-hum', box(12), (pen) => drawNote(pen, 1.6));
  art.add('mood-chat', box(12), (pen) => drawTalk(pen, 1.5));
  art.add('dots', box(26, 8), (pen) => {
    for (const x of [-17, 0, 17]) {
      ellipse(pen, x, 0, 5.5, 5.5);
      finish(pen, INK, null);
    }
  });
  art.add('shadow', box(52, 12), (pen) => {
    pen.globalAlpha = 0.16;
    ellipse(pen, 0, 0, 50, 9);
    finish(pen, INK, null);
    pen.globalAlpha = 1;
  });
  art.add('coins', box(16, 14), (pen) => {
    for (const [x, y] of [[-6, 5], [6, 6], [0, -2]] as const) {
      ellipse(pen, x, y, 7.4, 6.4);
      finish(pen, PAINT.gold, INK, 1.7);
      ellipse(pen, x, y, 3.2, 2.7);
      finish(pen, PAINT.goldShade, null);
    }
  });
  const card = (name: string, width: number, grow: number, fill: string, ink: string | null, weight: number) =>
    art.add(name, box(width / 2 + 8, 64), (pen) => {
      pen.beginPath();
      pen.roundRect(-width / 2 - grow, -50 - grow, width + 2 * grow, 100 + 2 * grow, 17 + grow);
      finish(pen, fill, ink, weight);
      if (grow > 0) return;
      pen.beginPath();
      pen.moveTo(-8, 49);
      pen.lineTo(0, 60);
      pen.lineTo(8, 49);
      finish(pen, fill, ink, weight);
      line(pen, [-7, 48, 7, 48], fill, 5);
    });
  card('aim1', 98, 6, PAINT.matcha, null, 0);
  card('aim2', 162, 6, PAINT.matcha, null, 0);
  card('slip1', NARROW, 0, '#fffdf6', INK, 4);
  card('slip2', WIDE, 0, '#fffdf6', INK, 4);
  art.add('barBack', box(50, 5), (pen) => {
    pen.beginPath();
    pen.roundRect(-50, -4.5, 100, 9, 4.5);
    finish(pen, PAINT.creamShade, null);
  });
  art.add('bar', box(50, 5), (pen) => {
    pen.beginPath();
    pen.roundRect(-50, -4.5, 100, 9, 4.5);
    finish(pen, '#ffffff', null);
  });
  art.add('check', box(18), (pen) => {
    ellipse(pen, 0, 0, 15, 15);
    finish(pen, PAINT.matcha, INK, 3);
    drawPaw(pen, 0.85, '#fffdf6');
  });
}
