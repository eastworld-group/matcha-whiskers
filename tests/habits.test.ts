import { describe, expect, it } from 'vitest';
import type { DayPlan, Visitor } from '../src/config/content';
import { DAYS } from '../src/config/content';
import { GARDEN } from '../src/config/garden';
import { GUESTS, REGULARS } from '../src/config/guests';
import { TUNING } from '../src/config/tuning';
import { pourMatters, type Progress, spoiled } from '../src/logic/DayRun';
import type { GuestId } from '../src/shared/types';
import { GOOD } from './helpers';
import { MENU, Robot } from './robot';

const { habits, stars, garden } = TUNING;
/** Late enough that everybody's habit is known. */
const dayOf = (guests: readonly Visitor[]): number => Math.max(19, ...guests.map(({ guest }) => GUESTS[guest].from));
/** Everybody has a habit here, all seats are free, and the helpers do the chores. */
const plan = (...guests: Visitor[]): DayPlan => ({
  day: dayOf(guests), stop: 'osaka', title: '', tables: 3, stations: ['ice', 'berry'], guests, goal: { feat: 'silky', count: 1 }, lanterns: true, kitten: 0, goodnight: '',
});
const CREW = { soba: 1, sumi: 1, grill: 1, cake: 1 };

class Table {
  readonly robot: Robot;
  readonly hearts: GuestId[] = [];
  constructor(...guests: Visitor[]) {
    this.robot = new Robot({ day: dayOf(guests), evening: false, coins: 0, best: {}, upgrades: CREW, learned: MENU }, 0.5, 0.3, [plan(...guests)]);
    this.robot.bus.on('heart', ({ guest }) => this.hearts.push(guest));
    this.robot.run.skipStory();
  }
  get now() { return this.robot.now; }
  get run() { return this.robot.run; }
  who(id: GuestId) { return this.now.guests.find(({ guest }) => guest === id)!; }
  wait(seconds: number): this { this.robot.wait(seconds); return this; }
  until(ready: () => boolean): this {
    for (let i = 0; i < 1600; i++) {
      if (ready()) return this;
      this.wait(0.05);
    }
    throw new Error('never happened');
  }
  /** Everybody who comes gets a seat. */
  sit(id: GuestId): this {
    return this.until(() => this.who(id)?.stage === 'waiting');
  }
  /** Tea with this much foam, for this guest. */
  serve(id: GuestId, foam = 0.55): this {
    this.until(() => this.now.bowl.phase === 'whisk');
    const start = this.robot.ms;
    this.run.press(GOOD(0), start);
    this.until(() => {
      this.wait(1 / 60);
      this.run.move(GOOD((this.robot.ms - start) / 1000), this.robot.ms);
      return this.now.bowl.foam >= foam;
    });
    this.run.release(this.robot.ms);
    if (this.now.target !== this.who(id).table) this.run.tapTable(this.who(id).table, this.robot.ms);
    expect(this.run.send(this.robot.ms)).toBe(true);
    return this;
  }
  eats(id: GuestId): this { return this.until(() => this.who(id)?.stage === 'eating'); }
}

