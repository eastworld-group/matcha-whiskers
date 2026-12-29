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

it.each([
  '{"upgrades":"bad"}', '{"day":20,"best":{"20":1},"upgrades":7}', '[1,2]', '{"day":"x","upgrades":{},"gold":{}}', '{"day":3,"upgrades":""}', 'true', '{"day":1,"coins":"oops"}', '{"by":{"toString":null}}', '{oops',
])('starts, and keeps a copy, when a save makes no sense: %s', async (odd) => {
  kept.set('matcha-whiskers-progress-2', odd);
  const tab = await openTab();
  expect(tab.loadProgress()).toBeUndefined();
  expect(tab.saveProgress(some(2))).toBe('saved');
  expect(kept.get('matcha-whiskers-progress-2-damaged')).toBe(odd);
});

it('notices when two tabs saved in the same moment', async () => {
  const [first, second] = [await openTab(), await openTab()];
  first.loadProgress();
  second.loadProgress();
  const before = new Map(kept);
  first.saveProgress(some(111));
  // The second tab looked before the first one wrote.
  const written = kept;
  kept = before;
  second.saveProgress(some(70));
  written.clear();
  for (const [key, value] of kept) written.set(key, value);
  expect(first.isBehind()).toBe(true);
  expect(second.isBehind()).toBe(false);
});

it('tells the ending to somebody who left in the middle of it', async () => {
  const upgrades = { tyres: 1, cake: 1, stove: 1, berry: 1 };
  const old = { day: 20, evening: true, unread: true, coins: 5, best: { 19: 3, 20: 3 }, gold: [20], told: 20, upgrades };
  kept.set('matcha-whiskers-progress-2', JSON.stringify(old));
  const progress = (await openTab()).loadProgress()!;
  expect(progress).toMatchObject({ day: 27, evening: false, unread: false, told: 26, untold: [28], best: { 26: 3, 28: 3 }, gold: [28] });
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ ...old, unread: false }));
  const heard = (await openTab()).loadProgress()!;
  expect(heard.best).toEqual({ 26: 3, 28: 3 });
  expect(heard.untold).toBeUndefined();
});

it('keeps day 10 of the road with twelve days', async () => {
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 12, evening: true, coins: 5, best: { 10: 3, 11: 2, 12: 1 }, upgrades: { cake: 1 } }));
  expect((await openTab()).loadProgress()).toMatchObject({ evening: true, best: { 10: 3, 11: 2, 12: 1 } });
});

it('gives the cake stand to somebody who is visiting an older day', async () => {
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 2, evening: false, coins: 5, best: { 5: 3, 6: 2 }, upgrades: { tyres: 1 } }));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 2, best: { 6: 3, 7: 2 }, upgrades: { cake: 1 } });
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
  expect((await openTab()).loadProgress()).toMatchObject({ day: 9, best: { 9: 3, 28: 2 }, upgrades: { berry: 1, kiku: 1 } });
});

it('opens the evening of the fireworks for somebody who was at the last day before it', async () => {
  const upgrades = { cake: 1, stove: 1, berry: 1, teaJar: 1, drum: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 20, evening: true, coins: 80, best: { 19: 2, 20: 3 }, gold: [3, 20], told: 20, upgrades }));
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject({ day: 27, evening: false, coins: 80, best: { 26: 2, 28: 3 }, gold: [3, 28], told: 26 });
  expect(progress.best).not.toHaveProperty('27');
  // Only once.
  tab.saveProgress({ ...progress, best: { ...progress.best, 27: 1 } });
  expect((await openTab()).loadProgress()).toMatchObject({ best: { 27: 1, 28: 3 }, gold: [3, 28] });
});

it('turns the sugar of a test version into strawberries and moves no day', async () => {
  const upgrades = { cake: 1, stove: 1, sugar: 1, teaJar: 1, drum: 1 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 20, evening: true, coins: 5, best: { 19: 2 }, upgrades }));
  const progress = (await openTab()).loadProgress()!;
  expect(progress).toMatchObject({ day: 27, best: { 26: 2 }, upgrades: { berry: 1 } });
  expect(progress.upgrades).not.toHaveProperty('sugar');
});

