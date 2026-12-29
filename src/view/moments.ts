import type * as Phaser from 'phaser';
import { NIGHT, PARTS } from '../config/content';
import { GATE, MOST_TABLES, tableSpot } from '../config/floor';
import type { Manner } from '../config/guests';
import { guestPlace, type Layout, pagePlace } from '../config/layout';
import { PARTY_LOOK } from '../config/partyTuning';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestSnapshot } from '../shared/types';
import { PAGE_FACE, PAGES } from './eveningLayout';
import { clamp01, lerp, smooth } from './motion';
import { picture, swap } from './pictures';

/** Feet on the 900 × 620 truck, above the cab and on the back window sill. */
export const MOUNTS = [
  { id: 'bigLight', x: 144, y: 225, w: 174 },
  { id: 'branch', x: 766, y: 424, w: 165 },
] as const;

/** The big light burns on the evenings of the festivals and once the day is done. */
export const lampsLit = ({ day, screen }: Pick<DaySnapshot, 'day' | 'screen'>) => screen === 'dayEnd' || NIGHT.has(day);

/** The same fittings follow the truck as it breathes at home, hops and drives away. */
export class TruckParts {
  readonly images: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene) {
    this.images = MOUNTS.map(mount =>
      picture(scene, PARTS.find(part => part.id === mount.id)!.icon).setOrigin(0.5, 1).setVisible(false));
  }

  follow(truck: Phaser.GameObjects.Image, upgrades: DaySnapshot['upgrades'], lit: boolean): void {
    for (let i = 0; i < MOUNTS.length; i++) {
      const { id, x, y, w } = MOUNTS[i]!;
      const image = this.images[i]!.setVisible(upgrades[id] > 0);
      if (!image.visible) continue;
      if (id === 'bigLight') swap(image, lit ? 'big-light-on' : 'big-light').setOrigin(0.5, 1);
      image.setPosition(truck.x + (x / 900 - truck.originX) * truck.displayWidth, truck.y + (y / 620 - truck.originY) * truck.displayHeight)
        .setScale(w * truck.scaleX / image.width, w * truck.scaleY / image.width);
    }
  }
}

const { day, habits, terrace, chasen, ui } = TUNING;
const { greeting } = terrace;
// Wait for the third paw print to clear the space above the last guest.
const clear = PARTY_LOOK.happy.life + 2 * PARTY_LOOK.happy.gap - terrace.bow * day.leaveSeconds;

/** Undefined while there is work, null once the last walker has gone.
 * Count each visit once. A second-window sweet is absent from the rail,
 * but still unserved on its slip. The last delivery needn't be the last sip. */
export function lastGuest(now: DaySnapshot): GuestSnapshot | null | undefined {
  if (now.screen !== 'service' || now.tasting || !now.totalGuests || now.rail.length || now.waiter.carrying.length) return;
  let fed = now.served;
  let last: GuestSnapshot | null = null;
  let longest = -Infinity;
  for (const guest of now.guests) {
    if (guest.holds || guest.more) return;
    for (const part of guest.order) if (!part.served) return;
    let left: number;
    if (guest.stage === 'eating') {
      fed++;
      const pace = guest.habit && guest.habit in habits.eating ? habits.eating[guest.habit as keyof typeof habits.eating] : 1;
      left = (1 - guest.progress) * day.eatSeconds * pace;
    } else if (guest.stage === 'leaving') {
      left = -guest.progress * day.leaveSeconds;
    } else return;
    if (left >= longest) {
      last = guest;
      longest = left;
    }
  }
  return fed === now.totalGuests ? last : undefined;
}

/** The saved walk is the clock. Nothing restarts on resume, even mid-stamp. */
export function farewellAge(last: ReturnType<typeof lastGuest>): number {
  if (last === null) return Infinity;
  return last?.stage === 'leaving' ? (last.progress - terrace.bow) * day.leaveSeconds : -Infinity;
}

/** Match the walk in TerraceView. Centre the turn on the instant the guest
 * passes Chasen, so even the first frame after a reload faces the right way. */
export function farewellTurn(last: GuestSnapshot | null, waiterU: number, tables: number): number {
  if (!last) return Math.sign(GATE.u - waiterU);
  const seat = tableSpot(last.table, tables).u;
  const speed = (seat - GATE.u) * chasen.farewell.walkToGate / ((1 - terrace.bow) * day.leaveSeconds);
  const distance = seat - waiterU - Math.max(0, farewellAge(last)) * speed;
  return 2 * smooth(0.5 + distance / (speed * chasen.farewell.turn)) - 1;
}

export function bowAt(age: number): number {
  const t = clamp01(age / chasen.farewell.seconds);
  return t === 1 ? 0 : Math.sin(t * Math.PI) ** 2;
}

export function sealAt(age: number, index: number): number {
  return clamp01((age - clear) * ui.starSpeed - index * ui.starGap);
}

