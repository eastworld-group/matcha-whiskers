import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Progress } from '../src/logic/DayRun';

const some = (coins: number): Progress => ({ day: 2, evening: false, coins, best: { 1: 3 }, upgrades: {} });
let kept: Map<string, string>;

/** A page of its own, like a second tab. */
async function openTab() {
  vi.resetModules();
  return import('../src/game/save');
}

beforeEach(() => {
  kept = new Map();
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('brings back what was saved', async () => {
  const tab = await openTab();
  expect(tab.loadProgress()).toBeUndefined();
  expect(tab.saveProgress(some(5))).toBe('saved');
  expect(tab.saveProgress(some(6))).toBe('saved');
  expect((await openTab()).loadProgress()).toMatchObject(some(6));
});

it('never lets an older tab undo newer progress', async () => {
  const [first, second] = [await openTab(), await openTab()];
  first.loadProgress();
  second.loadProgress();
  expect(first.saveProgress(some(50))).toBe('saved');
  expect(second.saveProgress(some(3))).toBe('old');
  expect((await openTab()).loadProgress()).toMatchObject(some(50));
});

it('leaves the real save alone when testing a new start', async () => {
  (await openTab()).saveProgress(some(50));
  vi.stubGlobal('location', { search: '?new' });
  const test = await openTab();
  expect(test.loadProgress()).toBeUndefined();
  expect(test.saveProgress(some(1))).toBe('saved');
  vi.stubGlobal('location', { search: '' });
  expect((await openTab()).loadProgress()).toMatchObject(some(50));
});

it('starts fresh from a broken save', async () => {
  kept.set('matcha-whiskers-progress-2', '{oops');
  const tab = await openTab();
  expect(tab.loadProgress()).toBeUndefined();
  expect(tab.saveProgress(some(2))).toBe('saved');
});

it('starts, and keeps a copy, when a save makes no sense inside', async () => {
  for (const odd of ['{"upgrades":"bad"}', '{"day":20,"best":{"20":1},"upgrades":7}', '[1,2]', '{"day":"x","upgrades":{},"gold":{}}', '{oops']) {
    kept.set('matcha-whiskers-progress-2', odd);
    const tab = await openTab();
    expect(() => tab.loadProgress(), odd).not.toThrow();
    expect(tab.saveProgress(some(2)), odd).toBe('saved');
  }
  expect(kept.get('matcha-whiskers-progress-2-damaged')).toBe('{oops');
});

it('says so when the browser keeps nothing', async () => {
  const tab = await openTab();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full'); } });
  expect(tab.saveProgress(some(2))).toBe('blocked');
});

it('notices that another tab has played on', async () => {
  const [first, second] = [await openTab(), await openTab()];
  first.loadProgress();
  second.loadProgress();
  expect(first.isBehind()).toBe(false);
  second.saveProgress(some(9));
  expect(first.isBehind()).toBe(true);
  expect(second.isBehind()).toBe(false);
});

it('moves the days of a save from before the cake', async () => {
  const old = { day: 6, evening: true, coins: 9, best: { 4: 2, 5: 3, 6: 1 }, upgrades: { tyres: 1, soda: 1 } };
  kept.set('matcha-whiskers-progress-2', JSON.stringify(old));
  const moved = { day: 7, coins: 9, best: { 4: 2, 6: 3, 7: 1 }, upgrades: { tyres: 1, soda: 1, cake: 1 } };
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject(moved);
  expect(progress.best[5]).toBeUndefined();
  // Only once.
  tab.saveProgress(progress);
  expect((await openTab()).loadProgress()).toMatchObject(moved);
});

it('opens the new day 10 for a road that used to end there', async () => {
  const upgrades = { tyres: 1, grill: 1, soba: 1, cake: 1, icebox: 1, soda: 1, sumi: 1, yoke: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 10, evening: true, coins: 300, best: { 9: 3, 10: 3 }, tonight: { earned: 90, seals: 3, have: 3 }, upgrades }));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 10, evening: false, coins: 300, best: { 9: 3 } });
  expect((await openTab()).loadProgress()?.best).not.toHaveProperty('10');
});

it('makes room for Mt Fuji in a save from before it', async () => {
  const upgrades = { cake: 1, longTruck: 1, stove: 1, teaJar: 1, drum: 0 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 16, evening: true, coins: 5, best: { 14: 2, 15: 3, 16: 1 }, told: 16, upgrades }));
  const progress = (await openTab()).loadProgress()!;
  expect(progress).toMatchObject({ day: 18, coins: 5, best: { 14: 2, 17: 3, 18: 1 }, told: 18, upgrades: { berry: 1, teaJar: 1 } });
  expect(progress.best).not.toHaveProperty('15');
});

it('keeps Kyoto open for somebody who was visiting an older day', async () => {
  const upgrades = { cake: 1, stove: 1, teaJar: 1, drum: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 9, evening: true, coins: 5, best: { 9: 3, 18: 2 }, upgrades }));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 9, best: { 9: 3, 21: 2 }, upgrades: { berry: 1 } });
});

it('opens the evening of the fireworks for somebody who was at the last day before it', async () => {
  const upgrades = { cake: 1, stove: 1, berry: 1, teaJar: 1, drum: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 20, evening: true, coins: 80, best: { 19: 2, 20: 3 }, gold: [3, 20], told: 20, upgrades }));
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject({ day: 20, evening: false, coins: 80, best: { 19: 2, 21: 3 }, gold: [3, 21], told: 19 });
  expect(progress.best).not.toHaveProperty('20');
  // Only once.
  tab.saveProgress({ ...progress, best: { ...progress.best, 20: 1 } });
  expect((await openTab()).loadProgress()).toMatchObject({ best: { 20: 1, 21: 3 }, gold: [3, 21] });
});

it('turns the sugar of a test version into strawberries and moves no day', async () => {
  const upgrades = { cake: 1, stove: 1, sugar: 1, teaJar: 1, drum: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 20, evening: true, coins: 5, best: { 19: 2 }, upgrades }));
  const progress = (await openTab()).loadProgress()!;
  expect(progress).toMatchObject({ day: 20, best: { 19: 2 }, upgrades: { berry: 1 } });
  expect(progress.upgrades).not.toHaveProperty('sugar');
});
