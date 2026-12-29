/** Where everything sits on the garden page and in the guest book, in units of `PAGE`. Pure maths, so it can be checked in a test. */

import { GARDEN } from '../config/garden';
import { REGULARS } from '../config/guests';
import type { Box } from '../config/layout';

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
/** The pieces to choose from, in two rows. */
export const SHOP = { x: 145, y: -78, w: 63, h: 66, size: 57, columns: 6 };
/** What the chosen piece is, and its price. */
export const CHOSEN: Box = { x: 145, y: 98, w: 372, h: 126 };
export const PLANT: Box = { x: 267, y: 98, w: 104, h: 48 };
/** Room for the words on the card, left of the price. */
export const CHOSEN_TEXT = { x: -23, w: 226 };

/** The guest book: small cards on the left, and one tall card for the chosen guest. */
export const GRID = { x: -128, y: -80, w: 72, h: 95, columns: 6, cardW: 67, cardH: 89 };
/** Cards on one page of the book, and the button that turns the page. */
export const LEAF = GRID.columns * 3;
export const TURN: Box = { x: 136, y: -140, w: 82, h: 48 };
export const leafOf = (i: number): number => Math.floor(i / LEAF);
export const leaves = (): number => leafOf(REGULARS.length - 1) + 1;
export const NOTE: Box = { x: 214.5, y: 23, w: 241, h: 262 };

/** The place of a garden piece in the shop, by its number. */
export function slot(i: number): Box {
  const { columns, w, h } = SHOP;
  return { x: SHOP.x + ((i % columns) - (columns - 1) / 2) * w, y: SHOP.y + Math.floor(i / columns) * h, w, h };
}

/** The place of a guest on its page of the book, by its number. A short last row stands in the middle. */
export function bookCard(i: number): Box {
  const { columns, w, h } = GRID;
  const row = Math.floor(i / columns);
  const inRow = Math.min(columns, REGULARS.length - row * columns);
  return { x: GRID.x + ((i % columns) - (inRow - 1) / 2) * w, y: GRID.y + (row % 3) * h, w, h };
}

export const slots = (): readonly Box[] => GARDEN.map((_, i) => slot(i));
/** The cards of one page. */
export const bookCards = (leaf: number): readonly Box[] => REGULARS.map((_, i) => i).filter((i) => leafOf(i) === leaf).map(bookCard);
