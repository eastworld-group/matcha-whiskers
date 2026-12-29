import { describe, expect, it } from 'vitest';
import { DAYS, type DayPlan, PARTS, QUARREL, RAIN, TIDE, type Visitor } from '../src/config/content';
import { ponSpot, tableSpot } from '../src/config/floor';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { kindOf, nextTaste } from '../src/logic/DayRun';
import type { GuestId, UpgradeId } from '../src/shared/types';
import { MENU, Robot } from './robot';

const plan = (...guests: Visitor[]): DayPlan => ({
  day: 47, stop: 'miyajima', title: '', tables: 3, stations: ['sifter', 'kettle', 'milk', 'honey', 'lemon'], guests, goal: { feat: 'lemon', count: 1 }, lanterns: false, kitten: 0, goodnight: '',
});
const open = (upgrades: Partial<Record<UpgradeId, number>>, ...guests: Visitor[]): Robot => {
  const robot = new Robot({ day: 47, evening: false, coins: 0, best: {}, upgrades: { soba: 1, honey: 1, lemons: 1, ...upgrades }, learned: MENU }, 0.6, 0.2, [plan(...guests)]);
  robot.run.skipStory();
  return robot;
};
const until = (robot: Robot, ready: () => boolean): Robot => {
  for (let i = 0; i < 4000; i++) {
    if (ready()) return robot;
    robot.wait(0.05);
  }
  throw new Error('never happened');
};
const sitting = (robot: Robot, id: GuestId) => robot.now.guests.find(({ guest, stage }) => guest === id && stage === 'waiting');
/** Tea that is done, with nothing in it yet. */
const tea = (robot: Robot): Robot => {
  const pour = () => {
    until(robot, () => robot.now.bowl.phase === 'pour');
    robot.run.pressStation('kettle', robot.ms);
    until(robot, () => robot.now.bowl.water >= TUNING.pour.fillLine);
    robot.run.release(robot.ms);
  };
  if (robot.now.bowl.phase !== 'whisk') pour();
  return until(robot, () => robot.now.bowl.phase === 'whisk' && robot.now.bowl.foamStage >= TUNING.serve.done);
};
const press = (robot: Robot, what: 'lemon' | 'honey'): void => {
  for (let i = 0; i <= TUNING.mix.buttonTaps; i++) robot.run.pressStation(what, robot.ms);
};

describe('honey and lemon in one bowl', () => {
  it.each([['lemon', 'honey'], ['honey', 'lemon']] as const)('may go in in any order: %s, then %s', (one, other) => {
    const robot = tea(open({ sobaSkill: 2 }, { guest: 'umi', drink: 'honeylemon' }));
    press(robot, one);
    expect(kindOf(robot.now.bowl)).toBe(one);
    expect(nextTaste('honeylemon', robot.now.bowl)).toBe(other === 'honey' ? 'honey' : 'lemon');
    press(robot, other);
    expect(kindOf(robot.now.bowl)).toBe('honeylemon');
    expect(nextTaste('honeylemon', robot.now.bowl)).toBeNull();
    expect(robot.run.send(robot.ms)).toBe(true);
  });

  it('points the paw at whom a half-made bowl can still be made for', () => {
    const robot = open({ sobaSkill: 2 }, { guest: 'nami', drink: 'usucha' }, { guest: 'umi', drink: 'honeylemon' });
    until(robot, () => !!sitting(robot, 'nami') && !!sitting(robot, 'umi') && !robot.now.guests.some(({ thinking }) => thinking));
    tea(robot);
    press(robot, 'honey');
    expect(robot.now.target).toBe(sitting(robot, 'umi')!.table);
  });
});

