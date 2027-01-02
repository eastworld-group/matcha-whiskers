import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { evenHead } from '../config/art';
import { GARDEN } from '../config/garden';
import { GUESTS, MANNERS, REGULARS } from '../config/guests';
import { onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestId } from '../shared/types';
import { box, drawPaw } from './ArtSheet';
import { drawHabit } from './habitSigns';
import { drawHeart } from './hearts';
import { CALM } from './motion';
import { BACK_DRAWN, bookCard, GRID, LEAF, leafOf, leaves, NOTE, TURN } from './pageLayout';
import { PAINT } from './palette';
import { Crisp } from './pictures';
import { Page } from './Page';

const { friend } = TUNING.habits;
/** How tall a guest is painted, on its card and in the note. */
const FACE = { small: 44, large: 106 };
/** Down the note card, from its middle. The wish follows the words above it, after `gap`. */
const DOWN = { sign: -106, feet: -12, name: 5, about: 19, gap: 6, hearts: 114 };
const NOTE_TEXT = NOTE.w - 30;
const habits = new Set(REGULARS.map(guest => GUESTS[guest].habit));

/** Tap a familiar face again to read its own words, then return to the description. */
export function bookLines(guest: GuestId, offDuty = false): string[] {
  const { about, says } = GUESTS[guest];
  const note = offDuty && guest === 'postie' ? ['“Tomorrow at four. I’ll do the whisking.”', '“Your stool is still here.”'] : [];
  return [offDuty && guest === 'postie' ? 'Stays for tea at five past four' : about, ...note, ...Object.values(says).flat().map(words => `“${words}”`)];
}

type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

/** The guest book: everybody who came by, what they are like, and the hearts they gave. */
export class BookView extends Page {
  private readonly entries: {
    readonly guest: GuestId;
    readonly button: string;
    readonly body: Phaser.GameObjects.Container;
    readonly on: Image;
    readonly face: Image;
    readonly unknown: Image;
    readonly name: Text;
    readonly sign: Image;
    readonly hearts: readonly Image[];
    /** The same face in the note. Only the chosen one shows. */
    readonly large: Image;
  }[] = [];
  private readonly sign: Image;
  private readonly name: Text;
  private readonly unmet: Image;
  private readonly about: Text;
  private readonly wish: Text;
  private readonly favourite: Text;
  private offDuty = false;
  private saying = 0;
  private reaction = 0;
  private readonly hearts: readonly Image[];
  /** The hearts of the note, the empty ones too. */
  private readonly tally: readonly Image[];
  private readonly small: Crisp;
  private readonly turn: Phaser.GameObjects.Container;
  private readonly number: Text;
  /** The page that lies open. */
  private leaf = 0;
  private chosen: GuestId | null = null;
  private changed = true;

