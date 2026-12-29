import { describe, expect, it } from 'vitest';
import { GARDEN } from '../src/config/garden';
import { REGULARS } from '../src/config/guests';
import { type Box, computeLayout, onButton, PAGE, PAGE_CORNER, pagePlace } from '../src/config/layout';
import {
  BACK, BACK_DRAWN, bookCards, CHOSEN, CHOSEN_TEXT, GARDEN_TABS, GARDEN_TITLE, GRID, leaves, NOTE, PLANT, PURSE, SHOP, slots, TITLE, TURN, UNDER_PURSE, VIEW,
} from '../src/view/pageLayout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  ['compact', 640, 360, NONE], ['wide', 844, 390, NONE], ['small tablet', 1024, 600, NONE], ['large tablet', 1366, 1024, NONE],
  ['iPhone SE', 568, 320, NONE], ['small phone', 667, 375, NONE], ['browser bar', 740, 330, NONE], ['browser bar with notches', 740, 330, { ...NONE, left: 59, right: 59, bottom: 21 }],
  ['phone', 852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }], ['tablet', 1180, 820, NONE], ['desktop', 1440, 800, NONE],
] as const;
const FINGER = 44;

const edges = ({ x, y, w, h }: Box) => ({ left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });
/** Two boxes given by their centres. */
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;
const within = (inner: Box, outer: Box) => {
  const [a, b] = [edges(inner), edges(outer)];
  return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
};
const SHEET: Box = { x: 0, y: 0, ...PAGE };
const CORNER: Box = { x: PAGE.w / 2 - PAGE_CORNER.w / 2, y: -PAGE.h / 2 + PAGE_CORNER.h / 2, ...PAGE_CORNER };

describe.each(SCREENS)('pages on %s', (_, width, height, safe) => {
  const { scale } = pagePlace(computeLayout(width, height, safe, 3));
  /** The place that really answers a finger: `onButton` makes small buttons larger. */
  const finger = (box: Box): Box => ({ ...box, w: Math.max(box.w, FINGER / scale), h: Math.max(box.h, FINGER / scale) });
  const garden = [finger(BACK), finger(PLANT), ...slots()];
  const tabs = [finger(BACK), finger(UNDER_PURSE), ...GARDEN_TABS.map(finger)];
  const both = [...tabs, ...slots()];
  const house = [...tabs, ...slots(true)];
  const pages = Array.from({ length: leaves() }, (_, leaf) => [finger(BACK), finger(TURN), ...bookCards(leaf)] as const);

  it.each([['garden', garden, VIEW], ['garden with tabs', both, VIEW], ['tea house', house, VIEW], ...pages.map((book, leaf) => [`guest book, page ${leaf + 1}`, book, NOTE] as const)] as const)('keeps the buttons of the %s apart, on the page and off the corner', (_name, buttons, still) => {
    for (const [i, one] of buttons.entries()) {
      expect(within(one, SHEET), `button ${i}`).toBe(true);
      expect(apart(one, CORNER), `button ${i} and the corner`).toBe(true);
      expect(apart(one, still), `button ${i} and the picture`).toBe(true);
      expect(Math.min(one.w, one.h) * scale, `button ${i}`).toBeGreaterThanOrEqual(FINGER - 0.01);
      for (const [j, other] of buttons.entries()) if (j > i) expect(apart(one, other), `${i} and ${j}`).toBe(true);
    }
  });

  it('answers a finger in the middle of each button with that button only', () => {
    for (const buttons of [garden, both, house, ...pages]) {
      for (const one of buttons) expect(buttons.filter((other) => onButton(other, one.x, one.y, scale))).toEqual([one]);
    }
  });
});

describe('pages', () => {
  const EVERY = Array.from({ length: leaves() }, (_, leaf) => bookCards(leaf)).flat();

  it('has a slot for every piece and a card for every guest', () => {
    expect(slots()).toHaveLength(GARDEN.length);
    expect(EVERY).toHaveLength(REGULARS.length);
  });

  it('keeps everything that is drawn on the page and off the corner', () => {
    for (const one of [VIEW, CHOSEN, NOTE, { ...BACK, ...BACK_DRAWN }]) {
      expect(within(one, SHEET)).toBe(true);
      expect(apart(one, CORNER)).toBe(true);
    }
  });

  it('gives the garden painting its own shape', () => {
    expect(VIEW.w / VIEW.h).toBeCloseTo(1000 / 1150, 2);
  });

  it('keeps cards and slots off the painting, the note and each other', () => {
    for (const one of slots()) for (const still of [VIEW, CHOSEN]) expect(apart(one, still)).toBe(true);
    for (const one of EVERY) expect(apart(one, NOTE)).toBe(true);
    expect(SHOP.size).toBeLessThan(Math.min(SHOP.w, SHOP.h));
    expect(GRID.cardW).toBeLessThan(GRID.w);
    expect(GRID.cardH).toBeLessThan(GRID.h);
  });

  it('leaves room for the price beside the words, inside the card', () => {
    expect(within(PLANT, CHOSEN)).toBe(true);
    expect(CHOSEN_TEXT.x).toBeGreaterThan(edges(CHOSEN).left);
    expect(CHOSEN_TEXT.x + CHOSEN_TEXT.w).toBeLessThan(edges(PLANT).left);
  });

  it('writes the titles beside the Back button and over the cards', () => {
    expect(GARDEN_TITLE.x).toBeGreaterThan(edges(VIEW).right);
    expect(PURSE.x).toBeLessThan(edges(BACK).left);
    expect(TITLE.x).toBeGreaterThan(-PAGE.w / 2);
    // Half a line of size 20.
    for (const one of EVERY) expect(edges(one).top).toBeGreaterThan(TITLE.y + 10);
  });
});
