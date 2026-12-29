import { beforeEach, describe, expect, it } from 'vitest';
import { DAYS, EXTRAS, PARTS } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { DayRun, kindOf, type Progress, spoiled, tapAgain } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { GameEvents, UpgradeId } from '../src/shared/types';
import { GOOD } from './helpers';
import { MENU, Robot } from './robot';

const ALL: UpgradeId[] = PARTS.map(({ id }) => id);
const upTo = (day: number): Progress['upgrades'] => {
  const last = Math.max(...DAYS.filter((plan) => plan.day <= day).map((plan) => (plan.needs ? ALL.indexOf(plan.needs) : -1)));
  return Object.fromEntries(ALL.slice(0, last + 1).map((id) => [id, 1]));
};
const on = (day: number, more: Partial<Progress> = {}): Progress => ({ day, evening: false, coins: 0, best: {}, upgrades: upTo(day), ...more });

/** A day that is already open, and hands to play it step by step. */
class Hand {
  readonly robot: Robot;
  readonly log: { name: keyof GameEvents; payload: unknown }[] = [];
  constructor(kept: Progress = on(1)) {
    this.robot = new Robot({ learned: MENU, ...kept });
    for (const name of ['notYet', 'sent', 'guestServed', 'guestDone', 'collected', 'spark', 'parked', 'pickedUp', 'grill', 'kitten'] as const) {
      this.robot.bus.on(name, (payload) => this.log.push({ name, payload }));
    }
    this.run.skipStory();
  }
  get run() { return this.robot.run; }
  get now() { return this.robot.now; }
  get ms() { return this.robot.ms; }
  count(name: keyof GameEvents) { return this.log.filter((entry) => entry.name === name).length; }
  wait(seconds: number): this { this.robot.wait(seconds); return this; }
  until(ready: () => boolean, most = 60): this {
    for (let i = 0; i < most * 20; i++) {
      if (ready()) return this;
      this.wait(0.05);
    }
    throw new Error('never happened');
  }
  /** Tea with `strokes` seconds of whisking. */
  tea(strokes = 2.8): this {
    this.until(() => this.now.bowl.phase !== 'served');
    while (this.now.bowl.phase === 'sift') { this.run.pressStation('sifter', this.ms); this.wait(0.05); this.run.release(this.ms); }
    if (this.now.bowl.phase === 'pour') { this.run.pressStation('kettle', this.ms); while (this.now.bowl.phase === 'pour' && this.now.bowl.water < TUNING.pour.fillLine) this.wait(1 / 60); this.run.release(this.ms); }
    const start = this.ms;
    this.run.press(GOOD(0), start);
    while (this.ms - start < strokes * 1000) { this.wait(1 / 60); this.run.move(GOOD((this.ms - start) / 1000), this.ms); }
    this.run.release(this.ms);
    return this;
  }
  seated(table = 0): this { return this.until(() => this.now.guests.some((guest) => guest.table === table && guest.stage === 'waiting')); }
}

