import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { evenHead } from '../config/art';
import { GUESTS, REGULARS } from '../config/guests';
import { onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestId } from '../shared/types';
import { box } from './ArtSheet';
import { drawHabit, HABITS } from './habitSigns';
import { drawHeart } from './hearts';
import { BACK_DRAWN, bookCard, GRID, LEAF, leafOf, leaves, NOTE, TURN } from './pageLayout';
import { PAINT } from './palette';
import { Crisp } from './pictures';
import { Page } from './Page';

const { friend } = TUNING.habits;
/** How tall a guest is painted, on its card and in the note. */
const FACE = { small: 44, large: 106 };
/** A guest nobody met yet is only a shadow. */
const UNKNOWN = 0.13;
/** Down the note card, from its middle. The wish follows the words above it, after `gap`. */
const DOWN = { sign: -106, feet: -12, name: 5, about: 19, gap: 6, hearts: 114 };
const NOTE_TEXT = NOTE.w - 30;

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
    readonly name: Text;
    readonly sign: Image;
    readonly hearts: readonly Image[];
    /** The same face in the note. Only the chosen one shows. */
    readonly large: Image;
  }[] = [];
  private readonly sign: Image;
  private readonly name: Text;
  private readonly about: Text;
  private readonly wish: Text;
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
    this.small = new Crisp(scene);
    this.card('entry', GRID.cardW, GRID.cardH, 13, '#fffdf6', 2.2);
    this.card('entryOn', GRID.cardW, GRID.cardH, 13, PAINT.foam, 3);
    this.card('note', NOTE.w, NOTE.h, 18, '#eef6d8', 2.4);
    for (const habit of HABITS) {
      art.add(habit, box(12), (pen) => drawHabit(pen, habit, 10));
      art.add(`${habit}-large`, box(18), (pen) => drawHabit(pen, habit, 15));
    }
    for (const [name, r] of [['heart', 6], ['heart-large', 9]] as const) {
      art.add(name, box(r * 1.4), (pen) => drawHeart(pen, r, PAINT.heart));
      art.add(`${name}-off`, box(r * 1.4), (pen) => drawHeart(pen, r, PAINT.creamShade));
    }
    panel.add(art.image('note').setPosition(NOTE.x, NOTE.y));
    REGULARS.forEach((guest, i) => {
      const { x, y } = bookCard(i);
      const on = art.image('entryOn');
      const { width, height } = scene.textures.get(`${guest}-happy`).getSourceImage();
      const wide = (width / height) * evenHead(guest);
      const face = this.small.image(`${guest}-happy` as ArtName, FACE.small * wide).setPosition(0, 9);
      const large = this.small.image(`${guest}-happy` as ArtName, FACE.large * wide).setPosition(NOTE.x, NOTE.y + DOWN.feet);
      const name = this.write(12, 0, 18, '').setPadding(0, 0, 0, 2);
      const sign = art.image(GUESTS[guest].habit).setPosition(11 - GRID.cardW / 2 + 1, -33);
      const hearts = this.row('heart', 15, 0, 35);
      const body = scene.add.container(x, y, [art.image('entry'), on, face, name, sign, ...hearts.off, ...hearts.on]);
      panel.add([body, large]);
      this.entries.push({ guest, button: `cat-${guest}`, body, on, face, name, sign, hearts: hearts.on, large });
    });
    this.card('turn', TURN.w, BACK_DRAWN.h, BACK_DRAWN.h / 2, PAINT.foam, 3);
    this.number = this.write(16, 0, 0, '');
    this.turn = scene.add.container(TURN.x, TURN.y, [art.image('turn'), this.number]).setVisible(leaves() > 1);
    panel.add(this.turn);
    this.sign = art.image(`${HABITS[0]}-large`).setPosition(NOTE.x - NOTE.w / 2 + 25, NOTE.y + DOWN.sign);
    this.name = this.write(18, NOTE.x, NOTE.y + DOWN.name, '');
    this.about = this.words(14, DOWN.about);
    this.wish = this.words(13, DOWN.about);
    const hearts = this.row('heart-large', 24, NOTE.x, NOTE.y + DOWN.hearts);
    this.hearts = hearts.on;
    this.tally = [...hearts.off, ...hearts.on];
    panel.add([this.sign, this.name, this.about, this.wish, ...this.tally]);
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  override show(): void {
    super.show();
    this.chosen = null;
    this.changed = true;
  }

  choose(guest: string): void {
    this.chosen = guest as GuestId;
    this.changed = true;
  }

  /** The next page, and after the last one the first again. */
  turnPage(): void {
    this.leaf = (this.leaf + 1) % leaves();
    this.chosen = REGULARS[this.leaf * LEAF]!;
    this.changed = true;
  }

  protected touch(x: number, y: number): string | null {
    if (leaves() > 1 && onButton(TURN, x, y, this.scale)) return 'page-turn';
    for (const [i, guest] of REGULARS.entries()) if (leafOf(i) === this.leaf && onButton(bookCard(i), x, y)) return `cat-${guest}`;
    return null;
  }

  protected animate({ friends }: DaySnapshot, dt: number): void {
    this.small.paint(this.sharpness);
    if (this.changed) this.fill(friends);
    this.press(this.turn, 'page-turn', dt);
    for (const { body, button } of this.entries) if (body.visible) this.press(body, button, dt);
  }

  private fill(friends: DaySnapshot['friends']): void {
    this.changed = false;
    // Opens at the newest page.
    if (!this.chosen) {
      const newest = REGULARS.reduce((last, guest, i) => (friends[guest] !== undefined ? i : last), -1);
      this.chosen = REGULARS[Math.max(0, newest)]!;
      this.leaf = Math.max(0, leafOf(newest));
    }
    const page = `${this.leaf + 1}/${leaves()}  ›`;
    if (this.number.text !== page) this.number.setText(page);
    const { chosen } = this;
    for (const [i, { guest, body, on, face, name, sign, hearts, large }] of this.entries.entries()) {
      body.setVisible(leafOf(i) === this.leaf);
      const count = friends[guest];
      const met = count !== undefined;
      on.setVisible(guest === chosen);
      large.setVisible(guest === chosen).setAlpha(met ? 1 : UNKNOWN);
      face.setAlpha(met ? 1 : UNKNOWN);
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
    this.sign.setVisible(met);
    for (const heart of this.tally) heart.setVisible(met);
    this.hearts.forEach((heart, i) => heart.setVisible((count ?? 0) > i));
    if (met) this.art.use(this.sign, `${GUESTS[chosen].habit}-large`);
    this.name.setText(met ? `${GUESTS[chosen].name} · ${GUESTS[chosen].trait}` : '?');
    this.about.setText(met ? GUESTS[chosen].about : 'You have not met yet');
    this.wish.setText(met ? `♥ ${GUESTS[chosen].wish}` : 'Somewhere along the road').setY(this.about.y + this.about.height + DOWN.gap);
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
