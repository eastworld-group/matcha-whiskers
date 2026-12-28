import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { evenHead } from '../config/art';
import { GUESTS, REGULARS } from '../config/guests';
import { type Box, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestId } from '../shared/types';
import { box } from './ArtSheet';
import { drawHabit, HABITS } from './habitSigns';
import { drawHeart } from './hearts';
import { PAINT } from './palette';
import { Crisp } from './pictures';
import { Page } from './Page';

/** Pages stand in rows of four. */
const GRID = { top: -225, x: 82, y: 118, columns: 4, w: 76, h: 105 };
const NOTE: Box = { x: 0, y: 239, w: 326, h: 58 };
const { friend } = TUNING.habits;

/** The guest book: everybody who came by, what they are like, and the hearts they gave. */
export class BookView extends Page {
  private readonly entries: {
    readonly guest: GuestId;
    readonly body: Phaser.GameObjects.Container;
    readonly on: Phaser.GameObjects.Image;
    readonly face: Phaser.GameObjects.Image;
    readonly name: Phaser.GameObjects.Text;
    readonly sign: Phaser.GameObjects.Image;
    readonly hearts: readonly Phaser.GameObjects.Image[];
  }[] = [];
  private readonly about: Phaser.GameObjects.Text;
  private readonly wish: Phaser.GameObjects.Text;
  private readonly small: Crisp;
  private chosen: GuestId | null = null;
  private written = '';

  constructor(scene: Phaser.Scene) {
    super(scene, 'Guest book');
    const { art, panel } = this;
    this.small = new Crisp(scene);
    this.card('entry', GRID.w, GRID.h, 13, '#fffdf6', 2.2);
    this.card('entryOn', GRID.w, GRID.h, 13, PAINT.foam, 3);
    this.card('note', NOTE.w, NOTE.h, 14, '#eef6d8', 2.4);
    for (const habit of HABITS) art.add(habit, box(12), (pen) => drawHabit(pen, habit, 10));
    art.add('heart', box(8), (pen) => drawHeart(pen, 6, PAINT.heart));
    art.add('heartOff', box(8), (pen) => drawHeart(pen, 6, PAINT.creamShade));
    REGULARS.forEach((guest, i) => {
      const { x, y } = place(i);
      const on = art.image('entryOn');
      const { width, height } = scene.textures.get(`${guest}-happy`).getSourceImage();
      const face = this.small.image(`${guest}-happy` as ArtName, ((60 * width) / height) * evenHead(guest)).setPosition(0, 21);
      const name = this.write(11.5, 0, 31, '');
      const sign = art.image(GUESTS[guest].habit).setPosition(-26, -40);
      const hearts = Array.from({ length: friend }, (_, h) => {
        const spot = (h - (friend - 1) / 2) * 15;
        return [art.image('heartOff').setPosition(spot, 44), art.image('heart').setPosition(spot, 44)] as const;
      });
      const body = scene.add.container(x, y, [art.image('entry'), on, face, name, sign, ...hearts.flat()]);
      panel.add(body);
      this.entries.push({ guest, body, on, face, name, sign, hearts: hearts.map(([, full]) => full) });
    });
    this.about = this.write(13.5, 0, NOTE.y - 11, '');
    this.wish = this.write(12, 0, NOTE.y + 12, '');
    panel.add([art.image('note').setPosition(NOTE.x, NOTE.y), this.about, this.wish]);
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  choose(guest: string): void {
    this.chosen = guest as GuestId;
  }

  protected touch(x: number, y: number): string | null {
    for (const [i, guest] of REGULARS.entries()) if (onButton(place(i), x, y)) return `cat-${guest}`;
    return null;
  }

  protected animate({ friends }: DaySnapshot, dt: number): void {
    this.small.paint(this.sharpness);
    // Opens at the newest page.
    this.chosen ??= [...REGULARS].reverse().find((guest) => friends[guest] !== undefined) ?? null;
    const { chosen } = this;
    for (const { guest, body, on, face, name, sign, hearts } of this.entries) {
      const count = friends[guest];
      const met = count !== undefined;
      on.setVisible(guest === chosen);
      face.setAlpha(met ? 1 : 0.13);
      sign.setVisible(met);
      const text = met ? GUESTS[guest].name : '?';
      if (name.text !== text) name.setText(text);
      hearts.forEach((heart, i) => heart.setVisible((count ?? 0) > i));
      this.press(body, `cat-${guest}`, dt);
    }
    const met = chosen !== null && friends[chosen] !== undefined;
    const text = `${chosen}${met}`;
    if (text === this.written) return;
    this.written = text;
    this.about.setText(met ? GUESTS[chosen].about : 'You have not met yet');
    this.wish.setText(met ? `♥ ${GUESTS[chosen].wish}` : 'Somewhere along the road');
  }
}

function place(i: number): Box {
  // The last page stands alone, in the middle of its row.
  const row = Math.floor(i / GRID.columns);
  const inRow = Math.min(GRID.columns, REGULARS.length - row * GRID.columns);
  return { x: ((i % GRID.columns) - (inRow - 1) / 2) * GRID.x, y: GRID.top + row * GRID.y, w: GRID.x, h: GRID.y };
}
