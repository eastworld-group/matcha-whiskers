import { beforeCheese, DAYS, EXTRAS, PARTS } from '../config/content';
import { GARDEN, HOUSE } from '../config/garden';
import { stampsOf } from '../config/trails';
import { validBoard } from '../logic/board';
import type { Progress } from '../logic/DayRun';
import type { ItemId, UpgradeId } from '../shared/types';

const KEY = 'matcha-whiskers-progress-2';

/** The number of days on the road when this was saved. Lets a longer road move old days. */
const ROAD = DAYS.length;
/** Which telling of the story this was. The second one has Hana on the trip, the third local food, the fourth Yuki’s tea. */
// Shared tables can put orders at new addresses. Older clients must leave them intact.
// The sixth telling welcomes twenty more neighbours on existing days.
const TALE = 6;

/** How many times this progress was saved, as far as this page knows, and which page did it last. */
let saves = 0;
let by = '';
/** A game nobody has played yet. */
const FRESH = { day: 1, evening: false, coins: 0, best: {}, upgrades: Object.fromEntries([...PARTS, ...EXTRAS].map(({ id }) => [id, 0])), friends: {}, gold: [], garden: [], told: 0, learned: [], made: {}, feats: {}, guests: 0, rewards: [] };
const ME = Math.random().toString(36).slice(2);

/** Reads what the phone kept. Private windows and broken data simply mean a new start. */
export function loadProgress(): Progress | undefined {
  if (testing()) return undefined;
  const kept = read();
  saves = countOf(kept);
  by = writerOf(kept);
  const safe = readSafe();
  safeStars = starsIn(safe?.best);
  safePainted = safe?.painted === true;
  if (kept && isNewer(kept)) outdated = closed = true;
  if (outdated) return undefined;
  if (!kept) return recovered(safe);
  try {
    const current = upToDate(kept);
    // A lost print alone should never cost an unfinished day.
    const now = safePainted && !current.painted ? { ...current, painted: true, paint: safe?.paint } : current;
    if (!safe || !lostSomething(now, safe)) return now === current ? now : recovered(now);
    // The replaced one stays at hand. Somebody may have started over in that older copy.
    try {
      localStorage.setItem(`${KEY}-before`, localStorage.getItem(KEY) ?? '');
    } catch {
      // Then there is no room for it.
    }
    // The days of a shorter road have other numbers, so their stars cannot be told apart.
    if ((kept as { road?: number }).road !== ROAD) return recovered(safe);
    const best = { ...safe.best };
    for (const [day, stars] of Object.entries(now.best ?? {})) best[Number(day)] = Math.max(stars, best[Number(day)] ?? 0);
    return recovered({ ...safe, best, painted: now.painted || safe.painted });
  } catch {
    putAside();
    return recovered(safe);
  }
}

/** A game from the second copy is the save again from now on, so that replacing it keeps it, too. */
function recovered(safe: Progress | undefined): Progress | undefined {
  if (safe) saveProgress(safe);
  return safe;
}

/** The furthest state of this game, beside the save. Older versions know nothing of it, so they cannot spoil it. */
const SAFE = `${KEY}-safe`;
let safeStars = 0;
let safePainted = false;
const starsIn = (best: Progress['best'] = {}): number => Object.values(best).reduce((sum, stars) => sum + stars, 0);

function readSafe(): Progress | undefined {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SAFE) ?? 'null');
    if (!isPlain(kept)) return undefined;
    if (isNewer(kept)) outdated = closed = true;
    return outdated ? undefined : upToDate(kept);
  } catch {
    return undefined;
  }
}

/** Stars, hearts and everything bought are never taken away. When some are missing, an older copy of the game has written this save. */
function lostSomething(now: Progress, safe: Progress): boolean {
  const less = (mine: object = {}, theirs: object = {}) => Object.entries(theirs).some(([name, count]) => count > ((mine as Record<string, number>)[name] ?? 0));
  const gone = (mine: readonly (string | number)[] = [], theirs: readonly (string | number)[] = []) => theirs.some((name) => !mine.includes(name));
  return less(now.best, safe.best) || less(now.upgrades, safe.upgrades) || less(now.friends, safe.friends) || gone(now.garden, safe.garden) || gone(now.rewards, safe.rewards) || gone(now.stamps, safe.stamps);
}

