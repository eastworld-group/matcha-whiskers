import type * as Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ART, type ArtName } from '../src/config/art';
import { DAYS, EXTRAS, PARTS, RECIPES } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { GUESTS, REGULARS } from '../src/config/guests';
import { type Box, computeLayout, PAGE, pagePlace } from '../src/config/layout';
import { SCENES, speaksThere } from '../src/config/scenes';
import { ENDINGS, STORY } from '../src/config/story';
import { TASKS } from '../src/config/tasks';
import { TUNING } from '../src/config/tuning';
import { EventBus } from '../src/shared/events';
import type { DaySnapshot, Shot } from '../src/shared/types';
import { BookView, bookLines } from '../src/view/BookView';
import { DayEndView } from '../src/view/DayEndView';
import { beadPlace, CARD_EFFECT, CARD_NAME, PART_EFFECT, PART_NAME } from '../src/view/eveningLayout';
import { AOMORI, CARD, CHAPTER_DAYS, dayPlace, MAP, NORTH_ROAD, OPEN, SIGNS } from '../src/view/homeLayout';
import { LivePainting } from '../src/view/LivePainting';
import { MapView } from '../src/view/MapView';
import { lampsLit, TruckParts } from '../src/view/moments';
import { Robot } from './robot';
import { TasksView } from '../src/view/TasksView';
import { ALL, ARROWS, collectPlace, LEAF } from '../src/view/tasksLayout';
import { GardenView } from '../src/view/GardenView';
import { BACK, bookCard, lovedBy, NOTE, PLANT, UNDER_PURSE } from '../src/view/pageLayout';
import { Crisp, fileOf } from '../src/view/pictures';
import { focusOf, HALF, paintingHeight, paintingLeft, paintingScaleX, paintingSway, paintingTop, coverScale, SHEET, sideOf, storyPlace } from '../src/view/storyLayout';
import { scenesFor, StoryView } from '../src/view/StoryView';

const days = [57, 58, 59, 60, 61, 62, 63];
const shots = [...new Set(days.flatMap(day => [...STORY[day]!, ...ENDINGS[day]!].map(line => line.shot)))].filter(shot => shot !== 'title');
const { story } = TUNING;
const screens = [[568, 320], [852, 393], [1024, 768], [1133, 744]] as const;
const inside = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 + a.w <= b.w && Math.abs(a.y - b.y) * 2 + a.h <= b.h;
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w || Math.abs(a.y - b.y) * 2 >= a.h + b.h;

it('loads just the paintings of the remaining lines, including the cloth on day 61', () => {
  expect(shots).toHaveLength(16); // Fifteen new paintings and the old map.
  for (const day of days) for (const told of [false, true]) {
    const lines = [...(told ? [] : STORY[day]!), ...ENDINGS[day]!];
    const names = scenesFor(day, told);
    expect(new Set([...names].filter(name => name.startsWith('story-')))).toEqual(
      new Set(lines.filter(line => line.shot !== 'title').map(line => `story-${line.shot}`)));
    for (const name of names) {
      expect(ART[name], name).toBeDefined();
      expect(fileOf(name), name).toBeTruthy();
    }
    for (const { who, mood, shot } of lines) {
      if (!who || speaksThere(shot, who)) continue;
      const cat = who === 'grandma' ? who : `${who}-chat`;
      expect(names).toContain(`${cat}-${mood ?? 'idle'}`);
    }
  }
  for (let day = 1; day <= 56; day++) {
    const names = scenesFor(day);
    for (const shot of shots) if (shot !== 'map') expect(names.has(`story-${shot}` as ArtName)).toBe(false);
  }
});

