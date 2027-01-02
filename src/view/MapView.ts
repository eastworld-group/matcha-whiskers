import type * as Phaser from 'phaser';
import { CHAPTERS, DAYS, PLACES } from '../config/content';
import { type Box, onButton, PAGE } from '../config/layout';
import { trailAt } from '../config/trails';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, UpgradeId } from '../shared/types';
import { box, drawPaw, ellipse, finish } from './ArtSheet';
import { ROAD, SMALLEST, within } from './eveningLayout';
import {
  STAY, TRAVEL, travelQuestion, actionFor, AOMORI, BADGE, CARD, CHAPTER_DAYS, CHAPTER_NO, crossing, DAY_TITLE, dayPlace, JAPAN, MAP, NAME, NORTH_ROAD, OPEN, PLACES_ON_MAP, ROAD_TITLE, SCORE, SIGNS, starsOf, stopOf, WARNING, warningFor,
} from './homeLayout';
import { CALM } from './motion';
import { Page } from './Page';
import { INK, PAINT } from './palette';
import { Crisp } from './pictures';

/** What the map asks the day about. */
export interface Road {
  readonly canOpen: (day: number) => boolean;
  readonly wasGold: (day: number) => boolean;
  /** The day that is open right now, or null in the evening. */
  readonly openDay: () => number | null;
  /** The part that is bought on the way to this day. */
  readonly fare: (day: number) => { readonly part: UpgradeId; readonly coins: number } | null;
}

const { home: feel } = TUNING;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;
type Container = Phaser.GameObjects.Container;

interface Sign {
  readonly id: string;
  readonly body: Container;
  readonly picture: Image;
  readonly lock: Image;
  readonly star: Image;
  readonly large: Image;
  readonly road: Image | null;
}

interface Ticket {
  readonly body: Container;
  readonly face: Image;
  readonly number: Text;
  readonly stars: Image[];
  at: Box;
  enabled: boolean;
  id: string;
}

/** The map of Japan with every chapter, and the days of the chosen one. */
export class MapView extends Page {
  private readonly small: Crisp;
  private readonly signs: Sign[];
  private readonly apple: Container;
  private readonly north: Image;
  private readonly appleId = `place-${SIGNS.length}`;
  private readonly ring: Image;
  private readonly paw: Image;
  private readonly score: Text;
  private readonly star: Image;
  private readonly number: Text;
  private readonly name: Text;
  private readonly tickets: Ticket[];
  private readonly title: Text;
  private readonly warning: Text;
  private readonly button: Container;
  private readonly action: Text;
  private readonly later: Text;
  private readonly confirmation: ReturnType<MapView['makeConfirmation']>;
  private clock = 0;
  private here = 0;
  private today = 0;
  private chapter = 0;
  private selected = 0;
  private atApple = false;
  private choseApple = false;
  private start = '';
  private arriving = false;
  private changed = false;

  constructor(scene: Phaser.Scene, private readonly road: Road) {
    super(scene, 'The road', ROAD_TITLE);
    const { art, panel } = this;
    this.small = new Crisp(scene);
    this.drawMap();
    panel.addAt(art.image('japan').setPosition(MAP.x, MAP.y), 1);
    this.card('card', CARD.w, CARD.h, 18, '#eef6d8', 2.5);
    this.card('ticket', 47, 46, 12, '#fffdf6', 2);
    this.card('chosen', 47, 46, 12, PAINT.gold, 3);
    this.card('open', OPEN.w, OPEN.h - 6, 25, PAINT.matcha, 3);
    this.ring = art.image('ring');
    this.paw = art.image('paw');
    this.score = this.write(17, SCORE.x + 12, SCORE.y, '');
    this.star = this.small.image('star', 26).setPosition(SCORE.x - 35, SCORE.y);
    this.number = this.write(CHAPTER_NO.size, CHAPTER_NO.x, CHAPTER_NO.y, '');
    this.name = this.write(NAME.size, NAME.x, NAME.y, '');
    this.title = this.write(DAY_TITLE.size, DAY_TITLE.x, DAY_TITLE.y, '');
    this.warning = this.write(WARNING.size, WARNING.x, WARNING.y, '');
    this.action = this.write(21, 0, 0, '');
    this.button = scene.add.container(OPEN.x, OPEN.y, [art.image('open'), this.action]);
    this.later = this.write(17, CARD.x, 111, '');
    panel.add([art.image('card').setPosition(CARD.x, CARD.y), this.star,
      this.score, this.number, this.name, this.title, this.warning, this.button, this.later]);

    this.signs = PLACES_ON_MAP.map(({ sign }, i) => {
      const { x, y } = SIGNS[i]!;
      const picture = this.small.image(sign, 40);
      const lock = this.small.image('icon-lock', 18).setPosition(13, 13);
      const star = this.small.image('star', 19).setPosition(13, 13);
      const large = this.small.image(sign, 100);
      const body = scene.add.container(x, y, [art.image('paper'), picture, lock, star]);
      if (i >= CHAPTERS.length) body.addAt(art.image('dashes'), 0);
      const road = i ? art.image(`road-${i}`) : null;
      if (road) panel.add(road);
      return { id: `place-${i}`, body, picture, lock, star, large, road };
    });
    this.north = art.image('north');
    this.apple = scene.add.container(AOMORI.x, AOMORI.y, [art.image('paper'), art.image('apple')]);
    panel.add([this.north, this.ring, this.apple]);
    for (const { body, large } of this.signs) panel.add([body, large]);
    panel.add(this.paw);

    // All the little stars share three drawings.
    for (const name of ['star', 'star-gold', 'star-empty'] as const) {
      const source = scene.textures.get(name).getSourceImage() as HTMLImageElement;
      art.add(name, box(7), (pen) => pen.drawImage(source, -6.5, -6.5, 13, 13));
    }
    this.tickets = Array.from({ length: ROAD.most }, () => {
      const face = art.image('ticket');
      const number = this.write(19, 0, -7, '');
      const stars = [-1, 0, 1].map((i) => art.image('star-empty').setPosition(i * 13, 11));
      const body = scene.add.container(0, 0, [face, number, ...stars]);
      panel.add(body);
      return { body, face, number, stars, at: OPEN, enabled: false, id: '' };
    });
    this.confirmation = this.makeConfirmation();
  }

