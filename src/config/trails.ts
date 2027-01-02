/** Three return journeys. Each stop brings back a different arrangement of the family song. */
export const TRAILS = [
  { id: 'city', title: 'City lights', days: [11, 21, 27], icon: 'lantern' },
  { id: 'water', title: 'Island tea', days: [35, 41, 49], icon: 'lemon' },
  { id: 'letter', title: 'Night post', days: [60, 66, 74], icon: 'postie-happy' },
] as const;

export const trailAt = (day: number) => TRAILS.find(trail => trail.days.some(stop => stop === day));

export function stampsOf(value: unknown, best: Readonly<Partial<Record<number, number>>> = {}): number[] {
  if (!Array.isArray(value)) return [];
  return TRAILS.flatMap(trail => trail.days.filter(day => value.includes(day) && (best[day] ?? 0) >= 2));
}
