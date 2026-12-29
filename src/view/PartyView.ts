import type * as Phaser from 'phaser';
import { FEATS } from '../config/content';
import { MOST_TABLES } from '../config/floor';
import {
  foodPlace, foodsOf, guestPlace, kittenPlace, lanternPlace, slipPlace, spotPlace, tablePlace,
  type Box, type FoodId, type Layout, type Standing,
} from '../config/layout';
import { TUNING } from '../config/tuning';
import { PARTY_LOOK, coinCount, lanternCount, lanternTarget, stagger } from '../config/partyTuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, Feat, GameEvents, GuestId } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, line, type Pen } from './ArtSheet';
import { drawChestnut } from './bowls';
import { drawHeart } from './hearts';
import { CALM, clamp01, follow, lerp, pop, smooth } from './motion';
import { newFriend, PortraitPath } from './moments';
import { COLOUR, INK, PAINT } from './palette';
import { fit, picture, scaleFor, swap } from './pictures';
import { label, sharpen } from './text';
import { FESTIVAL, festivalSlip, yamaSlip } from './streetLayout';
import { DEPTH, type DayView } from './View';

const { lamps, drift, spark, coin, happy, badge, art, portrait } = PARTY_LOOK;
const depart = portrait.heart + 2 * portrait.fold + portrait.hold;
type Image = Phaser.GameObjects.Image;
const signs = Object.keys(FEATS) as Feat[];

/** One component of a quadratic arc. Positive offset bends right or down. */
export function arc(from: number, to: number, offset: number, t: number): number {
  return lerp(from, to, t) + 4 * t * (1 - t) * offset;
}

function pool<T>(count: number, make: (i: number) => T) {
  const items = Array.from({ length: count }, (_, i) => make(i));
  let next = 0;
  return {
    items,
    take(): T {
      const item = items[next]!;
      next = (next + 1) % count;
      return item;
    },
  };
}

function particle(image: Image) {
  return { image: image.setVisible(false), start: -Infinity, x: 0, y: 0, bend: 0 };
}
type Particle = ReturnType<typeof particle>;

function launch(bit: Particle, at: number, x: number, y: number, bend = 0): void {
  bit.start = at;
  bit.x = x;
  bit.y = y;
  bit.bend = bend;
}

