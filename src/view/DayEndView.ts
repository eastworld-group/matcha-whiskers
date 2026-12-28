import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { CHAPTERS, type DayPlan, type Extra, EXTRAS, FEATS, type Part, PARTS, PLACES, RIGS } from '../config/content';
import { type Box, type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, UpgradeId } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, type Pen } from './ArtSheet';
import { drawHeart } from './hearts';
import { follow, pop, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { fit, picture, scaleFor, swap } from './pictures';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;

/** The panel is laid out once in these units and scaled to fit any screen. */
const PANEL = { w: 354, h: 652 };
const SEALS = { y: -228, gap: 108 };
const TRUCK = { y: 14, w: 232, h: 150 };
/** Five days stand at the full gap. A longer chapter moves closer together. */
const DAYS_ROW = { y: 43, gap: 44, width: 190, beads: 6 };
/** Turns the road to the chapter before or after. */
/** Where the names of the other chapters start, from the middle of the panel. */
const EDGE = 167;
const FLIP = { x: 138, w: 62, h: 44 };
const PART: Box = { x: 0, y: 108, w: 326, h: 66 };
const EXTRA = { w: 159, h: 56, x: 83.5, top: 173, gap: 60 };
const AGAIN: Box = { x: -112, y: 290, w: 102, h: 48 };
const DRIVE: Box = { x: 55, y: 290, w: 216, h: 48 };

/** Round buttons beside the truck. */
const PAGES = [{ id: 'book', x: -139, icon: 'postie-happy' }, { id: 'garden', x: 139, icon: 'lantern' }] as const;
const PAGE_Y = -104;
const HEARTS = { x: 6, y: -164 };

export type EveningButton = 'page-book' | 'page-garden' | 'again' | 'drive' | `buy-${UpgradeId}` | `visit-${number}` | 'flip--1' | 'flip-1';

type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

interface Card {
  readonly place: Box;
  readonly body: Phaser.GameObjects.Container;
  readonly price: Phaser.GameObjects.Container;
  readonly cost: Text;
  readonly dots: readonly Image[];
  readonly done: Text;
  level: number;
  hop: number;
}

/** The evening: what the day brought, the next part for the truck, and the road ahead. */
export class DayEndView implements DayView {
  private readonly art: ArtSheet;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly texts: Text[] = [];
  private readonly title: Text;
  private readonly seals: { readonly on: Image; readonly gold: Image; readonly text: Text; age: number }[] = [];
  private readonly hearts: Phaser.GameObjects.Container;
  private readonly heartCount: Text;
  private readonly pages: { readonly id: 'book' | 'garden'; readonly body: Phaser.GameObjects.Container; readonly news: Image }[] = [];
  private readonly earned: Text;
  private readonly owned: Text;
  private readonly goodnight: Text;
  private readonly truck: Image;
  private readonly crew: readonly { readonly id: 'soba' | 'sumi'; readonly cat: Image }[];
  private readonly beads: { day: number; x: number; readonly off: Image; readonly on: Image; readonly here: Image; readonly number: Text }[] = [];
  private readonly road: { readonly name: Text; readonly back: Text; readonly on: Text };
  /** The chapter whose days are on the road, and the day of this evening. */
  private chapter = 0;
  private gap = DAYS_ROW.gap;
  private today = 0;
  private readonly part: Card & { readonly icon: Image; readonly name: Text; readonly effect: Text };
  private readonly extras: (Card & { readonly extra: Extra })[] = [];
  private readonly again: Phaser.GameObjects.Container;
  private readonly drive: Phaser.GameObjects.Container;
  private readonly driveText: Text;
  private readonly offs: (() => void)[];
  private scale = 1;
  private centreX = 0;
  private centreY = 0;
  private shown = 0;
  private open = false;
  private won: readonly boolean[] = [];
  private held: string | null = null;
  private refused = 0;
  private truckHop = 0;
  private rig: ArtName | null = null;
  private wroteOwned = -1;
  private clock = 0;
  private partId: string | null = '';
  private leaving = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    bus: EventBus<GameEvents>,
    private readonly days: readonly DayPlan[],
    private readonly canBuy: (upgrade: UpgradeId) => boolean,
    private readonly canVisit: (day: number) => boolean,
    private readonly wasGold: (day: number) => boolean,
  ) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd).setVisible(false);
    const parts: Phaser.GameObjects.GameObject[] = [art.image('panel')];
    this.title = this.write(20, 0, -298, '');
    this.goodnight = this.write(11.5, 0, -270, '').setWordWrapWidth(PANEL.w - 24);
    parts.push(this.title, this.goodnight);
    ['Everyone happy', 'Fine foam', ''].forEach((text, i) => {
      const x = (i - 1) * SEALS.gap;
      const on = art.image('seal').setPosition(x, SEALS.y);
      const gold = art.image('sealGold').setPosition(x, SEALS.y);
      const words = this.write(11.5, x, SEALS.y + 24, text).setOrigin(0.5, 0).setWordWrapWidth(SEALS.gap - 6);
      this.seals.push({ on, gold, text: words, age: 0 });
      parts.push(art.image('sealOff').setPosition(x, SEALS.y), on, gold, words);
    });
    const coin = picture(scene, 'coin').setPosition(-150, -164);
    this.owned = this.write(20, -134, -164, '', 'left');
    this.earned = this.write(14, 156, -164, '', 'left').setOrigin(1, 0.5);
    parts.push(coin.setScale(scaleFor(coin, 26)), this.owned, this.earned);

    this.heartCount = this.write(15, 14, 0, '', 'left');
    this.hearts = scene.add.container(HEARTS.x - 14, HEARTS.y, [art.image('heart'), this.heartCount]);
    parts.push(this.hearts);
    for (const { id, x, icon } of PAGES) {
      const drawn = picture(scene, icon).setOrigin(0.5);
      drawn.setScale(fit(drawn, 34, 34)).setPosition(0, -1);
      const news = art.image('news').setPosition(17, -17);
      const body = scene.add.container(x, PAGE_Y, [art.image('page'), drawn, news, this.write(12, 0, 34, id === 'book' ? 'Guests' : 'Garden')]);
      this.pages.push({ id, body, news });
      parts.push(body);
    }

    this.crew = (['soba', 'sumi'] as const).map((id, i) => {
      const cat = picture(scene, `${id}-happy`).setPosition(i ? 138 : -138, TRUCK.y);
      return { id, cat: cat.setScale(scaleFor(cat, 58)) };
    });
    this.truck = picture(scene, 'rig-1').setPosition(0, TRUCK.y);
    parts.push(art.image('ground').setPosition(0, TRUCK.y - 2), ...this.crew.map(({ cat }) => cat), this.truck);
    this.road = { name: this.write(11, 0, DAYS_ROW.y + 21, ''), back: this.write(12, -EDGE, DAYS_ROW.y, '', 'left'), on: this.write(12, EDGE, DAYS_ROW.y, '').setOrigin(1, 0.5) };
    parts.push(...this.makeRoad(), this.road.name, this.road.back, this.road.on);

    this.part = this.makePart();
    for (const [i, extra] of EXTRAS.entries()) this.extras.push(this.makeExtra(extra, i));
    parts.push(this.part.body, ...this.extras.map(({ body }) => body));
    this.again = scene.add.container(AGAIN.x, AGAIN.y, [art.image('again'), this.write(15, 0, 0, 'Again')]);
    this.driveText = this.write(18, 0, 0, '');
    this.drive = scene.add.container(DRIVE.x, DRIVE.y, [art.image('drive'), this.driveText]);
    parts.push(this.again, this.drive);
    this.panel = scene.add.container(0, 0, parts).setDepth(DEPTH.dayEnd + 1).setVisible(false);

    this.offs = [
      bus.on('upgraded', ({ upgrade }) => {
        const card = this.extras.find(({ extra }) => extra.id === upgrade) ?? this.part;
        card.hop = 1;
        if (card === this.part) this.truckHop = 1;
      }),
      bus.on('notYet', ({ what }) => {
        if (what !== 'upgrade') return;
        this.refused = 1;
        // The coins may be there, but they are kept for the part that tomorrow needs. It hops: this one first.
        if (this.partId && this.held === null) this.part.hop = 1;
      }),
    ];
  }

  /** Lies over the truck, even if it is just fading out. */
  get visible(): boolean {
    return this.shown > 0;
  }

  layout({ width, height, stage, density, mute, safe }: Layout): void {
    const top = mute.y + mute.h / 2 + 2;
    const room = height - safe.bottom - 8 - top;
    this.scale = Math.min((stage.w - 16) / PANEL.w, room / PANEL.h, 1.35);
    this.centreX = stage.x + stage.w / 2;
    this.centreY = top + room / 2;
    this.art.paint(this.scale * density);
    sharpen(this.texts, density * this.scale);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.78).fillRect(0, 0, width, height);
  }

  buttonAt(x: number, y: number): EveningButton | null {
    if (!this.open || this.shown < 1) return null;
    const px = (x - this.centreX) / this.scale;
    const py = (y - this.centreY) / this.scale;
    if (onButton(AGAIN, px, py, this.scale)) return 'again';
    if (this.drive.visible && onButton(DRIVE, px, py, this.scale)) return 'drive';
    for (const { id, body } of this.pages) if (body.visible && onButton({ x: body.x, y: PAGE_Y + 6, w: 60, h: 70 }, px, py)) return `page-${id}`;
    if (this.partId && onButton(PART, px, py)) return `buy-${this.partId as UpgradeId}`;
    for (const { place, extra } of this.extras) if (onButton(place, px, py)) return `buy-${extra.id}`;
    if (this.hasChapter(this.chapter - 1) && onButton({ ...FLIP, x: -FLIP.x, y: DAYS_ROW.y }, px, py)) return 'flip--1';
    if (this.hasChapter(this.chapter + 1) && onButton({ ...FLIP, y: DAYS_ROW.y }, px, py)) return 'flip-1';
    const { gap } = this;
    for (const { x: at, day } of this.beads) {
      if (day > 0 && this.canVisit(day) && Math.abs(px - at) <= gap / 2 && Math.abs(py - DAYS_ROW.y) <= 24) return `visit-${day}`;
    }
    return null;
  }

  /** Shows the days of another chapter. */
  flip(by: number): void {
    if (this.hasChapter(this.chapter + by)) this.showRoad(this.chapter + by);
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const opened = !this.open && day.screen === 'dayEnd';
    if (this.open && day.screen !== 'dayEnd') this.leaving = 0;
    this.open = day.screen === 'dayEnd';
    if (opened) {
      this.won = wonSeals(day);
      this.welcome(day);
    }
    this.shown = this.open ? Math.min(1, this.shown + dt * ui.panelIn) : Math.max(0, this.shown - dt * ui.panelOut);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    if (this.shown === 0) return;
    this.panel.setPosition(this.centreX, this.centreY + (1 - smooth(this.shown)) * ui.panelRise).setScale(this.scale).setAlpha(this.shown);
    this.showTruck(day, dt);
    // While leaving, keep showing the evening that was.
    if (!this.open) return;

    const { won } = this;
    const golden = day.gold;
    this.seals.forEach((seal, i) => {
      seal.age = this.shown < 1 ? -i * ui.sealGap : Math.min(1, seal.age + dt * ui.sealSpeed);
      const t = won[i] ? seal.age : 0;
      const all = golden && this.seals.every(({ age }) => age >= 1);
      seal.on.setVisible(t > 0 && !all).setScale(this.art.unit * (t > 0 ? pop(t) : 1));
      seal.gold.setVisible(all).setScale(this.art.unit * (1 + 0.04 * Math.sin(this.clock * ui.goldPulse + i)));
    });
    this.clock += dt;
    for (const { id, body, news } of this.pages) {
      body.setVisible(id === 'book' || day.gardenOpen);
      news.setVisible(day.news[id]).setScale(this.art.unit * (1 + 0.12 * Math.sin(this.clock * ui.glowPulse)));
      body.setScale(follow(body.scaleX, this.held === `page-${id}` ? 1 - ui.pressDepth : 1, ui.pressLag, dt));
    }
    if (day.coins !== this.wroteOwned) this.owned.setText(String((this.wroteOwned = day.coins)));
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = -134 + Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;

    this.showPart(day, dt);
    for (const card of this.extras) this.showCard(card, day.upgrades[card.extra.id], card.extra.id, dt);
    this.drive.setVisible(this.days.some((plan) => plan.day === day.day + 1)).setAlpha(day.nextDay ? 1 : 0.45);
    const press = (button: Phaser.GameObjects.Container, name: string) =>
      button.setScale(follow(button.scaleX, this.held === name ? 1 - ui.pressDepth : 1, ui.pressLag, dt));
    press(this.again, 'again');
    press(this.drive, 'drive');
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.shade.destroy();
    this.panel.destroy();
    this.art.destroy();
  }

  /** Nothing from the evening before may still be moving. */
  private welcome({ day, earned, goal, foam, hearts }: DaySnapshot): void {
    this.refused = this.truckHop = 0;
    for (const card of [this.part, ...this.extras]) card.hop = 0;
    for (const seal of this.seals) seal.age = 0;
    const plan = this.days.find((one) => one.day === day);
    this.title.setText(`Day ${day} · ${plan?.title ?? ''}`);
    this.goodnight.setText(plan?.goodnight ?? '');
    this.earned.setText(earned > 0 ? `+${earned} today` : '');
    const tally = (one: { readonly have: number; readonly count: number }) => `${Math.min(one.have, one.count)}/${one.count}`;
    this.seals[1]!.text.setText(`Fine foam ${tally(foam)}`);
    this.seals[2]!.text.setText(`${FEATS[goal.feat].text} ${tally(goal)}`);
    this.heartCount.setText(tally(hearts));
    const next = this.days.find((one) => one.day === day + 1);
    this.driveText.setText(next && next.stop !== plan?.stop ? `Drive to ${PLACES[next.stop]}` : 'Next day');
    this.today = day;
    this.showRoad(Math.max(0, CHAPTERS.findIndex(({ stops }) => !!plan && stops.includes(plan.stop))));
  }

  private showTruck({ upgrades }: DaySnapshot, dt: number): void {
    let rig = RIGS[0]!.picture;
    for (const { part, picture: next } of RIGS) if (part && upgrades[part] > 0) rig = next;
    if (rig !== this.rig) swap(this.truck, (this.rig = rig));
    for (const { id, cat } of this.crew) cat.setVisible(upgrades[id] > 0);
    this.truckHop = Math.max(0, this.truckHop - dt * ui.hopSpeed);
    // On the way to the next day the truck drives off the page.
    this.leaving = this.open ? 0 : this.leaving + dt;
    const size = fit(this.truck, TRUCK.w, TRUCK.h);
    const hop = Math.sin(this.truckHop * Math.PI);
    this.truck.setPosition(-this.leaving * this.leaving * ui.driveOff, TRUCK.y).setScale(size * (1 + hop * 0.08), size * (1 + hop * 0.14));
  }

  private showPart(day: DaySnapshot, dt: number): void {
    const { part } = this;
    if (day.nextPart !== this.partId && part.hop < 0.4) {
      this.partId = day.nextPart;
      const next: Part | undefined = PARTS.find(({ id }) => id === day.nextPart);
      part.price.setVisible(!!next);
      part.icon.setVisible(!!next);
      if (next) {
        swap(part.icon, next.icon).setOrigin(0.5).setScale(fit(part.icon, 54, 54));
        part.cost.setText(String(TUNING.upgrades[next.id].costs[0]));
      }
      part.name.setText(next?.name ?? 'The truck is ready!');
      part.effect.setText(next?.effect ?? 'The road goes on soon');
    }
    if (this.partId) part.price.setAlpha(this.canBuy(this.partId as UpgradeId) ? 1 : ui.notYetAlpha);
    this.bounce(part, this.partId ?? '', dt);
  }

  private showCard(card: Card, level: number, id: UpgradeId, dt: number): void {
    if (level !== card.level) {
      card.level = level;
      const next = TUNING.upgrades[id].costs[level];
      card.cost.setText(next === undefined ? '' : String(next));
      card.price.setVisible(next !== undefined);
      card.done.setVisible(next === undefined);
      card.dots.forEach((image, i) => image.setVisible(i < level));
    }
    card.price.setAlpha(this.canBuy(id) ? 1 : ui.notYetAlpha);
    this.bounce(card, id, dt);
  }

  private bounce(card: Card, id: string, dt: number): void {
    card.hop = Math.max(0, card.hop - dt * ui.hopSpeed);
    const squeeze = this.held === `buy-${id}` ? 1 - ui.pressDepth / 2 : 1;
    card.body.setScale(squeeze * (1 + ui.cardHop * Math.sin(card.hop * Math.PI)));
  }

  /** Every day of a chapter is a bead on the road. Played ones can be visited again. */
  private makeRoad(): Phaser.GameObjects.GameObject[] {
    const { art } = this;
    const { y, beads } = DAYS_ROW;
    const parts: Phaser.GameObjects.GameObject[] = [art.image('road').setPosition(0, y)];
    for (let i = 0; i < beads; i++) {
      const here = art.image('here').setY(y);
      const off = art.image('bead').setY(y);
      const on = art.image('beadOn').setY(y);
      const number = this.write(11, 0, y, '');
      this.beads.push({ day: 0, x: 0, off, on, here, number });
      parts.push(here, off, on, number);
    }
    return parts;
  }

  private hasChapter(index: number): boolean {
    const chapter = CHAPTERS[index];
    return !!chapter && this.days.some(({ day, stop }) => chapter.stops.includes(stop) && this.canVisit(day));
  }

  private showRoad(index: number): void {
    const { road } = this;
    const chapter = CHAPTERS[index]!;
    this.chapter = index;
    const days = this.days.filter(({ stop }) => chapter.stops.includes(stop));
    this.gap = Math.min(DAYS_ROW.gap, DAYS_ROW.width / Math.max(1, days.length - 1));
    this.beads.forEach((bead, i) => {
      const day = days[i]?.day ?? 0;
      bead.day = day;
      bead.x = (i - (days.length - 1) / 2) * this.gap;
      for (const part of [bead.here, bead.off, bead.on, bead.number]) part.setX(bead.x);
      bead.off.setVisible(day > 0);
      bead.on.setVisible(day > 0 && this.canVisit(day));
      this.art.use(bead.on, this.wasGold(day) ? 'beadGold' : 'beadOn');
      bead.here.setVisible(day > 0 && day === this.today);
      bead.number.setText(day > 0 ? String(day) : '');
    });
    road.name.setText(chapter.name);
    road.back.setText(this.hasChapter(index - 1) ? `‹ ${CHAPTERS[index - 1]!.short}` : '');
    road.on.setText(`${chapter.next} ›`).setAlpha(this.hasChapter(index + 1) ? 1 : 0.45);
  }

  private makePart(): DayEndView['part'] {
    const { art, scene } = this;
    const icon = picture(scene, 'coin').setPosition(-128, 0);
    const name = this.write(17, -94, -12, '', 'left');
    const effect = this.write(12.5, -94, 12, '', 'left');
    const { price, cost } = this.makePrice(118, 0, 'price', 17);
    const body = scene.add.container(PART.x, PART.y, [art.image('part'), icon, name, effect, price]);
    return { place: PART, body, price, cost, dots: [], done: name, level: -1, hop: 0, icon, name, effect };
  }

  private makeExtra(extra: Extra, i: number): Card & { readonly extra: Extra } {
    const { art, scene } = this;
    const place: Box = { x: (i % 2 ? 1 : -1) * EXTRA.x, y: EXTRA.top + Math.floor(i / 2) * EXTRA.gap, w: EXTRA.w, h: EXTRA.h };
    const icon = picture(scene, extra.icon).setOrigin(0.5).setPosition(-59, 0);
    icon.setScale(fit(icon, 32, 38));
    const name = this.write(12, -38, -17, extra.name, 'left');
    const effect = this.write(10.5, -38, -2, extra.effect, 'left').setOrigin(0, 0.5);
    const { price, cost } = this.makePrice(51, 15.5, 'priceSmall', 12);
    const done = this.write(11, 51, 15, 'Best!').setVisible(false);
    const dots: Image[] = [];
    const parts: Phaser.GameObjects.GameObject[] = [art.image('extra'), icon, name, effect, price, done];
    for (let d = 0; d < TUNING.upgrades[extra.id].costs.length; d++) {
      const on = art.image('dotOn').setPosition(-33 + d * 13, 16).setVisible(false);
      dots.push(on);
      parts.push(art.image('dot').setPosition(-33 + d * 13, 16), on);
    }
    return { extra, place, body: scene.add.container(place.x, place.y, parts), price, cost, dots, done, level: -1, hop: 0 };
  }

  private makePrice(x: number, y: number, back: string, size: number): { price: Phaser.GameObjects.Container; cost: Text } {
    const coin = picture(this.scene, 'coin').setPosition(-size * 1.15, 0);
    const cost = this.write(size, size * 0.6, 0, '');
    return { cost, price: this.scene.add.container(x, y, [this.art.image(back), coin.setScale(scaleFor(coin, size * 1.15)), cost]) };
  }

  private write(size: number, x: number, y: number, text: string, align: 'left' | 'center' = 'center'): Text {
    const made = label(this.scene, size, align).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }
}