describe.each(screens)('%i × %i', (width, height) => {
  const layout = computeLayout(width, height, { top: 0, left: 0, right: 0, bottom: 0 }, 2);
  const { scale } = pagePlace(layout);

  it('keeps painted cats beside the box and faces clear of the buttons throughout the drift', () => {
    for (const shot of shots) {
      const side = sideOf(shot);
      const { box, cat, skip, picture } = storyPlace(layout, side);
      const size = Math.min(cat.w / 640, cat.h / (HALF * 760));
      const speaker = { x: cat.x + size * 320, y: cat.y - size * HALF * 380, w: size * 640, h: size * HALF * 760 };
      expect(inside(speaker, picture) && apart(speaker, skip), shot).toBe(true);
      for (const zoom of [story.zoom - story.arrive - story.breath, story.zoom + story.breath]) {
        const s = coverScale(picture, SHEET.w, SHEET.h) * zoom;
        const sx = paintingScaleX(shot, picture, s);
        const tall = paintingHeight(shot, picture, SHEET.h * s);
        const top = paintingTop(picture, tall, focusOf(shot));
        for (const sway of [0, 2 * story.drift]) {
          const left = paintingLeft(picture, SHEET.w * sx, side, paintingSway(shot, sx, sway));
          const start = left + (side === 'left' ? SHEET.w - SHEET.part : 0) * sx;
          for (const c of SCENES[shot]!.cats) {
            const x = start + c.x * SHEET.part * sx;
            const y = top + (c.top + c.foot) * tall / 2;
            const body = { x, y, w: c.w * SHEET.part * sx, h: (c.foot - c.top) * tall };
            expect(inside(body, picture) && apart(body, box) && apart(body, speaker), shot).toBe(true);
            // The face is below the ears, in the upper half of the cat.
            const face = { ...body, y: y - body.h * 0.16, h: body.h * 0.32 };
            for (const button of [layout.pause, layout.mute, skip]) expect(apart(face, button), shot).toBe(true);
          }
          if (shot === 'lit') expect(left + TUNING.story9.stars.right * sx).toBeLessThan(width);
        }
      }
    }
  });

  it('has two stops, one chapter and seven separate 44 px targets on both roads', () => {
    expect(CHAPTER_DAYS[NORTH_ROAD]).toEqual(days);
    const sendai = SIGNS[NORTH_ROAD]!;
    expect(AOMORI.y).toBeLessThan(sendai.y);
    expect(AOMORI.x).toBeLessThan(sendai.x);
    const check = (buttons: Box[], page: Box) => {
      for (const [i, b] of buttons.entries()) {
        expect(inside(b, page)).toBe(true);
        expect(Math.min(b.w, b.h) * scale).toBeGreaterThanOrEqual(44);
        for (const other of buttons.slice(i + 1)) expect(apart(b, other)).toBe(true);
      }
    };
    check([...SIGNS, AOMORI], MAP);
    check([...days.map((_, i) => dayPlace(i, days.length, NORTH_ROAD)), OPEN], CARD);
    check(days.map((_, i) => beadPlace(i, days.length, days[0])), { x: 0, y: 0, ...PAGE });
  });
});

// Stand in for the renderer, including a wide font. Keep the real page controls and fitting code.
class Drawing {
  visible = true;
  text = '';
  scaleX = 1;
  scaleY = 1;
  alpha = 1;
  texture = { key: '' };
  private wrap = Infinity;
  constructor(public x = 0, public y = 0, private font = 14) {}
  get width() { return Math.min(this.wrap, Math.max(1, this.text.length) * this.font * 0.61); }
  get height() { return Math.max(1, Math.ceil(this.text.length * this.font * 0.61 / this.wrap)) * this.font * 1.2; }
  get displayWidth() { return this.width * this.scaleX; }
  get displayHeight() { return this.height * this.scaleY; }
  setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this; }
  setText(text: string) { this.text = text; return this; }
  setFontSize(size: number) { this.font = size; return this; }
  setWordWrapWidth(w: number) { this.wrap = w; return this; }
  setTexture(key: string) { this.texture.key = key; return this; }
  setVisible(v: boolean) { this.visible = v; return this; }
  setX(x: number) { this.x = x; return this; }
  setY(y: number) { this.y = y; return this; }
  setPosition(x: number, y: number) { return this.setX(x).setY(y); }
  add() { return this; }
  addAt() { return this; }
  setOrigin() { return this; }
  setLineSpacing() { return this; }
  setRotation() { return this; }
  setDepth() { return this; }
  setAlpha() { return this; }
  setFlipX() { return this; }
  setPadding() { return this; }
}

function scene() {
  const draw = (x: number, y: number) => new Drawing(x, y);
  const text = (x: number, y: number, _: string, style: { fontSize: string }) => new Drawing(x, y, parseFloat(style.fontSize));
  vi.spyOn(Crisp.prototype, 'paint').mockReturnValue(false);
  return {
    add: { image: draw, container: draw, graphics: draw, text },
    textures: { exists: () => true, createCanvas: draw, get: () => ({ getSourceImage: draw }) },
  } as unknown as Phaser.Scene;
}
afterEach(() => vi.restoreAllMocks());

