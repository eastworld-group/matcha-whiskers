import type * as Phaser from 'phaser';
import { afterEach, expect, it, vi } from 'vitest';
import { DAYS, type DayPlan } from '../src/config/content';
import { computeLayout } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import { loadProgress, portableGame, saveProgress } from '../src/game/save';
import { CODE_LIMIT, fromCode, toCode } from '../src/game/saveCode';
import type { Progress } from '../src/logic/DayRun';
import { Drawings } from '../src/view/drawing';
import { ArtSheet } from '../src/view/ArtSheet';
import { KitchenView } from '../src/view/KitchenView';
import { TerraceView } from '../src/view/TerraceView';
import { WaiterView } from '../src/view/WaiterView';
import { MENU, Robot } from './robot';

const today: DayPlan = {
  ...DAYS[51]!, needs: undefined, kitten: 0,
  guests: [{ guest: 'yone', drink: 'chestnut' }, { guest: 'kasa', drink: 'chestnut', after: 1 }],
};
function play(kept?: Progress, helper = false, day = today) {
  const robot = new Robot(kept ?? {
    day: 52, told: 52, best: {}, coins: 0, evening: false, learned: MENU,
    upgrades: { tyres: 1, trays: 1, yoke: 1, soba: 1, sobaSkill: 3, sumi: 1, sumiSkill: helper ? 3 : 1, cake: 1 },
  }, 0.55, 0.35, [day]);
  if (kept) expect(robot.run.resumed).toBe(true);
  return robot;
}
function until(robot: Robot, done: () => boolean) {
  for (let i = 0; i < 600 && !done(); i++) robot.wait(0.05);
  expect(done()).toBe(true);
}

const triangle = [[0, -0.8], [0.8, 0.6], [-0.8, 0.6], [0, -0.8]] as const;
const line = [[-0.9, 0], [0.9, 0]] as const;
function draw(robot: Robot, path: typeof triangle | typeof line) {
  const { now, run } = robot;
  until(robot, () => now.bowl.phase === 'whisk' && now.bowl.foamStage >= TUNING.serve.done);
  run.pressStation('chestnut', robot.ms);
  run.press({ x: path[0][0], y: path[0][1] }, robot.ms);
  for (let i = 1; now.bowl.mix && i <= 10; i++) {
    const [x, y] = path[i % path.length]!;
    robot.wait(0.2);
    run.move({ x, y }, robot.ms);
  }
  run.release(robot.ms);
  expect(now.bowl.chestnut).toBe(true);
  return run.progress.now!.bowl!.cream!;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps the triangle and the line with their own guests from counter to table, including every handoff', () => {
  let saved = '';
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', { getItem: () => saved || null, setItem: (_key: string, data: string) => { saved = data; } });
  loadProgress();
  let robot = play();
  function reopen() {
    expect(saveProgress(robot.run.progress)).toBe('saved');
    robot = play(loadProgress()!);
  }
  const full = draw(robot, triangle);
  expect(robot.run.tapTray(1, robot.ms)).toBe(true);
  const first = robot.now.trays[1]!.cream!;
  expect(first).toHaveLength(120);
  expect(first).not.toBe(full);
  for (const [x, y] of triangle) {
    expect(first.some((v, i) => !(i % 2) && Math.hypot(v - x, first[i + 1]! - y) < 0.09)).toBe(true);
  }
  reopen();
  expect(robot.now.trays[1]?.cream).toEqual(first);
  draw(robot, line);
  const table = (name: string) => robot.now.guests.find(g => g.guest === name)!;
  robot.run.tapTable(table('kasa').table, robot.ms);
  expect(robot.run.send(robot.ms)).toBe(true);
  const second = robot.now.rail[0]!.cream!;
  expect(second).toHaveLength(120);
  expect(second.every((v, i) => !(i % 2) || v === 0)).toBe(true);
  expect(Math.max(...second)).toBeGreaterThan(0.8);
  expect(Math.min(...second)).toBeLessThan(-0.8);
  expect(robot.run.tapTray(1, robot.ms)).toBe(true);
  const cups = [second, first];
  reopen();
  expect(robot.now.rail.map(p => p.cream)).toEqual(cups);
  until(robot, () => robot.now.waiter.walking && robot.now.waiter.carrying.length === 2);
  reopen();
  expect(robot.now.waiter.carrying.map(p => p.cream)).toEqual(cups);
  until(robot, () => robot.now.guests.every(g => g.stage === 'eating'));
  for (let i = 0; i < 2; i++) {
    expect(table('yone').order[0]!.cream).toEqual(first);
    expect(table('kasa').order[0]!.cream).toEqual(second);
    reopen();
  }
  expect(robot.run.progress.made?.chestnut).toBe(2);
});

