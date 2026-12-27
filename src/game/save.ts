import type { Progress } from '../logic/DayRun';

const KEY = 'matcha-whiskers-progress-1';

/** Reads what the phone kept. Private windows and broken data simply mean a new start. */
export function loadProgress(): Progress | undefined {
  try {
    // For testing: add ?new to the address to start over.
    if (new URLSearchParams(location.search).has('new')) return undefined;
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return kept && typeof kept === 'object' ? (kept as Progress) : undefined;
  } catch {
    return undefined;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Playing without a save is fine.
  }
}
