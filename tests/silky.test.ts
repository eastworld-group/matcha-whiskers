import { expect, it } from 'vitest';
import { DAYS } from '../src/config/content';
import { Robot } from './robot';

const silky = DAYS.filter(({ goal }) => goal.feat === 'silky').map(({ day }) => day);

it.each(silky.flatMap((day) => ([['every bowl', 0.95], ['only green', 0.55]] as const).map(([name, foam]) => [day, name, foam] as const)))(
  'counts the same silky bowls for the goal of day %i and for its star (%s)', (day, _, foam) => {
    const best = Object.fromEntries(Array.from({ length: day - 1 }, (_, i) => [i + 1, 2]));
    const upgrades = Object.fromEntries(DAYS.filter(({ day: from, needs }) => needs && from <= day).map(({ needs }) => [needs!, 1]));
    const robot = new Robot({ day, evening: false, best, told: day, coins: 0, upgrades }, foam);
    let bowls = 0;
    robot.bus.on('sent', () => {
      expect(robot.now.foam.have - robot.now.goal.have).toBeGreaterThanOrEqual(0);
      expect(robot.now.foam.have - robot.now.goal.have).toBeLessThanOrEqual(1);
      bowls++;
    });
    robot.playDay();
    expect(bowls).toBeGreaterThan(0);
    expect(robot.now.goal.have).toBe(robot.now.foam.have);
    if (foam < 0.9) expect(robot.now.foam.have).toBe(0);
    else expect(robot.now.foam.have).toBeGreaterThan(0);
  },
);
