import type { Progress } from '../logic/DayRun';

const KEY = 'matcha-whiskers-progress-2';

/** How many times this progress was saved, as far as this page knows. */
let saves = 0;

/** Reads what the phone kept. Private windows and broken data simply mean a new start. */
export function loadProgress(): Progress | undefined {
  if (testing()) return undefined;
  const kept = read();
  saves = countOf(kept);
  return kept && withFuji(withOldWhisk(withCakeDay(kept as Progress)));
}

/** Saves from before the cake stand know one day less. Their later days move up, and whoever was past day 4 gets the stand. */
function withCakeDay(kept: Progress): Progress {
  const { day, best, upgrades } = kept;
  if (!upgrades || 'cake' in upgrades) return kept;
  const moved = (old: number): number => (old >= 5 ? old + 1 : old);
  return {
    ...kept,
    day: moved(day),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, seals]) => [moved(Number(old)), seals])),
    upgrades: day >= 5 ? { ...upgrades, cake: 1 } : upgrades,
  };
}

/** When the road ended on day 10, that was another day than the one Old Tetsu has now. Coins stay, and the new day opens. */
function withOldWhisk(kept: Progress): Progress {
  const { day, evening, best, upgrades } = kept;
  if (!upgrades || 'stove' in upgrades) return kept;
  const { 10: _, ...rest } = best ?? {};
  return { ...kept, best: rest, evening: evening && day !== 10 };
}

/** Before Mt Fuji was on the road, Kyoto came two days earlier. Whoever was there already has its part. */
function withFuji(kept: Progress): Progress {
  const { day, best, told, upgrades } = kept;
  if (!upgrades || !('stove' in upgrades) || 'berry' in upgrades) return kept;
  // A test version already had the mountain, with sugar in the place of the strawberries.
  if ('sugar' in upgrades) {
    const { sugar, ...others } = upgrades as Record<string, number>;
    return { ...kept, upgrades: { ...others, berry: sugar } };
  }
  // Somebody who has been to Kyoto may be visiting an older day right now.
  const farthest = Math.max(day, told ?? 0, ...Object.keys(best ?? {}).map(Number));
  const moved = (old: number): number => (old >= 15 ? old + 2 : old);
  return {
    ...kept,
    day: moved(day),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, seals]) => [moved(Number(old)), seals])),
    ...(told !== undefined && { told: moved(told) }),
    upgrades: farthest >= 15 || upgrades.teaJar ? { ...upgrades, berry: 1 } : upgrades,
  };
}

/** Returns false when another tab has saved newer progress. That one is kept, and this page is out of date. */
export function saveProgress(progress: Progress): boolean {
  if (testing()) return true;
  if (countOf(read()) > saves) return false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...progress, saves: saves + 1 }));
    saves += 1;
  } catch {
    // Playing without a save is fine.
  }
  return true;
}

/** With ?new in the address the game starts from zero and leaves the real save alone. */
function testing(): boolean {
  return new URLSearchParams(location.search).has('new');
}

function read(): object | undefined {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return kept && typeof kept === 'object' ? kept : undefined;
  } catch {
    return undefined;
  }
}

function countOf(kept: object | undefined): number {
  const count: unknown = kept && 'saves' in kept ? kept.saves : 0;
  return typeof count === 'number' && Number.isFinite(count) ? count : 0;
}