describe('a guest from the gate to the coins', () => {
  let hand: Hand;
  beforeEach(() => { hand = new Hand(); });

  it('lets everybody walk to a free table, also as soon as the coins of the last guest are taken', () => {
    hand.seated(0).seated(1).until(() => hand.now.guests.some((guest) => guest.stage === 'line'));
    const next = hand.now.guests.find((guest) => guest.place === 0)!.id;
    hand.tea().run.send(hand.ms);
    const table = hand.until(() => hand.now.tables.some(({ state }) => state === 'dirty')).now.tables.findIndex(({ state }) => state === 'dirty');
    hand.wait(3);
    expect(hand.now.guests.find(({ id }) => id === next)!.stage).toBe('line');
    expect(hand.run.tapTable(table, hand.ms)).toBe(true);
    hand.wait(0.5);
    expect(hand.now.guests.find(({ id }) => id === next)).toMatchObject({ stage: 'walking', table });
  });

  it('sends the bowl, Chasen carries it, and the table leaves coins to collect', () => {
    hand.seated().tea();
    expect(hand.run.send(hand.ms)).toBe(true);
    expect(hand.now.guests[0]!.order[0]).toMatchObject({ sent: true, served: false });
    hand.until(() => hand.now.tables[0]!.state === 'dirty');
    const coins = hand.now.coins;
    expect(coins).toBeGreaterThan(0);
    expect(hand.count('guestServed')).toBe(1);
    expect(hand.run.tapTable(0, hand.ms)).toBe(true);
    expect(hand.now.tables[0]).toEqual({ state: 'free', coins: 0 });
    // Coins are safe from the moment the guest is done, not only when they are collected.
    expect(hand.now.coins).toBe(coins);
  });

  it('sends no bowl before the tea is done, and nothing goes into it before', () => {
    const early = new Hand(on(6)).seated().tea(0.6);
    expect(early.now.bowl.foamStage).toBeLessThan(TUNING.serve.done);
    expect(early.run.send(early.ms)).toBe(false);
    expect(early.run.tapTray(0, early.ms)).toBe(false);
    early.run.pressStation('ice', early.ms);
    expect(early.now.bowl.ice).toBe(0);
    early.tea(2.4);
    early.run.pressStation('ice', early.ms);
    expect(early.now.bowl.ice).toBe(1);
    expect(early.run.send(early.ms)).toBe(true);
    early.until(() => early.count('guestDone') === 1);
  });

  it('lets a cold guest stay and pay a little less', () => {
    // A group of friends may be there for all of that time.
    hand.seated().wait(TUNING.day.warmSeconds / TUNING.habits.cooling.patient / TUNING.rush.cooling + 5);
    expect(hand.now.guests.find(({ table }) => table === 0)).toMatchObject({ stage: 'waiting', warmth: 0 });
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.now.coins).toBeGreaterThanOrEqual(TUNING.coins.order);
  });

  it('keeps a finished bowl on a tray when nobody is seated, and sends it later', () => {
    expect(hand.now.guests).toHaveLength(0);
    hand.tea();
    // The first guest has walked up by now, so the empty tray is chosen by hand.
    expect(hand.run.tapTray(0, hand.ms)).toBe(true);
    expect(hand.now.trays[0]).toMatchObject({ item: 'usucha' });
    hand.seated();
    expect(hand.run.tapTray(0, hand.ms)).toBe(true);
    expect(hand.now.trays[0]).toBeNull();
    hand.until(() => hand.count('guestDone') === 1);
  });

  it('answers a tap that does nothing with a wiggle', () => {
    expect(hand.run.tapTable(1, hand.ms)).toBe(false);
    expect(hand.run.tapTray(0, hand.ms)).toBe(false);
    expect(hand.run.send(hand.ms)).toBe(false);
    expect(hand.count('notYet')).toBe(3);
  });
});