/** This page is an older copy, kept for playing offline, and the save comes from a newer one. It must stay as it is. */
export let outdated = false;
/** Whether this comes from a version with a longer road or a newer story than this one. */
export const isNewer = (kept: object): boolean => Number((kept as { road?: number }).road ?? 0) > ROAD || Number((kept as { tale?: number }).tale ?? 0) > TALE;

/** A save of any age, as this version would have written it. */
function upToDate(kept: object): Progress {
  if (!makesSense(kept)) throw new Error('not a save');
  // A Nagano save already uses today's numbering and ladders. A sparse
  // upgrade list in a backup must not move those days a second time.
  const road = Number((kept as { road?: number }).road ?? 0);
  const progress = road >= 56 ? kept as Progress : withLadders(withUbe(withTaiyaki(withFuji(withOldWhisk(withCakeDay(kept as Progress))))));
  const lit = 'road' in kept ? progress : withFireworks(progress);
  const along = 'tale' in kept ? lit : withHana(lit);
  const now = withHouse(withCounts(withNara(along, road)));
  // Something odd inside may only show after the days have moved.
  if (!makesSense(now)) throw new Error('not a save');
  // Earlier trips have no reserved pairs. Missing cream stays absent (stock art).
  const moment = now.now;
  const oldRail = moment?.waiter && !Array.isArray(moment.waiter.pairs);
  // Old lesson names stay distinct from newer pages for the same drink.
  const learned = Array.isArray(now.learned) ? now.learned.filter((lesson): boolean => typeof lesson === 'string') : undefined;
  // Only a game opened from an older save needs coins set aside on its first visit.
  // An older save or code has no first bowl waiting, even if it owns a better whisk.
  const { stamps, oldFoam, board, film, painted, paint, ...rest } = now;
  const porch = DAYS.find(plan => plan.day === now.day)?.board;
  const uji = road >= 70;
  // Uji only adds days at the end. Keep the current evening or
  // unfinished service exactly where it was, including all earlier purchases.
  // A first trip through the old game never counts as a return visit.
  const visits = stampsOf(stamps, now.best);
  return { ...rest, ...(visits.length && { stamps: visits }), learned, reserved: now.reserved === true,
    ...(uji && porch && validBoard(board, now.day) && { board }),
    ...(uji && painted === true && { painted, paint: paint === 1 || paint === 2 ? paint : 0 }),
    ...(uji && film && { film }),
    ...(oldFoam !== undefined && Number.isFinite(oldFoam) && oldFoam >= 0 && oldFoam <= 1 && { oldFoam }),
    upgrades: { post: 0, glow: 0, board: 0, basket: 0, doorbell: 0, ladder: 0, bigLight: 0, branch: 0, oven: 0, brush: 0, street: 0, ...now.upgrades },
    // Older bowls know only the player's explicit choice. Let aim choose afresh.
    ...(moment && { now: { ...moment, target: moment.target ?? -1,
      ...(moment.bowl && { bowl: { ...moment.bowl, cheese: moment.bowl.cheese === true } }),
      // Older stands held only matcha cake.
      ...(moment.cake && { cake: { ...moment.cake, item: moment.cake.item ?? 'cake', flowers: moment.cake.flowers ?? 0 } }),
      ...(oldRail && { waiter: { ...moment.waiter, pairs: [] } }),
    } }),
  };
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
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, stars]) => [moved(Number(old)), stars])),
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
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, stars]) => [moved(Number(old)), stars])),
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
    const { now, unread: _, line: __, lines: ___, ...rest } = kept;
    return { ...rest, coins: kept.coins + (now?.earned ?? 0), told: 18 };
  }
  const moved = (old: number): number => (old >= 19 ? old + 7 : old);
  const { now } = kept;
  return {
    ...kept,
    day: moved(day),
    // A day in the middle goes on: its plan starts with its number.
    ...(now && { now: { ...now, plan: String(now.plan).replace(/^\d+/, String(moved(day))) } }),
    best: Object.fromEntries(Object.entries(best ?? {}).map(([old, stars]) => [moved(Number(old)), stars])),
    ...(Array.isArray(gold) && { gold: gold.map(moved) }),
    ...(told !== undefined && { told: moved(told) }),
    ...(untold !== undefined && { untold: [untold].flat().map((one) => moved(Number(one))) }),
    ...(upgrades && farthestOf(kept) >= 19 && { upgrades: { ...upgrades, kiku: 1 } }),
  };
}