describe('habits', () => {
  it('has a page and a place in the garden for every guest on the road', () => {
    const seen = new Set(DAYS.flatMap(({ guests }) => guests.map(({ guest }) => guest)));
    expect([...seen].sort()).toEqual([...REGULARS].sort());
    for (const piece of GARDEN) {
      expect(REGULARS.filter((guest) => GUESTS[guest].likes === piece.id), piece.id).not.toHaveLength(0);
      expect(piece.friend).toBe(`rest-${piece.id}`);
      expect(garden.costs[piece.id]).toBeGreaterThan(0);
    }
  });

  it('makes a patient guest happy with every bowl, and others only with silky foam', () => {
    expect(new Table({ guest: 'kasa', drink: 'usucha' }).sit('kasa').serve('kasa').eats('kasa').hearts).toEqual(['kasa']);
    for (const guest of ['yuzu', 'tako', 'sakura', 'tsuyu'] as const) {
      expect(new Table({ guest, drink: 'usucha' }).sit(guest).serve(guest, 0.6).eats(guest).hearts, guest).toEqual([]);
      expect(new Table({ guest, drink: 'usucha' }).sit(guest).serve(guest, 0.9).eats(guest).hearts, guest).toEqual([guest]);
    }
  });

  it('asks for a quick hand when somebody is in a hurry', () => {
    const quick = new Table({ guest: 'postie', drink: 'usucha' }).sit('postie').serve('postie').eats('postie');
    expect(quick.hearts).toEqual(['postie']);
    const late = new Table({ guest: 'postie', drink: 'usucha' }).sit('postie').wait(TUNING.day.warmSeconds / habits.cooling.hurry / 2 + 1);
    expect(late.serve('postie').eats('postie').hearts).toEqual([]);
  });

  it('lets a sleepy guest nod off, and keeps the tea as warm as it was', () => {
    const table = new Table({ guest: 'mochi', drink: 'usucha' }).sit('mochi').wait(TUNING.day.warmSeconds);
    const { asleep, warmth } = table.who('mochi');
    expect(asleep).toBe(true);
    table.wait(30);
    expect(table.who('mochi').warmth).toBe(warmth);
    table.serve('mochi').eats('mochi');
    expect(table.who('mochi').asleep).toBe(false);
    expect(table.hearts).toEqual([]);
    const woken = new Table({ guest: 'mochi', drink: 'usucha' }).sit('mochi').wait(TUNING.day.warmSeconds);
    expect(woken.serve('mochi', 0.9).eats('mochi').hearts).toEqual(['mochi']);
    expect(new Table({ guest: 'mochi', drink: 'usucha' }).sit('mochi').serve('mochi').eats('mochi').hearts).toEqual(['mochi']);
  });

  it('wants the twins served together, in any order', () => {
    const both = () => new Table({ guest: 'kuri', drink: 'usucha' }, { guest: 'goma', drink: 'usucha', after: 0 }).sit('kuri').sit('goma');
    expect(both().serve('goma').serve('kuri').eats('kuri').hearts.sort()).toEqual(['goma', 'kuri']);
    const apart = both().serve('goma').eats('goma').wait(habits.twinSeconds + 1).serve('kuri').eats('kuri');
    expect(apart.hearts).toEqual([]);
  });

  it('looks at the tea of the twins, not at the sweet', () => {
    const table = new Table({ guest: 'kuri', drink: 'usucha' }, { guest: 'goma', drink: 'usucha', sweet: 'takoyaki', after: 0 }).sit('kuri').sit('goma');
    table.serve('goma').serve('kuri').eats('kuri').wait(habits.twinSeconds + 4);
    expect(table.hearts).toEqual([]);
    const tables: number[] = [];
    table.robot.bus.on('heart', (heart) => tables.push(heart.table));
    const seat = table.who('goma').table;
    table.run.tapCake(table.robot.ms);
    table.eats('goma');
    expect([...table.hearts].sort()).toEqual(['goma', 'kuri']);
    // Kuri has left by now, so nothing rises over that seat.
    expect(tables).toEqual([seat, seat]);
  });

  it('keeps the first warm stroke for when it helps', () => {
    const table = new Table({ guest: 'ohagi', drink: 'usucha' }).sit('ohagi').serve('ohagi').eats('ohagi');
    table.run.tapTable(table.who('ohagi').table, table.robot.ms);
    table.until(() => table.who('ohagi').stage === 'waiting').wait(TUNING.day.warmSeconds / 2);
    const { warmth } = table.who('ohagi');
    const stroke = () => table.run.tapTable(table.who('ohagi').table, table.robot.ms);
    stroke();
    expect(table.who('ohagi').warmth).toBeCloseTo(Math.min(1, warmth + habits.petWarms));
    const { warmth: warmer } = table.who('ohagi');
    stroke();
    expect(table.who('ohagi').warmth).toBe(warmer);
  });

  it('keeps coins for the next part, also on an old day', () => {
    const parts = { tyres: 1, grill: 1, soba: 1, cake: 1, icebox: 1, soda: 1 };
    const best = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((day) => [day, 3]));
    const robot = new Robot({ day: 1, evening: true, best, upgrades: parts, coins: TUNING.upgrades.sumi.costs[0] + garden.costs.stones - 1 });
    expect(robot.now.gardenOpen).toBe(true);
    expect(robot.run.canPlant('stones')).toBe(false);
    expect(robot.run.canBuy('sumi')).toBe(true);
  });

  it('reads old and damaged evenings', () => {
    const upgrades = { tyres: 1 };
    const old = new Robot({ day: 2, evening: true, best: { 1: 3, 2: 3 }, upgrades, coins: 0, tonight: { seals: 3, have: 2, earned: 50 } }).now;
    expect(old.goal.have).toBeGreaterThanOrEqual(old.goal.count);
    expect(() => new Robot({ day: 2, evening: true, best: { 1: 3, 2: 3 }, upgrades, coins: 0, gold: [{ toString: 0 }] as unknown as number[] })).not.toThrow();
  });

  it('brings a second bowl to whoever never has enough, and pays for both', () => {
    const table = new Table({ guest: 'ohagi', drink: 'usucha', sweet: 'takoyaki' }).sit('ohagi');
    const paid: number[] = [];
    table.robot.bus.on('guestDone', ({ coins }) => paid.push(coins));
    table.run.tapCake(table.robot.ms);
    table.serve('ohagi').eats('ohagi');
    expect(table.now.foam.count).toBe(Math.ceil(2 * stars.foam.osaka));
    table.until(() => table.who('ohagi').stage === 'waiting');
    expect(table.now.served).toBe(0);
    expect(table.now.coins).toBe(0);
    expect(table.who('ohagi').order).toEqual([{ item: 'usucha', sent: false, served: false }]);
    table.serve('ohagi').eats('ohagi').until(() => table.now.served === 1);
    expect(table.hearts).toEqual(['ohagi']);
    const { order, sweet, foamTip, pourTip, warmTip } = TUNING.coins;
    // Sumi pours close to the line, but not on it.
    const total = 2 * (order + foamTip[1] + pourTip[1] + warmTip[0]) + sweet + habits.tip;
    expect(paid).toEqual([total]);
    expect(table.now.coins).toBe(total);
  });

  it('gives a drink that nobody wants to the plant with one tap, and the next bowl can be right', () => {
    const table = new Table({ guest: 'kasa', drink: 'usucha' }).sit('kasa');
    const { run, robot } = table;
    table.until(() => table.now.bowl.phase === 'whisk');
    const start = robot.ms;
    run.press(GOOD(0), start);
    table.until(() => { robot.wait(1 / 60); run.move(GOOD((robot.ms - start) / 1000), robot.ms); return table.now.bowl.foam >= 0.55; });
    run.release(robot.ms);
    expect(spoiled(table.now)).toBe(false);
    for (let i = 0; i < 1 + TUNING.mix.buttonTaps; i++) run.pressStation('berry', robot.ms);
    expect(spoiled(table.now)).toBe(true);
    expect(run.send(robot.ms)).toBe(false);
    expect(run.pourOut(robot.ms)).toBe(true);
    expect(table.now).toMatchObject({ plant: 1, coins: 0, bowl: { phase: 'sift', berries: 0 } });
    expect(table.serve('kasa').eats('kasa').hearts).toEqual(['kasa']);
  });

  it('does not call the second bowl of whoever never has enough spoiled', () => {
    const table = new Table({ guest: 'ohagi', drink: 'iced' }, { guest: 'kasa', drink: 'usucha', after: 0 }).sit('ohagi').sit('kasa');
    const iced = () => {
      table.until(() => table.now.bowl.phase === 'whisk');
      const start = table.robot.ms;
      table.run.press(GOOD(0), start);
      table.until(() => { table.robot.wait(1 / 60); table.run.move(GOOD((table.robot.ms - start) / 1000), table.robot.ms); return table.now.bowl.foam >= 0.55; });
      table.run.release(table.robot.ms);
      table.run.pressStation('ice', table.robot.ms);
    };
    // One on a tray, one in the bowl.
    iced();
    expect(table.run.tapTray(0, table.robot.ms)).toBe(true);
    iced();
    expect(table.run.tapTray(0, table.robot.ms)).toBe(true);
    table.eats('ohagi');
    expect(table.who('ohagi').stage).toBe('eating');
    expect(spoiled(table.now)).toBe(false);
  });

  it('lets a giving guest be glad when nobody was waiting as the tea went out', () => {
    const table = new Table({ guest: 'umi', drink: 'usucha' }, { guest: 'kasa', drink: 'usucha', after: 3.6 }).sit('umi');
    expect(table.serve('umi').eats('umi').hearts).toEqual(['umi']);
    const two = () => new Table({ guest: 'umi', drink: 'usucha' }, { guest: 'kasa', drink: 'usucha', after: 0 }).sit('umi').sit('kasa');
    expect(two().serve('umi').eats('umi').hearts).toEqual([]);
    expect(two().serve('kasa').serve('umi').eats('umi').hearts).toEqual(['kasa', 'umi']);
  });

  it('leaves the kettle to the player when somebody looks closely at the water', () => {
    const table = new Table({ guest: 'goya', drink: 'usucha' }).sit('goya');
    table.until(() => table.now.bowl.phase === 'pour');
    expect(pourMatters(table.now)).toBe(true);
    table.wait(1);
    expect(table.now.bowl.water).toBe(0);
    table.run.press({ x: 0, y: 0 }, table.robot.ms);
    while (table.now.bowl.water < TUNING.pour.fillLine) table.wait(1 / 60);
    table.run.release(table.robot.ms);
    expect(table.serve('goya').eats('goya').hearts).toEqual(['goya']);
  });

  it('knows who wants dessert first', () => {
    const sit = () => new Table({ guest: 'anko', drink: 'usucha', sweet: 'takoyaki' }).sit('anko');
    const first = sit();
    first.run.tapCake(first.robot.ms);
    expect(first.serve('anko').eats('anko').hearts).toEqual(['anko']);
    const last = sit().serve('anko');
    last.run.tapCake(last.robot.ms);
    expect(last.eats('anko').hearts).toEqual([]);
  });

  it('whisks faster while somebody hums', () => {
    const foam = (guest: GuestId) => {
      const table = new Table({ guest, drink: 'usucha' }).sit(guest).until(() => true);
      const start = table.robot.ms;
      table.until(() => table.now.bowl.phase === 'whisk');
      table.run.press(GOOD(0), table.robot.ms);
      for (let i = 0; i < 60; i++) { table.wait(1 / 60); table.run.move(GOOD((table.robot.ms - start) / 1000), table.robot.ms); }
      return table.now.bowl.foam;
    };
    expect(foam('yuzu') / foam('kasa')).toBeCloseTo(habits.hum, 1);
  });

  it('keeps the tea of others warm with stories, and does not like to be alone', () => {
    const table = new Table({ guest: 'kabocha', drink: 'usucha' }, { guest: 'sakura', drink: 'usucha', after: 0 }).sit('kabocha').sit('sakura');
    const before = table.who('sakura').warmth;
    table.wait(5);
    expect(before - table.who('sakura').warmth).toBeCloseTo((5 * habits.chat) / TUNING.day.warmSeconds, 2);
    expect(table.serve('kabocha').eats('kabocha').hearts).toEqual(['kabocha']);
    expect(new Table({ guest: 'kabocha', drink: 'usucha' }).sit('kabocha').serve('kabocha').eats('kabocha').hearts).toEqual([]);
  });

  it('warms a chilly guest with something sweet', () => {
    const table = new Table({ guest: 'yuki', drink: 'usucha', sweet: 'takoyaki' }).sit('yuki').wait(26);
    expect(table.who('yuki').warmth).toBeLessThan(0.5);
    table.run.tapCake(table.robot.ms);
    table.until(() => table.who('yuki').order[1]!.served);
    expect(table.who('yuki').warmth).toBeGreaterThan(0.9);
    expect(table.serve('yuki').eats('yuki').hearts).toEqual(['yuki']);
  });

  it('waits for a dreamy guest to choose', () => {
    const table = new Table({ guest: 'kumo', drink: 'usucha' }).sit('kumo');
    expect(table.now).toMatchObject({ target: -1 });
    expect(table.who('kumo')).toMatchObject({ thinking: true, warmth: 1 });
    table.wait(habits.thinkSeconds + 0.1);
    expect(table.who('kumo').thinking).toBe(false);
    expect(table.now.target).toBe(table.who('kumo').table);
    expect(table.serve('kumo').eats('kumo').hearts).toEqual(['kumo']);
  });

  it('lights a lantern with a cheer', () => {
    expect(new Table({ guest: 'tako', drink: 'usucha' }).sit('tako').serve('tako', 0.9).eats('tako').now.lanterns).toBe(2);
  });

  it('shows one new habit at a time', () => {
    const early = new Robot();
    early.run.skipStory();
    early.run.closeRecipe();
    early.wait(3);
    expect(early.now.guests[0]).toMatchObject({ guest: 'kasa', habit: 'patient' });
    expect(early.now.hearts.count).toBe(1);
    expect(early.now.friends).toEqual({ kasa: 0 });
    const again = new Robot({ day: 1, evening: false, coins: 0, best: { 1: 3, 19: 1 }, upgrades: {} });
    expect(again.now.hearts.count).toBeGreaterThan(3);
  });
});

