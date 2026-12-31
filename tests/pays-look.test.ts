import type * as Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { HudView } from '../src/view/HudView';
import { DAYS, EXTRAS } from '../src/config/content';
import { kittySpot } from '../src/config/floor';
import { HOUSE } from '../src/config/garden';
import { GUESTS } from '../src/config/guests';
import { type Box, computeLayout, guestHeight, menderPlace, slipPlace, staffPlace, tablePlace, trayPlace, type Standing } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { DaySnapshot, GuestSnapshot } from '../src/shared/types';
import { ArtSheet } from '../src/view/ArtSheet';
import { BowlView } from '../src/view/BowlView';
import { DayEndView } from '../src/view/DayEndView';
import { isNew, nameOf, PART, waitsUntil } from '../src/view/eveningLayout';
import { HandHint, twinTray } from '../src/view/HandHint';
import { pairPlace } from '../src/view/KitchenView';
import { houseOpen, UNDER_PURSE } from '../src/view/pageLayout';
import { Crisp } from '../src/view/pictures';
import { RecipeView } from '../src/view/RecipeView';
import { bubblePlace } from '../src/view/TalkView';
import { DEPTH } from '../src/view/View';
import { SpringView } from '../src/view/SpringView';
import { StationsView } from '../src/view/StationsView';
import { Robot } from './robot';

const phone = computeLayout(568, 320, { left: 0, top: 0, right: 0, bottom: 0 }, 2);

/** Keep the real views and events. Stand in for the canvas and record the transforms they ask for. */
function drawings(snapshot: DaySnapshot) {
  class Drawing {
    visible = true;
    alpha = 1;
    x = 0;
    y = 0;
    rotation = 0;
    scaleX = 1;
    width = 48;
    height = 48;
    text = '';
    texture = { key: '' };
    add() { return this; }
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
    setScale(scale: number) { this.scaleX = scale; return this; }
    setRotation(turn: number) { this.rotation = turn; return this; }
    setAlpha(alpha: number) { this.alpha = alpha; return this; }
    setVisible(on: boolean) { this.visible = on; return this; }
    setTexture(key: string) { this.texture.key = key; return this; }
    setText(text: string) { this.text = text; return this; }
    setX(x: number) { this.x = x; return this; }
    setY(y: number) { this.y = y; return this; }
    setOrigin() { return this; }
    setCrop() { return this; }
    setResolution() { return this; }
    setDepth() { return this; }
    setFlipX() { return this; }
    setFontSize() { return this; }
    setWordWrapWidth() { return this; }
    setTint() { return this; }
    setData() { return this; }
    getData() { return undefined; }
    clear() { return this; }
    lineStyle() { return this; }
    beginPath() { return this; }
    moveTo() {}
    lineTo() {}
    closePath() {}
    strokePath() {}
  }
  const draw = () => new Drawing();
  const tools = draw();
  const scene = {
    snapshot, add: { image: draw, text: draw, container: draw, graphics: draw },
    textures: { createCanvas: draw },
    children: { getFirst: (key: string, depth: number) => key === 'depth' && depth === DEPTH.tools ? tools : null },
  } as unknown as Phaser.Scene & { snapshot: DaySnapshot };
  return { scene, tools };
}

