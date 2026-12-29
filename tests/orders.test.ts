import { describe, expect, it } from 'vitest';
import { DAYS, EXTRAS, PARTS } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import type { DrinkId, ItemId, UpgradeId } from '../src/shared/types';
import { MENU, Robot } from './robot';

const parts = (day: number) => Object.fromEntries(PARTS.filter(({ id }) => DAYS.some(({ needs, day: at }) => needs === id && at <= day)).map(({ id }) => [id, 1]));
const all = () => Object.fromEntries([...PARTS, ...EXTRAS].map(({ id }) => [id, TUNING.upgrades[id as UpgradeId].costs.length]));

/** A small random row that is the same every time. */
function dice(seed: number): () => number {
  let state = seed;
  return () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
}

/** Keeps a list of what everybody ordered and what they got. */
function watch(robot: Robot) {
  const asked = new Map<number, ItemId[]>();
  const got = new Map<number, ItemId[]>();
  const gone = new Set<number>();
  const wrong: string[] = [];
  const paid: number[] = [];
  const { bus } = robot;
  bus.on('ordered', ({ id }) => {
    const { order } = robot.now.guests.find((guest) => guest.id === id)!;
    asked.set(id, [...(asked.get(id) ?? []), ...order.map(({ item }) => item)]);
  });
  bus.on('guestServed', ({ id, item }) => void got.set(id, [...(got.get(id) ?? []), item]));
  bus.on('guestDone', ({ id, coins }) => {
    paid.push(coins);
    gone.add(id);
    const [want, have] = [asked.get(id) ?? [], got.get(id) ?? []].map((list) => [...list].sort().join());
    if (want === '' || want !== have) wrong.push(`day ${robot.now.day}, guest ${id}: ordered ${want}, got ${have}`);
  });
  // Whoever was already on the way out when this began has been served before.
  const seen = new Set<number>();
  for (const { id, stage } of robot.now.guests) if (stage === 'leaving') gone.add(id);
  /** Nobody disappears without having been served. */
  const look = () => {
    for (const { id, stage, order, more } of robot.now.guests) {
      seen.add(id);
      if ((stage === 'eating' || stage === 'leaving') && order.some(({ served }) => !served)) wrong.push(`day ${robot.now.day}, guest ${id} is ${stage} with an open order`);
      if (stage === 'leaving' && more) wrong.push(`day ${robot.now.day}, guest ${id} leaves before the second bowl`);
    }
    for (const id of seen) if (!gone.has(id) && !robot.now.guests.some((guest) => guest.id === id)) wrong.push(`day ${robot.now.day}, guest ${id} is gone`);
  };
  return { wrong, gone, paid, look };
}

/** Plays a day and taps on all sorts of things in between, as a small child would. */
function clumsy(robot: Robot, seed: number) {
  const roll = dice(seed);
  const eye = watch(robot);
  const { run } = robot;
  let next = 0;
  robot.playDay(() => {
    eye.look();
    if (robot.ms < next) return false;
    next = robot.ms + 300 + roll() * 2500;
    const { trays, tables } = robot.now;
    const pick = Math.floor(roll() * 5);
    if (pick === 0) run.send(robot.ms);
    if (pick === 1) run.tapTray(Math.floor(roll() * trays.length), robot.ms);
    if (pick === 2) run.tapTable(Math.floor(roll() * tables.length), robot.ms);
    if (pick === 3) run.tapCake(robot.ms);
    if (pick === 4) run.tapTray(trays.findIndex((one) => one !== null), robot.ms);
    return false;
  });
  eye.look();
  return eye;
}

const start = (day: number, upgrades: object) => new Robot({ day, evening: false, coins: 0, best: Object.fromEntries(DAYS.filter((one) => one.day < day).map((one) => [one.day, 1])), upgrades, told: day, learned: MENU });

describe('nobody leaves with an open order', () => {
  it.each(DAYS.map(({ day }) => day))('day %i, by hand', (day) => {
    const robot = start(day, parts(day));
    const { wrong, gone } = clumsy(robot, day * 7919);
    expect(wrong).toEqual([]);
    expect(gone.size).toBe(robot.now.totalGuests);
  });

  it.each(DAYS.map(({ day }) => day))('day %i, with every helper and tool', (day) => {
    const robot = start(day, all());
    const { wrong, gone } = clumsy(robot, day * 104729);
    expect(wrong).toEqual([]);
    expect(gone.size).toBe(robot.now.totalGuests);
  });

  it.each([3, 12, 24, 33, 40, 47])('day %i, closed and opened again every few seconds', (day) => {
    let kept = start(day, parts(day)).run.progress;
    let served = 0;
    for (let i = 0; i < 200; i++) {
      const robot = new Robot(JSON.parse(JSON.stringify(kept)));
      const { wrong, look } = watch(robot);
      robot.bus.on('guestDone', ({ id }) => {
        served += 1;
        expect(robot.now.guests.find((guest) => guest.id === id)!.order.every((part) => part.served)).toBe(true);
      });
      const until = robot.ms + 7000;
      robot.playDay(() => (look(), robot.ms > until));
      expect(wrong.filter((line) => /open order|gone|second bowl/.test(line))).toEqual([]);
      if (robot.now.screen !== 'service') break;
      kept = robot.run.progress;
      expect(kept.now).toBeDefined();
    }
    expect(served).toBe(start(day, parts(day)).now.totalGuests);
  });
});

