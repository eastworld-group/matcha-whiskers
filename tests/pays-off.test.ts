import { describe, expect, it } from 'vitest';
import { DAYS, EXTRAS, opensOn, PARTS, SHELVES, type DayPlan } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { GUESTS } from '../src/config/guests';
import { TUNING } from '../src/config/tuning';
import { kindOf, type Progress } from '../src/logic/DayRun';
import type { GameEvents, MixId } from '../src/shared/types';
import { onShelf } from '../src/view/eveningLayout';
import { zigzag } from './helpers';
import { MENU, Robot } from './robot';

const profiles = [
  ['slow', 6, 1.2, 0.05, 0],
  ['normal', 6, 0.5, 0.55, 0],
  ['silky', 6, 0.25, 0.9, 51],
  // Keep the three original timing runs too.
  ['two strokes', 2, 0.85, 0.55, undefined],
  ['four strokes', 4, 0.35, 0.9, undefined],
  ['quick', 6, 0.13, 0.9, undefined],
] as const;

describe('the evening shop on the whole road', () => {
  it.each(profiles)('keeps a %s player moving without a replay', (name, strokes, pause, foam, original) => {
    const robot = new Robot(undefined, foam, pause, DAYS, zigzag(0.5, strokes));
    const { run, now } = robot;
    let quiet = 0;
    let three = 0;
    const results: string[] = [];
    const seated: number[] = [];
    robot.bus.on('ordered', ({ id }) => {
      const cat = now.guests.find((one) => one.id === id)!;
      if (now.day === 2 && (cat.guest === 'kuri' || cat.guest === 'goma')) {
        expect(cat.habit).toBe('twins');
        seated.push(robot.ms);
      }
      if (cat.guest === 'postie' && now.day <= 4) expect(cat.habit).toBe(now.day === 4 ? 'hurry' : null);
    });
    for (const { day, needs } of DAYS) {
      expect(now.day).toBe(day);
      if (needs) expect(now.upgrades[needs]).toBe(1);
      if (day > 56) robot.usePairs = true;
      robot.playDay();
      if (day <= 56 && now.stars === 3) three++;
      if (day === 1) {
        expect(run.canBuy('whisk')).toBe(true);
        expect(run.canBuy('cushions')).toBe(true);
      }
      if (day === 2) {
        expect(now.trays).toHaveLength(2);
        expect(seated).toHaveLength(2);
        expect((seated[1] - seated[0]) / 1000).toBeCloseTo(TUNING.habits.twinGap, 1);
      }
      if (day >= 2 && day <= 4) {
        expect(now.goal.have).toBeGreaterThanOrEqual(now.goal.count);
        expect(now.hearts.have).toBeGreaterThanOrEqual(now.hearts.count);
      }
      const before = now.coins;
      const part = DAYS[day]?.needs;
      expect(now.nextPart).toBe(part ?? null);
      if (part) {
        expect(run.buy(part), `day ${day}, ${part}, ${now.coins} coins`).toBe(true);
      }
      const later = DAYS.find((one) => one.day > day + 1 && one.needs);
      expect(now.laterPart).toEqual(later ? { id: later.needs, day: later.day - 1 } : null);
      if (later?.needs) expect(run.buy(later.needs)).toBe(false);
      // The cheapest step wins, with ties in tab order.
      const tools = SHELVES.flatMap(({ id }) => onShelf(id, day, now.upgrades));
      for (;;) {
        const next = tools.filter(({ id }) => run.canBuy(id)).sort((a, b) => run.costOf(a.id)! - run.costOf(b.id)!)[0];
        if (!next) break;
        expect(run.buy(next.id)).toBe(true);
      }
      for (const { id } of [...GARDEN, ...HOUSE]) {
        if (!run.canPlant(id)) continue;
        expect(run.plant(id)).toBe(true);
      }
      quiet = now.coins < before ? 0 : quiet + 1;
      if (day > 56) results.push(`${day}: ${now.stars}★ ${now.earned} coins (${before - now.coins} spent, ${now.coins} left) goal ${now.goal.have}/${now.goal.count}`);
      if (day > 56 && original !== undefined) {
        expect(quiet, `day ${day}`).toBe(0);
        expect(now.goal.have, `day ${day}`).toBeGreaterThanOrEqual(now.goal.count);
      } else expect(quiet, `day ${day}`).toBeLessThanOrEqual(day > 56 ? 1 : 2);
      if (day < DAYS.length) expect(run.openNext(), `after day ${day}`).toBe(true);
    }
    if (original !== undefined) {
      expect(three).toBe(original);
      console.log(name, three, results.join(' | '));
    }
  });
});