  constructor(scene: Phaser.Scene) {
    super(scene, 'Guest book');
    const { art, panel } = this;
    panel.add(this.write(15, -65, -146, 'Tap a friend to chat'));
    this.small = new Crisp(scene);
    this.card('entry', GRID.cardW, GRID.cardH, 13, '#fffdf6', 2.2);
    this.card('entryOn', GRID.cardW, GRID.cardH, 13, PAINT.foam, 3);
    this.card('note', NOTE.w, NOTE.h, 18, '#eef6d8', 2.4);
    for (const habit of habits) {
      art.add(habit, box(12), (pen) => drawHabit(pen, habit, 10));
      art.add(`${habit}-large`, box(18), (pen) => drawHabit(pen, habit, 15));
    }
    for (const [name, r] of [['heart', 6], ['heart-large', 9]] as const) {
      art.add(name, box(r * 1.4), (pen) => drawHeart(pen, r, PAINT.heart));
      art.add(`${name}-off`, box(r * 1.4), (pen) => drawHeart(pen, r, PAINT.creamShade));
    }
    art.add('mystery', box(23), p => drawPaw(p, 1.6, PAINT.creamShade));
    panel.add(art.image('note').setPosition(NOTE.x, NOTE.y));
    REGULARS.forEach((guest, i) => {
      const { x, y } = bookCard(i);
      const on = art.image('entryOn');
      const portrait = `${guest}-happy` as ArtName;
      const face = this.small.image(portrait, Infinity, FACE.small * evenHead(guest)).setPosition(0, 9);
      const large = this.small.image(portrait, Infinity, FACE.large * evenHead(guest)).setPosition(NOTE.x, NOTE.y + DOWN.feet);
      const name = this.write(12, 0, 18, '').setPadding(0, 0, 0, 2);
      const sign = art.image(GUESTS[guest].habit).setPosition(11 - GRID.cardW / 2 + 1, -33);
      const hearts = this.row('heart', 15, 0, 35);
      const unknown = art.image('mystery').setY(-12);
      const body = scene.add.container(x, y, [art.image('entry'), on, unknown, face, name, sign, ...hearts.off, ...hearts.on]);
      panel.add([body, large]);
      this.entries.push({ guest, button: `cat-${guest}`, body, on, unknown, face, name, sign, hearts: hearts.on, large });
    });
    this.card('turn', TURN.w, BACK_DRAWN.h, BACK_DRAWN.h / 2, PAINT.foam, 3);
    this.number = this.write(16, 0, 0, '');
    this.turn = scene.add.container(TURN.x, TURN.y, [art.image('turn'), this.number]).setVisible(leaves() > 1);
    panel.add(this.turn);
    this.sign = art.image(`${GUESTS[REGULARS[0]!].habit}-large`).setPosition(NOTE.x - NOTE.w / 2 + 25, NOTE.y + DOWN.sign);
    this.unmet = art.image('mystery').setPosition(NOTE.x, NOTE.y - 60);
    panel.add(this.unmet);
    this.name = this.write(18, NOTE.x, NOTE.y + DOWN.name, '');
    this.about = this.words(14, DOWN.about);
    this.wish = this.words(13, DOWN.about);
    this.favourite = this.words(13, DOWN.about);
    const hearts = this.row('heart-large', 24, NOTE.x, NOTE.y + DOWN.hearts);
    this.hearts = hearts.on;
    this.tally = [...hearts.off, ...hearts.on];
    panel.add([this.sign, this.name, this.about, this.wish, this.favourite, ...this.tally]);
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  override show(): void {
    super.show();
    this.chosen = null;
    this.reaction = this.saying = 0;
    this.changed = true;
  }

  choose(guest: string): void {
    this.saying = guest === this.chosen ? this.saying + 1 : 0;
    this.chosen = guest as GuestId;
    this.reaction = CALM ? 0 : 1;
    this.changed = true;
  }

  /** The next page, and after the last one the first again. */
  turnPage(): void {
    this.reaction = this.saying = 0;
    this.leaf = (this.leaf + 1) % leaves();
    this.chosen = REGULARS[this.leaf * LEAF]!;
    this.changed = true;
  }

  protected touch(x: number, y: number): string | null {
    if (this.chosen && this.sign.visible && onButton(NOTE, x, y)) return `cat-${this.chosen}`;
    if (leaves() > 1 && onButton(TURN, x, y, this.scale)) return 'page-turn';
    for (const [i, guest] of REGULARS.entries()) if (leafOf(i) === this.leaf && onButton(bookCard(i), x, y)) return `cat-${guest}`;
    return null;
  }

  protected animate({ friends, record }: DaySnapshot, dt: number): void {
    this.small.paint(this.sharpness);
    if (this.changed) {
      this.offDuty = !!record?.[78];
      this.fill(friends);
    }
    this.press(this.turn, 'page-turn', dt);
    const { bookSeconds, bookHop, tilt } = TUNING.pairs;
    this.reaction = Math.max(0, this.reaction - dt / bookSeconds);
    for (const { body, button, large, guest } of this.entries) {
      if (body.visible) this.press(body, button, dt);
      if (!large.visible || friends[guest] === undefined) continue;
      const { strength, beats } = MANNERS[guest];
      const wave = Math.sin(Math.PI * this.reaction);
      large.setY(NOTE.y + DOWN.feet - bookHop * wave);
      large.setRotation(tilt * strength * wave * Math.sin(2 * Math.PI * this.reaction * beats));
    }
  }

  private fill(friends: DaySnapshot['friends']): void {
    this.changed = false;
    // The guest book keeps old pages in place when we add neighbours.
    if (!this.chosen) {
      const newest = REGULARS.reduce((last, guest, i) =>
        friends[guest] !== undefined && (last < 0 || GUESTS[guest].from >= GUESTS[REGULARS[last]!].from) ? i : last, -1);
      this.chosen = REGULARS[Math.max(0, newest)]!;
      this.leaf = Math.max(0, leafOf(newest));
    }
    const page = `${this.leaf + 1}/${leaves()}  ›`;
    if (this.number.text !== page) this.number.setText(page);
    const { chosen } = this;
    for (const [i, { guest, body, on, unknown, face, name, sign, hearts, large }] of this.entries.entries()) {
      body.setVisible(leafOf(i) === this.leaf);
      const count = friends[guest];
      const met = count !== undefined;
      on.setVisible(guest === chosen);
      large.setVisible(guest === chosen && met);
      unknown.setVisible(!met);
      face.setVisible(met);
      sign.setVisible(met);
      const text = met ? GUESTS[guest].name : '?';
      if (name.text !== text) name.setText(text);
      hearts.forEach((heart, i) => heart.setVisible((count ?? 0) > i));
    }
    this.tell(chosen, chosen ? friends[chosen] : undefined);
  }

  /** Fills the note. `count` is missing for somebody nobody met yet. */
  private tell(chosen: GuestId | null, count: number | undefined): void {
    const met = chosen !== null && count !== undefined;
    this.unmet.setVisible(!met);
    this.sign.setVisible(met);
    for (const heart of this.tally) heart.setVisible(met);
    this.hearts.forEach((heart, i) => heart.setVisible((count ?? 0) > i));
    if (met) this.art.use(this.sign, `${GUESTS[chosen].habit}-large`);
    this.name.setText(met ? `${GUESTS[chosen].name} · ${GUESTS[chosen].trait}` : '?');
    this.favourite.setVisible(met);
    if (!met) {
      this.name.setScale(1);
      this.about.setScale(1).setText('You have not met yet');
      this.wish.setScale(1).setText('Somewhere along the road').setY(this.about.y + this.about.height + DOWN.gap);
      return;
    }
    this.name.setScale(Math.min(1, NOTE_TEXT / this.name.width), 1);
    const lines = bookLines(chosen, this.offDuty);
    this.about.setText(lines[this.saying % lines.length]!);
    this.wish.setText(`♥ ${GUESTS[chosen].wish}`);
    const piece = GARDEN.find(({ id }) => id === GUESTS[chosen].likes);
    this.favourite.setText(piece ? `Loves the ${piece.name.toLowerCase()}` : '');
    const room = DOWN.hearts - DOWN.about - 12;
    const scale = Math.min(1, (room - 2 * DOWN.gap) / (this.about.height + this.wish.height + this.favourite.height));
    this.about.setScale(scale);
    this.wish.setScale(scale).setY(this.about.y + this.about.displayHeight + DOWN.gap);
    this.favourite.setScale(scale).setY(this.wish.y + this.wish.displayHeight + DOWN.gap);
  }

  /** As many hearts as make a friend, side by side: empty ones, and full ones over them. */
  private row(name: string, gap: number, x: number, y: number): { readonly on: readonly Image[]; readonly off: readonly Image[] } {
    const line = (drawing: string) => Array.from({ length: friend }, (_, i) => this.art.image(drawing).setPosition(x + (i - (friend - 1) / 2) * gap, y));
    return { off: line(`${name}-off`), on: line(name) };
  }

  /** Words in the note, from their upper edge. Long ones take a second line. */
  private words(size: number, down: number): Text {
    return this.write(size, NOTE.x, NOTE.y + down, '').setOrigin(0.5, 0).setWordWrapWidth(NOTE_TEXT).setLineSpacing(3);
  }
}
