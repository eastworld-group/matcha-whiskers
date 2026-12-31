/** Where everything on the evening page sits, and what its shelves show. Pure maths and choices, so a test can check them. */

import { CHAPTERS, DAYS, type DayPlan, type Extra, EXTRAS, FEATS, opensOn, type ShelfId, SHELVES } from '../config/content';
import type { Box } from '../config/layout';
import type { Feat, PartId, ToolId, UpgradeId } from '../shared/types';

/** All places are in units of `PAGE`, by their centre, from the middle of the page. */

export type ShelfTab = ShelfId | 'truck';
export const TABS: readonly { readonly id: ShelfTab; readonly name: string }[] = [{ id: 'truck', name: 'Truck' }, ...SHELVES];

export type EveningButton =
  | 'house' | 'page-book' | 'page-garden' | 'again' | 'drive' | `shelf-${ShelfTab}` | `buy-${UpgradeId}` | `visit-${number}`
  /** On the truck's tab another chapter, on the others more of the shelf. */
  | 'flip--1' | 'flip-1';

/** A line of text: where it starts or has its middle, how wide it may be, and its largest size. */
export interface Line {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly size: number;
  /** Lines it may have. */
  readonly lines: number;
}

/** No text gets smaller than this. */
export const SMALLEST = 12;

/** Left column. */
const LEFT = { x: -224, w: 236 };
export const TITLE: Line = { x: LEFT.x, y: -149, w: LEFT.w - 10, size: 19, lines: 1 };
/** From its upper edge. */
export const GOODNIGHT: Line = { x: LEFT.x, y: -132, w: LEFT.w, size: 13, lines: 3 };
export const STAR_Y = -56;
/** The words of the challenge are the longest, so the third star has more room. From their upper edge. */
export const STAR_WORDS: readonly Line[] = [
  { x: -313.5, y: -35, w: 57, size: 12, lines: 3 },
  { x: -249.5, y: -35, w: 71, size: 12, lines: 3 },
  { x: -160, y: -35, w: 108, size: 12, lines: 3 },
];
/** The second star counts bowls with the gold ring. */
export const SILKY = 'Silky foam';
/** On some days the goal counts silky bowls, too, on most of them fewer than the star. Both count the same bowls. */
export const goalWords = ({ feat, count }: { readonly feat: Feat; readonly count: number }): string =>
  feat !== 'silky' ? FEATS[feat].text : count > 1 ? 'Silky bowls' : 'Silky bowl';
/** `y` is the ground. The hired cats stand left and right of the truck. */
export const TRUCK = { x: LEFT.x, y: 111, w: 164, h: 101, cats: 95, cat: 44 };
/** The two outside sit behind the truck. Kiku and Pon move over to make room for the pair. */
export const CREW = (['soba', 'sumi', 'kiku', 'pon', 'haru', 'natsu'] as const).map((guest, i) => {
  const gap = TRUCK.cats * 2 / 5;
  const x = TRUCK.x + (i === 0 ? -TRUCK.cats : i === 1 ? TRUCK.cats : (i - 3.5) * gap);
  return {
    part: guest === 'haru' || guest === 'natsu' ? 'couple' as const : guest,
    picture: `${guest}-happy` as const, front: i >= 2, w: gap - 1, y: TRUCK.y + (i >= 2 ? 5 : 0),
    x, before: guest === 'kiku' ? TRUCK.x : guest === 'pon' ? TRUCK.x + gap : x,
  };
});

/** Right column. */
const RIGHT = { x: 123, w: 434, left: -94, top: -90 };
export const PURSE = { coin: -81, x: -63, y: -151, size: 20, earned: 14, gap: 12, hearts: 226 };
const TAB = { w: 75, h: 40, y: -113 };
/** What is painted of a tab. The rest is for the finger. */
export const TAB_FACE = { w: 70, h: 32, size: 14 };

/** Cards stand in two columns and three rows. With more than six, the lowest row makes room for the arrows. */
export const CARD = { w: 213, h: 62, gap: 8 };
const ROOM = 6;
const WITH_ARROWS = 4;
/** Inside a card, from its middle. */
export const CARD_ICON: Box = { x: -80, y: -5, w: 40, h: 35 };
/** A tool with a picture for every step: the one in use, small, and the next one beside it. */
export const CARD_NOW: Box = { x: -93, y: -5, w: 20, h: 26 };
export const CARD_STEP = { x: -81.5, y: -5 };
export const CARD_NEXT: Box = { x: -67, y: -5, w: 22, h: 34 };
export const CARD_DOTS = { x: -80, y: 20, gap: 7.4 };
export const CARD_NAME: Line = { x: -54, y: -18, w: 95, size: 14, lines: 1 };
/** By the middle of its lines. */
export const CARD_EFFECT: Line = { x: -54, y: 12, w: 155, size: 13, lines: 2 };
export const CARD_PRICE: Box = { x: 76, y: -16.5, w: 54, h: 22 };
export const CARD_NEW: Box = { x: -89, y: -27, w: 34, h: 17 };

