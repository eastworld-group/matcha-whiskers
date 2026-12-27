import { describe, expect, it } from 'vitest';
import { type Box, computeLayout, flowPlace, goalPlace, guestTouch, onButton, seatPlace, slipPlace, staffPlace, stationPlace, trayPlace } from '../src/config/layout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const NOTCH = { top: 59, right: 0, bottom: 34, left: 0 };

const screens = [
  ['small phone', 320, 568, NONE, 2],
  ['older phone', 375, 667, NONE, 2],
  ['phone with notch', 390, 844, NOTCH, 3],
  ['large phone', 430, 932, NOTCH, 3],
  ['tablet', 768, 1024, NONE, 2],
  ['large tablet', 1024, 1366, NONE, 2],
  ['desktop', 1440, 900, NONE, 1],
  ['phone on its side', 667, 375, NONE, 2],
] as const;

const edges = (b: Box) => ({ left: b.x - b.w / 2, right: b.x + b.w / 2, top: b.y - b.h / 2, bottom: b.y + b.h / 2 });

describe.each(screens)('layout on a %s', (_name, width, height, safe, ratio) => {
  const place = computeLayout(width, height, safe, ratio);
  const { bowl, purse, mute, stage, cat, counterY, stripY } = place;
  const stations = [0, 1, 2, 3].map((i) => stationPlace(place, i, 4));

  it('keeps everything inside the safe area', () => {
    for (const button of [purse, mute, ...stations]) {
      const { left, right, top, bottom } = edges(button);
      expect(left).toBeGreaterThanOrEqual(safe.left);
      expect(right).toBeLessThanOrEqual(width - safe.right);
      expect(top).toBeGreaterThanOrEqual(safe.top);
      expect(bottom).toBeLessThanOrEqual(height - safe.bottom);
    }
    expect(bowl.x - bowl.rx * 1.14).toBeGreaterThanOrEqual(0);
    expect(cat.x + cat.height * 0.5).toBeLessThanOrEqual(width + 1);
  });

  it('has station buttons big enough for a thumb, and apart from each other', () => {
    for (const { w } of [mute, ...stations]) expect(w).toBeGreaterThanOrEqual(44);
    for (let i = 1; i < 4; i++) expect(edges(stations[i]!).left).toBeGreaterThanOrEqual(edges(stations[i - 1]!).right);
  });

  it('puts the whole bowl between the guests and the stations', () => {
    expect(bowl.y - bowl.ry).toBeGreaterThan(counterY);
    expect(bowl.y + bowl.rx * 1.05).toBeLessThan(stripY);
    if (height > width) expect(bowl.y).toBeGreaterThan(height * 0.5);
  });

  it('fits the tray beside the bowl, and the goal and flow under the top row', () => {
    const tray = edges(trayPlace(place));
    expect(tray.left).toBeGreaterThanOrEqual(0);
    expect(tray.top).toBeGreaterThanOrEqual(counterY);
    expect(tray.right).toBeLessThan(edges({ ...cat, w: cat.height, h: 1 }).left);
    const goal = edges(goalPlace(place));
    expect(goal.top).toBeGreaterThan(edges(purse).bottom);
    const flow = edges(flowPlace(place));
    expect(flow.top).toBeGreaterThanOrEqual(edges(mute).bottom);
    expect(flow.right).toBeLessThanOrEqual(width - safe.right);
  });

  it('keeps touch targets apart', () => {
    const apart = (a: Box, b: Box) => {
      const [p, q] = [edges(a), edges(b)];
      return p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top;
    };
    for (const seats of [1, 2, 3]) {
      for (let seat = 0; seat < seats; seat++) {
        const guest = guestTouch(place, seat, seats);
        expect(apart(guest, mute)).toBe(true);
        expect(apart(guest, trayPlace(place))).toBe(true);
      }
    }
  });

  it('stands hired cats beside the stations', () => {
    for (const side of [0, 1] as const) {
      const { x, y, height: tall } = staffPlace(place, side, 2);
      if (tall === 0) continue;
      expect(y - tall).toBeGreaterThan(stripY);
      expect(Math.abs(x - stationPlace(place, side, 2).x)).toBeGreaterThan(stationPlace(place, side, 2).w / 2 + tall * 0.45);
    }
    if (width < 500 && height > width) expect(staffPlace(place, 0, 2).height).toBeGreaterThan(50);
  });

  it.each([1, 2, 3])('fits %i guests with their slips below the top bar', (seats) => {
    const boxes: Box[] = [];
    for (let seat = 0; seat < seats; seat++) {
      const guest = seatPlace(place, seat, seats);
      expect(guest.y).toBe(counterY);
      if (height > width) expect(guest.height).toBeGreaterThan(60);
      const slip = edges(slipPlace(place, seat, seats));
      expect(slip.top).toBeGreaterThanOrEqual(safe.top);
      expect(slip.left).toBeGreaterThanOrEqual(stage.x);
      expect(slip.right).toBeLessThanOrEqual(stage.x + stage.w);
      if (height > width) expect(slip.top).toBeGreaterThanOrEqual(edges(purse).bottom);
      const touch = guestTouch(place, seat, seats);
      expect(onButton(touch, guest.x, guest.y - guest.height / 2)).toBe(true);
      expect(edges(touch).bottom).toBeLessThanOrEqual(counterY + 1);
      boxes.push(slipPlace(place, seat, seats));
    }
    for (let i = 1; i < seats; i++) expect(edges(boxes[i]!).left).toBeGreaterThanOrEqual(edges(boxes[i - 1]!).right);
  });

  it('keeps a portrait stage and a sensible canvas', () => {
    expect(stage.w).toBeLessThan(stage.h);
    expect(place.density).toBeLessThanOrEqual(2);
    expect(width * height * place.density ** 2).toBeLessThanOrEqual(6_000_001);
  });
});
