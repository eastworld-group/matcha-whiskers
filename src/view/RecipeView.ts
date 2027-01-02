import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { SWEETS } from '../config/cast';
import { PAIR_STEP, recipeFor } from '../config/content';
import { type Box, type Layout, onButton, pagePlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, GuestSnapshot, ItemId } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow, pop, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { fit, owned, picture, served, swap } from './pictures';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;

/** Only count visible slips. A cup already on its way needs no more work. */
export function ordersFor(item: ItemId, guests: readonly Pick<GuestSnapshot, 'stage' | 'thinking' | 'order'>[]): number {
  let count = 0;
  for (const guest of guests) {
    if (guest.stage !== 'waiting' || guest.thinking) continue;
    for (const part of guest.order) if (part.item === item && !part.sent) count++;
  }
  return count;
}
/** Everything is laid out once in page units, around the middle of the screen. */
const CARD = { w: 600, h: 292 };
const DISH = { x: -196, y: -14, w: 150, h: 140 };
const STEPS = { x: 92, y: -14, room: 392, w: 90, h: 132, most: 4 };
const GO: Box = { x: 92, y: 106, w: 196, h: 48 };
const TURN = { x: 326, y: -14, w: 46, h: 64 };
/** Seconds before a page can be closed, so the tap that ended the story does not close it, too. */
const LOOK = 0.45;

export type RecipeButton = 'recipe-close' | 'recipe-back' | 'recipe-on' | 'recipe-page';
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

/** One page that shows in pictures how something is made. It comes by itself for everything new, and from the button with the question mark. */
export class RecipeView implements DayView {
  private readonly art: ArtSheet;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly texts: Text[] = [];
  private readonly name: Text;
  private readonly tag: Phaser.GameObjects.Container;
  private readonly tagText: Text;
  private readonly holdHint: Text;
  private readonly dish: Image;
  private readonly pair: Phaser.GameObjects.Container;
  private readonly steps: { readonly body: Phaser.GameObjects.Container; readonly icon: Image; readonly rings: Image; readonly words: Text }[];
  private readonly arrows: readonly Image[];
  private readonly go: Phaser.GameObjects.Container;
  private readonly goText: Text;
  private readonly turns: readonly { readonly name: RecipeButton; readonly body: Phaser.GameObjects.Container; readonly place: Box }[];
  private place = { x: 0, y: 0, scale: 1 };
  private item: ItemId | null = null;
  private many = 0;
  private more = false;
  private open = false;
  private shown = 0;
  private age = 0;
  private held: string | null = null;

