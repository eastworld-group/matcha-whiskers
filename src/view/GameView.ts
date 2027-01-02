import type * as Phaser from 'phaser';
import { CONTEST } from '../config/content';
import { distance, gameSpot, tableSpot } from '../config/floor';
import { seatSpot, guestHeight, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, Spot } from '../shared/types';
import { CALM, clamp01, follow, lerp, smooth } from './motion';
import { fit, picture, swap, toolArt } from './pictures';
import { DEPTH, floorDepth, type DayView } from './View';

const { gameView: motion, blink, terrace } = TUNING;
const HARU = ['haru-wait', 'haru-wait-blink', 'haru-walk', 'haru-step'] as const;
const NATSU = ['natsu-wait', 'natsu-wait-blink', 'natsu-walk', 'natsu-step'] as const;

/** Across a small gap, otherwise on the nearer player's table. Never on a third table. */
export function boardSpot(tables: readonly [number, number], count: number, home: Spot, layout?: Layout): Spot {
  const at = (i: number) => layout ? seatSpot(layout, i, count) : tableSpot(i, count);
  const a = at(tables[0]);
  const b = at(tables[1]);
  if (Math.abs(a.u - b.u) > motion.gap) return distance(a, home) < distance(b, home) ? a : b;
  return { u: (a.u + b.u) / 2, v: Math.max(a.v, b.v) };
}

/** Where the two watch the game: at a board between two tables, or in the gap beside its table, a step in front. Never behind a guest. */
export function watchSpot(board: Spot, count: number, home: Spot, layout?: Layout): Spot {
  const at = (i: number) => layout ? seatSpot(layout, i, count) : tableSpot(i, count);
  for (let i = 0; i < count; i++) {
    if (at(i).u !== board.u) continue;
    const half = (tableSpot(1, count).u - tableSpot(0, count).u) / 2;
    const right = home.u >= board.u && board.u + half <= motion.edge;
    return { u: board.u + (right ? half : -half), v: board.v + motion.before };
  }
  return board;
}

/** Zero at home with the board, one at the players, two back home without it.
 * Reverse from the very same point when tea interrupts any part of the walk. */
export function gameTrip(progress: number | undefined, before: number, dt: number): number {
  return progress === undefined ? Math.max(0, before - dt / motion.fetch) : Math.min(2, progress / motion.trip);
}

/** The players take turns after the board lands. */
export function gameHop(progress: number, level: number, player: number): number {
  const seconds = (progress - motion.trip) * TUNING.staff.game.rounds[level]!;
  if (seconds < 0 || Math.floor(seconds / motion.turn) % 2 !== player) return 0;
  const t = (seconds % motion.turn) / motion.hopSeconds;
  return t < 1 ? motion.bounce * Math.sin(Math.PI * t) : 0;
}

/** The couple walks together. The board follows Haru's paws until he sets it down. */
export class GameView implements DayView {
  private readonly haru;
  private readonly natsu;
  private readonly board;
  /** Natsu's widest drawing next to its height, so no pose ever leaves the screen. */
  private readonly widest: number;
  private place!: Layout;
  private clock = 0;
  private trip = 0;
  private goal: Spot | null = null;
  private stand: Spot | null = null;
  private day = 0;
  private landed = 0;
  private facing = 0;
  private moved = false;

  constructor(scene: Phaser.Scene) {
    this.haru = picture(scene, HARU[0]).setVisible(false);
    this.natsu = picture(scene, NATSU[0]).setVisible(false);
    this.widest = Math.max(...NATSU.map((name) => {
      const { width, height } = swap(this.natsu, name);
      return width / height;
    }));
    this.board = picture(scene, 'wood-game-1').setVisible(false).setDepth(DEPTH.hatch - 1);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.moved = true;
  }