describe('stars', () => {
  it('counts silky foam, however long it took', () => {
    const table = new Table({ guest: 'tako', drink: 'usucha' }, { guest: 'kuri', drink: 'usucha', after: 60 });
    table.sit('tako').serve('tako').eats('tako');
    expect(table.now.foam).toEqual({ count: Math.ceil(2 * stars.foam.osaka), have: 0 });
    table.sit('kuri').wait(70).serve('kuri', 0.9);
    expect(table.now.foam.have).toBe(1);
  });

  it('turns three stars gold with enough hearts, and remembers it', () => {
    const days = [{ ...plan({ guest: 'sakura', drink: 'usucha' }), day: 1, stop: 'hills' as const }];
    const play = (foam: number, kept?: Progress) => {
      const robot = new Robot(kept ?? { day: 1, evening: false, coins: 0, best: { 19: 1 }, upgrades: CREW }, foam, 0.3, [...days, plan()]);
      robot.playDay();
      return robot;
    };
    expect(play(0.6).now).toMatchObject({ stars: 1, gold: false });
    const won = play(0.95);
    expect(won.now).toMatchObject({ stars: 3, gold: true });
    expect(won.run.progress.gold).toEqual([1]);
    const back = new Robot(JSON.parse(JSON.stringify(won.run.progress)) as Progress, 0.5, 0.3, [...days, plan()]);
    expect(back.now).toMatchObject({ screen: 'dayEnd', stars: 3, gold: true });
    expect(back.run.progress).toEqual(won.run.progress);
  });
});