describe('a wrong drink', () => {
  const special = (day: number) => DAYS[day - 1]!.guests.findIndex(({ drink }) => drink !== 'usucha');

  /** Waits until somebody asks for something else than plain matcha, with a finished bowl of plain matcha in hand. */
  function plainFor(drink: DrinkId, upgrades?: object) {
    const plan = DAYS.find(({ guests }) => guests.some((guest) => guest.drink === drink))!;
    // Everybody on this day wants the same, so nothing else can be meant.
    const guests = plan.guests.filter((guest) => guest.drink === drink).map(({ second: _, ...guest }) => guest);
    const days = DAYS.map((one) => (one === plan ? { ...plan, guests } : one));
    const robot = new Robot({ day: plan.day, evening: false, coins: 0, best: {}, upgrades: upgrades ?? parts(plan.day), told: plan.day, learned: MENU }, 0.9, 0.35, days);
    const { run } = robot;
    while (!robot.now.guests.some(({ stage, thinking }) => stage === 'waiting' && !thinking)) robot.wait(0.5);
    // Plain tea, whisked by hand.
    for (let i = 0; i < 400 && robot.now.bowl.phase === 'sift'; i++) {
      run.pressStation('sifter', robot.ms);
      robot.wait(0.1);
    }
    for (let i = 0; i < 400 && robot.now.bowl.phase === 'pour'; i++) {
      if (robot.now.bowl.water === 0) run.press({ x: 0, y: 0 }, robot.ms);
      if (robot.now.bowl.water >= 0.7) run.release(robot.ms);
      robot.wait(0.05);
    }
    run.press({ x: 0.25, y: 0 }, robot.ms);
    const from = robot.ms;
    while (robot.now.bowl.phase === 'whisk' && robot.now.bowl.foam < 0.9) {
      run.move({ x: 0.25 * Math.cos(((robot.ms - from) / 1000) * 6 * Math.PI), y: 0 }, robot.ms);
      robot.wait(1 / 60);
    }
    run.release(robot.ms);
    return robot;
  }

  const drinks = [...new Set(DAYS.flatMap(({ guests }) => guests.map(({ drink }) => drink)))].filter((drink) => drink !== 'usucha');

  it.each(drinks)('%s ordered, plain matcha from the bowl and from a tray: nobody takes it', (drink) => {
    const robot = plainFor(drink);
    const { run } = robot;
    const happy: string[] = [];
    let shakes = 0;
    for (const name of ['guestServed', 'guestDone', 'sent', 'collected', 'spark'] as const) robot.bus.on(name, () => void happy.push(name));
    robot.bus.on('notYet', ({ what }) => void (shakes += Number(what === 'wrong')));
    const { coins, friends } = robot.now;
    const hearts = () => Object.values(friends).reduce((sum, one) => sum + one, 0);
    const before = hearts();
    const guest = robot.now.guests.find(({ stage }) => stage === 'waiting')!;
    run.tapTable(guest.table, robot.ms);
    expect(run.send(robot.ms)).toBe(false);
    expect(shakes).toBe(1);
    // The tea is still there. On the tray it is just as wrong.
    expect(robot.now.bowl.phase).toBe('whisk');
    expect(run.tapTray(0, robot.ms)).toBe(true);
    robot.wait(1);
    expect(robot.now.trays[0]?.item).toBe('usucha');
    run.tapTable(guest.table, robot.ms);
    expect(run.tapTray(0, robot.ms)).toBe(false);
    robot.wait(3);
    expect(happy).toEqual([]);
    expect(robot.now.guests.find(({ id }) => id === guest.id)).toMatchObject({ stage: 'waiting', paws: 0 });
    expect(robot.now.coins).toBe(coins);
    expect(hearts()).toBe(before);
  });

  it('is not given by the helpers either, in ten minutes of nobody touching anything', () => {
    for (const { day } of DAYS.filter(({ day }) => special(day) >= 0 && day % 4 === 0)) {
      const robot = start(day, all());
      const { wrong, look } = watch(robot);
      robot.run.skipStory();
      for (let i = 0; i < 300; i++) {
        robot.wait(2);
        look();
      }
      expect(wrong).toEqual([]);
    }
  });

});
