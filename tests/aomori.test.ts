import { describe, expect, it } from 'vitest';
import { DAYS, NIGHT, specialOn, recipeFor, type DayPlan, type Visitor } from '../src/config/content';
import { GUESTS } from '../src/config/guests';
import { TUNING } from '../src/config/tuning';
import { fits } from '../src/logic/drawWish';
import { isDrink, kindOf, type Progress } from '../src/logic/DayRun';
import { Session } from '../src/logic/Session';
import { EventBus } from '../src/shared/events';
import type { DrawWish, GameEvents, GuestId } from '../src/shared/types';
import { circle, GOOD, Player } from './helpers';
import { MENU, Robot } from './robot';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const around = circle(0.68, 1);
const tea = (guest: GuestId): Visitor => ({ guest, drink: 'usucha', after: 1 });
const plan = (guests: readonly Visitor[], lanterns = false): DayPlan => ({
  ...DAYS[62]!, guests, lanterns,
});
function open(today: DayPlan, upgrades: Progress['upgrades'] = {}, saved?: Progress) {
  const robot = new Robot(saved ?? { day: today.day, evening: false, coins: 0, best: {}, learned: MENU,
    upgrades: { cake: 1, grill: 1, iron: 1, soba: 1, sumi: 1, sobaSkill: 3, ...upgrades } }, 0.55, 0.35, [today]);
  if (saved) expect(robot.run.resumed).toBe(true);
  robot.run.skipStory();
  return robot;
}
function until(robot: Robot, ready: () => boolean) {
  for (let i = 0; i < 800 && !ready(); i++) robot.wait(0.05);
  expect(ready()).toBe(true);
}
function green(robot: Robot) {
  until(robot, () => robot.now.target >= 0 && robot.now.bowl.phase === 'whisk' && robot.now.bowl.foamStage >= TUNING.serve.done);
}
function send(robot: Robot, guest: GuestId) {
  green(robot);
  const table = robot.now.guests.find(g => g.guest === guest)!.table;
  robot.run.tapTable(table, robot.ms);
  expect(robot.run.send(robot.ms)).toBe(true);
}

describe('apple ribbons', () => {
  function start() {
    const bus = new EventBus<GameEvents>();
    const session = new Session(bus);
    session.bringBack(new Player().toWhisk().whisk(GOOD, 3).session.kept!);
    const cuts: boolean[] = [];
    bus.on('peeled', ({ whole }) => cuts.push(whole));
    session.startMix('apple', 0);
    return { session, cuts, bowl: session.snapshot };
  }

  it.each([1, -1])('keeps the entire ribbon in direction %i, including a wobble and a reload', sign => {
    const { session, bowl } = start();
    session.press(around(0), 0);
    for (let i = 1; i <= 32; i++) session.move(around(sign * i / 32), i);
    expect(bowl.peel!.turn).toBeCloseTo(sign);
    const length = bowl.peel!.ribbon;
    session.move(around(sign * 0.96), 33);
    expect(bowl.peel).toMatchObject({ ribbon: length, cut: 0 });
    const next = start();
    next.session.bringBack(copy(session.kept!));
    expect(next.bowl.peel).toEqual(bowl.peel);
    next.session.press(around(sign * 0.96), 34);
    next.session.move(around(sign), 35);
    expect(next.bowl.mix!.progress).toBeCloseTo(1 / TUNING.mix.apple.turns);
    for (let i = 1; i <= 64; i++) next.session.move(around(sign * i / 32), 35 + i);
    next.session.release(100);
    expect(next.cuts).toEqual([true]);
    expect(next.bowl).toMatchObject({ peel: null, mix: null });
    expect(kindOf(next.bowl)).toBe('usucha');
  });

  it('ignores the centre, drops only the hanging ribbon, and accepts short button ribbons', () => {
    const { session, bowl, cuts } = start();
    const tiny = circle(0.04, 1);
    session.press(tiny(0), 0);
    for (let i = 1; i <= 60; i++) session.move(tiny(i / 12), i);
    expect(bowl.mix!.progress).toBe(0);
    session.move(around(0), 61);
    for (let i = 1; i <= 12; i++) session.move(around(i / 12), 61 + i);
    session.release(74);
    expect(bowl.peel).toMatchObject({ ribbon: 0, cut: 1 });
    expect(bowl.mix!.progress).toBeCloseTo(1 / TUNING.mix.apple.turns);
    session.press(around(0), 75);
    session.move(around(-0.2), 76);
    expect(bowl.peel!.ribbon).toBeCloseTo(0.2 / TUNING.mix.apple.turns);
    session.release(77);
    for (let i = 0; bowl.peel && i < TUNING.mix.buttonTaps; i++) session.startMix('apple', 80);
    expect(bowl).toMatchObject({ mix: null, peel: null });
    expect(cuts.length).toBeGreaterThan(2);
    expect(cuts.every(cut => !cut)).toBe(true);
  });

  it('keeps the tea and progress if the ribbon was damaged', () => {
    const { session, bowl } = start();
    session.press(around(0), 0);
    session.move(around(0.25), 1);
    const saved = copy(session.kept!);
    session.bringBack({ ...saved, peel: { ...saved.peel!, turn: Infinity, cut: -1 } });
    expect(bowl.peel).toEqual({ turn: 0, ribbon: 0, cut: 1 });
    expect(bowl.mix!.progress).toBeCloseTo(0.25 / TUNING.mix.apple.turns);
    expect(bowl.foam).toBe(saved.foam);
    expect(session.dropIce(2)).toBe(false);
    expect(bowl.peel).not.toBeNull();
  });
});

