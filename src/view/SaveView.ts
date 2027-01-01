import type * as Phaser from 'phaser';
import { onButton } from '../config/layout';
import type { DaySnapshot } from '../shared/types';
import { continueAt } from './homeLayout';
import { Page } from './Page';
import { PAINT } from './palette';
import { BUTTONS, CARDS, FOOT, HEADING, PLACE, RESTORE, STATUS, TITLE } from './saveLayout';
import { DEPTH } from './View';

/** Can also lie over Settings or a paused day. Back returns to exactly that page. */
export class SaveView extends Page {
  private readonly place: Phaser.GameObjects.Text;
  private readonly status: Phaser.GameObjects.Text;
  private readonly last: Phaser.GameObjects.Text;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly buttons: ReturnType<SaveView['makeButton']>[];

  constructor(scene: Phaser.Scene) {
    super(scene, 'Save & load', TITLE);
    this.back.getAt<Phaser.GameObjects.Text>(1).setFontSize(17);
    this.shade.setDepth(DEPTH.dayEnd + 4);
    this.panel.setDepth(DEPTH.dayEnd + 5);
    this.place = this.write(PLACE.size, PLACE.x, PLACE.y, '');
    this.status = this.write(STATUS.size, STATUS.x, STATUS.y, '');
    this.panel.add([this.place, this.status]);
    for (const { x, y, w, h, word, fill } of CARDS) {
      this.card(word, w, h, 18, fill, 2.2);
      this.panel.add([this.art.image(word).setPosition(x, y), this.write(HEADING.size, x, HEADING.y, word)]);
    }
    this.last = this.write(FOOT.size, CARDS[0].x, FOOT.y, '');
    this.hint = this.write(FOOT.size, CARDS[1].x, FOOT.y, 'You’ll see both games first.');
    this.buttons = BUTTONS.map((place) => this.makeButton(place));
    this.panel.add([this.last, this.hint, ...this.buttons.map(({ body }) => body)]);
  }

  showGame(day: DaySnapshot, last: number | undefined, before: boolean, blocked: boolean, practice = false): void {
    this.place.setText(continueAt(day.stop, day.day, 'service'));
    this.status.setText(practice ? 'Practice game · Autosave and loading are off' : blocked ? 'This browser can’t save your game. Keep a copy.' : 'Your game saves by itself');
    this.tellCopy(last);
    this.hint.setVisible(!before && !practice);
    for (const { place, body } of this.buttons) if (place === RESTORE) body.setVisible(before);
    this.show();
  }

  tellCopy(day?: number): void {
    this.last.setText(day ? `Last copy: day ${day}` : 'No copy yet');
  }

  protected touch(x: number, y: number): string | null {
    for (const { place, body } of this.buttons) if (body.visible && onButton(place, x, y, this.scale)) return place.name;
    return null;
  }

  protected animate(_day: DaySnapshot, dt: number): void {
    for (const { place, body } of this.buttons) this.press(body, place.name, dt);
  }

  private makeButton(place: typeof BUTTONS[number]) {
    const { x, y, name, word, w, h, size } = place;
    const body = this.scene.add.container(x, y);
    const main = name === 'set-code' || name === 'set-load';
    if (place === RESTORE) this.card(name, RESTORE.faceW, RESTORE.faceH, RESTORE.faceH / 2, PAINT.paper, 1.8);
    else this.card(name, w, h, h / 2, main ? PAINT.matcha : PAINT.cream, 2.7);
    body.add(this.art.image(name));
    const label = this.write(size, 0, 0, word);
    label.setScale(Math.min(1, ((place === RESTORE ? RESTORE.faceW : w) - 18) / label.width), 1);
    body.add(label);
    return { place, body };
  }
}
