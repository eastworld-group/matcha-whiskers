import type * as Phaser from 'phaser';
import { seatPlace, type Layout, type Standing } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, DrinkId, GameEvents, GuestId, GuestSnapshot, GuestStage } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { clamp01, lerp, pop, smooth } from './motion';
import { INK, PAINT } from './palette';
import { picture, scaleFor } from './pictures';
import { DEPTH, type DayView } from './View';

const { guests: motion, effects } = TUNING;
const TAU = Math.PI * 2;
const MAX_SEATS = 3;
const MARK = 48;
type Image = Phaser.GameObjects.Image;

/** One puts the paws on the counter. Zero hides even the tips of the ears. */
export function guestRise(stage: GuestStage, progress: number): number {
  if (stage === 'arriving') return Math.max(0, lerp(smooth(progress), pop(progress), motion.arrivalPop));
  if (stage === 'leaving') return 1 - smooth(progress);
  if (stage === 'enjoying') {
    const hops = progress * TUNING.day.enjoySeconds / motion.happyHopSeconds;
    if (hops < motion.hops) return 1 + Math.abs(Math.sin(Math.PI * hops)) * motion.happyHop;
  }
  return 1;
}

/** Allow for the wider seal just before it lands, even beside the leftmost seat. */
export function sealX({ x, height }: Standing, stageLeft: number): number {
  const radius = height * motion.sealSize * (1 + motion.sealDrop) / 2;
  return Math.max(stageLeft + radius, x - height * motion.sealX);
}

/** Seat geometry changes only on resize or when a day opens with a different seat count. */
export class GuestsView implements DayView {
  private readonly art: ArtSheet;
  private readonly pool: Seat[] = [];
  private readonly off: () => void;
  private room!: Layout;
  private seats = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.art = new ArtSheet(scene)
      .add('seal', box(MARK / 2), drawSeal)
      .add('heart', box(MARK / 2), drawHeart)
      .add('bubble', box(MARK / 2), drawBubble);
    for (let i = 0; i < MAX_SEATS; i++) this.pool.push(new Seat(scene, this.art));
    this.off = bus.on('notYet', ({ what }) => {
      if (what === 'guest') for (const seat of this.pool) seat.wiggle = motion.wiggleSeconds;
    });
  }

  layout(room: Layout): void {
    this.room = room;
    this.placeSeats();
  }

  private placeSeats(): void {
    for (let i = 0; i < this.seats; i++) this.pool[i]!.place = seatPlace(this.room, i, this.seats);
    if (this.seats) {
      const pixels = this.pool[0]!.place.height * motion.sealSize * this.room.density;
      this.art.paint(Math.max(1, pixels / MARK));
    }
  }

  update(day: DaySnapshot, dtMs: number): void {
    const seats = Math.min(day.seats, MAX_SEATS);
    if (seats !== this.seats) {
      this.seats = seats;
      this.placeSeats();
    }
    for (const seat of this.pool) seat.current = null;
    if (day.screen !== 'story') {
      for (const guest of day.guests) {
        if (guest.seat < this.seats) this.pool[guest.seat]!.current = guest;
      }
    }
    for (const seat of this.pool) seat.update(this.room, dtMs / 1000);
  }

  destroy(): void {
    this.off();
    for (const seat of this.pool) seat.destroy();
    this.art.destroy();
  }
}

/** A reusable guest and all the pictures that can accompany them. */
class Seat {
  place!: Standing;
  current: GuestSnapshot | null = null;
  wiggle = 0;
  private readonly body: Image;
  private readonly drink: Image;
  private readonly bubble: Image;
  private readonly hearts: Image[] = [];
  private readonly seals: Image[] = [];
  private readonly coins: Image[] = [];
  private guest: GuestId | null = null;
  private drinkName: DrinkId = 'usucha';
  private happy = false;
  private clock = 0;

