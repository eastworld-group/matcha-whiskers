import { beforeEach, describe, expect, it } from 'vitest';
import { DAY_1, type DayPlan } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { DayRun, type Progress } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';
import { GOOD } from './helpers';

const MIDDLE = { x: 0, y: 0 };

class Host {
  readonly bus = new EventBus<GameEvents>();
  readonly day: DayRun;
  readonly log: { name: keyof GameEvents; payload: unknown }[] = [];
  ms = 1000;

  constructor(plan: DayPlan = DAY_1, kept?: Progress) {
    const names: (keyof GameEvents)[] = [
      'screen', 'storyLine', 'guestArrived', 'served', 'guestServed', 'guestLeft', 'notYet', 'setAside', 'upgraded', 'replay', 'pourEnd',
    ];
    for (const name of names) this.bus.on(name, (payload) => this.log.push({ name, payload }));
    this.day = new DayRun(this.bus, plan, kept);
    this.day.step(this.ms);
  }

  get now() {
    return this.day.snapshot;
  }

  seen(name: keyof GameEvents) {
    return this.log.filter((entry) => entry.name === name).map((entry) => entry.payload);
  }

  wait(seconds: number): this {
    const end = this.ms + seconds * 1000;
    while (this.ms < end - 1e-6) {
      this.ms = Math.min(end, this.ms + 1000 / 60);
      this.day.step(this.ms);
    }
    return this;
  }

  until(done: () => boolean, limit = 60): this {
    const end = this.ms + limit * 1000;
    while (!done()) {
      if (this.ms > end) throw new Error('waited too long');
      this.wait(0.05);
    }
    return this;
  }

  /** Sift and pour with the station buttons, as a player does. */
  prepare(): this {
    this.until(() => this.now.bowl.phase === 'sift');
    for (let i = 0; i < TUNING.sift.taps; i++) {
      expect(this.day.pressStation('sifter', this.ms)).toBe(true);
      this.wait(0.1);
      this.day.release(this.ms);
    }
    expect(this.day.pressStation('kettle', this.ms)).toBe(true);
    this.wait(TUNING.pour.secondsToFull * TUNING.pour.fillLine);
    this.day.release(this.ms);
    return this;
  }

  whisk(seconds: number): this {
    const start = this.ms;
    this.day.press(GOOD(0), this.ms);
    for (let i = 1; i <= seconds * 60; i++) {
      this.ms = start + (i * 1000) / 60;
      this.day.move(GOOD(i / 60), this.ms);
      this.day.step(this.ms);
    }
    this.day.release(this.ms);
    return this;
  }

  guestReady(): this {
    return this.until(() => this.now.guests.some((guest) => guest.stage === 'waiting'));
  }

  serveAll(whiskSeconds: number): this {
    for (let i = 0; i < this.now.totalGuests; i++) {
      this.prepare().whisk(whiskSeconds).guestReady();
      const { seat } = this.now.guests.find((guest) => guest.stage === 'waiting')!;
      expect(this.day.serve(seat, this.ms)).toBe(true);
    }
    return this.until(() => this.now.screen === 'dayEnd');
  }
}

