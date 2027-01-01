import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, COMING, DAYS, EXTRAS, PARTS } from '../src/config/content';
import { ENDINGS } from '../src/config/story';
import { TASKS } from '../src/config/tasks';
import { TUNING } from '../src/config/tuning';
import type { Progress } from '../src/logic/DayRun';
import { haveOf } from '../src/logic/tasks';
import type { UpgradeId } from '../src/shared/types';
import { MENU, Robot } from './robot';

const upTo = (day: number) => Object.fromEntries(PARTS.filter(({ id }) => DAYS.some(({ needs, day: at }) => needs === id && at <= day)).map(({ id }) => [id, 1]));
const at = (day: number, more: Partial<Progress> = {}): Progress => ({
  day, evening: false, coins: 100, best: Object.fromEntries(DAYS.filter((one) => one.day < day).map((one) => [one.day, 2])), upgrades: upTo(day), told: day, learned: MENU, ...more,
});
const task = (robot: Robot, id: string) => robot.now.tasks.find((one) => one.id === id);

describe('the home page', () => {
  it('lets a new player start, and knows everybody else', () => {
    const fresh = new Robot();
    fresh.run.goHome();
    expect(fresh.now).toMatchObject({ home: true, fresh: true, day: 1 });
    fresh.run.goOn();
    expect(fresh.now).toMatchObject({ home: false, screen: 'story' });
    const back = new Robot(at(9));
    back.run.goHome();
    expect(back.now).toMatchObject({ home: true, fresh: false, day: 9 });
  });

  it('stops the time, and the day goes on exactly where it was', () => {
    const robot = new Robot(at(12));
    robot.playDay(() => robot.now.served === 2);
    robot.run.goHome(robot.ms);
    const { home: _, tasks: __, bowl: ___, fresh: ____, ...before } = structuredClone(robot.now);
    robot.wait(300);
    const { home, tasks: _t, bowl: _b, fresh: _f, ...after } = structuredClone(robot.now);
    expect(home).toBe(true);
    expect(after).toEqual(before);
    // No finger reaches the day while home lies over it.
    expect(robot.run.tapTable(0, robot.ms)).toBe(false);
    expect(robot.run.pressStation('sifter', robot.ms)).toBe(false);
    robot.run.goOn();
    robot.playDay();
    expect(robot.now.screen).toBe('dayEnd');
  });

  it('opens an evening again as an evening', () => {
    const robot = new Robot(at(5));
    robot.playDay();
    const { coins } = robot.now;
    robot.run.goHome(robot.ms);
    const again = new Robot(JSON.parse(JSON.stringify(robot.run.progress)));
    again.run.goHome();
    again.run.goOn();
    expect(again.now).toMatchObject({ screen: 'dayEnd', day: 5, coins });
  });
});

describe('the map', () => {
  it('has every day in one chapter, and twelve chapters with home before them', () => {
    expect(DAYS.every(({ stop }) => CHAPTERS.filter(({ stops }) => stops.includes(stop)).length === 1)).toBe(true);
    expect(CHAPTERS.length + COMING.length).toBe(13);
  });

  it('opens finished days and the next new one, and nothing after it', () => {
    const { run } = new Robot(at(9));
    run.goHome();
    expect([1, 8, 9, 10].map((day) => run.canOpen(day))).toEqual([true, true, true, false]);
    // From an evening the road goes on by one day, if its part is there or can be paid.
    const rich = new Robot(at(2, { evening: true, best: { 1: 1, 2: 1 }, upgrades: { tyres: 1 }, coins: 500 }));
    rich.run.goHome();
    expect(rich.run.canOpen(3)).toBe(true);
    expect(rich.run.openDay(3)).toBe(true);
    expect(rich.now).toMatchObject({ home: false, day: 3 });
    expect(rich.now.upgrades.grill).toBe(1);
    const poor = new Robot(at(2, { evening: true, best: { 1: 1, 2: 1 }, upgrades: { tyres: 1 }, coins: 0 }));
    poor.run.goHome();
    expect(poor.run.canOpen(3)).toBe(false);
    expect(poor.run.openDay(3)).toBe(false);
    expect(poor.now).toMatchObject({ home: true, day: 2 });
  });

  it('goes on with the day that is open', () => {
    const robot = new Robot(at(9));
    robot.playDay(() => robot.now.served === 2);
    robot.run.goHome(robot.ms);
    expect(robot.run.openDay(9)).toBe(true);
    expect(robot.now).toMatchObject({ home: false, day: 9, served: 2 });
  });

  it('keeps the coins of a day that is left for another one', () => {
    const robot = new Robot(at(9));
    robot.playDay(() => robot.now.served === 3);
    const { coins, earned } = robot.now;
    expect(earned).toBeGreaterThan(0);
    robot.run.goHome(robot.ms);
    expect(robot.run.openDay(4)).toBe(true);
    expect(robot.now).toMatchObject({ day: 4, coins, earned: 0, home: false });
    // And the new day is still there.
    robot.playDay();
    robot.run.goHome(robot.ms);
    expect(robot.run.openDay(9)).toBe(true);
    expect(robot.now).toMatchObject({ day: 9, served: 0 });
  });

  it('opens nothing without home', () => {
    expect(new Robot(at(9)).run.openDay(4)).toBe(false);
  });

  it('tells an evening story again that was left in the middle', () => {
    const last = Math.max(...Object.keys(ENDINGS).map(Number));
    const robot = new Robot(at(last), 0.55, 0.2);
    let stopped = false;
    robot.bus.on('screen', ({ screen }) => {
      stopped ||= screen === 'story' && robot.now.ending;
    });
    robot.run.skipStory();
    // playDay skips the story at its end, so this one walks up to it.
    while (!stopped) {
      const { skipStory } = robot.run;
      robot.run.skipStory = () => undefined;
      robot.playDay();
      robot.run.skipStory = skipStory;
      if (robot.now.screen === 'dayEnd') break;
    }
    expect(robot.now).toMatchObject({ screen: 'story', ending: true });
    robot.run.goHome(robot.ms);
    expect(robot.run.openDay(3)).toBe(true);
    expect(robot.run.progress.untold).toEqual([last]);
  });
});

