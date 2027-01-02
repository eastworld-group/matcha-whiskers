import { afterEach, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { computeLayout, sharesTable, slipPlace, staffPlace, stationPlace, tablePlace, tableTouch } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import { cheer, workStroke, workWeight } from '../src/view/crewMotion';
import { MENU, Robot } from './robot';

afterEach(() => vi.unstubAllGlobals());

const safe = { top: 0, bottom: 0, left: 0, right: 0 };
const devices = [[568, 320, 0], [667, 375, 0], [740, 330, 47], [852, 393, 59], [915, 412, 0], [1180, 820, 0]] as const;

it.each(devices)('clears six ingredient circles and the bowl at %i × %i', (w, h, inset) => {
  const layout = computeLayout(w, h, { ...safe, left: inset, right: inset }, 3);
  for (const side of [0, 1] as const) {
    const { x, height } = staffPlace(layout, side);
    // Bound the rotating outer whisker using the whole width and the distance above the neck.
    const edge = x - height * (270 + 6 + 170 * Math.sin(TUNING.staff.tilt + TUNING.acting.bow)) / 560;
    for (let i = 0; i < 6; i++) {
      const box = stationPlace(layout, i, 6);
      expect(edge).toBeGreaterThan(box.x + Math.max(box.w, 44) / 2);
    }
    expect(2 * x - edge).toBeLessThan(layout.touchArea.x);
  }
});

it.each(devices)('keeps each half independently tappable at %i × %i', (w, h, inset) => {
  const area = { ...safe, left: inset, right: inset };
  const layout = computeLayout(w, h, area, 2, true);
  const single = computeLayout(w, h, area, 2);
  for (let n = 1; n <= 5; n++) {
    let right = 0;
    for (let i = 0; i < n; i++) {
      const seat = tablePlace(layout, i, n);
      const touch = tableTouch(layout, i, n);
      expect(touch.x).toBe(seat.x);
      expect(touch.w).toBeGreaterThanOrEqual(44);
      expect(touch.x - touch.w / 2).toBeGreaterThanOrEqual(right - 0.01);
      right = touch.x + touch.w / 2;
      expect(sharesTable(layout, i, n)).toBe(i < n - n % 2);
      if (!sharesTable(layout, i, n)) {
        expect(seat).toEqual(tablePlace(single, i, n));
        continue;
      }
      const other = tablePlace(layout, i ^ 1, n);
      expect(other.y).toBe(seat.y);
      expect(Math.abs(other.x - seat.x)).toBeGreaterThan(seat.w);
      const a = slipPlace(layout, i, n, 2), b = slipPlace(layout, i ^ 1, n, 2);
      expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(a.w);
    }
  }
});

it('remembers shared seating separately from the campaign and sound', () => {
  const data = new Map();
  vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key), setItem: (k: string, v: string) => data.set(k, v) });
  const device = new MuteSwitch();
  expect(device.shared).toBe(false);
  device.turn('shared');
  device.toggle();
  const again = new MuteSwitch();
  expect(again.shared).toBe(true);
  again.turn('shared');
  expect(new MuteSwitch().shared).toBe(false);
});

it('preserves the chosen place setting through a save with two cats at one table', () => {
  const r = new Robot({ day: 2, coins: 25, evening: false, best: { 1: 3 }, upgrades: { tyres: 1 }, learned: MENU });
  // Ohagi leaves first. The twins wait in line for both seats to clear.
  r.playService(() => r.now.guests.filter(g => g.stage === 'waiting').length === 2);
  expect(r.now.guests.filter(g => g.stage === 'waiting')).toHaveLength(2);
  const layout = computeLayout(568, 320, safe, 2, true);
  for (const i of [0, 1]) {
    const seat = tablePlace(layout, i, 2);
    const index = r.now.tables.findIndex((_, j) => Math.abs(tableTouch(layout, j, 2).x - seat.x) < 1);
    expect(r.run.tapTable(index, r.ms)).toBe(true);
    expect(r.now.target).toBe(i);
  }
  const again = new Robot(JSON.parse(JSON.stringify(r.run.progress)));
  expect(again.now.target).toBe(1);
  expect(again.now.guests.map(g => [g.table, g.order])).toEqual(r.now.guests.map(g => [g.table, g.order]));
  again.playDay();
  expect(again.now.screen).toBe('dayEnd');
});

it('keeps gestures bounded with separate strokes and staggered cheers', () => {
  for (const cook of ['soba', 'sumi', 'kiku'] as const) {
    for (const left of [0, 1]) expect(Math.abs(workStroke(cook, left))).toBe(0);
    for (let i = 0; i <= 60; i++) expect(Math.abs(workStroke(cook, i / 60))).toBeLessThanOrEqual(workWeight(i / 60));
  }
  expect(workStroke('sumi', 0.5)).toBe(1);
  expect(workStroke('soba', 0.75)).toBeLessThan(0);
  expect(workStroke('kiku', 0.625)).toBeLessThan(0);
  expect(cheer(TUNING.staff.hopSeconds / 2, 0)).toBeCloseTo(1);
  expect(cheer(TUNING.staff.hopSeconds / 2, 4)).toBe(0);
});
