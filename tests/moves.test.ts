import { describe, expect, it } from 'vitest';
import { distance, homeSpot, kittySpot, serveSpot, tableSpot } from '../src/config/floor';
import { DAYS } from '../src/config/content';
import { STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { DayRun, friendsIn, kindOf, type Progress } from '../src/logic/DayRun';
import { Session } from '../src/logic/Session';
import { EventBus } from '../src/shared/events';
import type { BowlPoint, GameEvents, MixId, UpgradeId } from '../src/shared/types';
import { PARTS } from '../src/config/content';
import { GOOD } from './helpers';
import { MENU, Robot } from './robot';

const all = Object.fromEntries(PARTS.map(({ id }) => [id, 1])) as Record<UpgradeId, number>;
const on = (day: number, more: Partial<Progress> = {}): Progress => ({ day, evening: false, coins: 0, best: {}, upgrades: all, learned: MENU, ...more });

/** A bowl of finished tea, ready for something more. */
class Bowl {
  readonly bus = new EventBus<GameEvents>();
  readonly session = new Session(this.bus);
  ms = 0;
  constructor() {
    for (let i = 0; i < TUNING.sift.taps[0]; i++) { this.session.press({ x: 0, y: 0 }, this.ms); this.session.release(this.ms); }
    this.session.press({ x: 0, y: 0 }, this.ms);
    while (this.now.water < TUNING.pour.fillLine) this.run(1 / 60);
    this.session.release(this.ms);
    this.session.press(GOOD(0), this.ms);
    const start = this.ms;
    while (this.now.foamStage < TUNING.serve.done) { this.ms += 16; this.session.move(GOOD((this.ms - start) / 1000), this.ms); }
    this.session.release(this.ms);
  }
  get now() { return this.session.snapshot; }
  reload(): Bowl {
    const back = new Bowl();
    back.session.bringBack(JSON.parse(JSON.stringify(this.session.kept)));
    expect(back.now.mix?.held).toBe(false);
    return back;
  }
  run(seconds: number, at?: (t: number) => BowlPoint): this {
    const start = this.ms;
    while (this.ms - start < seconds * 1000) {
      this.ms += 16;
      if (at) this.session.move(at((this.ms - start) / 1000), this.ms);
      this.session.step(this.ms);
    }
    return this;
  }
}

const circle = (t: number): BowlPoint => ({ x: Math.cos(t * 6) * 0.5, y: Math.sin(t * 6) * 0.5 });
const sideways = (t: number): BowlPoint => ({ x: Math.sin(t * 9) * 0.7, y: 0 });
const upright = (t: number): BowlPoint => ({ x: 0, y: Math.sin(t * 9) * 0.7 });
const still = (): BowlPoint => ({ x: 0, y: 0 });

describe('hand moves', () => {
  const moves: readonly [MixId, (t: number) => BowlPoint, string][] = [['honey', circle, 'honey'], ['roast', sideways, 'hojicha'], ['soda', upright, 'float'], ['ube', still, 'ube']];
  it.each(moves)('%s goes in with its own move, within a few seconds', (what, move, drink) => {
    const bowl = new Bowl();
    expect(bowl.session.startMix(what, bowl.ms)).toBe(true);
    expect(kindOf(bowl.now)).toBe('usucha');
    bowl.session.press(move(0), bowl.ms);
    bowl.run(0.4, move);
    expect(bowl.now.mix!.progress).toBeGreaterThan(0.05);
    expect(bowl.now.mix!.progress).toBeLessThan(1);
    bowl.run(3, move);
    expect(bowl.now.mix).toBeNull();
    expect(kindOf(bowl.now)).toBe(drink);
  });

  it('does not count a finger that only rests, except for the yam', () => {
    for (const what of ['honey', 'roast', 'soda'] as const) {
      const bowl = new Bowl();
      bowl.session.startMix(what, bowl.ms);
      bowl.session.press({ x: 0.3, y: 0.3 }, bowl.ms);
      bowl.run(3, () => ({ x: 0.3, y: 0.3 }));
      expect(bowl.now.mix, what).toMatchObject({ progress: 0 });
    }
  });

  it('draws brown sugar in three stripes, each with a touch of its own', () => {
    const bowl = new Bowl();
    bowl.session.startMix('sugar', bowl.ms);
    // One long, wild touch is still only one stripe.
    const down = (at: (t: number) => BowlPoint) => { bowl.session.press(at(0), bowl.ms); bowl.run(0.5, at); bowl.session.release(bowl.ms); };
    down((t) => ({ x: 0, y: Math.sin(t * 40) * 0.9 }));
    expect(bowl.now.mix!.progress).toBeCloseTo(1 / 3);
    down((t) => ({ x: 0.3, y: -0.7 + t * 2.6 }));
    expect(bowl.now.mix!.progress).toBeCloseTo(2 / 3);
    down((t) => ({ x: -0.3, y: -0.7 + t * 2.6 }));
    expect(bowl.now).toMatchObject({ mix: null, sugar: true });
  });

  it('finishes only the rest of a sugar stripe after reopening mid-stroke', () => {
    const bowl = new Bowl();
    const { way, stripes } = TUNING.mix.sugar;
    bowl.session.startMix('sugar', bowl.ms);
    bowl.session.press(still(), bowl.ms);
    bowl.session.move({ x: way / 2, y: 0 }, bowl.ms);
    const back = bowl.reload();
    back.session.press(still(), back.ms);
    back.session.move({ x: way, y: 0 }, back.ms);
    expect(back.now.mix!.progress).toBeCloseTo(1 / stripes);
  });

  it('cracks each sesame seed only once, even after reopening the bowl', () => {
    const { seeds } = TUNING.mix.sesame;
    let bowl = new Bowl();
    bowl.session.startMix('sesame', bowl.ms);
    bowl.session.press({ x: 0, y: -0.95 }, bowl.ms);
    expect(bowl.now).toMatchObject({ cracked: 0, mix: { progress: 0 } });
    bowl.session.move(seeds[0]!, bowl.ms);
    const one = bowl.now.mix!.progress;
    expect(one).toBeGreaterThan(0);
    // A second time over the same seed brings nothing.
    bowl = bowl.reload();
    bowl.session.press(seeds[0]!, bowl.ms);
    expect(bowl.now.mix!.progress).toBe(one);
    for (const seed of seeds) bowl.session.move(seed, bowl.ms);
    expect(bowl.now).toMatchObject({ mix: null, sesame: true });
    expect(kindOf(bowl.now)).toBe('sesame');
  });

  it('presses a lemon by turning it back and forth, and not by going round and round', () => {
    const [round, both] = [new Bowl(), new Bowl()];
    for (const [bowl, move] of [[round, (t: number) => ({ x: Math.min(0.9, t), y: 0 })], [both, sideways]] as const) {
      bowl.session.startMix('lemon', bowl.ms);
      bowl.session.press(move(0), bowl.ms);
      bowl.run(3, move);
    }
    expect(round.now.lemon).toBe(false);
    expect(both.now).toMatchObject({ mix: null, lemon: true });
    expect(kindOf(both.now)).toBe('lemon');
  });

  it('remembers the last lemon turn and the distance into the next one', () => {
    const { sweep, turns } = TUNING.mix.lemon;
    let bowl = new Bowl();
    bowl.session.startMix('lemon', bowl.ms);
    bowl.session.press(still(), bowl.ms);
    bowl.session.move({ x: sweep, y: 0 }, bowl.ms);
    bowl = bowl.reload();
    bowl.session.press(still(), bowl.ms);
    bowl.session.move({ x: sweep, y: 0 }, bowl.ms);
    expect(bowl.now.mix!.progress).toBeCloseTo(1 / turns);
    bowl.session.move({ x: sweep / 2, y: 0 }, bowl.ms);
    bowl = bowl.reload();
    bowl.session.press({ x: sweep / 2, y: 0 }, bowl.ms);
    bowl.session.move(still(), bowl.ms);
    expect(bowl.now.mix!.progress).toBeCloseTo(2 / turns);
  });

  it('squashes strawberries with a few taps on the bowl', () => {
    const bowl = new Bowl();
    bowl.session.startMix('berry', bowl.ms);
    for (let i = 0; i < TUNING.mix.berry.taps; i++) {
      expect(bowl.now.berries).toBe(0);
      bowl.session.press({ x: 0, y: 0 }, bowl.ms);
      bowl.session.release(bowl.ms);
    }
    expect(kindOf(bowl.now)).toBe('strawberry');
  });

  it('can also be done by tapping the button, and tells its steps', () => {
    for (const what of ['honey', 'roast', 'soda', 'ube', 'berry', 'sesame', 'lemon'] as const) {
      const bowl = new Bowl();
      const steps: number[] = [];
      bowl.bus.on('mix', ({ progress }) => steps.push(progress));
      for (let i = 0; i <= TUNING.mix.buttonTaps; i++) bowl.session.startMix(what, bowl.ms);
      expect(bowl.now.mix, what).toBeNull();
      expect(steps, what).toHaveLength(TUNING.mix.steps + 1);
      expect(bowl.session.startMix(what, bowl.ms), what).toBe(false);
    }
  });

  it('leaves the foam alone, and a new one takes the place of an unfinished one', () => {
    const bowl = new Bowl();
    const { foam } = bowl.now;
    bowl.session.startMix('honey', bowl.ms);
    bowl.session.press(circle(0), bowl.ms);
    bowl.run(0.4, circle);
    bowl.session.startMix('ube', bowl.ms);
    expect(bowl.now).toMatchObject({ honey: false, foam, mix: { what: 'ube', progress: 0 } });
    expect(bowl.session.takeMilk(bowl.ms)).toBe(true);
    expect(bowl.now.mix).toBeNull();
  });

  it('is given up for ice or milk, so a wrong tap can be undone', () => {
    const bowl = new Bowl();
    bowl.session.startMix('soda', bowl.ms);
    bowl.session.dropIce(bowl.ms);
    expect(bowl.now).toMatchObject({ mix: null, ice: 1 });
    const full = new Bowl();
    for (let i = 0; i < TUNING.ice.most; i++) full.session.dropIce(full.ms);
    full.session.startMix('berry', full.ms);
    expect(full.session.dropIce(full.ms)).toBe(true);
    expect(full.now).toMatchObject({ mix: null, ice: TUNING.ice.most });
    expect(full.session.dropIce(full.ms)).toBe(false);
    const other = new Bowl();
    other.session.takeMilk(other.ms);
    other.session.startMix('honey', other.ms);
    expect(other.session.takeMilk(other.ms)).toBe(true);
    expect(other.now).toMatchObject({ mix: null, phase: 'milk' });
  });

  it('can be served in the middle of it: the tea goes out as it is', () => {
    const bowl = new Bowl();
    bowl.session.startMix('soda', bowl.ms);
    expect(bowl.session.serve(bowl.ms)).toBe(true);
    expect(bowl.now.mix).toBeNull();
  });
});

describe('Sumi and the hand moves', () => {
  it('waits while the player reaches for the bowl, and helps only when nobody goes on', () => {
    for (const day of [9, 15, 18]) {
      const robot = new Robot(on(day, { upgrades: { ...all, sumiSkill: 3 } }));
      robot.playDay(() => robot.now.bowl.mix !== null);
      expect(robot.now.bowl.mix, `day ${day}`).toMatchObject({ progress: 0 });
      robot.wait(TUNING.staff.latteDelay - 0.3);
      expect(robot.now.bowl.mix, `day ${day}`).toMatchObject({ progress: 0 });
      // A little of it by hand, and it is the player's own.
      const kept = new Robot(JSON.parse(JSON.stringify(robot.run.progress)) as Progress);
      kept.run.wake();
      kept.playDay(() => kept.now.bowl.mix !== null);
      const { what } = kept.now.bowl.mix!;
      kept.run.pressStation(what, kept.ms);
      kept.run.release(kept.ms);
      kept.wait(TUNING.staff.latteDelay * 3);
      expect(kept.now.bowl.mix, `day ${day}`).toMatchObject({ what, progress: 1 / TUNING.mix.buttonTaps });
      robot.wait(0.6);
      expect(robot.now.bowl.mix).toBeNull();
      expect(kindOf(robot.now.bowl)).not.toBe('usucha');
    }
  });
});

describe('friends who come together', () => {
  it('come once on every day, all different, and with both twins or none', () => {
    for (const plan of DAYS) {
      for (const tables of [plan.tables, plan.tables + 1, plan.tables + 2]) {
        const group = friendsIn(plan.guests, tables);
        expect(group, `day ${plan.day}`).not.toBeNull();
        const names = plan.guests.slice(group!.from, group!.from + group!.count).map(({ guest }) => guest);
        expect(new Set(names).size).toBe(names.length);
        expect(names.length).toBeGreaterThanOrEqual(TUNING.rush.least);
        expect(names.filter((name) => name === 'kuri' || name === 'goma').length % 2).toBe(0);
      }
    }
  });

  it('say thank you once when all of them had tea, and nobody else comes in between', () => {
    for (const day of [1, 9, 20]) {
      const robot = new Robot(on(day));
      const news: GameEvents['rush'][] = [];
      let others = 0;
      robot.bus.on('rush', (one) => news.push(one));
      robot.bus.on('guestArrived', ({ id }) => {
        const { rush, guests } = robot.now;
        if (rush && !guests.find((guest) => guest.id === id)!.friend) others += 1;
      });
      robot.playDay();
      expect(news.map((one) => one.on), `day ${day}`).toEqual([true, false]);
      expect(news[1]!.coins).toBe(news[1]!.count * TUNING.rush.coins);
      expect(others).toBe(0);
      expect(robot.now.rush).toBeNull();
    }
  });

  it('are still together after the game was closed in the middle', () => {
    const robot = new Robot(on(9));
    robot.playDay(() => robot.now.rush?.have === 1);
    const kept = JSON.parse(JSON.stringify(robot.run.progress)) as Progress;
    const again = new Robot(kept);
    expect(again.now.rush).toEqual(robot.now.rush);
    const ends: boolean[] = [];
    again.bus.on('rush', ({ on }) => ends.push(on));
    again.playDay();
    expect(ends).toEqual([false]);
  });
});

describe('the first bowl', () => {
  const line = STORY[1]!.findIndex(({ bowl }) => bowl);
  const start = (kept?: Progress) => {
    const robot = new Robot(kept);
    while (!robot.now.tasting) robot.run.tellMore();
    return robot;
  };
  const make = (robot: Robot) => {
    const { run } = robot;
    for (let i = 0; i < TUNING.sift.taps[0]; i++) { run.pressStation('sifter', robot.ms); run.release(robot.ms); }
    run.pressStation('kettle', robot.ms);
    while (robot.now.bowl.water < TUNING.pour.fillLine) robot.wait(1 / 60);
    run.release(robot.ms);
    run.press(GOOD(0), robot.ms);
    const from = robot.ms;
    while (robot.now.bowl.foamStage < TUNING.serve.done) { robot.wait(1 / 60); run.move(GOOD((robot.ms - from) / 1000), robot.ms); }
    run.release(robot.ms);
  };

  it('comes early in the story, and the story goes on right after it', () => {
    expect(line).toBeLessThan(8);
    const robot = start();
    expect(robot.now).toMatchObject({ screen: 'service', tasting: 'make', guests: [], recipe: null });
    expect(robot.run.send(robot.ms)).toBe(false);
    make(robot);
    expect(robot.run.send(robot.ms)).toBe(true);
    robot.wait(TUNING.tasting.sipSeconds + 4);
    expect(robot.now).toMatchObject({ screen: 'story', storyLine: line + 1, tasting: null, coins: 0, served: 0 });
    expect(robot.now.tables).toHaveLength(DAYS[0]!.tables);
    while (robot.now.screen === 'story') robot.run.tellMore();
    // The player has just made one, so there is no lesson about it.
    expect(robot.now).toMatchObject({ screen: 'service', recipe: null, tasting: null });
    robot.playDay();
    expect(robot.now.screen).toBe('dayEnd');
  });

  it('starts over with its line when the game is closed, and nobody waits there alone', () => {
    const robot = start();
    make(robot);
    const kept = JSON.parse(JSON.stringify(robot.run.progress)) as Progress;
    expect(kept).toMatchObject({ day: 1, unread: true, line });
    expect(kept.now).toBeUndefined();
    expect(new DayRun(new EventBus<GameEvents>(), DAYS, kept).snapshot).toMatchObject({ screen: 'story', storyLine: line, tasting: null });
  });

  it('is made by the player also when helpers were hired long ago', () => {
    const robot = new Robot(on(2, { evening: true, best: { 1: 3, 2: 3 } }));
    expect(robot.run.visit(1)).toBe(true);
    while (!robot.now.tasting) robot.run.tellMore();
    robot.wait(5);
    expect(robot.now.bowl).toMatchObject({ phase: 'sift', powder: 0 });
    expect(robot.now.stations).toEqual(['sifter', 'kettle']);
    make(robot);
    robot.run.tapTable(0, robot.ms);
    robot.wait(TUNING.tasting.sipSeconds + 4);
    expect(robot.now.screen).toBe('story');
    robot.run.skipStory();
    expect(robot.now.stations).not.toContain('sifter');
  });
});

describe('the floor', () => {
  it('keeps Chasen and the kitten beside the tables, never in front of one', () => {
    for (const tables of [2, 3, 4, 5]) {
      const spots = Array.from({ length: tables }, (_, i) => tableSpot(i, tables));
      const stands = [homeSpot(tables), kittySpot(tables), ...spots.map((_, i) => serveSpot(i, tables))];
      for (const stand of stands) for (const table of spots) expect(Math.abs(stand.u - table.u), `${tables} tables`).toBeGreaterThan(0.075);
      expect(distance(homeSpot(tables), kittySpot(tables))).toBeGreaterThan(0.12);
    }
  });
});
