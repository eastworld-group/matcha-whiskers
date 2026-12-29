/** Places at home and on the road. All boxes are given by their middle. */
import { CHAPTERS, COMING, DAYS, PARTS, PLACES, RIGS } from '../config/content';
import type { Box, Layout } from '../config/layout';
import type { DaySnapshot, Screen, StopId, UpgradeId } from '../shared/types';
import { daysOf } from './eveningLayout';

export const MENU = [
  { id: 'home-map', name: 'Chapters', icon: 'icon-map' },
  { id: 'home-tasks', name: 'Tasks', icon: 'icon-tasks' },
  { id: 'home-book', name: 'Guest book', icon: 'postie-happy' },
  { id: 'home-garden', name: 'Garden', icon: 'lantern' },
  { id: 'home-settings', name: 'Settings', icon: 'icon-settings' },
] as const;
export type HomeButton = 'home-go' | typeof MENU[number]['id'];

export const SIGN = { x: -146, y: -135, w: 362, h: 69 };
export const TRUCK = { x: -176, y: 120, h: 209 };
export const CHASEN: Box = { x: -76, y: 91, w: 90, h: 120 };
export const HANA: Box = { x: 21, y: 105, w: 84, h: 99 };
export const BOWL = { x: CHASEN.x + 34, y: CHASEN.y + 7, w: 24 };
export const COINS: Box = { x: 104, y: -138, w: 98, h: 34 };
export const STARS: Box = { x: 216, y: -138, w: 110, h: 34 };
export const GO: Box = { x: 201, y: -54, w: 248, h: 80 };
export const TILE = { w: 78, h: 70 };
export const SUBTITLE = { w: GO.w - 24, size: 14 };

export function homePlace({ stage }: Layout) {
  return { x: stage.x + stage.w / 2, y: stage.y + stage.h / 2, scale: Math.min(stage.w / 680, stage.h / 366) };
}

/** Three, then two. Before the garden opens there are two pairs instead. */
export function homeButtons(fresh: boolean, garden: boolean): ReadonlyMap<HomeButton, Box> {
  const places = new Map<HomeButton, Box>();
  places.set('home-go', fresh ? { ...GO, y: -6 } : GO);
  const first = garden ? 3 : 2;
  let n = 0;
  for (const { id } of MENU) {
    if (fresh ? id !== 'home-settings' : id === 'home-garden' && !garden) continue;
    const top = n < first;
    const column = top ? n - (first - 1) / 2 : n - first - 0.5;
    places.set(id, { ...TILE, x: GO.x + (fresh ? 0 : column * 88), y: fresh ? 94 : top ? 38 : 120 });
    n++;
  }
  return places;
}

export function continueAt(stop: StopId, day: number, screen: Screen): string {
  const place = PLACES[stop];
  const when = screen === 'dayEnd' ? `Evening of day ${day}` : `Day ${day}${screen === 'story' ? ', the story' : ''}`;
  return `${place[0]!.toUpperCase()}${place.slice(1)} · ${when}`;
}

export function rigOf(upgrades: DaySnapshot['upgrades']) {
  let rig = RIGS[0]!;
  for (const one of RIGS) if (!one.part || upgrades[one.part]) rig = one;
  return rig.picture;
}

export function ready(tasks: DaySnapshot['tasks']): boolean {
  return tasks.some(({ got, have, count }) => !got && have >= count);
}

const ALL = DAYS.map(({ day }) => day);
export function starsOf(record: DaySnapshot['record'], days: readonly number[] = ALL): string {
  return `${days.reduce((sum, day) => sum + (record[day] ?? 0), 0)} / ${days.length * 3}`;
}

/** Let the eastern edge of the painting run under the frame. */
export const MAP: Box = { x: -141, y: 0, w: 402, h: 322 };
export const JAPAN = { left: -348, top: -161, w: 483, h: 322 };
export const ROAD_TITLE = { x: -316, y: -133 };
export const PLACES_ON_MAP = [...CHAPTERS, ...COMING];
export const CHAPTER_DAYS = PLACES_ON_MAP.map((_, i) => daysOf(i, DAYS));

/** Spread the close neighbours along the coast just enough for a finger. */
const MOVE: Partial<Record<typeof PLACES_ON_MAP[number]['sign'], readonly [number, number]>> = {
  'place-home': [22, 31], 'place-tokyo': [11, -5], 'place-north': [-6, 0], 'place-kyoto': [0, -13],
  'place-osaka': [10, 19], 'place-kyushu': [-2, 9], 'place-miyajima': [7, 3],
  'place-uji': [22, 22], 'place-sendai': [16, -13],
};
export const SIGNS: readonly Box[] = PLACES_ON_MAP.map(({ x, y, sign }) => {
  const [dx, dy] = MOVE[sign] ?? [0, 0];
  return { x: JAPAN.left + x * JAPAN.w + dx, y: JAPAN.top + y * JAPAN.h + dy, w: 50, h: 50 };
});

/** Bow the long crossings out to sea, clear of the other signs. */
export function crossing(i: number) {
  const a = SIGNS[i - 1]!;
  const b = SIGNS[i]!;
  const bend = [0, 0, 90, 48, 0, -84, 0, 0, 16, 0, 20][i] ?? 0;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const x = (a.x + b.x) / 2 - (b.y - a.y) * bend / length;
  const y = (a.y + b.y) / 2 + (b.x - a.x) * bend / length;
  return { a, b, x, y };
}

export const CARD: Box = { x: 204, y: 28, w: 276, h: 266 };
export const SCORE = { x: 119, y: -140, w: 104 };
export const BADGE: Box = { x: 97, y: -81, w: 42, h: 42 };
export const CHAPTER_NO = { x: 229, y: -92, w: 205, size: 12 };
export const NAME = { x: 229, y: -74, w: 205, size: 16 };
export const DAY_TITLE = { x: CARD.x, y: 56, w: 254, size: 16 };
export const WARNING = { x: CARD.x, y: 80, w: 264, size: 12 };
export const OPEN: Box = { x: CARD.x, y: 127, w: 204, h: 56 };

/** Two short rows. The longer one comes first. */
export function dayPlace(i: number, count: number): Box {
  const first = Math.ceil(count / 2);
  const top = i < first;
  const column = top ? i - (first - 1) / 2 : i - first - (count - first - 1) / 2;
  return { x: CARD.x + column * 53, y: top ? -33 : 19, w: 50, h: 50 };
}

export function actionFor(day: number, open: number | null, record: DaySnapshot['record']): string {
  return day === open ? 'Go on' : record[day] ? 'Play again' : 'Drive on';
}

/** What the player should know before driving off. `fare`: a part that is bought on the way. */
export function warningFor(day: number, open: number | null, fare: { readonly part: UpgradeId; readonly coins: number } | null = null): string {
  if (fare) return open === null ? `${PARTS.find(({ id }) => id === fare.part)!.name}: ${fare.coins} coins.` : `Costs ${fare.coins} coins. Day ${open} starts over later.`;
  return open === null || open === day ? '' : `Day ${open} starts over later. Your coins stay.`;
}
