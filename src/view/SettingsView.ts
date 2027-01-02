import type * as Phaser from 'phaser';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { onButton, PAGE } from '../config/layout';
import { TUNING } from '../config/tuning';
import { VERSION_LINE } from '../config/version';
import { offlineStatus } from '../game/page';
import type { DaySnapshot } from '../shared/types';
import { type ArtSheet, box, finish } from './ArtSheet';
import { CALM, follow } from './motion';
import { Page } from './Page';
import { INK, PAINT } from './palette';
import { Crisp } from './pictures';
import { ACTIONS, ANSWERS, GAME, LINES, QUESTION, ROWS, TITLE, TRACK } from './settingsLayout';

const { board } = TUNING;

/** The little loudspeaker, also for the pause page. */
export function drawSpeaker(art: ArtSheet): void {
  art.add('speaker', box(24), (pen) => {
    pen.beginPath();
    pen.moveTo(-17, -6);
    pen.lineTo(-10, -6);
    pen.lineTo(0, -14);
    pen.lineTo(0, 14);
    pen.lineTo(-10, 6);
    pen.lineTo(-17, 6);
    pen.closePath();
    finish(pen, PAINT.glaze, INK, 2.6);
    for (const radius of [9, 16]) {
      pen.beginPath();
      pen.arc(1, 0, radius, -0.8, 0.8);
      finish(pen, null, INK, 3);
    }
  });
}

