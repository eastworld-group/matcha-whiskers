import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { CHAPTERS, type DayPlan, type Extra, EXTRAS, PARTS, PLACES, RIGS } from '../config/content';
import { type Box, type Layout, PAGE, pagePlace } from '../config/layout';
import { PARTY_LOOK } from '../config/partyTuning';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, PartId, UpgradeId } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line } from './ArtSheet';
import {
  AGAIN, arrowPlace, beadPlace, CARD, CARD_DOTS, CARD_EFFECT, CARD_ICON, CARD_NAME, CARD_NEW, CARD_NEXT, CARD_NOW, CARD_PRICE, CARD_STEP, cardPlace, CHAPTER, daysOf, DRIVE, DRIVE_LABEL, effectOf, type EveningButton,
  FLIP_FACE, flipPlace, GOODNIGHT, HOUSE, isNew, type Line, moreToCome, nameOf, onShelf, PAGE_DOTS, PAGE_FACE, PAGES, pagesFor, goalWords, SILKY, PART, PART_EFFECT, PART_ICON, PART_NAME, PART_PRICE, PURSE,
  CREW, reachedDay, ROAD, STAR_WORDS, STAR_Y, type ShelfTab, SMALLEST, TAB_FACE, tabPlace, TABS, TITLE, touchAreas, TRUCK, waitsUntil, within,
} from './eveningLayout';
import { cheer } from './crewMotion';
import { drawHeart } from './hearts';
import { CALM, follow, lerp, pop, smooth } from './motion';
import { earnedSeal, farewellAge, lastGuest, sealAt, TruckParts } from './moments';
import { COLOUR, INK, PAINT } from './palette';
import { Crisp, fit, picture, scaleFor, rigPaint, swap } from './pictures';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

export type { EveningButton } from './eveningLayout';

const { ui } = TUNING;

/** How fast the cards of another tab come up, in shares a second. */
const SHELF_FADE = 6;
/** Something that is not possible yet, but will be. */
const LATER = 0.45;
/** How wide a star is. */
const STAR = 42;
const PAGE_ICONS = { book: 'postie-happy', garden: 'lantern' } as const satisfies Record<string, ArtName>;

type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;
type Container = Phaser.GameObjects.Container;

interface Card {
  button: string;
  readonly body: Container;
  readonly price: Container;
  readonly cost: Text;
  readonly effect: Text;
  hop: number;
}

interface ExtraCard extends Card {
  readonly extra: Extra;
  readonly name: Text;
  /** What is for sale, and beside it what the player has now. */
  readonly icon: Image;
  readonly now: Image;
  /** A small arrow from one to the other. */
  readonly step: Image;
  readonly dots: readonly Image[];
  readonly done: Text;
  readonly fresh: Container;
  level: number;
  waits: number | null;
  wiggle: number;
}

interface Tab {
  readonly id: ShelfTab;
  readonly button: string;
  readonly body: Container;
  readonly face: Image;
  readonly news: Image;
  /** What is on this shelf now. */
  cards: readonly ExtraCard[];
  /** Something will still come. */
  more: boolean;
  hop: number;
}