/** The road grew at its end. The old garden and the house now share one list. */
function withHouse(kept: Progress): Progress {
  if (!kept.garden) return kept;
  const pieces = new Set([...GARDEN, ...HOUSE].map(({ id }) => id));
  return { ...kept, garden: kept.garden.filter((id) => pieces.has(id)) };
}

/** Before there was a board with tasks, nobody counted. Every finished day tells what was served on it at least, so nobody starts from nothing. */
function withCounts(kept: Progress): Progress {
  if (kept.made) return kept;
  const made: Partial<Record<ItemId, number>> = {};
  let guests = 0;
  let silky = 0;
  for (const plan of DAYS) {
    const stars = kept.best?.[plan.day] ?? 0;
    if (!stars) continue;
    guests += plan.guests.length;
    for (const { drink, sweet, second } of beforeCheese(plan)) for (const item of [drink, sweet, second]) if (item) made[item] = (made[item] ?? 0) + 1;
    // Only a day with all its stars was surely one with good foam.
    if (stars === 3) silky += Math.ceil(plan.guests.length / 2);
  }
  return { ...kept, made, guests, feats: { silky } };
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
    ...(day === 20 && unread && last !== undefined && { untold: [21] }),
  };
}

/** `old`: another tab has saved newer progress. That one is kept, and this page is out of date. `blocked`: this browser keeps nothing. */
export function saveProgress(progress: Progress): 'saved' | 'old' | 'blocked' {
  if (testing() || closed) return 'saved';
  if (isBehind()) return 'old';
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...portableGame(progress), saves: saves + 1, by: ME }));
    saves += 1;
    by = ME;
    keepSafe(progress);
  } catch {
    // Playing without a save is fine, as long as the player knows.
    return 'blocked';
  }
  return 'saved';
}

/** Every evening, and whenever a day brought more stars. In between, the save itself is enough. */
function keepSafe(progress: Progress): void {
  const stars = starsIn(progress.best);
  const newPaint = progress.painted && !safePainted;
  if (!newPaint && (!stars || (stars <= safeStars && !progress.evening))) return;
  try {
    const painted = safePainted || progress.painted === true;
    localStorage.setItem(SAFE, JSON.stringify(portableGame(painted ? { ...progress, painted: true } : progress)));
    safePainted = painted;
    safeStars = stars;
  } catch {
    // The save itself is there. This was only the second one.
  }
}

/** After another game has taken the place of this one, nothing of the old one may be written over it. */
let closed = false;

/** The save as it lies on this phone, for a code. */
export const keptGame = (): object | undefined => (testing() ? undefined : read());

/** Use live progress even if storage is full. Exporting must not write a new autosave. */
export const portableGame = (progress: Progress) => ({ ...progress, road: ROAD, tale: TALE, reserved: true });

/** The game that was here before this one. It may come from an older version, so its days move first, and only once. */
export function previousGame(): object | undefined {
  if (testing()) return undefined;
  try {
    const game = JSON.parse(localStorage.getItem(`${KEY}-before`) ?? 'null');
    return isPlain(game) && !isNewer(game) ? { ...upToDate(game), road: ROAD, tale: TALE } : undefined;
  } catch {
    return undefined;
  }
}

