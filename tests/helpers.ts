import { Session } from '../src/logic/Session';
import { EventBus } from '../src/shared/events';
import type { BowlPoint, GameEvents } from '../src/shared/types';
import { TUNING } from '../src/config/tuning';

export type Path = (seconds: number) => BowlPoint;

/** Straight back-and-forth strokes. `width` is one stroke in bowl widths, angle in radians. */
export function zigzag(width: number, strokesPerSecond: number, angle = 0): Path {
  return (s) => {
    const reach = width * Math.cos(Math.PI * strokesPerSecond * s);
    return { x: reach * Math.cos(angle), y: reach * Math.sin(angle) };
  };
}

export function circle(radius: number, lapsPerSecond: number): Path {
  return (s) => {
    const turn = 2 * Math.PI * lapsPerSecond * s;
    return { x: radius * Math.cos(turn), y: radius * Math.sin(turn) };
  };
}

/** Strokes of 0.5 bowl widths, 6 a second: a comfortable quick wrist. */
export const GOOD = zigzag(0.5, 6);
export const SLOW = zigzag(0.4, 1.5);
export const WILD = zigzag(0.9, 11);

type EventName = keyof GameEvents;

export class Player {
  readonly bus = new EventBus<GameEvents>();
  readonly session = new Session(this.bus);
  readonly log: { name: EventName; payload: unknown; ms: number }[] = [];
  ms = 1000;

  constructor() {
    const names: EventName[] = ['sift', 'pourStart', 'pourEnd', 'stroke', 'splash', 'foamStage', 'served', 'replay'];
    for (const name of names) this.bus.on(name, (payload) => this.log.push({ name, payload, ms: this.ms }));
  }

  get now() {
    return this.session.snapshot;
  }

  events(name: EventName) {
    return this.log.filter((entry) => entry.name === name);
  }

  sift(): this {
    for (let i = 0; i < TUNING.sift.taps[0]; i++) this.tap();
    return this;
  }

  tap(): void {
    this.session.press({ x: 0, y: 0 }, this.ms);
    this.wait(0.1);
    this.session.release(this.ms);
  }

  /** Holds to add this much water. The stream gets slower near the line, so it is the water that counts and not the time. */
  pour(amount: number): this {
    const enough = this.now.water + amount - 1e-6;
    this.session.press({ x: 0, y: 0 }, this.ms);
    while (this.now.water < enough && this.now.phase === 'pour') this.wait(1 / 1000, 1000);
    this.session.release(this.ms);
    return this;
  }

  toWhisk(): this {
    return this.sift().pour(TUNING.pour.fillLine);
  }

  wait(seconds: number, hz = 60): this {
    const end = this.ms + seconds * 1000;
    while (this.ms < end - 1e-6) {
      this.ms = Math.min(end, this.ms + 1000 / hz);
      this.session.step(this.ms);
    }
    return this;
  }

  /** Whisks along a path. Input and frames share one rate, as in a browser. */
  whisk(path: Path, seconds: number, hz = 60, onFrame?: () => void): this {
    const start = this.ms;
    this.session.press(path(0), this.ms);
    for (let i = 1; i <= Math.round(seconds * hz); i++) {
      this.ms = start + (i * 1000) / hz;
      this.session.move(path(i / hz), this.ms);
      this.session.step(this.ms);
      onFrame?.();
    }
    this.session.release(this.ms);
    return this;
  }
}
