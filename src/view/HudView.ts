import type * as Phaser from 'phaser';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { follow } from './motion';
import { coinsInTheAir } from './payout';
import { picture, scaleFor } from './pictures';
import { INK, PAINT } from './palette';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

/** Room for the number of coins beside the coin. */
const AMOUNT_WIDTH = 50;

/** The purse and the sound button. */
export class HudView implements DayView {
  private readonly art: ArtSheet;
  private readonly purse: Phaser.GameObjects.Container;
  private readonly coin: Phaser.GameObjects.Image;
  private readonly amount: Phaser.GameObjects.Text;
  private readonly soundOn: Phaser.GameObjects.Image;
  private readonly soundOff: Phaser.GameObjects.Image;
  private screen: Layout | null = null;
  private shownCoins = 0;
  private written = -1;
  private pressed = false;
  private squeeze = 0;

  constructor(scene: Phaser.Scene, private readonly mute: MuteSwitch) {
    const art = (this.art = new ArtSheet(scene));
    art.add('pill', box(52, 22), (pen) => {
      pen.beginPath();
      pen.roundRect(-49, -19, 98, 38, 19);
      finish(pen, PAINT.cream, INK, 2.6);
    });
    art.add('on', box(24), (pen) => drawSpeaker(pen, true));
    art.add('off', box(24), (pen) => drawSpeaker(pen, false));
    this.coin = picture(scene, 'coin').setPosition(-30, 0);
    this.amount = label(scene, 20).setPosition(13, 0);
    this.purse = scene.add.container(0, 0, [art.image('pill'), this.coin, this.amount]).setDepth(DEPTH.ui);
    this.soundOn = art.image('on').setDepth(DEPTH.mute);
    this.soundOff = art.image('off').setDepth(DEPTH.mute);
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.art.paint(layout.density);
    sharpen([this.amount], layout.density);
    this.purse.setPosition(layout.purse.x, layout.purse.y);
    this.coin.setScale(scaleFor(this.coin, 28));
    this.soundOn.setPosition(layout.mute.x, layout.mute.y);
    this.soundOff.setPosition(layout.mute.x, layout.mute.y);
  }

  onMute(x: number, y: number): boolean {
    return this.screen !== null && onButton(this.screen.mute, x, y);
  }

  setPressed(pressed: boolean): void {
    this.pressed = pressed;
  }

  update({ coins, screen, guests }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    // Coins are counted when they land, not when the bowl is handed over.
    const landed = coins - coinsInTheAir(guests);
    this.shownCoins = follow(this.shownCoins, landed, TUNING.ui.countLag, dt);
    const whole = Math.round(this.shownCoins);
    if (whole !== this.written) {
      this.amount.setText(String((this.written = whole))).setScale(1);
      // A big fortune is written smaller, so it stays clear of the coin.
      this.amount.setScale(Math.min(1, AMOUNT_WIDTH / this.amount.width));
    }
    this.purse.setVisible(screen === 'service');

    this.squeeze = follow(this.squeeze, this.pressed ? 1 : 0, TUNING.ui.pressLag, dt);
    this.soundOn.setVisible(!this.mute.muted).setScale(this.art.unit * (1 - TUNING.ui.pressDepth * this.squeeze));
    this.soundOff.setVisible(this.mute.muted).setScale(this.art.unit * (1 - TUNING.ui.pressDepth * this.squeeze));
  }

  destroy(): void {
    this.purse.destroy();
    this.soundOn.destroy();
    this.soundOff.destroy();
    this.art.destroy();
  }
}

function drawSpeaker(pen: Pen, on: boolean): void {
  ellipse(pen, 0, 0, 21, 21);
  finish(pen, PAINT.cream, INK, 2.6);
  pen.beginPath();
  pen.moveTo(-12, -4);
  pen.lineTo(-7, -4);
  pen.lineTo(0, -10);
  pen.lineTo(0, 10);
  pen.lineTo(-7, 4);
  pen.lineTo(-12, 4);
  pen.closePath();
  finish(pen, INK, INK, 2);
  pen.beginPath();
  if (on) {
    pen.arc(1, 0, 6, -0.8, 0.8);
    pen.moveTo(1 + 11 * Math.cos(-0.8), 11 * Math.sin(-0.8));
    pen.arc(1, 0, 11, -0.8, 0.8);
  } else {
    pen.moveTo(5, -4);
    pen.lineTo(12, 4);
    pen.moveTo(12, -4);
    pen.lineTo(5, 4);
  }
  finish(pen, null, INK, 2.6);
}