describe('the tea garden', () => {
  const evening = (day: number, coins: number, more: Partial<Progress> = {}): Progress => ({
    day, evening: true, coins, best: { [day]: 1 }, upgrades: { tyres: 1, grill: 1, soba: 1, cake: 1, icebox: 1, soda: 1 }, ...more,
  });

  it('opens in Tokyo and keeps what was planted', () => {
    expect(new Robot(evening(6, 900)).now.gardenOpen).toBe(false);
    expect(new Robot(evening(6, 900)).run.plant('stones')).toBe(false);
    const robot = new Robot(evening(7, 900));
    expect(robot.run.plant('stones')).toBe(true);
    expect(robot.run.plant('stones')).toBe(false);
    expect(robot.now.coins).toBe(900 - garden.costs.stones);
    expect(new Robot(robot.run.progress).now.garden).toEqual({ stones: true });
  });

  it('never takes the coins that tomorrow needs', () => {
    // With better bowls the following days can pay for their own parts.
    const needed = TUNING.upgrades.sumi.costs[0];
    const upgrades = { ...evening(7, 0).upgrades, bowls: 4 };
    expect(new Robot(evening(7, needed + garden.costs.stones - 1, { upgrades })).run.canPlant('stones')).toBe(false);
    expect(new Robot(evening(7, needed + garden.costs.stones, { upgrades })).run.canPlant('stones')).toBe(true);
  });

  it('gives an older save its pages, and survives nonsense', () => {
    const { now } = new Robot(evening(7, 0));
    expect(now.friends).toMatchObject({ kasa: 0, yuzu: 0 });
    expect(now.friends).not.toHaveProperty('yuki');
    const odd = evening(7, 0, { gold: 'x', garden: ['nothing', 'pond'], friends: { kasa: Number.NaN, cat: 4 } } as unknown as Partial<Progress>);
    expect(new Robot(odd).now).toMatchObject({ garden: { pond: true }, friends: { kasa: 0 }, gold: false });
    expect(new Robot(odd).now.garden).not.toHaveProperty('nothing');
  });
});
