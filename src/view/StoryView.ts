import type * as Phaser from 'phaser';
import type { DayPlan } from '../config/content';
import { type Box, type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, finish } from './ArtSheet';
import { follow, smooth } from './motion';
import { picture } from './pictures';
import { COLOUR, INK } from './palette';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;

/** The opening picture with one short line at a time. A tap anywhere goes on. */
export class StoryView implements DayView {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly image: Phaser.GameObjects.Image;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly words: Phaser.GameObjects.Text;
  private readonly skip: Phaser.GameObjects.Text;
  private readonly next: Phaser.GameObjects.Image;
  private skipBox: Box = { x: 0, y: 0, w: 0, h: 0 };
  private nextY = 0;
  private line = -1;
  private lineAge = 0;
  private clock = 0;
  private open = false;

  constructor(scene: Phaser.Scene, private readonly days: readonly DayPlan[]) {
    this.art = new ArtSheet(scene);
    this.art.add('next', box(12), (pen) => {
      pen.beginPath();
      pen.moveTo(-7, -4);
      pen.lineTo(7, -4);
      pen.lineTo(0, 6);
      pen.closePath();
      finish(pen, INK, INK, 3);
    });
    this.back = scene.add.graphics();
    this.image = picture(scene, 'story-truck');
    this.panel = scene.add.graphics();
    this.words = label(scene, 19).setLineSpacing(7);
    this.skip = label(scene, 15).setText('Skip');
    this.next = this.art.image('next');
    this.space = scene.add
      .container(0, 0, [this.back, this.image, this.panel, this.words, this.skip, this.next])
      .setDepth(DEPTH.story)
      .setVisible(false);
  }

  layout({ width, height, stage, safe, density, mute }: Layout): void {
    this.art.paint(density);
    sharpen([this.words, this.skip], density);
    const { back, image, panel } = this;
    back.clear().fillStyle(COLOUR.woodLight).fillRect(0, 0, width, height);
    // Fills a phone completely. On wide screens the picture stays a portrait in the middle.
    const viewWidth = Math.max(stage.w + stage.x * 2 > stage.w * 1.35 ? stage.w : width, 1);
    image.setScale(Math.max(viewWidth / image.width, height / image.height)).setPosition(width / 2, height / 2);

    const w = Math.min(stage.w - 32, 420);
    const h = Math.max(116, Math.min(150, stage.h * 0.2));
    const top = height - safe.bottom - 20 - h;
    panel.clear();
    panel.fillStyle(COLOUR.paper).fillRoundedRect((width - w) / 2, top, w, h, 20);
    panel.lineStyle(3, COLOUR.ink).strokeRoundedRect((width - w) / 2, top, w, h, 20);
    this.words.setPosition(width / 2, top + h / 2 - 4).setWordWrapWidth(w - 44);
    this.nextY = top + h - 18;
    this.next.setPosition(width / 2 + w / 2 - 24, this.nextY);

    this.skipBox = { x: stage.x + 46, y: mute.y, w: 72, h: 44 };
    panel.fillStyle(COLOUR.paper).fillRoundedRect(this.skipBox.x - 32, mute.y - 17, 64, 34, 17);
    panel.lineStyle(2.6, COLOUR.ink).strokeRoundedRect(this.skipBox.x - 32, mute.y - 17, 64, 34, 17);
    this.skip.setPosition(this.skipBox.x, mute.y);
  }

  /** Lies over the truck, even if it is just fading out. */
  get visible(): boolean {
    return this.space.visible;
  }

  onSkip(x: number, y: number): boolean {
    return this.open && onButton(this.skipBox, x, y);
  }

  update({ screen, storyLine, day }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const opens = screen === 'story' && !this.open;
    this.open = screen === 'story';
    if (opens) {
      this.space.setVisible(true).setAlpha(1);
      this.line = -1;
    }
    if (!this.open) {
      if (!this.space.visible) return;
      this.space.setAlpha(this.space.alpha - dt * ui.storyFade);
      if (this.space.alpha <= 0) this.space.setVisible(false);
      return;
    }
    this.clock += dt;
    if (storyLine !== this.line) {
      this.line = storyLine;
      this.lineAge = 0;
      this.words.setText(this.days.find((plan) => plan.day === day)?.story[storyLine] ?? '');
    }
    this.lineAge = Math.min(1, this.lineAge + dt * ui.lineSpeed);
    this.words.setAlpha(smooth(this.lineAge));
    this.next.setAlpha(follow(this.next.alpha, this.lineAge === 1 ? 1 : 0, ui.nextLag, dt));
    this.next.y = this.nextY + Math.sin(this.clock * ui.nextBob) * ui.nextRise;
  }

  destroy(): void {
    this.space.destroy();
    this.art.destroy();
  }
}

