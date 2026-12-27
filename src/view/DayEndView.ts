import type * as Phaser from 'phaser';
import { type DayPlan, ROAD, SHOP, SHOP_TABS, type ShopItem, type ShopTab, TRUCK_LINES, TRUCK_STAGES } from '../config/content';
import { type Box, type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, UpgradeId } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, type Pen } from './ArtSheet';
import { follow, pop, smooth } from './motion';
import { picture, scaleFor } from './pictures';
import { COLOUR, INK, PAINT } from './palette';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;

/** The panel is laid out once in these units and scaled to fit any screen. */
const PANEL = { w: 350, h: 640 };
const TAB = { y: -88, w: 102, h: 38, gap: 108 };
const CARD = { w: 318, h: 60, top: -8, gap: 66 };
const TRUCK_CARD = 190;
const AGAIN: Box = { x: 0, y: 270, w: 210, h: 50 };

export type EveningButton = 'again' | `tab-${ShopTab}` | `buy-${UpgradeId}`;

interface Card {
  readonly item: ShopItem;
  readonly y: number;
  readonly body: Phaser.GameObjects.Container;
  readonly name: Phaser.GameObjects.Text;
  readonly effect: Phaser.GameObjects.Text;
  readonly cost: Phaser.GameObjects.Text;
  readonly price: Phaser.GameObjects.Container;
  readonly done: Phaser.GameObjects.Text;
  readonly dots: Phaser.GameObjects.Image[];
  level: number;
  hop: number;
}

interface Tab {
  readonly tab: ShopTab;
  readonly x: number;
  readonly on: Phaser.GameObjects.Image;
  readonly news: Phaser.GameObjects.Image;
  readonly page: Phaser.GameObjects.Container;
}