describe('drinks, grill and kitten', () => {
  it('keeps a drink that is not the one on the slip, until it is put right', () => {
    const hand = new Hand(on(6)).seated().tea();
    expect(hand.now.guests[0]!.order[0]!.item).toBe('iced');
    expect(hand.run.send(hand.ms)).toBe(false);
    expect(hand.log.at(-1)).toMatchObject({ name: 'notYet', payload: { what: 'wrong', index: 0 } });
    expect(hand.now.bowl.phase).toBe('whisk');
    hand.run.pressStation('ice', hand.ms);
    expect(hand.run.send(hand.ms)).toBe(true);
    hand.until(() => hand.count('guestDone') === 1);
  });

  it('pays more for a drink that was made by hand', () => {
    const hand = new Hand(on(6)).seated().tea();
    hand.run.pressStation('ice', hand.ms);
    hand.run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    const { order, foamTip, pourTip, warmTip, handmade } = TUNING.coins;
    expect(hand.now.coins).toBeGreaterThanOrEqual(order + foamTip[0] + pourTip[0] + warmTip[2] + handmade);
    expect(hand.log.some(({ name, payload }) => name === 'spark' && (payload as GameEvents['spark']).why === 'ice')).toBe(true);
  });

  it('makes strawberry matcha by hand, from the bowl or from a tray', () => {
    const start = (day = 15) => {
      const hand = new Hand(on(day));
      return hand.until(() => {
        const { guests } = hand.now;
        return guests.some(({ stage, order, thinking }) => stage === 'waiting' && !thinking && order[0]?.item === 'strawberry');
      });
    };
    const paid = (kept: boolean, extra?: 'ice' | 'soda' | 'milk') => {
      const hand = start().tea();
      const guest = hand.now.guests.find(({ stage, order }) => stage === 'waiting' && order[0]?.item === 'strawberry')!;
      if (hand.now.target !== guest.table) hand.run.tapTable(guest.table, hand.ms);
      expect(hand.run.pressStation('berry', hand.ms)).toBe(false);
      expect(hand.now.bowl.mix).toMatchObject({ what: 'berry', progress: 0 });
      for (let i = 0; i < TUNING.mix.berry.taps; i++) { hand.run.press({ x: 0, y: 0 }, hand.ms); hand.wait(0.05).run.release(hand.ms); }
      expect(hand.now.bowl).toMatchObject({ berries: TUNING.berries.most, mix: null });
      for (let i = 0; extra && i < (extra === 'soda' ? 1 + TUNING.mix.buttonTaps : 1); i++) hand.run.pressStation(extra, hand.ms);
      if (kept) {
        hand.run.tapTray(0, hand.ms);
        expect(hand.now.trays[0]).toMatchObject({ item: extra === 'soda' ? 'float' : 'strawberry' });
        hand.run.tapTray(0, hand.ms);
      } else hand.run.send(hand.ms);
      return hand.log.some(({ name, payload }) => name === 'spark' && (payload as GameEvents['spark']).why === 'berry');
    };
    expect(paid(false)).toBe(true);
    expect(paid(true)).toBe(true);
    expect(paid(false, 'ice')).toBe(true);
    // Soda is the stronger taste.
    expect(paid(false, 'soda')).toBe(false);
  });

  it('has no use for a station that is not in the kitchen today', () => {
    const hand = new Hand(on(6)).seated().tea();
    expect(hand.now.stations).not.toContain('berry');
    hand.run.pressStation('berry', hand.ms);
    expect(hand.now.bowl.berries).toBe(0);
  });

  it('toasts dango that never burns and waits for whoever ordered it', () => {
    const hand = new Hand(on(3)).seated();
    expect(hand.run.tapCooker('grill', hand.ms)).toBe(true);
    hand.wait(1);
    expect(hand.run.tapCooker('grill', hand.ms)).toBe(false);
    hand.wait(40);
    expect(hand.now.grill).toMatchObject([{ stage: 'golden' }]);
    expect(hand.run.tapCooker('grill', hand.ms)).toBe(true);
    expect(hand.now.guests[0]!.stage).toBe('waiting');
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.count('guestServed')).toBe(2);
  });

  it('serves cake by the slice, and brings a new one when it is gone', () => {
    const hand = new Hand(on(5)).seated();
    expect(hand.run.tapCake(hand.ms)).toBe(true);
    expect(hand.now.cake).toMatchObject({ slices: TUNING.cake.slices[0] - 1 });
    // One guest, one slice.
    expect(hand.run.tapCake(hand.ms)).toBe(false);
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.count('guestServed') === 2);
    const robot = new Robot(on(5), 0.2, 0.2);
    let fresh = 0;
    robot.bus.on('cake', () => (fresh += 1));
    robot.playDay();
    expect(fresh).toBeGreaterThan(0);
  });

  it('keeps a drink that nobody ordered on its tray, until it goes to the plant', () => {
    const hand = new Hand(on(7)).seated().tea();
    hand.run.pressStation('ice', hand.ms);
    hand.run.tapTray(0, hand.ms);
    expect(hand.now.trays[0]).toMatchObject({ item: 'iced' });
    expect(hand.run.tapTray(0, hand.ms)).toBe(false);
    expect(hand.run.pourOut(hand.ms)).toBe(true);
    expect(hand.now.trays[0]).toBeNull();
    expect(hand.now.plant).toBe(1);
  });

  it('pays for a caught kitten, and a missed one takes nothing', () => {
    const hand = new Hand(on(4));
    hand.until(() => hand.now.kitten?.stage === 'sneak');
    const { coins } = hand.now;
    expect(hand.run.tapKitten(hand.ms)).toBe(true);
    expect(hand.now.coins).toBe(coins + TUNING.coins.kitten);
    const missed = new Hand(on(4));
    missed.until(() => missed.now.kitten?.stage === 'run');
    expect(missed.now.coins).toBe(0);
  });

  it('lights lanterns until there is a party', () => {
    const robot = new Robot(on(4), 0.9, 0.2);
    robot.playDay();
    expect(robot.parties).toBeGreaterThan(0);
  });
});

it('stops even a helper’s running kettle under Recipes and resumes from the same level', () => {
  const hand = new Hand(on(55));
  const { run, now } = hand;
  hand.until(() => now.bowl.phase === 'pour' && now.bowl.water > 0);
  expect(run.openRecipes(hand.ms)).toBe(true);
  const { water } = now.bowl;
  hand.wait(6);
  expect(now.bowl.water).toBe(water);
  run.closeRecipe();
  hand.wait(0.05);
  expect(now.bowl.water).toBeGreaterThan(water);
});

it('restores the automatic honey lemon target on day 55 during the lemon step', () => {
  const hand = new Hand(on(55));
  const { robot, now } = hand;
  robot.playDay(() => now.bowl.honey && now.bowl.mix?.what === 'lemon' && now.bowl.mix.progress > 0);
  const saved = JSON.parse(JSON.stringify(robot.run.progress));
  expect(saved.now.numbers.chosen).toBe(-1);
  expect(saved.now.target).toBe(now.target);
  expect(saved.now.target).toBeGreaterThanOrEqual(0);
  const back = new Hand(saved);
  expect(back.run.resumed).toBe(true);
  back.wait(0.1);
  expect(back.now.bowl.mix).toMatchObject({ what: 'lemon', progress: now.bowl.mix!.progress });
  expect(back.now.target).toBe(now.target);
  const guest = saved.now.guests.find((g: { table: number }) => g.table === now.target);
  expect(guest.order[0].item).toBe('honeylemon');
  guest.order[0].sent = true;
  expect(new Hand(saved).now.target).not.toBe(now.target);
});

