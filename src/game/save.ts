import type { Progress } from '../logic/DayRun';
import type { UpgradeId } from '../shared/types';

const KEY = 'matcha-whiskers-progress-2';

/** The number of days on the road when this was saved. Lets a longer road move old days. */
const ROAD = 49;
/** Which telling of the story this was. The second one has Hana on the trip. */
const TALE = 2;

/** How many times this progress was saved, as far as this page knows, and which page did it last. */
let saves = 0;
let by = '';
const ME = Math.random().toString(36).slice(2);

/** Reads what the phone kept. Private windows and broken data simply mean a new start. */
export function loadProgress(): Progress | undefined {
  if (testing()) return undefined;
  const kept = read();
  saves = countOf(kept);
  by = writerOf(kept);
  if (!kept) return undefined;
  try {
    if (!makesSense(kept)) throw new Error('not a save');
    const progress = withLadders(withUbe(withTaiyaki(withFuji(withOldWhisk(withCakeDay(kept as Progress))))));
    const lit = 'road' in kept ? progress : withFireworks(progress);
    const along = 'tale' in kept ? lit : withHana(lit);
    return withNara(along, Number((kept as { road?: number }).road ?? 0));
  } catch {
    putAside();
    return undefined;
  }
}

/** A save that nobody can read is not thrown away. It may still help to find out what happened. */
function putAside(): void {
  try {
    localStorage.setItem(`${KEY}-damaged`, localStorage.getItem(KEY) ?? '');
  } catch {
    // Then there is no room for it.
  }
}

const isPlain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether this has the shape of a save, of any age. */
function makesSense(kept: object): boolean {
  const { day, coins = 0, best = {}, upgrades = {}, friends = {}, gold = [], garden = [], told = 0 } = kept as Record<string, unknown>;
  return [day, coins, told].every(Number.isFinite) && [best, upgrades, friends].every(isPlain) && [gold, garden].every(Array.isArray);
}

/** The last day somebody has been to. They may be visiting an older one right now. */
const farthestOf = ({ day, best, told }: Progress): number => Math.max(day, told ?? 0, ...Object.keys(best ?? {}).map(Number));

/** Saves from before the cake stand know one day less. Their later days move up, and whoever was past day 4 gets the stand. */
function withCakeDay(kept: Progress): Progress {
  const { day, best, upgrades } = kept;
  if (!upgrades || 'cake' in upgrades) return kept;
  const moved = (old: number): number => (old >= 5 ? old + 1 : old);
  return {
    ...kept,
    day: moved(day),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, seals]) => [moved(Number(old)), seals])),
    upgrades: farthestOf(kept) >= 5 ? { ...upgrades, cake: 1 } : upgrades,
  };
}

/** When the road ended on day 10, that was another day than the one Old Tetsu has now. Coins stay, and the new day opens. */
function withOldWhisk(kept: Progress): Progress {
  const { day, evening, best, upgrades } = kept;
  // Whoever has been past day 10 already knew Old Tetsu.
  if (!upgrades || 'stove' in upgrades || farthestOf(kept) > 10) return kept;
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
  const moved = (old: number): number => (old >= 15 ? old + 2 : old);
  return {
    ...kept,
    day: moved(day),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, seals]) => [moved(Number(old)), seals])),
    ...(told !== undefined && { told: moved(told) }),
    upgrades: farthestOf(kept) >= 15 || upgrades.teaJar ? { ...upgrades, berry: 1 } : upgrades,
  };
}

/** Whoever has been past the days that now need the iron or the honey gets them as a present. */
function withTaiyaki(kept: Progress): Progress {
  const { upgrades } = kept;
  if (!upgrades || 'iron' in upgrades) return kept;
  const far = farthestOf(kept);
  return { ...kept, upgrades: { ...upgrades, iron: Number(far >= 10 || !!upgrades.longTruck), honey: Number(far >= 18 || !!upgrades.drum) } };
}

/** The purple yams came to the last two days later. Whoever has been there gets them as a present. */
function withUbe(kept: Progress): Progress {
  const { upgrades } = kept;
  if (!upgrades || 'ube' in upgrades) return kept;
  return { ...kept, upgrades: { ...upgrades, ube: Number(farthestOf(kept) >= 20) } };
}

/**
 * Kyoto got four more days and Nara three, so everything from the storm on comes seven days later.
 * Whoever was past the storm finds the new days open on the road, and Kiku on the truck. Whoever stands right before it goes there first.
 */