describe('the sweet of the place', () => {
  const pies: DayPlan = {
    ...DAYS[56]!, lanterns: false, kitten: 0,
    guests: [{ ...tea('yama'), sweet: 'pie' }, { ...tea('ringo'), sweet: 'pie' }],
  };
  const peel = (r: Robot, flower = true) => {
    r.run.pressStation('apple', r.ms);
    expect(r.now.bowl.peel).not.toBeNull();
    if (flower) {
      r.run.press(around(0), r.ms);
      for (let i = 1; i <= 44; i++) r.run.move(around(i / 16), r.ms);
      r.run.release(r.ms);
    } else for (let i = 0; i < TUNING.mix.buttonTaps; i++) r.run.pressStation('apple', r.ms);
    expect(r.now.bowl.mix).toBeNull();
  };

  it.each([
    [23, 23, 'cake'], [24, 25, 'ricecake'], [26, 28, 'takoyaki'],
    [45, 49, 'maplecake'], [50, 50, 'cake'], [51, 56, 'pie'],
  ] as const)('stocks the stand on days %i through %i with %s', (first, last, item) => {
    for (let day = first; day <= last; day++) {
      expect(open(DAYS[day - 1]!).now.cake?.item, 'day ' + day).toBe(item);
    }
  });

  it('serves only today’s stand item and keeps every order on the counter', () => {
    for (const day of DAYS) {
      const special = specialOn(day);
      const sweets = day.guests.filter(g => g.sweet && g.sweet !== 'taiyaki' && g.sweet !== 'dango');
      for (const guest of sweets) expect(guest.sweet, `day ${day.day}`).toBe(special?.item ?? 'cake');
      expect(day.stations.includes('apple')).toBe(special?.made === 'peel');
      if (day.day <= 56) continue;
      const count = day.stop === 'aomori' ? [6, 7, 8] : [4, 5, 6];
      expect(count).toContain(sweets.length);
      if (day.day <= 58) expect(day.guests.slice(0, 2).map(g => g.sweet)).toEqual(['pie', 'pie']);
      if (day.day === 60 || day.day === 61) expect(day.guests.filter(g => g.draw)).toHaveLength(day.day === 60 ? 7 : 3);
    }
  });

  const partsThrough57 = Object.fromEntries(DAYS.slice(0, 57).filter(d => d.needs).map(d => [d.needs!, 1]));

  it('teaches the ready pie on day 51 and peeling on day 57', () => {
    const r = new Robot({ day: 51, evening: false, coins: 0, best: {},
      upgrades: partsThrough57,
      learned: MENU.filter(item => item !== 'pie' && item !== 'readyPie') });
    r.run.skipStory();
    expect(r.now.day).toBe(51);
    expect(r.now.recipe).toMatchObject({ item: 'pie', fresh: true });
    expect(recipeFor('pie', r.now.stop).steps.map(step => step.icon)).toEqual(['pie-3', 'pie']);
    r.run.closeRecipe();
    expect(r.run.progress.learned).toContain('readyPie');
    expect(r.run.progress.learned).not.toContain('pie');
    for (let day = 51; day < 57; day++) {
      expect(r.now.recipe).toBeNull();
      r.playDay();
      expect(r.run.openNext()).toBe(true);
      r.run.skipStory();
    }
    expect(r.now.day).toBe(57);
    expect(r.now.recipe).toMatchObject({ item: 'pie', fresh: true });
    expect(recipeFor('pie', r.now.stop).steps[0]!.icon).toBe('apple-crate');
    r.run.closeRecipe();
    expect(r.run.progress.learned).toEqual(expect.arrayContaining(['readyPie', 'pie']));
  });

  it('shows the ready page once to an old save that knows how to peel', () => {
    const today = DAYS[50]!;
    const r = new Robot({ day: 51, evening: false, coins: 0, best: {}, upgrades: partsThrough57,
      learned: MENU.filter(item => item !== 'readyPie') });
    r.run.skipStory();
    expect(r.now.recipe).toMatchObject({ item: 'pie', fresh: true });
    r.run.closeRecipe();
    expect(r.now.recipe).toBeNull();
    expect(r.run.progress.learned).toEqual(expect.arrayContaining(['pie', 'readyPie']));
    expect(open(today, {}, copy(r.run.progress)).now.recipe).toBeNull();
  });

  it('shows the four steps once when peeling first appears, even across a reload', () => {
    const r = new Robot({ day: pies.day, evening: false, coins: 0, best: {}, upgrades: { cake: 1 },
      learned: MENU.filter(item => item !== 'pie') }, 0.55, 0.35, [pies]);
    r.run.skipStory();
    expect(r.now.recipe).toMatchObject({ item: 'pie', fresh: true });
    expect(recipeFor('pie', pies.stop).steps).toHaveLength(4);
    r.run.closeRecipe();
    expect(r.now.recipe).toBeNull();
    expect(open(pies, {}, copy(r.run.progress)).now.recipe).toBeNull();
  });

  it('lets another place offer ready pies by changing only its data', () => {
    const ready = { ...DAYS[50]!, guests: pies.guests };
    const r = open(ready);
    expect(r.now.stations).not.toContain('apple');
    expect(recipeFor('pie', ready.stop).steps.some(step => step.icon === 'apple-crate')).toBe(false);
    expect(r.now.cake).toMatchObject({ item: 'pie', slices: 3, flowers: 0 });
    r.playDay();
    expect(r.run.progress.made?.pie).toBe(2);
    expect(r.run.progress.feats?.special).toBe(2);
  });

  it.each(['empty', 'water', 'half whisked', 'taste', 'silky'])('leaves the %s bowl alone through a whole peel', stage => {
    const r = open(pies, { soba: 0, sumi: 0 });
    if (stage !== 'empty') {
      for (let i = 0; i < TUNING.sift.taps[0]; i++) {
        r.run.pressStation('sifter', r.ms);
        r.run.release(r.ms);
      }
      expect(r.run.pressStation('kettle', r.ms)).toBe(true);
      until(r, () => r.now.bowl.water >= (stage === 'water' ? 0.1 : TUNING.pour.fillLine));
      r.run.release(r.ms);
    }
    if (stage === 'half whisked' || stage === 'taste' || stage === 'silky') {
      r.run.press(GOOD(0), r.ms);
      for (let i = 1; i <= (stage === 'half whisked' ? 35 : 300); i++) {
        r.wait(1 / 60);
        r.run.move(GOOD(i / 60), r.ms);
      }
      r.run.release(r.ms);
    }
    if (stage === 'half whisked') {
      expect(r.now.bowl.foam).toBeGreaterThan(0);
      expect(r.now.bowl.foamStage).toBeLessThan(TUNING.serve.done);
    }
    if (stage === 'taste') {
      r.run.pressStation('ice', r.ms);
      expect(kindOf(r.now.bowl)).toBe('iced');
    }
    if (stage === 'silky') expect(r.now.bowl.foamStage).toBe(3);
    const before = structuredClone(r.now.bowl);
    peel(r);
    expect(r.now.bowl).toEqual(before);
    r.wait(3);
    expect(r.now.cake).toMatchObject({ item: 'pie', slices: 2, flowers: 2 });
    expect(r.run.progress.feats?.peel).toBe(1);
  });

  it('rests a running kettle even with both helpers and resumes the same pour', () => {
    const r = open(pies);
    until(r, () => r.now.bowl.phase === 'pour' && r.now.bowl.water > 0);
    const water = r.now.bowl.water;
    r.run.pressStation('apple', r.ms);
    r.wait(6);
    expect(r.now.bowl.water).toBe(water);
    for (let i = 0; i < TUNING.mix.buttonTaps; i++) r.run.pressStation('apple', r.ms);
    r.wait(0.1);
    expect(r.now.bowl.water).toBeGreaterThan(water);
  });

  it('remembers the ribbon, the baking batch, the stand and each parcel through reloads', () => {
    let r = open(pies, { sumiSkill: 3 });
    const reopen = () => { r = open(pies, {}, copy(r.run.progress)); };
    r.run.pressStation('apple', r.ms);
    r.run.press(around(0), r.ms);
    for (let i = 1; i <= 16; i++) r.run.move(around(i / 16), r.ms);
    const ribbon = copy(r.now.bowl.peel);
    reopen();
    r.wait(5);
    expect(r.now.bowl.peel).toEqual(ribbon);
    r.run.press(around(1), r.ms);
    for (let i = 17; i <= 44; i++) r.run.move(around(i / 16), r.ms);
    r.run.release(r.ms);
    r.wait(0.3);
    const progress = r.now.cake!.progress;
    expect(progress).toBeGreaterThan(0);
    reopen();
    expect(r.now.cake!.progress).toBe(progress);
    until(r, () => r.now.cake!.slices === 2);
    reopen();
    expect(r.now.cake!.flowers).toBe(2);
    expect(r.run.tapCake(r.ms)).toBe(true);
    expect(r.now.rail[0]).toMatchObject({ item: 'pie', whole: true });
    reopen();
    until(r, () => r.now.guests.some(g => g.order.some(p => p.served && p.item === 'pie')));
    expect(r.now.guests.flatMap(g => g.order).find(p => p.item === 'pie' && p.served)?.whole).toBe(true);
    expect(r.now.cake!.flowers).toBe(1);
    expect(r.run.tapCake(r.ms)).toBe(true);
    expect(r.now.rail[0]?.whole).toBe(true);
    expect(r.run.progress.feats).toMatchObject({ peel: 1, special: 2 });
  });

  it('refuses the crate during mixing, baking and at capacity, and sends flowers first', () => {
    const r = open(pies);
    const refused: string[] = [];
    r.bus.on('notYet', ({ what }) => refused.push(what));
    expect(r.run.tapCake(r.ms)).toBe(false);
    green(r);
    r.run.pressStation('honey', r.ms);
    r.run.pressStation('apple', r.ms);
    expect(r.now.bowl.mix?.what).toBe('honey');
    r.run.pressStation('milk', r.ms);
    peel(r, false);
    r.run.pressStation('apple', r.ms);
    r.wait(3);
    expect(r.now.cake).toMatchObject({ slices: 2, flowers: 0 });
    peel(r);
    r.wait(3);
    expect(r.now.cake).toMatchObject({ slices: 3, flowers: 1 });
    r.run.pressStation('apple', r.ms);
    expect(refused).toEqual(['cake', 'station', 'station', 'station']);
    expect(r.run.tapCake(r.ms)).toBe(true);
    expect(r.now.rail[0]?.whole).toBe(true);
    expect(r.now.cake).toMatchObject({ slices: 2, flowers: 0 });
  });

  it('lets Sumi bake plain pies only for a waiting order at an empty stand and an idle bowl', () => {
    const r = open(pies, { sumiSkill: 3 });
    r.run.press(around(0), r.ms);
    r.wait(8);
    expect(r.now.cake).toMatchObject({ slices: 0, progress: 0 });
    r.run.release(r.ms);
    until(r, () => !!r.now.cake?.slices);
    expect(r.now.cake).toMatchObject({ slices: 2, flowers: 0 });
    r.wait(8);
    expect(r.now.cake!.slices).toBe(2);
    expect(r.run.progress.feats?.peel).toBeUndefined();
  });

  it.each([50, 51, 57, 62])('applies the oven and cake stand independently on day %i', day => {
    const plan = DAYS[day - 1]!;
    const special = specialOn(plan);
    const item = special?.item ?? 'cake';
    const today: DayPlan = { ...plan, lanterns: false, kitten: 0, guests: [{ ...tea('kasa'), sweet: item }] };
    function pay(oven: number, cakeTaste = 0, flower = false) {
      const r = open(today, { oven, cakeUp: 2, cakeTaste });
      expect(r.now.cake!.most).toBe(5 + Number(oven >= 2 && item !== 'cake'));
      if (special?.made === 'peel') {
        peel(r, flower);
        r.wait(TUNING.cake.pies.bakeSeconds[2] + 0.05);
        expect(r.now.cake!.slices).toBe(2);
      }
      green(r);
      expect(r.run.tapCake(r.ms)).toBe(true);
      expect(r.run.send(r.ms)).toBe(true);
      r.playDay();
      return r.now.earned;
    }
    const base = pay(0);
    for (const [level, bonus] of [0, 3, 3, 8].entries()) {
      const price = base + (item === 'cake' ? 0 : bonus);
      expect(pay(level)).toBe(price);
      expect(pay(level, 2)).toBe(price + (day < 57 ? 8 : 0));
    }
    if (special?.made === 'peel') expect(pay(0, 0, true)).toBe(base + TUNING.coins.flower);
  });

  it('refills an empty zunda stand like cake and serves paired bowls on star night', () => {
    const today = { ...plan([tea('kasa'), tea('nami'), tea('sasa')].map(g => ({ ...g, sweet: 'zunda' as const }))), kitten: 0 };
    const r = open(today);
    until(r, () => r.now.guests.filter(g => g.stage === 'waiting').length === 3);
    for (let i = 0; i < 3; i++) expect(r.run.tapCake(r.ms)).toBe(true);
    r.wait(1);
    expect(r.now.cake!.progress).toBeCloseTo(1 / TUNING.cake.bakeSeconds[0]);
    r.wait(TUNING.cake.bakeSeconds[0]);
    expect(r.now.cake).toMatchObject({ slices: 3, flowers: 0, progress: 0 });
    const stars = open(DAYS[62]!, { yoke: 1, trays: 1 });
    stars.usePairs = true;
    stars.playDay();
    expect(stars.now.goal.have).toBeGreaterThanOrEqual(4);
    expect(stars.now.served).toBe(stars.now.totalGuests);
  });
});