it('gives the longer ladders to an old save without taking anything that could be seen', async () => {
  const upgrades = { cake: 1, stove: 1, berry: 1, iron: 1, ube: 1, whisk: 3, kettle: 2, grillUp: 3, ironUp: 1, cushions: 2, sobaSkill: 1, sumiSkill: 2 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 21, evening: true, coins: 80, best: { 20: 2, 21: 3 }, told: 21, road: 21, upgrades }));
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject({ day: 28, coins: 80, upgrades: { whisk: 3, kettle: 2, sieve: 0, grillUp: 5, ironUp: 2, cushions: 1, sobaSkill: 2, sumiSkill: 3 } });
  // Only once.
  tab.saveProgress(progress);
  expect((await openTab()).loadProgress()!.upgrades).toEqual(progress.upgrades);
});

it('moves everything from the storm on by seven days, once, and brings Kiku', async () => {
  const upgrades = { cake: 1, sieve: 0, drum: 1 };
  const old = { day: 24, evening: true, coins: 5, best: { 18: 1, 19: 2, 24: 3 }, gold: [18, 24], told: 24, road: 28, tale: 2, upgrades };
  kept.set('matcha-whiskers-progress-2', JSON.stringify(old));
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject({ day: 31, told: 31, best: { 18: 1, 26: 2, 31: 3 }, gold: [18, 31], upgrades: { kiku: 1 } });
  tab.saveProgress(progress);
  expect((await openTab()).loadProgress()).toMatchObject({ day: 31, best: { 18: 1, 26: 2, 31: 3 } });
  // Whoever has not been in the storm meets her on the way.
  kept.clear();
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ ...old, day: 18, best: { 18: 1 }, told: 18 }));
  expect((await openTab()).loadProgress()!.upgrades).not.toHaveProperty('kiku');
});

it('keeps a day in the middle when it moves, and sends whoever stands before the storm to the new days first', async () => {
  const upgrades = { cake: 1, sieve: 0, drum: 1 };
  const now = { plan: '20:3:anko', earned: 45 };
  const old = { day: 20, evening: false, coins: 5, best: { 18: 1, 19: 2 }, told: 20, road: 28, tale: 2, upgrades, now };
  kept.set('matcha-whiskers-progress-2', JSON.stringify(old));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 27, coins: 5, now: { plan: '27:3:anko', earned: 45 } });
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ ...old, day: 19, best: { 18: 1 }, told: 19, unread: true, line: 4, now: { ...now, plan: '19:3:anko' } }));
  const progress = (await openTab()).loadProgress()!;
  expect(progress).toMatchObject({ day: 19, coins: 50, told: 18 });
  for (const gone of ['now', 'unread', 'line']) expect(progress).not.toHaveProperty(gone);
  expect(progress.upgrades).not.toHaveProperty('kiku');
});

it('loads Tokyo with Hana’s catch-up lines on the tenth morning of an old road', async () => {
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 10, evening: false, coins: 5, best: { 9: 2 }, told: 9, road: 28,
    upgrades: { tyres: 1, grill: 1, soba: 1, cake: 1, icebox: 1, soda: 1, sumi: 1, yoke: 1, iron: 1, stove: 0, berry: 0, sieve: 0 } }));
  const progress = (await openTab()).loadProgress();
  const { Robot } = await import('./robot');
  const { picturesFor } = await import('../src/view/StoryView');
  const { now } = new Robot(progress);
  expect(now).toMatchObject({ day: 10, joins: true, screen: 'story' });
  expect(picturesFor(10, now)).toContain('story-tokyo');
  expect(picturesFor(10, now, true)).not.toContain('story-tokyo');
});

it('lets Hana catch up with somebody who left home without her, once', async () => {
  const upgrades = { cake: 1, sieve: 0 };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ day: 9, evening: true, coins: 5, best: { 8: 2, 9: 2 }, told: 9, road: 28, upgrades }));
  const tab = await openTab();
  const progress = tab.loadProgress()!;
  expect(progress).toMatchObject({ day: 9, joins: true });
  const { joins: _, ...met } = progress;
  tab.saveProgress(met);
  expect((await openTab()).loadProgress()).not.toHaveProperty('joins');
});

it('tells the new night of the storm to somebody who was in the old one', async () => {
  const upgrades = { cake: 1, sieve: 0 };
  const old = { day: 25, coins: 5, best: { 24: 2 }, told: 25, road: 28, upgrades };
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ ...old, evening: true, best: { 24: 2, 25: 1 } }));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 32, evening: true, unread: true, line: 0 });
  kept.set('matcha-whiskers-progress-2', JSON.stringify({ ...old, evening: false }));
  expect((await openTab()).loadProgress()).toMatchObject({ day: 32, told: 31 });
});
