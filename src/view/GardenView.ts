import type * as Phaser from 'phaser';
import { type ArtName, REST } from '../config/art';
import { GARDEN, HOUSE, type HousePiece, type Piece } from '../config/garden';
import { type Box, inBox, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GardenId, HouseId } from '../shared/types';
import { box, drawPaw, ellipse, finish } from './ArtSheet';
import { drawHeart } from './hearts';
import { CALM, pop } from './motion';
import { CARD_PURSE, CHOSEN, CHOSEN_TEXT, GARDEN_TABS, GARDEN_TITLE, houseOpen, lovedBy, PLANT, PURSE, SHOP, sitting, slot, UNDER_PURSE, VIEW } from './pageLayout';
import { PAINT } from './palette';
import { rigPaint, swap, Crisp, loadGarden, type Paint, picture } from './pictures';
import { Page } from './Page';

const paints = [0x70b47d, 0x5e90c2, 0xdd7d90].map((colour,i) => ({
  x: VIEW.x + 34 + (i - 1) * 62, y: -124, w: 56, h: 54, colour,
}));
const { garden: feel, ui } = TUNING;
const TAU = Math.PI * 2;
/** The painting by its top left corner, for `inBox`. */
const LAWN = { ...VIEW, x: VIEW.x - VIEW.w / 2, y: VIEW.y - VIEW.h / 2 };
/** How large a piece is in its slot, at most, and where its paw print goes. */
const ICON = { w: 45, h: 43, paw: 21 };
/** Two small things far apart in one painting: in the shop only the right one is shown. From where, as a share of the painting. */
const RIGHT_ONE: Readonly<Partial<Record<Choice['id'], number>>> = { porch: 0.68, eaves: 0.8 };
/** Painting order, from the far side of the roof to the cushions on the porch. */
const BEHIND: readonly HouseId[] = ['sign', 'hearth', 'cherry', 'noren', 'eaves', 'counter', 'porch'];
type Image = Phaser.GameObjects.Image;
type Container = Phaser.GameObjects.Container;
type Choice = Piece | HousePiece;

interface Standing {
  readonly piece: Choice;
  readonly image: Image;
  readonly shadow: Image | null;
  /** 0 to 1 while it pops up. */
  age: number;
}