describe('an evening on the road', () => {
  it('keeps the preview off the buy button and the waiting step off the tab dot', () => {
    const { now, bus } = new Robot();
    const view = new DayEndView(drawings(now).scene, bus, DAYS, (id) => id === 'footbath' || id === 'chestnuts', () => false, () => false);
    const evening = { ...now, screen: 'dayEnd', day: 50, laterPart: { id: 'chestnuts', day: 51 }, nextPart: null,
      upgrades: { ...now.upgrades, footbath: 1 } } as const;
    view.update(evening, 1000);
    const part = view['part'];
    expect(part.name.text).toBe('Basket of chestnuts');
    expect(part.effect.text).toBe('Comes on day 51');
    expect(part.icon.alpha).toBeLessThanOrEqual(0.5);
    expect(part.price.visible).toBe(false);
    expect(view.buttonAt(PART.x, PART.y)).toBeNull();
    expect(view['tabs'][0]!.news.visible).toBe(false);
    const room = view['tabs'].find(({ id }) => id === 'room')!;
    expect(room.news.visible).toBe(false);
    view.open('room');
    const card = view['extras'].find(({ extra }) => extra.id === 'footbath')!;
    expect(card.done.text).toBe('Day 52');
    expect(card.price.visible).toBe(false);
    view.setHeld(card.button);
    view.setHeld(null);
    bus.emit('notYet', { what: 'upgrade' });
    view.update(evening, 40);
    expect(card.body.rotation).not.toBe(0);
    view.update({ ...evening, laterPart: null }, 1000);
    expect(part.name.text).toBe('The truck is ready!');
    expect(part.icon.alpha).toBe(1);
    view.update(now, 1000);
    view.update({ ...evening, day: 52, nextPart: 'chestnuts', laterPart: null }, 1000);
    expect(view.buttonAt(PART.x, PART.y)).toBe('buy-chestnuts');
    expect(part.price.visible).toBe(true);
    expect(room.news.visible).toBe(true);
    expect(card.fresh.visible).toBe(true);
    expect(card.price.visible).toBe(true);
    expect(card.done.visible).toBe(false);
  });

  it('shows a date until the step arrives, then marks it new, even with an earlier step owned', () => {
    for (const extra of EXTRAS) {
      const { id, later, effects } = extra;
      if (!later) continue;
      later.forEach((day, i) => {
        const level = i + 1;
        expect(waitsUntil(extra, level, day - 1)).toBe(day);
        expect(waitsUntil(extra, level, day)).toBeNull();
        expect(isNew(extra, day - 1, { [id]: level })).toBe(false);
        expect(isNew(extra, day, { [id]: level })).toBe(true);
        expect(nameOf(extra, level)).toBe(extra.steps?.[level + 1]?.name ?? extra.name);
      });
      expect(waitsUntil(extra, effects.length, extra.from)).toBeNull();
      expect(isNew(extra, later.at(-1)!, { [id]: effects.length })).toBe(false);
    }
  });

  it('uses finished evenings even with missing days on the road', () => {
    for (const { from } of HOUSE) {
      expect(houseOpen({ [from - 1]: 3, [from]: 0 }, from)).toBe(false);
      expect(houseOpen({ [from]: 1 }, from)).toBe(true);
      expect(houseOpen({ 56: 1 }, from)).toBe(true);
      expect(`Day ${from}`.length * 17 * 0.59).toBeLessThan(UNDER_PURSE.w);
    }
  });
});

describe('tea for two', () => {
  const robot = new Robot({ day: 2, best: { 1: 2 }, upgrades: { tyres: 1 }, coins: 0, evening: false });
  robot.playDay(() => robot.now.guests.length > 0);
  const { now } = robot;
  const guest = (guest: GuestSnapshot['guest'], stage: GuestSnapshot['stage'], sent = false) =>
    ({ ...now.guests[0]!, guest, stage, order: [{ item: 'usucha', sent, served: false }] } as const);
  const kuri = guest('kuri', 'waiting');
  const goma = guest('goma', 'waiting');
  const ready: DaySnapshot = { ...now, day: 2, guests: [kuri, goma], trays: [null, null],
    bowl: { ...now.bowl, phase: 'whisk', foamStage: 2 } };
  const parked: DaySnapshot = { ...ready, trays: [null, { id: 1, item: 'usucha', paws: 2, pour: 1 }] };

  it('points once at the join and shows the extra picture only on pair days', () => {
    const day: DaySnapshot = { ...parked, day: 11, goal: { feat: 'pair', count: 3, have: 0 }, pair: { tray: 1, tables: [0, 1] } };
    const { scene } = drawings(day);
    const hand = new HandHint(scene);
    vi.spyOn(ArtSheet.prototype, 'paint').mockImplementationOnce(() => {});
    hand.layout(phone);
    vi.restoreAllMocks();
    hand.update(day, TUNING.hint.trayDelay * 1000 + 16);
    const { x, y } = pairPlace(phone);
    expect(hand['space']).toMatchObject({ visible: true, x, y });
    hand.update(day, TUNING.hint.tapLoop * 1000);
    hand.update(day, 16);
    expect(hand['space'].visible).toBe(false);
    expect(hand['lesson']).not.toBe('pair');
    const help = new RecipeView(scene);
    const recipe = { item: 'usucha', fresh: false, more: true } as const;
    help.update({ ...day, recipe }, 1000);
    expect(help['pair'].visible).toBe(true);
    help.update(ready, 1000);
    help.update({ ...ready, recipe }, 1000);
    expect(help['pair'].visible).toBe(false);
  });

  it('shows each gesture once and accepts a different tray', () => {
    const hand = new HandHint(drawings(now).scene);
    vi.spyOn(ArtSheet.prototype, 'paint').mockImplementationOnce(() => {});
    hand.layout(phone);
    vi.restoreAllMocks();
    const point = (day: DaySnapshot, index: number) => {
      hand.update(day, 1000 * TUNING.hint.trayDelay + 16);
      const { x, y } = trayPlace(phone, index, day.trays.length);
      expect(hand['space']).toMatchObject({ visible: true, x, y });
      hand.update(day, 1000 * TUNING.hint.tapLoop);
      hand.update(day, 16);
      expect(hand['space'].visible).toBe(false);
    };
    point(ready, 0);
    point(parked, 1);
  });

  it('points at the spare tray only if the tea can wait for the other twin', () => {
    expect(twinTray(ready)).toBe(0);
    expect(twinTray({ ...ready, guests: [guest('goma', 'walking'), kuri] })).toBe(0);
    expect(twinTray({ ...ready, guests: [kuri] })).toBe(-1);
    expect(twinTray({ ...ready, guests: [kuri, goma, guest('kasa', 'waiting')] })).toBe(-1);
    expect(twinTray({ ...ready, guests: [guest('kuri', 'waiting', true), goma] })).toBe(-1);
    expect(twinTray({ ...ready, bowl: { ...ready.bowl, whisking: true } })).toBe(-1);
    expect(twinTray({ ...ready, record: { 2: 2 } })).toBe(-1);
    expect(twinTray({ ...ready, day: 4 })).toBe(-1);
  });

  it('points back to the full tray once both sit and the other tea is ready or sent', () => {
    expect(twinTray(parked)).toBe(1);
    expect(twinTray({ ...parked, guests: [kuri, guest('goma', 'walking')] })).toBe(-1);
    expect(twinTray({ ...parked, bowl: now.bowl })).toBe(-1);
    expect(twinTray({ ...parked, bowl: now.bowl, guests: [guest('kuri', 'waiting', true), goma] })).toBe(1);
    expect(twinTray({ ...parked, bowl: now.bowl, guests: [kuri, guest('goma', 'eating', true)] })).toBe(1);
  });
});