const parts = (day: number) => Object.fromEntries(DAYS.filter((one) => one.day <= day && one.needs).map(({ needs }) => [needs!, 1]));
const evening = (day: number, upgrades: Progress['upgrades'] = parts(day)) =>
  new Robot({ day: 1, evening: true, coins: 50000, best: { 1: 2, [day]: 2 }, upgrades });

it('uses the farthest finished evening for each step and each house piece, even on a replay', () => {
  const all = parts(DAYS.length);
  for (const extra of EXTRAS) {
    const { id, effects } = extra;
    for (let level = 0; level < effects.length; level++) {
      const day = opensOn(extra, level);
      const owned = { ...all, [id]: level };
      if (day > 1) expect(evening(day - 1, owned).run.buy(id), id).toBe(false);
      if (extra.with) expect(evening(day, { ...owned, [extra.with]: 0 }).run.buy(id), id).toBe(false);
      expect(evening(day, owned).run.buy(id), id).toBe(true);
    }
  }
  for (const { id, from } of HOUSE) {
    expect(evening(from - 1).run.plant(id)).toBe(false);
    expect(evening(from).run.plant(id)).toBe(true);
  }
});

it('keeps old purchases and recorded seals, even before their new dates', () => {
  const upgrades = Object.fromEntries([...PARTS, ...EXTRAS].map(({ id }) => [id, TUNING.upgrades[id].costs.length]));
  const tonight = { earned: 100, seals: 1, have: 0, foam: 0, hearts: 0, foamOf: 2, heartsOf: 1 };
  for (const { day } of DAYS) {
    const saved: Progress = { day, evening: true, coins: 36, best: { [day]: 1 }, upgrades, tonight, garden: ['sign'] };
    const { run, now } = new Robot(saved);
    expect(run.progress).toMatchObject(saved);
    expect(now).toMatchObject({ day, coins: 36, stars: 1, nextPart: null, laterPart: null, garden: { sign: true } });
  }
});

it('keeps the twins together and a step apart even when a free table is tapped on day 2', () => {
  const robot = new Robot({ day: 2, evening: false, upgrades: parts(2), best: { 1: 2 }, coins: 0, learned: MENU });
  const { run, now } = robot;
  run.skipStory();
  robot.wait(15);
  const free = () => now.tables.findIndex((table) => table.state === 'free');
  expect(now.guests.filter((cat) => cat.stage === 'line').map((cat) => cat.guest)).toEqual(['kuri', 'goma']);
  expect(free()).toBe(1);
  expect(run.tapTable(free(), robot.ms)).toBe(false);
  robot.playDay(() => now.guests.some((cat) => cat.guest === 'kuri' && cat.stage === 'walking'));
  expect(free()).toBeGreaterThanOrEqual(0);
  expect(run.tapTable(free(), robot.ms)).toBe(false);
  robot.wait(TUNING.habits.twinGap + 0.1);
  expect(now.guests.find((cat) => cat.guest === 'goma')?.stage).toBe('walking');
});

