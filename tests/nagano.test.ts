import { describe, expect, it, vi } from 'vitest';
import { DAYS, type DayPlan, type Visitor } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { TUNING } from '../src/config/tuning';
import { kindOf, nextTaste, type Progress } from '../src/logic/DayRun';
import type { BowlPoint, GuestId } from '../src/shared/types';
import { GOOD, Player } from './helpers';
import { MENU, Robot } from './robot';

const parts = (day: number) => Object.fromEntries(DAYS.filter((one) => one.day <= day && one.needs).map(({ needs }) => [needs!, 1]));
const nagano = DAYS.filter(({ stop }) => stop === 'nagano');
const crew = { sobaSkill: 3, sumiSkill: 3, kikuSkill: 3, kitty: 3, ponSkill: 3, gameSkill: 3 };

const tea = (guest: GuestId): Visitor => ({ guest, drink: 'usucha', after: 1 });
const pair = [tea('haru'), tea('natsu')];
const plan = (guests: readonly Visitor[], tables = 3, day = 52): DayPlan => ({
  day, tables, guests, stop: 'nagano', title: '', stations: ['sifter', 'kettle', 'chestnut', 'milk', 'ice'],
  goal: { feat: 'heart', count: 1 }, lanterns: false, kitten: 0, goodnight: '',
});
const open = (today: DayPlan, upgrades: Progress['upgrades'] = {}) => {
  const robot = new Robot({ day: today.day, evening: false, coins: 0, best: {}, upgrades: { soba: 1, sobaSkill: 3, cake: 1, ...upgrades }, learned: MENU }, 0.9, 0.25, [today]);
  robot.run.skipStory();
  return robot;
};
const until = (robot: Robot, ready: () => boolean) => {
  for (let i = 0; i < 2000; i++) {
    if (ready()) return;
    robot.wait(0.05);
  }
  throw new Error('never happened');
};
const who = (robot: Robot, name: GuestId) => robot.now.guests.find(({ guest }) => guest === name)!;
const send = (robot: Robot, name: GuestId) => {
  const { run, now } = robot;
  until(robot, () => who(robot, name)?.stage === 'waiting' && (now.bowl.phase === 'pour' || now.bowl.phase === 'whisk'));
  if (now.bowl.phase === 'pour') {
    run.pressStation('kettle', robot.ms);
    until(robot, () => now.bowl.water >= TUNING.pour.fillLine);
    run.release(robot.ms);
  }
  until(robot, () => now.bowl.foamStage >= TUNING.serve.done);
  if (now.target !== who(robot, name).table) run.tapTable(who(robot, name).table, robot.ms);
  expect(run.send(robot.ms)).toBe(true);
};
const reload = (robot: Robot, today: DayPlan) => {
  const back = new Robot(JSON.parse(JSON.stringify(robot.run.progress)), 0.9, 0.25, [today]);
  expect(back.run.resumed).toBe(true);
  return back;
};