describe('drawing wishes', () => {
  const asks = (draw?: DrawWish) => plan([{ guest: 'kasa', drink: 'chestnut', draw }], true);
  const arc = (radius: number, from = 0, to = 1, y = 0, x = 0) =>
    Array.from({ length: 61 }, (_, i) => {
      const a = (from + (to - from) * i / 60) * Math.PI * 2;
      return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
    }).flat();
  const dots = [[-0.5, 0], [0, 0], [0.5, 0]];
  const stripes = [-0.4, 0, 0.4].map(y => [-0.6, y, 0, y + 0.2, 0.6, y + 0.15]);
  const zigzag = [-0.6, -0.4, 0.6, -0.2, -0.6, 0.1, 0.6, 0.4];
  const slip = [0.4, 0.6, 0.45, 0.6];
  function stroke(r: Robot, path: number[]) {
    r.run.press({ x: path[0]!, y: path[1]! }, r.ms);
    for (let i = 2; i < path.length; i += 2) r.run.move({ x: path[i]!, y: path[i + 1]! }, r.ms);
    r.run.release(r.ms);
  }

  it.each([
    ['off centre', [arc(0.35, 0, 1, -0.2)]], ['small', [arc(0.12)]], ['rim', [arc(1)]],
    ['one fifth open', [arc(0.7, 0, 0.8)]], ['twice', [arc(0.36, 0, 2)]],
    ['two halves', [arc(0.6, 0, 0.5), arc(0.6, 1, 0.5)]],
    ['three arcs', [arc(0.5, 0, 0.33), arc(0.5, 0.33, 0.66), arc(0.5, 0.66, 1)]],
    ['after slips', [slip, slip, arc(0.35, 0, 1, -0.2)]],
    ['after three dabs', [...dots, arc(0.4)]],
  ] as const)('finishes a ring on release %s', (_, paths) => {
    const r = open(asks('ring'));
    green(r);
    r.run.pressStation('chestnut', r.ms);
    for (const path of paths) {
      expect(r.now.bowl.chestnut).toBe(false);
      stroke(r, path);
    }
    expect(r.now.bowl.chestnut).toBe(true);
    expect(r.now.hearts.have).toBe(0);
    expect(r.run.send(r.ms)).toBe(true);
    expect(r.run.progress.feats?.drawing).toBe(1);
    expect(r.now.hearts.have).toBe(1);
    expect(r.now.friends.kasa).toBe(1);
  });

  it('waits for release before stopping early, and still judges a ring that empties the bag', () => {
    for (const radius of [0.5, 1]) {
      const r = open(asks('ring'));
      green(r);
      r.run.pressStation('chestnut', r.ms);
      const path = circle(radius, 1);
      r.run.press(path(0), r.ms);
      for (let i = 1; i <= 60; i++) r.run.move(path(i / 60), r.ms);
      expect(r.now.bowl.chestnut).toBe(radius === 1);
      r.run.release(r.ms);
      expect(r.now.bowl.chestnut).toBe(true);
      expect(r.run.send(r.ms)).toBe(true);
      expect(r.run.progress.feats?.drawing).toBe(1);
    }
  });

  it('does not mistake a stripe, zigzag, stripes or dabs for a ring', () => {
    for (const paths of [[stripes[0]!], [zigzag], stripes, dots, [arc(0.6, 0, 0.5)]]) {
      const r = open(asks('ring'));
      green(r);
      r.run.pressStation('chestnut', r.ms);
      for (const path of paths) stroke(r, path);
      expect(r.now.bowl.mix?.what).toBe('chestnut');
    }
    expect(fits(zigzag, [0], 'stripes')).toBe(true);
    expect(fits(zigzag.slice(0, 6), [0], 'stripes')).toBe(false);
    expect(fits(arc(0.4, 0, 2), [0], 'stripes')).toBe(false);
  });

  it('allows wobble, slant and slips between stripes, or one unbroken zigzag', () => {
    for (const paths of [[...dots, stripes[0]!, slip, stripes[1]!, slip, stripes[2]!], [zigzag]]) {
      const r = open(asks('stripes'));
      green(r);
      r.run.pressStation('chestnut', r.ms);
      for (const path of paths) {
        expect(r.now.bowl.chestnut).toBe(false);
        stroke(r, path);
      }
      expect(r.now.bowl.chestnut).toBe(true);
    }
  });

  it('allows little circles and a long slip while dabbing', () => {
    const r = open(asks('dots'));
    green(r);
    r.run.pressStation('chestnut', r.ms);
    for (const path of [arc(0.09, 0, 1, 0, -0.5), stripes[0]!, arc(0.12), arc(0.09, 0, 1, 0, 0.5)]) stroke(r, path);
    expect(r.now.bowl.chestnut).toBe(true);
  });

  it('follows a new target while drawing and ignores taps for a guest with no wish', () => {
    const r = open(plan([{ guest: 'kasa', drink: 'chestnut', draw: 'ring' }, { guest: 'gen', drink: 'chestnut', after: 1 },
      { guest: 'nami', drink: 'chestnut', draw: 'dots', after: 1 }]));
    green(r);
    until(r, () => r.now.guests[2]?.stage === 'waiting');
    const pick = (i: number) => r.run.tapTable(r.now.guests[i].table, r.ms);
    pick(1);
    r.run.pressStation('chestnut', r.ms);
    for (const path of dots) stroke(r, path);
    expect(r.now.bowl.mix?.progress).toBe(0);
    pick(0);
    for (const path of dots) stroke(r, path);
    expect(r.now.bowl.chestnut).toBe(false);
    pick(2);
    expect(r.now.bowl.chestnut).toBe(false);
    stroke(r, [0, 0]);
    expect(r.now.bowl.chestnut).toBe(true);
  });

  it('judges stripes drawn for a ring guest when sent to a different guest, even after parking', () => {
    const today = plan([{ guest: 'kasa', drink: 'chestnut', draw: 'ring' }, { guest: 'gen', drink: 'chestnut', draw: 'stripes', after: 1 }]);
    const r = open(today);
    green(r);
    until(r, () => r.now.guests[1]?.stage === 'waiting');
    r.run.tapTable(r.now.guests[0].table, r.ms);
    r.run.pressStation('chestnut', r.ms);
    for (const y of [-0.6, 0, 0.6]) stroke(r, [-0.8, y, 0.8, y]);
    expect(r.now.bowl.chestnut).toBe(false);
    stroke(r, [-0.8, 0.2, 0.8, 0.2]);
    expect(r.now.bowl.chestnut).toBe(true);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    const saved = copy(r.run.progress);
    const tray = saved.now!.trays[0]!;
    expect(tray.starts).toHaveLength(4);
    expect(tray).not.toHaveProperty('shape');
    const serve = (progress: Progress, i: number) => {
      const back = open(today, {}, progress);
      back.run.tapTable(back.now.guests[i].table, back.ms);
      expect(back.run.tapTray(0, back.ms)).toBe(true);
      return back;
    };
    expect(serve(saved, 0).run.progress.feats?.drawing).toBeUndefined();
    const sent = serve(saved, 1);
    expect(sent.run.progress.feats?.drawing).toBe(1);
    const back = open(today, {}, copy(sent.run.progress));
    expect(back.now.rail[0]).toMatchObject({ starts: tray.starts, cream: tray.cream });
    for (const bad of [null, 'tea', [1], [0, 0], [0, -1], [0, 0.1], [0, 999]]) {
      const damaged = copy(saved);
      Object.assign(damaged.now!.trays[0]!, { starts: bad, shape: 'stripes' });
      const damagedParcel = copy(sent.run.progress);
      Object.assign(damagedParcel.now!.waiter.rail[0]!, { starts: bad });
      const parcel = open(today, {}, damagedParcel).now.rail[0]!;
      expect(parcel).not.toHaveProperty('starts');
      expect(parcel.cream).toEqual(tray.cream);
      const plain = serve(damaged, 1);
      expect(plain.now.rail[0]).not.toHaveProperty('starts');
      expect(plain.run.progress.feats?.drawing).toBeUndefined();
    }
  });

  it('remembers two dots, completes the third, and recognises a parked drawing', () => {
    const today = asks('dots');
    let r = open(today);
    green(r);
    r.run.pressStation('chestnut', r.ms);
    for (const x of [-0.5, 0, 0.5]) {
      r.run.press({ x, y: 0 }, r.ms);
      r.run.release(r.ms);
      r = open(today, {}, copy(r.run.progress));
    }
    expect(r.now.bowl.chestnut).toBe(true);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    r = open(today, {}, copy(r.run.progress));
    const sparks: string[] = [];
    r.bus.on('spark', ({ why }) => sparks.push(why));
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    expect(sparks).toContain('drawing');
    r.playDay();
    expect(r.run.progress.feats).toMatchObject({ drawing: 1, chestnut: 1 });
  });

  it.each(['ring', 'dots', 'stripes'] as const)('Sumi learns %s at the second step, and an ordinary drawing never loses a coin', draw => {
    function pay(brush: number, request?: DrawWish) {
      const r = open(asks(request), { brush, sumiSkill: 3 });
      until(r, () => r.now.bowl.chestnut);
      expect(r.now.bowl.helped).toBe(true);
      r.playDay();
      expect(r.run.progress.feats?.drawing ?? 0).toBe(Number(brush >= 2));
      return r.now.earned;
    }
    const ordinary = pay(0);
    // What was wished for brings a heart, and a heart its tip.
    for (const [level, added] of [0, 3, 3, 8].entries()) expect(pay(level, draw)).toBe(ordinary + added + (level >= 2 ? TUNING.habits.tip : 0));
  });
});

