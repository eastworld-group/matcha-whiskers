import { describe, expect, it } from 'vitest';
import {
  type Box, computeLayout, type FoodId, foodPlace, goalPlace, guestPlace, inBox, kittenPlace, lanternPlace, PAGE, PAGE_CORNER, pagePlace, pawPlace, plantPlace, railPlace, slipPlace, staffPlace, stationPlace,
  tableTouch, trayPlace,
} from '../src/config/layout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  ['iPhone SE', 568, 320, NONE], ['small phone', 667, 375, NONE], ['phone', 852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }],
  ['tall phone', 915, 412, NONE], ['browser bar', 740, 330, { ...NONE, left: 47, right: 47, bottom: 21 }], ['tablet', 1180, 820, NONE], ['desktop', 1440, 800, NONE],
] as const;
const FOODS: readonly FoodId[] = ['cake', 'grill', 'iron'];

/** Two boxes given by their centres. */
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;

describe.each(SCREENS)('%s', (_, width, height, safe) => {
  const layout = computeLayout(width, height, safe, 3);
  const { stage, bowl, touchArea, view } = layout;

  it.each([1, 2, 3, 4, 5])('keeps every button on the screen, apart and big enough for a thumb, with %i tools', (count) => {
    const buttons: Box[] = [
      layout.mute, layout.help, layout.purse, goalPlace(layout), pawPlace(layout), plantPlace(layout),
      ...Array.from({ length: count }, (_none, i) => stationPlace(layout, i, count)),
      ...[0, 1, 2].map((i) => trayPlace(layout, i, 3)),
      ...FOODS.map((food) => foodPlace(layout, food, FOODS)),
    ];
    for (const [i, one] of buttons.entries()) {
      expect(one.x - one.w / 2).toBeGreaterThanOrEqual(stage.x - 0.01);
      expect(one.x + one.w / 2).toBeLessThanOrEqual(stage.x + stage.w + 0.01);
      expect(one.y - one.h / 2).toBeGreaterThanOrEqual(safe.top);
      expect(one.y + one.h / 2).toBeLessThanOrEqual(height - safe.bottom + 0.01);
      if (one.w !== layout.purse.w) expect(Math.min(one.w, one.h), `button ${i}`).toBeGreaterThanOrEqual(36);
      for (const other of buttons.slice(i + 1)) expect(apart(one, other), `${i} and ${buttons.indexOf(other)}`).toBe(true);
    }
  });

  it.each([2, 3, 4, 5])('%i tables do not share a pixel, and fit between the bar and the counter', (tables) => {
    const boxes = Array.from({ length: tables }, (_none, i) => tableTouch(layout, i, tables));
    for (const [i, one] of boxes.entries()) {
      for (const other of boxes.slice(i + 1)) expect(apart(one, other)).toBe(true);
      expect(one.y + one.h / 2).toBeLessThanOrEqual(view.y + view.h + 0.01);
      const slip = slipPlace(layout, i, tables, 2);
      expect(slip.x + slip.w / 2).toBeLessThanOrEqual(stage.x + stage.w);
      expect(slip.y - slip.h / 2).toBeGreaterThan(view.y);
    }
  });

  it.each([2, 3, 4, 5])('orders of %i tables leave the eyes free and do not hide each other', (tables) => {
    for (const items of [1, 2]) {
      const slips = Array.from({ length: tables }, (_none, i) => slipPlace(layout, i, tables, items));
      for (const [i, slip] of slips.entries()) {
        const { x, y, height: tall } = guestPlace(layout, i, tables);
        const face = { x, y: y - tall * 0.62, w: tall * 0.34, h: tall * 0.24 };
        expect(apart(slip, face), `table ${i} with ${items}`).toBe(true);
        for (const other of slips.slice(i + 1)) if (items === 1) expect(apart(slip, other)).toBe(true);
      }
    }
  });

  it('gives the bowl the middle of the counter, and room for the wrist', () => {
    expect(inBox(touchArea, bowl.x, bowl.y)).toBe(true);
    expect(bowl.y - bowl.ry).toBeGreaterThan(layout.kitchenY);
    expect(bowl.rx * 2).toBeGreaterThan(130);
    for (const one of [...[0, 1, 2, 3, 4].map((i) => stationPlace(layout, i, 5)), foodPlace(layout, 'cake', FOODS)]) {
      expect(Math.abs(one.x - bowl.x)).toBeGreaterThanOrEqual(touchArea.w / 2 + one.w / 2 - 0.01);
    }
  });

  it('fits a page on the screen, with its corner free for the mute button', () => {
    const { x, y, scale } = pagePlace(layout);
    expect(PAGE.w * scale).toBeLessThanOrEqual(stage.w);
    expect(PAGE.h * scale).toBeLessThanOrEqual(stage.h);
    const { mute } = layout;
    const inside = mute.x - mute.w / 2 < x + (PAGE.w / 2) * scale && mute.y + mute.h / 2 > y - (PAGE.h / 2) * scale;
    if (!inside) return;
    expect(mute.x - mute.w / 2).toBeGreaterThanOrEqual(x + (PAGE.w / 2 - PAGE_CORNER.w) * scale);
    expect(mute.y + mute.h / 2).toBeLessThanOrEqual(y - (PAGE.h / 2 - PAGE_CORNER.h) * scale);
  });

  it('shows lanterns, helpers, kitten and finished things on the screen', () => {
    expect(lanternPlace(layout, 4, 5).x).toBeLessThan(layout.help.x - layout.help.w / 2);
    expect(lanternPlace(layout, 0, 5).x).toBeGreaterThan(goalPlace(layout).x + goalPlace(layout).w / 2);
    for (const side of [0, 1] as const) expect(staffPlace(layout, side).x).toBeLessThan(bowl.x - bowl.rx);
    expect(kittenPlace(layout, FOODS).height).toBeGreaterThan(40);
    expect(railPlace(layout, 5).x).toBeLessThan(stage.x + stage.w);
  });
});

describe('a tablet', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };

  it('leaves every phone as it is, and gives an iPad mini bigger buttons that stay apart', () => {
    for (const [w, h] of [[667, 375], [852, 393], [932, 430], [956, 440]] as const) expect(computeLayout(w, h, none, 3).ui).toBe(1);
    // The iPad mini as an app, in Safari with its bars, and the older one.
    for (const [w, h] of [[1133, 744], [1133, 660], [1024, 768], [1024, 690]] as const) {
      const layout = computeLayout(w, h, none, 2);
      expect(layout.ui).toBeGreaterThan(1.15);
      expect(layout.mute.w).toBeGreaterThan(50);
      const right = ({ x, w: wide }: { x: number; w: number }) => x + wide / 2;
      const left = ({ x, w: wide }: { x: number; w: number }) => x - wide / 2;
      expect(right(goalPlace(layout))).toBeLessThan(left(layout.help));
      expect(right(layout.help)).toBeLessThan(left(layout.pause));
      expect(right(layout.pause)).toBeLessThan(left(layout.mute));
      expect(right(layout.mute)).toBeLessThanOrEqual(w);
      for (let i = 0; i < 6; i++) {
        const button = stationPlace(layout, i, 6);
        expect(button.w).toBeGreaterThan(78);
        expect(left(button)).toBeGreaterThanOrEqual(0);
        if (i % 3 < 2) expect(right(button)).toBeLessThan(left(stationPlace(layout, i + 1, 6)));
      }
      // Air on both sides of a page.
      const { scale } = pagePlace(layout);
      expect(w - PAGE.w * scale).toBeGreaterThan(24);
      expect(scale).toBeGreaterThan(1.35);
    }
  });
});