  private makeConfirmation() {
    this.card('veil', PAGE.w, PAGE.h, 24, PAINT.paper, 0);
    this.card('question', 480, 236, 22, '#fffdf6', 3);
    this.card('stay', STAY.w, STAY.h, 30, PAINT.matcha, 3);
    this.card('travel', TRAVEL.w, TRAVEL.h, 30, PAINT.cream, 3);
    const title = this.write(23, 0, -78, '');
    const cost = this.write(17, 0, -34, '');
    const detail = this.write(17, 0, -6, '');
    const go = this.write(18, 0, 0, '');
    const stay = this.scene.add.container(STAY.x, STAY.y, [this.art.image('stay'), this.write(18, 0, 0, 'Stay here')]);
    const travel = this.scene.add.container(TRAVEL.x, TRAVEL.y, [this.art.image('travel'), go]);
    const panel = this.scene.add.container(0, 0, [
      this.art.image('veil').setAlpha(TUNING.board.veil), this.art.image('question'), title, cost, detail, stay, travel,
    ]).setVisible(false);
    this.panel.add(panel);
    return { panel, title, cost, detail, go, stay, travel };
  }

  get asking(): boolean { return this.confirmation.panel.visible; }

  stay(): void { this.confirmation.panel.setVisible(false); }

  override show(): void {
    this.stay();
    super.show();
    this.arriving = true;
  }

  choose(chapter: number): void {
    const apple = chapter === SIGNS.length;
    if (apple) chapter = NORTH_ROAD;
    const days = CHAPTER_DAYS[chapter];
    if (!days) return;
    this.chapter = chapter;
    // Elsewhere, start with the last day the player can get to.
    const stop = apple ? 'aomori' : 'sendai';
    const local = chapter === NORTH_ROAD ? days.filter(day => stopOf(day) === stop) : days;
    const latest = (list: readonly number[]) => list.reduce((last, day) => this.road.canOpen(day) ? day : last, 0);
    this.selected = local.includes(this.today) ? this.today : latest(local) || latest(days);
    this.choseApple = this.selected ? stopOf(this.selected) === 'aomori' : apple;
    this.changed = true;
  }