function withNara(kept: Progress, road: number): Progress {
  if (road >= 35) return kept;
  const { day, best, gold, told, untold, upgrades } = kept;
  if (day === 19 && farthestOf(kept) === 19 && !best?.[19]) {
    // What this day has brought so far stays in the purse.
    const { now, unread: _, line: __, ...rest } = kept;
    return { ...rest, coins: kept.coins + (now?.earned ?? 0), told: 18 };
  }
  const moved = (old: number): number => (old >= 19 ? old + 7 : old);
  const { now } = kept;
  return {
    ...kept,
    day: moved(day),
    // A day in the middle goes on: its plan starts with its number.
    ...(now && { now: { ...now, plan: String(now.plan).replace(/^\d+/, String(moved(day))) } }),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, seals]) => [moved(Number(old)), seals])),
    ...(Array.isArray(gold) && { gold: gold.map(moved) }),
    ...(told !== undefined && { told: moved(told) }),
    ...(untold !== undefined && { untold: moved(untold) }),
    ...(upgrades && farthestOf(kept) >= 19 && { upgrades: { ...upgrades, kiku: 1 } }),
  };
}

/** In the first telling Hana stayed at home until the last night in Tokyo, and no wheel came off in Okinawa. */
function withHana(kept: Progress): Progress {
  const { day, evening, best, told } = kept;
  const far = farthestOf(kept);
  if (far >= 7 && far <= 11 && (told ?? 0) >= 7) return { ...kept, joins: true };
  // What happens in the storm is new, and the morning after needs it.
  if (day === 25 && far === 25) return evening && best?.[25] ? { ...kept, unread: true, line: 0 } : { ...kept, told: 24 };
  return kept;
}

/** Before there was a sieve, some things had fewer steps, and a few of them did all the work. Nobody loses a thing they could see. */
function withLadders(kept: Progress): Progress {
  const { upgrades } = kept;
  if (!upgrades || 'sieve' in upgrades) return kept;
  const step = (id: UpgradeId, ...now: readonly number[]) => ({ [id]: now[Math.min(upgrades[id] ?? 0, now.length - 1)] ?? 0 });
  return {
    ...kept,
    upgrades: {
      ...upgrades, sieve: 0,
      ...step('grillUp', 0, 2, 3, 5), ...step('ironUp', 0, 2, 3, 5), ...step('cushions', 0, 1, 1, 2, 3, 3), ...step('sobaSkill', 0, 2, 3), ...step('sumiSkill', 0, 1, 3),
    },
  };
}

/** Before the fireworks, the last evening was day 20. Now it is day 21, and whoever was there gets the new day first. */
function withFireworks(kept: Progress): Progress {
  const { day, best, gold, told, unread } = kept;
  const { 20: last, ...rest } = best ?? {};
  return {
    ...kept,
    best: last === undefined ? rest : { ...rest, 21: last },
    ...(Array.isArray(gold) && { gold: gold.map((one) => (one === 20 ? 21 : one)) }),
    ...(told !== undefined && told >= 20 && { told: 19 }),
    ...(day === 20 && { evening: false, unread: false, retell: false }),
    // Whoever left in the middle of the ending has not heard it yet.
    ...(day === 20 && unread && last !== undefined && { untold: 21 }),
  };
}

/** `old`: another tab has saved newer progress. That one is kept, and this page is out of date. `blocked`: this browser keeps nothing. */
export function saveProgress(progress: Progress): 'saved' | 'old' | 'blocked' {
  if (testing()) return 'saved';
  if (isBehind()) return 'old';
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...progress, saves: saves + 1, by: ME, road: ROAD, tale: TALE }));
    saves += 1;
    by = ME;
  } catch {
    // Playing without a save is fine, as long as the player knows.
    return 'blocked';
  }
  return 'saved';
}

/** Whether another tab has played on since this page last saved. */
export function isBehind(): boolean {
  if (testing()) return false;
  const kept = read();
  const count = countOf(kept);
  // Two tabs can save in the same moment. The one whose save was replaced sees another name on it.
  return count > saves || (count === saves && writerOf(kept) !== by);
}

/** With ?new in the address the game starts from zero and leaves the real save alone. */
function testing(): boolean {
  return new URLSearchParams(location.search).has('new');
}

function read(): object | undefined {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (kept !== null && typeof kept !== 'object') throw new Error('not a save');
    return kept ?? undefined;
  } catch {
    putAside();
    return undefined;
  }
}

function writerOf(kept: object | undefined): string {
  return kept && 'by' in kept && typeof kept.by === 'string' ? kept.by : '';
}

function countOf(kept: object | undefined): number {
  const count: unknown = kept && 'saves' in kept ? kept.saves : 0;
  return typeof count === 'number' && Number.isFinite(count) ? count : 0;
}