it.each([2, 4])('keeps a live day %i and its seated guests through a reload', (day) => {
  const robot = new Robot({ day, evening: false, upgrades: parts(day), best: { [day - 1]: 2 }, coins: 40, learned: MENU });
  robot.playDay(() => robot.now.guests.some((cat) => cat.guest === 'goma' && cat.stage === 'waiting'));
  const saved: Progress = JSON.parse(JSON.stringify(robot.run.progress));
  if (day === 2) {
    // In the old game the twins were already sitting here without a wish.
    for (const cat of saved.now!.guests) if (cat.habit === 'twins') cat.habit = null;
  }
  const back = new Robot(day === 2 ? { ...saved, friends: { kasa: 1 } } : saved);
  expect(back.run.resumed).toBe(true);
  expect(back.now).toMatchObject({ day, coins: robot.now.coins, stars: robot.now.stars, guests: saved.now!.guests });
  back.playDay();
  expect(back.now.screen).toBe('dayEnd');
  expect(back.now.hearts.have).toBeGreaterThanOrEqual(back.now.hearts.count);
  expect(back.run.openNext()).toBe(true);
});

it('gives a green cup no silky star, and a gold one counts for the star and the goal', () => {
  const robot = new Robot();
  robot.playDay();
  expect(robot.now).toMatchObject({ foam: { have: 0, count: 2 }, goal: { feat: 'silky', have: 0, count: 1 }, stars: 1 });
  expect(robot.run.progress.feats?.silky ?? 0).toBe(0);
  robot.run.goHome();
  expect(robot.now.tasks.find(({ id }) => id === 'silky-5')?.have).toBe(0);
  const gold = new Robot(undefined, 0.9);
  gold.playDay();
  expect(gold.now).toMatchObject({ foam: { have: 5, count: 2 }, goal: { have: 5 }, stars: 3 });
});

it('keeps Kaede’s wish within the length of the other guest book wishes', () => {
  expect(GUESTS.kaede.wish).toBe('Add the flavour with your own paws');
  expect(GUESTS.kaede.wish.length).toBeLessThanOrEqual(GUESTS.mochi.wish.length);
});

const mixes: MixId[] = ['soda', 'berry', 'roast', 'honey', 'ube', 'sugar', 'sesame', 'lemon', 'chestnut', 'apple'];
const counter = (what: MixId): DayPlan[] => [{
  ...DAYS[0], stations: ['sifter', 'kettle', 'ice', 'milk', what],
  guests: [{ guest: 'kasa', drink: 'usucha' }, { guest: 'mochi', drink: 'chestnut', after: 1 }],
}];

function inProgress(what: MixId, started = true) {
  const robot = new Robot({ day: 1, best: {}, evening: false, coins: 0, upgrades: { tyres: 1 }, learned: MENU }, 0.55, 0.35, counter(what));
  const { run, now } = robot;
  const green = () => now.bowl.phase === 'whisk' && now.bowl.foamStage >= TUNING.serve.done;
  robot.playDay(green);
  run.release(robot.ms);
  expect(run.tapTray(0, robot.ms)).toBe(true);
  robot.playDay(green);
  run.release(robot.ms);
  expect(run.tapTable(0, robot.ms)).toBe(true);
  expect(now.target).toBe(0);
  run.pressStation(what, robot.ms);
  if (started) run.pressStation(what, robot.ms);
  expect(now.bowl.mix?.progress).toBe(started ? 1 / TUNING.mix.buttonTaps : 0);
  return robot;
}

it.each(['ice', 'milk', 'plant'] as const)('protects a mix before the first stroke but lets %s undo it', (undo) => {
  const { run, now, ms } = inProgress('honey', false);
  expect(run.send(ms)).toBe(false);
  expect(run.tapTray(1, ms)).toBe(false);
  expect(now.bowl.mix).toMatchObject({ what: 'honey', progress: 0 });
  if (undo === 'plant') {
    expect(run.pourOut(ms)).toBe(false);
    expect(run.pourOut(ms)).toBe(true);
  } else {
    run.pressStation(undo, ms);
    expect(now.bowl).toMatchObject(undo === 'ice' ? { ice: 1 } : { phase: 'milk' });
  }
  expect(now.bowl.mix).toBeNull();
});

