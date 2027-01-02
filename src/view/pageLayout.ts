/** Where everything sits on the garden page and in the guest book, in units of `PAGE`. Pure maths, so it can be checked in a test. */

import { GARDEN, HOUSE, type Piece } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import type { Box } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';

/** A line of text: its left end, and the middle of its height. */
export interface Line {
  readonly x: number;
  readonly y: number;
}

/** Beside the corner of the mute button, on every page. It is drawn a little lower than it can be touched. */
export const BACK: Box = { x: 230, y: -140, w: 100, h: 48 };
export const BACK_DRAWN = { w: 100, h: 42 };
/** The title of a page that has its top left corner free. */
export const TITLE: Line = { x: -330, y: -148 };

/** The garden: the painting on the left, as high as the page. It is 1000 by 1150. */
export const VIEW: Box = { x: -201, y: 0, w: 280, h: 322 };
export const GARDEN_TITLE: Line = { x: -40, y: -140 };
export const PURSE: Line = { x: 97, y: -140 };
/** Once the house opens the two tabs take the title's place and the purse sits over the price. */
export const GARDEN_TABS = [
  { id: 'garden', name: 'Garden', x: 5, y: -140, w: 104, h: 50 },
  { id: 'house', name: 'Tea house', x: 119, y: -140, w: 104, h: 50 },
] as const;
export const CARD_PURSE = { x: 229, y: 70 };
/** The pieces to choose from, in two rows. */
export const SHOP = { x: 145, y: -78, w: 63, h: 66, size: 57, columns: 6 };
/** What the chosen piece is, and its price. */
export const CHOSEN: Box = { x: 145, y: 98, w: 372, h: 126 };
export const PLANT: Box = { x: 267, y: CHOSEN.y, w: 104, h: 48 };
export const UNDER_PURSE: Box = { ...PLANT, y: 121 };
/** Room for the words on the card, left of the price. */
export const CHOSEN_TEXT = { x: -23, w: 226 };

/** The guest book: small cards on the left, and one tall card for the chosen guest. */
export const GRID = { x: -128, y: -80, w: 85, h: 95, columns: 5, cardW: 78, cardH: 89 };
/** Cards on one page of the book, and the button that turns the page. */
export const leaves = (): number => Math.ceil(REGULARS.length / (GRID.columns * 3));
// New neighbours keep earlier friends on their familiar pages.
export const LEAF = GRID.columns * 3;
export const TURN: Box = { x: 136, y: -140, w: 82, h: 48 };
export const leafOf = (i: number): number => Math.floor(i / LEAF);
export const NOTE: Box = { x: 214.5, y: 23, w: 241, h: 262 };

/** The longer rows come first. Centre even a short row around the same middle. */
function place(grid: Box, i: number, count: number, rows: number): Box {
  const { x, y, w, h } = grid;
  for (let row = 0; row < rows; row++) {
    const across = Math.ceil(count / (rows - row));
    if (i < across) return { x: x + (i - (across - 1) / 2) * w, y: y + row * h, w, h };
    count -= across;
    i -= across;
  }
  throw new RangeError('No more room on the page');
}

export const slot = (i: number, count = GARDEN.length): Box => place(SHOP, i, count, 2);

/** Each leaf starts a fresh row, even when the last leaf has one fewer guest. */
export function bookCard(i: number): Box {
  return place(GRID, i % LEAF, Math.min(LEAF, REGULARS.length - leafOf(i) * LEAF), 3);
}

export const slots = (house = false): readonly Box[] => (house ? HOUSE : GARDEN).map((_, i, list) => slot(i, list.length));
/** The cards of one page. */
export const bookCards = (leaf: number): readonly Box[] => REGULARS.map((_, i) => i).filter((i) => leafOf(i) === leaf).map(bookCard);

/** Finished days, including when playing an earlier day again. */
export function houseOpen(record: DaySnapshot['record'], from: number = TUNING.garden.house): boolean {
  for (const day in record) if (Number(day) >= from && record[day]) return true;
  return false;
}

export function sitting(piece: Piece, { garden, friends }: Pick<DaySnapshot, 'garden' | 'friends'>): boolean {
  if (!garden[piece.id]) return false;
  for (const guest of piece.sits) if ((friends[guest] ?? 0) < TUNING.habits.friend) return false;
  return true;
}

/** A favourite can belong to more cats than the ones painted on it. */
export function lovedBy(piece: Piece, friends: DaySnapshot['friends']): string {
  const names = REGULARS.filter((id) => GUESTS[id].likes === piece.id && friends[id] !== undefined).map((id) => GUESTS[id].name);
  if (!names.length) return 'Somebody you will meet loves this';
  if (names.length === 1) return `${names[0]} loves this`;
  if (names.length === 2) return `${names[0]} and ${names[1]} love this`;
  return `${names[0]}, ${names[1]} and ${names.length === 3 ? names[2] : 'others'} love this`;
}