/** Record texture swaps and poses from the real views without a renderer. */
function counter(robot: Robot) {
  function sprite(_x: number, _y: number, name: string) {
    const data = new Map<string, number>();
    const image = {
      texture: { key: name, getSourceImage: () => ({ width: 240, height: 192 }) },
      width: 240, height: 192, x: 0, y: 0, scaleX: 1, scaleY: 1, visible: true,
      setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
      setVisible(on: boolean) { this.visible = on; return this; },
      setTexture(key: string) { this.texture.key = key; return this; },
      setData(k: string, v: number) { data.set(k, v); return this; },
      getData(k: string) { return data.get(k); },
    };
    return new Proxy(image, { get: (obj, key) => Reflect.get(obj, key) ??
      (typeof key === 'string' && /^(set|fill|stroke|clear|add)/.test(key) ? function(this: unknown) { return this; } : undefined) });
  }
  const refresh = vi.fn(), remove = vi.fn(), moveTo = vi.fn();
  const context = new Proxy({ moveTo }, { get: (target, key) => Reflect.get(target, key) ?? (() => {}) });
  const createCanvas = vi.fn((key: string) => ({ key, context, refresh }));
  const scene = {
    sys: { renderer: { type: 1 } }, add: { image: sprite, graphics: sprite, container: sprite },
    textures: { createCanvas, remove, get: () => ({ getSourceImage: () => ({ width: 490, height: 520 }) }) },
  } as unknown as Phaser.Scene;
  const pool = new Drawings(scene);
  const kitchen = new KitchenView(scene, robot.bus, pool);
  const waiter = new WaiterView(scene, robot.bus, pool);
  const terrace = new TerraceView(scene, robot.bus, pool);
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementation(() => {});
  const layout = computeLayout(568, 320, { top: 0, left: 0, right: 0, bottom: 0 }, 3);
  kitchen.prepareCrew(robot.now.upgrades);
  for (const view of [kitchen, waiter, terrace]) view.layout(layout);
  const frame = () => {
    // A subsequent day with the same staff must reuse every prepared layer.
    kitchen.prepareCrew(robot.now.upgrades);
    pool.update(robot.now);
    for (const view of [kitchen, waiter, terrace]) view.update(robot.now, 50);
  };
  refresh.mockClear();
  createCanvas.mockClear();
  return { frame, pool, kitchen, waiter, terrace, refresh, remove, createCanvas, moveTo };
}

it('keeps the two turns of the helper spiral and reuses a single texture until the bowl is gone', () => {
  const robot = play(undefined, true);
  const { now, run } = robot;
  until(robot, () => now.bowl.chestnut);
  const { frame, pool, kitchen, waiter, terrace, refresh, remove, createCanvas, moveTo } = counter(robot);
  frame();
  run.tapTray(0, robot.ms);
  const points = now.trays[0]!.cream!;
  let angle = 0;
  for (let i = 2; i < points.length; i += 2) {
    const x = points[i - 2]!, y = points[i - 1]!, u = points[i]!, v = points[i + 1]!;
    angle += Math.atan2(x * v - y * u, x * u + y * v);
  }
  expect(angle / (2 * Math.PI)).toBeCloseTo(2, 1);
  frame();
  expect(kitchen['trays'][0]!.cup.texture.key).toBe('piped-0');
  expect(moveTo).toHaveBeenCalledTimes(5); // One continuous spiral, the bowl, two outlines of the nut and its shine.
  expect(createCanvas).toHaveBeenCalledWith('piped-0', 240, 192);
  run.tapTray(0, robot.ms);
  expect(now.rail[0]?.cream).toBe(points);
  frame();
  expect(kitchen['flyers'].find(f => f.id)?.image.texture.key).toBe('piped-0');
  until(robot, () => now.waiter.carrying.length > 0);
  frame();
  expect(waiter['cups'][0]!.texture.key).toBe('piped-0');
  until(robot, () => {
    frame();
    return now.guests[0]?.stage === 'eating';
  });
  expect(now.guests[0]!.order[0]?.cream).toBe(points);
  const actor = terrace['actors'].find(a => a.id === now.guests[0]!.id)!;
  expect(actor.items[0].texture.key).toBe('piped-0');
  const above = actor.items[0].y;
  for (let i = 0; i < 6; i++) { robot.wait(0.05); frame(); }
  expect(actor.items[0].y).toBeGreaterThan(above);
  expect(actor.items[0].visible).toBe(true);
  expect(actor.cat.pose.nod).toBeGreaterThan(1);
  expect(actor.sip).toBe(0);
  robot.wait(0.65);
  frame();
  expect(actor.sip).toBeGreaterThan(TUNING.terrace.sipFrom);
  expect(refresh).toHaveBeenCalledTimes(1);
  until(robot, () => now.guests[0]?.stage === 'leaving');
  pool.update(now);
  until(robot, () => now.bowl.chestnut);
  run.tapTray(0, robot.ms);
  pool.update(now);
  expect(createCanvas).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(2);
  pool.destroy();
  expect(remove).toHaveBeenCalledWith('piped-0');
});

