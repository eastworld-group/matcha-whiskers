import { describe, expect, it } from 'vitest';
import { DAYS, type DayPlan, PARTS, QUARREL, RAIN, TIDE, type Visitor } from '../src/config/content';
import { ponSpot, tableSpot } from '../src/config/floor';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { kindOf, nextTaste, type Progress, spoiled } from '../src/logic/DayRun';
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

  it('is not lemon matcha any more, so nothing leads the player there', () => {
    const robot = tea(open({ sobaSkill: 2 }, { guest: 'nami', drink: 'lemon' }));
    until(robot, () => !!sitting(robot, 'nami') && !sitting(robot, 'nami')!.thinking);
    press(robot, 'honey');
    expect(nextTaste('lemon', robot.now.bowl)).toBeNull();
    expect(spoiled(robot.now)).toBe(true);
    expect(robot.run.pourOut(robot.ms)).toBe(true);
  });

  it('stays meant for the same guest after the first step, also when somebody else wants only honey', () => {
    const robot = open({ sobaSkill: 2 }, { guest: 'umi', drink: 'honeylemon' }, { guest: 'nami', drink: 'honey' });
    until(robot, () => !!sitting(robot, 'nami') && !!sitting(robot, 'umi') && !robot.now.guests.some(({ thinking }) => thinking));
    tea(robot);
    const { target } = robot.now;
    expect(target).toBe(sitting(robot, 'umi')!.table);
    press(robot, 'honey');
    robot.wait(0.5);
    expect(robot.now.target).toBe(target);
    // An older save does not say for whom, but lemon on top of honey leaves no doubt.
    robot.run.pressStation('lemon', robot.ms);
    const { target: _, ...older } = JSON.parse(JSON.stringify(robot.run.progress.now)) as NonNullable<Progress['now']>;
    const again = new Robot({ ...robot.run.progress, now: { ...older, target: -1 } }, 0.6, 0.2, [plan({ guest: 'umi', drink: 'honeylemon' }, { guest: 'nami', drink: 'honey' })]);
    expect(again.run.resumed).toBe(true);
    expect(again.now.target).toBe(target);
    press(robot, 'lemon');
    expect(robot.run.send(robot.ms)).toBe(true);
  });
});

describe('wishes of the two', () => {
  it('keeps the paw on the captain after a glass of water', () => {
    const robot = open({ pon: 1 }, { guest: 'minato', drink: 'usucha' }, { guest: 'nami', drink: 'usucha' });
    until(robot, () => !!sitting(robot, 'minato') && !!sitting(robot, 'nami') && !robot.now.guests.some(({ thinking }) => thinking));
    until(robot, () => sitting(robot, 'minato')!.warmth > sitting(robot, 'nami')!.warmth);
    expect(robot.now.target).toBe(sitting(robot, 'minato')!.table);
  });

  it('leaves the taste for Kaede to the player', () => {
    const helped = (guest: GuestId) => {
      const robot = tea(open({ sobaSkill: 2, sumi: 1, sumiSkill: 3 }, { guest, drink: 'lemon' }));
      robot.wait(8);
      return kindOf(robot.now.bowl);
    };
    expect(helped('nami')).toBe('lemon');
    expect(helped('kaede')).toBe('usucha');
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

    const hers = open({ sobaSkill: 2, sumi: 1, sumiSkill: 3 }, { guest: 'nami', drink: 'lemon' }, { guest: 'kaede', drink: 'lemon' });
    const sad = hearts(hers);
    until(hers, () => !!sitting(hers, 'kaede') && !hers.now.guests.some(({ thinking }) => thinking));
    // Sumi made it for Nami, but it goes to Kaede.
    hers.run.tapTable(sitting(hers, 'nami')!.table, hers.ms);
    tea(hers);
    until(hers, () => hers.now.bowl.lemon);
    expect(hers.now.bowl.helped).toBe(true);
    hers.run.tapTable(sitting(hers, 'kaede')!.table, hers.ms);
    expect(hers.run.send(hers.ms)).toBe(true);
    hers.playDay();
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

  it('goes on with the same cup after the game was closed, and an older save lets him set out again', () => {
    const guests: Visitor[] = [{ guest: 'kasa', drink: 'usucha' }, { guest: 'nami', drink: 'usucha' }];
    const robot = open({ pon: 1 }, ...guests);
    until(robot, () => robot.now.water !== null && robot.now.water.progress > 0.8);
    const saved = JSON.parse(JSON.stringify(robot.run.progress)) as Progress;
    const reopen = (progress: Progress) => {
      const again = new Robot(progress, 0.55, 0.35, [plan(...guests)]);
      expect(again.run.resumed).toBe(true);
      return again;
    };
    const again = reopen(saved);
    expect(again.now.water).toEqual(robot.now.water);
    robot.wait(1);
    again.wait(1);
    expect(again.now.guests.map(({ warmth }) => warmth.toFixed(3))).toEqual(robot.now.guests.map(({ warmth }) => warmth.toFixed(3)));
    const { water: _, waterWait: __, ...older } = saved.now!;
    expect(reopen({ ...saved, now: older }).now.water).toBeNull();
    for (const water of [{ table: 9, progress: 0.5 }, { table: 0, progress: -10 }, { table: 0, progress: 2 }]) {
      expect(reopen({ ...saved, now: { ...saved.now!, water } }).now.water).toBeNull();
    }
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
    const upgrades = Object.fromEntries(PARTS.filter(({ id }) => id !== 'pon').map(({ id }) => [id, 1]));
    const evening = (day: number) => new Robot({ day, evening: true, coins: 5000, best: Object.fromEntries(DAYS.filter((one) => one.day <= day).map((one) => [one.day, 1])), upgrades });
    for (const day of [44, 45, 46]) {
      expect(evening(day).now.nextPart).toBeNull();
      expect(evening(day).run.buy('pon')).toBe(false);
      expect(evening(day).run.openNext()).toBe(true);
    }
    expect(evening(47).now.nextPart).toBe('pon');
    expect(evening(47).run.openNext()).toBe(true);
  });

  it.each([[48, 0.6, 0.25], [48, 0.9, 0.5], [49, 0.6, 0.25]] as const)('has something to do on day %i, also with a quick player', (day, foam, pause) => {
    const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
    const robot = new Robot({ day, evening: false, coins: 0, best: {}, upgrades, told: day, learned: MENU }, foam, pause);
    let cups = 0;
    robot.bus.on('water', () => (cups += 1));
    robot.playDay();
    expect(cups).toBeGreaterThanOrEqual(2);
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

