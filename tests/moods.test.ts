import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { joyTime, moodOf, surprise } from '../src/logic/moods';
import type { GuestSnapshot } from '../src/shared/types';
import { MENU, Robot } from './robot';

const guest: GuestSnapshot = {
  id: 7, guest: 'yuzu', habit: 'hum', stage: 'waiting', table: 1, place: -1, progress: 0,
  warmth: 0, order: [{ item: 'latte', sent: false, served: false }], paws: 0,
  asleep: false, thinking: false, glad: false, friend: false, holds: false, more: false,
};
const { calm, looking, impatient, early, sad, eggs } = TUNING.moods;

describe('waiting for tea', () => {
  it('looks around, taps, then droops only at the very end', () => {
    expect([1, looking, impatient, sad, 0].map((warmth) => moodOf({ ...guest, warmth }, [], calm)))
      .toEqual(['happy', 'looking', 'impatient', 'sad', 'sad']);
    expect(moodOf({ ...guest, warmth: sad + 0.01 }, [], calm)).toBe('impatient');
    expect(moodOf(guest, [], calm - 0.01)).toBe('happy');
    expect(moodOf({ ...guest, warmth: early }, [], calm)).toBe('looking');
    for (const habit of ['hurry', 'impatient'] as const) {
      expect(moodOf({ ...guest, habit, warmth: early }, [], calm)).toBe('impatient');
    }
  });

  it('lets guests sleep, choose, practise and eat in peace', () => {
    for (const stage of ['line', 'walking', 'eating', 'leaving'] as const) {
      expect(moodOf({ ...guest, stage }, [], calm)).toBe('happy');
    }
    expect(moodOf({ ...guest, asleep: true }, [], calm)).toBe('happy');
    expect(moodOf({ ...guest, thinking: true }, [], calm)).toBe('happy');
    expect(moodOf(guest, ['latte'], calm)).toBe('happy');
    expect(moodOf(guest, ['iced'], calm)).toBe('sad');
  });

  it('perks up as soon as tea is sent, even with another part still missing', () => {
    const sweet = { item: 'cake', served: false, sent: false } as const;
    expect(moodOf({ ...guest, order: [...guest.order, { ...sweet, sent: true }] }, [], calm)).toBe('sad');
    for (const served of [false, true]) {
      const order = [{ ...guest.order[0]!, sent: true, served }, sweet];
      expect(moodOf({ ...guest, order }, [], calm)).toBe('happy');
    }
    expect(moodOf({ ...guest, paws: 1 }, [], calm)).toBe('happy');
  });

  it('leaves warmth, tips and coins alone through a late service', () => {
    const open = () => new Robot({ day: 2, evening: false, coins: 30, best: {}, upgrades: {}, learned: MENU });
    const plain = open();
    const watched = open();
    for (const robot of [plain, watched]) {
      robot.run.skipStory();
      robot.wait(TUNING.day.warmSeconds * 3);
    }
    const { guests, practice } = watched.now;
    expect(guests.some((one) => moodOf(one, practice, calm) === 'sad')).toBe(true);
    const observe = () => {
      for (const one of watched.now.guests) {
        moodOf(one, watched.now.practice, calm);
        joyTime(one, watched.now.day, true);
      }
      return false;
    };
    const tips: number[][] = [[], []];
    for (const [i, robot] of [plain, watched].entries()) {
      robot.bus.on('guestServed', ({ id }) => {
        if (i) observe();
        const one = robot.run.progress.now!.guests.find((cat) => cat.id === id)!;
        tips[i]!.push(one.warmth, one.tip);
      });
      robot.playDay(i ? observe : undefined);
    }
    expect(tips[0].length).toBeGreaterThan(0);
    expect(tips[1]).toEqual(tips[0]);
    expect(watched.now.coins).toBe(plain.now.coins);
    expect(watched.now.earned).toBe(plain.now.earned);
  });
});

describe('two little surprises', () => {
  it('keeps both rare and repeats the draws after reopening', () => {
    expect(eggs).toEqual({ latte: 1 / 20, joy: 1 / 25 });
    for (const which of ['latte', 'joy'] as const) {
      let count = 0;
      const results = new Uint8Array(100000);
      for (let day = 1; day <= 5000; day++) {
        for (let id = 1; id <= 20; id++) {
          const first = surprise(which, id, day);
          if (first) count++;
          results[(day - 1) * 20 + id - 1] = Number(first);
        }
      }
      // Reopen the visits in reverse order, without playing through the earlier ones.
      let changed = 0;
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i] !== Number(surprise(which, i % 20 + 1, Math.floor(i / 20) + 1))) changed++;
      }
      expect(changed).toBe(0);
      expect(count / 100000).toBeCloseTo(eggs[which], 2);
    }
  });

  it('saves star eyes for a glad guest eating a three-paw bowl, even in preview', () => {
    const eating = { ...guest, stage: 'eating', paws: 3, glad: true, progress: 0.25 } as const;
    expect(joyTime(eating, 1, true)).toBe(TUNING.day.eatSeconds / 4);
    expect(joyTime({ ...eating, glad: false }, 1, true)).toBe(Infinity);
    expect(joyTime({ ...eating, paws: 2 }, 1, true)).toBe(Infinity);
    expect(joyTime({ ...eating, stage: 'waiting' }, 1, true)).toBe(Infinity);
    expect(joyTime({ ...eating, habit: 'hurry' }, 1, true)).toBe(TUNING.day.eatSeconds * TUNING.habits.eating.hurry / 4);
  });
});