export class PartyView implements DayView {
  private readonly sheet: ArtSheet;
  private readonly sky: Phaser.GameObjects.Container;
  private readonly header: Phaser.GameObjects.Container;
  private readonly wash: Phaser.GameObjects.Rectangle;
  private readonly thread: Phaser.GameObjects.Rectangle;
  private readonly lanterns;
  private readonly petals;
  private readonly stars;
  private readonly coins;
  private readonly seals;
  private readonly hearts;
  private readonly love;
  private readonly portraits;
  private readonly labels;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly offs: (() => void)[];
  private room!: Layout;
  private tables = 0;
  private count: number = lamps.count;
  private readonly slips: Box[] = [];
  private festival = false;
  private readonly highNotes: Box[] = [];
  private readonly builders: boolean[] = [];
  private readonly occupied: boolean[] = [];
  private waiter?: DaySnapshot['waiter'];
  private foods: readonly FoodId[] = [];
  private pairDay = false;
  private lastTable = -1;
  private now = 0;
  private nextSpark = 0;
  private cursor = 0;
  private partying = false;
  /** Friends are here together: the light gets warm, and petals drift. */
  private rushing = false;
  private sweep = Infinity;
  private warmth = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const sheet = this.sheet = new ArtSheet(scene);
    paintRewards(sheet);
    const sky = this.sky = scene.add.container(0, 0).setDepth(DEPTH.effects);
    const header = this.header = scene.add.container(0, 0).setDepth(DEPTH.ui).setVisible(false);
    const sprite = (name: string) => {
      const image = sheet.image(name).setVisible(false);
      sky.add(image);
      return image;
    };
    this.wash = scene.add.rectangle(0, 0, 1, 1, lamps.warmth).setOrigin(0).setAlpha(0);
    sky.add(this.wash);
    this.thread = scene.add.rectangle(0, 0, 1, art.thread, COLOUR.ink);
    header.add(this.thread);
    this.lanterns = pool(lamps.count, () => {
      const glow = sheet.image('glow');
      const shade = picture(scene, 'lantern');
      header.add([glow, shade]);
      return { shade, glow, place: undefined as Standing | undefined, bounce: -Infinity, pending: -Infinity, previous: Infinity };
    }).items;
    this.petals = pool(drift.count, i => ({
      image: sprite(i % drift.lightEvery ? 'petal' : 'light'),
      u: Math.random(), v: Math.random(), phase: Math.random() * Math.PI * 2,
      speed: drift.speed + Math.random() * drift.variation, size: drift.small + Math.random() * drift.range,
    })).items;
    this.stars = pool(spark.pool, () => {
      const tail = Array.from({ length: spark.tail }, () => sprite('dot'));
      const image = sprite('heart');
      return { ...particle(image), tail, target: 0 };
    });
    this.coins = pool(coin.pool, () => {
      const image = picture(scene, 'coin');
      sky.add(image);
      return { ...particle(image), ring: sprite('ring') };
    });
    this.seals = pool(happy.seals, () => particle(sprite('seal')));
    this.hearts = pool(happy.hearts, () => particle(sprite('puff')));
    this.love = particle(sprite('love'));
    this.portraits = pool(MOST_TABLES, () => {
      const heart = sheet.image('love');
      const frame = sheet.image('page');
      const face = picture(scene, 'kasa-happy');
      const body = scene.add.container(0, 0, [heart, frame, face]).setVisible(false);
      return { body, heart, frame, face, path: new PortraitPath(), start: -Infinity, table: -1 };
    });
    this.labels = pool(badge.pool, () => {
      const ribbon = particle(sprite('ribbon'));
      const text = label(scene, badge.font).setVisible(false);
      this.texts.push(text);
      sky.add(text);
      return { ...ribbon, text, flow: false };
    });
    this.offs = [
      bus.on('screen', ({ screen }) => {
        if (screen === 'service') this.reset();
      }),
      bus.on('sent', ({ parcel }) => { this.lastTable = parcel.table; }),
      bus.on('spark', ({ why, table }) => this.fly(why, table)),
      bus.on('party', ({ on }) => this.party(on)),
      bus.on('guestDone', ({ table, paws }) => this.stamp(table, paws)),
      bus.on('collected', ({ table, coins }) => this.collect(table, coins)),
      bus.on('heart', ({ table, guest, hearts }) => newFriend(hearts) ? this.recognise(table, guest) : this.cherish(table)),
      bus.on('pet', ({ table }) => {
        if (table < 0) return;
        const { x, y, height } = guestPlace(this.room, table, this.tables);
        this.puff(x, y - height * 0.8, happy.pet);
      }),
      bus.on('flow', ({ count }) => {
        if (this.lastTable >= 0) this.floatLabel(this.lastTable, count, true);
      }),
      bus.on('tasted', () => this.cherish(0)),
      bus.on('rush', ({ on, coins }) => {
        this.rushing = on;
        if (!on) this.thank(coins);
      }),
      bus.on('kitten', ({ stage }) => {
        if (stage !== 'caught') return;
        const { x, y, height } = kittenPlace(this.room, this.foods, this.pairDay);
        this.puff(x, y - height / 2, happy.kitten);
      }),
    ];
  }

  layout(room: Layout): void {
    this.room = room;
    this.sheet.paint(room.density);
    sharpen(this.texts, room.density);
    this.wash.setPosition(room.view.x, room.view.y).setDisplaySize(room.view.w, room.view.h);
    this.hangLanterns();
    this.cacheSlips(this.tables);
    for (const card of this.portraits.items) {
      if (card.start > -Infinity) card.path.layout(room, card.table, this.tables);
    }
  }

  /** As many as a party needs today. */
  private hangLanterns(): void {
    this.lanterns.forEach((lamp, i) => {
      const hangs = i < this.count;
      lamp.shade.setVisible(hangs);
      lamp.glow.setVisible(hangs);
      if (hangs) lamp.place = lanternPlace(this.room, i, this.count);
    });
    const first = this.lanterns[0]!.place!;
    const last = this.lanterns[this.count - 1]!.place!;
    this.thread.setPosition((first.x + last.x) / 2, first.y).setDisplaySize(last.x - first.x, art.thread);
  }

  private cacheSlips(count: number): void {
    this.tables = count;
    this.slips.length = this.highNotes.length = 0;
    for (let i = 0; i < count; i++) {
      this.slips.push(this.festival ? festivalSlip(this.room, i, count, 2) : slipPlace(this.room, i, count, 2));
      this.highNotes.push(yamaSlip(this.room, i, count, 2));
    }
  }

  private reset(): void {
    this.party(false);
    this.rushing = false;
    this.lastTable = -1;
    this.cursor = this.nextSpark = this.warmth = 0;
    this.sweep = Infinity;
    this.love.start = -Infinity;
    for (const card of this.portraits.items) card.start = -Infinity;
    for (const lamp of this.lanterns) lamp.pending = lamp.bounce = -Infinity;
    for (const group of [this.stars, this.coins, this.hearts, this.seals, this.labels]) {
      for (const bit of group.items) bit.start = -Infinity;
    }
  }

  update(snapshot: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    if (!snapshot.home && !snapshot.paused && !snapshot.recipe) this.now += dt;
    this.waiter = snapshot.waiter;
    this.foods = foodsOf(snapshot);
    this.pairDay = snapshot.goal.feat === 'pair';
    const festival = snapshot.day >= FESTIVAL;
    if (snapshot.tables.length !== this.tables || festival !== this.festival) {
      this.festival = festival;
      this.cacheSlips(snapshot.tables.length);
    }
    const count = lanternCount(snapshot.upgrades.bigLight);
    if (count !== this.count) {
      this.count = count;
      this.hangLanterns();
    }
    this.occupied.fill(false);
    this.builders.fill(false);
    for (const guest of snapshot.guests) {
      if (guest.stage !== 'waiting') continue;
      this.occupied[guest.table] = true;
      this.builders[guest.table] = guest.guest === 'yama';
    }
    if (this.partying !== (snapshot.party > 0)) this.party(snapshot.party > 0);
    this.rushing = snapshot.rush !== null;
    this.cursor = snapshot.lanterns ?? 0;
    this.header.setVisible(snapshot.lanterns !== null);
    // An order high up in the curtain must always read in front of the string.
    const depth = festival ? DEPTH.slips - 0.1 : DEPTH.ui;
    if (this.header.depth !== depth) this.header.setDepth(depth);
    if (festival) this.makeRoom(dt);
    else if (this.header.scaleX !== 1) this.header.setPosition(0, 0).setScale(1);
    this.warmth = clamp01(this.warmth + (this.partying || this.rushing ? dt : -dt) / lamps.settle);
    this.flights();
    this.animateLanterns();
    this.driftPaper();
    this.reactions();
    this.showPortraits();
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.sky.destroy();
    this.header.destroy();
    for (const card of this.portraits.items) card.body.destroy();
    this.sheet.destroy();
  }

  private party(on: boolean): void {
    this.partying = on;
    if (!on) return;
    this.cursor = 0;
    // Keep the outgoing set lit until its last star arrives. Later sparks
    // can already be travelling to a different set of destinations.
    this.sweep = Math.max(this.now, this.lanterns[this.count - 1]!.pending);
    for (const lamp of this.lanterns) {
      lamp.previous = lamp.pending;
      lamp.pending = -Infinity;
    }
  }

  private fly(why: Feat, table: number): void {
    const source = table >= 0 ? tablePlace(this.room, table, this.tables)
      : why === 'pair' && this.waiter ? spotPlace(this.room, this.waiter) : foodPlace(this.room, why === 'cake' || why === 'peel' ? 'cake' : 'grill', this.foods, this.pairDay);
    const star = this.stars.take();
    const target = lanternTarget(this.cursor, this.partying, this.count);
    const lamp = this.lanterns[target]!;
    const start = Math.max(this.now, this.nextSpark);
    const targetX = this.header.x + lamp.place!.x * this.header.scaleX;
    launch(star, start, source.x, source.y, targetX > source.x ? spark.bend : -spark.bend);
    this.sheet.use(star.image, why);
    star.target = target;
    if (target === this.cursor) lamp.pending = start + spark.seconds;
    this.cursor = target + 1;
    this.nextSpark = start + spark.gap;
  }

  /** Draw the string toward its longer free end when a tall order reaches
   * the curtain. Keep each spark aimed at the moving lantern. */
  private makeRoom(dt: number): void {
    const { ease, gap, smallest } = TUNING.street9.garland;
    const first = this.lanterns[0]!.place!;
    const last = this.lanterns[this.count - 1]!.place!;
    const start = first.x - first.height / 2;
    const end = last.x + last.height / 2;
    let left = start, right = end;
    for (let i = 0; i < this.tables; i++) {
      if (!this.builders[i]) continue;
      const slip = this.highNotes[i]!;
      if (slip.y - slip.h / 2 >= first.y + first.height + gap) continue;
      const half = slip.w / 2 + gap;
      if (slip.x < (left + right) / 2) left = Math.max(left, slip.x + half);
      else right = Math.min(right, slip.x - half);
    }
    const scale = Math.max(smallest, (right - left) / (end - start));
    const shift = left - start * scale;
    const { header } = this;
    const size = CALM ? scale : follow(header.scaleX, scale, ease, dt);
    const x = CALM ? shift : follow(header.x, shift, ease, dt);
    header.setScale(size).setPosition(x, first.y * (1 - size));
  }

  private animateLanterns(): void {
    for (let i = 0; i < this.count; i++) {
      const lamp = this.lanterns[i]!;
      const { shade, glow, place } = lamp;
      const { x, y, height } = place!;
      const wave = this.sweep + stagger(this.count - 1 - i, lamps.gap);
      if (wave <= this.now) lamp.bounce = Math.max(lamp.bounce, wave);
      const pulse = Math.sin(Math.PI * clamp01((this.now - lamp.bounce) / lamps.bounceTime));
      const scale = 1 + lamps.bounce * pulse;
      const lit = i < this.cursor && this.now >= lamp.pending;
      const previous = this.partying && this.now >= lamp.previous;
      const light = lit ? 1 : wave <= this.now ? this.warmth : previous ? 1 : 0;
      const glowStrength = previous && this.now >= this.sweep && this.now < wave ? lamps.dim : light;
      const angle = lamps.sway * Math.sin(this.now * lamps.speed + i * lamps.phase);
      shade.setPosition(x, y).setRotation(angle).setScale(scaleFor(shade, height) * scale)
        .setAlpha(lerp(lamps.pale, 1, light));
      glow.setPosition(x - Math.sin(angle) * height / 2, y + height / 2)
        .setScale(this.sheet.unit * height * lamps.glow / art.halo * scale).setAlpha(glowStrength);
    }
  }

  private driftPaper(): void {
    const { view } = this.room;
    this.wash.setAlpha(this.warmth * lamps.wash);
    for (const p of this.petals) {
      p.image.setVisible(this.warmth > 0);
      if (!this.warmth) continue;
      const turn = this.now * drift.turn + p.phase;
      const v = (p.v + this.now * p.speed) % 1;
      const u = (1 + p.u + v * drift.wind + Math.sin(turn) * drift.flutter) % 1;
      const edge = Math.min(u, v, 1 - u, 1 - v);
      p.image.setPosition(view.x + u * view.w, view.y + v * view.h).setRotation(turn)
        .setScale(p.size * this.sheet.unit).setAlpha(this.warmth * drift.alpha * smooth(edge / drift.edge));
    }
  }

  /** Fade across occupied slips. A clear table can still show a strong stamp. */
  private opacity(x: number, y: number): number {
    for (let i = 0; i < this.slips.length; i++) {
      const slip = (this.builders[i] ? this.highNotes : this.slips)[i]!;
      if (this.occupied[i] && Math.abs(x - slip.x) < slip.w / 2 + badge.margin &&
          Math.abs(y - slip.y) < slip.h / 2 + badge.margin) return badge.slipAlpha;
    }
    return 1;
  }

  private flights(): void {
    const { purse } = this.room;
    for (const star of this.stars.items) {
      const age = this.now - star.start;
      const active = age >= 0 && age < spark.seconds;
      const lamp = this.lanterns[star.target]!;
      const end = lamp.place!;
      const t = age / spark.seconds;
      star.image.setVisible(active);
      for (const bead of star.tail) bead.setVisible(active);
      if (!active) {
        if (age >= spark.seconds && star.start > -Infinity) {
          lamp.bounce = Math.max(lamp.bounce, star.start + spark.seconds);
          star.start = -Infinity;
        }
        continue;
      }
      for (let i = 0; i <= star.tail.length; i++) {
        const image = i ? star.tail[i - 1]! : star.image;
        const progress = clamp01(t - i * spark.lag / spark.seconds);
        const x = arc(star.x, this.header.x + end.x * this.header.scaleX, star.bend, progress);
        const y = arc(star.y, end.y + end.height * this.header.scaleY / 2, -spark.lift, progress);
        const size = 1 - i * spark.shrink;
        image.setPosition(x, y).setScale(this.sheet.unit * size).setAlpha(this.opacity(x, y) * size);
      }
    }
    for (const bit of this.coins.items) {
      const age = this.now - bit.start;
      const t = age / coin.seconds;
      const ripple = (age - coin.seconds) / coin.ring;
      bit.image.setVisible(t >= 0 && t < 1);
      bit.ring.setVisible(ripple >= 0 && ripple < 1);
      if (bit.image.visible) {
        const x = arc(bit.x, purse.x, bit.bend, t);
        const y = arc(bit.y, purse.y, -coin.lift, t);
        bit.image.setPosition(x, y).setAlpha(this.opacity(x, y)).setScale(scaleFor(bit.image, coin.height));
      }
      if (bit.ring.visible) {
        bit.ring.setPosition(purse.x, purse.y).setScale(this.sheet.unit * (1 + ripple * coin.ringGrow))
          .setAlpha(1 - ripple);
      }
    }
  }

  private collect(table: number, amount: number): void {
    const { x, y, h } = tablePlace(this.room, table, this.tables);
    const count = coinCount(amount);
    for (let i = 0; i < count; i++) {
      const bend = (i - (count - 1) / 2) * coin.spread;
      launch(this.coins.take(), this.now + stagger(i, coin.gap), x, y - badge.tableTop * h, bend);
    }
    if (count) this.floatLabel(table, amount, false);
  }

  /** All the friends say thank you: coins from every table, and one big number in the middle. */
  private thank(coins: number): void {
    const count = coinCount(coins);
    for (let i = 0; i < count; i++) {
      const { x, y, h } = tablePlace(this.room, i % this.tables, this.tables);
      launch(this.coins.take(), this.now + stagger(i, coin.gap), x, y - badge.tableTop * h, (i % 2 ? 1 : -1) * coin.spread);
    }
    for (let i = 0; i < this.tables; i++) {
      const { x, y, height } = guestPlace(this.room, i, this.tables);
      this.puff(x, y - height * 0.6, happy.guest);
    }
  }

  private floatLabel(table: number, value: number, flow: boolean): void {
    const { x, y, w, h } = tablePlace(this.room, table, this.tables);
    const bit = this.labels.take();
    const side = x > this.room.bowl.x ? -1 : 1;
    launch(bit, this.now, x + (flow ? side * badge.side * w : 0), y - badge.tableTop * h);
    bit.flow = flow;
    bit.text.setText((flow ? '×' : '+') + value).setFontSize(flow ? badge.font : coin.font).setStroke(PAINT.paper, flow ? 0 : badge.border * 2);
  }

  private stamp(table: number, paws: number): void {
    const { x, y, height } = guestPlace(this.room, table, this.tables);
    for (let i = 0; i < paws; i++) {
      const offset = i - (paws - 1) / 2;
      launch(this.seals.take(), this.now + stagger(i, happy.gap),
        x + offset * happy.spacing, y - height - happy.above, offset * happy.tilt);
    }
    // Above the ears, so no heart ever sits on an eye.
    this.puff(x, y - height * 0.95, happy.guest);
  }

  /** The guest got it just the way they like it: one big heart, and a few small ones. */
  private cherish(table: number): void {
    const { x, y, height } = guestPlace(this.room, table, this.tables);
    this.love.start = this.now;
    this.love.x = x;
    this.love.y = y - height * 0.8;
    this.puff(x, y - height * 0.95, happy.cherish);
  }

  private recognise(table: number, guest: GuestId): void {
    // The first twin may have left. Both hearts then rise from the same seat.
    let start = this.now;
    for (const other of this.portraits.items) {
      if (other.table === table) start = Math.max(start, other.start + depart);
    }
    const card = this.portraits.take();
    card.start = start;
    card.table = table;
    card.path.layout(this.room, table, this.tables);
    const inner = 2 * (portrait.half - portrait.inset) - portrait.spine;
    const face = swap(card.face, `${guest}-happy`).setOrigin(0.5).setX(portrait.spine / 2);
    face.setScale(fit(face, inner, inner + portrait.spine));
  }

  private showPortraits(): void {
    for (const card of this.portraits.items) {
      const { body, heart, frame, face, path } = card;
      const age = this.now - card.start;
      const flight = clamp01((age - depart) / portrait.fly);
      body.setVisible(age >= 0 && flight < 1);
      if (!body.visible) continue;
      const fold = (age - portrait.heart) / portrait.fold;
      const open = fold >= 1;
      heart.setVisible(!open);
      frame.setVisible(open);
      face.setVisible(open);
      path.trace(age, flight);
      const width = open ? smooth(fold - 1) : 1 - smooth(fold);
      const size = path.scale * pop(age / badge.pop) * (1 - portrait.shrink * flight);
      // Below slips and flying rewards, over the counter only once clear of the tables.
      body.setDepth(path.y + size * portrait.half < this.room.kitchenY ? DEPTH.slips - 0.2 : DEPTH.effects - 1)
        .setPosition(path.x, path.y).setScale(size * width, size)
        .setRotation(-portrait.tilt * Math.sin(flight * Math.PI))
        .setAlpha(smooth((1 - flight) / badge.fade));
    }
  }

  private puff(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const bend = (i / (count - 1) - 0.5) * happy.spread;
      launch(this.hearts.take(), this.now + stagger(i, happy.delay), x, y, bend);
    }
  }

  private reactions(): void {
    for (const bit of this.seals.items) {
      const age = this.now - bit.start;
      const t = age / happy.life;
      bit.image.setVisible(t >= 0 && t < 1);
      if (!bit.image.visible) continue;
      const drop = 1 - smooth(age / happy.drop);
      bit.image.setPosition(bit.x, bit.y).setRotation(bit.bend).setScale(this.sheet.unit * (1 + happy.overshoot * drop))
        .setAlpha(this.opacity(bit.x, bit.y) * (1 - drop) * smooth((1 - t) / badge.fade));
    }
    for (const bit of this.hearts.items) {
      const t = (this.now - bit.start) / happy.float;
      bit.image.setVisible(t >= 0 && t < 1);
      if (!bit.image.visible) continue;
      const x = bit.x + bit.bend * Math.sqrt(t);
      const y = bit.y - happy.rise * t;
      bit.image.setPosition(x, y).setScale(this.sheet.unit * pop(t / badge.pop))
        .setAlpha(this.opacity(x, y) * (1 - t * t));
    }
    const { love } = this;
    const t = (this.now - love.start) / happy.loveSeconds;
    love.image.setVisible(t >= 0 && t < 1);
    if (love.image.visible) {
      const beat = 1 + 0.08 * Math.sin(t * Math.PI * 6);
      love.image.setPosition(love.x, love.y - happy.rise * smooth(t) * 1.2).setScale(this.sheet.unit * pop(t * 4) * beat).setAlpha(smooth((1 - t) / badge.fade));
    }
    for (const bit of this.labels.items) {
      const t = (this.now - bit.start) / (bit.flow ? badge.life : coin.life);
      bit.text.setVisible(t >= 0 && t < 1);
      bit.image.setVisible(bit.flow && bit.text.visible);
      if (!bit.text.visible) continue;
      const y = bit.y - (bit.flow ? badge.rise : coin.rise) * t;
      const alpha = this.opacity(bit.x, y) * smooth((1 - t) / badge.fade);
      const size = pop(t / badge.pop);
      bit.image.setPosition(bit.x, y).setScale(size * this.sheet.unit).setAlpha(alpha);
      bit.text.setPosition(bit.x, y).setScale(size).setAlpha(alpha);
    }
  }
}