describe('a day', () => {
  let host: Host;
  beforeEach(() => {
    host = new Host();
  });

  it('tells the story one line at a time, then opens', () => {
    expect(host.now.screen).toBe('story');
    host.wait(30);
    expect(host.now.guests).toHaveLength(0);
    for (let line = 1; line < DAY_1.story.length; line++) {
      host.day.tellMore();
      expect(host.now).toMatchObject({ screen: 'story', storyLine: line });
    }
    host.day.tellMore();
    expect(host.now.screen).toBe('service');
    host.day.tellMore();
    expect(host.seen('screen')).toHaveLength(1);
  });

  it('does not let the player work during the story', () => {
    expect(host.day.pressStation('sifter', host.ms)).toBe(false);
    host.day.press(MIDDLE, host.ms);
    expect(host.now.bowl.powder).toBe(0);
  });

  it('brings every guest in order, one per seat, and then ends', () => {
    host.day.skipStory();
    host.serveAll(6);
    expect(host.seen('guestArrived')).toEqual(DAY_1.guests.map(({ guest }) => expect.objectContaining({ guest })));
    expect(host.now).toMatchObject({ served: DAY_1.guests.length, dayPaws: 3, screen: 'dayEnd' });
    expect(host.now.guests).toHaveLength(0);
  });

  it('waits for the guest, wiggling instead of serving nobody', () => {
    host.day.skipStory();
    host.wait(TUNING.day.firstGuest + 0.1);
    expect(host.now.guests[0]?.stage).toBe('arriving');
    expect(host.day.serve(0, host.ms)).toBe(false);
    host.guestReady();
    expect(host.day.serve(0, host.ms)).toBe(false);
    expect(host.seen('notYet')).toEqual([{ what: 'guest' }, { what: 'guest' }]);
    expect(host.now.coins).toBe(0);
  });

  it('serves any bowl once whisking can start, even flat tea', () => {
    host.day.skipStory();
    host.prepare().guestReady();
    expect(host.day.serve(0, host.ms)).toBe(true);
    expect(host.now.guests[0]).toMatchObject({ stage: 'enjoying', paws: 1 });
    expect(host.day.serve(0, host.ms)).toBe(false);
    expect(host.now.served).toBe(1);
  });

  it('gives a clean bowl soon after serving, while the guest still drinks', () => {
    host.day.skipStory();
    host.prepare().guestReady();
    host.day.serve(0, host.ms);
    expect(host.day.pressStation('sifter', host.ms)).toBe(false);
    host.wait(TUNING.serve.clearSeconds + 0.05);
    expect(host.now.bowl.phase).toBe('sift');
    expect(host.now.guests[0]?.stage).toBe('enjoying');
  });

  it('only wiggles for the wrong station', () => {
    host.day.skipStory();
    expect(host.day.pressStation('kettle', host.ms)).toBe(false);
    expect(host.seen('notYet')).toEqual([{ what: 'station' }]);
    expect(host.now.bowl.water).toBe(0);
  });
});

describe('patience and coins', () => {
  it('pays more for better foam', () => {
    const coins = [0, 4, 6.5].map((seconds) => {
      const host = new Host();
      host.day.skipStory();
      host.prepare();
      if (seconds) host.whisk(seconds);
      host.guestReady();
      host.day.serve(0, host.ms);
      return host.now.coins;
    });
    expect(coins[1]).toBeGreaterThan(coins[0]!);
    expect(coins[2]).toBeGreaterThan(coins[1]!);
  });

  it('never sends a guest away, and still pays the full price after a long wait', () => {
    const host = new Host();
    host.day.skipStory();
    host.wait(400);
    expect(host.now.guests[0]).toMatchObject({ stage: 'waiting', warmth: 0 });
    host.prepare();
    host.day.serve(0, host.ms);
    expect(host.now.coins).toBe(TUNING.coins.base);
  });

  it('does not cool the tea while the page is hidden', () => {
    const host = new Host();
    host.day.skipStory();
    host.guestReady();
    host.ms += 120_000;
    host.day.step(host.ms);
    expect(host.now.guests[0]?.warmth).toBe(1);
  });

  it('always leaves enough for one upgrade, even on the laziest day', () => {
    const host = new Host();
    host.day.skipStory();
    for (let i = 0; i < DAY_1.guests.length; i++) {
      host.prepare().guestReady().wait(200);
      host.day.serve(host.now.guests.find((guest) => guest.stage === 'waiting')!.seat, host.ms);
    }
    host.until(() => host.now.screen === 'dayEnd');
    expect(host.now.dayPaws).toBe(1);
    for (const upgrade of ['whisk', 'kettle'] as const) {
      expect(host.day.costOf(upgrade)).toBeLessThanOrEqual(host.now.coins);
    }
  });
});