it('shows both rings only on the plain matcha whisk step', () => {
  const { now } = new Robot();
  const recipe = new RecipeView(drawings(now).scene);
  const page = { ...now, screen: 'service', recipe: { item: 'usucha', fresh: false, more: true } } as const;
  recipe.update(page, 1000);
  const steps = recipe['steps'];
  expect(steps.map(({ rings }) => rings.visible)).toEqual([false, false, true, false]);
  expect(steps[2]!.words.text).toBe('Green: ready.\nGold: silky');
  recipe.update({ ...page, recipe: { ...page.recipe, item: 'chestnut' } }, 1000);
  expect(steps.some(({ rings }) => rings.visible)).toBe(false);
});

it('spreads from the first touch, centres the full cap and reuses the sparkle and three flakes', () => {
  const { now, bus } = new Robot();
  const view = new BowlView(drawings(now).scene, bus);
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementationOnce(() => {});
  view.layout(phone);
  vi.restoreAllMocks();
  const gold = { ...now.bowl, phase: 'whisk', foamStage: 3, foam: 1, water: 1 } as const;
  const mix = { what: 'cheese', held: true, progress: 0.25, origin: { x: -0.7, y: 0.2 } } as const;
  view.update({ ...gold, mix }, 50);
  const cap = view['cap'];
  const crystals = [...view['crystals']];
  expect(cap.x).toBeLessThan(0);
  expect(cap.scaleX).toBeCloseTo(0.5);
  expect(view['crown'].visible).toBe(false);
  bus.emit('cheese', undefined);
  view.update({ ...gold, cheese: true }, 100);
  expect(cap).toMatchObject({ x: 0, y: 0, scaleX: 1, visible: true });
  expect(view['crown'].visible).toBe(true);
  expect(crystals.filter(s => s.visible)).toHaveLength(4);
  view.update({ ...gold, cheese: true }, 1000);
  expect(crystals.some(s => s.visible)).toBe(false);
  view.update(gold, 16);
  expect(cap.visible).toBe(false);
  expect(view['cap']).toBe(cap);
});

