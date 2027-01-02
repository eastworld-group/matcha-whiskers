import type * as Phaser from 'phaser';
import { tableTalk, type Lines } from '../config/guests';
import { HANA_SAYS, hanaOn, type HanaWord } from '../config/hana';
import { RAIN } from '../config/content';
import { kittySpot } from '../config/floor';
import { foodsOf, guestHeight, hanaPlace, kittenPlace, type Layout, menderPlace, staffPlace, tablePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import { isDrink } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GuestSnapshot } from '../shared/types';
import { finish, type Pen } from './ArtSheet';
import { follow } from './motion';
import { INK } from './palette';
import { label, sharpen, textScale } from './text';
import { callPlace, LIGHT_FROM } from './streetLayout';
import { DEPTH, type DayView } from './View';

const { hana, talk } = TUNING;
const SIZE = 13;
const PAD = { x: 11, h: 21, tail: 6, radius: 10 };
/** The speaker who is no guest. */
const HANA = -1;
const STREET = -2;
/** Said by anybody who gets another drink than the one on the slip. */
const NOT_MINE = ['Hm? Not mine.', 'That is not mine.', 'Mine is on the note.'] as const;

/** Space for the whole bubble, including the pointer and ink. Measured only when a line changes. */
export function bubblePlace(layout: Layout, table: number, count: number, width: number,
  crew: Pick<DaySnapshot['upgrades'], 'kiku' | 'soba' | 'kitty'>, kitten = Infinity) {
  const { view, kitchenY } = layout;
  const speaker = table === HANA ? hanaPlace(layout, count).x : tablePlace(layout, table, count).x;
  const left = view.x + 4;
  let right = Math.min(view.x + view.w - 4, kitten);
  if (crew.kiku) {
    const cat = menderPlace(layout);
    right = Math.min(right, cat.x - cat.height * 0.6);
  }
  // Leave the coins on even the lowest table clear, and room for Soba's happy hop.
  let bottom = kitchenY;
  if (crew.soba) {
    const cat = staffPlace(layout, 0);
    bottom = Math.min(bottom, cat.y - cat.height * (1 + TUNING.staff.hop * 1.5 + TUNING.staff.breath));
  }
  let top = layout.help.y + layout.help.h / 2;
  for (let i = 0; i < count; i++) {
    const seat = tablePlace(layout, i, count);
    top = Math.max(top, seat.y - seat.h * 0.66 + seat.w * 0.18);
  }
  const wide = Math.ceil(width) + 2 * PAD.x + 4;
  const tall = PAD.h + PAD.tail + 4;
  const kitty = view.x + kittySpot(count, layout.pairs).u * view.w;
  const room = guestHeight(layout, count) * 0.6;
  const end = crew.kitty ? Math.min(right, kitty - room) : right;
  const scale = Math.min(textScale(layout), (bottom - top) / tall, (end - left) / wide);
  const w = wide * scale;
  const h = tall * scale;
  let x = Math.max(left + w / 2, Math.min(right - w / 2, speaker));
  if (crew.kitty) {
    const gap = room + w / 2;
    if (Math.abs(x - kitty) < gap) x = x > kitty && kitty + gap + w / 2 <= right ? kitty + gap : kitty - gap;
  }
  const reach = wide / 2 - PAD.radius - 2;
  const tail = Math.max(-reach, Math.min(reach, (speaker - x) / scale));
  return { x, y: bottom - h / 2, w, h, scale, tail };
}