describe('tasks', () => {
  it('have names of their own, a picture and words that fit', () => {
    expect(new Set(TASKS.map(({ id }) => id)).size).toBe(TASKS.length);
    for (const { text, coins, count } of TASKS) {
      expect(text.length, text).toBeLessThanOrEqual(36);
      expect(Math.min(coins, count)).toBeGreaterThan(0);
    }
    // One for every chapter that is on the road.
    expect(TASKS.filter(({ of }) => 'chapter' in of).length).toBe(CHAPTERS.length);
  });

  it('come with the road and ask only for what can be done there', () => {
    const { run, now } = new Robot();
    run.goHome();
    expect(now.tasks.map(({ id }) => id)).toEqual(TASKS.filter(({ from }) => from <= 1).map(({ id }) => id));
    for (const { of, from, text } of TASKS) if ('made' in of) {
      const first = DAYS.find(({ guests }) => guests.some(({ drink, sweet, second }) => [drink, sweet, second].includes(of.made as never)))!.day;
      expect(from, text).toBeGreaterThanOrEqual(first);
    }
  });

  it('count what is served, and pay once', () => {
    const robot = new Robot(at(1, { coins: 0 }));
    for (let i = 0; i < 3; i++) {
      robot.playDay();
      robot.run.playAgain();
    }
    robot.run.goHome(robot.ms);
    expect(task(robot, 'guests-10')).toMatchObject({ have: 10, count: 10, got: false });
    const { coins } = robot.now;
    expect(robot.run.collectTask('guests-10')).toBe(true);
    expect(robot.now.coins).toBe(coins + TASKS.find(({ id }) => id === 'guests-10')!.coins);
    expect(robot.run.collectTask('guests-10')).toBe(false);
    expect(robot.run.collectTask('friends-3')).toBe(false);
    const again = new Robot(JSON.parse(JSON.stringify(robot.run.progress)));
    again.run.goHome();
    expect(task(again, 'guests-10')).toMatchObject({ have: 10, got: true });
    expect(again.run.collectTask('guests-10')).toBe(false);
  });

  it('count the stars of old days at once', () => {
    const robot = new Robot(at(13, { best: Object.fromEntries(DAYS.slice(0, 12).map(({ day }) => [day, 3])) }));
    robot.run.goHome();
    expect(task(robot, 'stars-hills')).toMatchObject({ have: 18, count: 18, got: false });
    expect(task(robot, 'stars-tokyo')).toMatchObject({ have: 18, count: 18 });
    expect(task(robot, 'stars-hokkaido')).toMatchObject({ have: 0 });
  });

  it('never count further than they ask', () => {
    const known = { friends: {}, garden: {}, plant: 99, record: {}, golden: 0 };
    expect(haveOf({ of: { all: 'plant' }, count: 30 }, { made: {}, feats: {}, guests: 0 }, known, () => [])).toBe(30);
    expect(haveOf({ of: { made: 'latte' }, count: 20 }, { made: { latte: 7 }, feats: {}, guests: 0 }, known, () => [])).toBe(7);
  });

  it('lets coins of a running day wait until it is over, also for the garden', () => {
    const robot = new Robot(at(12, { coins: 10 }));
    robot.playDay(() => robot.now.earned >= TUNING.garden.costs.stones);
    robot.run.goHome(robot.ms);
    expect(robot.run.purse).toBe(10);
    expect(robot.run.plant('stones')).toBe(false);
    expect(robot.run.progress.coins).toBe(10);
  });

  it('help at the start and hardly count later: a quick player who collects everything has little more', () => {
    const total = TASKS.reduce((sum, { coins }) => sum + coins, 0);
    const play = (collects: boolean) => {
      const robot = new Robot(undefined, 0.9, 0.25);
      let got = 0;
      const purse: number[] = [];
      for (const { day } of DAYS) {
        robot.playDay();
        if (collects) {
          robot.run.goHome(robot.ms);
          for (const { id } of robot.now.tasks) if (robot.run.collectTask(id)) got += TASKS.find((one) => one.id === id)!.coins;
          robot.run.goOn();
        }
        const { nextPart } = robot.now;
        if (nextPart) robot.run.buy(nextPart);
        for (const { id } of EXTRAS) robot.run.buy(id as UpgradeId);
        purse.push(robot.now.coins);
        if (day < DAYS.length) expect(robot.run.openNext(), `after day ${day}`).toBe(true);
      }
      return { purse, got };
    };
    const [without, withThem] = [play(false), play(true)];
    expect(withThem.got).toBeGreaterThan(total * 0.5);
    expect(withThem.purse.at(-1)! - without.purse.at(-1)!).toBeLessThanOrEqual(total * 1.2);
    // At most a tenth of everything a quick player has in the end.
    expect(total).toBeLessThan(without.purse.at(-1)! * 0.2);
  });
});