describe('three new friends', () => {
  it('lets Yama wait at the gate when only the seat beside it is free', () => {
    const r = open(plan([tea('kasa'), tea('postie'), tea('ringo'), tea('yama')]));
    until(r, () => r.now.tables.every(table => table.state === 'taken') && r.now.guests.some(g => g.guest === 'yama' && g.stage === 'line'));
    const first = r.now.guests.find(g => g.table === 0)!.guest;
    send(r, first);
    until(r, () => r.now.tables[0].state === 'dirty');
    r.run.tapTable(0, r.ms);
    for (let i = 0; i < 100; i++) {
      r.wait(0.1);
      expect(r.now.guests.find(g => g.guest === 'yama')!.stage).toBe('line');
    }
    r.playDay();
    expect(r.now.served).toBe(4);
  });

  it('gives Yama room while a neighbour is still enjoying tea', () => {
    const r = open(plan([tea('yama'), tea('kasa')]), { yoke: 1 });
    green(r);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    green(r);
    send(r, 'kasa');
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    until(r, () => r.now.guests.some(g => g.guest === 'yama' && g.stage === 'eating'));
    expect(r.now.guests.find(g => g.guest === 'kasa')?.stage).toBe('eating');
    expect(r.now.friends.yama).toBe(1);
  });

  it.each([true, false])('checks for room when the bowl arrives, even if the table was just cleared (%s)', clear => {
    const r = open(plan([tea('yama'), tea('kasa')]));
    until(r, () => r.now.guests[1]?.stage === 'waiting');
    expect(r.now.guests[0].table).toBe(1);
    expect(GUESTS.yama.size).toBeCloseTo(4 / 3);
    r.wait(10);
    expect(r.now.guests[0].warmth).toBeGreaterThan(r.now.guests[1].warmth);
    send(r, 'kasa');
    until(r, () => r.now.tables[0].state === 'dirty');
    send(r, 'yama');
    if (clear) r.run.tapTable(0, r.ms);
    until(r, () => r.now.guests.some(g => g.guest === 'yama' && g.stage === 'eating'));
    expect(r.now.friends.yama).toBe(Number(clear));
  });

  it.each([true, false])('checks actual arrival times in either order, sweet first %s', sweetFirst => {
    for (const together of [true, false]) {
      const today = plan([{ ...tea('ringo'), sweet: 'zunda' }]);
      const r = open(today);
      green(r);
      if (sweetFirst) r.run.tapCake(r.ms);
      else send(r, 'ringo');
      until(r, () => r.now.guests[0].order.some(p => p.served));
      const back = open(today, {}, copy(r.run.progress));
      if (!together) back.wait(TUNING.habits.atOnceSeconds + 1);
      if (sweetFirst) send(back, 'ringo');
      else back.run.tapCake(back.ms);
      back.playDay();
      expect(back.now.friends.ringo).toBe(Number(together));
    }
  });

  it.each(['iced', 'usucha'] as const)('remembers the last drink sent through a reload (%s)', drink => {
    const today = plan([{ ...tea('kasa'), drink }, { ...tea('sasa'), sweet: 'zunda' }]);
    const r = open(today);
    green(r);
    if (drink === 'iced') r.run.pressStation('ice', r.ms);
    send(r, 'kasa');
    const back = open(today, {}, copy(r.run.progress));
    back.run.tapCake(back.ms);
    send(back, 'sasa');
    back.playDay();
    expect(back.now.friends.sasa).toBe(Number(drink !== 'usucha'));
  });

  it('counts the first drink as different, also on replay', () => {
    const r = open(plan([tea('sasa')]));
    r.playDay();
    expect(r.now.friends.sasa).toBe(1);
    r.run.playAgain();
    r.playDay();
    expect(r.now.friends.sasa).toBe(2);
  });
});

