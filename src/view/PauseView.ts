import type * as Phaser from 'phaser';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { onButton, PAGE } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { follow } from './motion';
import { Page } from './Page';
import { AGAIN, ANSWERS, buttonsFor, GO, HOME, type PauseButton, QUESTION, RECIPES, RETURN, goalRows, ROWS, SAVED, SKIP, TITLE, TRACK } from './pauseLayout';
import { box } from './ArtSheet';
import { drawHeart } from './hearts';
import { PAINT } from './palette';
import { Crisp } from './pictures';
import { drawSpeaker } from './SettingsView';

const { board } = TUNING;
type Button = { readonly place: PauseButton; readonly body: Phaser.GameObjects.Container };
export const SAVE_LINK = { x: SAVED.x + 166, y: SAVED.y, w: 380, h: 56 };

/** The calm page that lies over a stopped day or story. It opens and closes with `DaySnapshot.paused`. */
export class PauseView extends Page {
  private readonly small: Crisp;
  private readonly buttons: readonly Button[];
  private readonly answers: readonly Button[];
  private readonly rows: ReturnType<PauseView['makeRow']>[];
  private readonly question: Phaser.GameObjects.Container;
  private readonly goals: ReturnType<PauseView['makeGoals']>;
  private readonly saved: Phaser.GameObjects.Text;
  private now: readonly PauseButton[] = [];

  constructor(scene: Phaser.Scene, private readonly mute: MuteSwitch) {
    super(scene, 'Paused', TITLE);
    const { panel, art } = this;
    this.back.getAt<Phaser.GameObjects.Text>(1).setText('Goals');
    this.back.setVisible(false);
    this.small = new Crisp(scene);
    this.card('save-link', SAVE_LINK.w, 44, 22, PAINT.foamLight, 2);
    this.saved = this.write(17, SAVE_LINK.x, SAVE_LINK.y, '');
    panel.add(art.image('save-link').setPosition(SAVE_LINK.x, SAVE_LINK.y));
    this.card('row', ROWS[0].w, ROWS[0].h, 18, '#fffdf6', 2.2);
    this.card('off', TRACK.w, TRACK.h, TRACK.h / 2, PAINT.creamShade, 2.5);
    this.card('on', TRACK.w, TRACK.h, TRACK.h / 2, PAINT.matcha, 2.5);
    this.card('knob', 31, 31, 16, PAINT.cream, 2);
    drawSpeaker(art);
    this.rows = ROWS.map((row) => this.makeRow(row));
    this.buttons = [GO, HOME, AGAIN, RECIPES, SKIP].map((place) => this.makeButton(place));
    panel.add([this.saved, ...this.rows.map(({ body }) => body), ...this.buttons.map(({ body }) => body)]);

    this.card('veil', PAGE.w, PAGE.h, 24, PAINT.paper, 0);
    this.card('question', QUESTION.w, QUESTION.h, 23, '#fffdf6', 3);
    this.answers = ANSWERS.map((place) => this.makeButton(place));
    this.question = scene.add.container(0, 0, [
      art.image('veil').setAlpha(board.veil), art.image('question'),
      this.write(22, 0, -62, 'Start this day again?'), this.write(17, 0, -23, 'The first guest comes once more. Your coins stay.'),
      ...this.answers.map(({ body }) => body),
    ]).setVisible(false);
    panel.add(this.question);
    this.goals = this.makeGoals();
  }

  private makeGoals() {
    const { scene, art } = this;
    const page = scene.add.container().setVisible(false);
    this.panel.add(page);
    this.card('progress', 572, 43, 18, '#fffdf6', 2);
    this.card('reached', 572, 43, 18, PAINT.foam, 2);
    this.card('return', RETURN.w, 48, 24, PAINT.matcha, 3);
    art.add('heart', box(18), pen => drawHeart(pen, 14, PAINT.heart));
    const title = this.write(23, 0, -135, '');
    page.add([art.image('page'), title]);
    const rows = [-85, -36, 13, 62].map((y, i) => {
      const face = art.image('progress').setY(y);
      const icon = i === 3 ? art.image('heart') : this.small.image('star', 32);
      const empty = i === 3 ? null : this.small.image('star-empty', 32).setPosition(-251, y);
      const words = this.write(18, -218, y, '', 'left');
      const tally = this.write(19, 232, y, '');
      page.add([face, icon.setPosition(-251, y), words, tally]);
      if (empty) page.add(empty);
      return { face, icon, empty, words, tally };
    });
    const caption = this.write(19, 0, 0, '');
    const button = scene.add.container(RETURN.x, RETURN.y, [art.image('return'), caption]);
    page.add(button);
    return { page, title, rows, button, caption, direct: false };
  }