it.each(mixes)('restores unfinished %s and protects it from the paw and empty tray until finished', (what) => {
  const first = inProgress(what);
  const robot = new Robot(JSON.parse(JSON.stringify(first.run.progress)), 0.55, 0.35, counter(what));
  const { run, now, ms } = robot;
  expect(run.resumed).toBe(true);
  expect(now.bowl.mix).toEqual(first.now.bowl.mix);
  expect(now.bowl.cracked).toBe(first.now.bowl.cracked);
  const warnings: GameEvents['notYet'][] = [];
  robot.bus.on('notYet', (one) => warnings.push(one));
  const before = structuredClone(now.bowl);
  expect(run.send(ms)).toBe(false);
  expect(run.tapTray(1, ms)).toBe(false);
  expect(warnings).toEqual([{ what: 'mix' }, { what: 'mix' }]);
  expect(now.trays[1]).toBeNull();
  expect(now.rail).toHaveLength(0);
  expect(run.tapTray(0, ms)).toBe(true);
  expect(now.rail[0]).toMatchObject({ item: 'usucha', table: 0 });
  expect(now.bowl).toEqual(before);
  for (let i = 0; i < TUNING.mix.buttonTaps && now.bowl.mix; i++) run.pressStation(what, ms);
  expect(now.bowl.mix).toBeNull();
  expect(kindOf(now.bowl)).not.toBe('usucha');
});

it.each([
  ['an unknown move', { what: 'x' }], ['too far', { progress: 7 }], ['no number', { progress: null }], ['a lost stripe', { stripe: undefined }], ['odd seeds', { cracked: 'all' }],
])('lets go of a damaged hand move and keeps the game (%s)', (_, damage) => {
  const saved = JSON.parse(JSON.stringify(inProgress('honey').run.progress));
  Object.assign(saved.now.bowl.mixing, damage);
  const { run, now, ms } = new Robot(JSON.parse(JSON.stringify(saved)), 0.55, 0.35, counter('honey'));
  expect(run.resumed).toBe(true);
  expect(now.bowl.mix).toBeNull();
  expect(now.bowl.foam).toBe(saved.now.bowl.foam);
  run.pressStation('honey', ms);
  expect(now.bowl.mix).toMatchObject({ what: 'honey' });
});

it('lets go of a damaged drawing and keeps the game', () => {
  const saved = JSON.parse(JSON.stringify(inProgress('chestnut').run.progress));
  saved.now.bowl.drawn = 40;
  const { run, now } = new Robot(saved, 0.55, 0.35, counter('chestnut'));
  expect(run.resumed).toBe(true);
  expect(now.bowl.mix).toBeNull();
});

it('resumes piping with the same drawing and target, and can finish the order', () => {
  const robot = inProgress('chestnut');
  expect(robot.run.tapTable(1, robot.ms)).toBe(true);
  robot.run.pressStation('chestnut', robot.ms);
  const saved = robot.run.progress;
  expect(saved.now!.bowl!.drawn).toBe(robot.now.bowl.mix!.progress);
  expect(saved.now!.bowl!.mixing).toBeUndefined();
  const { run, now, ms } = new Robot(JSON.parse(JSON.stringify(saved)), 0.55, 0.35, counter('chestnut'));
  expect(run.resumed).toBe(true);
  expect(now.target).toBe(1);
  expect(now.bowl.mix).toEqual(robot.now.bowl.mix);
  expect(run.send(ms)).toBe(false);
  expect(run.tapTray(1, ms)).toBe(false);
  expect(saved.now!.bowl!.cream!.length).toBeGreaterThan(0);
  expect(run.progress.now!.bowl!.cream).toEqual(saved.now!.bowl!.cream);
  for (let i = 0; i < TUNING.mix.buttonTaps && now.bowl.mix; i++) run.pressStation('chestnut', ms);
  expect(run.send(ms)).toBe(true);
  expect(now.rail[0]).toMatchObject({ item: 'chestnut', table: 1 });
});