it('glides once at gold, then wiggles the active tool and pulses the rim on a refused mix', () => {
  const { now, bus } = new Robot();
  const { scene, tools } = drawings(now);
  const view = new BowlView(scene, bus);
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementationOnce(() => {});
  view.layout(phone);
  vi.restoreAllMocks();
  const gold = { ...now.bowl, phase: 'whisk', foamStage: 3, foam: 1, water: 1 } as const;
  const light = view['crescent'];
  bus.emit('foamStage', { stage: 2 });
  expect(light.visible).toBe(false);
  bus.emit('foamStage', { stage: 3 });
  view.update(gold, 100);
  expect(light.visible).toBe(true);
  expect(light.x).toBeLessThan(0);
  view.update(gold, TUNING.ui.crescent.seconds * 500);
  expect(light.x).toBeGreaterThan(0);
  view.update(gold, 1000);
  expect(light.visible).toBe(false);
  const drawing = { ...gold, mix: { what: 'chestnut', progress: 0.25, held: false } } as const;
  bus.emit('notYet', { what: 'mix' });
  view.update(drawing, 40);
  expect(tools.rotation).not.toBe(0);
  expect(view['ring'].scaleX).toBeGreaterThan(1);
  expect(view['crown'].visible).toBe(false);
  view.update(drawing, 500);
  expect(tools.rotation).toBe(0);
  expect(view['ring'].scaleX).toBe(1);
  expect(light.visible).toBe(false);
});

const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;
const cat = ({ x, y, height }: Standing): Box => ({ x, y: y - height / 2, w: height, h: height });

describe.each([[568, 320], [852, 393], [1024, 768]])('speech at %i by %i', (width, height) => {
  const layout = computeLayout(width, height, { left: 0, top: 0, right: 0, bottom: 0 }, 2);
  const { view, help, mute, pause, purse } = layout;
  it.each([2, 3, 4, 5])('keeps every guest clear at every seat with %i tables', (count) => {
    const kitty = kittySpot(count);
    const seats = Array.from({ length: count }, (_, i) => i);
    const blocked = [help, mute, pause, purse, cat(staffPlace(layout, 0)), cat(staffPlace(layout, 1)), cat(menderPlace(layout)),
      cat({ x: kitty.u * view.w, y: kitty.v * view.h, height: guestHeight(layout, count) * 1.02 })];
    for (const seat of seats) {
      const { x, y, w, h } = tablePlace(layout, seat, count);
      blocked.push({ x: x + w * 0.2, y: y - h * 0.66, w: w * 0.4, h: w * 0.35 });
      for (const items of [1, 2]) blocked.push(slipPlace(layout, seat, count, items));
    }
    for (const { says, name } of Object.values(GUESTS)) {
      const line = Object.values(says).flat().sort((a, b) => b.length - a.length)[0]!;
      for (const seat of seats) {
        // A little wider than the round font used in the evening tests.
        const paper = bubblePlace(layout, seat, count, line.length * 13 * 0.62, { kiku: 1, soba: 1, kitty: 1 });
        const why = `${name} at ${seat}: ${line}`;
        expect(blocked.every((box) => apart(box, paper)), why).toBe(true);
        expect(paper.x - paper.w / 2, why).toBeGreaterThanOrEqual(0);
        expect(paper.x + paper.w / 2, why).toBeLessThanOrEqual(width);
        expect(paper.y - paper.h / 2, why).toBeGreaterThanOrEqual(0);
        expect(paper.y + paper.h / 2, why).toBeLessThanOrEqual(view.h);
        expect(paper.scale, why).toBeGreaterThanOrEqual(1);
        const toward = tablePlace(layout, seat, count).x - paper.x;
        expect(Math.sign(paper.tail), why).toBe(Math.sign(toward));
        expect(Math.abs(paper.tail * paper.scale), why).toBeLessThan(paper.w / 2);
      }
    }
  });
});

it('keeps the first bowl, recipe and hand together during Grandma’s story', () => {
  const r = new Robot();
  while (r.now.screen === 'story') r.run.tellMore();
  const { now, run, bus } = r;
  expect(now.tasting).toBe('make');
  const { scene } = drawings(now);
  const hud = new HudView(scene, bus, new MuteSwitch(), DAYS);
  const hand = new HandHint(scene);
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementation(() => {});
  vi.spyOn(Crisp.prototype, 'paint').mockReturnValue(false);
  try {
    hud.layout(phone);
    hand.layout(phone);
  } finally {
    vi.restoreAllMocks();
  }
  hud.update(now, 16);
  expect(hud['help'].visible && hud.onHelp(phone.help.x, phone.help.y)).toBe(true);
  expect(hud['purse'].visible || hud['goal'].visible).toBe(false);
  run.pressStation('sifter', r.ms);
  run.release(r.ms);
  hand.update(now, 10000);
  expect(hand['space'].visible).toBe(true);
  const powder = now.bowl.powder;
  expect(powder).toBeGreaterThan(0);
  expect(run.openRecipes(r.ms)).toBe(true);
  expect(now.recipe).toEqual({ item: 'usucha', more: false, fresh: false });
  hand.update(now, 1000);
  expect(hand['space'].visible).toBe(false);
  r.wait(5);
  run.closeRecipe();
  expect(now).toMatchObject({ recipe: null, tasting: 'make', bowl: { powder } });
  hand.update(now, 10000);
  expect(hand['space'].visible).toBe(true);
  expect(hand['lesson']).toBe('sifter');
});