describe('upgrades', () => {
  const evening = () => {
    const host = new Host();
    host.day.skipStory();
    return host.serveAll(0.5);
  };

  it('takes the coins once and refuses when there are too few', () => {
    const host = evening();
    const before = host.now.coins;
    expect(host.day.buy('whisk')).toBe(true);
    expect(host.now.coins).toBe(before - TUNING.upgrades.whisk.costs[0]);
    expect(host.now.upgrades.whisk).toBe(1);
    expect(host.day.costOf('whisk')).toBe(TUNING.upgrades.whisk.costs[1]);
    expect(host.day.buy('whisk')).toBe(false);
    expect(host.now.coins).toBeGreaterThanOrEqual(0);
    expect(host.seen('notYet')).toEqual([{ what: 'upgrade' }]);
  });

  it('cannot be bought during the day', () => {
    const host = new Host();
    host.day.skipStory();
    expect(host.day.buy('whisk')).toBe(false);
  });

  it('keeps coins and upgrades for the next go, with a fresh day', () => {
    const host = evening();
    host.day.buy('whisk');
    const { coins } = host.now;
    host.day.playAgain();
    expect(host.now).toMatchObject({ screen: 'service', served: 0, earned: 0, coins, dayPaws: 0 });
    expect(host.now.upgrades.whisk).toBe(1);
    expect(host.now.bowl.phase).toBe('sift');
  });

  it('makes foam and water faster and guests more patient', () => {
    const measure = (upgrade: 'whisk' | 'kettle' | 'cushions' | null) => {
      const host = evening();
      if (upgrade) host.day.buy(upgrade);
      host.day.playAgain();
      host.guestReady().wait(20);
      const { warmth } = host.now.guests[0]!;
      host.prepare();
      const { water } = host.now.bowl;
      const { foam } = host.whisk(2).now.bowl;
      return { warmth, water, foam };
    };
    const plain = measure(null);
    expect(measure('whisk').foam).toBeGreaterThan(plain.foam * 1.15);
    expect(measure('kettle').water).toBeGreaterThan(plain.water * 1.2);
    expect(measure('cushions').warmth).toBeGreaterThan(plain.warmth);
  });
});


it('fills several seats at once when a later day has them', () => {
  const host = new Host({ ...DAY_1, seats: 3 });
  host.day.skipStory();
  host.wait(9);
  expect(host.now.guests.map((guest) => guest.seat).sort()).toEqual([0, 1, 2]);
});

describe('the tray', () => {
  let host: Host;
  beforeEach(() => {
    host = new Host();
    host.day.skipStory();
  });

  it('keeps one drink and frees the bowl', () => {
    expect(host.day.setAside(host.ms)).toBe(false);
    host.prepare().whisk(6);
    expect(host.day.setAside(host.ms)).toBe(true);
    expect(host.now.tray).toBe(3);
    expect(host.now.bowl.phase).toBe('sift');
    host.prepare();
    expect(host.day.setAside(host.ms)).toBe(false);
    expect(host.seen('notYet')).toEqual([{ what: 'tray' }, { what: 'tray' }]);
  });

  it('serves the tray first and leaves the bowl in work alone', () => {
    host.prepare().whisk(6);
    host.day.setAside(host.ms);
    host.prepare().whisk(1).guestReady();
    const { foam } = host.now.bowl;
    host.day.serve(0, host.ms);
    expect(host.now.guests[0]?.paws).toBe(3);
    expect(host.now.tray).toBe(0);
    expect(host.now.bowl).toMatchObject({ phase: 'whisk', foam });
  });
});

describe('flow and goals', () => {
  it('pays a little more for each guest served in a row', () => {
    const host = new Host();
    host.day.skipStory();
    host.prepare().whisk(6);
    host.day.setAside(host.ms);
    host.prepare().whisk(6).until(() => host.now.guests.filter((guest) => guest.stage === 'waiting').length === 2);
    host.day.serve(0, host.ms);
    host.day.serve(1, host.ms);
    const [first, second] = host.now.guests;
    // The warm tips can differ a little, because the second guest came later.
    const warm = (guest: typeof first) => Math.round(TUNING.coins.warmTip * guest!.warmth);
    expect(second!.coins - warm(second) - (first!.coins - warm(first))).toBe(TUNING.flow.tips[1]);
    expect(host.now.flow).toBe(2);
  });

  it('forgets the flow after a pause without taking anything back', () => {
    const host = new Host();
    host.day.skipStory();
    host.prepare().guestReady();
    host.day.serve(0, host.ms);
    const { coins } = host.now;
    host.wait(TUNING.flow.seconds + 0.1);
    expect(host.now).toMatchObject({ flow: 0, flowLeft: 0, coins });
  });

  it('gives one paw to the laziest day and three to a careful one', () => {
    const lazy = new Host();
    lazy.day.skipStory();
    expect(lazy.serveAll(0.3).now.dayPaws).toBe(1);
    const careful = new Host();
    careful.day.skipStory();
    expect(careful.serveAll(6).now.dayPaws).toBe(3);
  });

  it('remembers the best day', () => {
    const host = new Host();
    host.day.skipStory();
    const { earned } = host.serveAll(6).now;
    expect(host.now.best).toBe(0);
    host.day.playAgain();
    expect(host.now).toMatchObject({ best: earned, earned: 0, tray: 0, flow: 0 });
  });
});

