import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';

/**
 * How many paw prints Gen has so far on a contest day. He keeps step with the guests and gets to the day's goal.
 * Whoever is faster only makes him try harder, so he is never far ahead and never far behind. Nothing is lost when he has more.
 */
export function genPaws({ goal, served, totalGuests }: Pick<DaySnapshot, 'goal' | 'served' | 'totalGuests'>): number {
  if (totalGuests === 0) return 0;
  return Math.max(Math.min(goal.count, Math.round((goal.count * served) / totalGuests)), goal.have - TUNING.contest.behind);
}