  pick(day: number): void {
    if (!CHAPTER_DAYS[this.chapter]!.includes(day) || !this.road.canOpen(day)) return;
    this.selected = day;
    this.choseApple = stopOf(day) === 'aomori';
    this.changed = true;
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  override buttonAt(x: number, y: number): string | null {
    const button = super.buttonAt(x, y);
    return button === 'page-close' && this.asking ? 'stay' : button;
  }

  protected touch(x: number, y: number): string | null {
    if (this.asking) {
      if (onButton(STAY, x, y, this.scale)) return 'stay';
      return onButton(TRAVEL, x, y, this.scale) ? this.start : null;
    }
    if (within(AOMORI, x, y)) return this.appleId;
    for (let i = 0; i < SIGNS.length; i++) if (within(SIGNS[i]!, x, y)) return this.signs[i]!.id;
    if (this.changed || this.arriving) return null;
    for (const one of this.tickets) if (one.enabled && within(one.at, x, y)) return one.id;
    if (!this.button.visible || !within(OPEN, x, y)) return null;
    return this.needsConfirmation() ? 'travel' : this.start;
  }

  private needsConfirmation() {
    return travelQuestion(this.selected, this.road.openDay(), this.road.fare(this.selected));
  }

  ask(): void {
    const words = this.needsConfirmation();
    if (!words) return;
    const { panel, title, cost, detail, go } = this.confirmation;
    title.setText(words.title);
    cost.setText(words.cost);
    detail.setText(words.detail);
    go.setText(`Go to day ${this.selected}`);
    this.panel.bringToTop(panel);
    panel.setVisible(true);
  }

  protected animate(day: DaySnapshot, dt: number): void {
    if (this.arriving) this.arrive(day);
    if (this.small.paint(this.sharpness)) this.changed = true;
    if (this.changed) this.tell(day);
    if (this.asking) {
      this.press(this.confirmation.stay, 'stay', dt);
      this.press(this.confirmation.travel, this.start, dt);
    }
    this.clock += dt;
    const hop = CALM ? 0 : feel.hop * Math.sin(this.clock * Math.PI * 2 / feel.hopSeconds);
    const here = this.atApple ? AOMORI : SIGNS[this.here]!;
    (this.atApple ? this.apple : this.signs[this.here]!.body).setY(here.y - hop);
    this.paw.setPosition(here.x, here.y - hop - 28);
    this.ring.setY(this.choseApple ? this.apple.y : this.signs[this.chapter]!.body.y);
    this.press(this.apple, this.appleId, dt);
    for (const sign of this.signs) this.press(sign.body, sign.id, dt);
    for (const one of this.tickets) if (one.enabled) this.press(one.body, one.id, dt);
    if (this.button.visible) this.press(this.button, this.start, dt);
  }

  private arrive({ day, stop, record }: DaySnapshot): void {
    this.arriving = false;
    this.today = day;
    this.here = CHAPTERS.findIndex(({ stops }) => stops.includes(stop));
    this.atApple = stop === 'aomori';
    this.choose(this.atApple ? SIGNS.length : this.here);
    const openAt = (place: 'aomori' | 'sendai') => CHAPTER_DAYS[NORTH_ROAD]!.some(day => stopOf(day) === place && this.road.canOpen(day));
    this.apple.setY(AOMORI.y).setAlpha(openAt('aomori') ? 1 : feel.later);
    let far = this.here;
    for (let i = 0; i < this.signs.length; i++) {
      const { body, picture, lock, star } = this.signs[i]!;
      const days = CHAPTER_DAYS[i]!;
      const visited = days.some((d) => record[d]);
      const open = i === NORTH_ROAD ? openAt('sendai') : days.some(this.road.canOpen);
      if (visited) far = Math.max(far, i);
      body.setY(SIGNS[i]!.y);
      picture.setAlpha(open ? 1 : feel.later);
      lock.setVisible(!open && days.length > 0);
      star.setVisible(visited && days.every((d) => record[d]));
    }
    for (let i = 1; i < this.signs.length; i++) this.signs[i]!.road!.setAlpha(i <= far ? 1 : feel.later);
    this.north.setAlpha(far >= NORTH_ROAD ? 1 : feel.later);
    this.signs[NORTH_ROAD]!.road!.setAlpha(stop === 'sendai' || CHAPTER_DAYS[NORTH_ROAD]!.some(day => stopOf(day) === 'sendai' && record[day]) ? 1 : feel.later);
  }

  private tell({ record, stamps }: DaySnapshot): void {
    this.changed = false;
    const { chapter, selected, road } = this;
    const days = CHAPTER_DAYS[chapter]!;
    const active = selected !== 0;
    this.ring.setX(this.choseApple ? AOMORI.x : SIGNS[chapter]!.x);
    for (let i = 0; i < this.signs.length; i++) this.signs[i]!.large.setVisible(i === chapter);
    this.signs[chapter]!.large.setPosition(active ? BADGE.x : CARD.x, active ? BADGE.y : 22).setScale(this.small.unit * (active ? BADGE.w / 100 : 1));
    const parts = PLACES_ON_MAP[chapter]!.name.split(' · ');
    const centre = active ? NAME.x : CARD.x;
    this.number.setText(parts.length > 1 ? parts[0]! : '').setX(centre);
    this.name.setText(parts.at(-1)!).setPosition(centre, this.number.text ? NAME.y : BADGE.y);
    fitWords(this.name, NAME);
    this.star.setVisible(days.length > 0);
    this.score.setText(days.length ? starsOf(record, days) : '');
    this.later.setText(days.length ? 'Further down the road' : 'Coming soon').setVisible(!active);
    this.button.setVisible(active);
    this.title.setVisible(active);
    this.warning.setVisible(active);
    for (let i = 0; i < this.tickets.length; i++) {
      const one = this.tickets[i]!;
      const day = days[i];
      one.body.setVisible(active && !!day);
      one.enabled = active && !!day && road.canOpen(day);
      if (!active || !day) continue;
      one.at = dayPlace(i, days.length, chapter);
      one.id = `day-${day}`;
      one.body.setPosition(one.at.x, one.at.y).setAlpha(one.enabled ? 1 : feel.later);
      this.art.use(one.face, day === selected ? 'chosen' : 'ticket');
      one.number.setText(String(day));
      const won = road.wasGold(day) ? 'star-gold' : 'star';
      one.stars.forEach((star, j) => this.art.use(star, j < (record[day] ?? 0) ? won : 'star-empty'));
    }
    if (!active) return;
    const open = road.openDay();
    this.start = `open-${selected}`;
    this.action.setText(actionFor(selected, open, record));
    const trail = record[selected] && trailAt(selected);
    const stamp = trail ? trail.title + (stamps.includes(selected) ? ' · Stamped' : ' · Replay for 2 stars') : '';
    this.warning.setText(warningFor(selected, open, road.fare(selected)) || stamp);
    fitWords(this.warning, WARNING);
    const plan = DAYS.find(({ day }) => day === selected)!;
    this.title.setText(chapter === NORTH_ROAD ? `${PLACES[plan.stop]} · ${plan.title}` : plan.title).setY(this.warning.text ? DAY_TITLE.y : 70);
    fitWords(this.title, DAY_TITLE);
  }

  private drawMap(): void {
    const { art } = this;
    const source = this.scene.textures.get('map-japan').getSourceImage() as HTMLImageElement;
    art.add('japan', box(MAP.w / 2 + 2, MAP.h / 2 + 2), (pen) => {
      pen.beginPath();
      pen.roundRect(-MAP.w / 2, -MAP.h / 2, MAP.w, MAP.h, 15);
      pen.save();
      pen.clip();
      pen.drawImage(source, JAPAN.left - MAP.x, JAPAN.top - MAP.y, JAPAN.w, JAPAN.h);
      pen.restore();
      finish(pen, null, INK, 3);
    });
    art.add('paper', box(20), (pen) => {
      ellipse(pen, 0, 0, 19, 19);
      finish(pen, PAINT.cream, null);
    });
    art.add('ring', box(27), (pen) => {
      ellipse(pen, 0, 0, 23, 23);
      finish(pen, PAINT.gold, INK, 2.5);
    });
    art.add('dashes', box(24), (pen) => {
      pen.setLineDash([4, 5]);
      ellipse(pen, 0, 0, 21, 21);
      finish(pen, null, INK, 2);
    });
    art.add('paw', box(12), (pen) => {
      ellipse(pen, 0, 0, 10, 10);
      finish(pen, PAINT.cream, INK, 1.8);
      drawPaw(pen, 0.62, INK);
    });
    art.add('apple', box(22), pen => {
      ellipse(pen, 0, 0, 18, 18);
      finish(pen, PAINT.cream, INK, 2.5);
      ellipse(pen, 0, 2, 11, 10);
      finish(pen, PAINT.seal, INK, 2);
      ellipse(pen, 4, -9, 6, 3, -0.5);
      finish(pen, PAINT.matcha, INK, 1.6);
    });
    const road = (name: string, { a, b, x, y }: ReturnType<typeof crossing>) => {
      const bounds = { left: Math.min(a.x, b.x, x) - 4, right: Math.max(a.x, b.x, x) + 4, top: Math.min(a.y, b.y, y) - 4, bottom: Math.max(a.y, b.y, y) + 4 };
      art.add(name, bounds, (pen) => {
        pen.beginPath();
        pen.moveTo(a.x, a.y);
        pen.quadraticCurveTo(x, y, b.x, b.y);
        pen.setLineDash([0.1, 9]);
        finish(pen, null, PAINT.cream, 6);
        finish(pen, null, INK, 3.6);
      });
    };
    for (let i = 1; i < SIGNS.length; i++) road(`road-${i}`, crossing(i));
    const a = SIGNS[NORTH_ROAD - 1]!;
    road('north', { a, b: AOMORI, x: a.x, y: AOMORI.y });
  }
}

function fitWords(text: Text, { size, w }: { size: number; w: number }): void {
  const scale = Math.min(1, w / Math.max(1, text.width));
  text.setScale(scale, Math.max(SMALLEST / size, scale));
}