it('rewards whisking more than hurrying', () => {
  const [flat, fine, silky] = [0.3, 4, 6].map((seconds) => {
    const host = new Host();
    host.day.skipStory();
    return host.serveAll(seconds).now;
  });
  expect([flat!.dayPaws, fine!.dayPaws, silky!.dayPaws]).toEqual([1, 2, 3]);
  expect(silky!.earned).toBeGreaterThan(flat!.earned * 1.5);
});

describe('cats for hire', () => {
  const hired = (upgrades: Record<string, number>, coins = 0) => {
    const host = new Host(DAY_1, { coins, best: 1, visits: 0, upgrades });
    host.day.skipStory();
    return host;
  };

  it('sift and pour to the line, and leave the whisking to the player', () => {
    const host = hired({ soba: 1, sumi: 1 });
    host.wait(6);
    expect(host.now.bowl).toMatchObject({ phase: 'whisk', powder: 1, foam: 0 });
    expect(host.now.bowl.water).toBeCloseTo(TUNING.pour.fillLine);
    expect(host.whisk(6).now.bowl.foamStage).toBe(3);
  });

  it('do not trip over a player who helps along', () => {
    const host = hired({ soba: 1, sumi: 1 });
    host.day.pressStation('sifter', host.ms);
    host.wait(0.1).day.release(host.ms);
    host.until(() => host.now.bowl.phase === 'pour').wait(0.6);
    host.day.pressStation('kettle', host.ms);
    host.wait(0.05).day.release(host.ms);
    host.until(() => host.now.bowl.phase === 'whisk', 5);
    expect(host.now.bowl.water).toBeGreaterThanOrEqual(TUNING.pour.minimum);
  });

  it('carry a drink from the tray to whoever waited longest', () => {
    const host = hired({ chasen: 1 });
    host.prepare().guestReady();
    host.wait(2);
    expect(host.now.served).toBe(0);
    host.day.setAside(host.ms);
    host.wait(TUNING.staff.carryDelay + 0.1);
    expect(host.now).toMatchObject({ served: 1, tray: 0 });
    expect(host.now.guests[0]?.stage).toBe('enjoying');
  });

  it('play a whole day with only whisking left to do', () => {
    const host = hired({ soba: 1, sumi: 1, chasen: 1 });
    for (let i = 0; i < DAY_1.guests.length; i++) {
      host.until(() => host.now.bowl.phase === 'whisk').whisk(6);
      host.until(() => host.day.setAside(host.ms));
    }
    host.until(() => host.now.screen === 'dayEnd');
    expect(host.now.dayPaws).toBe(3);
  });
});

describe('progress', () => {
  it('comes back as it was saved', () => {
    const host = new Host();
    host.day.skipStory();
    host.serveAll(6).day.buy('soba');
    const again = new Host(DAY_1, JSON.parse(JSON.stringify(host.day.progress)));
    expect(again.now).toMatchObject({ coins: host.now.coins, best: host.now.earned, upgrades: { soba: 1 } });
  });

  it('survives broken or old saves', () => {
    const broken = { coins: 'x', best: -4, upgrades: { whisk: 99, gone: 3, kettle: null } } as unknown as Progress;
    const host = new Host(DAY_1, broken);
    expect(host.now).toMatchObject({ coins: 0, best: 0, upgrades: { whisk: 3, kettle: 0, truck: 0 } });
    expect(new Host(DAY_1, {} as Progress).now.coins).toBe(0);
  });

  it('repairs the truck step by step', () => {
    const { costs } = TUNING.upgrades.truck;
    const host = new Host(DAY_1, { coins: 1000, best: 1, visits: 0, upgrades: {} });
    host.day.skipStory();
    host.serveAll(6);
    for (const _ of costs) expect(host.day.buy('truck')).toBe(true);
    expect(host.day.buy('truck')).toBe(false);
    expect(host.now.upgrades.truck).toBe(3);
  });

  it('pays more for lovely bowls', () => {
    const earned = [0, 3].map((bowls) => {
      const host = new Host(DAY_1, { coins: 0, best: 1, visits: 0, upgrades: { bowls } });
      host.day.skipStory();
      return host.serveAll(6).now.earned;
    });
    expect(earned[1]! - earned[0]!).toBe(DAY_1.guests.length * TUNING.upgrades.bowls.power[3]);
  });
});

it('starts no tea when everybody is served', () => {
  const host = new Host({ ...DAY_1, guests: DAY_1.guests.slice(0, 1) }, { coins: 0, best: 1, visits: 0, upgrades: { soba: 1 } });
  host.day.skipStory();
  host.prepare().guestReady();
  host.day.serve(0, host.ms);
  host.wait(1.5);
  expect(host.day.pressStation('sifter', host.ms)).toBe(false);
  expect(host.now.bowl.powder).toBe(0);
});

