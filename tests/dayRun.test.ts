import { beforeEach, describe, expect, it } from 'vitest';
import { DAYS, EXTRAS, PARTS } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { DayRun, type Progress } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { GameEvents, UpgradeId } from '../src/shared/types';
import { GOOD } from './helpers';
import { Robot } from './robot';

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
  constructor(kept?: Progress) {
    this.robot = new Robot(kept);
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
  tea(strokes = 0.4): this {
    this.until(() => this.now.bowl.phase !== 'served');
    if (this.now.bowl.phase === 'sift') { this.run.pressStation('sifter', this.ms); this.wait(0.05); this.run.release(this.ms); }
    if (this.now.bowl.phase === 'pour') { this.run.pressStation('kettle', this.ms); this.wait(1); this.run.release(this.ms); }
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

  it('lets the first guest find the way, and the player seats the next', () => {
    hand.seated(0).until(() => hand.now.guests.some((guest) => guest.stage === 'line'));
    expect(hand.run.tapTable(1, hand.ms)).toBe(true);
    hand.seated(1);
    expect(hand.now.tables.map(({ state }) => state)).toEqual(['taken', 'taken']);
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

  it('serves from the first stroke on, but not before', () => {
    hand.seated();
    expect(hand.run.send(hand.ms)).toBe(false);
    hand.tea(0.05);
    expect(hand.run.send(hand.ms)).toBe(true);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.now.coins).toBeGreaterThan(0);
  });

  it('lets a cold guest stay and pay a little less', () => {
    hand.seated().wait(TUNING.day.warmSeconds / TUNING.habits.cooling.patient + 5);
    expect(hand.now.guests.find(({ table }) => table === 0)).toMatchObject({ stage: 'waiting', warmth: 0 });
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.now.coins).toBeGreaterThanOrEqual(TUNING.coins.order);
  });

  it('keeps a finished bowl on a tray when nobody is seated, and sends it later', () => {
    expect(hand.now.guests).toHaveLength(0);
    hand.run.pressStation('sifter', hand.ms);
    hand.wait(0.05).run.release(hand.ms);
    hand.run.pressStation('kettle', hand.ms);
    hand.wait(1).run.release(hand.ms);
    hand.run.press(GOOD(0), hand.ms);
    hand.run.release(hand.ms);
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
    expect(hand.count('notYet')).toBe(2);
  });
});

describe('drinks, grill and kitten', () => {
  it('serves the drink that was ordered, and adding it by hand pays more', () => {
    const paid = (byHand: boolean) => {
      const hand = new Hand(on(6)).seated().tea();
      expect(hand.now.guests[0]!.order[0]!.item).toBe('iced');
      if (byHand) hand.run.pressStation('ice', hand.ms);
      hand.run.send(hand.ms);
      hand.until(() => hand.count('guestDone') === 1);
      expect(hand.log.find(({ name }) => name === 'sent')!.payload).toMatchObject({ parcel: { item: 'iced' } });
      return hand.now.coins;
    };
    expect(paid(true) - paid(false)).toBe(TUNING.coins.handmade);
  });

  it('makes strawberry matcha by hand, from the bowl or from a tray', () => {
    const start = (day = 15) => {
      const hand = new Hand(on(day));
      return hand.until(() => {
        const { tables, guests } = hand.now;
        const free = tables.findIndex(({ state }) => state === 'free');
        if (free >= 0 && guests.some(({ stage }) => stage === 'line')) hand.run.tapTable(free, hand.ms);
        return guests.some(({ stage, order, thinking }) => stage === 'waiting' && !thinking && order[0]?.item === 'strawberry');
      });
    };
    const paid = (kept: boolean, extra?: 'ice' | 'soda' | 'milk') => {
      const hand = start().tea();
      const guest = hand.now.guests.find(({ stage, order }) => stage === 'waiting' && order[0]?.item === 'strawberry')!;
      if (hand.now.target !== guest.table) hand.run.tapTable(guest.table, hand.ms);
      expect(hand.run.pressStation('berry', hand.ms)).toBe(false);
      expect(hand.now.bowl.berries).toBe(1);
      if (extra) hand.run.pressStation(extra, hand.ms);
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
    expect(hand.run.tapGrill(hand.ms)).toBe(true);
    hand.wait(1);
    expect(hand.run.tapGrill(hand.ms)).toBe(false);
    hand.wait(40);
    expect(hand.now.grill).toMatchObject({ stage: 'golden' });
    expect(hand.run.tapGrill(hand.ms)).toBe(true);
    expect(hand.now.guests[0]!.stage).toBe('waiting');
    hand.tea().run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.count('guestServed')).toBe(2);
  });

  it('serves cake by the slice, and brings a new one when it is gone', () => {
    const hand = new Hand(on(5)).seated();
    expect(hand.run.tapCake(hand.ms)).toBe(true);
    expect(hand.now.cake).toMatchObject({ slices: TUNING.cake.slices - 1 });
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

  it('gives a drink that nobody ordered to somebody, so no tray stays full', () => {
    const hand = new Hand(on(7)).seated().tea();
    hand.run.pressStation('ice', hand.ms);
    hand.run.tapTray(0, hand.ms);
    expect(hand.now.trays[0]).toMatchObject({ item: 'iced' });
    expect(hand.run.tapTray(0, hand.ms)).toBe(true);
    expect(hand.now.trays[0]).toBeNull();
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

describe('the evening shop and the road', () => {
  it('fits parts in order only', () => {
    const { run, now } = new Robot({ ...on(1, { evening: true, coins: 5000, best: { 1: 1 } }) });
    expect(now.screen).toBe('dayEnd');
    expect(run.buy('grill')).toBe(false);
    for (const id of ALL) expect(run.buy(id), id).toBe(true);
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

  it('counts the coins of a day only once it is over', () => {
    const hand = new Hand().seated().tea();
    hand.run.send(hand.ms);
    hand.until(() => hand.count('guestDone') === 1);
    expect(hand.now.coins).toBeGreaterThan(0);
    expect(hand.run.progress).toMatchObject({ day: 1, evening: false, coins: 0 });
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
      expect(robot.now.seals).toBeGreaterThan(0);
      const part = robot.now.nextPart;
      if (part) robot.run.buy(part);
      if (day < DAYS.length) expect(robot.run.openNext(), `after day ${day}`).toBe(true);
    }
  });
});

describe('money', () => {
  it('lets everybody buy the first part and one upgrade after the first day', () => {
    for (const [foam, pause] of [[0.9, 0.25], [0.55, 0.5], [0.05, 1.2]] as const) {
      for (const { id } of EXTRAS) {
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