describe('the little tea plant', () => {
  it('has nothing to take while there is no water in the bowl', () => {
    const hand = new Hand().seated();
    expect(hand.run.pourOut(hand.ms)).toBe(false);
    expect(hand.log.at(-1)).toEqual({ name: 'notYet', payload: { what: 'out' } });
  });

  it('disarms a good bowl across Recipes, a pause or a change of ingredient', () => {
    const hand = new Hand(on(6)).seated().tea();
    const { run } = hand;
    expect(run.pourOut(hand.ms)).toBe(false);
    expect(tapAgain(hand.now)).toBe(true);
    expect(run.openRecipes(hand.ms)).toBe(true);
    expect(tapAgain(hand.now)).toBe(false);
    hand.wait(6);
    run.closeRecipe();
    expect(run.pourOut(hand.ms)).toBe(false);
    run.pause(hand.ms);
    run.resumePlay();
    expect(run.pourOut(hand.ms)).toBe(false);
    run.pressStation('ice', hand.ms);
    expect(tapAgain(hand.now)).toBe(false);
    expect(run.pourOut(hand.ms)).toBe(false);
    expect(hand.now.plant).toBe(0);
    expect(run.pourOut(hand.ms)).toBe(true);
  });

  it('takes the second tap also while Soba goes on whisking', () => {
    const { run } = new Hand();
    const hand = new Hand({ ...run.progress, evening: false, day: 1, upgrades: { ...run.progress.upgrades, soba: 1, sobaSkill: 2 } }).seated().tea(0.1);
    hand.until(() => hand.now.bowl.phase === 'whisk' && hand.now.bowl.foam > 0.1);
    expect(hand.run.pourOut(hand.ms)).toBe(false);
    const { foam } = hand.now.bowl;
    hand.wait(0.2);
    expect(hand.now.bowl.foam).toBeGreaterThan(foam);
    expect(hand.run.pourOut(hand.ms)).toBe(true);
  });

  it('asks once more before a good bowl goes, and only for a moment', () => {
    const hand = new Hand().seated().tea();
    expect(hand.run.pourOut(hand.ms)).toBe(false);
    expect(hand.log.at(-1)).toMatchObject({ name: 'notYet', payload: { what: 'out', index: 1 } });
    expect(tapAgain(hand.now)).toBe(true);
    hand.wait(TUNING.plant.sure + 0.1);
    expect(tapAgain(hand.now)).toBe(false);
    expect(hand.run.pourOut(hand.ms)).toBe(false);
    hand.wait(0.3);
    const { coins } = hand.now;
    expect(hand.run.pourOut(hand.ms)).toBe(true);
    expect(hand.now).toMatchObject({ plant: 1, coins, bowl: { phase: 'sift', water: 0, foam: 0 } });
    expect(hand.now.guests[0]!.stage).toBe('waiting');
  });

  it('lets a wrong taste be put right as long as a stronger one was asked for', () => {
    const hand = new Hand(on(6)).seated().tea();
    expect(spoiled(hand.now)).toBe(false);
    hand.run.pressStation('milk', hand.ms);
    hand.run.press({ x: 0, y: 0 }, hand.ms); hand.wait(3).run.release(hand.ms);
    expect(kindOf(hand.now.bowl)).toBe('latte');
    // Ice makes an iced matcha of it, so it is not lost yet.
    expect(spoiled(hand.now)).toBe(false);
    hand.run.pressStation('ice', hand.ms);
    expect(hand.run.send(hand.ms)).toBe(true);
  });

  it('keeps a tray that somebody will ask for', () => {
    const plain = new Hand(on(2)).seated().tea();
    plain.run.tapTray(0, plain.ms);
    expect(plain.now.trays[0]).not.toBeNull();
    // Everybody drinks that here, so the tray is safe and the bowl asks twice.
    plain.tea();
    expect(plain.run.pourOut(plain.ms)).toBe(false);
    expect(plain.now.trays[0]).not.toBeNull();
  });

  it('never seats a stranger between the twins', () => {
    for (const plan of DAYS) for (const tables of [1, 2]) {
      const run = new Robot(on(plan.day, { upgrades: { ...upTo(plan.day), tables } })).run as unknown as { visitors: { guest: string }[] };
      const names = run.visitors.map(({ guest }) => guest);
      if (plan.guests.some(({ guest }, i) => guest === 'kuri' && plan.guests[i + 1]?.guest === 'goma')) expect(names[names.indexOf('kuri') + 1], `day ${plan.day}`).toBe('goma');
    }
  });

  it('remembers how much it has had', () => {
    const { run } = new Robot(on(3, { plant: 7 }));
    expect(run.snapshot.plant).toBe(7);
    expect(run.progress.plant).toBe(7);
  });
});