const ARROW = { x: 92, y: 81, w: 58, h: 46 };
export const PAGE_DOTS = { x: RIGHT.x, y: ARROW.y, gap: 14 };

export const PART: Box = { x: RIGHT.x, y: -42, w: RIGHT.w, h: 96 };
/** Inside the part's card, from its middle. */
export const PART_ICON: Box = { x: -163, y: 0, w: 82, h: 78 };
export const PART_NAME: Line = { x: -108, y: -19, w: 218, size: 20, lines: 1 };
export const PART_EFFECT: Line = { x: -108, y: 16, w: 218, size: 14.5, lines: 2 };
export const PART_PRICE: Box = { x: 161, y: 0, w: 92, h: 42 };

/** The road of days: the chapter's name between the arrows, and below it one bead for each day. */
const FLIP = { x: 171, w: 90, h: 42 };
export const FLIP_FACE = { w: 88, h: 28, size: 13 };
export const CHAPTER: Line = { x: RIGHT.x, y: 34, w: 244, size: 13.5, lines: 1 };
export const ROAD = { x: RIGHT.x, y: 82, gap: 50, h: 50, most: 9 };
export const AOMORI_START = DAYS.find(plan => plan.stop === 'aomori')!.day;

export const AGAIN: Box = { x: -292, y: 140, w: 96, h: 41 };
export const DRIVE: Box = { x: 223, y: 140, w: 234, h: 42 };
export const DRIVE_LABEL = { x: -10, y: 0, w: DRIVE.w - 46, size: 20, lines: 1 };
/** Guest book and garden: a round button with its word beside it. */
export const PAGES: readonly { readonly id: 'book' | 'garden'; readonly name: string; readonly place: Box }[] = [
  { id: 'book', name: 'Guests', place: { x: -188, y: 140, w: 98, h: 42 } },
  { id: 'garden', name: 'Garden', place: { x: -86, y: 140, w: 98, h: 42 } },
];
/** The way home, in the same row. */
export const HOUSE: Box = { x: 16, y: 140, w: 92, h: 42 };
/** From the middle of such a button. */
export const PAGE_FACE = { round: -27, r: 20, word: -2, size: 13 };

export function tabPlace(index: number): Box {
  return { x: RIGHT.left + (index + 0.5) * TAB.w, y: TAB.y, w: TAB.w, h: TAB.h };
}

/** A card by its place on the shelf, from the left and from the top. */
export function cardPlace(slot: number): Box {
  return {
    x: RIGHT.left + CARD.w / 2 + (slot % 2) * (CARD.w + CARD.gap),
    y: RIGHT.top + CARD.h / 2 + Math.floor(slot / 2) * (CARD.h + CARD.gap),
    w: CARD.w,
    h: CARD.h,
  };
}

export function arrowPlace(by: -1 | 1): Box {
  return { x: RIGHT.x + by * ARROW.x, y: ARROW.y, w: ARROW.w, h: ARROW.h };
}

export function flipPlace(by: -1 | 1): Box {
  return { x: RIGHT.x + by * FLIP.x, y: CHAPTER.y, w: FLIP.w, h: FLIP.h };
}

/** A day on the road. A long chapter moves closer together. */
export function beadPlace(index: number, count: number, first = AOMORI_START): Box {
  const north = first === AOMORI_START && count * 56 <= RIGHT.w;
  const gap = Math.min(north ? 56 : ROAD.gap, RIGHT.w / Math.max(1, count));
  // Extend the hit area a little further down, clear of the chapter arrows above.
  return { x: ROAD.x + (index - (count - 1) / 2) * gap, y: ROAD.y + (north ? 1 : 0), w: gap, h: north ? 55 : ROAD.h };
}

type Upgrades = Readonly<Partial<Record<UpgradeId, number>>>;

