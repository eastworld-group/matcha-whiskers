export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** The player asked the phone for less motion. Then nothing drifts or sways that does not have to. */
export const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves a value towards a target at the same pace on any frame rate. `lag` and `dt` in seconds. */
export function follow(value: number, target: number, lag: number, dt: number): number {
  return target + (value - target) * Math.exp(-dt / lag);
}

/** Reads a line through [position, value] pairs. */
export function along(stops: readonly (readonly [number, number])[], at: number): number {
  const first = stops[0]!;
  if (at <= first[0]) return first[1];
  for (let i = 1; i < stops.length; i++) {
    const [end, value] = stops[i]!;
    if (at > end) continue;
    const [start, before] = stops[i - 1]!;
    return lerp(before, value, (at - start) / (end - start));
  }
  return stops[stops.length - 1]![1];
}

export function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** Grows past 1 and settles back: a small, friendly pop. */
export function pop(t: number): number {
  const x = clamp01(t) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
}

export function mixColour(from: number, to: number, t: number): number {
  const channel = (shift: number) => Math.round(lerp((from >> shift) & 255, (to >> shift) & 255, t)) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** Repeatable random numbers, so art looks the same each time it is redrawn. */
export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
