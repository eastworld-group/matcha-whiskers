import { expect, it, vi } from 'vitest';
import { DAYS, type DayPlan, type Visitor } from '../src/config/content';
import {
  type Box, computeLayout, foodPlace, foodsOf, kittenPlace, menderPlace, pawPlace, plantPlace, staffPlace, stationPlace, tableTouch, trayPlace,
} from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { Progress } from '../src/logic/DayRun';
import type { DaySnapshot } from '../src/shared/types';
import { KitchenView, pairPlace } from '../src/view/KitchenView';
import { PlantView } from '../src/view/PlantView';
import { StationsView } from '../src/view/StationsView';
import { zigzag } from './helpers';
import { MENU, Robot } from './robot';

const two: readonly Visitor[] = [{ guest: 'kasa', drink: 'usucha' }, { guest: 'yuzu', drink: 'usucha', after: 1 }];
const plan: DayPlan = { ...DAYS[10]!, needs: undefined, guests: two, kitten: 0, goal: { feat: 'pair', count: 1 } };
const upgrades = { yoke: 1, tyres: 1, soba: 1, sobaSkill: 3, sumi: 1, sumiSkill: 1, cake: 1, grill: 1, iron: 1 };

function prepare(today = plan, extra: Progress['upgrades'] = {}) {
  const robot = new Robot({ day: 11, told: 11, coins: 0, best: {}, evening: false, learned: MENU, upgrades: { ...upgrades, ...extra } }, 0.55, 0.35, [today]);
  robot.wait(16);
  expect(robot.now.pair).toBeNull();
  expect(robot.run.tapTray(0, robot.ms)).toBe(true);
  expect(robot.now.pair).toBeNull();
  robot.wait(16);
  return robot;
}

function reopen(robot: Robot, today = plan) {
  const back = new Robot(JSON.parse(JSON.stringify(robot.run.progress)), 0.55, 0.35, [today]);
  expect(back.run.resumed).toBe(true);
  return back;
}

it('lets a slow player use the outline to meet the actual day 11 goal', () => {
  const parts = Object.fromEntries(DAYS.slice(0, 11).filter(p => p.needs).map(p => [p.needs!, 1]));
  const robot = new Robot({ day: 11, coins: 0, upgrades: parts, best: {}, evening: false, learned: MENU }, 0.55, 0.85, DAYS, zigzag(0.5, 2));
  robot.usePairs = true;
  let sparks = 0;
  robot.bus.on('spark', e => { if (e.why === 'pair') sparks++; });
  const seconds = robot.playDay();
  expect(robot.now.day).toBe(11);
  expect(robot.now.upgrades.longTruck).toBe(1);
  expect(robot.now.screen).toBe('dayEnd');
  expect(robot.pairs).toBeGreaterThanOrEqual(3);
  expect(robot.now.goal).toEqual({ feat: 'pair', have: robot.pairs, count: 3 });
  expect(sparks).toBe(robot.pairs);
  console.log('Slow day 11, seconds', seconds.toFixed(2), 'outline taps', robot.pairs, 'pair sparks', sparks);
});

it.each([0, 1])('reserves two seats and pays once each after reload (long truck %i)', longTruck => {
  const robot = prepare(plan, { longTruck });
  const { now, run, ms } = robot;
  run.tapTable(1, ms);
  expect(now.pair).toEqual({ tray: 0, tables: [1, 0] });
  robot.wait(40);
  expect(now.pair).toEqual({ tray: 0, tables: [1, 0] });
  const sent: string[] = [];
  robot.bus.on('sent', ({ from }) => sent.push(from));
  expect(run.sendPair(robot.ms)).toBe(true);
  expect(sent).toEqual(['bowl', 'tray']);
  expect(run.sendPair(robot.ms)).toBe(false);
  expect(now.pair).toBeNull();
  expect(now.trays[0]).toBeNull();
  expect(now.rail.map(p => p.table)).toEqual([1, 0]);
  expect(run.progress.now!.window).toEqual([]);
  expect(now.goal.have).toBe(0);
  const before = reopen(robot);
  let sparks = 0;
  const watch = (r: Robot) => r.bus.on('spark', ({ why }) => { if (why === 'pair') sparks++; });
  watch(before);
  before.wait(0.3);
  expect(before.now.waiter.carrying.map(p => p.table)).toEqual([1, 0]);
  const after = reopen(before);
  watch(after);
  const paid = new Map<number, number>();
  after.bus.on('guestDone', ({ table, coins }) => {
    expect(paid.has(table)).toBe(false);
    paid.set(table, coins);
  });
  after.wait(30);
  expect(sparks).toBe(1);
  expect(after.run.progress.feats?.pair).toBe(1);
  expect(after.run.progress.made?.usucha).toBe(2);
  expect(paid.size).toBe(2);
  expect(after.now.coins).toBe(paid.get(0)! + paid.get(1)!);
  expect(after.now.served).toBe(2);
});