describe('the piping bag', () => {
  const bowl = () => new Player().toWhisk().whisk(GOOD, 3);
  const creamOn = (player: Player) => {
    const dabs: BowlPoint[] = [];
    player.bus.on('cream', ({ at }) => dabs.push(at));
    return dabs;
  };

  it('follows the finger for three bowl widths, leaving gaps where the paw lifted', () => {
    const player = bowl();
    const { session, ms } = player;
    const dabs = creamOn(player);
    let done = 0;
    player.bus.on('chestnut', () => done++);
    expect(nextTaste('chestnut', player.now)).toBe('chestnut');
    session.startMix('chestnut', ms);
    session.press({ x: -2, y: 0 }, ms);
    player.wait(2);
    expect(player.now.mix!.progress).toBe(0);
    session.move({ x: 2, y: 0 }, player.ms);
    session.release(player.ms);
    expect(player.now.mix!.progress).toBeCloseTo(1 / 3);
    expect(dabs.every(({ x, y }) => y === 0 && Math.abs(x) <= 1)).toBe(true);
    const first = dabs.length;
    session.press({ x: 0, y: -1 }, player.ms);
    expect(player.now.mix!.progress).toBeCloseTo(1 / 3);
    session.move({ x: 0, y: 1 }, player.ms);
    expect(dabs.slice(first).every(({ x }) => x === 0)).toBe(true);
    expect(done).toBe(0);
    session.move({ x: 0, y: -1 }, player.ms);
    expect(done).toBe(1);
    expect(dabs).toHaveLength(TUNING.mix.chestnut.dabs);
    expect(player.now).toMatchObject({ chestnut: true, mix: null });
    expect(kindOf(player.now)).toBe('chestnut');
    expect(nextTaste('sesame', player.now)).toBeNull();
    expect(nextTaste('lemon', player.now)).toBe('lemon');
  });

  it('keeps milk and cream apart, including a half drawing and a bowl from before the bag', () => {
    const { session, ms } = bowl();
    session.takeMilk(ms);
    session.press({ x: 0, y: 0 }, ms);
    session.release(ms);
    const old = session.kept!;
    session.startMix('chestnut', ms);
    session.press({ x: 0, y: 0 }, ms);
    session.move({ x: 0.6, y: 0 }, ms);
    const back = new Player();
    const dabs = creamOn(back);
    const milk: BowlPoint[] = [];
    back.bus.on('milk', ({ at }) => milk.push(at));
    back.session.bringBack(JSON.parse(JSON.stringify(session.kept)));
    back.session.retellMilk();
    expect(back.now.mix).toMatchObject({ what: 'chestnut', held: false });
    expect(back.now.mix!.progress).toBeCloseTo(0.1);
    expect(milk).toEqual([{ x: 0, y: 0 }]);
    expect(dabs.length).toBeGreaterThan(1);
    expect(dabs.at(-1)!.x).toBeCloseTo(0.6);
    back.whisk(GOOD, 2);
    expect(back.now.chestnut).toBe(true);
    const { chestnut: _, cream: __, ...before } = old;
    back.session.bringBack(before);
    expect(back.now).toMatchObject({ chestnut: false, mix: null });
    expect(back.session.kept!.cream).toEqual([]);
  });

  it.each(['milk', 'ice', 'honey'])('puts the drawing away when switching to %s', (tool) => {
    const { session, ms } = bowl();
    session.startMix('chestnut', ms);
    session.startMix('chestnut', ms);
    expect(session.kept!.cream!.length).toBeGreaterThan(0);
    if (tool === 'milk') session.takeMilk(ms);
    else if (tool === 'ice') session.dropIce(ms);
    else session.startMix('honey', ms);
    expect(session.kept!.cream).toEqual([]);
    session.startMix('chestnut', ms);
    expect(session.snapshot.mix!.progress).toBe(0);
    expect(session.kept!.cream).toEqual([]);
  });

  it('taps and Sumi draw the same spiral, which is told again when the day wakes', () => {
    const player = bowl();
    const dabs = creamOn(player);
    for (let i = 0; i <= TUNING.mix.buttonTaps; i++) player.session.startMix('chestnut', player.ms);
    expect(dabs).toHaveLength(TUNING.mix.chestnut.dabs);
    expect(Math.hypot(dabs[0]!.x, dabs[0]!.y)).toBeLessThan(Math.hypot(dabs.at(-1)!.x, dabs.at(-1)!.y));
    const today = plan([{ guest: 'yone', drink: 'chestnut' }]);
    const robot = open(today, { sumi: 1, sumiSkill: 3 });
    const hers: BowlPoint[] = [];
    robot.bus.on('cream', ({ at }) => hers.push(at));
    until(robot, () => robot.now.bowl.chestnut);
    expect(robot.now.bowl.helped).toBe(true);
    expect(hers).toEqual(dabs);
    const back = reload(robot, today);
    const again: BowlPoint[] = [];
    back.bus.on('cream', ({ at }) => again.push(at));
    back.run.wake();
    expect(again).toEqual(dabs);
    expect(back.run.send(back.ms)).toBe(true);
    back.playDay();
    expect(back.run.progress.made?.chestnut).toBe(1);
    expect(back.run.progress.feats?.chestnut).toBe(1);
  });
});