it('selects the right part of the road from either pin and lets each ticket change the destination', () => {
  const map = new MapView(scene(), { canOpen: () => true, wasGold: () => false, openDay: () => null, fare: () => null });
  const now = { day: 60, stop: 'aomori', record: {}, home: true } as DaySnapshot;
  map.show();
  map.update(now, 1000);
  const tap = ({ x, y }: Box) => map.buttonAt(x, y);
  for (const pin of [SIGNS[NORTH_ROAD]!, AOMORI]) {
    map.choose(Number(tap(pin)!.split('-')[1]));
    map.update(now, 16);
    expect(tap(OPEN)).toBe(pin === AOMORI ? 'open-60' : 'open-63');
    for (const [index, day] of days.entries()) {
      expect(tap(dayPlace(index, days.length))).toBe(`day-${day}`);
      map.pick(day);
      map.update(now, 16);
      expect(tap(OPEN)).toBe(`open-${day}`);
    }
  }
});

it('opens the Aomori leaf, fits every line and shows each new friend’s favourite', () => {
  const book = new BookView(scene());
  const guests = REGULARS.slice(25, 28);
  expect(guests).toEqual(['yama', 'ringo', 'sasa']);
  const friends = Object.fromEntries(guests.map(guest => [guest, 3]));
  const now = { home: true, friends } as DaySnapshot;
  book.show();
  book.update(now, 1000);
  for (const guest of guests) {
    const { x, y } = bookCard(REGULARS.indexOf(guest));
    expect(book.buttonAt(x, y)).toBe(`cat-${guest}`);
    const info = GUESTS[guest];
    const piece = GARDEN.find(one => one.id === info.likes)!;
    expect(lovedBy(piece, friends)).toContain(info.name);
    for (const line of bookLines(guest)) {
      book.choose(guest);
      book.update(now, 16);
      expect(book['name'].text).toContain(info.trait);
      expect(book['about'].text).toBe(line);
      expect(book['wish'].text).toContain(info.wish);
      expect(book['favourite'].text).toContain(piece.name.toLowerCase());
      for (const label of [book['name'], book['about'], book['wish'], book['favourite']]) {
        expect(label.displayWidth).toBeLessThanOrEqual(NOTE.w - 29);
        expect(label.y + label.displayHeight).toBeLessThan(NOTE.y + 103);
      }
    }
  }
});

it('fits every part and every step, including the longest shop names and effects', () => {
  const shop = new DayEndView(scene(), new EventBus(), DAYS, () => true, () => true, () => false);
  for (const part of PARTS) {
    shop['showPart']({ nextPart: part.id } as DaySnapshot, 0);
    expect(shop['part'].name.text).toBe(part.name);
    expect(shop['part'].name.displayWidth).toBeLessThanOrEqual(PART_NAME.w + 0.01);
    expect(shop['part'].effect.displayHeight).toBeLessThanOrEqual(PART_EFFECT.size * 2.6);
  }
  for (const extra of EXTRAS) {
    const card = shop['extras'].find(one => one.extra === extra)!;
    for (let level = 0; level <= extra.effects.length; level++) {
      shop['showExtra'](card, level, 0);
      expect(card.name.displayWidth).toBeLessThanOrEqual(CARD_NAME.w + 0.01);
      expect(card.effect.displayHeight).toBeLessThanOrEqual(CARD_EFFECT.size * 2.6);
      if (!extra.steps) continue;
      const step = extra.steps[Math.min(level + 1, extra.steps.length - 1)]!;
      expect(card.name.text).toBe(step.name);
      expect(card.icon.texture.key).toBe(step.icon);
      if (level < extra.effects.length) expect(card.now.texture.key).toBe(extra.steps[level]!.icon);
    }
  }
});

it('uses the recipe illustrations and task icons from the road data', () => {
  for (const recipe of Object.values(RECIPES)) {
    expect(recipe.steps.length).toBeLessThanOrEqual(4);
    for (const name of [recipe.picture, ...recipe.steps.map(step => step.icon)]) expect(fileOf(name)).toBeTruthy();
  }
  expect(TASKS.find(task => task.id === 'stars-aomori')?.count).toBe(days.length * 3);
  for (const task of TASKS) expect(fileOf(task.icon)).toBeTruthy();
});