// A replay can be on day 3 with 27 evenings finished. Keep both numbers on this phone only.
const COPY = `${KEY}-copy`;
type Copy = { day: number; through: number };
let temporary: Copy | undefined;
export function lastCopy(): Copy | undefined {
  if (temporary || testing()) return temporary;
  try {
    const copy = JSON.parse(localStorage.getItem(COPY) || 'null');
    if (Number.isInteger(copy?.day) && Number.isInteger(copy.through)) return copy;
  } catch {
    // Private windows may refuse reads as well as writes.
  }
}

export function rememberCopy(day: number, best: Progress['best']): void {
  const copy = { day, through: Math.max(0, ...Object.keys(best).map(Number)) };
  if (!testing()) {
    try {
      localStorage.setItem(COPY, JSON.stringify(copy));
      temporary = undefined;
    } catch {
      temporary = copy;
    }
  } else temporary = copy;
}

/** What tells whether a loaded game has been played since. */
const LOADED = `${KEY}-loaded`;
function markOf(text: string): string {
  try {
    const p = JSON.parse(text) as Progress;
    const { day, coins, best, now, board, film } = p;
    return JSON.stringify([day, coins, starsIn(best), now?.earned ?? 0,
      !!p.painted, p.paint ?? 0, board?.day, board?.open, board?.chosen,
      !!p.evening, p.told ?? 0, !!p.unread, !!p.retell, p.line ?? 0, p.lines, p.untold, !!p.joins,
      film?.again, film?.shot, film?.pressed, film?.tasting?.stage]);
  } catch {
    return '';
  }
}

/** Puts another game in the place of this one, or a new one. The page has to be loaded again after it. The old one stays aside. */
export function replaceGame(kept?: object): boolean {
  // A test game was never kept, so a new one starts by loading the page again. The real save stays as it is.
  if (testing()) return !kept;
  if (outdated || (kept && isNewer(kept))) return false;
  try {
    // Another tab may have played on. It has to see that this is newer.
    const count = Math.max(saves, countOf(read())) + 1;
    // An old copy still needs its reserve when the page reloads. A fresh start never does.
    const next = JSON.stringify({ road: ROAD, tale: TALE, reserved: !kept, ...(kept ?? FRESH), saves: count, by: ME });
    const before = `${KEY}-before`;
    const backup = localStorage.getItem(before);
    const now = localStorage.getItem(KEY) ?? '';
    // A copy that was only loaded, and not played, must not push out the game from before it. Going back and forth still works.
    const mark = markOf(now);
    // Two copies of one day can look alike, so only exactly the game that waits there counts as going back.
    const goesBack = !!kept && JSON.stringify(kept) === JSON.stringify(previousGame());
    const onlyLoaded = !!backup && mark !== '' && mark === localStorage.getItem(LOADED) && !goesBack;
    if (!onlyLoaded) localStorage.setItem(before, now);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // A full phone must not lose the previous game to a failed swap.
      localStorage.setItem(before, backup ?? '');
      return false;
    }
    try {
      // Whoever went back has their own game again.
      localStorage.setItem(LOADED, goesBack ? '' : markOf(next));
    } catch {
      // Then the next swap simply keeps the game from right before it.
    }
    closed = true;
    temporary = undefined;
  } catch {
    return false;
  }
  // The second copy belonged to the old game.
  try {
    localStorage.setItem(SAFE, 'null');
  } catch {
    // There was none.
  }
  // The game that is here now has no copy yet.
  try {
    localStorage.removeItem(COPY);
  } catch {
    // The swap itself already succeeded.
  }
  return true;
}

/** Whether a change in what the browser keeps was one of the save itself, and not a switch for the sound. */
export const isSave = (key: string | null): boolean => key === null || key === KEY;

/** Whether another tab has played on since this page last saved. */
export function isBehind(): boolean {
  if (testing()) return false;
  const kept = read();
  const count = countOf(kept);
  // Two tabs can save in the same moment. The one whose save was replaced sees another name on it.
  return count > saves || (count === saves && writerOf(kept) !== by);
}

/** With ?new in the address the game starts from zero and leaves the real save alone. */
export function testing(): boolean {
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
