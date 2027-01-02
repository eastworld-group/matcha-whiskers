import { expect, it } from 'vitest';
import { ART, NEIGHBOURS } from '../src/config/art';
import { castFor } from '../src/config/cast';
import { DAYS } from '../src/config/content';
import { GUESTS, REGULARS } from '../src/config/guests';
import { COATS } from '../src/view/guestArt';
import { fileOf } from '../src/view/pictures';
import { MENU, Robot } from './robot';

it('gives each of 50 guests a seat and introduces every new neighbour on three distinct days', () => {
  expect(REGULARS).toHaveLength(50);
  expect(new Set(REGULARS.map(id => GUESTS[id].name)).size).toBe(50);
  expect(Object.keys(COATS).sort()).toEqual([...REGULARS].sort());
  for (const id of NEIGHBOURS) {
    const days = DAYS.filter(d => d.guests.some(g => g.guest === id));
    expect(days, id).toHaveLength(3);
    expect(days[0]!.day).toBe(GUESTS[id].from);
    for (const pose of ['walk', 'step', 'wait', 'wait-blink', 'happy', 'sad', 'sip'] as const) {
      const key = `${id}-${pose}` as const;
      expect(ART[key]).toBeDefined();
      expect(fileOf(key), key).toBeTruthy();
      expect(castFor(days[0]!).has(key), key).toBe(true);
    }
  }
});

it('preserves the habit and pictures of guests on an older order slip', () => {
  for (const day of DAYS) for (const { guest, prior } of day.guests) {
    if (!prior) continue;
    // Replacing only one of two same-day appearances lets the second arrive
    // early, changing rush groups, tips and the cost of the next upgrade.
    expect(day.guests.some(g => g.guest === prior)).toBe(false);
    expect(GUESTS[guest].habit).toBe(GUESTS[prior].habit);
    expect(castFor(day).has(`${prior}-wait`)).toBe(true);
  }
});

it('keeps a mid-service 1.5 guest list through two reloads, then uses new guests on a fresh day', () => {
  const plan = DAYS.find(d => d.guests.some(g => g.guest === 'momo'))!;
  const old = { ...plan, guests: plan.guests.map(v => ({ ...v, guest: v.prior ?? v.guest })) };
  const progress = { day: plan.day, evening: false, coins: 100, best: {}, told: plan.day, learned: MENU, upgrades: { tables: 1 } };
  const initial = new Robot(progress, 0.8, 0.3, [old]);
  initial.run.setShared(true);
  initial.run.skipStory();
  initial.wait(28);
  const saved = initial.run.progress;
  expect(saved.now!.plan).not.toContain('momo');
  let current = saved;
  for (let i = 0; i < 2; i++) {
    const again = new Robot(JSON.parse(JSON.stringify(current)), 0.8, 0.3, [plan]);
    expect(again.run.resumed).toBe(true);
    expect(again.run.progress.now!.plan).toBe(saved.now!.plan);
    expect(again.now.guests.map(g => g.guest)).toEqual(initial.now.guests.map(g => g.guest));
    current = again.run.progress;
  }
  const fresh = new Robot(progress, 0.8, 0.3, [plan]);
  fresh.run.skipStory();
  fresh.wait(1);
  expect(fresh.run.progress.now!.plan).toContain('momo');
});
