import { afterEach, expect, it, vi } from 'vitest';
import { DAYS, PARTS } from '../src/config/content';
import { GUESTS, tableTalk } from '../src/config/guests';
import { loadProgress, saveProgress } from '../src/game/save';
import type { Progress } from '../src/logic/DayRun';
import { bookLines } from '../src/view/BookView';
import { FACES, pairFaces } from '../src/view/PairsView';
import { drawTeaLine, lineProgress } from '../src/view/TeaLine';
import { MENU, Robot } from './robot';

afterEach(() => vi.unstubAllGlobals());
const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
const start = (day: number): Progress => ({
  day, evening: false, upgrades, coins: 500, painted: true, paint: 2, told: day - 1,
  best: Object.fromEntries(DAYS.slice(0, day - 1).map(d => [d.day, 3])), learned: MENU,
});

function oldSave(painted: boolean, unread: boolean) {
  const old = { ...start(71), upgrades: { ...upgrades, post: undefined, glow: undefined },
    day: 70, evening: true, road: 70, tale: 4, painted, unread };
  const db = new Map([['matcha-whiskers-progress-2', JSON.stringify(old)]]);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', { getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value) });
  return new Robot(loadProgress());
}

it.each([true, false])('resumes the ending before the map can open the epilogue (unread %s)', unread => {
  const r = oldSave(false, unread);
  expect(r.now.screen).toBe('story');
  r.run.goHome();
  expect(r.run.openDay(71)).toBe(false);
  expect(r.run.openDayNumber).toBe(70);
  expect(r.run.openDay(70)).toBe(true);
  expect(r.now.ending).toBe(true);
  r.run.skipStory();
  expect(r.now.screen).toBe('film');
  r.run.skipFilm();
  expect(r.run.openNext()).toBe(true);
  expect(r.now.day).toBe(71);
});

it('keeps the ending available after taking a detour', () => {
  const r = oldSave(false, true);
  r.run.goHome();
  expect(r.run.openDay(10)).toBe(true);
  r.run.goHome();
  expect(r.run.openDay(71)).toBe(false);
  expect(r.run.openDay(70)).toBe(true);
  r.playDay();
  expect(r.now.painted).toBe(true);
  expect(r.run.openNext()).toBe(true);
});

it('keeps paint and stars from the previous road and starts the new parts at zero', () => {
  const r = oldSave(true, false);
  expect(r.run.openNext()).toBe(true);
  expect(saveProgress(r.run.progress)).toBe('saved');
  const restored = new Robot(loadProgress());
  expect(restored.now).toMatchObject({ day: 71, painted: true, paint: 2, upgrades: { post: 0, glow: 0 } });
  expect(restored.run.progress.best).toEqual(start(71).best);
});

it.each([71,72,73,74,75,76,77,78])('resumes day %i in service and finishes without another purchase', day => {
  const r = new Robot({ ...start(day), coins: 0, upgrades: { ...upgrades, post: 0, glow: 0 } }, 0.9);
  expect(r.now.screen).toBe('story');
  r.playDay(() => r.now.served === 3);
  const next = new Robot(JSON.parse(JSON.stringify(r.run.progress)), 0.9);
  expect(next.now.served).toBe(3);
  const before = lineProgress(next.now);
  next.playDay();
  expect(lineProgress(next.now)).toBeGreaterThan(before);
  expect(next.now.screen).toBe('dayEnd');
  expect(next.now.served).toBe(next.now.totalGuests);
  expect(next.run.openNext()).toBe(day < 78);
});

it('saves the first seat in the epilogue for the invitation and records the visit', () => {
  expect(DAYS.slice(70,77).flatMap(day => day.guests.map(g => g.guest))).not.toContain('postie');
  expect(DAYS[77]!.guests[0]!.guest).toBe('postie');
  expect(tableTalk('postie', 70)).toBe(GUESTS.postie.says);
  expect(tableTalk('postie', 78).hello).toEqual(['I saved us a seat.']);
  expect(tableTalk('kasa', 78)).toBe(GUESTS.kasa.says);
  expect(bookLines('postie', true).length).toBe(bookLines('postie').length + 2);
  expect(pairFaces({ best: {} })).toEqual(FACES);
  expect(pairFaces({ best: { 74: 1, 78: 1 }, friends: { postie: 0 }, made: { latte: 1 } }))
    .toEqual(expect.arrayContaining(['postie-happy', 'latte', 'message-bag', 'up-lights']));
});

it.each(['post', 'glow'])('pays extra tips with the %s upgrade', part => {
  function earnings(level: number) {
    const r = new Robot({ ...start(78), upgrades: { ...upgrades, [part]: level } }, 0.9);
    r.playDay();
    return r.now.earned;
  }
  expect(earnings(4)).toBeGreaterThan(earnings(0));
});

it.each([71,77,78])('settles the new seal or glow after one pulse on day %i', day => {
  const radii: number[] = [];
  const pen = new Proxy({}, { get: (_, prop) => (...args: number[]) => {
    if (prop === 'fillCircle') radii.push(args[2]!);
    return pen;
  } }) as Parameters<typeof drawTeaLine>[0];
  function frame(phase: number) {
    radii.length = 0;
    drawTeaLine(pen, day, 16, 3, day === 71, phase);
    return [...radii];
  }
  const still = frame(1);
  expect(frame(0)).toEqual(still);
  expect(Math.max(...frame(0.5))).toBeGreaterThan(Math.max(...still));
});
