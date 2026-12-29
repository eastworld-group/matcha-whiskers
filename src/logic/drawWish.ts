import { TUNING } from '../config/tuning';
import type { DrawWish } from '../shared/types';

/** Offsets count dabs, not coordinates. A gap between two strokes is never a line. */
export function drawWish(cream: readonly number[], starts: readonly number[]): DrawWish | undefined {
  const { short, long, strokes, radius, around, close } = TUNING.mix.drawing;
  let dots = 0, stripes = 0;
  for (let s = 0; s < starts.length; s++) {
    const first = starts[s]! * 2;
    const end = (starts[s + 1] ?? cream.length / 2) * 2;
    if (first >= end) continue;
    const x = cream[first]!, y = cream[first + 1]!;
    let span = 0, winding = 0;
    for (let i = first + 2; i < end; i += 2) {
      const a = cream[i - 2]!, b = cream[i - 1]!, c = cream[i]!, d = cream[i + 1]!;
      span = Math.max(span, Math.hypot(c - x, d - y));
      if (Math.min(Math.hypot(a, b), Math.hypot(c, d)) >= radius) {
        winding += Math.atan2(a * d - b * c, a * c + b * d);
      }
    }
    if (span <= short) dots++;
    if (span >= long) stripes++;
    if (starts.length === 1 && Math.abs(winding) >= around * Math.PI * 2 &&
        Math.hypot(cream[end - 2]! - x, cream[end - 1]! - y) <= close) return 'ring';
  }
  if (stripes >= strokes) return 'stripes';
  if (dots >= strokes) return 'dots';
}
