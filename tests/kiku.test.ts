import { describe, expect, it } from 'vitest';
import { DAYS, type DayPlan } from '../src/config/content';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import type { UpgradeId } from '../src/shared/types';
import { MENU, Robot } from './robot';

const plan: DayPlan = {
  day: 24, stop: 'nara', title: '', tables: 2, stations: ['sifter', 'kettle', 'milk', 'ice'], lanterns: true, kitten: 0, goodnight: '',
  guests: [{ guest: 'shika', drink: 'usucha', sweet: 'dango' }], goal: { feat: 'silky', count: 1 },
};
const open = (upgrades: Partial<Record<UpgradeId, number>>): Robot => {
  const robot = new Robot({ day: 24, evening: false, coins: 0, best: {}, upgrades: { grill: 1, cake: 1, ...upgrades }, learned: MENU }, 0.5, 0.3, [plan]);
  robot.run.skipStory();
  return robot;
};
const grilled = (upgrades: Partial<Record<UpgradeId, number>>): { robot: Robot; seconds: number } => {
  const robot = open(upgrades);
  robot.run.tapCooker('grill', robot.ms);
  let seconds = 0;
  for (; seconds < 40 && robot.now.grill![0]!.stage !== 'golden'; seconds += 0.05) robot.wait(0.05);
  return { robot, seconds };
};
/** Seconds on the grill until the first dango is golden. */
const ready = (upgrades: Partial<Record<UpgradeId, number>>): number => grilled(upgrades).seconds;
/** How fresh it is a little later. */
const left = (upgrades: Partial<Record<UpgradeId, number>>): number => grilled(upgrades).robot.wait(5).now.grill![0]!.fresh;

describe('Kiku', () => {
  it('keeps sweets fresh for longer from her first day', () => {
    expect((1 - left({})) / (1 - left({ kiku: 1 }))).toBeCloseTo(TUNING.staff.keeps[1]!, 1);
  });

  it('is only a little faster after a lesson', () => {
    const slow = ready({ kiku: 1 });
    const fast = ready({ kiku: 1, kikuSkill: 1 });
    expect(slow / fast).toBeCloseTo(TUNING.staff.turns[2]!, 1);
    expect(ready({})).toBeCloseTo(slow, 1);
  });

  it('puts something on by herself only when she has learned it and a guest waits for it', () => {
    const starts = (upgrades: Partial<Record<UpgradeId, number>>): boolean => {
      const robot = open(upgrades);
      let raw = false;
      for (let i = 0; i < 1200; i++) {
        robot.wait(0.05);
        const waits = robot.now.guests.some(({ stage }) => stage === 'waiting');
        const on = robot.now.grill!.some(({ stage }) => stage !== 'empty');
        if (on && !raw) expect(waits).toBe(true);
        raw ||= on;
      }
      return raw;
    };
    expect(starts({ kiku: 1, kikuSkill: 1 })).toBe(false);
    expect(starts({ kiku: 1, kikuSkill: 2 })).toBe(true);
  });
});

describe('the mended cup', () => {
  const said = (lines: typeof STORY): string => DAYS.map(({ day }) => (lines[day] ?? []).map((line) => ('text' in line ? line.text : '')).join(' ')).join('\n');

  it('is dropped in the story before it is mended, and gold comes last', () => {
    const all = DAYS.map(({ day }) => [STORY, ENDINGS].map((lines) => (lines[day] ?? []).map((line) => ('text' in line ? line.text : '')).join(' ')).join(' ')).join('\n');
    const steps = ['dropped the cup', 'This is the cup he dropped', 'Seven pieces', 'draw it in gold', 'The gold needs three more days', 'Seven thin gold lines'];
    const at = steps.map((step) => all.indexOf(step));
    expect(Math.min(...at)).toBeGreaterThan(-1);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('gives every helper an evening of its own', () => {
    for (const [day, who] of [[4, 'soba'], [8, 'sumi'], [23, 'kiku']] as const) expect(ENDINGS[day]!.some((line) => 'who' in line && line.who === who)).toBe(true);
    expect(said(ENDINGS)).toContain('three wavy lines');
  });
});