/** The evening: what the day brought, and what to spend it on. */
export class DayEndView implements DayView {
  private readonly art: ArtSheet;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly seals: Phaser.GameObjects.Image[] = [];
  private readonly earned: Phaser.GameObjects.Text;
  private readonly nudge: Phaser.GameObjects.Text;
  private readonly owned: Phaser.GameObjects.Text;
  private readonly truckLine: Phaser.GameObjects.Text;
  private readonly truck: Phaser.GameObjects.Image;
  private readonly tokyo: Phaser.GameObjects.Image;
  private readonly again: Phaser.GameObjects.Container;
  private readonly cards: Card[] = [];
  private readonly tabs: Tab[] = [];
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly offs: (() => void)[];
  private readonly ages = [0, 0, 0];
  private tab: ShopTab = 'tools';
  private scale = 1;
  private centreX = 0;
  private centreY = 0;
  private shown = 0;
  private open = false;
  private held: EveningButton | null = null;
  private refused = 0;
  private truckHop = 0;
  private repairs = -1;
  private wroteOwned = -1;

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>, plan: DayPlan) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd).setVisible(false);
    const parts: Phaser.GameObjects.GameObject[] = [art.image('panel')];
    parts.push(this.write(14, 0, -298, `Day ${plan.day}`), this.write(21, 0, -276, plan.title));
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 52;
      const seal = art.image('seal').setPosition(x, -234);
      this.seals.push(seal);
      parts.push(art.image('sealOff').setPosition(x, -234), seal);
    }
    const coin = picture(scene, 'coin').setPosition(-36, -194);
    this.earned = this.write(23, -16, -194, '', 'left');
    this.nudge = this.write(14, 0, -169, '');
    const goodnight = this.write(13, 0, -138, plan.goodnight).setWordWrapWidth(PANEL.w - 50).setLineSpacing(2);
    parts.push(coin.setScale(scaleFor(coin, 28)), this.earned, this.nudge, goodnight);

    this.truck = picture(scene, TRUCK_STAGES[0]!).setPosition(0, 62);
    this.truckLine = this.write(14, 0, -14, '').setLineSpacing(3);
    this.tokyo = art.image('stopNext');
    SHOP_TABS.forEach(({ tab, name }, i) => this.addTab(tab, name, i, parts));
    this.owned = this.write(14, 0, -54, '');
    this.again = scene.add.container(AGAIN.x, AGAIN.y, [art.image('again'), this.write(18, 0, 0, 'Open again')]);
    parts.push(this.owned, this.again);
    this.panel = scene.add.container(0, 0, parts).setDepth(DEPTH.dayEnd + 1).setVisible(false);
    this.show(this.tab);

    this.offs = [
      bus.on('upgraded', ({ upgrade }) => {
        this.cards.find((card) => card.item.id === upgrade)!.hop = 1;
        if (upgrade === 'truck') this.truckHop = 1;
      }),
      bus.on('notYet', ({ what }) => what === 'upgrade' && (this.refused = 1)),
    ];
  }

  /** Lies over the tea house, even if it is just fading out. */
  get visible(): boolean {
    return this.shown > 0;
  }

  /** Turns to another page of the shop. */
  show(tab: ShopTab): void {
    this.tab = tab;
    for (const one of this.tabs) {
      one.page.setVisible(one.tab === tab);
      one.on.setVisible(one.tab === tab);
    }
  }

  layout({ width, height, stage, density, mute, safe }: Layout): void {
    const top = mute.y + mute.h / 2 + 4;
    const room = height - safe.bottom - 10 - top;
    this.scale = Math.min((stage.w - 20) / PANEL.w, room / PANEL.h, 1.35);
    this.centreX = stage.x + stage.w / 2;
    this.centreY = top + room / 2;
    this.art.paint(this.scale * density);
    sharpen(this.texts, density * this.scale);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.72).fillRect(0, 0, width, height);
  }

  buttonAt(x: number, y: number): EveningButton | null {
    if (!this.open || this.shown < 1) return null;
    const px = (x - this.centreX) / this.scale;
    const py = (y - this.centreY) / this.scale;
    if (onButton(AGAIN, px, py)) return 'again';
    for (const one of this.tabs) {
      if (onButton({ x: one.x, y: TAB.y, w: TAB.gap, h: TAB.h + 8 }, px, py)) return `tab-${one.tab}`;
    }
    for (const { item, y: at } of this.cards) {
      if (item.tab === this.tab && onButton({ x: 0, y: at, w: CARD.w, h: CARD.h }, px, py)) return `buy-${item.id}`;
    }
    return null;
  }

  setPressed(button: EveningButton | null): void {
    this.held = button;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const opened = !this.open && day.screen === 'dayEnd';
    this.open = day.screen === 'dayEnd';
    if (opened) this.welcome(day);
    this.shown = this.open ? Math.min(1, this.shown + dt * ui.panelIn) : Math.max(0, this.shown - dt * ui.panelOut);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    if (this.shown === 0) return;
    this.panel.setPosition(this.centreX, this.centreY + (1 - smooth(this.shown)) * ui.panelRise).setScale(this.scale);
    this.panel.setAlpha(this.shown);
    // While leaving, keep showing the evening that was.
    if (!this.open) return;

    const { unit } = this.art;
    this.seals.forEach((seal, i) => {
      const t = i < day.dayPaws ? this.sealAge(i, dt) : 0;
      seal.setVisible(t > 0).setScale(unit * (t > 0 ? pop(t) : 1));
    });
    if (day.coins !== this.wroteOwned) this.owned.setText(`You have ${(this.wroteOwned = day.coins)} coins`);
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;

    for (const card of this.cards) this.showCard(card, day, dt);
    for (const one of this.tabs) {
      one.news.setVisible(one.tab !== this.tab && this.cards.some(({ item }) => item.tab === one.tab && affordable(item, day)));
    }
    this.showTruck(day.upgrades.truck, dt);
    const squeeze = this.held === 'again' ? 1 - ui.pressDepth : 1;
    this.again.setScale(follow(this.again.scaleX, squeeze, ui.pressLag, dt));
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.shade.destroy();
    this.panel.destroy();
    this.art.destroy();
  }

  /** Nothing from the evening before may still be moving. */
  private welcome({ earned, goals, best }: DaySnapshot): void {
    this.refused = this.truckHop = 0;
    for (const card of this.cards) card.hop = 0;
    this.earned.setText(`+${earned}`);
    const goal = goals.find((coins) => coins > earned);
    if (goal !== undefined) this.nudge.setText(`Only ${goal - earned} more for the next paw`);
    else this.nudge.setText(best > 0 && earned > best ? 'Your best day yet!' : 'A perfect day!');
  }

  /** Seals land one after another once the panel is up. */
  private sealAge(i: number, dt: number): number {
    if (this.shown < 1) return (this.ages[i] = -i * ui.sealGap);
    return (this.ages[i] = Math.min(1, this.ages[i]! + dt * ui.sealSpeed));
  }

  private showTruck(repairs: number, dt: number): void {
    if (repairs !== this.repairs) {
      this.repairs = repairs;
      this.truck.setTexture(TRUCK_STAGES[repairs]!);
      this.truckLine.setText(TRUCK_LINES[repairs]!);
      this.tokyo.setVisible(repairs === TRUCK_STAGES.length - 1);
    }
    this.truckHop = Math.max(0, this.truckHop - dt * ui.hopSpeed);
    const size = Math.min(230 / this.truck.width, 122 / this.truck.height);
    this.truck.setScale(size * (1 + 2 * ui.cardHop * Math.sin(this.truckHop * Math.PI)));
  }

  private showCard(card: Card, day: DaySnapshot, dt: number): void {
    const { item, body, price } = card;
    const level = day.upgrades[item.id];
    if (level !== card.level) {
      card.level = level;
      const { costs } = TUNING.upgrades[item.id];
      const next = costs[level];
      card.name.setText(textAt(item.name, level));
      card.effect.setText(textAt(item.effect, level));
      card.cost.setText(next === undefined ? '' : String(next));
      price.setVisible(next !== undefined);
      card.done.setVisible(next === undefined);
      card.dots.forEach((image, i) => image.setVisible(i < level));
    }
    price.setAlpha(affordable(item, day) ? 1 : 0.45);
    card.hop = Math.max(0, card.hop - dt * ui.hopSpeed);
    const squeeze = this.held === `buy-${item.id}` ? 1 - ui.pressDepth / 2 : 1;
    body.setScale(squeeze * (1 + ui.cardHop * Math.sin(card.hop * Math.PI)));
  }

  private addTab(tab: ShopTab, name: string, i: number, parts: Phaser.GameObjects.GameObject[]): void {
    const { art, scene } = this;
    const x = (i - 1) * TAB.gap;
    const on = art.image('tabOn').setPosition(x, TAB.y);
    const news = art.image('news').setPosition(x + TAB.w / 2 - 6, TAB.y - TAB.h / 2 + 4).setVisible(false);
    const page = scene.add.container(0, 0);
    if (tab === 'truck') {
      page.add([this.truck, this.truckLine, ...this.makeRoad()]);
    }
    SHOP.filter((item) => item.tab === tab).forEach((item, row) => {
      const card = this.makeCard(item, tab === 'truck' ? TRUCK_CARD : CARD.top + row * CARD.gap);
      this.cards.push(card);
      page.add(card.body);
    });
    this.tabs.push({ tab, x, on, news, page });
    parts.push(art.image('tab').setPosition(x, TAB.y), on, this.write(16, x, TAB.y, name), news, page);
  }

  /** The stops ahead as beads on a string. */
  private makeRoad(): Phaser.GameObjects.GameObject[] {
    const { art } = this;
    const y = 132;
    const parts: Phaser.GameObjects.GameObject[] = [art.image('road').setPosition(0, y)];
    ROAD.forEach((name, i) => {
      const x = (i - (ROAD.length - 1) / 2) * 53;
      parts.push(art.image(i === 0 ? 'stopHome' : 'stop').setPosition(x, y));
      if (i === 1) parts.push(this.tokyo.setPosition(x, y));
      parts.push(this.write(10.5, x, y + 16, name));
    });
    return parts;
  }

  private makeCard(item: ShopItem, y: number): Card {
    const { art, scene } = this;
    const icon = picture(scene, item.icon).setOrigin(0.5);
    icon.setPosition(-130, 0).setScale(Math.min(46 / icon.width, 50 / icon.height));
    const price = scene.add.container(118, 0);
    const coin = picture(scene, 'coin');
    const cost = this.write(16, 11, 0, '');
    price.add([art.image('price'), coin.setPosition(-20, 0).setScale(scaleFor(coin, 19)), cost]);
    const done = this.write(14, 118, 0, item.tab === 'cats' ? 'Hired!' : 'Best!').setVisible(false);
    const { length } = TUNING.upgrades[item.id].costs;
    const lift = length > 1 ? 0 : 6;
    const name = this.write(16, -96, -17 + lift, '', 'left');
    const effect = this.write(12.5, -96, 2 + lift, '', 'left');
    const dots: Phaser.GameObjects.Image[] = [];
    const parts: Phaser.GameObjects.GameObject[] = [art.image('card'), icon, name, effect, price, done];
    for (let i = 0; length > 1 && i < length; i++) {
      const on = art.image('dotOn').setPosition(-91 + i * 15, 19).setVisible(false);
      dots.push(on);
      parts.push(art.image('dot').setPosition(-91 + i * 15, 19), on);
    }
    return { item, y, body: scene.add.container(0, y, parts), name, effect, cost, price, done, dots, level: -1, hop: 0 };
  }

  private write(size: number, x: number, y: number, text: string, align: 'left' | 'center' = 'center') {
    const made = label(this.scene, size, align).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }
}