it('holds only the street call for half a second once the whole line is visible', () => {
  const call = ENDINGS[61]!.find(line => line.shot === 'calling')!;
  const data = new Map<string, unknown>();
  const words = Object.assign(new Drawing(), {
    getData: (key: string) => data.get(key),
    setData(key: string, value: unknown) { data.set(key, value); return this; },
    getWrappedText: (line: string) => [line],
  });
  const view: StoryView = Object.assign(Object.create(StoryView.prototype), {
    shot: 'calling' as Shot, line: call, at: 5, lineAge: 1, told: call.text.length, clock: 1, rest: 0,
    spread: storyPlace(computeLayout(568, 320, { top: 0, left: 0, right: 0, bottom: 0 }, 1), 'right'),
    words, cat: { mesh: new Drawing() }, chat: new Drawing(), paws: new Drawing(), next: new Drawing(), reply: new Drawing(),
  });
  view['playChat'](0);
  expect(words.text).toBe(call.text);
  expect(TUNING.story9.call.type).toBeGreaterThan(story.type);
  view['playChat'](0.49);
  expect(view.finishLine(5)).toBe(true);
  view['playChat'](0.02);
  expect(view.finishLine(5)).toBe(false);
});

it('moves the two painted stars closer without crossing and leaves the drawing scene still', () => {
  const { stars } = TUNING.story9;
  const { columns, rows } = TUNING.living;
  const mesh = Object.assign(new Drawing(), { vertices: [] as number[], buildOrderedIndices() {} });
  const stage = { sys: { renderer: { type: 2 } }, add: { mesh2d: () => mesh } } as unknown as Phaser.Scene;
  const live = new LivePainting(stage);
  live.wake(new Drawing() as unknown as Phaser.GameObjects.Image, 'story-lit', SCENES.lit!, 'right');
  const distance = (seconds: number) => {
    live.update(seconds, null, false);
    const row = Math.round(stars.y / SHEET.h * rows);
    const left = 4 * (row * (columns + 2) + columns - 1);
    return mesh.vertices[left + 4]! - mesh.vertices[left]!;
  };
  const start = distance(0);
  const halfway = distance(stars.seconds / 2);
  const close = distance(stars.seconds / 2);
  expect(start).toBe(stars.right - stars.left);
  expect(start).toBeGreaterThan(halfway);
  expect(halfway).toBeGreaterThan(close);
  expect(close).toBeGreaterThan(0);
  expect(distance(stars.seconds)).toBe(close);
  expect(SCENES.draw!.swings).toBeUndefined();
  for (const shot of ['streamers', 'wishes'] as const) expect(SCENES[shot]!.swings!.length).toBeGreaterThan(0);
});

it('fits the lantern to the cab and brings the branch along only after purchase', () => {
  const fittings = new TruckParts(scene());
  const truck = { x: 150, y: 620 / 3, originX: 0.5, originY: 1, displayWidth: 300, displayHeight: 620 / 3,
    scaleX: 1 / 3, scaleY: 1 / 3 } as Phaser.GameObjects.Image;
  const upgrades = { bigLight: 0, branch: 0 };
  const show = (lit = false) => fittings.follow(truck, upgrades as DaySnapshot['upgrades'], lit);
  show();
  expect(fittings.images.every(image => !image.visible)).toBe(true);
  upgrades.bigLight = 1;
  show();
  const lamp = fittings.images[0]!;
  expect(lamp.visible).toBe(true);
  expect(lamp.x).toBeCloseTo(48);
  expect(lamp.y).toBeCloseTo(75);
  expect(lamp.displayWidth).toBeCloseTo(58);
  expect(fittings.images[1]!.visible).toBe(false);
  upgrades.branch = 1;
  show();
  expect(fittings.images[1]!.visible).toBe(true);
  expect(lamp.texture.key).toBe('big-light');
  show(true);
  expect(lamp.texture.key).toBe('big-light-on');
  expect([lampsLit({ day: 60, screen: 'service' }), lampsLit({ day: 61, screen: 'service' }), lampsLit({ day: 60, screen: 'dayEnd' })]).toEqual([false, true, true]);
});

const devices = [[568, 320], [667, 375], [852, 393], [1133, 744], [1180, 820]] as const;

it.each(devices)('keeps Collect all clear of navigation and individual rewards at %i × %i', (w, h) => {
  const layout = computeLayout(w, h, { top: 0, right: 0, bottom: 0, left: 0 }, 2);
  const { scale, x, y } = pagePlace(layout);
  expect(Math.min(ALL.w, ALL.h) * scale).toBeGreaterThanOrEqual(44);
  expect(inside(ALL, { ...PAGE, x: 0, y: 0 })).toBe(true);
  expect(apart({ x: x + ALL.x * scale, y: y + ALL.y * scale, w: ALL.w * scale, h: ALL.h * scale }, layout.mute)).toBe(true);
  for (const box of [BACK, ...ARROWS, ...Array.from({ length: LEAF }, (_, i) => collectPlace(i))]) {
    expect(apart(ALL, { ...box, w: Math.max(box.w, 44 / scale), h: Math.max(box.h, 44 / scale) })).toBe(true);
  }
});

