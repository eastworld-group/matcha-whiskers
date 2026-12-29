import { describe, expect, it, vi } from 'vitest';
import { contestSpot, distance, gameSpot, hanaSpot, homeSpot, kittySpot, ponSpot, tableSpot } from '../src/config/floor';
import { bathPlace, BOWL_TILT, BOWL_UNITS, computeLayout, guestPlace, PATH_LIGHTS, pathLight, slipPlace, tablePlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { BowlPoint } from '../src/shared/types';
import { snowCount, steaming } from '../src/view/AirView';
import { drawRope } from '../src/view/BowlView';
import { boardSpot, watchSpot, gameHop, gameTrip } from '../src/view/GameView';
import { sharedSip, sharedTime } from '../src/view/TerraceView';
import { moveBag } from '../src/view/ToolsView';
import { backdropsFor } from '../src/view/TruckView';
import { GOOD, Player } from './helpers';

const screens = [[640, 360], [844, 390], [1024, 600], [1366, 1024]] as const;
const counts = [2, 3, 4, 5];
const safe = { top: 0, right: 0, bottom: 0, left: 0 };

describe('the winter terrace', () => {
  it.each(counts)('has a quiet spot for two beside %i tables, even on a contest day', (count) => {
    for (const contest of [true, false]) {
      const home = gameSpot(count, contest);
      for (let i = 0; i < count; i++) expect(Math.abs(home.u - tableSpot(i, count).u)).toBeGreaterThan(0.06);
      const others = [ponSpot(count, contest), hanaSpot(count), homeSpot(count), kittySpot(count)];
      if (contest) others.push(contestSpot(count));
      for (const other of others) expect(distance(home, other)).toBeGreaterThan(0.1);
      for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) {
        const board = boardSpot([a, b], count, home);
        const left = tableSpot(a, count);
        const right = tableSpot(b, count);
        expect(boardSpot([b, a], count, home)).toEqual(board);
        if (right.u - left.u > TUNING.gameView.gap) expect(board).toEqual(distance(left, home) < distance(right, home) ? left : right);
        else expect(board.u).toBeCloseTo((left.u + right.u) / 2);
      }
    }
  });

  it.each(screens)('keeps the whole path and tub clear at %i by %i', (w, h) => {
    const layout = computeLayout(w, h, safe, 2);
    const tub = bathPlace(layout);
    // Big enough to be seen as something one bought, and still below the feet of the queue.
    expect(tub.y - tub.height).toBeGreaterThan(layout.view.h * 0.77);
    expect(tub.height).toBeGreaterThan(layout.view.h * 0.15);
    expect(tub.x - tub.height / 2).toBeGreaterThan(0);
    expect(PATH_LIGHTS).toBeGreaterThanOrEqual(5);
    expect(PATH_LIGHTS).toBeLessThanOrEqual(7);
    for (let i = 0; i < PATH_LIGHTS; i++) {
      const { x, y, height } = pathLight(layout, i);
      const top = y - height;
      expect(y).toBeLessThan(layout.kitchenY);
      expect(x + height / 2).toBeLessThan(w);
      expect(x - height / 2).toBeGreaterThan(tub.x + tub.height / 2);
      expect(top).toBeGreaterThan(layout.mute.y + layout.mute.h / 2);
      for (const count of counts) for (let j = 0; j < count; j++) {
        const table = tablePlace(layout, j, count);
        const seat = guestPlace(layout, j, count);
        const slip = slipPlace(layout, j, count, 2);
        expect(top > table.y || Math.abs(x - table.x) > (height + table.w) / 2).toBe(true);
        expect(top).toBeGreaterThan(seat.y);
        expect(top).toBeGreaterThan(slip.y + slip.h / 2);
      }
    }
  });

  it('queues only the right inn and leaves clear days with a single glint', () => {
    for (const day of [50, 51, 52, 53, 56]) expect(backdropsFor(day)).toEqual(['wide-inn']);
    expect(backdropsFor(54)).toEqual(['wide-inn-snow']);
    expect(backdropsFor(55)).toEqual(['wide-inn-night']);
    for (const day of [50, 51, 53]) {
      expect(snowCount(day)).toBeGreaterThan(1);
      expect(snowCount(day)).toBeLessThan(snowCount(54));
    }
    for (const day of [52, 55, 56]) expect(snowCount(day)).toBe(1);
  });
});