/** Which of the three seals the day brought. */
function wonSeals({ goal, foam, seals }: DaySnapshot): readonly [boolean, boolean, boolean] {
  return [seals > 0, foam.have >= foam.count && seals > 0, goal.have >= goal.count && seals > 0];
}

function drawParts(art: ArtSheet): void {
  const card = (name: string, w: number, h: number, radius: number, fill: string, line: number) =>
    art.add(name, box(w / 2 + line, h / 2 + line), (pen) => {
      pen.beginPath();
      pen.roundRect(-w / 2, -h / 2, w, h, radius);
      finish(pen, fill, INK, line);
    });
  card('panel', PANEL.w, PANEL.h, 24, PAINT.paper, 3.4);
  card('part', PART.w, PART.h, 17, '#eef6d8', 3);
  card('extra', EXTRA.w, EXTRA.h, 13, '#fffdf6', 2.2);
  card('price', 74, 36, 18, PAINT.gold, 2.6);
  card('priceSmall', 52, 21, 10.5, PAINT.gold, 1.8);
  card('again', AGAIN.w, AGAIN.h, 24, PAINT.cream, 3);
  card('drive', DRIVE.w, DRIVE.h, 24, PAINT.matcha, 3);
  const bead = (name: string, radius: number, fill: string, ink: string | null = INK) =>
    art.add(name, box(radius + 2), (pen) => {
      ellipse(pen, 0, 0, radius, radius);
      finish(pen, fill, ink, 1.7);
    });
  bead('dot', 4, PAINT.creamShade);
  bead('dotOn', 4, PAINT.matcha);
  bead('bead', 11, PAINT.cream);
  bead('beadOn', 11, PAINT.foam);
  // A golden day also has a little star, so it does not take colour to see it.
  art.add('beadGold', box(17), (pen) => {
    ellipse(pen, 0, 0, 11, 11);
    finish(pen, PAINT.gold, INK, 1.7);
    pen.beginPath();
    for (let k = 0; k < 10; k++) {
      const [angle, away] = [(k / 10) * Math.PI * 2 - Math.PI / 2, k % 2 ? 2.6 : 5.8];
      pen.lineTo(8 + Math.cos(angle) * away, -10 + Math.sin(angle) * away);
    }
    pen.closePath();
    finish(pen, '#fff6c9', INK, 1.3);
  });
  bead('here', 16, PAINT.blush, null);
  art.add('ground', box(170, 8), (pen) => {
    ellipse(pen, 0, 0, 166, 6);
    finish(pen, PAINT.creamShade, null);
  });
  art.add('road', box(168, 3), (pen) => {
    pen.beginPath();
    pen.moveTo(-105, 0);
    pen.lineTo(105, 0);
    pen.setLineDash([6, 6]);
    finish(pen, null, INK, 2);
    pen.setLineDash([]);
  });
  art.add('seal', box(24), (pen) => drawSeal(pen, PAINT.seal));
  art.add('sealGold', box(24), (pen) => drawSeal(pen, PAINT.goldShade));
  art.add('heart', box(11), (pen) => drawHeart(pen, 8, PAINT.heart));
  art.add('page', box(28), (pen) => {
    ellipse(pen, 0, 0, 25, 25);
    finish(pen, '#eef6d8', INK, 2.8);
  });
  art.add('news', box(9), (pen) => {
    ellipse(pen, 0, 0, 7, 7);
    finish(pen, PAINT.heart, INK, 1.8);
  });
  art.add('sealOff', box(24), (pen) => {
    ellipse(pen, 0, 0, 20, 20);
    pen.setLineDash([5, 5]);
    finish(pen, null, PAINT.glazeShade, 2);
    pen.setLineDash([]);
  });
}

function drawSeal(pen: Pen, colour: string): void {
  ellipse(pen, 0, 0, 20, 20);
  finish(pen, colour, null);
  ellipse(pen, 0, 0, 17, 17);
  finish(pen, null, PAINT.paper, 1.6);
  drawPaw(pen, 0.95, PAINT.paper);
}
