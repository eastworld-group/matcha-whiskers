import { describe, expect, it } from 'vitest';
import { CONTEST, DAYS, type DayPlan, type Visitor } from '../src/config/content';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { genPaws } from '../src/logic/contest';
import { nextDrink } from '../src/logic/DayRun';
import { MENU, Robot } from './robot';

const plan = (day: number, ...guests: Visitor[]): DayPlan => ({
  day, stop: 'yame', title: '', tables: 3, stations: ['sifter', 'kettle', 'milk', 'sesame'], guests, goal: { feat: 'paws', count: 4 }, lanterns: false, kitten: 0, goodnight: '',
});
const open = (...guests: Visitor[]): Robot => {
  const robot = new Robot({ day: 39, evening: false, coins: 0, best: {}, upgrades: {}, learned: MENU }, 0.9, 0.2, [plan(39, ...guests)]);
  robot.run.skipStory();
  return robot;
};

describe('two bowls for one guest', () => {
  it('asks for the second one when the first is on its way, and pays for both', () => {
    const [one, two] = [open({ guest: 'fuku', drink: 'usucha' }), open({ guest: 'fuku', drink: 'usucha', second: 'latte' })];
    const wanted: (string | null)[] = [];
    two.bus.on('sent', ({ parcel }) => wanted.push(parcel.item));
    one.playDay();
    two.playDay();
    expect(wanted).toEqual(['usucha', 'latte']);
    expect(two.now.earned).toBeGreaterThan(one.now.earned + TUNING.coins.order);
    expect(two.now.served).toBe(1);
    // Paw prints of both count for the board.
    expect(two.now.goal.have).toBeGreaterThan(one.now.goal.have);
  });

  it('gives Fuku a heart when they come soon after each other', () => {
    const robot = open({ guest: 'fuku', drink: 'usucha', second: 'usucha' });
    robot.playDay();
    expect(robot.now.friends.fuku).toBe(1);
  });

  it('knows what is still missing', () => {
    const order = [{ item: 'usucha', sent: true, served: false }, { item: 'sesame', sent: false, served: false }] as const;
    expect(nextDrink({ order })).toBe('sesame');
    expect(nextDrink({ order: [{ ...order[0] }, { item: 'cake', sent: false, served: false }] })).toBeNull();
    expect(nextDrink(null)).toBeNull();
  });
});

describe('the contest', () => {
  it('lets Gen keep step with the guests and end at the goal of the day', () => {
    const goal = { feat: 'paws', count: 28, have: 0 } as const;
    expect([0, 7, 14].map((served) => genPaws({ goal, served, totalGuests: 14 }))).toEqual([0, 14, 28]);
    expect(genPaws({ goal, served: 0, totalGuests: 0 })).toBe(0);
    // Whoever is faster makes him try harder.
    expect(genPaws({ goal: { ...goal, have: 51 }, served: 14, totalGuests: 14 })).toBe(51 - TUNING.contest.behind);
  });

  it('counts paw prints on both days, and Gen is no guest while he takes part', () => {
    for (const { day, goal, guests } of DAYS) {
      expect(goal.feat === 'paws', `day ${day}`).toBe(CONTEST.has(day));
      if (CONTEST.has(day)) expect(guests.some(({ guest }) => guest === 'gen')).toBe(false);
    }
  });

  it('never says who Grandpa came last for before the old sheet turns up', () => {
    const early = DAYS.filter(({ day }) => day < 37).flatMap(({ day }) => [...(STORY[day] ?? []), ...(ENDINGS[day] ?? [])]);
    for (const { text } of early) expect(text ?? '').not.toMatch(/came last|not awful/);
  });
});