  showGoals(day: DaySnapshot, direct: boolean): void {
    if (!day.paused || day.screen !== 'service' || day.tasting) return;
    const goals = this.goals;
    goals.direct = direct;
    goals.caption.setText(direct ? 'Continue' : 'Back to pause');
    goals.title.setText(`Day ${day.day} · Today’s goals`);
    goalRows(day).forEach(({ text, have, count }, i) => {
      const { face, icon, empty, words, tally } = goals.rows[i]!;
      const done = have >= count;
      this.art.use(face, done ? 'reached' : 'progress');
      empty?.setVisible(!done);
      icon.setVisible(!empty || done);
      words.setText(text).setScale(Math.min(1, 392 / words.width), 1);
      tally.setText(`${Math.min(have, count)}/${count}`);
    });
    goals.page.setVisible(true);
  }

  get backAction(): 'stop-go' | 'stop-back' | 'stop-no' {
    if (this.goals.page.visible) return this.goals.direct ? 'stop-go' : 'stop-back';
    return this.question.visible ? 'stop-no' : 'stop-go';
  }

  hideGoals(): void {
    this.goals.page.setVisible(false);
  }

  ask(on: boolean): void {
    this.question.setVisible(on);
  }

  /** What stands beside the title. */
  tell(words: string): void {
    this.hideGoals();
    this.saved.setText(words).setScale(1);
    this.saved.setScale(Math.min(1, (SAVE_LINK.w - 22) / this.saved.width), 1);
  }

  /** Gone at once: another page is already there. */
  hide(): void {
    this.open = false;
    this.shown = 0;
    this.ask(false);
    this.hideGoals();
    this.shade.setVisible(false);
    this.panel.setVisible(false);
  }

  override buttonAt(x: number, y: number): string | null {
    const button = super.buttonAt(x, y);
    if (button !== 'page-close') return button;
    return this.back.visible && !this.question.visible && !this.goals.page.visible ? 'stop-goals' : null;
  }

  override update(day: DaySnapshot, dtMs: number): void {
    this.open = day.paused;
    if (day.paused) this.now = buttonsFor(day);
    super.update(day, dtMs);
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  protected touch(x: number, y: number): string | null {
    if (this.goals.page.visible) return onButton(RETURN, x, y, this.scale) ? this.backAction : null;
    const asks = this.question.visible;
    if (!asks && onButton(SAVE_LINK, x, y, this.scale)) return 'set-save';
    for (const { name, ...place } of asks ? ANSWERS : this.now) if (onButton(place, x, y, this.scale)) return name;
    if (!asks) for (const { name, ...place } of ROWS) if (onButton(place, x, y, this.scale)) return name;
    return null;
  }

  protected animate(day: DaySnapshot, dt: number): void {
    this.back.setVisible(day.screen === 'service' && !day.tasting);
    if (!this.open) this.ask(false);
    this.small.paint(this.sharpness);
    if (this.goals.page.visible) {
      this.press(this.goals.button, this.backAction, dt);
      return;
    }
    for (const { place, body } of this.buttons) {
      body.setVisible(this.now.includes(place));
      this.press(body, place.name, dt);
    }
    for (const { place, body } of this.answers) this.press(body, place.name, dt);
    for (const one of this.rows) {
      const { row, body, face, knob, word } = one;
      const on = row.key === 'sound' ? !this.mute.muted : this.mute.music;
      body.setAlpha(row.key === 'music' && this.mute.muted ? board.pale : 1);
      if (one.on !== on) {
        if (one.on === null) knob.x = TRACK.x + (on ? TRACK.travel : -TRACK.travel);
        one.on = on;
        this.art.use(face, on ? 'on' : 'off');
        word.setText(on ? 'On' : 'Off').setX(TRACK.x + (on ? -1 : 1) * TRACK.h / 2);
      }
      knob.x = follow(knob.x, TRACK.x + (on ? TRACK.travel : -TRACK.travel), board.slideLag, dt);
      this.press(body, row.name, dt);
    }
  }

  private makeRow(row: (typeof ROWS)[number]) {
    const { art } = this;
    const face = art.image('off').setX(TRACK.x);
    const knob = art.image('knob');
    const word = this.write(16, TRACK.x, 0, '');
    const icon = row.key === 'sound' ? art.image('speaker') : this.small.image('icon-music', 40);
    const body = this.scene.add.container(row.x, row.y, [art.image('row'), icon.setPosition(-78, -18), this.write(18, -78, 28, row.word), face, word, knob]);
    return { body, row, face, word, knob, on: null as boolean | null };
  }

  private makeButton(place: PauseButton): Button {
    const { name, x, y, w, h, word } = place;
    const body = this.scene.add.container(x, y);
    const big = place === GO;
    const main = big || name === 'stop-no';
    const drawn = h - 8;
    this.card(name, w, drawn, drawn / 2, main ? PAINT.matcha : PAINT.cream, main ? 3 : 2.6);
    body.add(this.art.image(name));
    const icon = place === HOME ? 'icon-house' : place === AGAIN ? 'icon-again' : null;
    const size = big ? 28 : place === HOME ? 23 : name === 'stop-sure' ? 15 : 17;
    const text = this.write(size, icon ? (place === HOME ? 18 : 16) : 0, 0, word);
    if (icon) body.add(this.small.image(icon, place === HOME ? 42 : 30).setX(place === HOME ? -46 : -94));
    body.add(text);
    return { place, body };
  }
}