describe('the evening shop and the road', () => {
  it('fits parts in order only', () => {
    const { run, now } = new Robot(on(1, { evening: true, coins: 20000, best: Object.fromEntries(DAYS.map(({ day }) => [day, 1])) }));
    expect(now.screen).toBe('dayEnd');
    expect(run.buy('grill')).toBe(false);
    for (const id of ALL) expect(run.buy(id), `${id}, ${now.coins} coins`).toBe(true);
    expect(now.nextPart).toBeNull();
  });

  it('never lets an extra eat the coins that tomorrow needs', () => {
    const { run, now } = new Robot(on(1, { evening: true, coins: 60, best: { 1: 1 } }));
    for (const { id } of EXTRAS) expect(run.canBuy(id), id).toBe(false);
    expect(run.openNext()).toBe(true);
    expect(now).toMatchObject({ day: 2, coins: 60 - TUNING.upgrades.tyres.costs[0], upgrades: { tyres: 1 } });
  });

  it('keeps the road closed without the coins', () => {
    const { run, now } = new Robot(on(1, { evening: true, coins: 10, best: { 1: 1 } }));
    expect(now.nextDay).toBe(false);
    expect(run.openNext()).toBe(false);
  });

  it('can visit days that were played, and only those', () => {
    const { run, now } = new Robot(on(3, { evening: true, best: { 1: 2, 2: 1, 3: 1 } }));
    expect(run.visit(4)).toBe(false);
    expect(run.visit(1)).toBe(true);
    expect(now).toMatchObject({ day: 1, screen: 'story', best: 2 });
  });
});