  constructor(scene: Phaser.Scene) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd - 2).setVisible(false);
    this.name = this.write(scene, 24, 92, -112, '');
    this.dish = picture(scene, 'usucha').setPosition(DISH.x, DISH.y);
    const tray = picture(scene, PAIR_STEP.icon).setOrigin(0.5).setPosition(-26, -18);
    const cup = picture(scene, 'usucha').setOrigin(0.5).setPosition(-26, -24);
    const paw = picture(scene, 'paw-button').setOrigin(0.5).setPosition(26, -21);
    tray.setScale(fit(tray, 32, 14));
    cup.setScale(fit(cup, 20, 17));
    paw.setScale(fit(paw, 25, 25));
    this.pair = scene.add.container(DISH.x, GO.y, [
      art.image('link').setY(-21), tray, cup, paw, this.write(scene, 13, 0, 15, PAIR_STEP.text),
    ]).setVisible(false);
    this.holdHint = this.write(scene, 16, DISH.x, GO.y, 'Hold the bowl\nor stir by hand').setVisible(false);
    this.tagText = this.write(scene, 15, 0, 0, '');
    this.tag = scene.add.container(DISH.x, -112, [art.image('tag'), this.tagText]);
    this.steps = Array.from({ length: STEPS.most }, (_, i) => {
      const icon = picture(scene, 'sifter');
      const rings = art.image('rings').setY(9).setVisible(false);
      const words = this.write(scene, 16, 0, 37, '').setWordWrapWidth(STEPS.w - 10);
      const number = this.write(scene, 15, -STEPS.w / 2 + 6, -STEPS.h / 2 + 6, String(i + 1));
      return { icon, rings, words, body: scene.add.container(0, STEPS.y, [art.image('step'), icon, rings, words, art.image('number').setPosition(number.x, number.y), number]) };
    });
    this.arrows = Array.from({ length: STEPS.most - 1 }, () => art.image('arrow').setY(STEPS.y - 14));
    this.goText = this.write(scene, 21, 0, 0, '');
    this.go = scene.add.container(GO.x, GO.y, [art.image('go'), this.goText]);
    this.turns = ([[-1, 'recipe-back'], [1, 'recipe-on']] as const).map(([side, name]) => ({
      name,
      body: scene.add.container(side * TURN.x, TURN.y, [art.image('turn').setFlipX(side < 0)]),
      place: { x: side * TURN.x, y: TURN.y, w: TURN.w, h: TURN.h },
    }));
    this.panel = scene.add
      .container(0, 0, [art.image('card'), art.image('dish').setPosition(DISH.x, DISH.y), this.dish, this.pair, this.holdHint, this.tag, this.name, ...this.steps.map(({ body }) => body), ...this.arrows, this.go, ...this.turns.map(({ body }) => body)])
      .setDepth(DEPTH.dayEnd - 1)
      .setVisible(false);
  }

  /** Lies over the truck, even if it is just closing. */
  get visible(): boolean {
    return this.open || this.shown > 0;
  }

  layout(layout: Layout): void {
    this.place = pagePlace(layout);
    const sharpness = this.place.scale * layout.density;
    this.art.paint(sharpness);
    sharpen(this.texts, sharpness);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.72).fillRect(0, 0, layout.width, layout.height);
  }

  get ready(): boolean { return this.open && this.age >= LOOK; }

  /** The button under the finger. The page itself catches every other tap. */
  buttonAt(x: number, y: number): RecipeButton | null {
    if (!this.ready) return null;
    const { scale } = this.place;
    const px = (x - this.place.x) / scale;
    const py = (y - this.place.y) / scale;
    if (this.more) for (const { name, place } of this.turns) if (onButton(place, px, py, scale)) return name;
    if (onButton(GO, px, py, scale)) return 'recipe-close';
    // Beside the page is the same as closing it.
    return Math.abs(px) > CARD.w / 2 || Math.abs(py) > CARD.h / 2 ? 'recipe-close' : 'recipe-page';
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  update({ recipe, screen, upgrades, goal, stop, guests, bowl }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const wanted = screen === 'service' ? recipe : null;
    if (wanted && (!this.open || wanted.item !== this.item)) {
      // The first look at something new cannot be tapped away by accident. Turning pages goes at once.
      this.age = this.open && !wanted.fresh ? LOOK : 0;
      this.show(wanted.item, upgrades, stop, bowl.easyToppings);
      this.pair.setVisible(goal.feat === 'pair');
      this.holdHint.setVisible(goal.feat !== 'pair' && wanted.item === 'usucha');
      const orders = wanted.fresh ? 0 : ordersFor(wanted.item, guests);
      this.tagText.setText(wanted.fresh ? 'New!' : `Ordered ×${orders}`);
      this.tag.setVisible(wanted.fresh || orders > 0);
      this.goText.setText(wanted.fresh ? "Let's make it!" : 'Back to work');
    }
    this.open = wanted !== null;
    this.more = wanted?.more === true;
    this.shown = this.open ? Math.min(1, this.shown + dt * ui.panelIn * 1.6) : Math.max(0, this.shown - dt * ui.panelOut);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    if (this.shown === 0) return;
    this.age += dt;
    const { x, y, scale } = this.place;
    this.panel.setPosition(x, y + (1 - smooth(this.shown)) * ui.panelRise).setScale(scale).setAlpha(this.shown);
    // One step after the other, as they are done.
    this.steps.forEach(({ body }, i) => body.setScale(i < this.many ? pop(Math.max(0, Math.min(1, this.age * 2.6 - i * 0.32))) : 0));
    this.arrows.forEach((arrow, i) => arrow.setAlpha(i < this.many - 1 ? smooth(this.age * 2.6 - (i + 1) * 0.32) : 0));
    const press = (body: Phaser.GameObjects.Container, name: string, beat = 0) =>
      body.setScale(follow(body.scaleX, (this.held === name ? 1 - ui.pressDepth : 1) + beat, ui.pressLag, dt));
    press(this.go, 'recipe-close', Math.sin(this.age * ui.glowPulse) * 0.012);
    for (const { name, body } of this.turns) press(body.setVisible(this.more), name);
  }

  destroy(): void {
    this.shade.destroy();
    this.panel.destroy();
    this.art.destroy();
  }

  private show(item: ItemId, upgrades: DaySnapshot['upgrades'], stop: DaySnapshot['stop'], easyToppings: boolean): void {
    this.item = item;
    const { name, steps, picture } = recipeFor(item, stop, easyToppings);
    this.name.setText(name);
    const dish = swap(this.dish, SWEETS[item] ? served(item, upgrades) : owned(picture, upgrades)).setOrigin(0.5);
    dish.setRotation(item === 'dango' ? 0.5 : 0).setScale(fit(dish, DISH.w * 0.8, DISH.h * 0.84));
    this.many = steps.length;
    const gap = Math.min(STEPS.w + 26, STEPS.room / steps.length);
    this.steps.forEach(({ body, icon, rings, words }, i) => {
      const step = steps[i];
      if (!step) return;
      body.setX(STEPS.x + (i - (steps.length - 1) / 2) * gap);
      const whisk = item === 'usucha' && step.icon === 'whisk';
      rings.setVisible(whisk);
      swap(icon, owned(step.icon as ArtName, upgrades)).setOrigin(0.5).setPosition(0, whisk ? -31 : -22).setRotation(step.icon.startsWith('dango') ? 0.5 : 0);
      icon.setScale(fit(icon, 62, whisk ? 48 : 62));
      words.setY(whisk ? 40 : 35).setWordWrapWidth(whisk ? 0 : STEPS.w - 8).setText(whisk ? 'Green: ready.\nGold: silky' : step.text);
      words.setScale(Math.min(1, (STEPS.w - 10) / words.width), Math.min(1, (STEPS.h - 2 * words.y - 10) / words.height));
    });
    this.arrows.forEach((arrow, i) => arrow.setX(STEPS.x + (i + 0.5 - (steps.length - 1) / 2) * gap));
  }

  private write(scene: Phaser.Scene, size: number, x: number, y: number, text: string): Text {
    const made = label(scene, size).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }
}