function disc(p: Pen, x: number, y: number, r: number, fill: string | null, ink: string | null = null): void {
  ellipse(p, x, y, r, r);
  finish(p, fill, ink, art.edge);
}

function paintRewards(sheet: ArtSheet): void {
  const { edge, halo, dot, petal, seal, print, ribbon, band, ring, heart } = art;
  sheet.add('glow', box(halo), p => {
    for (const radius of art.layers) {
      p.globalAlpha = art.glowAlpha;
      disc(p, 0, 0, radius * halo, PAINT.gold);
    }
  });
  sheet.add('dot', box(dot), p => disc(p, 0, 0, dot, PAINT.gold));
  sheet.add('petal', box(petal + edge), p => {
    ellipse(p, 0, 0, petal / 2, petal);
    finish(p, PAINT.blush, INK, edge);
  });
  sheet.add('light', box(petal + edge), p => {
    disc(p, 0, 0, petal, PAINT.glaze, INK);
    disc(p, 0, 0, dot, PAINT.cream);
  });
  sheet.add('ring', box(ring + edge), p => disc(p, 0, 0, ring, null, PAINT.goldShade));
  sheet.add('seal', box(seal + edge), p => {
    disc(p, 0, 0, seal, PAINT.paper, PAINT.seal);
    drawPaw(p, print, PAINT.seal);
  });
  sheet.add('love', box(happy.love * 1.4), p => drawHeart(p, happy.love, PAINT.heart));
  const { half, spine, radius } = portrait;
  sheet.add('page', box(half + edge), p => {
    p.beginPath();
    p.roundRect(-half, -half, half * 2, half * 2, radius);
    finish(p, PAINT.cream, INK, edge);
    line(p, [spine - half, radius - half, spine - half, half - radius], PAINT.seal, edge * 2);
  });
  sheet.add('puff', box(heart * 1.4), p => drawHeart(p, heart, PAINT.heart));
  sheet.add('ribbon', box(ribbon + edge, band + edge), p => {
    p.beginPath();
    p.moveTo(-ribbon, -band);
    p.lineTo(ribbon, -band);
    p.lineTo(ribbon - dot, 0);
    p.lineTo(ribbon, band);
    p.lineTo(-ribbon, band);
    p.lineTo(dot - ribbon, 0);
    p.closePath();
    finish(p, PAINT.blush, INK, edge);
  });
  for (const name of signs) sheet.add(name, box(spark.size + edge), p => drawStar(p, name));
}