describe('saving', () => {
  it('comes back to the same evening', () => {
    const robot = new Robot();
    robot.playDay();
    const kept = robot.run.progress;
    const back = new DayRun(new EventBus<GameEvents>(), DAYS, JSON.parse(JSON.stringify(kept)) as Progress);
    expect(back.progress).toEqual(kept);
    expect(back.snapshot.screen).toBe('dayEnd');
  });

  it('goes on in the middle of a day, exactly where it was left', () => {
    const hand = new Hand(on(12, { coins: 50, upgrades: { ...upTo(12), tables: 1, grillUp: 1, kitty: 1 } }));
    const { robot } = hand;
    // At any moment of the day, a reload changes nothing.
    let checks = 0;
    const same = () => {
      const kept = JSON.parse(JSON.stringify(robot.run.progress)) as Progress;
      const back = new DayRun(new EventBus<GameEvents>(), DAYS, kept);
      expect(back.resumed).toBe(true);
      const withoutBowl = (one: Progress) => ({ ...one, now: { ...one.now, bowl: null } });
      expect(withoutBowl(back.progress)).toEqual(withoutBowl(kept));
      const { bowl, ...rest } = robot.now;
      const { bowl: other, ...others } = back.snapshot;
      if (bowl.phase !== 'served') expect(other).toMatchObject({ phase: bowl.phase, powder: bowl.powder, water: bowl.water, foam: bowl.foam, milk: bowl.milk, ice: bowl.ice });
      // The paw button and the way to the next day are worked out again with the next frame.
      const later = { target: 0, nextDay: false };
      expect({ ...others, ...later }).toEqual({ ...(JSON.parse(JSON.stringify(rest)) as object), ...later });
      checks += 1;
    };
    robot.bus.on('sent', same);
    robot.bus.on('guestDone', same);
    robot.bus.on('stroke', ({ quality }) => quality === 'good' && checks < 40 && same());
    robot.playDay();
    expect(checks).toBeGreaterThan(30);
  });

  it('can be played to the end after a reload in the middle', () => {
    const first = new Robot(on(9, { learned: MENU }));
    first.playDay(() => first.now.served === 3);
    const { earned, served } = first.now;
    const robot = new Robot(first.run.progress);
    expect(robot.now).toMatchObject({ screen: 'service', day: 9, earned, served, coins: earned });
    robot.playDay();
    expect(robot.now).toMatchObject({ screen: 'dayEnd', served: DAYS[8]!.guests.length });
    expect(robot.now.earned).toBeGreaterThan(earned);
  });

  it('starts only the day over when its middle cannot be read', () => {
    const { progress } = new Hand(on(9)).seated().run;
    const broken = [{ ...progress.now, plan: 'other' }, { ...progress.now, tables: [] }, { ...progress.now, guests: 7 }, { ...progress.now, numbers: {} }, 5, 'x', {}];
    for (const now of broken) {
      const { snapshot, resumed } = new DayRun(new EventBus<GameEvents>(), DAYS, { ...progress, coins: 33, now } as unknown as Progress);
      expect(resumed).toBe(false);
      expect(snapshot).toMatchObject({ day: 9, screen: 'service', served: 0, earned: 0, coins: 33, guests: [] });
    }
  });

  it('goes on at the same line of the story', () => {
    const run = new DayRun(new EventBus<GameEvents>(), DAYS);
    for (let i = 0; i < 6; i++) run.tellMore();
    expect(new DayRun(new EventBus<GameEvents>(), DAYS, run.progress).snapshot).toMatchObject({ screen: 'story', storyLine: 6 });
    const far = new DayRun(new EventBus<GameEvents>(), DAYS, { ...run.progress, line: 999 });
    far.tellMore();
    expect(far.snapshot.screen).toBe('service');
  });

  it('starts the road over when a part is missing', () => {
    const { snapshot } = new DayRun(new EventBus<GameEvents>(), DAYS, { day: 10, evening: false, coins: 7, best: {}, upgrades: { tyres: 1 } });
    expect(snapshot).toMatchObject({ day: 1, coins: 7 });
  });

  it('keeps a day closed until all its parts are back, also from the road map', () => {
    const kept = { day: 5, evening: true, coins: 74, best: { 1: 1, 5: 3 }, tonight: { earned: 144, seals: 3, have: 5 }, upgrades: { tyres: 1, grill: 1, soba: 1 } };
    const run = new DayRun(new EventBus<GameEvents>(), DAYS, kept);
    expect(run.snapshot).toMatchObject({ day: 1, coins: 74, earned: 0, screen: 'service' });
    expect([run.canVisit(1), run.canVisit(5)]).toEqual([true, false]);
  });

  it('opens days that a longer road has put behind the player, and knows nobody from there yet', () => {
    const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
    const run = new DayRun(new EventBus<GameEvents>(), DAYS, { day: 27, evening: true, coins: 5, best: { 18: 1, 27: 2 }, told: 27, friends: { kasa: 2 }, upgrades });
    expect([19, 25, 28].map((day) => run.canVisit(day))).toEqual([true, true, false]);
    expect(run.snapshot.friends).toEqual({ kasa: 2 });
    expect(run.visit(19)).toBe(true);
    expect(run.snapshot).toMatchObject({ day: 19, screen: 'story' });
  });

  it('survives nonsense', () => {
    const odd = { day: 'x', evening: 1, coins: -4, best: null, upgrades: { grill: 99, soba: Number.NaN } } as unknown as Progress;
    const { snapshot } = new DayRun(new EventBus<GameEvents>(), DAYS, odd);
    expect(snapshot).toMatchObject({ day: 1, coins: 0, upgrades: { grill: 1, soba: 0 } });
  });
});

function playedOnce(foam: number, pause: number): Robot {
  const robot = new Robot(undefined, foam, pause);
  robot.playDay();
  return robot;
}

describe('the whole road', () => {
  // Quick, normal and very slow hands. Nobody gets stuck, and every part is affordable on its evening.
  it.each([['quick', 0.9, 0.25], ['normal', 0.55, 0.5], ['slow', 0.05, 1.2]] as const)('can be finished by a %s player', (_, foam, pause) => {
    const robot = new Robot(undefined, foam, pause);
    for (const { day, guests } of DAYS) {
      expect(robot.now.day).toBe(day);
      robot.playDay();
      expect(robot.now.served).toBe(guests.length);
      expect(robot.now.stars).toBeGreaterThan(0);
      const part = robot.now.nextPart;
      if (part) robot.run.buy(part);
      if (day < DAYS.length) expect(robot.run.openNext(), `after day ${day}`).toBe(true);
    }
  });
});