describe('a growing crowd', () => {
  it('starts with one guest alone, then fills the counter', () => {
    const host = new Host();
    host.day.skipStory();
    host.wait(4);
    expect(host.now.guests).toHaveLength(1);
    host.wait(5);
    expect(host.now.guests).toHaveLength(2);
  });

  it('brings one more guest each time, with goals to match', () => {
    const host = new Host();
    host.day.skipStory();
    const seen = [host.now.totalGuests];
    for (let i = 0; i < 4; i++) {
      host.serveAll(6);
      expect(host.now.dayPaws).toBe(3);
      host.day.playAgain();
      seen.push(host.now.totalGuests);
    }
    expect(seen).toEqual([5, 6, 7, 8, 8]);
    expect(host.now.goals[2]).toBeGreaterThan(DAY_1.goals[2] * 1.5);
  });

  it('never seats the same cat twice at once', () => {
    const host = new Host(DAY_1, { coins: 0, best: 1, visits: 9, upgrades: {} });
    host.day.skipStory();
    for (let i = 0; i < 8; i++) {
      host.prepare().whisk(1).guestReady();
      host.day.serve(host.now.guests.find((guest) => guest.stage === 'waiting')!.seat, host.ms);
      host.wait(2);
      const cats = host.now.guests.map((guest) => guest.guest);
      expect(new Set(cats).size).toBe(cats.length);
    }
  });
});

it('lets Chasen wait while the player reaches for a guest', () => {
  const host = new Host(DAY_1, { coins: 0, best: 1, visits: 0, upgrades: { chasen: 1 } });
  host.day.skipStory();
  host.prepare().guestReady();
  host.day.setAside(host.ms);
  host.day.reachFor(true);
  host.wait(TUNING.staff.carryDelay * 3);
  expect(host.now.served).toBe(0);
  host.day.reachFor(false);
  host.wait(TUNING.staff.carryDelay + 0.1);
  expect(host.now.served).toBe(1);
});

it('never takes water out again when Sumi finishes a pour', () => {
  const host = new Host(DAY_1, { coins: 0, best: 1, visits: 0, upgrades: { soba: 1, sumi: 1 } });
  host.day.skipStory();
  host.until(() => host.now.bowl.phase === 'pour');
  host.day.pressStation('kettle', host.ms);
  host.until(() => host.now.bowl.water > TUNING.pour.fillLine + 0.1);
  const { water } = host.now.bowl;
  host.day.cancel(host.ms);
  host.wait(2);
  expect(host.now.bowl.phase).toBe('whisk');
  expect(host.now.bowl.water).toBeGreaterThanOrEqual(water);
});

it('saves coins during the day, but a record only at its end', () => {
  const host = new Host(DAY_1, { coins: 100, best: 7, visits: 0, upgrades: {} });
  host.day.skipStory();
  host.prepare().guestReady();
  host.day.serve(0, host.ms);
  expect(host.day.progress).toMatchObject({ coins: 100 + host.now.earned, best: 7 });
  const whole = new Host();
  whole.day.skipStory();
  whole.serveAll(6);
  expect(whole.day.progress.best).toBe(whole.now.earned);
});

it('keeps a regular outside while the same cat still waits inside', () => {
  const host = new Host(DAY_1, { coins: 0, best: 1, visits: 1, upgrades: {} });
  host.day.skipStory();
  host.until(() => host.now.guests.some((guest) => guest.seat === 1 && guest.stage === 'waiting'));
  for (let i = 0; i < 4; i++) {
    host.until(() => host.now.guests.some((guest) => guest.seat === 1 && guest.stage === 'waiting'));
    host.prepare();
    host.day.serve(1, host.ms);
    host.wait(2);
  }
  host.wait(10);
  expect(host.now.guests.map(({ guest }) => guest)).toEqual(['kasa']);
});

it('leaves the second guest time to arrive, however fast the first is served', () => {
  const host = new Host();
  host.day.skipStory();
  host.prepare().guestReady();
  host.day.serve(0, host.ms);
  host.until(() => host.now.guests.length === 0);
  expect(host.ms / 1000).toBeLessThan(TUNING.day.firstGuest + DAY_1.guests[1]!.after! + 1);
  host.until(() => host.now.guests.length === 1);
  expect(host.now.guests[0]!.guest).toBe('mochi');
});
