import type { Progress } from '../src/logic/DayRun';
import { expect, it } from 'vitest';
import { PARTS } from '../src/config/content';
import { stampsOf, TRAILS } from '../src/config/trails';
import { TUNING } from '../src/config/tuning';
import { fromCode, toCode } from '../src/game/saveCode';
import { MENU, Robot } from './robot';

const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
const start = (day: number) => ({ day, evening: false, coins: 0, best: {}, upgrades, learned: MENU });

it.each(TRAILS)('awards each $title stop once, after a return, and pays only once', ({ id, days }) => {
  let r = new Robot(start(days[0]), 0.95);
  r.playDay();
  expect(r.now.stamps).toEqual([]);
  const best = Object.fromEntries(days.map(day => [day, 3]));
  for (const day of days) {
    r = new Robot({ ...start(day), best, stamps: r.now.stamps }, 0.95);
    r.playDay();
    expect(r.now.stars).toBeGreaterThanOrEqual(2);
    expect(r.now.stamps).toContain(day);
  }
  const game = fromCode(toCode(r.run.progress))!;
  r = new Robot(game as Progress);
  expect(r.now.stamps).toEqual(days);
  r.run.playAgain();
  r.playDay();
  expect(r.now.stamps).toEqual(days);
  r.run.goHome(r.ms);
  expect(r.run.collectTask('trail-' + id)).toBe(true);
  expect(r.run.collectTask('trail-' + id)).toBe(false);
});

it('filters duplicated, unknown and unearned stops from a backup', () => {
  expect(stampsOf([11, 11, 21, 99, 3, '27'], { 11: 3, 21: 1, 3: 3, 27: 3 })).toEqual([11]);
  expect(stampsOf(undefined)).toEqual([]);
});

it.each([68, 69, 70, 75, 76, 77, 78])('keeps the bonus choice through a day %i reload and pays it with the tips', day => {
  const run = (heart: boolean) => {
    let r = new Robot(start(day), 0.95);
    r.run.skipStory();
    if (heart) expect(r.run.switchBonus()).toBe(true);
    r.run.chasensChoice();
    r = new Robot(JSON.parse(JSON.stringify(r.run.progress)), 0.95);
    expect(r.now.board?.bonus).toBe(heart ? 'hearts' : 'foam');
    expect(r.run.openBoard()).toBe(true);
    expect(r.run.switchBonus()).toBe(false);
    r.playService();
    return r.now;
  };
  const a = run(false), b = run(true);
  expect(a.earned - b.earned).toBe(a.foam.have * TUNING.menuBoard.foam - b.hearts.have * TUNING.menuBoard.hearts);
});