/** Sound, music and vibration, the code that moves a game to another phone, and starting over. */
export class SettingsView extends Page {
  private readonly small: Crisp;
  private readonly offline: Phaser.GameObjects.Text;
  private readonly switches: ReturnType<SettingsView['makeSwitch']>[];
  private readonly actions: ReturnType<SettingsView['makeButton']>[];
  private readonly answers: ReturnType<SettingsView['makeButton']>[];
  private readonly question: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, private readonly mute: MuteSwitch) {
    super(scene, 'Settings', TITLE);
    this.back.getAt<Phaser.GameObjects.Text>(1).setFontSize(17);
    const { panel, art } = this;
    this.small = new Crisp(scene);
    this.offline = this.write(15, -28, TITLE.y, '');
    panel.add(this.offline);
    this.card('row', ROWS[0].w, ROWS[0].h, 18, '#fffdf6', 2.2);
    this.card('off', TRACK.w, TRACK.h, TRACK.h / 2, PAINT.creamShade, 2.5);
    this.card('on', TRACK.w, TRACK.h, TRACK.h / 2, PAINT.matcha, 2.5);
    this.card('knob', 31, 31, 16, PAINT.cream, 2);
    drawSpeaker(art);
    this.switches = ROWS.map((row) => this.makeSwitch(row));
    this.card('game', GAME.w, GAME.h, 18, PAINT.foamLight, 2.2);
    panel.add([
      ...this.switches.map(({ body }) => body), art.image('game').setPosition(GAME.x, GAME.y),
      this.write(21, GAME.x, LINES.title, 'Your game'), this.write(17, GAME.x, LINES.words, 'Keep a copy or load one here.'),
      this.write(14, GAME.x, LINES.version, VERSION_LINE),
    ]);
    this.actions = ACTIONS.map((place) => this.makeButton(place));
    panel.add(this.actions.map(({ body }) => body));

    this.card('veil', PAGE.w, PAGE.h, 24, PAINT.paper, 0);
    this.card('question', QUESTION.w, QUESTION.h, 23, '#fffdf6', 3);
    this.answers = ANSWERS.map((place) => this.makeButton(place));
    this.question = scene.add.container(0, 0, [
      art.image('veil').setAlpha(board.veil), art.image('question'),
      this.write(22, 0, -96, 'Start from the first day?'), this.write(17, 0, -58, 'Your stars, coins and friends begin again.'),
      ...this.answers.map(({ body }) => body),
    ]).setVisible(false);
    panel.add(this.question);
  }

  get asking(): boolean { return this.question.visible; }

  ask(on: boolean): void {
    this.question.setVisible(on);
  }

  override close(): void {
    this.ask(false);
    super.close();
  }

  override destroy(): void {
    this.small.destroy();
    super.destroy();
  }

  /** The question covers Back too. */
  override buttonAt(x: number, y: number): string | null {
    const button = super.buttonAt(x, y);
    return this.question.visible && button === 'page-close' ? null : button;
  }

  protected touch(x: number, y: number): string | null {
    if (!this.question.visible) {
      for (const { row, available } of this.switches) if (available && onButton(row, x, y, this.scale)) return row.name;
    }
    for (const { place } of this.question.visible ? this.answers : this.actions) {
      if (onButton(place, x, y, this.scale)) return place.name;
    }
    return null;
  }

  protected animate(_day: DaySnapshot, dt: number): void {
    if (!this.open) this.ask(false);
    if (this.offline.text !== offlineStatus()) this.offline.setText(offlineStatus());
    this.small.paint(this.sharpness);
    for (const one of this.switches) {
      const { row, body, available, face, knob, word } = one;
      const on = row.key === 'sound' ? !this.mute.muted : this.mute[row.key];
      body.setAlpha(!available || (this.mute.muted && row.key !== 'sound' && row.key !== 'swipe' && row.key !== 'shared') ? board.pale : 1);
      if (!available) continue;
      const end = TRACK.x + (on ? TRACK.travel : -TRACK.travel);
      if (one.on !== on) {
        if (one.on === null || CALM) knob.x = end;
        one.on = on;
        this.art.use(face, on ? 'on' : 'off');
        word.setText(on ? 'On' : 'Off').setX(TRACK.x + (on ? -1 : 1) * TRACK.h / 2);
      }
      knob.x = follow(knob.x, end, board.slideLag, dt);
      this.press(body, row.name, dt);
    }
    for (const { place, body } of this.question.visible ? this.answers : this.actions) this.press(body, place.name, dt);
  }

  private makeSwitch(row: typeof ROWS[number]) {
    const { art } = this;
    const available = row.key !== 'shake' || typeof navigator.vibrate === 'function';
    const icon = row.icon === 'speaker' ? art.image(row.icon) : this.small.image(row.icon, 43, 44);
    const detail = row.key === 'shared' ? 'Two cats per table' : row.key === 'swipe' ? 'Swipe or tap twice' : '';
    if (detail) icon.setOrigin(0.5);
    const face = art.image('off').setX(TRACK.x).setVisible(available);
    const knob = art.image('knob').setVisible(available);
    const word = this.write(17, TRACK.x, 0, '');
    const body = this.scene.add.container(row.x, row.y, [
      art.image('row'), icon.setX(-118), this.write(detail ? 17 : 19, -86, available && !detail ? 0 : -10, row.word, 'left'), face, word, knob,
    ]);
    if (detail) body.add(this.write(14, -86, 11, detail, 'left'));
    if (!available) body.add(this.write(15, -86, 14, 'Not on this device', 'left'));
    return { body, row, available, face, word, knob, on: null as boolean | null };
  }

  private makeButton(place: typeof ACTIONS[number] | typeof ANSWERS[number]) {
    const { name, x, y, w, word } = place;
    const body = this.scene.add.container(x, y);
    if (name === 'set-over') {
      body.add([this.small.image('icon-again', 26).setX(-48), this.write(17, 15, 0, word)]);
    } else {
      const keep = name === 'set-no';
      const quiet = name === 'set-sure';
      const height = place.h;
      this.card(name, w, height, height / 2, keep || name === 'set-save' ? PAINT.matcha : PAINT.cream, quiet ? 2 : 2.7);
      body.add(this.art.image(name));
      if (name === 'set-save') body.add(this.small.image('icon-code', 38).setX(-83));
      body.add(this.write(keep || name === 'set-save' ? 20 : 17, name === 'set-save' ? 16 : 0, 0, word));
    }
    return { place, body };
  }
}