/** The evening: what the day brought on the left, the shop and the road ahead on the right. */
export class DayEndView implements DayView {
  private readonly art: ArtSheet;
  /** Pictures that are shown much smaller than they were painted. */
  private readonly crisp: Crisp;
  private readonly house: Container;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly panel: Container;
  private readonly texts: Text[] = [];
  private readonly title: Text;
  private readonly stars: { readonly body: Container; readonly on: Image; readonly gold: Image; readonly text: Text }[] = [];
  private stampY = 0;
  private stampSize = 1;
  private onTerrace = false;
  private carry = false;
  private readonly heartCount: Text;
  private readonly pages: { readonly id: 'book' | 'garden'; readonly body: Container; readonly news: Image }[] = [];
  private readonly earned: Text;
  private readonly owned: Text;
  private readonly goodnight: Text;
  private readonly truck: Image;
  private readonly fittings: TruckParts;
  private readonly crew: readonly Image[];
  private readonly tabs: readonly Tab[];
  /** Everything below the tabs, and the part of it that belongs to the truck. */
  private readonly shelf: Container;
  private readonly truckPage: Container;
  private readonly part: Card & { readonly icon: Image; readonly partner: Image; readonly name: Text; readonly fittings: TruckParts };
  private readonly extras: readonly ExtraCard[];
  private readonly more: Text;
  private readonly arrows: readonly { readonly by: -1 | 1; readonly body: Container }[];
  private readonly pageDots: Image[] = [];
  private readonly beads: { day: number; readonly off: Image; readonly on: Image; readonly here: Image; readonly number: Text }[] = [];
  private readonly chapterName: Text;
  private readonly flips: readonly { readonly by: -1 | 1; readonly body: Container; readonly face: Image; readonly word: Text }[];
  private readonly again: Container;
  private readonly drive: Container;
  private readonly driveText: Text;
  private readonly driveFace: Image;
  private needed?: PartId;
  private readonly offs: (() => void)[];
  private scale = 1;
  private centreX = 0;
  private centreY = 0;
  private shown = 0;
  private active = false;
  private whiskReceipt = 0;
  private tab: ShelfTab = 'truck';
  private page = 0;
  /** How far the cards of the open tab have come up, 0 to 1. */
  private risen = 1;
  /** The shelves have to be filled again. */
  private stale = true;
  /** The day of this evening, and the furthest day played so far. */
  private today = 0;
  private reached = 0;
  /** The chapter on the road, and its days. */
  private chapter = 0;
  private roadDays: readonly number[] = [];
  private garden = false;
  private held: string | null = null;
  /** The button that was touched last. */
  private touched: string | null = null;
  private refused = 0;
  private truckHop = 0;
  private rig: ArtName | null = null;
  private wroteOwned = -1;
  private clock = 0;
  /** Only a part for sale can be touched. */
  private painted = false;
  private partId: PartId | null | undefined;
  private preview: PartId | null = null;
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
    this.crisp = new Crisp(scene);
    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd).setVisible(false);
    const parts: Phaser.GameObjects.GameObject[] = [art.image('panel')];
    this.title = this.line(TITLE);
    this.goodnight = this.line(GOODNIGHT).setOrigin(0.5, 0);
    parts.push(this.title, this.goodnight);
    for (const words of STAR_WORDS) {
      const on = this.crisp.image('star', STAR);
      const gold = this.crisp.image('star-gold', STAR);
      const body = scene.add.container(0, 0, [this.crisp.image('star-empty', STAR), on, gold]).setVisible(false);
      const text = this.line(words).setOrigin(0.5, 0);
      this.stars.push({ body, on, gold, text });
      parts.push(text);
    }
    this.stars[0]!.text.setText('Everyone happy');

    const coin = picture(scene, 'coin').setPosition(PURSE.coin, PURSE.y);
    this.owned = this.write(PURSE.size, PURSE.x, PURSE.y, '', 'left');
    this.earned = this.write(PURSE.earned, PURSE.x, PURSE.y + 1, '', 'left');
    this.heartCount = this.write(PURSE.earned + 1, 14, 0, '', 'left');
    parts.push(coin.setScale(scaleFor(coin, 26)), this.owned, this.earned, scene.add.container(PURSE.hearts, PURSE.y, [art.image('heart'), this.heartCount]));

    this.crew = CREW.map(({ picture, w, y }) => this.crisp.image(picture, w).setY(y));
    this.truck = picture(scene, 'rig-1').setPosition(TRUCK.x, TRUCK.y);
    this.fittings = new TruckParts(scene);
    parts.push(art.image('ground').setPosition(TRUCK.x, TRUCK.y - 2),
      ...this.crew.filter((_, i) => !CREW[i]!.front), this.truck, ...this.fittings.images, ...this.crew.filter((_, i) => CREW[i]!.front));

    this.part = this.makePart();
    this.flips = ([-1, 1] as const).map((by) => {
      const face = art.image('flip');
      const word = this.write(FLIP_FACE.size, 0, 0, '');
      const { x, y } = flipPlace(by);
      return { by, face, word, body: scene.add.container(x, y, [face, word]) };
    });
    this.chapterName = this.line(CHAPTER);
    this.truckPage = scene.add.container(0, 0, [this.part.body, this.chapterName, ...this.flips.map(({ body }) => body), ...this.makeRoad()]);
    this.extras = EXTRAS.map((extra) => this.makeExtra(extra));
    this.more = this.write(13, 0, 0, 'More to come on the road');
    this.arrows = ([-1, 1] as const).map((by) => {
      const { x, y } = arrowPlace(by);
      return { by, body: scene.add.container(x, y, [art.image('arrow').setFlipX(by < 0)]) };
    });
    const most = Math.max(...TABS.map(({ id }) => pagesFor(EXTRAS.filter(({ shelf }) => shelf === id).length).pages));
    for (let i = 0; i < most; i++) this.pageDots.push(art.image('dot').setY(PAGE_DOTS.y));
    this.shelf = scene.add.container(0, 0, [this.truckPage, this.more, ...this.arrows.map(({ body }) => body), ...this.pageDots, ...this.extras.map(({ body }) => body)]);
    this.tabs = TABS.map(({ id, name }, i) => {
      const { x, y } = tabPlace(i);
      const face = art.image('tab');
      const news = art.image('tabNews').setPosition(TAB_FACE.w / 2 - 5, -TAB_FACE.h / 2 + 2);
      return { id, button: `shelf-${id}`, face, news, cards: [], more: false, hop: 0, body: scene.add.container(x, y, [face, this.write(TAB_FACE.size, 0, 0, name), news]) };
    });
    parts.push(this.shelf, ...this.tabs.map(({ body }) => body));

    this.again = scene.add.container(AGAIN.x, AGAIN.y, [art.image('again'), this.write(15, 0, 0, 'Again')]);
    for (const { id, name, place } of PAGES) {
      const drawn = picture(scene, PAGE_ICONS[id]).setOrigin(0.5);
      drawn.setScale(fit(drawn, 28, 28)).setPosition(PAGE_FACE.round, 0);
      const news = art.image('news').setPosition(PAGE_FACE.round + 14, -14);
      const body = scene.add.container(place.x, place.y, [art.image('page').setX(PAGE_FACE.round), drawn, news, this.write(PAGE_FACE.size, PAGE_FACE.word, 0, name, 'left')]);
      this.pages.push({ id, body, news });
      parts.push(body);
    }
    this.driveText = this.line(DRIVE_LABEL);
    this.driveFace = art.image('drive');
    this.drive = scene.add.container(DRIVE.x, DRIVE.y, [this.driveFace, this.driveText, art.image('ahead').setX(DRIVE.w / 2 - 21)]);
    this.house = scene.add.container(HOUSE.x, HOUSE.y, [art.image('page').setX(PAGE_FACE.round), this.crisp.image('icon-house', 28).setX(PAGE_FACE.round), this.write(PAGE_FACE.size, PAGE_FACE.word, 0, 'Home', 'left')]);
    parts.push(this.again, this.house, this.drive);
    this.panel = scene.add.container(0, 0, parts).setDepth(DEPTH.dayEnd + 1).setVisible(false);

    this.offs = [
      bus.on('upgraded', ({ upgrade }) => {
        this.stale = true;
        const card = this.extras.find(({ extra }) => extra.id === upgrade) ?? this.part;
        card.hop = CALM ? 0 : 1;
        if (upgrade === 'whisk') this.whiskReceipt = TUNING.whisk.purchaseSeconds;
        if (card === this.part) this.truckHop = 1;
      }),
      bus.on('notYet', ({ what }) => {
        if (what !== 'upgrade') return;
        const card = this.extras.find(({ button }) => button === this.touched);
        if (card?.waits) {
          card.wiggle = 1;
          return;
        }
        this.refused = 1;
        if (!this.partId || this.held !== null) return;
        // The road waits for this part.
        if (this.touched === 'drive') this.open('truck');
        this.part.hop = 1;
        // The coins may be there, but they are kept for the part that tomorrow needs. Its tab hops.
        if (this.tab !== 'truck') this.tabs[0]!.hop = 1;
      }),
    ];
  }

  /** Lies over the truck, even if it is just fading out. */
  get visible(): boolean {
    return this.shown > 0;
  }

  layout(layout: Layout): void {
    const { x, y, scale } = pagePlace(layout);
    this.scale = scale;
    this.centreX = x;
    this.centreY = y;
    this.stampY = layout.view.y + layout.view.h * PARTY_LOOK.evening.y;
    this.stampSize = Math.min(scale, layout.view.h * PARTY_LOOK.evening.width / STAR);
    this.art.paint(scale * layout.density);
    this.crisp.paint(scale * layout.density);
    sharpen(this.texts, scale * layout.density);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.78).fillRect(0, 0, layout.width, layout.height);
  }

  buttonAt(x: number, y: number): EveningButton | null {
    if (!this.active || this.shown < 1) return null;
    const px = (x - this.centreX) / this.scale;
    const py = (y - this.centreY) / this.scale;
    const areas = touchAreas({
      tab: this.tab,
      part: this.partId ?? null,
      cards: this.cards.map(({ extra }) => extra.id),
      page: this.page,
      days: this.roadDays,
      canVisit: this.canVisit,
      back: this.hasChapter(this.chapter - 1),
      on: this.hasChapter(this.chapter + 1),
      garden: this.garden,
      drive: this.drive.visible,
    });
    const button = areas.find(([, place]) => within(place, px, py))?.[0] ?? null;
    // Never charge the next price while the card still shows the step just bought.
    return button === 'buy-whisk' && this.whiskReceipt > 0 ? null : button;
  }

  /** Shows a tab: `truck` or one of the shelves. */
  open(shelf: string): void {
    const next = this.tabs.find(({ id }) => id === shelf);
    if (!next || next.id === this.tab) return;
    this.tab = next.id;
    this.page = 0;
    this.risen = 0;
    this.arrange();
  }

  /** On the truck's tab the days of another chapter, on the others more of the shelf. */
  flip(by: number): void {
    if (this.tab === 'truck') {
      if (this.hasChapter(this.chapter + by)) this.showRoad(this.chapter + by);
      return;
    }
    const page = this.page + by;
    if (page < 0 || page >= pagesFor(this.cards.length).pages) return;
    this.page = page;
    this.risen = 0;
    this.arrange();
  }

  setHeld(button: string | null): void {
    this.held = button;
    if (button !== null) this.touched = button;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const opened = !this.active && day.screen === 'dayEnd';
    if (this.active && day.screen !== 'dayEnd') this.leaving = 0;
    this.active = day.screen === 'dayEnd';
    if (this.whiskReceipt > 0) {
      this.whiskReceipt = this.active ? Math.max(0, this.whiskReceipt - dt) : 0;
      if (!this.whiskReceipt) this.stale = true;
    }
    if (opened) {
      this.clock = 0;
      this.carry = this.onTerrace;
      this.welcome(day);
    }
    this.shown = this.active ? Math.min(1, this.shown + dt * ui.panelIn) : Math.max(0, this.shown - dt * ui.panelOut);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    this.showSeals(day);
    if (this.shown === 0) return;
    this.panel.setPosition(this.centreX, this.centreY + (1 - smooth(this.shown)) * ui.panelRise).setScale(this.scale).setAlpha(this.shown);
    this.showTruck(day, dt);
    // While leaving, keep showing the evening that was.
    if (!this.active) return;

    this.clock += dt;
    const glow = this.art.unit * (1 + 0.12 * Math.sin(this.clock * ui.glowPulse));
    this.garden = day.gardenOpen;
    for (const { id, body, news } of this.pages) {
      body.setVisible(id === 'book' || day.gardenOpen);
      news.setVisible(day.news[id]).setScale(glow);
      this.press(body, id === 'garden' ? 'page-garden' : 'page-book', dt);
    }
    const purseChanged = day.coins !== this.wroteOwned;
    if (purseChanged) {
      this.owned.setText(String((this.wroteOwned = day.coins)));
      this.earned.setX(PURSE.x + this.owned.width + PURSE.gap);
    }
    this.refused = Math.max(0, this.refused - dt * ui.wiggleSpeed);
    this.owned.x = PURSE.x + Math.sin(this.refused * Math.PI * ui.wiggleTurns) * this.refused * ui.refuseShift;

    const refresh = this.stale || purseChanged;
    if (this.stale) this.stock(day);
    this.risen = Math.min(1, this.risen + dt * SHELF_FADE);
    this.shelf.setAlpha(this.risen);
    const before = this.partId;
    this.showPart(day, dt);
    if (refresh || before !== this.partId) this.prices(day, opened);
    for (const card of this.extras) this.showExtra(card, day.upgrades[card.extra.id], dt);
    for (const tab of this.tabs) this.showTab(tab, glow, dt);
    for (const { by, body } of this.arrows) this.press(body, by < 0 ? 'flip--1' : 'flip-1', dt);
    for (const { by, body } of this.flips) this.press(body, by < 0 ? 'flip--1' : 'flip-1', dt);
    this.drive.setAlpha(day.nextDay ? 1 : LATER);
    this.press(this.house, 'house', dt);
    this.press(this.again, 'again', dt);
    this.press(this.drive, 'drive', dt);
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const star of this.stars) star.body.destroy();
    this.shade.destroy();
    this.panel.destroy();
    this.crisp.destroy();
    this.art.destroy();
  }

  /** The very same impressions glide onto the page. After a story or a
   * restored evening they are already in place as the paper fades in. */
  private showSeals(day: DaySnapshot): void {
    const page = this.shown > 0;
    const age = page ? Infinity : farewellAge(lastGuest(day));
    this.onTerrace = !page && age > 0;
    const moving = this.active && this.carry && this.shown < 1;
    const to = moving ? smooth(this.shown) : page ? 1 : 0;
    const y = lerp(this.stampY, this.centreY + STAR_Y * this.scale + (1 - smooth(this.shown)) * ui.panelRise, to);
    const size = lerp(this.stampSize, this.scale, to);
    const all = page ? day.gold : sealAt(age, this.stars.length - 1) === 1 &&
      earnedSeal(day, 1) && earnedSeal(day, 2) && day.hearts.have >= day.hearts.count;
    for (let i = 0; i < this.stars.length; i++) {
      const { body, on, gold } = this.stars[i]!;
      const t = sealAt(age, i);
      body.setVisible(t > 0);
      if (!t) continue;
      const from = (i - 1) * STAR * this.stampSize * PARTY_LOOK.evening.gap;
      body.setPosition(this.centreX + lerp(from, STAR_WORDS[i]!.x * this.scale, to), y)
        .setScale(size * pop(t)).setAlpha(page && !moving ? this.shown : 1)
        .setDepth(page ? DEPTH.dayEnd + 1.1 : DEPTH.slips - 0.1);
      // While the page leaves, the next day's counts are already in the snapshot.
      if (page && !this.active) continue;
      on.setVisible(!all && earnedSeal(day, i));
      gold.setVisible(all).setScale(this.crisp.unit * (1 + 0.04 * Math.sin(this.clock * ui.goldPulse + i)));
    }
  }

  /** Nothing from the evening before may still be moving. */
  private welcome({ day, earned, goal, foam, hearts }: DaySnapshot): void {
    this.refused = this.truckHop = 0;
    this.touched = null;
    for (const one of [this.part, ...this.extras, ...this.tabs]) one.hop = 0;
    const plan = this.days.find((one) => one.day === day);
    this.put(this.title, TITLE, `Day ${day} · ${plan?.title ?? ''}`);
    this.goodnight.setText(plan?.goodnight ?? '');
    this.earned.setText(earned > 0 ? `+${earned} today` : '');
    const tally = (one: { readonly have: number; readonly count: number }) => `${Math.min(one.have, one.count)}/${one.count}`;
    this.stars[1]!.text.setText(`${SILKY} ${tally(foam)}`);
    this.stars[2]!.text.setText(`${goalWords(goal)} ${tally(goal)}`);
    this.heartCount.setText(tally(hearts));
    const next = this.days.find((one) => one.day === day + 1);
    this.drive.setVisible(!!next);
    this.needed = next?.needs;
    const onward = next && next.stop !== plan?.stop ? `Drive to ${PLACES[next.stop]}` : 'Next day';
    this.put(this.driveText, DRIVE_LABEL, plan?.finale ? 'Chapter 11' : next?.day === 75 ? 'Chapter 12' : onward);
    this.today = day;
    this.reached = reachedDay(day, this.days, this.canVisit);
    this.showRoad(Math.max(0, CHAPTERS.findIndex(({ stops }) => !!plan && stops.includes(plan.stop))));
    // Start on the road unless another shelf has the first affordable upgrade.
    this.tab = 'truck';
    this.page = 0;
    this.risen = 1;
    this.stale = true;
  }

  private showTruck(day: DaySnapshot, dt: number): void {
    const { upgrades } = day;
    let rig = RIGS[0]!.picture;
    for (const { part, picture: next } of RIGS) if (part && upgrades[part] > 0) rig = next;
    rig = rigPaint(day, rig);
    if (rig !== this.rig) swap(this.truck, (this.rig = rig));
    this.truckHop = Math.max(0, this.truckHop - dt * ui.hopSpeed);
    // On the way to the next day the truck drives off the page.
    this.leaving = this.active ? 0 : this.leaving + dt;
    const size = fit(this.truck, TRUCK.w, TRUCK.h);
    const hop = Math.sin(this.truckHop * Math.PI);
    this.truck.setPosition(TRUCK.x - this.leaving * this.leaving * ui.driveOff, TRUCK.y).setScale(size * (1 + hop * 0.08), size * (1 + hop * 0.14));
    this.fittings.follow(this.truck, upgrades, true);
    for (let i = 0; i < this.crew.length; i++) {
      const { part, x, before, y, w } = CREW[i]!;
      const beat = CALM ? 0 : cheer(this.clock, i);
      this.crew[i]!.setVisible(upgrades[part] > 0)
        .setPosition((upgrades.couple ? x : before) + this.truck.x - TRUCK.x, y - beat * w * TUNING.acting.greeting)
        .setRotation((i % 2 ? 1 : -1) * beat * TUNING.acting.bow);
    }
  }

  /** The cards of the open tab. */
  private get cards(): readonly ExtraCard[] {
    return this.tabs.find(({ id }) => id === this.tab)!.cards;
  }

  /** Fills the shelves: a new part or a new day can bring new things. */
  private stock({ upgrades }: DaySnapshot): void {
    this.stale = false;
    for (const tab of this.tabs) {
      const now = onShelf(tab.id, this.reached, upgrades);
      tab.cards = this.extras.filter(({ extra }) => now.includes(extra));
      tab.more = moreToCome(tab.id, this.reached, upgrades);
    }
    for (const card of this.extras) {
      const { extra, fresh, done, price } = card;
      const level = upgrades[extra.id];
      card.dots.forEach((image, i) => image.setVisible(i < level));
      const best = level === extra.effects.length;
      const bought = extra.id === 'whisk' && this.whiskReceipt > 0;
      card.waits = waitsUntil(extra, level, this.reached);
      fresh.setVisible(!bought && isNew(extra, this.reached, upgrades));
      price.setVisible(!bought && !best && !card.waits);
      done.setVisible(bought || best || !!card.waits).setAlpha(bought || best ? 1 : ui.notYetAlpha).setText(bought ? 'Bought' : card.waits ? `Day ${card.waits}` : 'Best!');
    }
    this.arrange();
  }

  /** Puts out what the open tab shows. */
  private arrange(): void {
    const { tab: open, page } = this;
    for (const { id, face } of this.tabs) this.art.use(face, id === open ? 'tabOpen' : 'tab');
    this.truckPage.setVisible(open === 'truck');
    const { cards, more } = this.tabs.find(({ id }) => id === open)!;
    const { each, pages } = pagesFor(cards.length);
    for (const { body } of this.extras) body.setVisible(false);
    const shown = cards.slice(page * each, (page + 1) * each);
    shown.forEach(({ body }, slot) => {
      const { x, y } = cardPlace(slot);
      body.setPosition(x, y).setVisible(true);
    });
    // In the free place after the last card.
    const free = cardPlace(shown.length);
    this.more.setPosition(free.x, free.y).setVisible(open !== 'truck' && more && page === pages - 1 && shown.length < each);
    for (const { by, body } of this.arrows) body.setVisible(pages > 1).setAlpha(page + by >= 0 && page + by < pages ? 1 : LATER);
    this.pageDots.forEach((dot, i) => {
      dot.setX(PAGE_DOTS.x + (i - (pages - 1) / 2) * PAGE_DOTS.gap).setVisible(pages > 1 && i < pages);
      this.art.use(dot, i === page ? 'dotOn' : 'dot');
    });
  }

  /** Check money set aside for the road only when the purse or stock changes. */
  private prices(day: DaySnapshot, opened: boolean): void {
    const needed = !!this.needed && !day.upgrades[this.needed];
    const truck = !!this.partId && this.canBuy(this.partId);
    const quiet = !needed && !truck && !!(this.partId || this.preview);
    this.part.body.setAlpha(quiet ? ui.notYetAlpha : 1);
    this.part.price.setAlpha(truck || quiet ? 1 : ui.notYetAlpha);
    this.art.use(this.driveFace, needed ? 'driveLater' : 'drive');

    // Choose only on opening. Buying something must never move the shelf under a finger.
    for (const { id, news, cards } of this.tabs) {
      let first = -1;
      cards.forEach(({ extra, price }, i) => {
        const can = price.visible && this.canBuy(extra.id);
        price.setAlpha(can ? 1 : ui.notYetAlpha);
        if (can && first < 0) first = i;
      });
      news.setVisible(id === 'truck' ? truck : first >= 0);
      if (opened && !needed && !truck && this.tab === 'truck' && first >= 0) {
        this.tab = id;
        this.page = Math.floor(first / pagesFor(cards.length).each);
        this.arrange();
      }
    }
  }

  private showTab(tab: Tab, glow: number, dt: number): void {
    tab.hop = Math.max(0, tab.hop - dt * ui.hopSpeed);
    tab.news.setScale(glow);
    this.press(tab.body, tab.button, dt, 1 + Math.sin(tab.hop * Math.PI) * 0.12);
  }

  private showPart(day: DaySnapshot, dt: number): void {
    const { part } = this;
    const later = day.nextPart ? null : day.laterPart;
    const preview = later?.id ?? null;
    if ((day.nextPart !== this.partId || preview !== this.preview || this.painted !== day.painted) && part.hop < 0.4) {
      this.painted = day.painted;
      this.preview = preview;
      this.partId = day.nextPart;
      part.button = `buy-${this.partId}`;
      const next = PARTS.find(({ id }) => id === (day.nextPart ?? preview));
      part.price.setVisible(!!day.nextPart);
      part.icon.setAlpha(later ? LATER : 1);
      part.partner.setAlpha(later ? LATER : 1);
      // A finished truck shows itself.
      const pair = next?.id === 'couple';
      const width = pair ? PART_ICON.w / 2 : PART_ICON.w;
      part.partner.setVisible(pair);
      swap(part.icon, next?.icon ?? rigPaint(day, RIGS[RIGS.length - 1]!.picture)).setOrigin(0.5)
        .setX(PART_ICON.x - (pair ? width / 2 : 0)).setScale(fit(part.icon, width, PART_ICON.h));
      if (next) {
        for (const image of part.fittings.images) image.setVisible(false);
        part.cost.setText(String(TUNING.upgrades[next.id].costs[0]));
      } else part.fittings.follow(part.icon, day.upgrades, true);
      this.put(part.name, PART_NAME, next?.name ?? 'The truck is ready!');
      this.effect(part.effect, PART_EFFECT, later ? `Comes on day ${later.day}` : next?.effect ?? (day.painted ? 'Choose a colour in the garden' : 'The road goes on soon'));
    }
    if (day.painted && !day.nextPart && !preview) {
      swap(part.icon, rigPaint(day, 'rig-8')).setOrigin(0.5);
    }
    this.bounce(part, dt);
  }

  private showExtra(card: ExtraCard, level: number, dt: number): void {
    const { id } = card.extra;
    const receipt = id === 'whisk' && this.whiskReceipt > 0;
    const shown = receipt ? level - 1 : level;
    if (shown !== card.level) {
      card.level = shown;
      const next = TUNING.upgrades[id].costs[shown];
      card.cost.setText(next === undefined ? '' : String(next));
      this.effect(card.effect, CARD_EFFECT, effectOf(card.extra, shown));
      this.showSteps(card, shown);
    }
    if (!card.body.visible) return;
    card.wiggle = Math.max(0, card.wiggle - dt * ui.wiggleSpeed);
    card.body.setRotation(Math.sin(card.wiggle * Math.PI * ui.wiggleTurns) * card.wiggle * ui.wiggleSway);
    this.bounce(card, dt);
  }

  /** A tool shows the step it has and the one that comes next, so everybody can see what the coins are for. */
  private showSteps({ extra, name, icon, now, step }: ExtraCard, level: number): void {
    const { steps } = extra;
    const next = steps?.[level + 1];
    now.setVisible(!!next);
    step.setVisible(!!next);
    if (!steps) return;
    this.put(name, CARD_NAME, nameOf(extra, level));
    const place = next ? CARD_NEXT : CARD_ICON;
    swap(icon, (next ?? steps[steps.length - 1]!).icon).setOrigin(0.5).setPosition(place.x, place.y).setScale(fit(icon, place.w, place.h));
    if (next) swap(now, steps[level]!.icon).setOrigin(0.5).setPosition(CARD_NOW.x, CARD_NOW.y).setScale(fit(now, CARD_NOW.w, CARD_NOW.h));
  }

  private bounce(card: Card, dt: number): void {
    card.hop = Math.max(0, card.hop - dt * ui.hopSpeed);
    const squeeze = this.held === card.button ? 1 - ui.pressDepth / 2 : 1;
    card.body.setScale(squeeze * (1 + ui.cardHop * Math.sin(card.hop * Math.PI)));
  }

  /** A button gives way under the finger. */
  private press(body: Container, name: string, dt: number, rest = 1): void {
    body.setScale(follow(body.scaleX, this.held === name ? 1 - ui.pressDepth : rest, ui.pressLag, dt));
  }

  /** Every day of a chapter is a bead on the road. Played ones can be visited again. */
  private makeRoad(): Phaser.GameObjects.GameObject[] {
    const { art } = this;
    const parts: Phaser.GameObjects.GameObject[] = [art.image('road').setPosition(ROAD.x, ROAD.y)];
    for (let i = 0; i < ROAD.most; i++) {
      const here = art.image('here').setY(ROAD.y);
      const off = art.image('bead').setY(ROAD.y);
      const on = art.image('beadOn').setY(ROAD.y);
      const number = this.write(13, 0, ROAD.y, '');
      this.beads.push({ day: 0, off, on, here, number });
      parts.push(here, off, on, number);
    }
    return parts;
  }

  private hasChapter(index: number): boolean {
    return daysOf(index, this.days).some((day) => this.canVisit(day));
  }

  private showRoad(index: number): void {
    const chapter = CHAPTERS[index]!;
    this.chapter = index;
    const days = (this.roadDays = daysOf(index, this.days));
    this.beads.forEach((bead, i) => {
      const day = days[i] ?? 0;
      bead.day = day;
      const { x } = beadPlace(i, days.length, days[0]);
      for (const part of [bead.here, bead.off, bead.on, bead.number]) part.setX(x);
      bead.off.setVisible(day > 0);
      bead.on.setVisible(day > 0 && this.canVisit(day));
      this.art.use(bead.on, this.wasGold(day) ? 'beadGold' : 'beadOn');
      bead.here.setVisible(day > 0 && day === this.today);
      bead.number.setText(day > 0 ? String(day) : '');
    });
    this.put(this.chapterName, CHAPTER, chapter.name);
    for (const { by, body, face, word } of this.flips) {
      const there = this.hasChapter(index + by);
      word.setText(by < 0 ? `‹ ${CHAPTERS[index - 1]?.short ?? ''}` : `${chapter.next} ›`);
      face.setVisible(there);
      // The next place is told before the player can go there.
      body.setVisible(there || by > 0).setAlpha(there ? 1 : LATER);
    }
  }

  private makePart(): DayEndView['part'] {
    const icon = picture(this.scene, 'coin').setPosition(PART_ICON.x, PART_ICON.y);
    const fittings = new TruckParts(this.scene);
    const partner = this.crisp.image('natsu-happy', PART_ICON.w / 2).setOrigin(0.5).setPosition(PART_ICON.x + PART_ICON.w / 4, PART_ICON.y).setVisible(false);
    const name = this.line(PART_NAME, 'left');
    const effect = this.line(PART_EFFECT, 'left');
    const { price, cost } = this.makePrice(PART_PRICE, 'price', 20);
    return { button: '', body: this.scene.add.container(PART.x, PART.y, [this.art.image('part'), icon, ...fittings.images, partner, name, effect, price]), price, cost, effect, hop: 0, icon, partner, name, fittings };
  }

  private makeExtra(extra: Extra): ExtraCard {
    const { art, scene } = this;
    const icon = picture(scene, extra.icon).setOrigin(0.5).setPosition(CARD_ICON.x, CARD_ICON.y);
    icon.setScale(fit(icon, CARD_ICON.w, CARD_ICON.h));
    const now = picture(scene, extra.icon).setAlpha(0.85).setVisible(false);
    const step = art.image('step').setPosition(CARD_STEP.x, CARD_STEP.y).setVisible(false);
    const name = this.put(this.line(CARD_NAME, 'left'), CARD_NAME, extra.name);
    const effect = this.line(CARD_EFFECT, 'left');
    const { price, cost } = this.makePrice(CARD_PRICE, 'priceSmall', 13);
    const done = this.write(13, CARD_PRICE.x, CARD_PRICE.y, 'Best!').setVisible(false);
    const fresh = scene.add.container(CARD_NEW.x, CARD_NEW.y, [art.image('new'), this.write(SMALLEST, 0, 0, 'New')]);
    const levels = TUNING.upgrades[extra.id].costs.length;
    const dots: Image[] = [];
    const parts: Phaser.GameObjects.GameObject[] = [art.image('extra'), now, step, icon, name, effect, price, done];
    for (let d = 0; d < levels; d++) {
      const x = CARD_DOTS.x + (d - (levels - 1) / 2) * CARD_DOTS.gap;
      const on = art.image('dotOn').setPosition(x, CARD_DOTS.y).setVisible(false);
      dots.push(on);
      parts.push(art.image('dot').setPosition(x, CARD_DOTS.y), on);
    }
    return { extra, button: `buy-${extra.id}`, name, icon, now, step, body: scene.add.container(0, 0, [...parts, fresh]).setVisible(false), price, cost, effect, dots, done, fresh, level: -1, waits: null, wiggle: 0, hop: 0 };
  }

  private makePrice({ x, y }: Box, back: string, size: number): { price: Container; cost: Text } {
    const coin = picture(this.scene, 'coin').setPosition(-size * 1.15, 0);
    const cost = this.write(size, size * 0.6, 0, '');
    return { cost, price: this.scene.add.container(x, y, [this.art.image(back), coin.setScale(scaleFor(coin, size * 1.15)), cost]) };
  }

  /** An empty line at its place. Longer ones wrap. */
  private line({ x, y, w, size, lines }: Line, align: 'left' | 'center' = 'center'): Text {
    const made = this.write(size, x, y, '', align);
    return lines > 1 ? made.setWordWrapWidth(w) : made;
  }

  /** Writes a single line, smaller when it is too long for its place. */
  private put(text: Text, { w, size }: Line, words: string): Text {
    text.setFontSize(size).setText(words);
    if (text.width > w) text.setFontSize(Math.max(SMALLEST, (size * w) / text.width));
    return text.setScale(Math.min(1, w / text.width), 1);
  }

  /** A wider system font can turn a two-line effect into three. Wrap again before shrinking. */
  private effect(text: Text, { size, w, lines }: Line, words: string): void {
    const room = lines * size * 1.3;
    text.setFontSize(size).setText(words);
    if (text.height > room) text.setFontSize(SMALLEST);
    text.setScale(Math.min(1, w / text.width, room / text.height));
  }

  private write(size: number, x: number, y: number, text: string, align: 'left' | 'center' = 'center'): Text {
    const made = label(this.scene, size, align).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }
}