  update({ game, day, upgrades, screen, tables, tasting, guests }: DaySnapshot, dtMs: number): void {
    const here = upgrades.couple > 0 && screen === 'service' && !tasting;
    this.haru.setVisible(here);
    this.natsu.setVisible(here);
    if (!here || day !== this.day) {
      this.trip = 0;
      this.goal = this.stand = null;
      this.board.setVisible(false);
      this.day = day;
    }
    if (!here) return;
    const dt = dtMs / 1000;
    this.clock += dt;
    const count = tables.length;
    // Haru and Natsu wait just outside the gate while the queue uses their mat.
    const waiting = count >= 3 && guests.some(g => g.stage === 'line');
    const home = count >= 3 ? { u: 0.11, v: 0.86 } : gameSpot(count, CONTEST.has(day));
    if (game && (!this.goal || this.moved)) {
      if (!this.goal) this.landed = 0;
      this.moved = false;
      this.goal = boardSpot(game.tables, count, home, this.place);
      this.stand = watchSpot(this.goal, count, home, this.place);
      swap(this.board, toolArt('gameSkill', upgrades));
      this.facing = this.stand.u < home.u ? -1 : 1;
    }
    const before = this.trip;
    this.trip = gameTrip(game?.progress, before, dt);
    const stand = this.stand ?? home;
    if (!game && !this.trip) this.goal = this.stand = null;
    const goal = this.goal ?? home;
    const way = smooth(1 - Math.abs(this.trip - 1));
    const walking = this.trip !== before;
    if (waiting && !way) {
      this.haru.setVisible(false);
      this.natsu.setVisible(false);
    }
    const heading = stand.u < home.u ? -1 : 1;
    const side = (this.trip > before) === (this.trip <= 1) ? heading : -heading;
    const { view } = this.place;
    const tall = guestHeight(this.place, count);
    const height = count >= 3 ? Math.min(tall * 0.94, view.w * 0.084)
      : Math.min(tall * motion.size, view.w * motion.maxHeight);
    const apart = count >= 3 ? height * 0.54 : Math.min(tall * motion.apart, height * motion.maxApart);
    const v = lerp(home.v, stand.v, way);
    const room = apart + (this.widest * height * (1 + terrace.breath)) / 2;
    const x = Math.min(view.x + view.w * lerp(home.u, stand.u, way), view.x + view.w - room);
    const y = view.y + view.h * v;
    const hop = this.walk(this.haru, HARU, x - apart, y, v, height, 0, walking, side);
    this.walk(this.natsu, NATSU, x + apart, y, v, height, motion.phase, walking, side);
    const { board } = this;
    board.setVisible(this.goal !== null);
    if (!this.goal) return;
    if (this.trip >= 1) this.landed += dt;
    this.facing = follow(this.facing, side, motion.ease, dt);
    const carry = smooth((1 - this.trip) / motion.lift);
    const size = 1 + motion.grow * Math.sin(Math.PI * clamp01(this.landed / motion.pop));
    const bx = view.x + view.w * goal.u;
    const by = view.y + view.h * goal.v - tall * motion.tableY;
    board.setPosition(lerp(bx, x - apart + this.facing * height * motion.pawX, carry), lerp(by, y - height * motion.pawY - hop, carry));
    board.setScale(fit(board, tall * motion.width, tall * motion.height) * lerp(size, motion.carried, carry)
      * smooth(this.trip / motion.lift));
  }

  destroy(): void {
    this.haru.destroy();
    this.natsu.destroy();
    this.board.destroy();
  }

  private walk(image: Phaser.GameObjects.Image, frames: typeof HARU | typeof NATSU, x: number, y: number,
    v: number, tall: number, phase: number, walks: boolean, side: number): number {
    const step = this.clock * motion.steps + phase;
    const closed = (this.clock + phase * blink.every) % blink.every < blink.closed;
    swap(image, walks ? frames[Math.floor(step * 2) % 2 ? 3 : 2] : frames[closed ? 1 : 0]);
    const hop = CALM ? 0 : walks ? Math.abs(Math.sin(step * Math.PI)) * tall * motion.hop : 0;
    const breath = CALM || walks ? 0 : Math.sin((this.clock / terrace.breathSeconds + phase) * Math.PI * 2) * terrace.breath;
    const size = tall / image.height;
    const lean = !this.goal && !walks ? (phase ? -1 : 1) * Math.max(0, Math.cos(this.clock * TUNING.acting.wag / 2))
      : walks ? Math.sin(step * Math.PI) : 0;
    image.setRotation(CALM ? 0 : lean * motion.lean).setPosition(x, y - hop).setDepth(floorDepth(v, 2))
      .setScale(size * (walks ? side : 1) * (1 - breath), size * (1 + breath));
    return hop;
  }
}