describe('the captain and the carver', () => {
  /** Hearts for what a guest wished for. */
  const hearts = (robot: Robot): GuestId[] => {
    const list: GuestId[] = [];
    robot.bus.on('heart', ({ guest }) => list.push(guest));
    return list;
  };

  it('Kaede is glad about a lemon pressed by the player, and not about one by Sumi', () => {
    const mine = open({ sobaSkill: 2 }, { guest: 'kaede', drink: 'lemon' });
    const glad = hearts(mine);
    until(mine, () => !!sitting(mine, 'kaede'));
    press(tea(mine), 'lemon');
    expect(mine.run.send(mine.ms)).toBe(true);
    until(mine, () => mine.now.screen !== 'service' || glad.length > 0);
    expect(glad).toContain('kaede');

    const hers = open({ sobaSkill: 2, sumi: 1, sumiSkill: 3 }, { guest: 'kaede', drink: 'lemon' });
    const sad = hearts(hers);
    until(hers, () => hers.now.bowl.lemon);
    expect(hers.now.bowl.helped).toBe(true);
    expect(hers.run.send(hers.ms)).toBe(true);
    until(hers, () => hers.now.screen !== 'service');
    expect(sad).not.toContain('kaede');
  });

  it('Minato is glad when nobody who came later was served before him', () => {
    for (const [first, happy] of [['minato', true], ['nami', false]] as const) {
      const robot = open({ sobaSkill: 2 }, { guest: 'minato', drink: 'usucha' }, { guest: 'nami', drink: 'usucha' });
      const glad = hearts(robot);
      until(robot, () => !!sitting(robot, 'minato') && !!sitting(robot, 'nami') && !robot.now.guests.some(({ thinking }) => thinking));
      robot.run.tapTable(sitting(robot, first)!.table, robot.ms);
      tea(robot);
      expect(robot.run.send(robot.ms)).toBe(true);
      robot.playDay();
      expect(glad.includes('minato'), first).toBe(happy);
    }
  });

  it('do not look at each other until the night under the gate', () => {
    expect(QUARREL.until).toBe(48);
    const lines = [...(ENDINGS[48] ?? [])];
    expect(lines.some(({ shot }) => shot === 'lantern')).toBe(true);
    for (const { day, guests } of DAYS) if (guests.some(({ guest }) => guest === 'kaede')) expect(day).toBeGreaterThanOrEqual(45);
  });
});

describe('Pon', () => {
  it('brings water to whoever has waited longest, and the wait feels shorter', () => {
    const robot = open({ pon: 1 }, { guest: 'kasa', drink: 'usucha' }, { guest: 'nami', drink: 'usucha' });
    const cups: number[] = [];
    robot.bus.on('water', ({ table }) => cups.push(table));
    until(robot, () => robot.now.water !== null);
    const { table } = robot.now.water!;
    const warmth = () => robot.now.guests.find((guest) => guest.table === table)!.warmth;
    for (const guest of robot.now.guests) if (guest.stage === 'waiting') expect(guest.warmth).toBeGreaterThanOrEqual(warmth());
    until(robot, () => robot.now.water !== null && robot.now.water.progress > 0.9);
    const before = warmth();
    until(robot, () => cups.length > 0);
    expect(cups).toEqual([table]);
    expect(warmth()).toBeGreaterThan(before);
  });

  it('stays at home until he is hired, and turns back when the tea was quicker', () => {
    const none = open({}, { guest: 'nami', drink: 'usucha' }).wait(60);
    expect(none.now.water).toBeNull();
    const robot = open({ pon: 1, sobaSkill: 2 }, { guest: 'nami', drink: 'usucha' });
    let cups = 0;
    robot.bus.on('water', () => (cups += 1));
    tea(robot);
    until(robot, () => robot.now.water !== null);
    expect(robot.run.send(robot.ms)).toBe(true);
    robot.wait(1);
    expect(robot.now.water).toBeNull();
    expect(cups).toBe(0);
  });

  it('never gets worse with a lesson', () => {
    const { every, walk, warms, below } = TUNING.staff.water;
    for (let i = 1; i < every.length; i++) {
      expect(every[i]!).toBeLessThanOrEqual(every[i - 1]!);
      expect(walk[i]!).toBeLessThanOrEqual(walk[i - 1]!);
      expect(warms[i]!).toBeGreaterThanOrEqual(warms[i - 1]!);
      expect(below[i]!).toBeGreaterThanOrEqual(below[i - 1]!);
    }
  });

  it('waits where no table is', () => {
    for (const tables of [2, 3, 4, 5]) for (let i = 0; i < tables; i++) expect(Math.abs(ponSpot(tables).u - tableSpot(i, tables).u), `${tables} tables`).toBeGreaterThan(0.06);
  });

  it('is asked on the evening of day 47, for the day he helps', () => {
    expect(PARTS.some(({ id }) => id === 'pon')).toBe(true);
    expect(DAYS.find(({ day }) => day === 48)!.needs).toBe('pon');
  });
});

describe('the sea', () => {
  it('goes away on day 47, is high in the rain, and low when they meet again', () => {
    expect(TIDE).toEqual({ 47: 'falls', 49: 'low' });
    expect(RAIN.has(48)).toBe(true);
  });

  it('keeps what is on the paddles for the day they are found', () => {
    const before = DAYS.filter(({ day }) => day < 46).flatMap(({ day }) => [...(STORY[day] ?? []), ...(ENDINGS[day] ?? [])]);
    for (const { text } of before) expect(text ?? '').not.toMatch(/[Ss]orry about/);
  });
});

