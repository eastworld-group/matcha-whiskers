import type { DaySnapshot } from '../shared/types';

/**
 * How many paw prints Gen has so far on a contest day. He keeps step with the guests and ends exactly at the day's goal,
 * so he is never far ahead and never far behind. Nothing is lost when he has more.
 */
export function genPaws({ goal, served, totalGuests }: Pick<DaySnapshot, 'goal' | 'served' | 'totalGuests'>): number {
  return totalGuests > 0 ? Math.min(goal.count, Math.round((goal.count * served) / totalGuests)) : 0;
}
