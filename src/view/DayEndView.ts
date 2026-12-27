import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type DayPlan, UPGRADE_ORDER, UPGRADES } from '../config/content';
import { type Box, type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, UpgradeId } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, type Pen } from './ArtSheet';
import { follow, pop, smooth } from './motion';
import { picture, scaleFor } from './pictures';
import { COLOUR, INK, PAINT } from './palette';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

/** The panel is laid out once in these units and scaled to fit any screen. */
const PANEL = { w: 350, h: 548 };
const CARD = { w: 318, h: 68, top: 18, gap: 75 };
const AGAIN: Box = { x: 0, y: 238, w: 210, h: 48 };
const ICONS: Readonly<Record<UpgradeId, ArtName>> = { whisk: 'whisk', kettle: 'kettle', cushions: 'cushion' };

export type EveningButton = 'again' | `buy-${UpgradeId}`;

interface Card {
  readonly upgrade: UpgradeId;
  readonly body: Phaser.GameObjects.Container;
  readonly cost: Phaser.GameObjects.Text;
  readonly price: Phaser.GameObjects.Container;
  readonly full: Phaser.GameObjects.Text;
  readonly dots: Phaser.GameObjects.Image[];
  shownCost: number | null | undefined;
  hop: number;
}

/** The evening: what the day brought, and what to spend it on. */
export class DayEndView implements DayView {
  private readonly art: ArtSheet;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly seals: Phaser.GameObjects.Image[] = [];
  private readonly earned: Phaser.GameObjects.Text;
  private readonly nudge: Phaser.GameObjects.Text;
  private readonly owned: Phaser.GameObjects.Text;
  private readonly again: Phaser.GameObjects.Container;
  private readonly cards: Card[];
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly offs: (() => void)[];
  private scale = 1;
  private centreX = 0;
  private centreY = 0;
  private shown = 0;
  private open = false;
  private held: EveningButton | null = null;
  private refused = 0;
  private wroteEarned = -1;
  private wroteOwned = -1;

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>, plan: DayPlan) {
    const art = (this.art = new ArtSheet(scene));
    art.add('panel', box(PANEL.w / 2 + 4, PANEL.h / 2 + 4), (pen) => {
      round(pen, PANEL.w, PANEL.h, 24);
      finish(pen, PAINT.paper, INK, 3.4);
    });
    art.add('card', box(CARD.w / 2 + 3, CARD.h / 2 + 3), (pen) => {
      round(pen, CARD.w, CARD.h, 16);
      finish(pen, '#fffdf6', INK, 2.4);
    });
    art.add('price', box(38, 19), (pen) => {
      round(pen, 70, 34, 17);
      finish(pen, PAINT.foam, INK, 2.4);
    });
    art.add('again', box(AGAIN.w / 2 + 3, AGAIN.h / 2 + 3), (pen) => {
      round(pen, AGAIN.w, AGAIN.h, 25);
      finish(pen, PAINT.matcha, INK, 3);
    });
    art.add('dot', box(6), (pen) => dot(pen, PAINT.creamShade));
    art.add('dotOn', box(6), (pen) => dot(pen, PAINT.matcha));
    art.add('seal', box(24), drawSeal);
    art.add('sealOff', box(24), (pen) => {
      ellipse(pen, 0, 0, 21, 21);
      pen.setLineDash([5, 5]);
      finish(pen, null, PAINT.glazeShade, 2);
      pen.setLineDash([]);
    });

    this.shade = scene.add.graphics().setDepth(DEPTH.dayEnd);
    const parts: Phaser.GameObjects.GameObject[] = [art.image('panel')];
    parts.push(this.write(15, 0, -248, `Day ${plan.day}`), this.write(22, 0, -224, plan.title));
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 54;
      const seal = art.image('seal').setPosition(x, -176);
      this.seals.push(seal);
      parts.push(art.image('sealOff').setPosition(x, -176), seal);
    }
    const coin = picture(scene, 'coin').setPosition(-36, -132);
    this.earned = this.write(24, -16, -132, '', 'left');
    this.nudge = this.write(14, 0, -106, '');
    const goodnight = this.write(14, 0, -72, plan.goodnight).setWordWrapWidth(PANEL.w - 56).setLineSpacing(3);
    this.owned = this.write(15, 0, -36, '');
    parts.push(coin.setScale(scaleFor(coin, 30)), this.earned, this.nudge, goodnight, this.owned);

    this.cards = UPGRADE_ORDER.map((upgrade, i) => this.makeCard(upgrade, CARD.top + i * CARD.gap));
    this.again = scene.add.container(AGAIN.x, AGAIN.y, [art.image('again'), this.write(18, 0, 0, 'Open again')]);
    parts.push(...this.cards.map((card) => card.body), this.again);
    this.panel = scene.add.container(0, 0, parts).setDepth(DEPTH.dayEnd + 1).setVisible(false);
    this.shade.setVisible(false);

    this.offs = [
      bus.on('upgraded', ({ upgrade }) => (this.cards.find((card) => card.upgrade === upgrade)!.hop = 1)),
      bus.on('notYet', ({ what }) => what === 'upgrade' && (this.refused = 1)),
    ];
  }

  layout({ width, height, stage, density, mute, safe }: Layout): void {
    const top = mute.y + mute.h / 2 + 4;
    const room = height - safe.bottom - 10 - top;
    this.scale = Math.min((stage.w - 20) / PANEL.w, room / PANEL.h, 1.35);
    this.centreX = stage.x + stage.w / 2;
    this.centreY = top + room / 2;
    this.art.paint(this.scale * density);
    sharpen(this.texts, density * this.scale);
    this.shade.clear().fillStyle(COLOUR.wallShade, 0.72).fillRect(0, 0, width, height);
  }

  buttonAt(x: number, y: number): EveningButton | null {
    if (!this.open || this.shown < 1) return null;
    const px = (x - this.centreX) / this.scale;
    const py = (y - this.centreY) / this.scale;
    if (onButton(AGAIN, px, py)) return 'again';
    for (let i = 0; i < this.cards.length; i++) {
      const card = { x: 0, y: CARD.top + i * CARD.gap, w: CARD.w, h: CARD.h };
      if (onButton(card, px, py)) return `buy-${this.cards[i]!.upgrade}`;
    }
    return null;
  }

  setPressed(button: EveningButton | null): void {
    this.held = button;
  }

  update({ screen, dayPaws, earned, coins, upgrades, goals, best }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.open = screen === 'dayEnd';
    this.shown = this.open ? Math.min(1, this.shown + dt * 2.2) : Math.max(0, this.shown - dt * 5);
    this.shade.setVisible(this.shown > 0).setAlpha(this.shown);
    this.panel.setVisible(this.shown > 0);
    if (this.shown === 0) return;
    this.panel.setPosition(this.centreX, this.centreY + (1 - smooth(this.shown)) * 40).setScale(this.scale);
    this.panel.setAlpha(this.shown);
    // While leaving, keep showing the evening that was.
    if (!this.open) return;

    const { unit } = this.art;
    this.seals.forEach((seal, i) => {
      const t = i < dayPaws ? this.sealAge(i, dt) : 0;
      seal.setVisible(t > 0).setScale(unit * (t > 0 ? pop(t) : 1));
    });
    if (earned !== this.wroteEarned) {
      this.earned.setText(`+${(this.wroteEarned = earned)}`);
      const goal = goals.find((coinsNeeded) => coinsNeeded > earned);
      if (goal !== undefined) this.nudge.setText(`Only ${goal - earned} more for the next paw`);
      else this.nudge.setText(best > 0 && earned > best ? 'Your best day yet!' : 'A perfect day!');
    }
    if (coins !== this.wroteOwned) this.owned.setText(`You have ${(this.wroteOwned = coins)} coins to spend`);

    this.refused = Math.max(0, this.refused - dt * 2.5);
    this.owned.x = Math.sin(this.refused * Math.PI * 5) * this.refused * 6;
    for (const card of this.cards) this.showCard(card, upgrades[card.upgrade], coins, dt);
    const squeeze = this.held === 'again' ? 0.95 : 1;
    this.again.setScale(follow(this.again.scaleX, squeeze, 0.04, dt));
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.shade.destroy();
    this.panel.destroy();
    this.art.destroy();
  }

  private readonly ages = [0, 0, 0];

  /** Seals land one after another once the panel is up. */
  private sealAge(i: number, dt: number): number {
    if (this.shown < 1) return (this.ages[i] = -i * 0.9);
    return (this.ages[i] = Math.min(1, this.ages[i]! + dt * 3.2));
  }

  private showCard(card: Card, level: number, coins: number, dt: number): void {
    const { upgrade, body, price, cost, full, dots } = card;
    const { costs } = TUNING.upgrades[upgrade];
    const next = costs[level] ?? null;
    if (next !== card.shownCost) {
      card.shownCost = next;
      cost.setText(next === null ? '' : String(next));
      price.setVisible(next !== null);
      full.setVisible(next === null);
      dots.forEach((image, i) => image.setVisible(i < level));
    }
    price.setAlpha(next !== null && next <= coins ? 1 : 0.4);
    card.hop = Math.max(0, card.hop - dt * 2);
    const squeeze = this.held === `buy-${upgrade}` ? 0.97 : 1;
    body.setScale(squeeze * (1 + 0.05 * Math.sin(card.hop * Math.PI)));
  }

  private makeCard(upgrade: UpgradeId, y: number): Card {
    const { art, scene } = this;
    const { name, effect } = UPGRADES[upgrade];
    const icon = picture(scene, ICONS[upgrade]).setOrigin(0.5);
    icon.setPosition(-127, 0).setScale(Math.min(48 / icon.width, 52 / icon.height));
    const price = scene.add.container(118, 0);
    const coin = picture(scene, 'coin');
    const cost = this.write(17, 10, 0, '');
    price.add([art.image('price'), coin.setPosition(-17, 0).setScale(scaleFor(coin, 20)), cost]);
    const full = this.write(14, 118, 0, 'Best!').setVisible(false);
    const dots: Phaser.GameObjects.Image[] = [];
    const parts: Phaser.GameObjects.GameObject[] = [
      art.image('card'), icon,
      this.write(17, -90, -19, name, 'left'), this.write(13, -90, 1, effect, 'left'), price, full,
    ];
    TUNING.upgrades[upgrade].costs.forEach((_, i) => {
      const x = -84 + i * 16;
      const on = art.image('dotOn').setPosition(x, 21).setVisible(false);
      dots.push(on);
      parts.push(art.image('dot').setPosition(x, 21), on);
    });
    return { upgrade, body: scene.add.container(0, y, parts), cost, price, full, dots, shownCost: undefined, hop: 0 };
  }

  private write(size: number, x: number, y: number, text: string, align: 'left' | 'center' = 'center') {
    const made = label(this.scene, size, align).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }
}

function round(pen: Pen, w: number, h: number, radius: number): void {
  pen.beginPath();
  pen.roundRect(-w / 2, -h / 2, w, h, radius);
}

function dot(pen: Pen, fill: string): void {
  ellipse(pen, 0, 0, 4.4, 4.4);
  finish(pen, fill, INK, 1.6);
}

function drawSeal(pen: Pen): void {
  ellipse(pen, 0, 0, 21, 21);
  finish(pen, PAINT.seal, null);
  ellipse(pen, 0, 0, 18, 18);
  finish(pen, null, PAINT.paper, 1.6);
  drawPaw(pen, 1, PAINT.paper);
}