it('keeps a pair behind a lone cake on the sill while the second window handles a skewer', () => {
  const today: DayPlan = { ...plan, guests: [{ ...two[0]!, sweet: 'cake' }, { ...two[1]!, sweet: 'dango' }] };
  const robot = prepare(today, { longTruck: 1 });
  robot.run.tapCooker('grill', robot.ms);
  robot.wait(10);
  robot.run.tapCooker('grill', robot.ms);
  robot.run.tapCake(robot.ms);
  expect(robot.run.sendPair(robot.ms)).toBe(true);
  expect(robot.run.progress.now?.window.map(w => w.parcel.item)).toEqual(['dango']);
  const back = reopen(robot, today);
  const trips: string[][] = [];
  back.bus.on('pickedUp', () => trips.push(back.now.waiter.carrying.map(p => p.item)));
  back.wait(25);
  expect(trips).toEqual([['cake'], ['usucha', 'usucha']]);
  expect(back.now.goal.have).toBe(1);
  expect(back.run.progress.made).toMatchObject({ dango: 1, cake: 1, usucha: 2 });
});

it('requires two guests, two matching open orders, free hands, a pair day and a finished bowl', () => {
  const fuku: Visitor = { guest: 'fuku', drink: 'usucha', second: 'usucha' };
  for (const robot of [
    prepare({ ...plan, guests: [fuku] }),
    prepare({ ...plan, guests: [two[0]!, { ...two[1]!, drink: 'iced' }] }),
    prepare(plan, { yoke: 0 }),
    prepare({ ...plan, goal: { feat: 'heart', count: 1 } }),
  ]) {
    expect(robot.now.pair).toBeNull();
    expect(robot.run.sendPair(robot.ms)).toBe(false);
    expect(robot.now.trays[0]?.item).toBe('usucha');
  }
  const robot = prepare();
  robot.run.pressStation('soda', robot.ms);
  expect(robot.now.bowl.mix).toBeTruthy();
  expect(robot.now.pair).toBeNull();
  expect(robot.run.sendPair(robot.ms)).toBe(false);
  expect(robot.now.rail).toHaveLength(0);
});

it('finds the other match when the aimed guest is the only one who can take the parked cup', () => {
  const today: DayPlan = { ...plan, guests: [{ guest: 'fuku', drink: 'iced', second: 'usucha' }, { ...two[1]!, drink: 'iced' }] };
  const { run, now, ms } = prepare(today);
  run.tapTable(0, ms);
  run.pressStation('ice', ms);
  expect(now.pair?.tables).toEqual([1, 0]);
  expect(run.sendPair(ms)).toBe(true);
  expect(now.rail.map(p => [p.item, p.table])).toEqual([['iced', 1], ['usucha', 0]]);
});

it.each(['paw', 'tray'])('keeps an ordinary %s tap a single delivery', from => {
  const { run, now, ms } = prepare();
  expect(now.pair).toBeTruthy();
  expect(from === 'paw' ? run.send(ms) : run.tapTray(0, ms)).toBe(true);
  expect(now.rail).toHaveLength(1);
  expect(now.pair).toBeNull();
  expect(!!now.trays[0]).toBe(from === 'paw');
  expect(now.bowl.phase).toBe(from === 'paw' ? 'served' : 'whisk');
  expect(run.sendPair(ms)).toBe(false);
});

function overlaps(a: Box, b: Box) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}

function checkEdges({ x, y, w, h }: Box, check: (x: number, y: number) => void) {
  for (const u of [x - w / 2, x, x + w / 2]) {
    for (const v of [y - h / 2, y, y + h / 2]) check(u, v);
  }
}