describe('lessons', () => {
  it('shows every new thing once, and time stands still meanwhile', () => {
    const { run, now, robot } = (() => { const one = new Robot(on(6, { learned: ['usucha', 'dango', 'latte'] })); one.run.skipStory(); return { run: one.run, now: one.now, robot: one }; })();
    const menu = [now.recipe?.item];
    robot.wait(20);
    expect(now.guests).toHaveLength(0);
    expect(run.send(robot.ms)).toBe(false);
    run.closeRecipe();
    menu.push(now.recipe?.item);
    expect(now.recipe).toMatchObject({ fresh: true });
    // Closed too early: only what was read counts as learned.
    expect(run.progress.learned).toEqual(expect.arrayContaining(['usucha', 'dango', 'latte', menu[0]]));
    expect(run.progress.learned).not.toContain(menu[1]);
    while (now.recipe) { run.closeRecipe(); if (now.recipe) menu.push(now.recipe.item); }
    expect([...menu].sort()).toEqual(['cake', 'iced']);
    robot.wait(5);
    expect(now.guests.length).toBeGreaterThan(0);
    expect(new Robot(run.progress).now.recipe).toBeNull();
  });

  it('keeps the tea of somebody who ordered something new warm until it was made once', () => {
    const robot = new Robot(on(6, { learned: MENU.filter((item) => item !== 'iced') }));
    robot.run.skipStory();
    robot.run.closeRecipe();
    robot.wait(25);
    const first = robot.now.guests.find(({ table }) => table === 0)!;
    expect(first.order[0]!.item).toBe('iced');
    expect(first.warmth).toBe(1);
    expect(robot.now.practice).toEqual(['iced']);
    robot.playDay();
    expect(robot.now.practice).toEqual([]);
  });

  it('opens the book of recipes at any time', () => {
    const hand = new Hand(on(9)).seated();
    expect(hand.run.openRecipes(hand.ms)).toBe(true);
    const { item } = hand.now.recipe!;
    expect(hand.now.guests[0]!.order.map((part) => part.item)).toContain(item);
    hand.run.turnRecipe(1);
    expect(hand.now.recipe!.item).not.toBe(item);
    hand.run.turnRecipe(-1);
    expect(hand.now.recipe!.item).toBe(item);
    hand.run.closeRecipe();
    expect(hand.now.recipe).toBeNull();
  });
});

describe('improvements', () => {
  const better = (day: number, upgrades: Progress['upgrades']) => new Hand(on(day, { upgrades: { ...upTo(day), ...upgrades } }));

  it('puts more on the grill, step by step, and it never starts by itself', () => {
    const two = better(3, { grillUp: 2 });
    expect([two.run.tapCooker('grill', two.ms), two.run.tapCooker('grill', two.ms), two.run.tapCooker('grill', two.ms)]).toEqual([true, true, false]);
    expect(better(3, { grillUp: 1 }).now.grill).toHaveLength(1);
    const best = better(3, { grillUp: 5 }).wait(8);
    expect(best.now.grill!.map(({ stage }) => stage)).toEqual(['empty', 'empty', 'empty']);
  });

  it('bakes taiyaki in an iron of its own', () => {
    const hand = better(10, {});
    hand.until(() => hand.now.guests.some(({ stage, order }) => stage === 'waiting' && order.some(({ item }) => item === 'taiyaki')));
    expect(hand.run.tapCooker('iron', hand.ms)).toBe(true);
    hand.wait(5);
    expect(hand.run.tapCooker('iron', hand.ms)).toBe(true);
    expect(hand.log.find(({ name }) => name === 'sent')!.payload).toMatchObject({ parcel: { item: 'taiyaki' }, from: 'iron' });
  });

  it('brings more tables and more guests', () => {
    const hand = better(9, { tables: 2 });
    expect(hand.now.tables).toHaveLength(5);
    expect(hand.now.totalGuests).toBeGreaterThan(DAYS[8]!.guests.length);
    hand.robot.playDay();
    expect(hand.now.served).toBe(hand.now.totalGuests);
  });

  it('lets the hired kitten bring the coins', () => {
    const hand = better(4, { kitty: 1 }).seated().tea();
    hand.run.pressStation('milk', hand.ms);
    hand.run.press({ x: 0, y: 0 }, hand.ms); hand.wait(3).run.release(hand.ms);
    expect(hand.run.send(hand.ms)).toBe(true);
    hand.until(() => hand.now.helper !== null).until(() => hand.count('collected') === 1);
    expect(hand.now.tables[0]!.state).not.toBe('dirty');
    expect(hand.now.kitten).toBeNull();
  });

  it('lets Soba whisk until the tea is done, and leaves the silky part to the player', () => {
    const hand = better(8, { sobaSkill: 2 }).wait(20);
    expect(hand.now.bowl.foamStage).toBe(TUNING.serve.done);
    const { foam } = hand.now.bowl;
    hand.wait(10);
    expect(hand.now.bowl.foam).toBe(foam);
  });

  it('lets Sumi add what the guest ordered', () => {
    for (const day of [6, 7, 15, 18]) {
      const hand = better(day, { soba: 1, sumi: 1, sobaSkill: 3, sumiSkill: 3 });
      hand.until(() => hand.now.target >= 0 && hand.now.bowl.foamStage >= 2 && hand.now.guests.find(({ table }) => table === hand.now.target)!.order[0]!.item !== 'usucha').wait(3);
      const wanted = hand.now.guests.find(({ table }) => table === hand.now.target)!.order[0]!.item;
      expect(kindOf(hand.now.bowl), `day ${day}`).toBe(wanted);
    }
  });

  it('never stops a kettle by itself, but a better one gives more time and a wider mark', () => {
    const { fillLine } = TUNING.pour;
    const seconds = [0, 1, 2, 3].map((kettle) => {
      const hand = better(2, { kettle });
      while (hand.now.bowl.phase === 'sift') { hand.run.pressStation('sifter', hand.ms); hand.wait(0.05).run.release(hand.ms); }
      hand.run.pressStation('kettle', hand.ms);
      const inside = () => Math.abs(hand.now.bowl.water - fillLine) <= hand.now.bowl.band;
      hand.until(inside);
      const start = hand.ms;
      while (inside()) hand.wait(1 / 60);
      const time = (hand.ms - start) / 1000;
      hand.wait(4);
      expect(hand.now.bowl.water).toBe(1);
      return time;
    });
    expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
    expect(seconds[0]).toBeGreaterThan(0.12);
    expect(seconds[0]).toBeLessThan(0.6);
    expect(seconds[3]).toBeLessThan(1.6);
  });

  it('has a price and a strength for every level, each dearer than the one before', () => {
    for (const { id, effects, with: part } of EXTRAS) {
      const { costs, power } = TUNING.upgrades[id];
      expect(effects, id).toHaveLength(costs.length);
      expect(power, id).toHaveLength(costs.length + 1);
      expect([...costs].sort((a, b) => a - b), id).toEqual([...costs]);
      if (part) expect(ALL).toContain(part);
    }
  });
});

