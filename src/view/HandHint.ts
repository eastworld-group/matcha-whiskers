import type * as Phaser from 'phaser';
import { BOWL_UNITS, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { GameSnapshot, Phase } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { clamp01, lerp, smooth } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

/** One small hand that shows what to do after a quiet moment, and leaves when the player acts. */
export class HandHint implements View {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly learned = new Set<Phase>();

  private phase: Phase = 'sift';
  private progress = 0;
  private quiet = 0;
  private clock = 0;
  private shown = 0;

  constructor(scene: Phaser.Scene) {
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

  layout({ bowl, density }: Layout): void {
    const scale = bowl.rx / BOWL_UNITS;
    this.art.paint(scale * density);
    this.space.setPosition(bowl.x, bowl.y).setScale(scale);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const { firstDelay, laterDelay, fadeSeconds } = TUNING.hint;
    const acted = this.playerActed(snapshot);
    if (snapshot.phase !== this.phase) {
      // The action that ended a step belongs to that step, not to the new one.
      this.learned.add(this.phase);
      this.phase = snapshot.phase;
      this.quiet = 0;
    } else if (acted) {
      this.learned.add(this.phase);
      this.quiet = 0;
    }
    this.quiet += dt;

    const needed = this.phase !== 'served' && snapshot.foamStage < 3;
    const wanted = needed && this.quiet > (this.learned.has(this.phase) ? laterDelay : firstDelay);
    if (wanted && this.shown === 0) this.clock = 0;
    this.shown = clamp01(this.shown + (wanted ? dt : -dt) / fadeSeconds);
    this.space.setVisible(this.shown > 0).setAlpha(this.shown);
    if (this.shown === 0) return;
    this.clock += dt;
    this.animate();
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

  private animate(): void {
    const { tapLoop, holdLoop, zigzagLoop } = TUNING.hint;
    if (this.phase === 'sift') {
      const t = (this.clock / tapLoop) % 1;
      const press = t < 0.25 ? smooth(t / 0.25) : 1 - smooth((t - 0.35) / 0.25);
      this.press(0, -20, press, t < 0.25 ? 0 : 1 - clamp01((t - 0.25) / 0.45), 1 + t * 0.5);
    } else if (this.phase === 'pour') {
      const t = (this.clock / holdLoop) % 1;
      const press = Math.min(smooth(t / 0.12), 1 - smooth((t - 0.85) / 0.12));
      this.press(0, 4, press, press, 0.7 + t * 0.9);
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