describe('festival evenings', () => {
  it('keeps one strip per heart through a reload, caps the sum and clears the branch at dawn', () => {
    const today = plan(Array.from({ length: 14 }, () => tea('kasa')));
    const r = open(today, { branch: 1 });
    const counts: number[] = [];
    r.bus.on('wish', ({ count }) => counts.push(count));
    r.playDay(() => r.now.served === 5);
    const back = open(today, {}, copy(r.run.progress));
    expect(back.now.wishes).toEqual({ count: 5, most: 12 });
    back.bus.on('wish', ({ count }) => counts.push(count));
    back.playDay();
    expect(counts).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    const plain = open(today);
    plain.playDay();
    expect(plain.now.wishes).toBeNull();
    expect(back.now.earned - plain.now.earned).toBe(78 + 24);
    back.run.playAgain();
    expect(back.now.wishes?.count).toBe(0);
  });

  it('starts the party one light sooner', () => {
    const today = plan(Array.from({ length: 6 }, () => tea('kasa')), true);
    for (const bigLight of [0, 1]) {
      const r = open(today, { bigLight });
      let count = 0, first = 0;
      r.bus.on('spark', () => count++);
      r.bus.on('party', ({ on }) => { if (on && !first) first = count; });
      r.playDay();
      expect(first).toBe(TUNING.party.lanterns - bigLight);
    }
  });

  it('adds a friend, then five coins, then one more tea', () => {
    const today = plan((['kasa', 'postie', 'yuki', 'sakura', 'yuzu', 'nami', 'mochi', 'gen'] as const).map(tea));
    for (const street of [0, 1, 2, 3]) {
      const r = open(today, { street });
      const rush: GameEvents['rush'][] = [];
      r.bus.on('rush', event => rush.push(event));
      r.playDay();
      const count = 4 + Number(street > 0);
      expect(rush).toEqual([{ on: true, count, coins: 0 }, { on: false, count, coins: count * TUNING.rush.coins + (street >= 2 ? 5 : 0) }]);
      expect(r.run.progress.made!.usucha).toBe(today.guests.length + Number(street === 3));
    }
  });

  it.each([0, 1, 2])('has two separate groups on the big night with %i extra tables, even after closing', tables => {
    const today = DAYS[60]!;
    const first = open(today, { tables, street: 2, bigLight: 1 });
    const events: boolean[] = [];
    first.bus.on('rush', ({ on }) => events.push(on));
    first.playDay(() => !!first.now.rush?.have);
    const back = open(today, {}, copy(first.run.progress));
    back.bus.on('rush', ({ on }) => events.push(on));
    back.bus.on('guestArrived', ({ id }) => {
      if (back.now.rush) expect(back.now.guests.find(g => g.id === id)?.friend).toBe(true);
    });
    back.playDay();
    expect(events).toEqual([true, false, true, false]);
  });

  it('serves a second round on paper day and keeps the two night markets after dark', () => {
    const today = DAYS[58]!;
    const r = open(today);
    let group = 0, cups = 0;
    r.bus.on('rush', ({ count }) => group = count);
    r.bus.on('guestServed', ({ item }) => { if (isDrink(item)) cups++; });
    r.playDay();
    expect(cups).toBe(today.guests.length + group);
    expect(DAYS.slice(56, 63).map(day => day.day)).toEqual([57, 58, 59, 60, 61, 62, 63]);
    expect(DAYS.slice(56, 63).filter(day => NIGHT.has(day.day)).map(day => day.day)).toEqual([61, 63]);
    for (const day of DAYS.slice(56, 63)) {
      expect(day.guests.length).toBeGreaterThanOrEqual(13);
      expect(day.guests.length).toBeLessThanOrEqual(16);
      expect(day.stations).toHaveLength(day.stop === 'sendai' ? 7 : 8);
      for (const guest of day.stop === 'aomori' ? ['ringo', 'yama'] : ['sasa']) {
        expect([3, 4, 5]).toContain(day.guests.filter(g => g.guest === guest).length);
      }
      for (const one of day.guests) {
        if (one.guest === 'yama') {
          expect(['usucha', 'latte', 'honey']).toContain(one.drink);
          if (day.stop === 'aomori') expect(one.sweet).toBe('pie');
        }
        if (one.guest === 'ringo') expect(one.sweet).toBeDefined();
        if (one.draw) expect(one.drink).toBe('chestnut');
      }
    }
  });
});