describe('Haru and Natsu', () => {
  const { trip, turn, hopSeconds, fetch } = TUNING.gameView;
  it.each([0, 1, 2, 3])('lands before alternating turns at skill %i', (level) => {
    const duration = TUNING.staff.game.rounds[level]!;
    expect(gameTrip(trip, 0, 0)).toBe(1);
    expect(gameHop(trip / 2, level, 0)).toBe(0);
    for (let i = 0; i < 5; i++) {
      const progress = trip + (turn * i + hopSeconds / 2) / duration;
      expect(gameHop(progress, level, i % 2)).toBeGreaterThan(0);
      expect(gameHop(progress, level, 1 - i % 2)).toBe(0);
    }
  });

  it('never stands behind a guest', () => {
    for (const count of [2, 3, 4, 5]) for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) {
      const home = gameSpot(count);
      const { u } = watchSpot(boardSpot([a, b], count, home), count, home);
      const half = (tableSpot(1, count).u - tableSpot(0, count).u) / 2;
      for (let i = 0; i < count; i++) expect(Math.abs(u - tableSpot(i, count).u)).toBeGreaterThan(half - 0.001);
      expect(u).toBeLessThanOrEqual(TUNING.gameView.edge);
    }
  });

  it('reverses a trip cut short without a jump or a second delivery', () => {
    for (const at of [trip / 2, trip, 1.5 * trip, 1]) {
      const before = gameTrip(at, 0, 0);
      expect(gameTrip(undefined, before, 0)).toBe(before);
      expect(gameTrip(undefined, before, fetch / 4)).toBeCloseTo(before - 0.25);
      expect(gameTrip(undefined, before, fetch * 2)).toBe(0);
    }
  });

  it('shows steam from an open chestnut bowl in either place, even before the other drink arrives', () => {
    const cup = { item: 'chestnut', sent: true, served: true } as const;
    const guest = { order: [{ ...cup, served: false }, cup], holds: false };
    expect(steaming(guest, 0)).toBe(false);
    expect(steaming(guest, 1)).toBe(true);
    expect(steaming({ ...guest, order: [cup] }, 0)).toBe(true);
    expect(steaming({ ...guest, order: [cup], holds: true }, 0)).toBe(false);
  });

  it('waits for both bowls, turns first and shares a sip even before cake', () => {
    const waiting = { stage: 'waiting', holds: false, glad: true, progress: 0 };
    const eating = { ...waiting, stage: 'eating' } as const;
    expect(sharedSip(sharedTime(waiting, undefined))).toBe(0);
    expect(sharedSip(sharedTime(waiting, eating))).toBe(0);
    const peak = (TUNING.terrace.couple.turn + TUNING.terrace.sipSeconds) / TUNING.day.eatSeconds;
    const second = { ...eating, progress: peak };
    expect(sharedSip(sharedTime({ ...waiting, holds: true }, second))).toBe(0);
    expect(sharedSip(sharedTime(waiting, second))).toBeCloseTo(1);
    expect(sharedSip(sharedTime(second, waiting))).toBeCloseTo(1);
  });
});

describe('the cream on the foam', () => {
  it('keeps the nozzle at the finger, leans against motion and relaxes at the side', () => {
    const bag = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
    moveBag(bag, 42, -23, 3, true, 5, 0.1);
    expect(bag).toMatchObject({ x: 42, y: -23 });
    expect(bag.rotation).toBeLessThan(0);
    expect(bag.scaleX).toBeLessThan(bag.scaleY);
    moveBag(bag, -50, 10, -3, true, -5, 0.1);
    expect(bag.rotation).toBeGreaterThan(0);
    expect(bag).toMatchObject({ x: -50, y: 10 });
    moveBag(bag, -50, 10, 0, false, 0, 1);
    expect(bag.x).toBeCloseTo(TUNING.ui.piping.aside);
    expect(bag.scaleX).toBeCloseTo(1);
  });

  function trace(points: readonly BowlPoint[]) {
    const pen = { beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn() };
    drawRope(pen as unknown as CanvasRenderingContext2D, points);
    return pen;
  }

  it('draws each fast stroke continuously at finger coordinates and preserves the gap after waking', () => {
    const { session, ms } = new Player().toWhisk().whisk(GOOD, 3);
    session.startMix('chestnut', ms);
    for (const y of [-0.5, 0.5]) {
      session.press({ x: -0.8, y }, ms);
      session.move({ x: 0.8, y }, ms);
      session.release(ms);
    }
    const back = new Player();
    const points: BowlPoint[] = [];
    back.bus.on('cream', ({ at }) => points.push(at));
    back.session.bringBack(JSON.parse(JSON.stringify(session.kept)));
    back.session.retellMilk();
    const pen = trace(points);
    expect(pen.moveTo).toHaveBeenCalledTimes(2 * 3);
    expect(pen.stroke).toHaveBeenCalledTimes(3);
    expect(pen.lineTo.mock.calls.slice(points.length, points.length * 2))
      .toEqual(points.map(({ x, y }) => [x * BOWL_UNITS, y * (BOWL_UNITS * BOWL_TILT)]));
  });

  it('keeps even the outermost turn of the assisted spiral in one piece', () => {
    const player = new Player().toWhisk().whisk(GOOD, 3);
    const points: BowlPoint[] = [];
    player.bus.on('cream', ({ at }) => points.push(at));
    player.session.add('chestnut', player.ms);
    expect(points.length).toBe(TUNING.mix.chestnut.dabs);
    expect(trace(points).moveTo).toHaveBeenCalledTimes(3);
  });
});