interface Friend {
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
  private readonly swatches = this.scene.add.graphics().setVisible(false);
  private colour = -1;
  private previewRig?: Image;
  private readonly pieces: Standing[] = [];
  private readonly friends: Friend[] = [];
  private readonly flies: { readonly image: Image; readonly x: number; readonly y: number; readonly phase: number }[] = [];
  private readonly shop: { piece: Choice; at: Box; button: string; body: Container; on: Image; done: Image; icon: Image }[] = [];
  private readonly tabs: { at: typeof GARDEN_TABS[number]; button: string; body: Container; on: Image }[];
  private readonly purse: Container;
  private readonly lamps: Image[] = [];
  private readonly petals: Image[] = [];
  private smoke?: Image;
  private readonly owned: Phaser.GameObjects.Text;
  private readonly name: Phaser.GameObjects.Text;
  private readonly about: Phaser.GameObjects.Text;
  private readonly tonight: Phaser.GameObjects.Text;
  private readonly plant: Phaser.GameObjects.Container;
  private readonly buy: Phaser.GameObjects.Text;
  private readonly priceCoin: Image;
  private readonly cost: Phaser.GameObjects.Text;
  private readonly offs: (() => void)[];
  /** Everything here is shown far smaller than it was painted. */
  private readonly small: Crisp;
  private built = false;
  private chosen: Choice = GARDEN[0]!;
  private clock = 0;
  private refused = 0;
  private changed = true;
  private unlocked = false;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly canPlant: (piece: GardenId, tonight?: boolean) => boolean) {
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
    this.card('tab', GARDEN_TABS[0].w, 38, 14, PAINT.creamShade, 0);
    this.card('tabOn', GARDEN_TABS[0].w, 38, 14, PAINT.foam, 2.6);
    this.tabs = GARDEN_TABS.map((at) => {
      const on = art.image('tabOn');
      const body = scene.add.container(at.x, at.y, [art.image('tab'), on, this.write(16, 0, 0, at.name)]).setVisible(false);
      this.panel.add(body);
      return { at, button: `piece-${at.id}`, body, on };
    });
    art.add('glow', box(feel.lamps.radius), (pen) => {
      const { radius } = feel.lamps;
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
      light.addColorStop(0, '#fff7ad');
      light.addColorStop(1, 'rgba(255,204,96,0)');
      pen.fillStyle = light;
      pen.fillRect(-radius, -radius, radius * 2, radius * 2);
    });
    art.add('petal', box(3), (pen) => {
      ellipse(pen, 0, 0, 1.4, 2.4);
      finish(pen, '#ff9eb2', null);
    });
    this.owned = this.write(17, 16, 0, '', 'left');
    this.purse = scene.add.container(PURSE.x, PURSE.y, [this.coin(0, 0, 22), this.owned]);
    this.name = this.write(18, CHOSEN_TEXT.x, CHOSEN.y - 21, '', 'left');
    this.about = this.write(13, CHOSEN_TEXT.x, CHOSEN.y - 2, '', 'left').setOrigin(0).setWordWrapWidth(CHOSEN_TEXT.w).setLineSpacing(3);
    this.tonight = this.write(13, CHOSEN_TEXT.x, CHOSEN.y + 48, 'You can buy this tonight', 'left').setVisible(false);
    this.buy = this.write(16, 0, -10, 'Buy');
    this.cost = this.write(17, 12, 10, '');
    this.priceCoin = this.coin(-24, 10, 19);
    this.plant = scene.add.container(PLANT.x, PLANT.y, [art.image('plant'), this.buy, this.priceCoin, this.cost]);
    this.panel.add([art.image('chosen').setPosition(CHOSEN.x, CHOSEN.y), this.purse, this.name, this.about, this.tonight, this.plant.setVisible(false)]);
    this.offs = [
      bus.on('planted', ({ piece }) => {
        const one = this.pieces.find((standing) => standing.piece.id === piece);
        if (one) one.age = 0;
        this.changed = true;
      }),
      bus.on('notYet', ({ what }) => what === 'upgrade' && (this.refused = 1)),
    ];
  }

  get piece(): GardenId {
    return this.chosen.id;
  }

  override show(): void {
    super.show();
    this.changed = true;
  }

  choose(id: string): void {
    // The tabs travel by the same route as the other piece buttons.
    if (id === 'garden' || id === 'house') {
      if (!this.unlocked || (id === 'house') === ('about' in this.chosen)) return;
      const leaf = this.shop.filter(({ piece }) => ('about' in piece) === (id === 'house'));
      this.chosen = (leaf.find(({ done }) => !done.visible) ?? leaf[0])?.piece ?? this.chosen;
    } else {
      this.chosen = this.shop.find(({ piece, body }) => body.visible && piece.id === id)?.piece ?? this.chosen;
    }
    this.changed = true;
  }

  /** A friend in the garden was stroked. */
  cuddle(guest: string): void {
    const friend = this.friends.find(({ piece }) => piece.sits.some((one) => one === guest));
    if (friend) friend.joy = 0;
  }

  override destroy(): void {
    for (const off of this.offs) off();
    this.small.destroy();
    super.destroy();
  }

  protected touch(x: number, y: number): string | null {
    if (!this.built) return null;
    if (this.swatches.visible) {
      const i = paints.findIndex(at => onButton(at,x,y,this.scale));
      if (i >= 0) return `paint-${i}`;
    }
    for (const { body, at, button } of this.tabs) if (body.visible && onButton(at, x, y, this.scale)) return button;
    if (this.plant.visible && onButton(this.unlocked ? UNDER_PURSE : PLANT, x, y, this.scale)) return 'plant';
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
    if (near) return `friend-${near.piece.sits[0]}`;
    for (const { body, at, button } of this.shop) if (body.visible && onButton(at, x, y)) return button;
    return null;
  }

  protected animate(day: DaySnapshot, dt: number): void {
    if (!this.built) {
      if (!loadGarden(this.scene)) return;
      this.build(day);
    }
    this.swatches.setVisible(day.painted);
    if (day.painted && this.colour !== day.paint) {
      this.colour = day.paint;
      const g = this.swatches.clear();
      if (!this.previewRig) {
        this.previewRig = picture(this.scene, 'rig-new').setPosition(VIEW.x - 92, -101);
        this.panel.add([g, this.previewRig]);
      }
      swap(this.previewRig, rigPaint(day, 'rig-8')).setScale(65 / this.previewRig.width);
      g.fillStyle(0xfff7de).fillRoundedRect(VIEW.x - 130,-151,260,54,25);
      paints.forEach(({x,y,colour},i) => {
        g.fillStyle(colour).fillCircle(x,y,20).lineStyle(2,0x553724).strokeCircle(x,y,20);
        if (i === day.paint) g.lineStyle(4,0xffffff).lineBetween(x-10,y,x-2,y+8).lineBetween(x-2,y+8,x+11,y-9);
      });
    }
    if (this.small.paint(this.sharpness)) this.settle();
    if (this.changed) this.tell(day);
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
      if ('about' in one.piece) this.warm(one, stands && one.age === 1 && !CALM);
    }
    for (const friend of this.friends) {
      const { image, phase, heart, paint } = friend;
      if (!image.visible) continue;
      friend.joy = Math.min(1, friend.joy + dt / feel.joySeconds);
      const { joy } = friend;
      // It breathes and bounces from its lowest point, so it never leaves the seat.
      const breath = Math.sin((clock / feel.breathSeconds + phase) * TAU) * feel.breath;
      const stretch = breath + Math.sin(joy * TAU * feel.bounces) * (1 - joy) * feel.bounce;
      image.setScale(this.small.unit * (1 - stretch * 0.5), this.small.unit * (1 + stretch));
      heart.setVisible(joy < 1);
      if (heart.visible) {
        const head = image.y - (paint.bottom - paint.top) * image.height * this.small.unit;
        heart.setPosition(image.x, head - joy * feel.heartRise).setScale(this.art.unit * pop(joy * 4)).setAlpha(Math.min(1, (1 - joy) * 3));
      }
    }
    for (const { image, x, y, phase } of this.flies) {
      if (!image.visible) continue;
      const t = clock * feel.flySpeed + phase * TAU;
      image.setPosition(x + Math.sin(t) * 16, y + Math.sin(t * 1.7 + phase) * 11).setAlpha(0.45 + 0.45 * Math.sin(t * 2.3));
    }
    for (const { body, button } of this.shop) if (body.visible) this.press(body, button, dt);
    for (const { body, button } of this.tabs) if (body.visible) this.press(body, button, dt);
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = 16 + Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;
    this.press(this.plant, 'plant', dt);
  }

  /** The painting already includes a white curl. Move just that part, keeping the chimney still. */
  private warm({ piece, image }: Standing, moving: boolean): void {
    const { clock, smoke } = this;
    if (piece.id === 'hearth' && smoke) {
      const { seconds, turn, stretch } = feel.smoke;
      const phase = clock * TAU / seconds;
      const scale = image.scaleX;
      smoke.setVisible(image.visible).setAlpha(image.alpha).setY(image.y - (1 - smoke.originY) * image.height * scale);
      smoke.setRotation(moving ? turn * Math.sin(phase) : 0).setScale(scale, scale * (moving ? 1 + stretch * Math.cos(phase) : 1));
    }
    if (piece.id === 'noren' && moving) image.setRotation(feel.curtain.turn * Math.sin(clock * TAU / feel.curtain.seconds));
    if (piece.id === 'eaves') {
      const { glow, seconds } = feel.lamps;
      const light = moving ? Math.sin(clock * TAU / seconds) : 0;
      this.lamps[0]!.setVisible(moving).setAlpha(glow * (1 + light) / 2);
      this.lamps[1]!.setVisible(moving).setAlpha(glow * (1 - light) / 2);
    }
    if (piece.id !== 'cherry') return;
    const { seconds, fall, drift, flutter, alpha } = feel.petals;
    const width = piece.w * VIEW.w;
    for (let i = 0; i < this.petals.length; i++) {
      const petal = this.petals[i]!.setVisible(moving);
      if (!moving) continue;
      const t = (clock / seconds + i / this.petals.length) % 1;
      const turn = t * TAU * flutter + i;
      const x = image.x + Math.sin(i * 2) * (width / 2 - drift) + drift * Math.sin(turn);
      petal.setPosition(x, image.y - image.displayHeight / 2 + fall * t).setRotation(turn).setAlpha(alpha * Math.sin(Math.PI * t));
    }
  }

  /** The choice, purse and visitors can only change on opening the page, choosing or buying. */
  private tell(day: DaySnapshot): void {
    this.changed = false;
    const { coins, earned, screen, garden, friends } = day;
    const unlocked = houseOpen(day.record);
    const full = GARDEN.every(({ id }) => garden[id]);
    for (const { image } of this.flies) image.setVisible(full);
    for (const { piece, image, shadow, heart } of this.friends) {
      const here = sitting(piece, day);
      image.setVisible(here);
      shadow?.setVisible(here);
      if (!here) heart.setVisible(false);
    }
    if (unlocked && !this.unlocked && full) {
      this.chosen = this.shop.find(({ piece }) => 'about' in piece && !garden[piece.id])?.piece ?? this.chosen;
    }
    this.unlocked = unlocked;
    const { chosen } = this;
    const house = 'about' in chosen;
    this.heading.setVisible(!unlocked);
    for (const { at, body, on } of this.tabs) {
      body.setVisible(unlocked);
      on.setVisible(house === (at.id === 'house'));
    }
    for (const { piece, body, on, done, icon } of this.shop) {
      const has = garden[piece.id] === true;
      body.setVisible(('about' in piece) === house);
      on.setVisible(piece === chosen);
      done.setVisible(has);
      const open = !('about' in piece) || houseOpen(day.record, piece.from);
      icon.setAlpha(has || (open && this.canPlant(piece.id)) ? 1 : 0.5);
    }
    const purse = screen === 'service' ? coins - earned : coins;
    const has = garden[chosen.id] === true;
    const cost = feel.costs[chosen.id];
    const at = unlocked ? CARD_PURSE : PURSE;
    this.purse.setPosition(at.x, at.y);
    this.owned.setText(String(purse));
    this.owned.setScale(Math.min(1, (unlocked ? 74 : 60) / this.owned.width));
    this.name.setText(chosen.name);
    this.about.setText(house ? chosen.about : lovedBy(chosen, friends));
    const waits = !has && house && !houseOpen(day.record, chosen.from);
    this.tonight.setVisible(!has && !waits && screen === 'service' && !this.canPlant(chosen.id) && this.canPlant(chosen.id, true));
    this.buy.setVisible(!waits);
    this.priceCoin.setVisible(!waits);
    this.cost.setPosition(waits ? 0 : 12, waits ? 0 : 10).setText(waits ? `Day ${chosen.from}` : String(cost));
    this.plant.setY(unlocked ? UNDER_PURSE.y : PLANT.y);
    this.plant.setVisible(!has && this.shop.some(({ piece }) => piece === chosen)).setAlpha(!waits && this.canPlant(chosen.id) ? 1 : 0.5);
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
    for (const id of BEHIND) {
      const piece = HOUSE.find((one) => one.id === id)!;
      if (!here(piece.picture)) continue;
      const width = piece.w * VIEW.w;
      const image = this.small.image(piece.picture, width);
      this.pieces.push({ piece, image, shadow: null, age: 1 });
      if (id === 'hearth') {
        this.smoke = this.small.image(piece.picture, width);
        all.push(this.smoke);
      }
      all.push(image);
      if (id === 'eaves') {
        // The two paper shades are 75 pixels in from either edge of the 816-wide painting.
        for (const side of [-1, 1]) this.lamps.push(art.image('glow').setPosition(
          left + piece.x * VIEW.w + side * width * (0.5 - 75 / 816), top + piece.y * VIEW.h - width * 156 / 816));
        all.push(...this.lamps);
      }
      if (id === 'cherry') {
        for (let i = 0; i < feel.petals.count; i++) this.petals.push(art.image('petal'));
        all.push(...this.petals);
      }
    }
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
      this.friends.push({ piece, image: cat, shadow: under, heart, phase: (piece.x * 7 + piece.y * 3) % 1, paint: { left: 0, right: 1, top: 0, bottom: 1, foot: 0.5, footWidth: 0 }, joy: 1 });
      all.push(...[shadow, image, under, cat].filter((one) => one !== null));
    }
    for (let i = 0; i < feel.flies; i++) {
      const phase = (i * 0.37) % 1;
      this.flies.push({ image: art.image('fly'), x: left + VIEW.w * (0.08 + 0.84 * ((i * 0.618) % 1)), y: top + VIEW.h * (0.42 + 0.5 * phase), phase });
    }
    for (const piece of [...pieces, ...HOUSE]) {
      if (!here(piece.picture)) continue;
      const at = 'about' in piece ? slot(HOUSE.indexOf(piece), HOUSE.length) : slot(GARDEN.indexOf(piece));
      const { x, y } = at;
      const { width, height } = scene.textures.get(piece.picture).getSourceImage();
      const from = RIGHT_ONE[piece.id] ?? 0;
      const icon = this.small.image(piece.picture, Math.min(ICON.w / (1 - from), (ICON.h * width) / height)).setOrigin((1 + from) / 2, 0.5);
      const on = art.image('slotOn');
      const done = art.image('planted').setPosition(ICON.paw, -ICON.paw);
      const body = scene.add.container(x, y, [art.image('slot'), on, icon, done]);
      this.shop.push({ piece, at, button: `piece-${piece.id}`, body, on, done, icon });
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
      if (piece.id === 'hearth' && this.smoke) {
        const cut = Math.round(image.height * 168 / 414);
        this.smoke.setCrop(0, 0, image.width, cut).setOrigin(0.5, cut / image.height).setX(x);
        image.setCrop(0, cut, image.width, image.height - cut);
      }
      if (piece.id === 'noren') image.setOrigin(0.5, 0).setY(y - image.displayHeight);
      if (!shadow) continue;
      const own = small.measure(image);
      const width = piece.w * VIEW.w;
      lay(shadow, x + (own.foot - 0.5) * width, y - width * 0.02, own.footWidth * width);
    }
    for (const { piece, icon } of this.shop) {
      const from = RIGHT_ONE[piece.id];
      if (from) icon.setCrop(icon.width * from, 0, icon.width * (1 - from), icon.height);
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
