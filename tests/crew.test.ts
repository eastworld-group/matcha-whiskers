import { DAYS } from '../src/config/content';
import { capacity } from '../src/config/floor';
import { afterEach, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { computeLayout, guestPlace, menderPlace, sharesTable, slipPlace, staffPlace, stationPlace, tablePlace, tableTouch } from '../src/config/layout';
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
  for (const furniture of [2, 3, 4, 5]) {
    const n = capacity(furniture, true);
    const pairs = n - furniture;
    const layout = computeLayout(w, h, area, 2, pairs);
    let right = 0, edge = 0, whisker = 0;
    for (let i = 0; i < n; i++) {
      const seat = tablePlace(layout, i, n);
      const guest = guestPlace(layout, i, n);
      const touch = tableTouch(layout, i, n);
      expect(touch.w).toBeGreaterThanOrEqual(44);
      expect(touch.x - touch.w / 2).toBeGreaterThanOrEqual(right - 0.01);
      right = touch.x + touch.w / 2;
      expect(sharesTable(layout, i, n)).toBe(i < pairs * 2);
      expect(guest.x - guest.height * 0.56).toBeGreaterThan(whisker);
      whisker = guest.x + guest.height * 0.56;
      const card = slipPlace(layout, i, n, 2);
      expect(card.x - card.w / 2 - card.h * 0.1).toBeGreaterThan(edge);
      edge = card.x + card.w / 2 + card.h * 0.1;
      expect(card.y - card.h * 0.6).toBeGreaterThan(layout.help.y + layout.help.h / 2);
      expect(card.y + card.h * 0.6).toBeLessThan(guest.y - guest.height * 1.12);
      for (const x of [seat.x, guest.x, card.x - card.w / 2, card.x + card.w / 2]) {
        expect(Math.abs(x - touch.x)).toBeLessThan(touch.w / 2);
      }
      if (sharesTable(layout, i, n)) {
        const other = tablePlace(layout, i ^ 1, n);
        expect(other.y).toBe(seat.y);
        expect(Math.abs(other.x - seat.x)).toBeCloseTo(seat.w);
        expect(Math.abs(guest.x - seat.x)).toBeGreaterThan(0);
      }
    }
    expect(edge).toBeLessThan(w - inset);
    expect(menderPlace(layout).height).toBeLessThanOrEqual(staffPlace(layout, 0).height * 1.2);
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

function lateDay(tables = 0) {
  const upgrades = Object.fromEntries(DAYS.slice(0, 74).filter(d => d.needs).map(d => [d.needs!, 1]));
  return new Robot({ day: 74, coins: 100000, evening: false, told: 74, best: { 73: 3 }, upgrades: { ...upgrades, tables }, learned: MENU });
}

it.each([0, 1, 2])('offers more seats with %i table upgrades, without changing the guest list', level => {
  const r = lateDay(level);
  const total = r.now.totalGuests;
  expect(r.now.tables).toHaveLength(3 + level);
  r.run.setShared(true);
  expect(r.run.sharedPairs).toBe(3 - level);
  expect(r.now.tables).toHaveLength(6);
  expect(r.now.totalGuests).toBe(total);
  r.run.setShared(false);
  expect(r.now.tables).toHaveLength(3 + level);
});

it('serves six distinct guests and resumes with the sixth seat selected, even on another device', () => {
  const r = lateDay();
  r.run.setShared(true);
  r.run.skipStory();
  r.wait(95);
  expect(r.now.guests.filter(g => g.stage === 'waiting')).toHaveLength(6);
  for (let i = 0; i < 6; i++) {
    expect(r.run.tapTable(i, r.ms)).toBe(true);
    expect(r.now.target).toBe(i);
  }
  r.run.setShared(false);
  expect(r.now.tables).toHaveLength(6);
  const again = new Robot(JSON.parse(JSON.stringify(r.run.progress)));
  expect(again.now.target).toBe(5);
  expect(again.now.guests.map(g => [g.table, g.order])).toEqual(r.now.guests.map(g => [g.table, g.order]));
  again.playDay();
  expect(again.now.screen).toBe('dayEnd');
});

it.each([true, false])('keeps today’s seats after buying tomorrow’s table, shared %s', shared => {
  const r = lateDay();
  r.run.setShared(shared);
  r.run.skipStory();
  r.wait(95);
  r.run.goHome(r.ms);
  expect(r.run.buy('tables')).toBe(true);
  const restored = new Robot(JSON.parse(JSON.stringify(r.run.progress)));
  expect(restored.run.resumed).toBe(true);
  expect(restored.now.guests).toEqual(r.now.guests);
  expect(restored.now.tables).toEqual(r.now.tables);
  expect(restored.now.upgrades.tables).toBe(1);
});

it('adds chairs to a day already in service without dropping a delivery', () => {
  const r = new Robot({ day: 2, coins: 25, evening: false, best: { 1: 3 }, upgrades: { tyres: 1 }, learned: MENU });
  r.playService(() => r.now.waiter.carrying.length > 0);
  const before = JSON.parse(JSON.stringify(r.run.progress));
  expect(before.now.waiter.carrying).toHaveLength(1);
  r.run.setShared(true);
  expect(r.now.tables).toHaveLength(4);
  expect(r.now.waiter.carrying).toEqual(before.now.waiter.carrying);
  r.playDay();
  expect(r.now.screen).toBe('dayEnd');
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
