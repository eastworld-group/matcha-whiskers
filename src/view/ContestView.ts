import type * as Phaser from 'phaser';
import { CONTEST } from '../config/content';
import { contestSpot } from '../config/floor';
import { contestPlace, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import { genPaws } from '../logic/contest';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish } from './ArtSheet';
import { INK, PAINT } from './palette';
import { blink, picture } from './pictures';
import { SoftCat } from './SoftCat';
import { label, sharpen } from './text';
import { type DayView, floorDepth } from './View';

const { contest: motion, terrace } = TUNING;
const TAU = Math.PI * 2;
/** The board beside him, in its own units. */
const BOARD = { w: 78, h: 50, row: 11, name: -32, count: 20 };

/** Gen at his own little mat on the days of the contest: he whisks, and a board counts the paw prints of both. It changes nothing. */
export class ContestView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: SoftCat;
  private readonly mat: Phaser.GameObjects.Image;
  private readonly bowl: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly board: Phaser.GameObjects.Container;
  private readonly texts: readonly Phaser.GameObjects.Text[];
  private readonly counts: readonly [Phaser.GameObjects.Text, Phaser.GameObjects.Text];
  private readonly had: [number, number] = [-1, -1];
  private place: Layout | null = null;
  private clock = 0;
  private hop = 0;
  /** He looks up when somebody else gets a print. */
  private looks = 0;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    art.add('shadow', box(52, 12), (pen) => {
      pen.globalAlpha = 0.16;
      ellipse(pen, 0, 0, 50, 9);
      finish(pen, INK, null);
      pen.globalAlpha = 1;
    });
    art.add('board', box(BOARD.w / 2 + 4, BOARD.h / 2 + 4), (pen) => {
      pen.beginPath();
      pen.roundRect(-BOARD.w / 2, -BOARD.h / 2, BOARD.w, BOARD.h, 9);
      finish(pen, '#fffdf6', INK, 2.4);
    });
    art.add('print', box(8), (pen) => drawPaw(pen, 0.42, PAINT.matcha));
    this.shadow = art.image('shadow').setVisible(false);
    this.mat = picture(scene, 'straw-mat').setVisible(false);
    this.cat = new SoftCat(scene, 'gen-wait', 0.6);
    this.cat.mesh.setVisible(false);
    this.bowl = picture(scene, 'usucha').setVisible(false);
    const row = (y: number, name: string) => {
      const words = label(scene, 13, 'left').setPosition(BOARD.name, y).setText(name);
      const count = label(scene, 14).setPosition(BOARD.count, y).setText('0');
      return { words, count, print: art.image('print').setPosition(BOARD.count + 13, y) };
    };
    const [ours, his] = [row(-BOARD.row, 'Chasen'), row(BOARD.row, 'Gen')];
    this.counts = [ours.count, his.count];
    this.texts = [ours.words, his.words, ...this.counts];
    this.board = scene.add.container(0, 0, [art.image('board'), ours.words, his.words, ours.count, his.count, ours.print, his.print]).setVisible(false);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
    sharpen(this.texts, layout.density);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { place, cat, bowl, mat, shadow, board } = this;
    if (!place) return;
    const shows = CONTEST.has(day.day) && day.screen === 'service';
    for (const one of [cat.mesh, bowl, mat, shadow, board]) one.setVisible(shows);
    if (!shows) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    const { x, y, height } = contestPlace(place, day.tables.length);
    const depth = floorDepth(contestSpot(day.tables.length).v);
    mat.setDepth(depth - 0.003).setPosition(x, y + height * 0.05).setScale((height * 1.2) / mat.width);
    shadow.setDepth(depth - 0.002).setPosition(x, y - height * 0.02).setScale((height / 108) * this.art.unit);
    cat.mesh.setDepth(depth);
    bowl.setDepth(depth + 0.001);
    this.write(0, day.goal.have);
    this.write(1, genPaws(day));
    this.hop = Math.max(0, this.hop - dt * TUNING.ui.hopSpeed);
    this.looks = Math.max(0, this.looks - dt);

    const stir = Math.sin((this.clock / motion.stirSeconds) * TAU);
    const { pose } = cat;
    const works = this.looks === 0;
    cat.show(blink('gen-wait', this.clock, 0.4));
    pose.breath = Math.sin((this.clock / terrace.breathSeconds) * TAU) * terrace.breath;
    pose.nod = works ? motion.bend + stir * motion.stir : 0;
    pose.tilt = works ? 0 : motion.look;
    cat.settle(dt);
    cat.mesh.setPosition(x, y).setScale(height / cat.height);
    bowl.setPosition(x + (works ? stir * height * 0.012 : 0), y + height * 0.02).setOrigin(0.5, 1).setScale((height * 0.34) / bowl.width);
    const size = (height / 108) * motion.board;
    board.setDepth(depth + 0.002).setPosition(x + height * 0.42 + (BOARD.w / 2) * size, y - height * 0.3).setScale(size * (1 + 0.1 * Math.sin(this.hop * Math.PI)));
  }

  destroy(): void {
    this.cat.destroy();
    for (const one of [this.mat, this.bowl, this.shadow, this.board]) one.destroy();
    this.art.destroy();
  }

  private write(who: 0 | 1, count: number): void {
    if (this.had[who] === count) return;
    if (who === 0 && count > this.had[0]) this.looks = motion.lookSeconds;
    this.had[who] = count;
    this.counts[who].setText(String(count));
    this.hop = 1;
  }
}