describe('saves', () => {
  afterEach(() => vi.unstubAllGlobals());

  async function page(kept: Map<string, string>) {
    vi.resetModules();
    vi.stubGlobal('location', { search: '' });
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    return import('../src/game/save');
  }
  const KEY = 'matcha-whiskers-progress-2';

  it('from before the board count what their finished days served', async () => {
    const old = new Map([[KEY, JSON.stringify({ day: 5, evening: false, coins: 7, best: { 1: 1, 2: 3, 3: 2, 4: 3 }, upgrades: { ...upTo(5), sieve: 0 }, road: 49, tale: 2 })]]);
    const { made, guests, feats, rewards } = (await page(old)).loadProgress()!;
    const days = DAYS.slice(0, 4);
    expect(guests).toBe(days.reduce((sum, plan) => sum + plan.guests.length, 0));
    expect(made?.dango).toBe(days.flatMap((plan) => plan.guests).filter(({ sweet }) => sweet === 'dango').length);
    expect(feats?.silky).toBeGreaterThan(0);
    expect(rewards).toBeUndefined();
    // Whoever has a board already keeps their own numbers.
    const newer = new Map([[KEY, JSON.stringify({ ...JSON.parse(old.get(KEY)!), made: { dango: 1 }, guests: 2 })]]);
    expect((await page(newer)).loadProgress()).toMatchObject({ made: { dango: 1 }, guests: 2 });
  });

  it('start over keeps the old game aside, and nothing is written over the new one', async () => {
    const kept = new Map<string, string>();
    const tab = await page(kept);
    const robot = new Robot(at(9));
    tab.saveProgress(robot.run.progress);
    const before = kept.get(KEY);
    expect(tab.replaceGame()).toBe(true);
    // The page is about to load again, and says goodbye with one more save.
    expect(tab.saveProgress(robot.run.progress)).toBe('saved');
    expect(kept.get(`${KEY}-before`)).toBe(before);
    const fresh = new Robot((await page(kept)).loadProgress());
    fresh.run.goHome();
    expect(fresh.now).toMatchObject({ fresh: true, day: 1, coins: 0, screen: 'story' });
  });

  it('take in a game from another phone, and another open tab notices', async () => {
    const kept = new Map<string, string>();
    const other = await page(kept);
    other.saveProgress(at(3));
    const tab = await page(kept);
    tab.loadProgress();
    expect(tab.replaceGame({ ...at(20), road: 49, tale: 2 })).toBe(true);
    expect((await page(kept)).loadProgress()).toMatchObject({ day: 20 });
  });
});