function textAt(text: string | readonly string[], level: number): string {
  return typeof text === 'string' ? text : text[Math.min(level, text.length - 1)]!;
}

function affordable(item: ShopItem, { coins, upgrades }: DaySnapshot): boolean {
  const cost = TUNING.upgrades[item.id].costs[upgrades[item.id]];
  return cost !== undefined && cost <= coins;
}

function drawParts(art: ArtSheet): void {
  const card = (name: string, w: number, h: number, radius: number, fill: string, line: number) =>
    art.add(name, box(w / 2 + line, h / 2 + line), (pen) => {
      pen.beginPath();
      pen.roundRect(-w / 2, -h / 2, w, h, radius);
      finish(pen, fill, INK, line);
    });
  card('panel', PANEL.w, PANEL.h, 24, PAINT.paper, 3.4);
  card('card', CARD.w, CARD.h, 15, '#fffdf6', 2.4);
  card('price', 70, 34, 17, PAINT.foam, 2.4);
  card('again', AGAIN.w, AGAIN.h, 25, PAINT.matcha, 3);
  card('tab', TAB.w, TAB.h, 19, PAINT.cream, 2.4);
  card('tabOn', TAB.w, TAB.h, 19, PAINT.foam, 2.8);
  const bead = (name: string, radius: number, fill: string) =>
    art.add(name, box(radius + 2), (pen) => {
      ellipse(pen, 0, 0, radius, radius);
      finish(pen, fill, INK, 1.7);
    });
  bead('dot', 4.4, PAINT.creamShade);
  bead('dotOn', 4.4, PAINT.matcha);
  bead('news', 6, PAINT.seal);
  bead('stop', 6, PAINT.creamShade);
  bead('stopHome', 7.5, PAINT.matcha);
  bead('stopNext', 8.5, PAINT.gold);
  art.add('road', box(136, 3), (pen) => {
    pen.beginPath();
    pen.moveTo(-133, 0);
    pen.lineTo(133, 0);
    pen.setLineDash([6, 6]);
    finish(pen, null, INK, 2);
    pen.setLineDash([]);
  });
  art.add('seal', box(24), drawSeal);
  art.add('sealOff', box(24), (pen) => {
    ellipse(pen, 0, 0, 21, 21);
    pen.setLineDash([5, 5]);
    finish(pen, null, PAINT.glazeShade, 2);
    pen.setLineDash([]);
  });
}

function drawSeal(pen: Pen): void {
  ellipse(pen, 0, 0, 21, 21);
  finish(pen, PAINT.seal, null);
  ellipse(pen, 0, 0, 18, 18);
  finish(pen, null, PAINT.paper, 1.6);
  drawPaw(pen, 1, PAINT.paper);
}