describe('two bowls together', () => {
  it.each([2, 3, 4, 5])('keeps the first bowl at %i tables, even with the day closed and opened', (tables) => {
    const today = plan(pair, tables);
    const robot = open(today, { pon: 1 });
    const held: number[] = [];
    robot.bus.on('holds', ({ table }) => held.push(table));
    send(robot, 'natsu');
    until(robot, () => who(robot, 'natsu').holds);
    const first = who(robot, 'natsu');
    expect(held).toEqual([first.table]);
    const back = reload(robot, today);
    expect(back.run.tapTable(first.table, back.ms)).toBe(false);
    back.wait(18);
    expect(who(back, 'natsu')).toMatchObject({ stage: 'waiting', holds: true, warmth: first.warmth });
    expect(back.now.water?.table).not.toBe(first.table);
    expect(back.now.target).toBe(who(back, 'haru').table);
    expect(back.now.hearts.have).toBe(0);
    send(back, 'haru');
    until(back, () => back.now.hearts.have === 2);
    const [a, b] = back.now.guests;
    expect(a!.progress).toBe(b!.progress);
    for (const guest of back.now.guests) expect(guest).toMatchObject({ stage: 'eating', holds: false, glad: true });
    const paid: number[] = [];
    back.bus.on('guestDone', ({ coins }) => paid.push(coins));
    back.playDay();
    expect(paid).toHaveLength(2);
    expect(back.now.earned).toBe(paid[0]! + paid[1]!);
    expect(back.now.served).toBe(2);
    expect(back.now.hearts.have).toBe(2);
  });

  it.each([true, false])('a sweet is still welcome, before the second bowl or after it (%s)', (early) => {
    const robot = open(plan([{ ...tea('haru'), sweet: 'cake' }, tea('natsu')]));
    send(robot, 'haru');
    until(robot, () => who(robot, 'haru').holds);
    if (early) expect(robot.run.tapCake(robot.ms)).toBe(true);
    send(robot, 'natsu');
    until(robot, () => robot.now.hearts.have === 2);
    if (!early) {
      expect(who(robot, 'haru')).toMatchObject({ stage: 'waiting', holds: false, glad: true });
      expect(robot.run.tapCake(robot.ms)).toBe(true);
    }
    robot.playDay();
    expect(robot.now.hearts.have).toBe(2);
    expect(robot.run.progress.made).toEqual({ usucha: 2, cake: 1 });
    expect(robot.now.served).toBe(2);
  });

  it('drinks alone when nobody follows, or when the only seat for the partner is taken too long', () => {
    const alone = open(plan([tea('natsu')]));
    send(alone, 'natsu');
    alone.wait(3);
    expect(who(alone, 'natsu')).toMatchObject({ stage: 'eating', glad: false });
    const today = plan([tea('kasa'), ...pair, ...pair], 2);
    const robot = open(today);
    send(robot, 'haru');
    until(robot, () => who(robot, 'haru').holds);
    expect(who(robot, 'natsu').stage).toBe('line');
    robot.wait(TUNING.habits.holdSeconds - 1);
    const back = reload(robot, today);
    expect(who(back, 'haru').holds).toBe(true);
    back.wait(2);
    expect(who(back, 'haru')).toMatchObject({ stage: 'eating', glad: false, holds: false });
    const hearts: GuestId[] = [];
    back.bus.on('heart', ({ guest }) => hearts.push(guest));
    back.playDay();
    expect(back.now.served).toBe(5);
    expect(hearts.sort()).toEqual(['haru', 'kasa', 'natsu']);
  });
});

describe('warm paws', () => {
  it('Yone counts from the readable order to the tea, even when cake comes later', () => {
    for (const late of [false, true]) {
      const today = plan([{ ...tea('yone'), sweet: 'cake' }]);
      const robot = open(today);
      until(robot, () => who(robot, 'yone')?.stage === 'waiting');
      if (late) {
        robot.wait(TUNING.habits.lateSeconds);
        expect(who(robot, 'yone').warmth).toBeCloseTo(1 - TUNING.habits.lateSeconds * TUNING.habits.cooling.late / TUNING.day.warmSeconds);
      }
      const back = reload(robot, today);
      send(back, 'yone');
      back.wait(20);
      expect(back.run.tapCake(back.ms)).toBe(true);
      back.playDay();
      expect(back.now.hearts.have).toBe(Number(late));
    }
  });

  it.each([[0, 0], [1, 4], [2, 7], [3, 11]])('the bath at level %i keeps all the steam for %i seconds after choosing', (footbath, seconds) => {
    const robot = open(plan([tea('kumo')]), { footbath });
    until(robot, () => who(robot, 'kumo')?.thinking === false);
    if (seconds) {
      robot.wait(seconds - 0.1);
      expect(who(robot, 'kumo').warmth).toBe(1);
    }
    robot.wait(0.3);
    expect(who(robot, 'kumo').warmth).toBeLessThan(1);
  });

  it('only heavy snow pays like rain for hot tea, and the lamps pay on every visit', () => {
    const coins = (day: number, drink: Visitor['drink'], lamps = 0) => {
      const robot = open(plan([{ guest: 'kasa', drink }], 3, day), { lamps });
      robot.playDay();
      return robot.now.earned;
    };
    for (const drink of ['chestnut', 'usucha', 'iced'] as const) {
      const plain = coins(52, drink);
      expect(coins(50, drink)).toBe(plain);
      expect(coins(55, drink)).toBe(plain);
      expect(coins(54, drink)).toBe(plain + (drink === 'iced' ? 0 : TUNING.rain.hot));
      expect(coins(54, drink)).toBe(coins(48, drink));
      expect(coins(55, drink, 1)).toBe(plain + 4);
    }
  });
});