/** What the guests say, in one small bubble at a time, at the lower edge of the terrace, below the one who speaks. It is only for fun: nothing in it has to be read. */
export class TalkView implements DayView {
  private readonly bubble: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Image;
  private readonly words: Phaser.GameObjects.Text;
  private readonly paper: Phaser.Textures.CanvasTexture;
  private readonly offs: (() => void)[];
  private place: Layout | null = null;
  private day = 0;
  private guests: readonly GuestSnapshot[] = [];
  /** Who speaks, or 0. */
  private speaker = 0;
  private countLamp = false;
  private calling = false;
  private left = 0;
  private quiet = 0;
  private shown = 0;
  private ribbon = 0;
  private position: ReturnType<typeof bubblePlace> | null = null;
  private kitten = false;
  /** Everybody complains about the time only once. */
  private readonly waited = new Set<number>();
  /** Somebody has everything, and may still give a heart. */
  private after: { id: number; wait: number } | null = null;
  /** Grandma's next chance to say something, how much she has said, and why. */
  private rest = hana.quiet / 3;
  private said = 0;
  private why: HanaWord | null = null;
  private whyLeft = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.paper = scene.textures.createCanvas(KEY, 1, 1)!;
    this.back = scene.add.image(0, 0, KEY);
    this.words = label(scene, SIZE);
    this.bubble = scene.add.container(0, 0, [this.back, this.words]).setDepth(DEPTH.ui - 1).setVisible(false);
    this.offs = [
      bus.on('rush', () => (this.ribbon = TUNING.banner.friends)),
      bus.on('spark', ({ why }) => { if (why === 'spring') this.countLamp = true; }),
      bus.on('ordered', ({ id }) => this.say(id, 'hello')),
      bus.on('heart', ({ table }) => {
        this.because('heart');
        const guest = this.guests.find((one) => one.table === table && one.stage === 'eating');
        if (guest) this.say(guest.id, 'glad', true);
        this.after = null;
      }),
      bus.on('guestServed', ({ id }) => (this.after = { id, wait: talk.after })),
      bus.on('notYet', ({ what, index }) => {
        if (what !== 'wrong') return;
        const guest = this.guests.find((one) => one.table === index && one.stage === 'waiting');
        if (guest) this.speak(guest.id, NOT_MINE[guest.id % NOT_MINE.length]!);
      }),
      bus.on('sent', ({ parcel }) => void (parcel.paws === 3 && isDrink(parcel.item) && this.because('silky'))),
      bus.on('party', ({ on }) => {
        this.calling = on;
        if (on) this.because('party');
      }),
      bus.on('pouredOut', () => this.because('spilled')),
      bus.on('screen', () => {
        this.rest = hana.quiet / 3;
        this.calling = false;
        this.why = null;
        this.speaker = this.left = this.quiet = this.ribbon = 0;
        this.after = null;
        this.waited.clear();
      }),
    ];
  }

  layout(layout: Layout): void {
    this.place = layout;
    sharpen([this.words], layout.density);
    this.position = null;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { guests, screen, recipe, tables } = day;
    this.day = day.day;
    this.guests = guests;
    const dt = dtMs / 1000;
    const { bubble, place } = this;
    if (!place) return;
    if (this.countLamp) {
      this.countLamp = false;
      if (day.day === 66 && day.goal.have <= day.goal.count) {
        this.speak(STREET, `Chiyo  ·  ${day.goal.have}!`);
        this.left = TUNING.street9.call.seconds;
        this.calling = false;
      }
    }
    if (this.calling) {
      this.calling = false;
      if (day.day >= LIGHT_FROM && day.upgrades.bigLight && screen === 'service') {
        this.speak(STREET, 'HANA! LOOK!');
        this.left = TUNING.street9.call.seconds;
      }
    }
    if (this.speaker === STREET && this.left > 0) {
      const { seconds, fade } = TUNING.street9.call;
      if (!recipe && !day.home && !day.paused) this.left = Math.max(0, this.left - dt);
      if (!this.position) {
        const { x, y, w, h } = callPlace(place, tables.length);
        const wide = Math.ceil(this.words.width) + PAD.x * 2 + 4;
        const scale = Math.min(w / wide, h / (PAD.h + 4));
        this.position = { x, y, w, h, scale, tail: -wide / 2 + PAD.radius };
        this.draw(this.position.tail);
      }
      const { x, y, scale } = this.position;
      bubble.setVisible(!recipe && this.left > 0).setPosition(x, y).setScale(scale)
        .setAlpha(Math.min(1, (seconds - this.left) / fade, this.left / fade));
      return;
    }
    this.ribbon = Math.max(0, this.ribbon - dt);
    if (this.ribbon > 0) return void bubble.setVisible(false);
    const open = screen === 'service' && !recipe;
    if (open) {
      this.listen(dt);
      this.grandma(day, dt);
    }
    const guest = guests.find(({ id }) => id === this.speaker);
    const sits = guest?.stage === 'waiting' || guest?.stage === 'eating';
    const own = this.speaker === HANA;
    const speaks = open && (sits || own) && this.left > 0;
    this.shown = follow(this.shown, speaks ? 1 : 0, 1 / talk.grow / 2, dt);
    bubble.setVisible(this.shown > 0.04);
    if (!bubble.visible || !(own || (guest && guest.table >= 0))) return void bubble.setVisible(false);
    if (!this.position || this.kitten !== !!day.kitten) {
      this.kitten = !!day.kitten;
      const small = this.kitten && kittenPlace(place, foodsOf(day), day.goal.feat === 'pair');
      this.position = bubblePlace(place, own ? HANA : guest!.table, tables.length, this.words.width, day.upgrades,
        small ? small.x - small.height * 0.6 : Infinity);
      this.draw(this.position.tail);
    }
    const { x, y, scale } = this.position;
    bubble.setPosition(x, y + PAD.tail * scale / 2).setScale(this.shown * scale);
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.bubble.destroy();
    this.paper.destroy();
  }

  private listen(dt: number): void {
    this.left = Math.max(0, this.left - dt);
    if (this.left === 0) this.quiet = Math.max(0, this.quiet - dt);
    if (this.after && (this.after.wait -= dt) <= 0) {
      const { id } = this.after;
      this.after = null;
      if (this.guests.some((guest) => guest.id === id && guest.stage === 'eating' && !guest.glad)) this.say(id, 'fine');
    }
    if (this.quiet > 0 || this.left > 0) return;
    for (const { id, stage, warmth, asleep, paws } of this.guests) {
      if (stage !== 'waiting' || paws !== 0 || asleep || warmth > talk.waitsAt || this.waited.has(id)) continue;
      this.waited.add(id);
      return this.say(id, 'waits');
    }
  }

  private because(why: HanaWord): void {
    this.why = why;
    this.whyLeft = hana.recent;
  }

  /** She has a word for something good that just happened, or simply for the day. Never while it is busy. */
  private grandma({ day, guests, rush, tasting }: DaySnapshot, dt: number): void {
    this.rest = Math.max(0, this.rest - dt);
    // What happened a while ago is no reason any more.
    if ((this.whyLeft -= dt) <= 0) this.why = null;
    if (this.rest > 0 || this.quiet > 0 || this.left > 0 || rush || tasting || hanaOn(day) !== 'here') return;
    if (guests.filter(({ stage, paws }) => stage === 'waiting' && paws === 0).length > hana.waiting) return;
    const words = HANA_SAYS[this.why ?? (RAIN.has(day) && this.said % 2 === 0 ? 'rain' : 'quiet')];
    this.why = null;
    this.rest = hana.quiet;
    this.speak(HANA, words[(day + this.said++) % words.length]!);
  }

  /** `loud` words come at once. All others only when nobody has spoken for a while. */
  private say(id: number, what: keyof Lines, loud = false): void {
    if (!loud && (this.left > 0 || this.quiet > 0)) return;
    const guest = this.guests.find((one) => one.id === id);
    if (!guest) return;
    const lines = tableTalk(guest.guest, this.day)[what];
    this.speak(id, lines[id % lines.length]!);
  }

  private speak(id: number, text: string): void {
    if (this.speaker === STREET && this.left > 0) return;
    if (this.speaker !== id) this.shown = 0;
    this.bubble.setAlpha(1);
    this.speaker = id;
    this.left = talk.shows;
    this.quiet = talk.gap;
    this.words.setText(text);
    this.position = null;
  }

  /** The bubble is painted anew for every sentence, so it always fits. */
  private draw(tail: number): void {
    const density = this.place?.density ?? 1;
    const w = Math.ceil(this.words.width) + PAD.x * 2;
    const [wide, tall] = [w + 4, PAD.h + PAD.tail + 4];
    this.paper.setSize(Math.ceil(wide * density), Math.ceil(tall * density));
    const pen: Pen = this.paper.context;
    pen.setTransform(density, 0, 0, density, wide * density * 0.5, (PAD.tail + 2 + PAD.h / 2) * density);
    const top = -PAD.h / 2;
    pen.beginPath();
    pen.roundRect(-w / 2, top, w, PAD.h, PAD.radius);
    finish(pen, '#fffdf6', INK, 2.2);
    // Lean the tip toward a speaker beyond the edge of the paper.
    const base = Math.sign(tail) * Math.max(0, Math.abs(tail) - 6);
    pen.translate(base, 0);
    pen.beginPath();
    pen.moveTo(-6, top + 0.6);
    pen.lineTo(tail - base, top - PAD.tail);
    pen.lineTo(6, top + 0.6);
    finish(pen, '#fffdf6', INK, 2.2);
    pen.beginPath();
    pen.moveTo(-5, top + 1.6);
    pen.lineTo(5, top + 1.6);
    finish(pen, null, '#fffdf6', 2.6);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    this.paper.refresh();
    this.back.setTexture(KEY).setOrigin(0.5, (PAD.tail + 2 + PAD.h / 2) / tall).setScale(1 / density);
  }
}

const KEY = 'talk-bubble';
