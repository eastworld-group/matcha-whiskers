import { TUNING } from '../config/tuning';
import type { Cook } from './LayeredCat';
import { clamp01, smooth } from './motion';

const { acting, staff } = TUNING;

/** One stroke has a lift, the work itself and a soft return to the apron.
 * A long pour can hold the middle until the kettle shuts off. */
export function workWeight(left: number): number {
  const t = clamp01(left);
  return smooth(t / acting.release) * smooth((1 - t) / acting.liftTime);
}

export function workStroke(name: Cook, left: number): number {
  const t = 1 - clamp01(left);
  const wave = name === 'soba' ? Math.sin(t * Math.PI * acting.shakes)
    : name === 'sumi' ? 1 : Math.sin(t * Math.PI * acting.fans);
  return wave * workWeight(left);
}

/** The celebration travels past the truck one crew member at a time. */
export function cheer(clock: number, seat: number): number {
  const t = (clock % acting.encore - seat * acting.delay) / staff.hopSeconds;
  return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t) ** 2;
}
