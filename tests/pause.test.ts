import { describe, expect, it } from 'vitest';
import { computeLayout, onButton, PAGE, PAGE_CORNER, pagePlace } from '../src/config/layout';
import { DAYS, PARTS } from '../src/config/content';
import type { Progress } from '../src/logic/DayRun';
import { ANSWERS, buttonsFor, goalRows, ROWS } from '../src/view/pauseLayout';
import { MENU, Robot } from './robot';

const at = (day: number, more: Partial<Progress> = {}): Progress => ({
  day, evening: false, coins: 100, best: Object.fromEntries(DAYS.filter((one) => one.day < day).map((one) => [one.day, 2])),
  upgrades: Object.fromEntries(PARTS.filter(({ id }) => DAYS.some(({ needs, day: from }) => needs === id && from <= day)).map(({ id }) => [id, 1])), told: day, learned: MENU, ...more,
});
/** Everything but the switch itself. */
const picture = (robot: Robot) => {
  const { paused: _, ...rest } = structuredClone(robot.now);
  return rest;
};

describe('pause', () => {
  // A plain day, one with friends and rain, the party, the contest, helpers on the way, and Pon.
  it.each([2, 9, 24, 28, 41, 48])('stops everything on day %i, at any moment, and changes nothing', (day) => {
    const robot = new Robot(at(day, { upgrades: { ...at(day).upgrades, soba: 1, sumi: 1, kitty: 1 } }), 0.55, 0.3);
    let stops = 0;
    let next = 3;
    robot.playDay(() => {
      if (robot.ms / 1000 < next || robot.now.screen !== 'service' || robot.now.recipe) return false;
      next = robot.ms / 1000 + 7;
      expect(robot.run.pause(robot.ms)).toBe(true);
      const before = picture(robot);
      robot.wait(1);
      expect(picture(robot)).toEqual(before);
      robot.run.resumePlay();
      expect(picture(robot)).toEqual(before);
      stops += 1;
      return false;
    });
    expect(stops).toBeGreaterThan(5);
    expect(robot.now.screen).toBe('dayEnd');
  });

  it('is the same day as without a pause', () => {
    const play = (pauses: boolean) => {
      const robot = new Robot(at(9), 0.6, 0.3);
      robot.run.skipStory();
      robot.wait(5);
      if (pauses) {
        robot.run.pause(robot.ms);
        robot.wait(1000);
        robot.run.resumePlay();
      }
      robot.wait(20);
      return picture(robot);
    };
    const [plain, stopped] = [play(false), play(true)];
    expect(stopped.guests.map(({ guest, stage, table }) => [guest, stage, table])).toEqual(plain.guests.map(({ guest, stage, table }) => [guest, stage, table]));
    stopped.guests.forEach(({ warmth }, i) => expect(warmth).toBeCloseTo(plain.guests[i]!.warmth, 1));
  });

  it('is safe with a finger on the kettle and in the bowl', () => {
    const robot = new Robot(at(2, { upgrades: { tyres: 1 } }));
    robot.run.skipStory();
    const { run, now } = robot;
    for (let i = 0; i < 200 && now.bowl.phase !== 'pour'; i++) {
      run.pressStation('sifter', robot.ms);
      run.release(robot.ms);
      robot.wait(0.2);
    }
    run.pressStation('kettle', robot.ms);
    robot.wait(0.4);
    expect(now.bowl.water).toBeGreaterThan(0);
    run.pause(robot.ms);
    const { water } = now.bowl;
    robot.wait(30);
    // The finger that was on the kettle is lifted while the page is open.
    run.release(robot.ms);
    expect(now.bowl.water).toBe(water);
    expect(run.pressStation('kettle', robot.ms)).toBe(false);
    run.resumePlay();
    robot.wait(1);
    expect(now.bowl.water).toBe(water);
    run.pressStation('kettle', robot.ms);
    robot.wait(0.3);
    expect(now.bowl.water).toBeGreaterThan(water);
    robot.wait(6);
    run.release(robot.ms);
    expect(now.bowl.phase).toBe('whisk');
    run.press({ x: 0, y: 0 }, robot.ms);
    robot.wait(0.1);
    run.move({ x: 0.4, y: 0 }, robot.ms);
    expect(now.bowl.whisking).toBe(true);
    run.pause(robot.ms);
    const { foam } = now.bowl;
    run.move({ x: -0.4, y: 0 }, robot.ms);
    robot.wait(30);
    expect(now.bowl).toMatchObject({ foam, whisking: false });
  });

  it('stops a story on its line, and nothing where nothing runs', () => {
    const story = new Robot();
    story.run.tellMore();
    expect(story.run.pause(story.ms)).toBe(true);
    story.wait(60);
    story.run.resumePlay();
    expect(story.now).toMatchObject({ screen: 'story', storyLine: 1, paused: false });
    const evening = new Robot(at(5));
    evening.playDay();
    expect(evening.run.pause(evening.ms)).toBe(false);
    evening.run.goHome(evening.ms);
    expect(evening.run.pause(evening.ms)).toBe(false);
  });

  it('leads home, and the day goes on from there without the page', () => {
    const robot = new Robot(at(9));
    robot.playDay(() => robot.now.served === 2);
    robot.run.pause(robot.ms);
    robot.run.goHome(robot.ms);
    expect(robot.now).toMatchObject({ home: true, paused: false });
    robot.run.goOn();
    expect(robot.now).toMatchObject({ home: false, paused: false, served: 2 });
    expect(robot.run.progress).not.toHaveProperty('paused');
  });

  it('starts the day again only from the pause page, and keeps the coins', () => {
    const robot = new Robot(at(9));
    robot.playDay(() => robot.now.served === 3);
    const { coins } = robot.now;
    expect(robot.run.startAgain()).toBe(false);
    robot.run.pause(robot.ms);
    expect(robot.run.startAgain()).toBe(true);
    expect(robot.now).toMatchObject({ day: 9, served: 0, earned: 0, coins, paused: false, screen: 'service' });
    robot.playDay();
    expect(robot.now.screen).toBe('dayEnd');
  });
});

