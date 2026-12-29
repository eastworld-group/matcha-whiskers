import type * as Phaser from 'phaser';
import { type ArtName, REST } from '../config/art';
import { GARDEN, type Piece } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import { inBox, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GardenId, GuestId } from '../shared/types';
import { box, drawPaw, ellipse, finish } from './ArtSheet';
import { drawHeart } from './hearts';
import { pop } from './motion';
import { CHOSEN, CHOSEN_TEXT, GARDEN_TITLE, PLANT, PURSE, SHOP, slot, VIEW } from './pageLayout';
import { PAINT } from './palette';
import { Crisp, loadGarden, type Paint, picture } from './pictures';
import { Page } from './Page';

const { garden: feel, ui } = TUNING;
const TAU = Math.PI * 2;
/** The painting by its top left corner, for `inBox`. */
const LAWN = { ...VIEW, x: VIEW.x - VIEW.w / 2, y: VIEW.y - VIEW.h / 2 };
/** How large a piece is in its slot, at most, and where its paw print goes. */
const ICON = { w: 45, h: 43, paw: 21 };
/** Where the number of coins starts, behind the coin. */
const COINS = PURSE.x + 16;

type Image = Phaser.GameObjects.Image;

interface Standing {
  readonly piece: Piece;
  readonly image: Image;
  readonly shadow: Image | null;
  /** 0 to 1 while it pops up. */
  age: number;
}