export function earnedSeal(now: DaySnapshot, index: number): boolean {
  if (index === 0) return now.screen === 'service' ? now.served === now.totalGuests : now.stars > 0;
  const score = index === 1 ? now.foam : now.goal;
  return score.have >= score.count;
}

export function newFriend(hearts: number): boolean {
  return hearts === habits.friend;
}

const book = PAGES.find(page => page.id === 'book')!.place;
const { portrait } = PARTY_LOOK;

/** Cross above the tables, then turn down the empty aisle at the gate.
 * Recalculate the route only on launch and resize. */
export class PortraitPath {
  x = 0;
  y = 0;
  scale = 1;
  private fromX = 0;
  private fromY = 0;
  private gateX = 0;
  private gateY = 0;
  private endX = 0;
  private endY = 0;
  private lift = 0;
  private ceiling = 0;

  layout(room: Layout, table: number, count: number): void {
    const seat = guestPlace(room, table, count);
    const page = pagePlace(room);
    this.scale = seat.height * portrait.width / (2 * portrait.half);
    this.ceiling = room.pause.y + room.pause.h / 2 + portrait.half * this.scale * portrait.margin;
    const above = seat.y - portrait.above * seat.height;
    this.fromX = seat.x - (above < this.ceiling ? portrait.beside * seat.height : 0);
    this.fromY = Math.max(this.ceiling, above);
    this.gateX = room.view.x + room.view.w * portrait.gate;
    this.gateY = room.view.y + room.view.h * portrait.crown;
    this.endX = page.x + (book.x + PAGE_FACE.round) * page.scale;
    this.endY = page.y + book.y * page.scale;
    this.lift = portrait.rise * seat.height;
  }

  trace(age: number, flight: number): void {
    const across = smooth(flight / portrait.across);
    const down = smooth((flight - portrait.across) / (1 - portrait.across));
    this.x = lerp(lerp(this.fromX, this.gateX, across), this.endX, down);
    this.y = Math.max(this.ceiling, lerp(lerp(this.fromY, this.gateY, across), this.endY, down) +
      this.lift * (1 - smooth(age / portrait.heart) - Math.sin(across * Math.PI)));
  }
}

/** Reserve the two adjacent cushions as well. Seats are visited in arrival order,
 * so a neighbour who was due on the same frame simply waits their turn. */
export class Greetings {
  private readonly until = new Float64Array(MOST_TABLES);

  start(table: number, clock: number, manner: Manner): boolean {
    if (clock < this.until[table]!) return false;
    const free = clock + manner.seconds + greeting.gap;
    for (let i = Math.max(0, table - 1); i <= Math.min(table + 1, MOST_TABLES - 1); i++) {
      this.until[i] = Math.max(this.until[i]!, free);
    }
    return true;
  }
}

/** One reusable set of offsets per actor. The paws stay on the original painting. */
export class Greeting {
  next = 0;
  start = -Infinity;
  sway = 0;
  tilt = 0;
  nod = 0;
  hop = 0;
  look = 0;
  blink = false;

  reset(): void {
    this.next = greeting.settle;
    this.start = -Infinity;
  }

  sample({ move, beats, strength, seconds }: Manner, age: number): void {
    const t = clamp01(age / seconds);
    const beat = (t * beats) % 1;
    const pulse = Math.sin(beat * Math.PI) ** 2 * strength;
    this.sway = this.tilt = this.nod = this.hop = this.look = 0;
    this.blink = false;
    switch (move) {
      case 'blink':
        this.blink = Math.abs(beat - 0.5) < greeting.closed / 2;
        this.nod = pulse;
        break;
      case 'peek':
        this.look = pulse;
        this.tilt = pulse * greeting.tilt;
        this.nod = Math.abs(pulse) * greeting.dip;
        break;
      case 'doze':
        this.nod = strength * smooth(t / greeting.driftOff) * (1 - smooth((t - greeting.wake) / (1 - greeting.wake)));
        this.tilt = -this.nod * greeting.tilt;
        break;
      case 'nod':
        this.nod = pulse * greeting.dip;
        break;
      case 'sway':
        this.look = Math.sin(t * beats * Math.PI * 2) * strength;
        this.sway = this.look * greeting.lean;
        this.tilt = this.look * greeting.tilt;
        break;
      case 'spring':
        this.hop = pulse * greeting.hop;
        this.nod = -pulse;
        break;
      case 'tilt':
        this.look = pulse * (Math.floor(t * beats) % 2 ? -1 : 1);
        this.tilt = this.look * greeting.tilt;
        break;
    }
  }
}

/** A pause before the first lift, catching up by the time the cup comes down.
 * Later sips, bites and the couple's shared clock keep their original timing. */
export function sipTime(t: number, delay: number): number {
  const down = terrace.sipSeconds * 2;
  return t >= down ? t : Math.max(0, t - delay) * down / (down - delay);
}