it.each([
  [568, 320, 48, 24], [667, 375, 52, 26], [852, 393, 56, 28], [932, 430, 56, 28], [1024, 768, 56, 28],
])('leaves a clear two-cup button with every tray chosen at %i by %i', (w, h, width, height) => {
  const place = computeLayout(w, h, { left: 0, right: 0, top: 0, bottom: 0 }, 3);
  const today: DayPlan = {
    ...plan, stations: ['milk', 'ice', 'soda', 'berry', 'roast', 'honey'],
    guests: [{ ...two[0]!, sweet: 'cake' }, { ...two[1]!, sweet: 'dango' }, { guest: 'anko', drink: 'iced', sweet: 'taiyaki' }],
  };
  const { now } = prepare(today, { trays: 1 });
  const foods = foodsOf(now);
  expect(foods).toEqual(['cake', 'grill', 'iron']);
  expect(now.pair).toBeTruthy();
  expect(now.stations).toHaveLength(6);
  const view = Object.assign(Object.create(KitchenView.prototype), { place }) as KitchenView;
  const plant = Object.assign(Object.create(PlantView.prototype), { place, shows: true }) as PlantView;
  const stations = Object.assign(Object.create(StationsView.prototype), { screen: place, stations: now.stations }) as StationsView;
  const join = pairPlace(place);
  expect(join).toMatchObject({ w: width, h: height });
  const touch = { ...join, w: width + 8, h: 36 };
  const kitten = kittenPlace(place, foods, true);
  for (const { x, y, height } of [staffPlace(place, 0), staffPlace(place, 1), menderPlace(place), kitten]) {
    expect(overlaps(join, { x, y: y - height / 2, w: height, h: height })).toBe(false);
  }

  for (const count of [1, 2, 3]) {
    const trays = Array.from({ length: count }, (_, i) => ({ ...now.trays[0]!, id: i + 1 }));
    const cells = trays.map((_, i) => trayPlace(place, i, count, true));
    for (const [chosen, tray] of cells.entries()) {
      const day: DaySnapshot = { ...now, trays, pair: { ...now.pair!, tray: chosen } };
      const sneaking: DaySnapshot = { ...day, kitten: { stage: 'sneak', progress: 0.5 } };
      expect(view.buttonAt(kitten.x, kitten.y - kitten.height / 2, sneaking)).toBe('kitten');
      checkEdges(touch, (x, y) => expect(view.buttonAt(x, y, sneaking)).toBe('pair'));
      const hit = (x: number, y: number) => view.buttonAt(x, y, day);
      const control = (box: Box, name: string | null) => {
        expect(overlaps(join, box)).toBe(false);
        expect(overlaps(touch, box)).toBe(false);
        checkEdges(box, (x, y) => expect(hit(x, y), `${name} at ${x},${y}`).toBe(name));
      };
      const paw = pawPlace(place);
      control(paw, 'paw');
      control(plantPlace(place), null);
      checkEdges(plantPlace(place), (x, y) => expect(plant.at(x, y)).toBe(true));
      for (const food of foods) control(foodPlace(place, food, foods, true), food);
      for (const [i, cell] of cells.entries()) {
        control(cell, 'tray-' + i);
        // A bottom-anchored cup at maximum nod, even with peak pop and tilt together.
        const rise = 1.1 * (cell.h * 0.72 + cell.w * 0.35 * Math.sin(TUNING.ui.wiggleSway / 2));
        const top = cell.y + cell.h * (0.27 - TUNING.kitchen.readySize) - rise;
        expect(join.y + join.h / 2).toBeLessThan(top);
      }
      now.stations.forEach((id, i) => {
        const spot = stationPlace(place, i, now.stations.length);
        const station = { ...spot, w: Math.max(44, spot.w), h: Math.max(44, spot.h) };
        control(station, null);
        checkEdges(station, (x, y) => expect(stations.stationAt(x, y)).toBe(id));
      });
      now.tables.forEach((_, i) => control(tableTouch(place, i, now.tables.length), null));

      // Test the whole thumb target, including its boundary, through the real dispatcher.
      for (let dx = -touch.w / 2; dx <= touch.w / 2; dx++) {
        for (let dy = -touch.h / 2; dy <= touch.h / 2; dy++) {
          const x = join.x + dx, y = join.y + dy;
          if (plant.at(x, y) || hit(x, y) !== 'pair') throw new Error(`Miss at ${x},${y} with tray ${chosen + 1} of ${count}`);
        }
      }
      for (let x = Math.min(tray.x, join.x); x < paw.x - paw.w / 2; x++) expect(hit(x, join.y)).toBe('pair');
      expect(hit(tray.x, tray.y - tray.h / 2 - 1)).toBe('pair');
      expect(view.buttonAt(join.x, join.y, { ...day, pair: null })).toBeNull();
    }
  }
  console.log(`${w}x${h} chip ${join.w}x${join.h}, clear touch ${touch.w}x${touch.h}, all six tray choices`);
});

it('keeps the same ribbon drawing until its tray, tray count or layout changes', () => {
  const { now } = prepare(plan, { trays: 1 });
  const link = Object.fromEntries(['setVisible', 'setAlpha', 'clear', 'lineStyle', 'strokeRoundedRect', 'strokeCircle',
    'beginPath', 'moveTo', 'lineTo', 'strokePath', 'fillStyle', 'fillRoundedRect', 'fillCircle'].map(key => [key, vi.fn().mockReturnThis()]));
  const view = Object.assign(Object.create(KitchenView.prototype), { link, art: { paint: vi.fn() } }) as KitchenView;
  const place = computeLayout(852, 393, { left: 0, right: 0, top: 0, bottom: 0 }, 3);
  view.layout(place);
  const { x, y, w, h } = pairPlace(place);
  view['showPair'](now);
  expect(link.fillRoundedRect).toHaveBeenCalledWith(x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, h / 2 - 1);
  view['showPair']({ ...now, pair: null });
  view['showPair'](now);
  expect(link.clear).toHaveBeenCalledTimes(1);
  const other = { ...now, pair: { ...now.pair!, tray: 1 } };
  view['showPair'](other);
  const longer = { ...other, trays: [...now.trays, null] };
  view['showPair'](longer);
  expect(link.clear).toHaveBeenCalledTimes(3);
  view.layout(place);
  view['showPair'](longer);
  expect(link.clear).toHaveBeenCalledTimes(4);
});
