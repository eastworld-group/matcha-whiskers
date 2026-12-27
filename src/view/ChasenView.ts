import type * as Phaser from 'phaser';
import type { Layout, Standing } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { clamp01, follow, lerp } from './motion';
import { picture, scaleFor } from './pictures';
import { DEPTH, type DayView } from './View';

const motion = TUNING.chasen;
const TAU = Math.PI * 2;
type Pose = 'chasen-idle' | 'chasen-blink' | 'chasen-happy' | 'chasen-sleep';

export class ChasenView implements DayView {
  private readonly body: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  /** One more for each cushion level. */
  private readonly cushions: Phaser.GameObjects.Image[] = [];
  private readonly offs: (() => void)[];
  private place!: Standing;
  private pose: Pose = 'chasen-idle';
  private clock = 0;
  private quiet = 0;
  private side = 1;
  private swing = 0;
  private happy = 0;
  private surprise = 0;
  private hop = 0;
  private blinkIn: number = motion.blinkGap[0];
  private whisking = false;
  private lastX = 0;
  private lastY = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    for (let i = 1; i < TUNING.upgrades.cushions.power.length; i++) {
      this.cushions.push(picture(scene, 'cushion').setDepth(DEPTH.chasen).setVisible(false));
    }
    // At equal depth Phaser draws in insertion order, so the tail joins behind the apron.
    this.tail = picture(scene, 'chasen-tail').setDepth(DEPTH.chasen).setVisible(false);
    this.body = picture(scene, this.pose).setDepth(DEPTH.chasen).setVisible(false);
    const wake = () => (this.quiet = 0);
    this.offs = [
      bus.on('firstTouch', wake),
      bus.on('notYet', wake),
      bus.on('sift', wake),
      bus.on('pourStart', wake),
      bus.on('pourEnd', ({ nearLine }) => {
        wake();
        if (nearLine) this.cheer(motion.happySmall);
      }),
      bus.on('stroke', () => {
        wake();
        this.side = -this.side;
      }),
      bus.on('splash', () => {
        wake();
        this.surprise = motion.surprisedSeconds;
        this.blinkIn = motion.blinkGap[0];
      }),
      bus.on('foamStage', ({ stage }) => {
        if (stage === 3) this.cheer(motion.happySilky);
      }),
      bus.on('guestServed', () => this.cheer(motion.happyServe)),
      bus.on('screen', () => {
        this.quiet = this.swing = this.happy = this.hop = this.surprise = 0;
        this.whisking = false;
      }),
    ];
  }

  layout({ cat }: Layout): void {
    this.place = cat;
  }

  update({ screen, bowl, upgrades }: DaySnapshot, dtMs: number): void {
    this.body.setVisible(screen !== 'story');
    this.tail.setVisible(screen !== 'story');
    const pile = screen === 'story' ? 0 : upgrades.cushions;
    for (let i = 0; i < this.cushions.length; i++) this.cushions[i]!.setVisible(i < pile);
    if (screen === 'story') return;

    const dt = dtMs / 1000;
    const { whisk, whisking, strokeSpeed } = bowl;
    const moved = whisking && (!this.whisking || whisk.x !== this.lastX || whisk.y !== this.lastY);
    this.whisking = whisking;
    this.lastX = whisk.x;
    this.lastY = whisk.y;
    this.quiet = screen === 'service' && !moved ? this.quiet + dt : 0;
    const asleep = this.quiet >= motion.sleepAfter;
    this.clock += dt * (asleep ? motion.sleepTempo : 1);
    this.happy = Math.max(0, this.happy - dt);
    this.surprise = Math.max(0, this.surprise - dt);
    this.hop = Math.max(0, this.hop - dt / motion.hopSeconds);
    this.blinkIn -= dt;
    if (this.blinkIn < -motion.blinkLength) {
      this.blinkIn = lerp(motion.blinkGap[0], motion.blinkGap[1], Math.random());
    }
    this.showPose(asleep);

    const { x, height } = this.place;
    const { cushionLift, cushionWidth } = TUNING.ui;
    const step = height * cushionLift;
    for (let i = 0; i < pile; i++) {
      const cushion = this.cushions[i]!;
      cushion.setScale((height * cushionWidth) / cushion.width);
      cushion.setPosition(x, this.place.y - i * step - cushion.displayHeight * 0.3);
    }
    const y = this.place.y - pile * step;
    const base = y - Math.sin(Math.PI * this.hop) * height * motion.hopHeight;
    const breath = Math.sin(this.clock * TAU / motion.breathSeconds) * motion.breathSize;
    const scale = scaleFor(this.body, height);
    this.body.setPosition(x, base).setScale(scale, scale * (1 + breath));

    const energy = whisking ? clamp01(strokeSpeed / TUNING.stroke.splashAbove) : 0;
    this.swing = follow(this.swing, this.side * energy, motion.follow, dt);
    const sway = Math.sin(this.clock * TAU / motion.tailSeconds) * motion.tailSway;
    this.tail.setPosition(x + height * motion.tailX, base + height * motion.tailY)
      .setScale(scaleFor(this.tail, height * motion.tailHeight))
      .setRotation(sway - this.swing * motion.tailSwing);
  }

  private showPose(asleep: boolean): void {
    let next: Pose = 'chasen-idle';
    if (asleep) next = 'chasen-sleep';
    else if (this.surprise > 0) next = 'chasen-blink';
    else if (this.happy > 0) next = 'chasen-happy';
    else if (this.blinkIn <= 0) next = 'chasen-blink';
    if (this.pose === next) return;
    this.pose = next;
    this.body.setTexture(next);
  }

  private cheer(seconds: number): void {
    this.quiet = 0;
    this.happy = Math.max(this.happy, seconds);
    this.hop = 1;
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.tail.destroy();
    this.body.destroy();
    for (const cushion of this.cushions) cushion.destroy();
  }
}