  constructor(scene: Phaser.Scene, art: ArtSheet) {
    this.body = picture(scene, 'kasa-wait').setDepth(DEPTH.guests).setVisible(false);
    this.drink = picture(scene, 'usucha').setDepth(DEPTH.drinks).setVisible(false);
    const mark = (name: string) => art.image(name).setDepth(DEPTH.effects).setVisible(false);
    this.bubble = mark('bubble');
    for (let i = 0; i < effects.servedHearts; i++) this.hearts.push(mark('heart'));
    for (let i = 0; i < 3; i++) this.seals.push(mark('seal'));
    for (let i = 0; i < effects.maxCoins; i++) {
      this.coins.push(picture(scene, 'coin').setDepth(DEPTH.effects).setVisible(false));
    }
  }

  update(room: Layout, dt: number): void {
    const guest = this.current;
    if (!guest) {
      if (this.guest) {
        this.body.setVisible(false);
        this.bubble.setVisible(false);
        this.hideRewards();
        this.guest = null;
      }
      this.wiggle = 0;
      return;
    }

    const { stage, progress } = guest;
    const happy = stage === 'enjoying' || stage === 'leaving';
    if (this.guest !== guest.guest || this.happy !== happy) {
      if (this.guest !== guest.guest) {
        this.clock = guest.seat * motion.breathStagger;
        this.wiggle = 0;
      }
      this.guest = guest.guest;
      this.happy = happy;
      this.body.setTexture(`${guest.guest}-${happy ? 'happy' : 'wait'}`);
      this.hideRewards();
    }

    this.clock += dt;
    const { x, y, height } = this.place;
    const asleep = guest.guest === 'mochi' && !happy;
    const period = asleep ? motion.sleepBreathSeconds : motion.breathSeconds;
    const breath = motion.breathSize * Math.sin(TAU * this.clock / period);
    const rise = guestRise(stage, progress);
    let tilt = 0;
    if (stage === 'waiting' && !asleep) {
      const cycle = this.clock / motion.tiltGap;
      const turn = Math.max(0, 1 - (Math.ceil(cycle) - cycle) * motion.tiltGap / motion.tiltSeconds);
      tilt = Math.sin(Math.PI * turn) ** 2 * motion.tilt * (Math.floor(cycle) % 2 ? -1 : 1);
    }
    this.wiggle = Math.max(0, this.wiggle - dt);
    const left = this.wiggle / motion.wiggleSeconds;
    tilt += Math.sin(left * TAU * motion.wiggleCycles) * left * motion.wiggle;
    const scale = scaleFor(this.body, height);
    this.body.setVisible(rise > 0).setPosition(x, y + height * (1 - rise))
      .setScale(scale, scale * (1 + breath * clamp01(rise))).setRotation(tilt);

    this.bubble.setVisible(asleep && stage === 'waiting');
    if (this.bubble.visible) {
      const age = (this.clock / motion.bubbleSeconds) % 1;
      this.bubble.setPosition(x + height * (motion.bubbleX + age * motion.bubbleDrift),
        y - height * (motion.bubbleY + age * motion.bubbleRise))
        .setScale(scaleFor(this.bubble, height * motion.bubbleSize) * Math.sin(age * Math.PI));
    }
    if (stage === 'enjoying') this.reward(guest, room, progress * TUNING.day.enjoySeconds);
    else if (stage === 'leaving') this.hideRewards();
  }