it('opens the affordable page, refreshes dots without moving it, and emphasizes driving once equipped', () => {
  const { now, bus } = new Robot();
  const funds = new Set(['brush']);
  const view = new DayEndView(drawings(now).scene, bus, DAYS, id => funds.has(id), () => false, () => false);
  const evening = { ...now, screen: 'dayEnd', day: 60, nextDay: true, nextPart: 'bigLight',
    upgrades: { ...now.upgrades, grill: 1, tyres: 1, iron: 1 } } as const;
  view.update(evening, 1000);
  expect(view['tab']).toBe('truck');
  expect(view['part'].body.alpha).toBe(1);
  expect(view['driveFace'].texture.key).toMatch(/driveLater$/);
  expect(view['tabs'].filter(t => t.news.visible).map(t => t.id)).toEqual(['kitchen']);
  const ready = { ...evening, nextPart: null, laterPart: { id: 'branch', day: 61 },
    upgrades: { ...evening.upgrades, bigLight: 1 } } as const;
  view.update(now, 1000);
  view.update(ready, 1000);
  expect(view['tab']).toBe('kitchen');
  expect(view['page']).toBe(1);
  expect(view['extras'].find(card => card.extra.id === 'brush')!.body.visible).toBe(true);
  expect(view['part'].body.alpha).toBeLessThan(1);
  expect(view['driveFace'].texture.key).toMatch(/-drive$/);
  funds.clear();
  view.update({ ...ready, coins: 1 }, 16);
  expect(view['tabs'].some(t => t.news.visible)).toBe(false);
  expect(view['tab']).toBe('kitchen');
  expect(view['page']).toBe(1);
});

it('adds four raised stitches only when the gold lap closes', () => {
  const { now, bus } = new Robot();
  const view = new BowlView(drawings(now).scene, bus);
  const paint = vi.spyOn(ArtSheet.prototype,'paint').mockImplementationOnce(() => {});
  view.layout(phone);
  paint.mockRestore();
  const strokes = vi.spyOn(view['ring'],'strokePath');
  const whisk = { ...now.bowl, phase: 'whisk', water: 1, foamStage: 2, foam: 0.8 } as const;
  view.update(whisk,16);
  const before = strokes.mock.calls.length;
  expect(before).toBeGreaterThan(0);
  strokes.mockClear();
  view.update({ ...whisk, foamStage: 3, foam: 1 },16);
  expect(strokes).toHaveBeenCalledTimes(before + 8);
});

it('shows the next shoot and its hint, then clears the cross without touching the foam', () => {
  const r = new Robot({ day:64, best:{}, evening:false, coins:0,
    upgrades:Object.fromEntries(DAYS.slice(0,64).filter(d => d.needs).map(d => [d.needs!,1])) });
  r.playDay(() => r.now.bowl.mix?.what === 'spring');
  const { scene } = drawings(r.now);
  const tree = new SpringView(scene);
  const counter = new StationsView(scene,r.bus);
  const hand = new HandHint(scene);
  tree.layout(phone);
  counter.layout(phone);
  const painting = vi.spyOn(ArtSheet.prototype,'paint').mockImplementation(() => {});
  try {
    counter.update(r.now,16);
    hand.layout(phone);
    hand.update(r.now,16);
    expect(hand['lesson']).toBe('mix-spring');
    const cross = counter['cross'];
    expect(counter.cancelAt(cross.x,cross.y)).toBe(true);
    r.run.pressStation('spring',r.ms);
    tree.update(r.now,500);
    expect(tree['buds'].map(b => b.shoot.visible)).toEqual([false,true,true]);
    expect(tree['buds'].map(b => b.leaf.visible)).toEqual([true,false,false]);
    const foam = r.now.bowl.foam;
    expect(r.run.cancelMix()).toBe(true);
    tree.update(r.now,16);
    counter.update(r.now,16);
    expect(counter.cancelAt(cross.x,cross.y)).toBe(false);
    expect(tree['root'].visible).toBe(false);
    expect(r.now.bowl.foam).toBe(foam);
  } finally {
    painting.mockRestore();
  }
});