function drawParts(art: ArtSheet): void {
  const card = (name: string, w: number, h: number, radius: number, fill: string, line: number) =>
    art.add(name, box(w / 2 + line, h / 2 + line), (pen) => {
      pen.beginPath();
      pen.roundRect(-w / 2, -h / 2, w, h, radius);
      finish(pen, fill, line > 0 ? INK : null, line);
    });
  card('panel', PAGE.w, PAGE.h, 24, PAINT.paper, 3.4);
  card('part', PART.w, PART.h, 18, '#eef6d8', 3);
  card('extra', CARD.w, CARD.h, 14, '#fffdf6', 2.2);
  card('price', PART_PRICE.w, PART_PRICE.h, 21, PAINT.gold, 2.6);
  card('priceSmall', CARD_PRICE.w, CARD_PRICE.h, 11, PAINT.gold, 1.8);
  card('new', CARD_NEW.w, CARD_NEW.h, 8, PAINT.blush, 1.6);
  card('tab', TAB_FACE.w, TAB_FACE.h, 16, PAINT.creamShade, 0);
  card('tabOpen', TAB_FACE.w, TAB_FACE.h, 16, PAINT.foam, 2.6);
  card('flip', FLIP_FACE.w, FLIP_FACE.h, 14, PAINT.creamShade, 0);
  card('again', AGAIN.w, AGAIN.h, 20, PAINT.cream, 3);
  card('driveLater', DRIVE.w, DRIVE.h, 21, PAINT.foam, 2.6);
  card('drive', DRIVE.w, DRIVE.h, 21, PAINT.matcha, 4);
  art.add('ahead', box(9, 11), (pen) => line(pen, [-4, -7, 4, 0, -4, 7], INK, 4));
  const bead = (name: string, radius: number, fill: string, ink: string | null = INK) =>
    art.add(name, box(radius + 2), (pen) => {
      ellipse(pen, 0, 0, radius, radius);
      finish(pen, fill, ink, 1.7);
    });
  art.add('step', box(5, 6), (pen) => line(pen, [-2, -3.6, 2, 0, -2, 3.6], INK, 2.2));
  bead('dot', 3.1, PAINT.creamShade);
  bead('dotOn', 3.1, PAINT.matcha);
  bead('bead', 13, PAINT.cream);
  bead('beadOn', 13, PAINT.foam);
  // A golden day also has a little star, so it does not take colour to see it.
  art.add('beadGold', box(19), (pen) => {
    ellipse(pen, 0, 0, 13, 13);
    finish(pen, PAINT.gold, INK, 1.7);
    pen.beginPath();
    for (let k = 0; k < 10; k++) {
      const [angle, away] = [(k / 10) * Math.PI * 2 - Math.PI / 2, k % 2 ? 2.6 : 5.8];
      pen.lineTo(10 + Math.cos(angle) * away, -11 + Math.sin(angle) * away);
    }
    pen.closePath();
    finish(pen, '#fff6c9', INK, 1.3);
  });
  bead('here', 19, PAINT.blush, null);
  art.add('ground', box(120, 7), (pen) => {
    ellipse(pen, 0, 0, 117, 5);
    finish(pen, PAINT.creamShade, null);
  });
  art.add('road', box(212, 3), (pen) => {
    pen.beginPath();
    pen.moveTo(-208, 0);
    pen.lineTo(208, 0);
    pen.setLineDash([6, 6]);
    finish(pen, null, INK, 2);
    pen.setLineDash([]);
  });
  art.add('heart', box(11), (pen) => drawHeart(pen, 8, PAINT.heart));
  art.add('page', box(PAGE_FACE.r + 2), (pen) => {
    ellipse(pen, 0, 0, PAGE_FACE.r, PAGE_FACE.r);
    finish(pen, '#eef6d8', INK, 2.6);
  });
  for (const [name, r] of [['news', 6.5], ['tabNews', 5]] as const) {
    art.add(name, box(r + 2), (pen) => {
      ellipse(pen, 0, 0, r, r);
      finish(pen, PAINT.seal, INK, 1.6);
    });
  }
  art.add('arrow', box(20), (pen) => {
    ellipse(pen, 0, 0, 17, 17);
    finish(pen, PAINT.creamShade, null);
    pen.beginPath();
    pen.moveTo(-3, -6);
    pen.lineTo(4, 0);
    pen.lineTo(-3, 6);
    finish(pen, null, INK, 3);
  });
}
