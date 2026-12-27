import { describe, expect, it } from 'vitest';
import {
  type Box, computeLayout, goalPlace, grillPlace, inBox, kittenPlace, lanternPlace, lineTouch, pawPlace, slipPlace, stationPlace,
  tableTouch, trayPlace,
} from '../src/config/layout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const PHONES = [
  ['iPhone SE', 320, 568, NONE], ['small phone', 375, 667, NONE], ['phone', 393, 852, { ...NONE, top: 47, bottom: 34 }],
  ['tall phone', 412, 915, NONE], ['browser bar', 393, 660, NONE], ['tablet', 820, 1180, NONE],
] as const;

/** Two boxes given by their centres. */
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;

describe.each(PHONES)('%s', (_, width, height, safe) => {
  const layout = computeLayout(width, height, safe, 3);
  const { stage, bowl, touchArea } = layout;
  const buttons: Box[] = [
    layout.mute,
    ...[0, 1, 2, 3].map((i) => stationPlace(layout, i, 4)),
    ...[0, 1].map((i) => trayPlace(layout, i, 2)),
    grillPlace(layout),
    pawPlace(layout),
  ];

  it('keeps every button on the screen, apart and big enough for a thumb', () => {
    for (const [i, one] of buttons.entries()) {
      expect(one.x - one.w / 2).toBeGreaterThanOrEqual(stage.x - 0.01);
      expect(one.x + one.w / 2).toBeLessThanOrEqual(stage.x + stage.w + 0.01);
      expect(one.y + one.h / 2).toBeLessThanOrEqual(height - safe.bottom);
      expect(Math.min(one.w, one.h)).toBeGreaterThanOrEqual(44);
      for (const other of buttons.slice(i + 1)) expect(apart(one, other)).toBe(true);
    }
  });

  it.each([2, 3])('%i tables do not share a pixel, and leave the line and the trays free', (tables) => {
    const boxes = [...Array.from({ length: tables }, (_, i) => tableTouch(layout, i, tables)), lineTouch(layout)];
    for (const [i, one] of boxes.entries()) {
      for (const other of boxes.slice(i + 1)) expect(apart(one, other)).toBe(true);
      expect(one.y + one.h / 2).toBeLessThanOrEqual(layout.view.y + layout.view.h);
    }
  });

  it('gives the bowl the middle of the kitchen', () => {
    expect(inBox(touchArea, bowl.x, bowl.y)).toBe(true);
    expect(bowl.y - bowl.ry).toBeGreaterThan(layout.kitchenY - 12);
    for (const button of [grillPlace(layout), pawPlace(layout)]) {
      expect(Math.abs(button.x - bowl.x)).toBeGreaterThanOrEqual(bowl.rx + button.w / 2 - 0.01);
    }
  });

  it('shows slips, lanterns, challenge and kitten on the screen', () => {
    for (const tables of [2, 3]) {
      for (let table = 0; table < tables; table++) {
        const slip = slipPlace(layout, table, tables, 2);
        expect(slip.x + slip.w / 2).toBeLessThanOrEqual(stage.x + stage.w);
        expect(slip.y - slip.h / 2).toBeGreaterThan(layout.view.y);
      }
    }
    expect(lanternPlace(layout, 4, 5).x).toBeLessThan(layout.mute.x - layout.mute.w / 2);
    expect(goalPlace(layout).y).toBeLessThan(layout.view.y + layout.view.h * 0.4);
    expect(kittenPlace(layout).x).toBeLessThan(trayPlace(layout, 0, 2).x);
  });
});