it('pays exactly the displayed sum across task pages in one save, without paying twice', () => {
  const best = Object.fromEntries(DAYS.map(({ day }) => [day, 3]));
  const { run, now, bus } = new Robot({ day: 1, best, evening: true, coins: 10, upgrades: {}, rewards: ['stars-hills'] });
  run.goHome();
  const view = new TasksView(scene());
  view.show();
  view.update(now, 1000);
  const done = now.tasks.filter(t => t.have >= t.count && !t.got);
  expect(done.length).toBeGreaterThan(LEAF);
  const sum = TASKS.filter(t => done.some(d => d.id === t.id)).reduce((n, t) => n + t.coins, 0);
  const coins = now.coins;
  view.flip(1);
  expect(view['total'].text).toBe(String(sum));
  expect(view.buttonAt(ALL.x, ALL.y)).toBe('task-all');
  const reward = vi.fn();
  bus.on('rewarded', reward);
  expect(run.collectTask('all')).toBe(true);
  expect(now.coins).toBe(coins + sum);
  expect(reward).toHaveBeenCalledTimes(1);
  expect(run.collectTask('all')).toBe(false);
  expect(run.collectTask(done[0]!.id)).toBe(false);
  expect(now.tasks.filter(t => !t.got).every(t => t.have < t.count)).toBe(true);
  view.update(now, 16);
  expect(view.buttonAt(ALL.x, ALL.y)).toBeNull();
  const resumed = new Robot(run.progress);
  resumed.run.goHome();
  expect(resumed.run.collectTask('all')).toBe(false);
  expect(resumed.now.coins).toBe(coins + sum);
});

it('leaves a single reward on its card', () => {
  const { run, now } = new Robot({ day: 1, best: {}, evening: false, coins: 0, upgrades: {}, guests: 10 });
  run.goHome();
  const view = new TasksView(scene());
  view.show();
  view.update(now, 1000);
  expect(view.buttonAt(ALL.x, ALL.y)).toBeNull();
  expect(run.collectTask('all')).toBe(false);
  const one = collectPlace(0);
  expect(view.buttonAt(one.x, one.y)).toBe('task-guests-10');
  expect(run.collectTask('guests-10')).toBe(true);
});

it('labels garden and house purchases, leaving future pieces dated and owned pieces off sale', () => {
  const { now, bus } = new Robot();
  const view = new GardenView(scene(), bus, () => true);
  const day = { ...now, home: true, record: { 39: 1 } };
  view['build'](day);
  view.show();
  view['tell'](day);
  for (const piece of [...GARDEN, ...HOUSE]) {
    if (piece === HOUSE[0]) {
      view.choose('house');
      view['tell'](day);
    }
    view.choose(piece.id);
    view['tell']({ ...day, record: { 50: 1 } });
    expect(view['plant'].visible).toBe(true);
    expect(view['buy']).toMatchObject({ visible: true, text: 'Buy' });
    expect(view['priceCoin'].visible).toBe(true);
    const cost = view['cost'];
    expect(cost.text).toBe(String(TUNING.garden.costs[piece.id]));
    expect(cost.x + cost.displayWidth / 2).toBeLessThan(PLANT.w / 2);
    expect(cost.x - cost.displayWidth / 2).toBeGreaterThan(view['priceCoin'].x + 19 / 2);
    expect(view['buy'].y + view['buy'].displayHeight / 2).toBeLessThan(cost.y - cost.displayHeight / 2);
    for (const [w, h] of devices) {
      const { scale } = pagePlace(computeLayout(w, h, { top: 0, right: 0, bottom: 0, left: 0 }, 2));
      expect(Math.min(view['buy'].displayHeight, cost.displayHeight) * scale).toBeGreaterThan(14);
      expect(cost.y + cost.displayHeight / 2).toBeLessThan(UNDER_PURSE.h / 2);
    }
  }
  view['tell'](day);
  expect(view['cost']).toMatchObject({ text: 'Day 50', x: 0, y: 0 });
  expect(view['buy'].visible || view['priceCoin'].visible).toBe(false);
  view['tell']({ ...day, garden: { sign: true } });
  expect(view['plant'].visible).toBe(false);
});
