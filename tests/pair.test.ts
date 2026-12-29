import { expect, it } from 'vitest';
import { DAYS, type DayPlan, type Visitor } from '../src/config/content';
import { computeLayout, foodPlace, foodsOf, onButton, pawPlace, plantPlace, tableTouch, trayPlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { Progress } from '../src/logic/DayRun';
import { KitchenView, pairPlace } from '../src/view/KitchenView';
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

it.each([[568, 320], [852, 393], [1024, 768]])('keeps the join clear of the regular controls at %i by %i', (w, h) => {
  const place = computeLayout(w, h, { left: 0, right: 0, top: 0, bottom: 0 }, 3);
  const view = Object.assign(Object.create(KitchenView.prototype), { place }) as KitchenView;
  const today: DayPlan = { ...plan, guests: [{ ...two[0]!, sweet: 'cake' }, { ...two[1]!, sweet: 'dango' }, { guest: 'anko', drink: 'iced', sweet: 'taiyaki' }] };
  const { now } = prepare(today, { trays: 1 });
  const join = pairPlace(place);
  expect(now.bowl.foamStage).toBeGreaterThanOrEqual(TUNING.serve.done);
  const hit = ({ x, y }: { x: number; y: number }) => view.buttonAt(x, y, now);
  expect(hit(join)).toBe('pair');
  expect(onButton(plantPlace(place), join.x, join.y)).toBe(false);
  expect(hit(pawPlace(place))).toBe('paw');
  const foods = foodsOf(now);
  for (const id of foods) expect(hit(foodPlace(place, id, foods))).toBe(id);
  for (let i = 0; i < now.trays.length; i++) expect(hit(trayPlace(place, i, now.trays.length))).toBe('tray-' + i);
  for (let i = 0; i < now.tables.length; i++) expect(hit(tableTouch(place, i, now.tables.length))).toBeNull();
});