it('drops damaged or missing cream alone at each stop, including an unfinished drawing', () => {
  const robot = play();
  draw(robot, triangle);
  robot.run.tapTray(0, robot.ms);
  const kept = JSON.parse(JSON.stringify(robot.run.progress));
  const now = kept.now;
  now.bowl = { ...play().run.progress.now!.bowl, phase: 'whisk', foam: 0.6, foamStage: 2 };
  now.waiter.rail = [{ id: 2, item: 'chestnut', table: 0, paws: 2 }];
  now.waiter.carrying = [{ id: 3, item: 'chestnut', table: 1, paws: 2 }];
  const part = now.guests[0].order[0];
  part.sent = part.served = true;
  for (const bad of [undefined, null, 'tea', {}, [1], [null, 0], ['0', 0], [1, 1], [0, -22], Array(20000).fill(0)]) {
    for (const dish of [now.trays[0], now.waiter.rail[0], now.waiter.carrying[0], part, now.bowl]) dish.cream = bad;
    now.bowl.drawn = 0.25;
    const back = play(kept);
    const { trays, rail, waiter, guests, bowl } = back.now;
    for (const dish of [trays[0], rail[0], waiter.carrying[0], guests[0]!.order[0]]) {
      expect(dish?.item).toBe('chestnut');
      expect(dish?.cream).toBeUndefined();
    }
    expect(bowl.mix).toBeNull();
    expect(back.run.progress.now!.bowl!.cream).toEqual([]);
  }
  now.bowl.cream = Array(60).fill(0.1);
  for (const damaged of [undefined, null, -1, 40, '1', 0.8]) {
    now.bowl.drawn = damaged;
    const back = play(kept);
    expect(back.now.bowl.mix).toBeNull();
    expect(back.run.progress.now!.bowl!.cream).toEqual([]);
  }
});

it('brings an older parked drink to the table with its stock picture and no reserved trip', () => {
  const robot = play();
  draw(robot, triangle);
  robot.run.tapTray(0, robot.ms);
  const old = JSON.stringify(portableGame(robot.run.progress), (key, value) =>
    key === 'cream' || key === 'pairs' ? undefined : value);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', { getItem: () => old });
  const saved = loadProgress()!;
  expect(saved.now!.waiter.pairs).toEqual([]);
  const back = play(saved);
  const { kitchen, frame, terrace, createCanvas } = counter(back);
  frame();
  expect(kitchen['trays'][0]!.cup.texture.key).toBe('chestnut');
  expect(back.run.tapTray(0, back.ms)).toBe(true);
  until(back, () => back.now.guests[0]?.stage === 'eating');
  frame();
  expect(terrace['actors'].find(a => a.id === back.now.guests[0]!.id)!.items[0].texture.key).toBe('chestnut');
  expect(createCanvas).not.toHaveBeenCalled();
});

it('measures five finished drawings on the phone and in an exported code', () => {
  // The first cup waits for cake while the fifth is being drawn.
  const robot = play(undefined, false, { ...today, guests: today.guests.map(g => ({ ...g, sweet: 'cake' })) });
  for (let i = 0; i < 5; i++) {
    draw(robot, i % 2 ? line : triangle);
    expect(i < 3 ? robot.run.tapTray(i, robot.ms) : robot.run.send(robot.ms)).toBe(true);
  }
  const after = portableGame(robot.run.progress);
  const json = JSON.stringify(after);
  let count = 0;
  const before = JSON.parse(json, (key, value) => {
    if (key === 'cream') { count++; return undefined; }
    if (key !== 'pairs') return value;
  });
  expect(count).toBe(5);
  const size = (data: object) => new TextEncoder().encode(JSON.stringify(data)).length;
  const code = toCode(after);
  expect(code.length).toBeLessThan(CODE_LIMIT);
  // The copy goes on in the middle of the day, so the drawings travel along.
  const drawings = (data: object) => [...JSON.stringify(data).matchAll(/"cream":\[(-?\d)/g)].length;
  const copy = fromCode(code)!;
  expect(copy).toMatchObject({ day: 52 });
  expect(drawings(copy)).toBe(drawings(after));
  expect(size(after) - size(before)).toBeLessThan(4000);
  console.log('Five drawings, JSON bytes', size(before), size(after), 'MW2 characters', toCode(before).length, code.length);
});
