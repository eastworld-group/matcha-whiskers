import type { Progress } from '../logic/DayRun';

const KEY = 'matcha-whiskers-progress-1';

/** How many times this progress was saved, as far as this page knows. */
let saves = 0;

/** Reads what the phone kept. Private windows and broken data simply mean a new start. */
export function loadProgress(): Progress | undefined {
  if (testing()) return undefined;
  const kept = read();
  saves = countOf(kept);
  return kept as Progress | undefined;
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