function drawStar(p: Pen, name: Feat): void {
  p.beginPath();
  for (let i = 0; i < art.points * 2; i++) {
    const angle = Math.PI * (i / art.points - 0.5);
    const radius = spark.size * (i % 2 ? spark.radius : 1);
    p.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  p.closePath();
  finish(p, PAINT.gold, INK, art.edge);
  const r = spark.size * spark.sign;
  const half = r / 2;
  switch (name) {
    case 'drawing':
      disc(p, 0, 0, r, PAINT.matcha, INK);
      disc(p, 0, 0, half, null, PAINT.cream);
      break;
    case 'peel':
      p.beginPath();
      p.arc(0, 0, r, 0, Math.PI * 1.5);
      p.arc(0, -half, half, -Math.PI / 2, Math.PI);
      finish(p, null, PAINT.seal, art.edge * 2);
      break;
    case 'paws':
    case 'kitten':
      drawPaw(p, art.print, INK);
      break;
    case 'art':
    case 'heart':
      drawHeart(p, r, PAINT.seal);
      break;
    case 'ice':
      p.strokeStyle = INK;
      p.lineWidth = art.edge;
      p.fillStyle = PAINT.water;
      p.fillRect(-half, -half, r, r);
      p.strokeRect(-half, -half, r, r);
      break;
    case 'flow':
      for (const x of [-half, half]) line(p, [x - half, -half, x, 0, x - half, half], INK, art.edge);
      break;
    case 'golden':
      line(p, [-half, r, half, -r], INK, art.edge);
      for (const y of [-half, 0, half]) disc(p, -y / 2, y, half / 2, PAINT.glazeShade, INK);
      break;
    case 'peel':
    case 'special':
      // The food of the place: something round and warm on a little plate.
      disc(p, 0, 0, half, PAINT.glaze, INK);
      line(p, [-r, half, r, half], INK, art.edge * 1.6);
      break;
    case 'cake':
      p.beginPath();
      p.moveTo(-r, half);
      p.lineTo(r, half);
      p.lineTo(r, -half);
      p.closePath();
      finish(p, PAINT.cream, INK, art.edge);
      line(p, [-r, half, r, -half], PAINT.matcha, art.edge * 1.4);
      break;
    case 'pair':
      for (const x of [-half, half]) disc(p, x, 0, half, PAINT.cream, INK);
      break;
    case 'berry':
      drawHeart(p, r, PAINT.seal);
      line(p, [-half, -r, 0, -half, half, -r], PAINT.matcha, art.edge * 1.4);
      break;
    case 'honey':
      p.beginPath();
      for (let i = 0; i < 6; i++) p.lineTo(Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r);
      p.closePath();
      finish(p, PAINT.glaze, INK, art.edge);
      break;
    case 'roast':
      disc(p, 0, 0, r, '#a9704a', INK);
      break;
    case 'ube':
      disc(p, 0, 0, r, '#b283d6', INK);
      break;
    case 'sugar':
      disc(p, 0, 0, r, '#8a5230', INK);
      for (const x of [-half * 0.7, half * 0.7]) line(p, [x, -half, x, half], PAINT.cream, art.edge);
      break;
    case 'cheese':
      disc(p, 0, 0, r, '#d6ecb8', INK);
      disc(p, 0, 0, r - art.edge, '#fffefa', null);
      break;
    case 'sesame':
      disc(p, 0, 0, r, '#8d8078', INK);
      for (const [x, y] of [[-half * 0.8, -half * 0.3], [half * 0.7, -half * 0.6], [0, half * 0.8]] as const) disc(p, x, y, r * 0.16, INK, null);
      break;
    case 'drawing':
    case 'chestnut':
      p.save();
      p.scale(r / 15, r / 15);
      drawChestnut(p);
      p.restore();
      break;
    case 'lemon':
      disc(p, 0, 0, r, '#ffd84f', INK);
      for (let i = 0; i < 3; i++) line(p, [Math.cos((i * Math.PI) / 3) * half, Math.sin((i * Math.PI) / 3) * half, -Math.cos((i * Math.PI) / 3) * half, -Math.sin((i * Math.PI) / 3) * half], PAINT.cream, art.edge);
      break;
    case 'pour':
      p.beginPath();
      p.moveTo(0, -r);
      p.quadraticCurveTo(r * 1.3, r * 0.6, 0, r);
      p.quadraticCurveTo(-r * 1.3, r * 0.6, 0, -r);
      finish(p, PAINT.water, INK, art.edge);
      break;
    case 'fizz':
      disc(p, -half, 0, half / 2, PAINT.water, INK);
      disc(p, half, -half, half / 2, PAINT.water, INK);
      disc(p, half / 2, half, half / 2, PAINT.water, INK);
      break;
    case 'silky':
      p.beginPath();
      p.arc(0, 0, r, 0, Math.PI);
      finish(p, PAINT.matcha, INK, art.edge);
      line(p, [-r, 0, r, 0], INK, art.edge);
      break;
  }
}