function drawParts(art: ArtSheet): void {
  const card = (name: string, w: number, h: number, radius: number, fill: string, line: number) =>
    art.add(name, box(w / 2 + line, h / 2 + line), (pen) => {
      pen.beginPath();
      pen.roundRect(-w / 2, -h / 2, w, h, radius);
      finish(pen, fill, INK, line);
    });
  card('card', CARD.w, CARD.h, 24, PAINT.paper, 3.4);
  card('dish', DISH.w, DISH.h, 20, '#eef6d8', 2.6);
  card('step', STEPS.w, STEPS.h, 14, '#fffdf6', 2.2);
  card('go', GO.w, GO.h, 24, PAINT.matcha, 3);
  card('tag', 122, 28, 14, PAINT.gold, 2.6);
  card('number', 20, 20, 10, PAINT.foam, 2);
  art.add('link', box(49, 19), pen => {
    pen.beginPath();
    pen.roundRect(-45, -16, 88, 32, 16);
    finish(pen, PAINT.foamLight, PAINT.matchaDark, 2);
    for (const x of [-4, 4]) {
      ellipse(pen, x, 0, 2.6, 2.6);
      finish(pen, PAINT.matchaDark, null);
    }
  });
  art.add('rings', box(37, 14), (pen) => {
    for (const x of [-19, 19]) {
      ellipse(pen, x, 0, 13, 9);
      finish(pen, PAINT.foam, INK, 7);
      finish(pen, null, x < 0 ? PAINT.matcha : PAINT.gold, 4);
    }
    // Only gold counts for the star of the evening.
    pen.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = Math.PI * (i / 5 - 0.5);
      const radius = i % 2 ? 3.4 : 7;
      pen.lineTo(19 + Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    pen.closePath();
    finish(pen, PAINT.gold, INK, 1.4);
  });
  art.add('arrow', box(9), (pen) => {
    pen.beginPath();
    pen.moveTo(-4, -6);
    pen.lineTo(4, 0);
    pen.lineTo(-4, 6);
    finish(pen, null, INK, 3);
  });
  art.add('turn', box(25), (pen) => {
    pen.beginPath();
    pen.arc(0, 0, 21, 0, Math.PI * 2);
    finish(pen, PAINT.cream, INK, 3);
    pen.beginPath();
    pen.moveTo(-4, -8);
    pen.lineTo(5, 0);
    pen.lineTo(-4, 8);
    finish(pen, null, INK, 3.4);
  });
}