describe('the pause page', () => {
  const sets = [
    ...[{ screen: 'service', tasting: null }, { screen: 'service', tasting: 'make' }, { screen: 'story', tasting: null }].map((day) => [...buttonsFor(day as never), ...ROWS]),
    [...ANSWERS],
  ];
  it.each([[568, 320], [667, 375], [852, 393], [1180, 820]])('has large buttons that never touch each other at %i by %i', (width, height) => {
    const layout = computeLayout(width, height, { top: 0, right: 0, bottom: 0, left: 0 }, 2);
    const { scale } = pagePlace(layout);
    for (const buttons of sets) for (const one of buttons) {
      expect(Math.min(one.w, one.h) * scale, one.name).toBeGreaterThanOrEqual(44);
      expect(Math.abs(one.x) + one.w / 2).toBeLessThanOrEqual(PAGE.w / 2);
      expect(Math.abs(one.y) + one.h / 2).toBeLessThanOrEqual(PAGE.h / 2);
      expect(one.x + one.w / 2 > PAGE.w / 2 - PAGE_CORNER.w && one.y - one.h / 2 < -PAGE.h / 2 + PAGE_CORNER.h, one.name).toBe(false);
      for (const other of buttons) if (other !== one) expect(onButton(other, one.x, one.y, scale), `${one.name} ${other.name}`).toBe(false);
      for (const other of buttons) if (other !== one) expect(2 * Math.abs(one.x - other.x) >= one.w + other.w || 2 * Math.abs(one.y - other.y) >= one.h + other.h, `${one.name} ${other.name}`).toBe(true);
    }
    const { pause, help, mute } = layout;
    for (const one of [pause, help, mute]) expect(Math.min(one.w, one.h)).toBeGreaterThanOrEqual(44);
    expect(help.x + help.w / 2).toBeLessThanOrEqual(pause.x - pause.w / 2);
    expect(pause.x + pause.w / 2).toBeLessThanOrEqual(mute.x - mute.w / 2);
  });
});

it('shows current goals without changing the day and agrees with the evening', () => {
  const r = new Robot(at(3));
  r.run.pause(r.ms);
  const rows = goalRows(r.now);
  expect(rows[0]).toMatchObject({ have: 0, count: r.now.totalGuests });
  expect(rows[1]).toMatchObject(r.now.foam);
  expect(rows[2]).toMatchObject({ have: 0, count: 2, text: 'Send sweets while they are fresh' });
  expect(rows[3]).toMatchObject(r.now.hearts);
  r.wait(15);
  expect(goalRows(r.now)).toEqual(rows);
  r.run.resumePlay();
  r.playDay();
  const met = goalRows(r.now).map(row => row.have >= row.count);
  expect(met.slice(0, 3).filter(Boolean)).toHaveLength(r.now.stars);
  expect(met.every(Boolean)).toBe(r.now.gold);
});
