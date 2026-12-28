import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { GARDEN, type Piece } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import { type Box, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GardenId, GuestId } from '../shared/types';
import { box, drawPaw, ellipse, finish } from './ArtSheet';
import { drawHeart } from './hearts';
import { pop } from './motion';
import { PAINT } from './palette';
import { fit, loadGarden, picture } from './pictures';
import { Page } from './Page';

const { garden: feel, ui } = TUNING;
const TAU = Math.PI * 2;
/** The painting on the page: its middle, and its width. It is 1000 by 1150. */
const VIEW = { x: 0, y: -95, w: 330, h: 379.5 };
/** The pieces to choose from, in two rows. */
const SHOP = { y: 128, gap: 54, rows: 52, size: 48 };
const PLANT: Box = { x: 113, y: 243, w: 100, h: 44 };

type Image = Phaser.GameObjects.Image;

interface Standing {
  readonly piece: Piece;
  readonly image: Image;
  readonly size: number;
  /** 0 to 1 while it pops up. */
  age: number;
}

interface Friend {
  readonly guest: GuestId;
  readonly piece: Piece;
  readonly image: Image;
  readonly size: number;
  readonly phase: number;
  readonly heart: Image;
  readonly y: number;
  /** 0 to 1 after a stroke. */
  joy: number;
}

