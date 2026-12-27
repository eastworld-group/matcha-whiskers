import type * as Phaser from 'phaser';
import { BOWL_UNITS, type Layout, seatPlace, stationPlace, trayPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GameSnapshot, StationId } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { clamp01, lerp, smooth } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type DayView } from './View';

type Lesson = 'sift' | 'pour' | 'whisk' | 'serve' | 'tray';

/** One small hand that shows what to do after a quiet moment, and leaves when the player acts. */
export class HandHint implements DayView {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly learned = new Set<Lesson>();

  private lesson: Lesson | null = null;
  private screen: Layout | null = null;
  private scale = 1;
  private seat = 0;
  private seats = 1;
  private progress = 0;
  private quiet = 0;
  /** Where the hand was last put, so it is only worked out again when that changes. */
  private pointed: Lesson | null = null;
  private pointedSeat = -1;
  private clock = 0;
  private shown = 0;

  constructor(scene: Phaser.Scene, private readonly stations: readonly StationId[]) {
    this.art = new ArtSheet(scene);
    this.art.add('hand', { left: -22, top: -5, right: 34, bottom: 64 }, drawHand);
    this.art.add('ring', box(24, 18), (pen) => {
      ellipse(pen, 0, 0, 21, 15);
      finish(pen, 'rgba(255, 252, 240, 0.35)', INK, 2.2);
    });
    this.ring = this.art.image('ring');
    this.hand = this.art.image('hand');
    this.space = scene.add.container(0, 0, [this.ring, this.hand]).setDepth(DEPTH.hint).setVisible(false);
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.pointed = null;
    this.scale = layout.bowl.rx / BOWL_UNITS;
    this.art.paint(this.scale * layout.density);
    this.space.setScale(this.scale);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const { firstDelay, laterDelay, fadeSeconds } = TUNING.hint;
    const acted = this.playerActed(day.bowl);
    const lesson = this.lessonFor(day);
    if (lesson !== this.lesson) {
      // The action that ended a step belongs to that step, not to the new one.
      if (this.lesson) this.learned.add(this.lesson);
      this.lesson = lesson;
      this.quiet = 0;
      this.shown = 0;
    } else if (acted) {
      if (lesson) this.learned.add(lesson);
      this.quiet = 0;
    }
    this.quiet += dt;

    const wanted = lesson !== null && this.quiet > (this.learned.has(lesson) ? laterDelay : firstDelay);
    if (wanted && this.shown === 0) this.clock = 0;
    this.shown = clamp01(this.shown + (wanted ? dt : -dt) / fadeSeconds);
    this.space.setVisible(this.shown > 0).setAlpha(this.shown);
    if (this.shown === 0 || !lesson || !this.screen) return;
    this.clock += dt;
    this.point(lesson, this.screen);
    this.animate(lesson);
  }

  destroy(): void {
    this.space.destroy();
    this.art.destroy();
  }

  private playerActed({ powder, water, whisking }: GameSnapshot): boolean {
    const progress = powder + water;
    const acted = whisking || progress > this.progress;
    this.progress = progress;
    return acted;
  }

  /** What the player could do next, or null when there is nothing to teach. */
  private lessonFor({ screen, bowl, guests, seats, tray, served, totalGuests, upgrades }: DaySnapshot): Lesson | null {
    if (screen !== 'service' || bowl.phase === 'served' || served === totalGuests) return null;
    // Hired cats need no lesson.
    if ((bowl.phase === 'sift' && upgrades.soba) || (bowl.phase === 'pour' && upgrades.sumi)) return null;
    const waiting = guests.find((guest) => guest.stage === 'waiting');
    if (!tray || !waiting) {
      if (bowl.phase !== 'whisk') return bowl.phase;
      if (bowl.foamStage < 2) return 'whisk';
    }
    // Nobody to give it to yet: the tray keeps it warm.
    if (!waiting) return tray ? null : 'tray';
    this.seat = waiting.seat;
    this.seats = seats;
    return 'serve';
  }

  private point(lesson: Lesson, screen: Layout): void {
    if (this.pointed === lesson && this.pointedSeat === this.seat) return;
    this.pointed = lesson;
    this.pointedSeat = this.seat;
    if (lesson === 'whisk') {
      this.space.setPosition(screen.bowl.x, screen.bowl.y);
    } else if (lesson === 'serve') {
      const { x, y, height } = seatPlace(screen, this.seat, this.seats);
      this.space.setPosition(x + height * 0.12, y - height * 0.3);
    } else if (lesson === 'tray') {
      const { x, y } = trayPlace(screen);
      this.space.setPosition(x, y);
    } else {
      const index = this.stations.indexOf(lesson === 'sift' ? 'sifter' : 'kettle');
      const { x, y } = stationPlace(screen, index, this.stations.length);
      // The hand hangs below the finger, so it points at the upper part of a low button.
      this.space.setPosition(x, y - 6);
    }
  }

  private animate(lesson: Lesson): void {
    const { tapLoop, holdLoop, zigzagLoop } = TUNING.hint;
    if (lesson === 'sift' || lesson === 'serve' || lesson === 'tray') {
      const t = (this.clock / tapLoop) % 1;
      const press = t < 0.25 ? smooth(t / 0.25) : 1 - smooth((t - 0.35) / 0.25);
      this.press(0, 0, press, t < 0.25 ? 0 : 1 - clamp01((t - 0.25) / 0.45), 1 + t * 0.5);
    } else if (lesson === 'pour') {
      const t = (this.clock / holdLoop) % 1;
      const press = Math.min(smooth(t / 0.12), 1 - smooth((t - 0.85) / 0.12));
      this.press(0, 0, press, press, 0.7 + t * 0.9);
    } else {
      // Side to side, drifting slowly up and down.
      const t = this.clock / zigzagLoop;
      const x = Math.cos(t * Math.PI * 2) * 44;
      this.press(x, 6 + Math.sin(t * Math.PI * 0.5) * 18, 1, 0, 1);
    }
  }

  private press(x: number, y: number, down: number, ringAlpha: number, ringSize: number): void {
    const { unit } = this.art;
    this.hand.setPosition(x, y + lerp(-14, 0, down)).setScale(unit * lerp(1.08, 1, down));
    this.ring.setPosition(x, y).setAlpha(ringAlpha).setScale(unit * ringSize);
  }
}

/** A pointing hand. The fingertip is at (0,0). */
function drawHand(pen: Pen): void {
  const shape = () => {
    pen.beginPath();
    pen.moveTo(-6, 6);
    pen.bezierCurveTo(-6, -3, 6, -3, 6, 6);
    pen.lineTo(7, 24);
    pen.bezierCurveTo(12, 19, 16, 21, 17, 26);
    pen.bezierCurveTo(22, 22, 26, 25, 26, 31);
    pen.bezierCurveTo(31, 30, 32, 40, 29, 48);
    pen.quadraticCurveTo(26, 60, 12, 61);
    pen.quadraticCurveTo(-2, 61, -8, 49);
    pen.lineTo(-18, 36);
    pen.bezierCurveTo(-20, 29, -12, 27, -6, 34);
    pen.closePath();
  };
  shape();
  finish(pen, '#fffaf0', INK, 2.8);
  line(pen, [17, 28, 17, 36], PAINT.creamShade, 2.2);
  line(pen, [7, 26, 7, 36], PAINT.creamShade, 2.2);
}