  private reward(guest: GuestSnapshot, { cat, purse, stage }: Layout, t: number): void {
    const { x, y, height: h } = this.place;
    // Leave room for Chasen at the right end of a crowded counter.
    const drinkX = Math.min(x, cat.x - cat.height * motion.catClearance);
    const fade = smooth((TUNING.day.enjoySeconds - t) / motion.drinkFade);
    if (this.drinkName !== guest.drink) {
      this.drinkName = guest.drink;
      this.drink.setTexture(this.drinkName);
    }
    this.drink.setVisible(true).setPosition(drinkX, y + h * motion.drinkY).setAlpha(fade)
      .setScale(scaleFor(this.drink, h * motion.drinkHeight) * pop(t / motion.drinkSeconds));

    for (let i = 0; i < this.hearts.length; i++) {
      const heart = this.hearts[i]!;
      const age = (t - i * motion.heartGap) / motion.heartSeconds;
      heart.setVisible(age > 0 && age < 1);
      if (!heart.visible) continue;
      const side = i % 2 ? -1 : 1;
      heart.setPosition(x + side * h * (motion.heartX + age * motion.heartDrift),
        y - h * (motion.heartY + age * motion.heartRise))
        .setScale(scaleFor(heart, h * motion.heartSize) * Math.sin(Math.PI * age));
    }

    const stampX = sealX(this.place, stage.x);
    for (let i = 0; i < this.seals.length; i++) {
      const seal = this.seals[i]!;
      const age = (t - effects.pawAt(i)) / motion.sealSeconds;
      seal.setVisible(i < guest.paws && age >= -1);
      if (!seal.visible) continue;
      const offset = i - (guest.paws - 1) / 2;
      const size = age < 0 ? 1 + motion.sealDrop * (1 - smooth(age + 1)) : 1;
      const squash = motion.sealSquash * Math.sin(Math.PI * clamp01(age));
      const scale = scaleFor(seal, h * motion.sealSize) * size;
      seal.setPosition(stampX, y - h * (motion.sealY - offset * motion.sealStep))
        .setRotation((i % 2 ? 1 : -1) * motion.sealAngle)
        .setScale(scale * (1 + squash), scale * (1 - squash)).setAlpha(fade * smooth(age + 1));
    }

    const count = effects.coinCount(guest.coins);
    for (let i = 0; i < this.coins.length; i++) {
      const coin = this.coins[i]!;
      const age = (t - effects.coinAt(guest.paws, i)) / effects.coinSeconds;
      coin.setVisible(i < count && age >= 0 && age < 1);
      if (!coin.visible) continue;
      const arc = Math.sin(Math.PI * age) * h * motion.coinArc;
      coin.setPosition(lerp(x, purse.x, age) + arc, lerp(y - h * motion.coinY, purse.y, age) - arc)
        .setScale(scaleFor(coin, h * motion.coinSize) * (1 - age * motion.coinShrink));
    }
  }

  private hideRewards(): void {
    this.drink.setVisible(false);
    for (const image of this.hearts) image.setVisible(false);
    for (const image of this.seals) image.setVisible(false);
    for (const image of this.coins) image.setVisible(false);
  }

  destroy(): void {
    this.body.destroy();
    this.drink.destroy();
    this.bubble.destroy();
    for (const image of this.hearts) image.destroy();
    for (const image of this.seals) image.destroy();
    for (const image of this.coins) image.destroy();
  }
}

function drawSeal(pen: Pen): void {
  ellipse(pen, 0, 0, 21, 21);
  finish(pen, PAINT.paper, PAINT.seal, 3);
  const pads = [[0, 6, 9, 7.5], [-12, -2, 3.3, 4.5], [-4.3, -9, 3.5, 4.5],
    [4.3, -9, 3.5, 4.5], [12, -2, 3.3, 4.5]] as const;
  for (const [x, y, rx, ry] of pads) {
    ellipse(pen, x, y, rx, ry);
    finish(pen, PAINT.seal, null);
  }
}

function drawHeart(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(0, 19);
  pen.bezierCurveTo(-35, -4, -14, -28, 0, -12);
  pen.bezierCurveTo(14, -28, 35, -4, 0, 19);
  finish(pen, PAINT.heart, INK, 3);
}

function drawBubble(pen: Pen): void {
  ellipse(pen, 0, 0, 20, 20);
  finish(pen, PAINT.water, PAINT.indigoLight, 3);
  ellipse(pen, -7, -8, 5, 4, -0.6);
  finish(pen, PAINT.foamLight, null);
}