/** The garden at home. It fills up with what the player buys, and friends come to sit in it. */
export class GardenView extends Page {
  private readonly pieces: Standing[] = [];
  private readonly friends: Friend[] = [];
  private readonly flies: { readonly image: Image; readonly x: number; readonly y: number; readonly phase: number }[] = [];
  private readonly shop: { readonly piece: Piece; readonly body: Phaser.GameObjects.Container; readonly on: Image; readonly done: Image; readonly icon: Image }[] = [];
  private readonly owned: Phaser.GameObjects.Text;
  private readonly name: Phaser.GameObjects.Text;
  private readonly about: Phaser.GameObjects.Text;
  private readonly plant: Phaser.GameObjects.Container;
  private readonly cost: Phaser.GameObjects.Text;
  private readonly offs: (() => void)[];
  private built = false;
  private chosen: Piece = GARDEN[0]!;
  private clock = 0;
  private refused = 0;
  private written = '';

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly canPlant: (piece: GardenId) => boolean) {
    super(scene, 'Tea garden');
    const { art } = this;
    this.card('frame', VIEW.w, VIEW.h, 14, null, 3);
    this.card('slot', SHOP.size, SHOP.size, 12, '#fffdf6', 2);
    this.card('slotOn', SHOP.size, SHOP.size, 12, PAINT.foam, 3.2);
    this.card('plant', PLANT.w, PLANT.h, 22, PAINT.gold, 3);
    // Paper over the four corners, so the painting looks round.
    art.add('corners', box(VIEW.w / 2 + 1, VIEW.h / 2 + 1), (pen) => {
      pen.beginPath();
      pen.rect(-VIEW.w / 2 - 1, -VIEW.h / 2 - 1, VIEW.w + 2, VIEW.h + 2);
      pen.roundRect(-VIEW.w / 2, -VIEW.h / 2, VIEW.w, VIEW.h, 14);
      pen.fillStyle = PAINT.paper;
      pen.fill('evenodd');
    });
    art.add('planted', box(10), (pen) => {
      ellipse(pen, 0, 0, 8.5, 8.5);
      finish(pen, PAINT.matcha, '#5b3a26', 1.6);
      drawPaw(pen, 0.5, '#fffdf6');
    });
    art.add('heart', box(9), (pen) => drawHeart(pen, 6.5, PAINT.heart));
    art.add('fly', box(7), (pen) => {
      pen.globalAlpha = 0.35;
      ellipse(pen, 0, 0, 6.5, 6.5);
      finish(pen, PAINT.gold, null);
      pen.globalAlpha = 1;
      ellipse(pen, 0, 0, 2.6, 2.6);
      finish(pen, '#fff6c9', null);
    });
    this.owned = this.write(17, -118, -303, '', 'left');
    this.name = this.write(16, -160, 234, '', 'left');
    this.about = this.write(11.5, -160, 255, '', 'left');
    this.cost = this.write(17, 12, 0, '');
    this.plant = scene.add.container(PLANT.x, PLANT.y, [art.image('plant'), this.coin(-24, 0, 21), this.cost]);
    this.panel.add([this.coin(-134, -303, 22), this.owned, this.name, this.about, this.plant]);
    this.offs = [
      bus.on('planted', ({ piece }) => {
        const one = this.pieces.find((standing) => standing.piece.id === piece);
        if (one) one.age = 0;
      }),
      bus.on('notYet', ({ what }) => what === 'upgrade' && (this.refused = 1)),
    ];
  }

  get piece(): GardenId {
    return this.chosen.id;
  }

  choose(id: string): void {
    this.chosen = GARDEN.find((piece) => piece.id === id) ?? this.chosen;
  }

  /** A friend in the garden was stroked. */
  cuddle(guest: string): void {
    const friend = this.friends.find((one) => one.guest === guest);
    if (friend) friend.joy = 0;
  }

  override destroy(): void {
    for (const off of this.offs) off();
    super.destroy();
  }

  protected touch(x: number, y: number): string | null {
    if (!this.built) return null;
    if (this.plant.visible && onButton(PLANT, x, y)) return 'plant';
    // The closest friend first: it covers the others.
    let near: Friend | null = null;
    for (const friend of this.friends) {
      const { image } = friend;
      const inside = image.visible && Math.abs(x - image.x) < image.displayWidth * 0.42 && y < image.y + 3 && y > image.y - image.displayHeight * 0.95;
      if (inside && (!near || friend.y > near.y)) near = friend;
    }
    if (near) return `friend-${near.guest}`;
    for (const [i, { id }] of GARDEN.entries()) if (onButton(slot(i), x, y)) return `piece-${id}`;
    return null;
  }

  protected animate(day: DaySnapshot, dt: number): void {
    if (!this.built) {
      if (!loadGarden(this.scene)) return;
      this.build(day);
    }
    this.clock += dt;
    const { clock, chosen } = this;
    for (const one of this.pieces) {
      const stands = day.garden[one.piece.id] === true;
      const offered = !stands && one.piece === chosen;
      one.image.setVisible(stands || offered).setAlpha(stands ? 1 : 0.35 + 0.12 * Math.sin(clock * feel.pulse));
      if (!stands) one.age = 1;
      one.age = Math.min(1, one.age + dt * feel.popSpeed);
      const sways = one.piece.id === 'chime' || one.piece.id === 'maple' || one.piece.id === 'lights';
      one.image.setScale(one.size * pop(one.age)).setRotation(sways ? Math.sin(clock * feel.swaySpeed + one.piece.x * TAU) * feel.sway : 0);
    }
    for (const friend of this.friends) {
      const { guest, piece, image, size, phase, heart, y } = friend;
      image.setVisible(day.garden[piece.id] === true && (day.friends[guest] ?? 0) >= TUNING.habits.friend);
      const breath = Math.sin((clock / feel.breathSeconds + phase) * TAU) * feel.breath;
      image.setScale(size * (1 - breath * 0.5), size * (1 + breath)).setRotation(Math.sin((clock / feel.rockSeconds + phase) * TAU) * feel.rock);
      friend.joy = Math.min(1, friend.joy + dt / feel.hopSeconds);
      const { joy } = friend;
      image.y = y - Math.abs(Math.sin(joy * TAU)) * (1 - joy) * feel.hop * image.displayHeight;
      heart.setVisible(joy < 1);
      if (joy < 1) heart.setPosition(image.x, y - image.displayHeight - joy * feel.heartRise).setScale(this.art.unit * pop(joy * 4)).setAlpha(Math.min(1, (1 - joy) * 3));
    }
    const full = GARDEN.every(({ id }) => day.garden[id]);
    for (const { image, x, y, phase } of this.flies) {
      const t = clock * feel.flySpeed + phase * TAU;
      image.setVisible(full).setPosition(x + Math.sin(t) * 16, y + Math.sin(t * 1.7 + phase) * 11).setAlpha(0.45 + 0.45 * Math.sin(t * 2.3));
    }
    for (const { piece, body, on, done, icon } of this.shop) {
      const has = day.garden[piece.id] === true;
      on.setVisible(piece === chosen);
      done.setVisible(has);
      icon.setAlpha(has || this.canPlant(piece.id) ? 1 : 0.5);
      this.press(body, `piece-${piece.id}`, dt);
    }
    this.tell(day, dt);
  }

  private tell({ coins, garden, friends }: DaySnapshot, dt: number): void {
    const { chosen } = this;
    const has = garden[chosen.id] === true;
    const likers = REGULARS.filter((guest) => GUESTS[guest].likes === chosen.id);
    const known = likers.filter((guest) => friends[guest] !== undefined);
    const here = known.filter((guest) => (friends[guest] ?? 0) >= TUNING.habits.friend);
    const names = (list: readonly GuestId[]) => list.map((guest) => GUESTS[guest].name).join(' and ');
    const about = known.length === 0 ? 'Somebody you will meet loves this'
      : has && here.length === known.length ? `${names(known)} ${known.length > 1 ? 'love' : 'loves'} it here`
        : here.length === known.length ? `${names(known)} would love this`
          : `${names(known)} would come, as a friend`;
    const text = `${chosen.id}|${coins}|${has}|${about}`;
    if (text !== this.written) {
      this.written = text;
      this.owned.setText(String(coins));
      this.name.setText(chosen.name);
      this.about.setText(about);
      this.cost.setText(String(feel.costs[chosen.id]));
      this.plant.setVisible(!has);
    }
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = -118 + Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;
    this.plant.setAlpha(this.canPlant(chosen.id) ? 1 : 0.5);
    this.press(this.plant, 'plant', dt);
  }

  /** Made on the first visit, when the pictures are here. */
  private build(day: DaySnapshot): void {
    this.built = true;
    const { scene, art, panel } = this;
    const left = VIEW.x - VIEW.w / 2;
    const top = VIEW.y - VIEW.h / 2;
    const painting = picture(scene, 'garden-back').setPosition(left, top);
    painting.setScale(VIEW.w / painting.width);
    for (const piece of GARDEN) {
      const image = picture(scene, piece.picture).setPosition(left + piece.x * VIEW.w, top + piece.y * VIEW.h);
      this.pieces.push({ piece, image, size: (piece.w * VIEW.w) / image.width, age: 1 });
      const likers = REGULARS.filter((guest) => GUESTS[guest].likes === piece.id);
      piece.seats.forEach(([x, y], i) => {
        const guest = likers[i];
        if (!guest) return;
        const friend = picture(scene, `${guest}-sit` as ArtName).setPosition(left + x * VIEW.w, top + y * VIEW.h);
        this.friends.push({ guest, piece, image: friend, size: (feel.catHeight * VIEW.h) / friend.height, phase: (x * 7 + y * 3) % 1, heart: art.image('heart').setVisible(false), y: friend.y, joy: 1 });
      });
    }
    // Whoever stands closer covers what is behind. A friend on a bench or a cushion sits in front of it.
    const near = (one: Standing | Friend) => ('guest' in one ? Math.max(one.image.y, top + one.piece.y * VIEW.h + 0.5) : one.image.y);
    const all = [...this.pieces, ...this.friends].sort((a, b) => near(a) - near(b)).map(({ image }) => image);
    for (let i = 0; i < feel.flies; i++) {
      const phase = (i * 0.37) % 1;
      this.flies.push({ image: art.image('fly'), x: left + VIEW.w * (0.08 + 0.84 * ((i * 0.618) % 1)), y: top + VIEW.h * (0.42 + 0.5 * phase), phase });
    }
    GARDEN.forEach((piece, i) => {
      const { x, y } = slot(i);
      const icon = picture(scene, piece.picture).setOrigin(0.5);
      icon.setScale(fit(icon, 38, 36));
      const on = art.image('slotOn');
      const done = art.image('planted').setPosition(17, -17);
      const body = scene.add.container(x, y, [art.image('slot'), on, icon, done]);
      this.shop.push({ piece, body, on, done, icon });
    });
    for (const image of [painting, ...all, ...this.friends.map(({ heart }) => heart), ...this.flies.map(({ image: fly }) => fly)]) panel.add(image);
    panel.add([art.image('corners').setPosition(VIEW.x, VIEW.y), art.image('frame').setPosition(VIEW.x, VIEW.y), ...this.shop.map(({ body }) => body)]);
    this.chosen = GARDEN.find(({ id }) => !day.garden[id]) ?? GARDEN[0]!;
  }
}

function slot(i: number): Box {
  return { x: ((i % 6) - 2.5) * SHOP.gap, y: SHOP.y + Math.floor(i / 6) * SHOP.rows, w: SHOP.gap, h: SHOP.rows };
}
