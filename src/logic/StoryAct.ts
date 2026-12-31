import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { ActId, ActSnapshot, BowlPoint, GameEvents } from '../shared/types';

const { act } = TUNING;
const inside = ({ x, y }: BowlPoint) => Math.hypot(x, y) <= act.reach;

/** A single line of the story owns this bowl. A fresh touch starts the second piece. */
export class StoryAct {
  private readonly at = { x: 0, y: 0 };
  private readonly state: { -readonly [K in keyof ActSnapshot]: ActSnapshot[K] };
  private readonly pieces: number;
  private pressed = 0;
  private moved = 0;
  private start = 0;
  private travel = 0;
  private rest = 0;
  private sounded = 0;

  constructor(what: ActId, private readonly bus: EventBus<GameEvents>) {
    this.pieces = what === 'whisk' ? 1 : 2;
    this.state = { what, progress: 0, piece: 0, held: false, at: this.at, done: false };
  }

  get snapshot(): ActSnapshot {
    return this.state;
  }

  press(point: BowlPoint, timeMs: number): void {
    if (this.state.held || this.state.done || !inside(point)) return;
    this.state.held = true;
    this.start = this.state.progress;
    this.pressed = this.moved = timeMs;
    this.travel = 0;
    this.at.x = point.x;
    this.at.y = point.y;
  }

  move(point: BowlPoint, timeMs: number): void {
    if (!this.state.held) return;
    if (!inside(point)) return this.cancel();
    const { x, y } = this.at;
    const distance = Math.hypot(point.x - x, point.y - y);
    this.travel += distance;
    this.at.x = point.x;
    this.at.y = point.y;
    if (this.state.what === 'warm') return;

    // Either way round. A shortcut straight across the centre is not half a turn.
    const cross = x * point.y - y * point.x;
    const dot = x * point.x + y * point.y;
    const turn = dot >= 0 && Math.hypot(x, y) >= act.inner && Math.hypot(point.x, point.y) >= act.inner
      ? Math.abs(Math.atan2(cross, dot)) : 0;
    const share = this.state.what === 'wash' ? turn / (2 * Math.PI * act.turns * this.pieces) : distance / act.travel;
    // Coalesced events may share a timestamp. Allow a little movement in reserve.
    const elapsed = Math.max(0, timeMs - this.moved) / 1000;
    const credit = Math.min(act.reserve, elapsed);
    const earned = Math.min(share, credit / act.seconds);
    this.moved = timeMs - (credit - earned * act.seconds) * 1000;
    this.add(earned);
  }

  release(timeMs: number): void {
    if (!this.state.held) return;
    this.cancel();
    if (this.travel <= act.slop && timeMs - this.pressed <= act.tapMs) {
      // A tap and the brief hold or wobble that came with it count only once.
      this.add(this.start + 1 / act.taps - this.state.progress);
    }
  }

  tap(point: BowlPoint): void {
    if (this.state.held) return;
    this.press(point, 0);
    this.release(0);
  }

  cancel(): void {
    this.state.held = false;
  }

  /** Seconds on screen. True once the last little shine is over. */
  step(dt: number): boolean {
    if (this.state.done) {
      this.rest += dt;
      return this.rest >= act.rest;
    }
    if (this.state.held && this.state.what === 'warm') this.add(dt / act.seconds);
    return false;
  }

  private add(amount: number): void {
    if (amount <= 0) return;
    const state = this.state;
    const end = (state.piece + 1) / this.pieces;
    state.progress += amount;
    if (state.progress >= end - Number.EPSILON * 16) {
      state.progress = end;
      state.done = end === 1;
      if (!state.done) state.piece++;
      this.cancel();
    }
    // The ring follows every movement. Only the little beats need sounds.
    const beat = Math.floor(state.progress * act.beats);
    if (beat === this.sounded) return;
    this.sounded = beat;
    const { what, progress, piece } = state;
    this.bus.emit('act', { what, progress, piece });
  }
}