describe('money', () => {
  it('lets everybody buy the first part and one upgrade after the first day', () => {
    for (const [foam, pause] of [[0.9, 0.25], [0.55, 0.5], [0.05, 1.2]] as const) {
      for (const { id } of EXTRAS.filter(({ from }) => from === 1)) {
        const { run, now } = playedOnce(foam, pause);
        expect(run.buy(id), `${id} with ${now.coins} coins`).toBe(true);
        expect(run.buy('tyres')).toBe(true);
      }
    }
  });

  it('never locks the road for a slow player who spends every spare coin', () => {
    const robot = new Robot(undefined, 0.3, 0.9);
    for (const { day } of DAYS) {
      robot.playDay();
      if (robot.now.nextPart) robot.run.buy(robot.now.nextPart);
      for (const { id } of EXTRAS) robot.run.buy(id);
      if (day < DAYS.length) expect(robot.run.openNext(), `after day ${day}, ${robot.now.coins} coins`).toBe(true);
    }
  });
});

describe('two different bowls for one guest', () => {
  const both = (): Hand => {
    const hand = new Hand(on(36, { learned: [...MENU, 'hojicha'] }));
    return hand.until(() => hand.now.guests.some(({ guest, stage, thinking }) => guest === 'fuku' && stage === 'waiting' && !thinking));
  };
  const fuku = (hand: Hand) => hand.now.guests.find(({ guest }) => guest === 'fuku')!;

  it.each(['bowl', 'tray'] as const)('ticks off what was made, also when the second one goes out first, from the %s', (from) => {
    const hand = both();
    hand.run.pressStation('roast', hand.ms);
    hand.tea().run.pressStation('milk', hand.ms);
    hand.run.press({ x: 0, y: 0 }, hand.ms);
    hand.wait(1).run.release(hand.ms);
    expect(kindOf(hand.now.bowl)).toBe('hojicha');
    if (from === 'tray') { hand.run.tapTray(0, hand.ms); hand.wait(1); hand.run.tapTray(0, hand.ms); } else hand.run.send(hand.ms);
    expect(fuku(hand).order.map(({ item, sent }) => [item, sent])).toEqual([['usucha', false], ['hojicha', true]]);
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.now.served === 1);
    expect(hand.now.served).toBe(1);
  });

  it('lets her come back with both bowls when there are more tables', () => {
    const robot = new Robot({ ...on(36), learned: MENU, upgrades: { ...upTo(36), tables: 2 } }, 0.6, 0.1);
    const orders = new Map<number, number>();
    robot.playDay(() => {
      for (const { id, guest, order } of robot.now.guests) if (guest === 'fuku') orders.set(id, order.length);
      return false;
    });
    expect(orders.size).toBeGreaterThan(1);
    expect([...orders.values()].every((bowls) => bowls === 2)).toBe(true);
  });
});
