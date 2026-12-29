import type * as Phaser from 'phaser';
import { onButton } from '../config/layout';
import { TASKS } from '../config/tasks';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { box, ellipse, finish, line } from './ArtSheet';
import { CALM, lerp, pop, smooth } from './motion';
import { Page } from './Page';
import { INK, PAINT } from './palette';
import { Crisp } from './pictures';
import { ALL, ARROWS, BAR, CARD, cardPlace, COLLECT, collectPlace, DOTS, ICON, LEAF, orderOf, PURSE, REWARD, TITLE, WORDS } from './tasksLayout';

const { board } = TUNING;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

function write(text: Text, words: string): void {
  if (text.text !== words) text.setText(words);
}

/** The board with small wishes, how far they are, and the coins of the finished ones. */
export class TasksView extends Page {
  private readonly small: Crisp;
  private readonly pictures = new Map<string, Image>();
  private readonly purse: Text;
  private readonly rest: Text;
  private readonly all: Phaser.GameObjects.Container;
  private readonly total: Text;
  private readonly cards: ReturnType<TasksView['makeCard']>[];
  private readonly arrows: { place: typeof ARROWS[number]; body: Phaser.GameObjects.Container }[];
  private readonly dots: Image[];
  private leaf = 0;
  private order: string[] = [];
  private seen: DaySnapshot['tasks'] | null = null;
  private clock = 0;
  private coins = 0;
  private before = 0;
  private counting = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 'Tasks', TITLE);
    const { art, panel } = this;
    this.small = new Crisp(scene);
    this.card('task', CARD.w, CARD.h, 16, '#fffdf6', 2.2);
    this.card('collect', COLLECT.w, 36, 18, PAINT.matcha, 2.6);
    for (const [name, fill] of [['track', PAINT.creamShade], ['progress', '#b5d884']] as const) {
      art.add(name, box(BAR.w / 2, BAR.h / 2), (pen) => {
        pen.beginPath();
        pen.roundRect(-BAR.w / 2, -BAR.h / 2, BAR.w, BAR.h, BAR.h / 2);
        finish(pen, fill, null);
      });
    }
    art.add('check', box(19), (pen) => {
      ellipse(pen, 0, 0, 16, 16);
      finish(pen, PAINT.foam, INK, 2);
      line(pen, [-8, 0, -2, 6, 8, -6], INK, 3.5);
    });
    art.add('arrow', box(21), (pen) => {
      ellipse(pen, 0, 0, 18, 18);
      finish(pen, PAINT.foam, INK, 2.5);
      line(pen, [-3, -7, 4, 0, -3, 7], INK, 3.5);
    });
    art.add('dot', box(6), (pen) => {
      ellipse(pen, 0, 0, 4.5, 4.5);
      finish(pen, INK, null);
    });
    this.purse = this.write(19, PURSE.x + 17, PURSE.y, '', 'left');
    this.card('all', ALL.w, 40, 20, PAINT.matcha, 2.6);
    const collectAll = this.write(16, -31, 0, 'Collect all');
    collectAll.setScale(Math.min(1, 78 / collectAll.width), 1);
    this.total = this.write(16, 50, 0, '');
    this.all = scene.add.container(ALL.x, ALL.y, [
      art.image('all'), collectAll, this.coin(21, 0, 18), this.total,
    ]).setVisible(false);
    panel.add(this.all);
    this.rest = this.write(14, -96, TITLE.y, 'Tea time!').setVisible(false);
    panel.add([this.coin(PURSE.x, PURSE.y, 25), this.purse, this.rest]);
    this.arrows = ARROWS.map((place) => {
      const body = scene.add.container(place.x, place.y, [art.image('arrow').setFlipX(place.by < 0)]);
      panel.add(body);
      return { place, body };
    });
    this.dots = Array.from({ length: Math.ceil(TASKS.length / LEAF) }, () => art.image('dot').setY(DOTS.y));
    panel.add(this.dots);
    this.cards = Array.from({ length: LEAF }, (_, i) => this.makeCard(i));
    for (const { id, icon } of TASKS) {
      const picture = this.small.image(icon, ICON.w, ICON.h).setOrigin(0.5).setVisible(false);
      panel.add(picture);
      this.pictures.set(id, picture);
    }
  }

  override show(): void {
    super.show();
    this.leaf = 0;
    this.seen = null;
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  flip(by: 1 | -1): void {
    const leaf = this.leaf + by;
    if (!this.seen || leaf < 0 || leaf * LEAF >= this.order.length) return;
    this.leaf = leaf;
    this.arrange(this.seen, false);
  }

  protected touch(x: number, y: number): string | null {
    if (this.all.visible && onButton(ALL, x, y, this.scale)) return 'task-all';
    for (const { place, body } of this.arrows) if (body.visible && onButton(place, x, y, this.scale)) return place.name;
    for (const { body, collect, area, button } of this.cards) {
      if (body.visible && collect.visible && onButton(area, x, y, this.scale)) return button;
    }
    return null;
  }

  protected animate({ tasks, coins }: DaySnapshot, dt: number): void {
    this.small.paint(this.sharpness);
    if (!this.seen) {
      this.order = orderOf(tasks);
      this.coins = this.before = coins;
      this.counting = 1;
    }
    if (this.seen !== tasks) this.arrange(tasks, this.seen !== null);
    if (this.coins !== coins) {
      this.before = lerp(this.before, this.coins, smooth(this.counting));
      this.coins = coins;
      this.counting = 0;
    }
    this.counting = CALM ? 1 : Math.min(1, this.counting + dt / board.countSeconds);
    const amount = Math.round(lerp(this.before, coins, smooth(this.counting)));
    if (this.purse.text === '' || Number(this.purse.text) !== amount) {
      this.purse.setText(String(amount)).setScale(Math.min(1, PURSE.w / this.purse.width));
    }
    this.press(this.all, 'task-all', dt);

    this.clock += dt;
    const hop = CALM ? 0 : board.hopHeight * Math.max(0, Math.sin(this.clock * Math.PI * 2 / board.hopSeconds)) ** 2;
    for (const card of this.cards) {
      if (!card.body.visible) continue;
      card.age = CALM ? 1 : Math.min(1, card.age + dt / board.popSeconds);
      card.check.setScale(this.art.unit * pop(card.age));
      card.collect.y = COLLECT.y - hop;
      this.press(card.collect, card.button, dt);
    }
    for (const { place, body } of this.arrows) this.press(body, place.name, dt);
  }

  private makeCard(slot: number) {
    const { scene, art } = this;
    const { x, y } = cardPlace(slot);
    const words = this.write(WORDS.size, WORDS.x, WORDS.y, '', 'left').setWordWrapWidth(WORDS.w);
    const progress = art.image('progress').setOrigin(0, 0.5).setPosition(WORDS.x, BAR.y);
    const count = this.write(13, BAR.x, BAR.y, '');
    const cost = this.write(16, REWARD.x + 12, REWARD.y, '');
    const collect = scene.add.container(COLLECT.x, COLLECT.y, [art.image('collect'), this.write(16, 0, 0, 'Collect')]);
    const check = art.image('check').setPosition(COLLECT.x, COLLECT.y);
    const body = scene.add.container(x, y, [
      art.image('task'), words, art.image('track').setPosition(BAR.x, BAR.y), progress, count,
      this.coin(REWARD.x - 16, REWARD.y, 20), cost, collect, check,
    ]);
    this.panel.add(body);
    return { body, words, progress, count, cost, collect, check, area: collectPlace(slot), button: '', age: 1 };
  }

  /** Only on opening, turning a leaf or taking a reward. */
  private arrange(tasks: DaySnapshot['tasks'], collecting: boolean): void {
    this.seen = tasks;
    const ready = tasks.filter(one => !one.got && one.have >= one.count);
    this.all.setVisible(ready.length >= 2);
    if (this.all.visible) {
      const sum = ready.reduce((coins, one) => coins + TASKS.find(task => task.id === one.id)!.coins, 0);
      write(this.total, String(sum));
      this.total.setScale(Math.min(1, 36 / this.total.width), 1);
    }
    this.rest.setVisible(tasks.every((one) => one.got));
    const leaves = Math.ceil(this.order.length / LEAF);
    for (const { place, body } of this.arrows) {
      const next = this.leaf + place.by;
      body.setVisible(next >= 0 && next < leaves);
    }
    this.dots.forEach((dot, i) => dot.setVisible(leaves > 1 && i < leaves)
      .setX(DOTS.x + (i - (leaves - 1) / 2) * DOTS.gap).setAlpha(i === this.leaf ? 1 : 1 - board.pale));
    for (const picture of this.pictures.values()) picture.setVisible(false);
    this.cards.forEach((card, i) => {
      const id = this.order[this.leaf * LEAF + i];
      const task = tasks.find((one) => one.id === id);
      card.body.setVisible(!!task);
      if (!task) return;
      const { text, coins } = TASKS.find((one) => one.id === id)!;
      const { have, count, got } = task;
      const { body, progress, check, collect } = card;
      body.setAlpha(got ? board.pale : 1);
      this.pictures.get(id)!.setVisible(true).setAlpha(body.alpha).setPosition(body.x + ICON.x, body.y + ICON.y);
      write(card.words, text);
      write(card.count, `${have} / ${count}`);
      write(card.cost, String(coins));
      progress.setScale(this.art.unit * have / count, this.art.unit);
      card.button = `task-${id}`;
      if (!collecting) card.age = 1;
      else if (got && !check.visible) card.age = 0;
      check.setVisible(got);
      collect.setVisible(!got && have >= count);
    });
  }
}