describe('Haru’s game', () => {
  const today = plan([tea('kasa'), tea('sakura'), tea('yuzu')]);
  const { every, rounds } = TUNING.staff.game;

  it.each([0, 1, 2, 3])('at level %i the two who ordered first play, then wait a full interval', (gameSkill) => {
    const robot = open(today, { couple: 1, gameSkill });
    const events: boolean[] = [];
    robot.bus.on('play', ({ on }) => events.push(on));
    robot.wait(every[gameSkill]! - 0.1);
    expect(robot.now.game).toBeNull();
    robot.wait(0.2);
    expect(robot.now.game?.tables).toEqual([0, 1]);
    const steam = () => robot.now.guests.map(({ warmth }) => warmth);
    const before = steam();
    robot.wait(rounds[gameSkill]! - 0.2);
    expect(steam().slice(0, 2)).toEqual(before.slice(0, 2));
    expect(steam()[2]).toBeLessThan(before[2]!);
    expect(robot.now.game!.progress).toBeGreaterThan(0.9);
    robot.wait(every[gameSkill]!);
    expect(robot.now.game).toBeNull();
    robot.wait(0.2);
    expect(events).toEqual([true, false, true]);
  });

  it('the round ends on delivery, and starts afresh after a reload', () => {
    const robot = open(today, { couple: 1, gameSkill: 3 });
    until(robot, () => !!robot.now.game);
    const back = reload(robot, today);
    back.wait(every[3] - 0.1);
    expect(back.now.game).toBeNull();
    const events: boolean[] = [];
    back.bus.on('play', ({ on }) => events.push(on));
    until(back, () => !!back.now.game);
    send(back, 'kasa');
    until(back, () => who(back, 'kasa').stage === 'eating');
    expect(back.now.game).toBeNull();
    expect(events).toEqual([true, false]);
  });

  it('never interrupts a nap, a choice, a new order or a glass of water', () => {
    const alone = open(plan([tea('kasa')]), { couple: 1 }).wait(60);
    expect(alone.now.game).toBeNull();
    expect(open(today).wait(40).now.game).toBeNull();
    const sleepy = open(plan([tea('mochi'), tea('sakura')]), { couple: 1 }).wait(30);
    expect(who(sleepy, 'mochi').asleep).toBe(true);
    expect(sleepy.now.game).toBeNull();
    const thinking = open(plan([tea('kasa'), { ...tea('kumo'), after: 12 }]), { couple: 1 }).wait(26.5);
    expect(who(thinking, 'kumo').thinking).toBe(true);
    expect(thinking.now.game).toBeNull();
    thinking.wait(5);
    expect(thinking.now.game).toBeNull();
    thinking.wait(6);
    expect(thinking.now.game).not.toBeNull();
    const robot = open(today, { couple: 1, pon: 1, ponSkill: 3, gameSkill: 3 });
    let both = false;
    for (let i = 0; i < 1000; i++) {
      robot.wait(0.1);
      const { water, game } = robot.now;
      if (!water || !game) continue;
      both = true;
      expect(game.tables).not.toContain(water.table);
    }
    expect(both).toBe(true);
  });

  it('pays five more for each player only once, even after a second round and a reload', () => {
    const two = plan([tea('kasa'), tea('sakura')]);
    const earned = (gameSkill: number) => {
      const robot = open(two, { couple: 1, gameSkill });
      robot.wait(50);
      const back = reload(robot, two);
      back.wait(25);
      back.playDay();
      return back.now.earned;
    };
    expect(earned(3)).toBe(earned(2) + 10);
  });
});