interface Friend {
  /** The twins share one piece, and one painting. */
  readonly guests: readonly GuestId[];
  readonly piece: Piece;
  readonly image: Image;
  readonly shadow: Image | null;
  readonly heart: Image;
  readonly phase: number;
  /** Where the cat is in its painting. */
  paint: Paint;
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
  /** Everything here is shown far smaller than it was painted. */
  private readonly small: Crisp;
  private built = false;
  private chosen: Piece = GARDEN[0]!;
  private clock = 0;
  private refused = 0;
  private written = '';

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly canPlant: (piece: GardenId) => boolean) {
    super(scene, 'Tea garden', GARDEN_TITLE);
    const { art } = this;
    this.small = new Crisp(scene);
    art.add('shadow', box(50, 50), (pen) => {
      ellipse(pen, 0, 0, 50, 50);
      finish(pen, '#b9d98a', null);
    });
    this.card('lawn', VIEW.w, VIEW.h, 14, '#dbefaf', 0);
    this.card('frame', VIEW.w, VIEW.h, 14, null, 3);
    this.card('slot', SHOP.size, SHOP.size, 12, '#fffdf6', 2);
    this.card('slotOn', SHOP.size, SHOP.size, 12, PAINT.foam, 3.2);
    this.card('chosen', CHOSEN.w, CHOSEN.h, 16, '#eef6d8', 2.4);
    this.card('plant', PLANT.w, PLANT.h, PLANT.h / 2, PAINT.gold, 3);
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
    this.owned = this.write(17, COINS, PURSE.y, '', 'left');
    this.name = this.write(18, CHOSEN_TEXT.x, CHOSEN.y - 21, '', 'left');
    this.about = this.write(13, CHOSEN_TEXT.x, CHOSEN.y - 2, '', 'left').setOrigin(0).setWordWrapWidth(CHOSEN_TEXT.w).setLineSpacing(3);
    this.cost = this.write(17, 12, 0, '');
    this.plant = scene.add.container(PLANT.x, PLANT.y, [art.image('plant'), this.coin(-24, 0, 21), this.cost]);
    this.panel.add([art.image('chosen').setPosition(CHOSEN.x, CHOSEN.y), this.coin(PURSE.x, PURSE.y, 22), this.owned, this.name, this.about, this.plant.setVisible(false)]);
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
    const friend = this.friends.find(({ guests }) => guests.some((one) => one === guest));
    if (friend) friend.joy = 0;
  }

  override destroy(): void {
    for (const off of this.offs) off();
    this.small.destroy();
    super.destroy();
  }

  protected touch(x: number, y: number): string | null {
    if (!this.built) return null;
    if (this.plant.visible && onButton(PLANT, x, y, this.scale)) return 'plant';
    // The closest friend first: it covers the others.
    let near: Friend | null = null;
    if (inBox(LAWN, x, y)) for (const friend of this.friends) {
      const { image, paint } = friend;
      const { displayWidth: w, displayHeight: h } = image;
      const cat = {
        x: image.x + ((paint.left + paint.right) / 2 - image.originX) * w, y: image.y + ((paint.top + paint.bottom) / 2 - image.originY) * h,
        w: (paint.right - paint.left) * w, h: (paint.bottom - paint.top) * h,
      };
      if (image.visible && onButton(cat, x, y, this.scale) && (!near || friend.piece.y > near.piece.y)) near = friend;
    }
    if (near) return `friend-${near.guests[0]}`;
    for (const { piece } of this.shop) if (onButton(slot(GARDEN.indexOf(piece)), x, y)) return `piece-${piece.id}`;
    return null;
  }

  protected animate(day: DaySnapshot, dt: number): void {
    if (!this.built) {
      if (!loadGarden(this.scene)) return;
      this.build(day);
    }
    if (this.small.paint(this.sharpness)) this.settle();
    this.clock += dt;
    const { clock, chosen } = this;
    for (const one of this.pieces) {
      const stands = day.garden[one.piece.id] === true;
      const offered = !stands && one.piece === chosen;
      one.image.setVisible(stands || offered).setAlpha(stands ? 1 : 0.35 + 0.12 * Math.sin(clock * feel.pulse));
      if (!stands) one.age = 1;
      one.age = Math.min(1, one.age + dt * feel.popSpeed);
      const sways = one.piece.id === 'chime' || one.piece.id === 'maple' || one.piece.id === 'lights';
      one.image.setScale(this.small.unit * pop(one.age)).setRotation(sways ? Math.sin(clock * feel.swaySpeed + one.piece.x * TAU) * feel.sway : 0);
      one.shadow?.setVisible(stands);
    }
    for (const friend of this.friends) {
      const { guests, piece, image, shadow, phase, heart, paint } = friend;
      const here = day.garden[piece.id] === true && guests.every((guest) => (day.friends[guest] ?? 0) >= TUNING.habits.friend);
      image.setVisible(here);
      shadow?.setVisible(here);
      friend.joy = Math.min(1, friend.joy + dt / feel.joySeconds);
      const { joy } = friend;
      // It breathes and bounces from its lowest point, so it never leaves the seat.
      const breath = Math.sin((clock / feel.breathSeconds + phase) * TAU) * feel.breath;
      const stretch = breath + Math.sin(joy * TAU * feel.bounces) * (1 - joy) * feel.bounce;
      image.setScale(this.small.unit * (1 - stretch * 0.5), this.small.unit * (1 + stretch));
      heart.setVisible(here && joy < 1);
      if (heart.visible) {
        const head = image.y - (paint.bottom - paint.top) * image.height * this.small.unit;
        heart.setPosition(image.x, head - joy * feel.heartRise).setScale(this.art.unit * pop(joy * 4)).setAlpha(Math.min(1, (1 - joy) * 3));
      }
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

  private tell({ coins, earned, screen, garden, friends }: DaySnapshot, dt: number): void {
    const { chosen } = this;
    // What an open day has brought can be spent in its evening.
    const purse = screen === 'service' ? coins - earned : coins;
    const has = garden[chosen.id] === true;
    const likers = REGULARS.filter((guest) => GUESTS[guest].likes === chosen.id);
    const known = likers.filter((guest) => friends[guest] !== undefined);
    const here = known.filter((guest) => (friends[guest] ?? 0) >= TUNING.habits.friend);
    const names = (list: readonly GuestId[]) => list.map((guest) => GUESTS[guest].name).join(' and ');
    const about = known.length === 0 ? 'Somebody you will meet loves this'
      : has && here.length === known.length ? `${names(known)} ${known.length > 1 ? 'love' : 'loves'} it here`
        : here.length === known.length ? `${names(known)} would love this`
          : `${names(known)} would come, as a friend`;
    const text = `${chosen.id}|${coins}|${purse}|${has}|${about}`;
    if (text !== this.written) {
      this.written = text;
      const cost = feel.costs[chosen.id];
      this.owned.setText(String(purse));
      this.name.setText(chosen.name);
      this.about.setText(!has && purse < cost && coins >= cost ? 'You can buy this tonight' : about);
      this.cost.setText(String(cost));
      this.plant.setVisible(!has && this.shop.some(({ piece }) => piece === chosen));
    }
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = COINS + Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;
    this.plant.setAlpha(this.canPlant(chosen.id) ? 1 : 0.5);
    this.press(this.plant, 'plant', dt);
  }

  /** Made on the first visit, when the pictures are here. */
  private build(day: DaySnapshot): void {
    this.built = true;
    const { scene, art, panel } = this;
    const left = VIEW.x - VIEW.w / 2;
    const top = VIEW.y - VIEW.h / 2;
    // A picture that would not come leaves an empty spot. Everything else still shows.
    const here = (name: ArtName) => scene.textures.exists(name);
    const painting = here('garden-back') ? picture(scene, 'garden-back').setPosition(left, top) : art.image('lawn').setPosition(VIEW.x, VIEW.y);
    if (here('garden-back')) painting.setScale(VIEW.w / painting.width);
    const pieces = GARDEN.filter(({ picture: name, friend }) => here(name) && here(friend));
    const all: Image[] = [];
    // Whoever stands closer covers what is behind.
    for (const piece of [...pieces].sort((a, b) => a.y - b.y)) {
      const width = piece.w * VIEW.w;
      const image = this.small.image(piece.picture, width);
      const shadow = piece.shadow ? art.image('shadow') : null;
      this.pieces.push({ piece, image, shadow, age: 1 });
      const { width: painted } = scene.textures.get(piece.picture).getSourceImage();
      const cat = this.small.image(piece.friend, (width * (painted + REST.left + REST.right)) / painted);
      const under = piece.grounded ? art.image('shadow') : null;
      const heart = art.image('heart').setVisible(false);
      const guests = REGULARS.filter((guest) => GUESTS[guest].likes === piece.id);
      this.friends.push({ guests, piece, image: cat, shadow: under, heart, phase: (piece.x * 7 + piece.y * 3) % 1, paint: { left: 0, right: 1, top: 0, bottom: 1, foot: 0.5, footWidth: 0 }, joy: 1 });
      all.push(...[shadow, image, under, cat].filter((one) => one !== null));
    }
    for (let i = 0; i < feel.flies; i++) {
      const phase = (i * 0.37) % 1;
      this.flies.push({ image: art.image('fly'), x: left + VIEW.w * (0.08 + 0.84 * ((i * 0.618) % 1)), y: top + VIEW.h * (0.42 + 0.5 * phase), phase });
    }
    for (const piece of pieces) {
      const { x, y } = slot(GARDEN.indexOf(piece));
      const { width, height } = scene.textures.get(piece.picture).getSourceImage();
      const icon = this.small.image(piece.picture, Math.min(ICON.w, (ICON.h * width) / height)).setOrigin(0.5);
      const on = art.image('slotOn');
      const done = art.image('planted').setPosition(ICON.paw, -ICON.paw);
      const body = scene.add.container(x, y, [art.image('slot'), on, icon, done]);
      this.shop.push({ piece, body, on, done, icon });
    }
    for (const image of [painting, ...all, ...this.friends.map(({ heart }) => heart), ...this.flies.map(({ image: fly }) => fly)]) panel.add(image);
    panel.add([art.image('corners').setPosition(VIEW.x, VIEW.y), art.image('frame').setPosition(VIEW.x, VIEW.y), ...this.shop.map(({ body }) => body)]);
    this.chosen = pieces.find(({ id }) => !day.garden[id]) ?? pieces[0] ?? GARDEN[0]!;
  }

  /** Puts everything in its place, once the pictures have their size. */
  private settle(): void {
    const { small } = this;
    const { wide, flat } = feel.shadow;
    const lay = (shadow: Image | null, x: number, y: number, width: number) =>
      shadow?.setPosition(x, y).setScale((this.art.unit * width * wide) / 100, (this.art.unit * width * flat) / 100);
    for (const { piece, image, shadow } of this.pieces) {
      const x = VIEW.x + (piece.x - 0.5) * VIEW.w;
      const y = VIEW.y + (piece.y - 0.5) * VIEW.h;
      image.setPosition(x, y);
      const own = small.measure(image);
      const width = piece.w * VIEW.w;
      lay(shadow, x + (own.foot - 0.5) * width, y - width * 0.02, own.footWidth * width);
    }
    for (const friend of this.friends) {
      const { piece, image, shadow } = friend;
      const paint = (friend.paint = small.measure(image));
      const width = image.width * small.unit;
      const height = image.height * small.unit;
      // The margin of its painting is known, so it lands exactly on its piece. It hangs on its own lowest point.
      const source = this.scene.textures.get(piece.friend).getSourceImage();
      const left = VIEW.x + (piece.x - piece.w / 2 - 0.5) * VIEW.w - (REST.left / source.width) * width;
      const own = this.scene.textures.get(piece.picture).getSourceImage();
      const top = VIEW.y + (piece.y - 0.5) * VIEW.h - ((REST.top + own.height) / source.height) * height;
      const middle = (paint.left + paint.right) / 2;
      image.setOrigin(middle, paint.bottom).setPosition(left + middle * width, top + paint.bottom * height);
      lay(shadow, left + paint.foot * width, image.y - 1, paint.footWidth * width);
    }
  }
}
