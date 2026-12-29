import { TUNING } from '../config/tuning';
import type { DrawWish } from '../shared/types';

const { short, long, straight, strokes, slip, arcs, around, wobble } = TUNING.mix.drawing;
const TURN = 2 * Math.PI;
type Points = readonly number[];
type Stroke = { first: number; end: number };

/** Offsets count dabs, not coordinates. Never draw a line across a lift. */
export function validStarts(starts: unknown, cream: Points): starts is number[] {
  return Array.isArray(starts) && starts[0] === 0 && starts.length <= cream.length / 2 &&
    starts.every((n, i) => Number.isInteger(n) && n < cream.length / 2 && (!i || n > starts[i - 1]!));
}

export function fits(cream: Points, starts: Points, wish: DrawWish): boolean {
  if (!validStarts(starts, cream)) return false;
  const lines: Stroke[] = [];
  let count = 0;
  for (let s = 0; s < starts.length; s++) {
    const first = starts[s]! * 2;
    const end = (starts[s + 1] ?? cream.length / 2) * 2;
    let axis = first, span = 0;
    for (let i = first + 2; i < end; i += 2) {
      const distance = Math.hypot(cream[i]! - cream[first]!, cream[i + 1]! - cream[first + 1]!);
      span = Math.max(span, distance);
      if (axis === first && distance >= long) axis = i;
    }
    if (wish === 'dots' && span <= short) count++;
    if (wish === 'stripes' && span >= long) {
      if (zigzag(cream, first, end, axis)) return true;
      count++;
    }
    if (wish === 'ring' && span >= slip) lines.push({ first, end });
  }
  return wish === 'ring' ? lines.length > 0 && lines.length <= arcs && ring(cream, lines) : count >= strokes;
}

/** Follow reversals along the first long sweep, ignoring little shakes.
 * Each run needs to travel across the tea, not curl round in a spiral. */
function zigzag(p: Points, first: number, end: number, far: number): boolean {
  const span = Math.hypot(p[far]! - p[first]!, p[far + 1]! - p[first + 1]!);
  const dx = (p[far]! - p[first]!) / span, dy = (p[far + 1]! - p[first + 1]!) / span;
  let direction = 1, start = 0, peak = 0, travelled = 0, atPeak = 0, count = 0;
  for (let i = first + 2; i < end; i += 2) {
    const along = (p[i]! - p[first]!) * dx + (p[i + 1]! - p[first + 1]!) * dy;
    travelled += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
    if ((peak - along) * direction >= long) {
      if (Math.abs(peak - start) >= Math.max(long, straight * atPeak)) count++;
      direction *= -1;
      start = peak;
      travelled -= atPeak;
    }
    if ((along - peak) * direction > 0) {
      peak = along;
      atPeak = travelled;
    }
  }
  return count >= strokes || (count === strokes - 1 && Math.abs(peak - start) >= Math.max(long, straight * atPeak));
}

/** Fit a circle to the dabs themselves. The mean of the dabs alone would
 * pull the centre towards whichever side has more cream on an open ring. */
function ring(p: Points, lines: Stroke[]): boolean {
  let n = 0, mx = 0, my = 0;
  for (const { first, end } of lines) for (let i = first; i < end; i += 2) {
    mx += p[i]!;
    my += p[i + 1]!;
    n++;
  }
  mx /= n;
  my /= n;
  // Least squares for x² + y² = 2cx x + 2cy y + constant, in centred coordinates.
  let xx = 0, xy = 0, yy = 0, xr = 0, yr = 0;
  for (const { first, end } of lines) for (let i = first; i < end; i += 2) {
    const x = p[i]! - mx, y = p[i + 1]! - my, r2 = x * x + y * y;
    xx += x * x;
    xy += x * y;
    yy += y * y;
    xr += x * r2;
    yr += y * r2;
  }
  const det = 2 * (xx * yy - xy * xy);
  if (det <= Number.EPSILON) return false;
  const cx = mx + (xr * yy - yr * xy) / det;
  const cy = my + (yr * xx - xr * xy) / det;
  let sum = 0, squares = 0, winding = 0;
  const angles: number[] = [];
  for (const { first, end } of lines) {
    let turn = 0;
    for (let i = first; i < end; i += 2) {
      const x = p[i]! - cx, y = p[i + 1]! - cy;
      sum += Math.hypot(x, y);
      squares += x * x + y * y;
      angles.push(Math.atan2(y, x));
      if (i === first) continue;
      const a = p[i - 2]! - cx, b = p[i - 1]! - cy;
      turn += Math.atan2(a * y - b * x, a * x + b * y);
    }
    winding += Math.abs(turn);
  }
  // Reject spirals and stripes through the centre, and repeated passes over just one side.
  if (winding < around * TURN || squares * n > sum * sum * (1 + wobble * wobble)) return false;
  angles.sort((a, b) => a - b);
  let gap = angles[0]! + TURN - angles[n - 1]!;
  for (let i = 1; i < n; i++) gap = Math.max(gap, angles[i]! - angles[i - 1]!);
  return gap <= (1 - around) * TURN;
}
