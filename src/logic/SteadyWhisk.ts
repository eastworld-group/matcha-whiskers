import { TUNING } from '../config/tuning';
import type { BowlPoint } from '../shared/types';

const feel = TUNING.steady;

/** A stationary finger or held key traces ordinary strokes through the same input path as a drag. */
export class SteadyWhisk {
  private since = Infinity;
  private x = 0;
  private y = 0;
  private readonly at = { x: 0, y: 0 };

  start({ x, y }: BowlPoint, ms: number): void {
    this.x = x;
    this.y = y;
    this.since = ms;
  }

  hand({ x, y }: BowlPoint): boolean {
    if (this.since === Infinity) return false;
    if (Math.hypot(x - this.x, y - this.y) <= feel.slop) return true;
    this.stop();
    return false;
  }

  stop(): void { this.since = Infinity; }

  stroke(ms: number): BowlPoint | null {
    const t = (ms - this.since) / 1000 - feel.delay;
    if (t <= 0) return null;
    this.at.x = feel.reach * Math.sin(t * Math.PI * feel.strokes);
    return this.at;
  }
}
