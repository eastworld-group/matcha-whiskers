import { TUNING } from '../config/tuning';
import type { BowlPoint } from '../shared/types';

/** Bowl space runs from -1 to 1, so one bowl width is 2 units. */
const UNITS_PER_WIDTH = 2;

function widthsBetween(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay) / UNITS_PER_WIDTH;
}

/**
 * Turns finger movement into speed, changes of direction and steadiness.
 *
 * Speed is a leaky total of distance: movement adds to it, time drains it. That makes it
 * independent of how often positions arrive, safe with a time step of zero, and it falls
 * to nothing by itself when the finger stops.
 */
export class StrokeTracker {
  /** Smoothed speed in bowl widths per second. */
  speed = 0;
  /** How even the recent strokes are, 0 to 1. */
  steadiness: number = TUNING.stroke.neutralSteadiness;
  /** Both whisks hear the same beats, but forgive different amounts of wobble. */
  previousSteadiness: number = TUNING.stroke.neutralSteadiness;
  level = 0;
  touching = false;
  /** Where the latest change of direction happened. */
  turnX = 0;
  turnY = 0;

  private time = 0;
  private lastX = 0;
  private lastY = 0;
  /** Start of the current stroke, and the farthest point from it so far. */
  private startX = 0;
  private startY = 0;
  private farX = 0;
  private farY = 0;
  private farDistance = 0;
  private farTime = 0;
  private lastTurn: number | null = null;
  /** When the rhythm was last confirmed. Lifting the finger does not refresh it. */
  private lastBeat = 0;
  private averageGap = 0;
  private wobble = 0;

  /** Finger lands. The jump from where it lifted never counts as movement. */
  begin(at: BowlPoint): void {
    this.touching = true;
    this.lastX = at.x;
    this.lastY = at.y;
    this.startStroke(at.x, at.y);
    this.lastTurn = null;
  }

  /** Finger moved `dt` seconds after the previous call. Returns true on a change of direction. */
  move(to: BowlPoint, dt: number): boolean {
    this.drain(dt);
    const distance = widthsBetween(this.lastX, this.lastY, to.x, to.y);
    const { smoothing, minimumTravel } = TUNING.stroke;
    this.speed += dt > 0 ? (distance / dt) * -Math.expm1(-dt / smoothing) : distance / smoothing;
    this.lastX = to.x;
    this.lastY = to.y;

    const fromStart = widthsBetween(this.startX, this.startY, to.x, to.y);
    if (fromStart >= this.farDistance) {
      this.farX = to.x;
      this.farY = to.y;
      this.farDistance = fromStart;
      this.farTime = this.time;
      return false;
    }
    // Coming back from the farthest point is a turn at any angle. A circle turns twice per lap.
    if (this.farDistance < minimumTravel) return false;
    if (widthsBetween(this.farX, this.farY, to.x, to.y) < minimumTravel) return false;
    this.turn(to);
    return true;
  }

  /** What the speed looks like after a quiet moment. Changes nothing, so frames never affect strokes. */
  speedAfter(quiet: number): number {
    const { readingGap, smoothing } = TUNING.stroke;
    return this.speed * Math.exp(-Math.max(0, quiet - readingGap) / smoothing);
  }

  /** Time passes without movement. */
  wait(dt: number): void {
    this.drain(dt);
  }

  end(): void {
    this.touching = false;
  }

  reset(): void {
    this.end();
    this.speed = 0;
    this.time = 0;
    this.forgetRhythm();
    this.steadiness = this.previousSteadiness = TUNING.stroke.neutralSteadiness;
  }

  private drain(dt: number): void {
    this.time += dt;
    const { smoothing, rhythmPause, neutralSteadiness } = TUNING.stroke;
    this.speed *= Math.exp(-dt / smoothing);
    if (this.lastTurn !== null && this.time - this.lastTurn > rhythmPause) this.lastTurn = null;
    if (this.averageGap !== 0 && this.time - this.lastBeat > rhythmPause) this.forgetRhythm();
    if (this.averageGap === 0) {
      const ease = -Math.expm1(-dt / rhythmPause);
      this.steadiness += (neutralSteadiness - this.steadiness) * ease;
      this.previousSteadiness += (neutralSteadiness - this.previousSteadiness) * ease;
    }
  }

  private forgetRhythm(): void {
    this.lastTurn = null;
    this.averageGap = 0;
    this.wobble = 0;
  }

  private startStroke(x: number, y: number): void {
    this.startX = this.farX = x;
    this.startY = this.farY = y;
    this.farDistance = 0;
    this.farTime = this.time;
  }

  private turn(to: BowlPoint): void {
    const at = this.farTime;
    this.turnX = this.farX;
    this.turnY = this.farY;
    if (this.lastTurn !== null) this.judgeRhythm(at - this.lastTurn);
    this.lastTurn = at;
    this.startStroke(this.farX, this.farY);
    this.farX = to.x;
    this.farY = to.y;
    this.farDistance = widthsBetween(this.startX, this.startY, to.x, to.y);
  }

  private judgeRhythm(gap: number): void {
    const { rhythmMemory } = TUNING.stroke;
    this.lastBeat = this.time;
    if (this.averageGap === 0) {
      this.averageGap = gap;
      return;
    }
    const difference = Math.abs(gap - this.averageGap) / this.averageGap;
    this.wobble += (difference - this.wobble) * rhythmMemory;
    this.averageGap += (gap - this.averageGap) * rhythmMemory;
    this.steadiness = this.score(this.level);
    this.previousSteadiness = this.score(Math.max(0, this.level - 1));
  }

  private score(level: number): number {
    const { humanWobble, wobblePerLevel, wobbleRange } = TUNING.stroke;
    return 1 - Math.min(1, Math.max(0, (this.wobble - humanWobble - level * wobblePerLevel) / wobbleRange));
  }
}