describe('the longer road and the tea house', () => {
  it('opens day 50 from the old last evening or the map, and saves the longer road', async () => {
    const kept = { day: 49, evening: true, coins: 5000, upgrades: parts(49), best: Object.fromEntries(DAYS.slice(0, 49).map(({ day }) => [day, 3])),
      garden: ['swing', 'unknown', 'house-unknown'], road: 49, tale: 2 };
    let text = JSON.stringify(kept);
    vi.stubGlobal('location', { search: '' });
    vi.stubGlobal('localStorage', { getItem: () => text, setItem: (_: string, value: string) => { text = value; } });
    try {
      const tab = await import('../src/game/save');
      const progress = tab.loadProgress()!;
      expect(progress.garden).toEqual(['swing']);
      const { run, now } = new Robot(progress);
      expect(now.garden).toEqual({ swing: true });
      expect(run.openNext()).toBe(true);
      expect(now).toMatchObject({ day: 50, coins: 5000 });
      const map = new Robot({ ...progress, day: 1 });
      map.run.goHome();
      expect(map.run.openDay(50)).toBe(true);
      expect(tab.saveProgress(run.progress)).toBe('saved');
      expect(JSON.parse(text)).toMatchObject({ day: 50, road: 56, garden: ['swing'] });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps the new parts in order and opens the lesson with the basket', () => {
    for (const [day, part, cost] of [[52, 'chestnuts', 820], [55, 'lamps', 900], [56, 'couple', 720]] as const) {
      const { run, now } = new Robot({ day: day - 1, evening: true, coins: cost, upgrades: parts(day - 1), best: { [day - 1]: 3 }, learned: MENU.filter((item) => item !== 'chestnut') });
      expect(now.nextPart).toBe(part);
      expect(run.openNext()).toBe(true);
      expect(now.coins).toBe(0);
      expect(now.upgrades[part]).toBe(1);
      if (day === 52) {
        run.skipStory();
        expect(now.stations).toContain('chestnut');
        expect(now.recipe?.item).toBe('chestnut');
      }
    }
  });

  it('opens the last piece on the evening of day 50 and counts the two lists separately', () => {
    const robot = new Robot({ day: 50, evening: false, coins: 40000, upgrades: parts(50), best: { 49: 3 } });
    robot.run.goHome();
    expect(robot.run.canPlant('porch')).toBe(true);
    expect(robot.run.canPlant('sign')).toBe(false);
    robot.run.goOn();
    robot.playDay();
    const purse = robot.run.purse;
    for (const { id } of HOUSE) expect(robot.run.plant(id)).toBe(true);
    expect(robot.run.purse).toBe(purse - 900 - 1300 - 1800 - 2600 - 3600 - 5200 - 7500);
    const back = new Robot({ ...robot.run.progress, best: { 50: 3, 52: 3 }, upgrades: parts(52) });
    back.run.goHome();
    const have = (name: string) => back.now.tasks.find(({ id }) => id === name)!.have;
    expect(back.run.canPlant('porch')).toBe(false);
    expect(have('house-3')).toBe(3);
    expect(have('house-7')).toBe(7);
    expect(have('garden-12')).toBe(0);
    for (const { id } of GARDEN) expect(back.run.plant(id)).toBe(true);
    expect(have('garden-12')).toBe(12);
    expect(have('house-7')).toBe(7);
  });
});

describe('saving for two parts in a row', () => {
  const evening = (day: number, coins: number, have: number) => new Robot({ day, evening: true, coins, best: { [day]: 3 }, upgrades: parts(have) });
  // Both days sell 15 green cups, three small sweets and a fish. Only day 55 has the lamps.
  const { order, foamTip, handmade, sweet, taiyaki } = TUNING.coins;
  const base = 15 * (order + foamTip[1] + TUNING.upgrades.teaJar.power[1]) + 3 * sweet + taiyaki + 4 * TUNING.rush.coins;
  const day54 = base + 11 * handmade + 14 * TUNING.upgrades.sail.power[1];
  const day55 = base + 12 * handmade + 15 * (TUNING.upgrades.sail.power[1] + TUNING.upgrades.lamps.power[1]);
  const [lamps, couple, extra] = [TUNING.upgrades.lamps.costs[0]!, TUNING.upgrades.couple.costs[0]!, TUNING.upgrades.footbath.costs[0]!];

  it('keeps enough for the lamps on the evening two days before', () => {
    const least = lamps + couple - day54 - day55 + extra;
    expect(evening(53, least - 1, 54).run.canBuy('footbath')).toBe(false);
    expect(evening(53, least, 54).run.canBuy('footbath')).toBe(true);
  });

  it('keeps enough for the couple too, before and after the lamps are bought', () => {
    const least = lamps + couple - day55 + extra;
    expect(evening(54, least - 1, 54).run.canBuy('footbath')).toBe(false);
    const { run } = evening(54, least, 54);
    expect(run.buy('lamps')).toBe(true);
    expect(run.buy('footbath')).toBe(true);
    expect(run.canBuy('cushions')).toBe(false);
    expect(run.progress.coins + day55).toBeGreaterThanOrEqual(couple);
  });
});

describe('hiring the couple', () => {
  const evening = (kept: object) => new Robot({ day: 55, evening: true, coins: 720, best: { 55: 3 }, upgrades: { ...parts(55), couple: 0 }, ...kept });

  it('makes both of them friends, since they never come as guests again', () => {
    const { run, now } = evening({ friends: { haru: 1 } });
    expect(run.buy('couple')).toBe(true);
    expect(now.friends.haru).toBe(TUNING.habits.friend);
    expect(now.friends.natsu).toBe(TUNING.habits.friend);
    expect(evening({ ...run.progress }).now.friends.natsu).toBe(TUNING.habits.friend);
  });

  it('never takes away hearts', () => {
    const more = TUNING.habits.friend + 2;
    const { run, now } = evening({ friends: { haru: more, natsu: more } });
    const before = { ...now.friends };
    run.buy('couple');
    expect(now.friends).toEqual(before);
  });
});

describe('the road to the inn', () => {
  // Some parts are required to travel. Open each plan on its own to try it without those cats too.
  it.each([[0.9, 0.25, true], [0.9, 0.25, false], [0.5, 1.2, true], [0.5, 1.2, false]] as const)(
    'finishes every day with foam %f, pause %f and helpers %s', (foam, pause, helpers) => {
      for (const today of DAYS) {
        const { day } = today;
        const upgrades = { ...parts(day), ...(helpers ? crew : { soba: 0, sumi: 0, pon: 0, kiku: 0, couple: 0 }) };
        const robot = new Robot({ day, evening: false, coins: 0, best: {}, upgrades, learned: MENU }, foam, pause, [{ ...today, needs: undefined }]);
        robot.playDay();
        expect(robot.now.served, String(day)).toBe(today.guests.length);
        expect(robot.now.screen).toBe('dayEnd');
      }
    },
  );

  it.each([0, 1, 2])('can turn all seven days gold with %i extra tables, also when the couple joins the crew', (tables) => {
    for (const hired of [false, true]) for (const { day, guests } of nagano) {
      const upgrades = { ...parts(day), ...crew, tables, couple: Number(hired || day === 56), shoes: 5, cushions: 3, whisk: 6, footbath: day > 50 ? 3 : 0, sieve: 2 };
      const robot = new Robot({ day, evening: false, coins: 0, best: {}, upgrades, learned: MENU }, 0.9, 0.25);
      const { now, run } = robot;
      const arrivals: GuestId[] = [];
      const friends: GuestId[] = [];
      const rush: boolean[] = [];
      robot.bus.on('rush', ({ on }) => rush.push(on));
      robot.bus.on('guestArrived', ({ guest, id }) => {
        arrivals.push(guest);
        if (now.guests.find((one) => one.id === id)!.friend) friends.push(guest);
      });
      // A stroke for Shika, serve the twins close together, and give Yone her time.
      const touched = new Set<number>();
      const seconds = robot.playDay(() => {
        for (const guest of now.guests) {
          if (guest.stage !== 'waiting' || touched.has(guest.id)) continue;
          if (guest.guest === 'yone' && guest.table !== now.target) continue;
          touched.add(guest.id);
          if (guest.guest === 'shika' || guest.habit === 'twins') run.tapTable(guest.table, robot.ms);
          if (guest.guest === 'yone') robot.wait(TUNING.habits.lateSeconds);
        }
        return false;
      });
      expect(seconds).toBeGreaterThan(0);
      expect(now.earned).toBeGreaterThan(0);
      const pairs = guests.filter(({ guest }) => guest === 'haru').length;
      expect(arrivals.filter((one) => one === 'haru')).toHaveLength(hired ? 0 : pairs);
      expect(arrivals.filter((one) => one === 'natsu')).toHaveLength(hired ? 0 : pairs);
      expect(friends.includes('haru')).toBe(friends.includes('natsu'));
      expect(rush).toEqual([true, false]);
      expect(now.totalGuests).toBe(guests.length + 2 * tables - (hired ? 2 * pairs : 0));
      expect(now.served).toBe(now.totalGuests);
      expect(now.goal.count).toBe(DAYS[day - 1]!.goal.count);
      expect(now.stars).toBe(3);
      expect(now.gold, `day ${day}, hired ${hired}`).toBe(true);
    }
  });
});
