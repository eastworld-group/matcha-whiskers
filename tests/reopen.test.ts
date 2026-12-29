import { describe, expect, it } from 'vitest';
import { DayRun } from '../src/logic/DayRun';
import { DAYS } from '../src/config/content';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';
import { Robot } from './robot';

const open = (kept: unknown) => new DayRun(new EventBus<GameEvents>(), DAYS, JSON.parse(JSON.stringify(kept)));

describe('an evening that is opened again', () => {
  it('asks for no more after another table was bought', () => {
    const robot = new Robot(undefined, 0.95);
    for (let day = 1; day <= 10; day++) {
      robot.playDay();
      if (day < 10) robot.run.openNext();
    }
    const rich = new Robot({ ...robot.run.progress, coins: 9999 });
    expect(rich.run.buy('tables')).toBe(true);
    const { foam, hearts, seals, gold } = rich.now;
    expect(open(rich.run.progress).snapshot).toMatchObject({ foam, hearts, seals, gold });
  });
});
