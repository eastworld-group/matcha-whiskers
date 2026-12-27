import type * as Phaser from 'phaser';
import { type Box, flowPlace, goalPlace, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish } from './ArtSheet';
import { follow, pop } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { coinsInTheAir } from './payout';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

const { ui } = TUNING;
const TEA = toNumber(PAINT.matcha);
const CREAM = toNumber(PAINT.cream);
const MARK = 13;
const BADGE = 23;

/** How the day is going: coins filling up towards three paws, and the guests served in a row. */
export class GoalView implements DayView {
  private readonly art: ArtSheet;
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly marks: { off: Phaser.GameObjects.Image; on: Phaser.GameObjects.Image; age: number }[] = [];
  private readonly badge: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly count: Phaser.GameObjects.Text;
  private readonly off: () => void;
  private place: Box = { x: 0, y: 0, w: 1, h: 1 };
  private goals: DaySnapshot['goals'] = [1, 2, 3];
  private filled = 0;
  private drawn = -1;
  private hop = 0;
  private badgeShown = 0;
  private written = 0;
  private ringDrawn = -1;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    const art = (this.art = new ArtSheet(scene));
    for (const [name, fill, paw] of [['off', PAINT.creamShade, PAINT.glazeShade], ['on', PAINT.seal, PAINT.paper]] as const) {
      art.add(name, box(MARK + 2), (pen) => {
        ellipse(pen, 0, 0, MARK - 1, MARK - 1);
        finish(pen, fill, INK, 2.2);
        drawPaw(pen, 0.62, paw);
      });
    }
    art.add('badge', box(BADGE + 1), (pen) => {
      ellipse(pen, 0, 0, BADGE - 1, BADGE - 1);
      finish(pen, PAINT.cream, INK, 2.6);
    });
    this.bar = scene.add.graphics().setDepth(DEPTH.ui);
    for (let i = 0; i < 3; i++) {
      this.marks.push({
        off: art.image('off').setDepth(DEPTH.ui),
        on: art.image('on').setDepth(DEPTH.ui).setVisible(false),
        age: 0,
      });
    }
    this.ring = scene.add.graphics();
    this.count = label(scene, 18);
    this.badge = scene.add.container(0, 0, [art.image('badge'), this.ring, this.count]).setDepth(DEPTH.ui).setVisible(false);
    this.off = bus.on('guestServed', ({ flow }) => flow > 1 && (this.hop = 1));
  }

  layout(layout: Layout): void {
    this.art.paint(layout.density);
    sharpen([this.count], layout.density);
    this.place = goalPlace(layout);
    this.drawn = -1;
    this.placeMarks();
    const badge = flowPlace(layout);
    this.badge.setPosition(badge.x, badge.y);
  }

  private placeMarks(): void {
    const { x, y, w } = this.place;
    this.marks.forEach(({ off, on }, i) => {
      const at = x - w / 2 + (w * this.goals[i]!) / this.goals[2];
      off.setPosition(at, y);
      on.setPosition(at, y);
    });
  }

  /** The flow badge can be seen, even if it is just fading. */
  get showsFlow(): boolean {
    return this.badge.visible;
  }

  update({ screen, earned, goals, guests, flow, flowLeft }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const open = screen === 'service';
    this.bar.setVisible(open);
    if (goals !== this.goals) {
      this.goals = goals;
      this.placeMarks();
    }
    // Fill up when the coins land, not when the bowl is handed over.
    const landed = earned - coinsInTheAir(guests);
    this.filled = landed < this.filled ? landed : follow(this.filled, landed, ui.countLag, dt);
    const share = Math.min(1, this.filled / this.goals[2]);
    if (Math.abs(share - this.drawn) > 0.002) this.drawBar(share);

    const { unit } = this.art;
    this.marks.forEach((mark, i) => {
      const reached = this.filled >= this.goals[i]! - 0.5;
      mark.age = reached ? Math.min(1, mark.age + dt * ui.markSpeed) : 0;
      mark.off.setVisible(open);
      mark.on.setVisible(open && reached).setScale(unit * pop(mark.age));
    });

    const wanted = open && flow > 1;
    this.badgeShown = wanted ? Math.min(1, this.badgeShown + dt * ui.badgeSpeed) : Math.max(0, this.badgeShown - dt * ui.badgeSpeed);
    this.badge.setVisible(this.badgeShown > 0);
    if (this.badgeShown === 0) return;
    this.hop = Math.max(0, this.hop - dt * ui.wiggleSpeed);
    this.badge.setScale((wanted ? pop(this.badgeShown) : this.badgeShown) * (1 + ui.badgeHop * Math.sin(this.hop * Math.PI)));
    if (wanted && flow !== this.written) this.count.setText(`×${(this.written = flow)}`);
    if (Math.abs(flowLeft - this.ringDrawn) > 0.01) {
      this.ringDrawn = flowLeft;
      this.ring.clear().lineStyle(4, TEA, 1);
      this.ring.beginPath().arc(0, 0, BADGE - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * flowLeft).strokePath();
    }
  }

  destroy(): void {
    this.off();
    this.bar.destroy();
    for (const { off, on } of this.marks) {
      off.destroy();
      on.destroy();
    }
    this.badge.destroy();
    this.art.destroy();
  }

  private drawBar(share: number): void {
    this.drawn = share;
    const { x, y, w, h } = this.place;
    const left = x - w / 2;
    this.bar.clear().fillStyle(CREAM).fillRoundedRect(left, y - h / 2, w, h, h / 2);
    if (share * w > h) this.bar.fillStyle(TEA).fillRoundedRect(left, y - h / 2, w * share, h, h / 2);
    this.bar.lineStyle(2.2, COLOUR.ink).strokeRoundedRect(left, y - h / 2, w, h, h / 2);
  }
}

function toNumber(paint: string): number {
  return parseInt(paint.slice(1), 16);
}