/** What a shelf shows once the player has reached this day. */
export function onShelf(shelf: ShelfTab, day: number, upgrades: Upgrades): readonly Extra[] {
  return EXTRAS.filter((extra) => extra.shelf === shelf && extra.from <= day && (!extra.with || (upgrades[extra.with] ?? 0) > 0));
}

/** Only dated steps get another New tag after the first purchase. */
export function isNew(extra: Extra, day: number, upgrades: Upgrades): boolean {
  const level = upgrades[extra.id] ?? 0;
  return level < extra.effects.length && (level === 0 || extra.later?.[level - 1] !== undefined) && opensOn(extra, level) === day;
}

export function waitsUntil(extra: Extra, level: number, day: number): number | null {
  const opens = opensOn(extra, level);
  return level < extra.effects.length && day < opens ? opens : null;
}

/** Will this shelf get something that is not on it yet? */
export function moreToCome(shelf: ShelfTab, day: number, upgrades: Upgrades): boolean {
  return onShelf(shelf, day, upgrades).length < EXTRAS.filter((extra) => extra.shelf === shelf).length;
}

/** The name on the card: of the step that is for sale, and after the last one of what the player has. */
export function nameOf({ name, steps }: Extra, level: number): string {
  return steps ? steps[Math.min(level + 1, steps.length - 1)]!.name : name;
}

/** What the next level brings, and after the last one what the player has. */
export function effectOf({ effects }: Extra, level: number): string {
  return effects[Math.min(level, effects.length - 1)] ?? '';
}

/** How many cards one page of a shelf shows, and how many pages it needs. */
export function pagesFor(cards: number): { readonly each: number; readonly pages: number } {
  const each = cards > ROOM ? WITH_ARROWS : ROOM;
  return { each, pages: Math.max(1, Math.ceil(cards / each)) };
}

/** The furthest day played so far. The shelves go by it, so going back to an old day takes nothing away. */
export function reachedDay(today: number, days: readonly DayPlan[], canVisit: (day: number) => boolean): number {
  return days.reduce((far, { day }) => (day > far && canVisit(day) ? day : far), today);
}

export function daysOf(chapter: number, days: readonly DayPlan[]): readonly number[] {
  const stops = CHAPTERS[chapter]?.stops ?? [];
  return days.filter(({ stop }) => stops.includes(stop)).map(({ day }) => day);
}

/** What can be touched on the page at this moment. */
export interface Touchable {
  readonly tab: ShelfTab;
  readonly part: PartId | null;
  /** Everything on the open shelf, and which page of it is on show. */
  readonly cards: readonly ToolId[];
  readonly page: number;
  /** The days on the road, and those that can be opened. */
  readonly days: readonly number[];
  readonly canVisit: (day: number) => boolean;
  /** Is there a chapter to go to? */
  readonly back: boolean;
  readonly on: boolean;
  readonly garden: boolean;
  readonly drive: boolean;
}

/** Every touch area of the page. They never overlap, so the order does not matter. */
export function touchAreas(now: Touchable): readonly (readonly [EveningButton, Box])[] {
  const areas: (readonly [EveningButton, Box])[] = [['house', HOUSE], ['again', AGAIN]];
  if (now.drive) areas.push(['drive', DRIVE]);
  for (const { id, place } of PAGES) if (id === 'book' || now.garden) areas.push([`page-${id}`, place]);
  TABS.forEach(({ id }, i) => areas.push([`shelf-${id}`, tabPlace(i)]));
  if (now.tab === 'truck') {
    if (now.part) areas.push([`buy-${now.part}`, PART]);
    if (now.back) areas.push(['flip--1', flipPlace(-1)]);
    if (now.on) areas.push(['flip-1', flipPlace(1)]);
    now.days.forEach((day, i) => {
      if (now.canVisit(day)) areas.push([`visit-${day}`, beadPlace(i, now.days.length, now.days[0])]);
    });
    return areas;
  }
  const { each, pages } = pagesFor(now.cards.length);
  now.cards.slice(now.page * each, (now.page + 1) * each).forEach((id, slot) => areas.push([`buy-${id}`, cardPlace(slot)]));
  if (now.page > 0) areas.push(['flip--1', arrowPlace(-1)]);
  if (now.page < pages - 1) areas.push(['flip-1', arrowPlace(1)]);
  return areas;
}

/** Is this point in a box given by its centre? */
export function within(box: Box, x: number, y: number): boolean {
  return Math.abs(x - box.x) <= box.w / 2 && Math.abs(y - box.y) <= box.h / 2;
}
