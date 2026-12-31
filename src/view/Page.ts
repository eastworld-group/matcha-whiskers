import type * as Phaser from 'phaser';
import { type Layout, onButton, PAGE, pagePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, finish } from './ArtSheet';
import { follow, smooth } from './motion';
import { BACK, BACK_DRAWN, type Line, TITLE } from './pageLayout';
import { COLOUR, INK, PAINT } from './palette';
import { picture, scaleFor } from './pictures';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;

/** A page that lies over the evening or the home page until it is closed: the garden, the guest book, the map, the tasks and the settings. It is laid out once in units of `PAGE`. */
export abstract class Page implements DayView {
  protected readonly art: ArtSheet;
  protected readonly panel: Phaser.GameObjects.Container;
  protected readonly heading: Phaser.GameObjects.Text;
  protected readonly texts: Phaser.GameObjects.Text[] = [];
  protected held: string | null = null;
  protected shown = 0;
  protected open = false;
  private suspended = false;
  /** Canvas pixels per unit of the page. */
  protected sharpness = 1;
  protected readonly shade: Phaser.GameObjects.Graphics;
  protected readonly back: Phaser.GameObjects.Container;
  protected scale = 1;
  private centreX = 0;
  private centreY = 0;

  constructor(protected readonly scene: Phaser.Scene, title: string, at: Line = TITLE) {
    const art = (this.art = new ArtSheet(scene));
    this.card('page', PAGE.w, PAGE.h, 24, PAINT.paper, 3.4);
    this.card('close', BACK_DRAWN.w, BACK_DRAWN.h, BACK_DRAWN.h / 2, PAINT.cream, 3);
    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd + 2).setVisible(false);
    this.heading = this.write(20, at.x, at.y, title, 'left');
    this.panel = scene.add.container(0, 0, [art.image('page'), this.heading]).setDepth(DEPTH.dayEnd + 3).setVisible(false);
    this.back = scene.add.container(BACK.x, BACK.y, [art.image('close'), this.write(16, 0, 0, 'Back')]);
    this.panel.add(this.back);
  }

  /** Lies over the evening, even if it is just closing. */
  get visible(): boolean {
    return !this.suspended && (this.open || this.shown > 0);
  }

  show(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  layout(layout: Layout): void {
    const { width, height, density } = layout;
    const { x, y, scale } = pagePlace(layout);
    this.scale = scale;
    this.centreX = x;
    this.centreY = y;
    this.sharpness = scale * density;
    this.art.paint(this.sharpness);
    sharpen(this.texts, this.sharpness);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.9).fillRect(0, 0, width, height);
  }

  /** The button under the finger, or 'none' for the page itself: nothing below it may be touched. */
  buttonAt(x: number, y: number): string | null {
    if (!this.open || this.shown < 1 || this.suspended) return null;
    const px = (x - this.centreX) / this.scale;
    const py = (y - this.centreY) / this.scale;
    return onButton(BACK, px, py, this.scale) ? 'page-close' : this.touch(px, py);
  }

  update(day: DaySnapshot, dtMs: number): void {
    // A replay is a temporary cover. Keep the selected chapter and ticket.
    this.suspended = !!day.film?.again && this.open;
    if (this.suspended) {
      this.shade.setVisible(false);
      this.panel.setVisible(false);
      return;
    }
    const dt = dtMs / 1000;
    if (day.screen !== 'dayEnd' && !day.home && !day.paused) this.open = false;
    this.shown = this.open ? Math.min(1, this.shown + dt * ui.panelIn * 1.6) : Math.max(0, this.shown - dt * ui.panelOut);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    if (this.shown === 0) return;
    this.panel.setPosition(this.centreX, this.centreY + (1 - smooth(this.shown)) * ui.panelRise).setScale(this.scale).setAlpha(this.shown);
    this.press(this.back, 'page-close', dt);
    this.animate(day, dt);
  }

  destroy(): void {
    this.shade.destroy();
    this.panel.destroy();
    this.art.destroy();
  }

  protected abstract touch(x: number, y: number): string | null;
  protected abstract animate(day: DaySnapshot, dt: number): void;

  protected press(button: Phaser.GameObjects.Container, name: string, dt: number, size = 1): void {
    button.setScale(follow(button.scaleX, size * (this.held === name ? 1 - ui.pressDepth : 1), ui.pressLag, dt));
  }

  protected card(name: string, w: number, h: number, radius: number, fill: string | null, line: number, ink: string = INK): void {
    this.art.add(name, box(w / 2 + line, h / 2 + line), (pen) => {
      pen.beginPath();
      pen.roundRect(-w / 2, -h / 2, w, h, radius);
      finish(pen, fill, ink, line);
    });
  }

  protected write(size: number, x: number, y: number, text: string, align: 'left' | 'center' = 'center'): Phaser.GameObjects.Text {
    const made = label(this.scene, size, align).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }

  protected coin(x: number, y: number, size: number): Phaser.GameObjects.Image {
    const coin = picture(this.scene, 'coin').setPosition(x, y);
    return coin.setScale(scaleFor(coin, size));
  }
}
