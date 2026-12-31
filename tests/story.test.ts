import { describe, expect, it } from 'vitest';
import { ART } from '../src/config/art';
import { DAYS, PARTS } from '../src/config/content';
import { CAST, ENDINGS, STORY } from '../src/config/story';
import { DayRun, type Progress } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';
import { Robot } from './robot';

const all = [...Object.values(STORY), ...Object.values(ENDINGS)].flat();
const upTo = (count: number) => Object.fromEntries(PARTS.slice(0, count).map(({ id }) => [id, 1]));
const kept = (day: number, more: Partial<Progress> = {}): Progress => ({ day, evening: false, coins: 0, best: {}, upgrades: upTo(PARTS.length), ...more });

describe('the story', () => {
  it('belongs to days that exist, and fits its chat box', () => {
    for (const day of [...Object.keys(STORY), ...Object.keys(ENDINGS)]) expect(DAYS.some((plan) => plan.day === Number(day)), day).toBe(true);
    for (const { text } of all) expect(text.length, text).toBeLessThanOrEqual(112);
  });

  it('brings every new ingredient on the day it reaches the counter', () => {
    const words: Readonly<Record<string, RegExp>> = {
      usucha: /matcha/i, dango: /dango/i, latte: /milk/i, cake: /cake/i, iced: /ice\b/i, float: /soda/i, taiyaki: /fish/i, strawberry: /strawberr/i, hojicha: /roasted/i,
      snowcheese: /cheese/i, honey: /honey/i, ube: /purple yam/i, sugar: /brown sugar/i, sesame: /sesame/i, lemon: /lemon/i, honeylemon: /honey.*lemon/i, chestnut: /chestnut/i, ricecake: /rice cake/i, takoyaki: /takoyaki/i, maplecake: /maple leaf cake/i, pie: /pie/i, zunda: /zunda/i, spring: /new tea/i, teadumpling: /tea dumplings/i,
    };
    const known = new Set<string>();
    for (const { day, guests } of DAYS) {
      const told = (STORY[day] ?? []).map(({ text }) => text).join(' ');
      for (const item of guests.flatMap(({ drink, second, sweet }) => [drink, second, sweet])) {
        if (!item || known.has(item)) continue;
        known.add(item);
        expect(words[item], item).toBeDefined();
        expect(told, `day ${day}: ${item}`).toMatch(words[item]!);
      }
    }
    expect(known.size).toBe(Object.keys(words).length);
  });

  it('goes on at the line that was on show, and starts over when a new version tells the scene differently', () => {
    const lines = STORY[11]!.length;
    expect(new Robot(kept(11, { unread: true, line: 3, lines })).now.storyLine).toBe(3);
    // Kept by a version with fewer lines, or by one that did not count them yet.
    expect(new Robot(kept(11, { unread: true, line: 3, lines: lines - 3 })).now.storyLine).toBe(0);
    expect(new Robot(kept(11, { unread: true, line: 3 })).now.storyLine).toBe(0);
    const robot = new Robot(kept(11));
    robot.run.tellMore();
    robot.run.tellMore();
    expect(robot.run.progress).toMatchObject({ unread: true, line: 2, lines });
  });

  it('has a face and a name for everyone who speaks', () => {
    for (const { who } of all) {
      if (!who) continue;
      expect(CAST[who]).toBeTruthy();
      expect(`${who}-idle` in ART || `${who}-wait` in ART || `${who}-chat-idle` in ART, who).toBe(true);
    }
  });

  it('goes line by line, and the last tap opens the shutter', () => {
    const run = new DayRun(new EventBus<GameEvents>(), DAYS);
    expect(run.snapshot.screen).toBe('story');
    // The first bowl in the middle of day 1 has a test of its own.
    const calm = new DayRun(new EventBus<GameEvents>(), DAYS, kept(2));
    for (let i = 0; i < STORY[2]!.length - 1; i++) calm.tellMore();
    expect(calm.snapshot).toMatchObject({ screen: 'story', storyLine: STORY[2]!.length - 1 });
    calm.tellMore();
    expect(calm.snapshot.screen).toBe('service');
  });

  it('ends a chapter once, before the evening, and never twice', () => {
    const robot = new Robot(kept(6));
    const endings: number[] = [];
    robot.bus.on('storyLine', ({ line }) => robot.now.ending && endings.push(line));
    robot.run.skipStory();
    while (robot.now.screen === 'service') robot.playDay();
    expect(endings).toEqual([0]);
    expect(robot.now.screen).toBe('dayEnd');
    robot.run.playAgain();
    robot.playDay();
    expect(endings).toEqual([0]);
    expect(robot.run.openNext()).toBe(true);
    expect(robot.now).toMatchObject({ screen: 'story', day: 7, ending: false, storyLine: 0 });
  });

  it('is not told again when a day starts over, but comes back when its day is opened from the road', () => {
    const robot = new Robot(kept(11));
    robot.run.skipStory();
    const back = new DayRun(new EventBus<GameEvents>(), DAYS, robot.run.progress);
    expect(back.snapshot).toMatchObject({ day: 11, screen: 'service' });
    robot.playDay();
    robot.run.playAgain();
    expect(robot.now.screen).toBe('service');
    robot.playDay();
    expect(robot.run.visit(11)).toBe(true);
    expect(robot.now).toMatchObject({ screen: 'story', storyLine: 0 });
  });

  it('goes on with an ending where it was when the game closed in the middle, and keeps the evening', () => {
    const bus = new EventBus<GameEvents>();
    let saved: Progress | null = null;
    const robot = new Robot(kept(6));
    robot.bus.on('storyLine', () => (saved = robot.now.ending ? structuredClone(robot.run.progress) : saved));
    robot.playDay();
    expect(saved).toMatchObject({ evening: true, day: 6 });
    const back = new DayRun(bus, DAYS, saved!);
    expect(back.snapshot).toMatchObject({ screen: 'story', ending: true, storyLine: 0, coins: saved!.coins });
    back.skipStory();
    expect(back.snapshot).toMatchObject({ screen: 'dayEnd', coins: saved!.coins });
    expect(back.progress.unread).toBeUndefined();
  });

  it('tells the whole last day again when its ending was never heard, and keeps its stars', () => {
    const robot = new Robot(kept(27, { best: { 26: 3, 28: 3 }, gold: [28], told: 26, untold: 28 }));
    robot.playDay();
    robot.run.skipStory();
    expect(robot.run.openNext()).toBe(true);
    expect(robot.now).toMatchObject({ day: 28, screen: 'story', ending: false });
    robot.run.skipStory();
    const later = new Robot(robot.run.progress);
    const endings: number[] = [];
    later.bus.on('storyLine', ({ line }) => later.now.ending && endings.push(line));
    later.playDay();
    expect(endings[0]).toBe(0);
    expect(later.run.progress).toMatchObject({ best: { 28: 3 }, gold: expect.arrayContaining([28]) });
    expect(later.run.progress.untold).toBeUndefined();
  });

  it('goes on with the story of a visit after a reload, and still has its ending', () => {
    const robot = new Robot(kept(12, { evening: true, best: { 12: 2 }, told: 12 }));
    expect(robot.run.visit(12)).toBe(true);
    robot.run.tellMore();
    const back = new Robot(robot.run.progress);
    expect(back.now).toMatchObject({ screen: 'story', day: 12, ending: false });
    back.run.skipStory();
    const later = new Robot(back.run.progress);
    expect(later.now.screen).toBe('service');
    const endings: number[] = [];
    later.bus.on('storyLine', ({ line }) => later.now.ending && endings.push(line));
    later.playDay();
    expect(endings[0]).toBe(0);
  });
});

describe('the third seal', () => {
  it('can be won on every day with the orders that come', () => {
    for (const { day, guests, goal } of DAYS) {
      const orders = (kind: string) => guests.filter(({ drink, sweet, second }) => drink === kind || sweet === kind || second === kind).length;
      const drinks = guests.length + guests.filter(({ second }) => second).length;
      const most = { golden: orders('dango') + orders('taiyaki'), honey: orders('honey'), cake: orders('cake'), art: orders('latte'), ice: orders('iced'), fizz: orders('float'), berry: orders('strawberry'), sesame: orders('sesame'), chestnut: orders('chestnut'), lemon: orders('lemon') + orders('honeylemon'), paws: drinks * 2 } as Partial<Record<string, number>>;
      expect(goal.count, `day ${day}`).toBeLessThanOrEqual(most[goal.feat] ?? guests.length);
    }
  });
});
