import type * as Phaser from 'phaser';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { GameSnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, type Pen } from './ArtSheet';
import { follow, pop } from './motion';
import { INK, PAINT } from './palette';
import { DEPTH, type View } from './View';

export type ButtonName = 'serve' | 'replay' | 'mute';

const FONT = '"Chalkboard SE", "Trebuchet MS", "Segoe Print", casual, sans-serif';

/** Serve, replay and mute. It only draws them and says which one is under a finger. */
export class UiView implements View {
  private readonly art: ArtSheet;
  private readonly buttons: Phaser.GameObjects.Container;
  private readonly serve: Phaser.GameObjects.Image;
  private readonly replay: Phaser.GameObjects.Image;
  private readonly soundOn: Phaser.GameObjects.Image;
  private readonly soundOff: Phaser.GameObjects.Image;
  private screen: Layout | null = null;
  private pressed: ButtonName | null = null;
  private press = 0;
  private serveShown = 0;
  private replayShown = 0;
  private servedFor = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, private readonly mute: MuteSwitch) {
    this.art = new ArtSheet(scene);
    this.art.add('serve', box(80, 34), drawServe);
    this.art.add('replay', box(36), drawReplay);
    this.art.add('on', box(26), (pen) => drawSpeaker(pen, true));
    this.art.add('off', box(26), (pen) => drawSpeaker(pen, false));
    this.serve = this.art.image('serve').setVisible(false);
    this.replay = this.art.image('replay').setVisible(false);
    this.soundOn = this.art.image('on');
    this.soundOff = this.art.image('off');
    this.buttons = scene.add.container(0, 0, [this.serve, this.replay, this.soundOn, this.soundOff]);
    this.buttons.setDepth(DEPTH.ui);
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.art.paint(layout.density);
    this.serve.setPosition(layout.serve.x, layout.serve.y);
    this.replay.setPosition(layout.replay.x, layout.replay.y);
    this.soundOn.setPosition(layout.mute.x, layout.mute.y);
    this.soundOff.setPosition(layout.mute.x, layout.mute.y);
  }

  /** The visible button at this point of the screen, in CSS pixels. */
  buttonAt(x: number, y: number): ButtonName | null {
    if (!this.screen) return null;
    if (onButton(this.screen.mute, x, y)) return 'mute';
    if (this.serve.visible && onButton(this.screen.serve, x, y)) return 'serve';
    if (this.replay.visible && onButton(this.screen.replay, x, y)) return 'replay';
    return null;
  }

  setPressed(button: ButtonName | null): void {
    this.pressed = button;
  }

  update({ phase, foamStage }: GameSnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    this.press = follow(this.press, this.pressed ? 1 : 0, 0.03, dt);
    this.serveShown = phase === 'whisk' ? Math.min(1, this.serveShown + dt * 4) : 0;
    this.servedFor = phase === 'served' ? this.servedFor + dt : 0;
    const ready = this.servedFor >= TUNING.serve.replayDelay;
    this.replayShown = ready ? Math.min(1, this.replayShown + dt * 4) : 0;

    // At silky foam the button breathes a little. It never insists.
    const glow = foamStage === 3 ? 1 + 0.025 * Math.sin(this.clock * 3) : 1;
    this.show(this.serve, 'serve', this.serveShown, glow);
    this.show(this.replay, 'replay', this.replayShown, 1);
    this.show(this.soundOn, 'mute', this.mute.muted ? 0 : 1, 1);
    this.show(this.soundOff, 'mute', this.mute.muted ? 1 : 0, 1);
  }

  destroy(): void {
    this.buttons.destroy();
    this.art.destroy();
  }

  private show(image: Phaser.GameObjects.Image, name: ButtonName, shown: number, size: number): void {
    image.setVisible(shown > 0);
    if (shown === 0) return;
    const squeeze = this.pressed === name ? 1 - 0.08 * this.press : 1;
    image.setScale(this.art.unit * size * squeeze * pop(shown));
  }
}

function drawServe(pen: Pen): void {
  const pill = (y: number) => {
    pen.beginPath();
    pen.arc(-48, y, 25, Math.PI / 2, -Math.PI / 2);
    pen.arc(48, y, 25, -Math.PI / 2, Math.PI / 2);
    pen.closePath();
  };
  pill(4);
  finish(pen, PAINT.matchaDark, INK, 2.8);
  pill(0);
  finish(pen, PAINT.foam, INK, 2.8);
  pen.font = `bold 24px ${FONT}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = INK;
  pen.fillText('Serve', 0, 1);
}

function drawDisc(pen: Pen, radius: number): void {
  ellipse(pen, 0, 3, radius, radius);
  finish(pen, PAINT.creamShade, INK, 2.6);
  ellipse(pen, 0, 0, radius, radius);
  finish(pen, PAINT.cream, INK, 2.6);
}

function drawReplay(pen: Pen): void {
  drawDisc(pen, 30);
  pen.beginPath();
  pen.arc(0, 0, 13, -Math.PI * 0.25, Math.PI * 1.35);
  finish(pen, null, INK, 4.5);
  pen.beginPath();
  pen.moveTo(2, -16);
  pen.lineTo(-2.5, -5);
  pen.lineTo(-9.5, -18);
  pen.closePath();
  finish(pen, INK, INK, 2);
}

function drawSpeaker(pen: Pen, on: boolean): void {
  drawDisc(pen, 21);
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
