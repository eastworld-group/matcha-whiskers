import type * as Phaser from 'phaser';
import { CONTEST } from '../config/content';
import { contestSpot } from '../config/floor';
import { contestPlace, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { INK } from './palette';
import { blink, picture } from './pictures';
import { SoftCat } from './SoftCat';
import { type DayView, floorDepth } from './View';

const { contest: motion, terrace } = TUNING;
const TAU = Math.PI * 2;
/** Gen at his own little place on the days of the contest. He whisks, and now and then he looks over. The pill at the top counts for both. */
export class ContestView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: SoftCat;
  private readonly bowl: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  /** Paw prints of the player when he looked last. */
  private seen = 0;
  private place: Layout | null = null;
  private clock = 0;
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
    this.shadow = art.image('shadow').setVisible(false);
    this.cat = new SoftCat(scene, 'kasa-wait', 0.6);
    this.cat.mesh.setVisible(false);
    this.bowl = picture(scene, 'usucha').setVisible(false);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { place, cat, bowl, shadow } = this;
    if (!place) return;
    const shows = CONTEST.has(day.day) && day.screen === 'service';
    for (const one of [cat.mesh, bowl, shadow]) one.setVisible(shows);
    if (!shows) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    const { x, y, height } = contestPlace(place, day.tables.length);
    const depth = floorDepth(contestSpot(day.tables.length).v);
    shadow.setDepth(depth - 0.002).setPosition(x, y - height * 0.02).setScale((height / 108) * this.art.unit);
    cat.mesh.setDepth(depth);
    bowl.setDepth(depth + 0.001);
    this.looks = day.goal.have > this.seen ? motion.lookSeconds : Math.max(0, this.looks - dt);
    this.seen = day.goal.have;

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
  }

  destroy(): void {
    this.cat.destroy();
    for (const one of [this.bowl, this.shadow]) one.destroy();
    this.art.destroy();
  }
}
