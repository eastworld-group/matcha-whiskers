import type * as Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import { castFor } from '../src/config/cast';
import { DAYS } from '../src/config/content';
import { computeLayout, foodPlace, stationPlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { DaySnapshot, GameSnapshot, Parcel } from '../src/shared/types';
import { brushArt, drawingWish, peelEdge, peelSweep, ribbonX, ribbonY } from '../src/view/applePeel';
import { ArtSheet } from '../src/view/ArtSheet';
import { BowlView } from '../src/view/BowlView';
import { EffectsView } from '../src/view/EffectsView';
import { StationsView } from '../src/view/StationsView';
import { HandHint } from '../src/view/HandHint';
import { KitchenView, standArt } from '../src/view/KitchenView';
import { ToolsView } from '../src/view/ToolsView';
import { WaiterView } from '../src/view/WaiterView';
import { MENU, Robot } from './robot';

const apple = TUNING.applePeel;
const { ribbon } = apple;
const screens = [[568, 320], [852, 393], [1024, 768], [1133, 744]] as const;
const layout = (w: number, h: number) => computeLayout(w, h, { left: 0, top: 0, right: 0, bottom: 0 }, 2);
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('the cut and the hanging peel', () => {
  it.each([-1, 1])('keeps the edge continuous and the tip above the rim in direction %i', sign => {
    for (const turns of [0, 0.25, 1, 1.2, TUNING.mix.apple.turns]) {
      const angle = peelEdge(turns * sign);
      expect(angle - peelEdge(0)).toBeCloseTo(sign * turns * 2 * Math.PI);
      const top = apple.y + apple.contact * Math.sin(angle);
      for (const length of [0, 0.2, 1, 1.5]) {
        expect(peelSweep(length, sign)).toBeCloseTo(sign * Math.min(1, length) * Math.PI * 2);
        expect(ribbonX(0, length, sign)).toBeCloseTo(0);
        expect(ribbonY(0, length, top)).toBe(0);
        for (let i = 0; i <= 100; i++) {
          const t = i / 100;
          expect(ribbonX(t, length, sign)).toBeCloseTo(-ribbonX(t, length, -sign));
          const y = ribbonY(t, length, top);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(top + y).toBeLessThanOrEqual(ribbon.bottom);
          if (!length) expect(Math.hypot(ribbonX(t, length, sign), y)).toBe(0);
        }
      }
      expect(ribbonY(0.5, 1, top)).toBeGreaterThan(ribbonY(0.5, 0.2, top));
      expect(ribbonY(1, 1, top)).toBeLessThan(ribbonY(0.7, 1, top));
    }
  });
});

function service(day = 60, oven = 0) {
  const robot = new Robot({ day, told: day, evening: false, coins: 0, best: {}, learned: MENU,
    upgrades: { oven, cake: 1, grill: 1, iron: 1, soba: 1, sumi: 1 } }, 0.55, 0.35, [DAYS[day - 1]!]);
  robot.run.skipStory();
  return robot;
}

/** Record the real views' texture choices and transforms, including the
 * two canvas composites. Keep their original frame proportions. */
function studio(snapshot: DaySnapshot) {
  const drawImage = vi.fn(), arc = vi.fn(), refresh = vi.fn();
  const context = new Proxy({ drawImage, arc }, { get: (o, key) => Reflect.get(o, key) ?? (() => {}) });
  const canvas = (key: string) => ({ key, context, refresh, getSourceImage: () => ({ width: 420, height: 360 }) });
  function sprite(_x: number, _y: number, name: string) {
    const body = {
      texture: canvas(name), visible: true, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, alpha: 1,
      get width() { return this.texture.key?.startsWith('pie-') ? 420 : 300; },
      get height() { return this.width === 420 ? 360 : 300; },
      get displayWidth() { return this.width * this.scaleX; },
      get displayHeight() { return this.height * this.scaleY; },
      setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this; },
      setTexture(key: string) { this.texture = canvas(key); return this; },
      setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
      setVisible(on: boolean) { this.visible = on; return this; },
      setRotation(r: number) { this.rotation = r; return this; },
      tint: 0xffffff,
      setTint(tint: number) { this.tint = tint; return this; },
      setAlpha(a: number) { this.alpha = a; return this; },
      getData() { return 0; },
    };
    return new Proxy(body, { get: (o, key) => Reflect.get(o, key) ??
      (typeof key === 'string' && /^(set|fill|stroke|begin|close|move|line|slice|clear|add)/.test(key) ? function(this: unknown) { return this; } : undefined) });
  }
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementation(() => {});
  const scene = {
    snapshot, sys: { renderer: { type: 1 } }, add: { image: sprite, graphics: sprite, container: sprite },
    textures: { get: canvas, exists: () => true, createCanvas: canvas },
  } as unknown as Phaser.Scene & { snapshot: DaySnapshot };
  return { scene, arc, refresh, drawImage };
}

it('changes the jar, sifter and pooled foam with the powder and puts green back', () => {
  const { now, bus, run, ms } = service(17);
  const { scene } = studio(now);
  const stations = new StationsView(scene, bus);
  const tools = new ToolsView(scene, bus);
  const bowl = new BowlView(scene, bus);
  const effects = new EffectsView(scene, bus);
  const place = layout(568, 320);
  stations.layout(place);
  bowl.layout(place);
  const test = (brown: boolean) => {
    stations.update(now, 16);
    tools.setTools(now.upgrades);
    tools.update(now.bowl, 16);
    expect(stations['buttons'][now.stations.indexOf('roast')]!.icon.texture.key).toBe(brown ? 'hojicha-open' : 'hojicha-jar');
    expect(tools['sifter'].texture.key).toBe(brown ? 'hojicha-sifter-1' : 'sifter-1');
    const tea = { ...now.bowl, phase: 'whisk', powder: 1, water: 1, foam: 1, foamStage: 3 } as const;
    bowl.update(tea, 100);
    expect(bowl['surface'].tint).toBe(brown ? 0xd9ab84 : 0xcfe8ac);
    bus.emit('sift', { powder: 1 });
    bus.emit('splash', { at: { x: 0, y: 0 }, strength: 1 });
    for (const image of [bowl['powder'], bowl['clumps'], bowl['fine'], bowl['cream'], bowl['sheen'],
      bowl['big'][0]!.image, bowl['small'][0]!.image, bowl['ripples'][0]!.image,
      ...effects['bits'].filter(bit => bit.life > 0 && /drop|puff/.test(bit.image.texture.key)).map(bit => bit.image)]) {
      expect(image.texture.key.includes('brown-')).toBe(brown);
    }
    bowl.update({ ...tea, phase: 'milk', milk: TUNING.art.least }, 100);
    expect(bowl['milkCat'].cat.visible).toBe(true);
    expect(bowl['milkCat']['mouth'].tint).toBe(brown ? 0xa9704a : 0x8fb757);
  };
  test(false);
  run.pressStation('roast', ms);
  test(true);
  run.pressStation('roast', ms);
  test(false);
});

function peeling(bowl: GameSnapshot, turn: number, cut = 0, held = true): GameSnapshot {
  const progress = Math.abs(turn) / TUNING.mix.apple.turns;
  return { ...bowl, peel: { turn, cut, ribbon: held ? progress : 0 }, mix: { what: 'apple', progress, held } };
}

it('rests the tea, clips in both directions, drops onto the board and leaves Sumi alone', () => {
  const { bus, now } = service();
  const { scene, arc, refresh } = studio(now);
  const tools = new ToolsView(scene, bus);
  const bowl = new BowlView(scene, bus);
  const tea = { ...now.bowl, phase: 'whisk', water: 1, foam: 1, foamStage: 3, honey: true } as const;
  const fruit = tools['apple'];
  for (const sign of [-1, 1]) {
    tools.update(peeling(tea, 0), 16);
    expect(fruit['guide'].visible).toBe(true);
    const active = peeling(tea, sign);
    tools.update(active, 16);
    expect(fruit['guide'].visible).toBe(false);
    expect(fruit['knife'].texture.key).toBe('peeler-1');
    expect(arc.mock.calls.at(-1)![5]).toBe(sign < 0);
    refresh.mockClear();
    tools.update(active, 16);
    expect(refresh).not.toHaveBeenCalled();
    bowl.layout(layout(568, 320));
    bowl.update(active, 16);
    expect(bowl['bowl'].alpha).toBe(1);
    expect(bowl['tea'].visible).toBe(true);
    const band = fruit['bands'][fruit['next']]!.image;
    bus.emit('peeled', { whole: false });
    tools.update(peeling(tea, sign, 1, false), ribbon.fall * 1000);
    expect(band).toMatchObject({ visible: true, x: ribbon.boardX, y: ribbon.boardY });
    tools.update(tea, 2000);
    expect(band.visible).toBe(false);
    bus.emit('peeled', { whole: false });
    tools.update(tea, 16);
    expect(fruit['board'].visible || fruit['fruit'].visible).toBe(false);
  }
});

it.each(['cake', 'pie', 'zunda'] as const)('selects all four %s pictures, including a full upgraded stand', item => {
  for (let slices = 0; slices <= 7; slices++) {
    expect(standArt({ item, slices, flowers: 0, most: 7, progress: 0 })).toBe(item + '-' + Math.min(3, slices));
  }
});

it.each([[24, 0, false], [57, 0, true], [24, 1, true]] as const)(
  'shows the oven on day %i at level %i only when available', (day, level, visible) => {
    const { bus, now } = service(day, level);
    const { scene } = studio(now);
    const kitchen = new KitchenView(scene, bus);
    kitchen.layout(layout(568, 320));
    kitchen.update(now, 16);
    expect(kitchen['oven'].visible).toBe(visible);
  },
);

it.each(screens)('fits the tools and keeps each flower with its pie at %i × %i', (w, h) => {
  const { bus, now } = service();
  const { scene, drawImage } = studio(now);
  const kitchen = new KitchenView(scene, bus);
  const tools = new ToolsView(scene, bus);
  const place = layout(w, h);
  kitchen.layout(place);
  tools.layout(place);
  const cell = foodPlace(place, 'cake', ['cake', 'grill', 'iron']);
  const basket = stationPlace(place, now.stations.indexOf('chestnut'), now.stations.length);
  const cake = { ...now.cake!, progress: 0.5, most: 7, slices: 7 };
  const cast = castFor(DAYS[59]!);
  for (let i = 0; i < 4; i++) {
    const upgrades = { ...now.upgrades, oven: i, brush: i };
    kitchen.update({ ...now, cake, upgrades }, 16);
    tools.setTools(upgrades);
    tools.update({ ...now.bowl, mix: { what: 'chestnut', held: true, progress: 0 } }, 50);
    const oven = kitchen['oven'], brush = kitchen['brush'];
    expect(oven.texture.key).toBe('oven-' + (i + 1));
    expect(brush.texture.key).toBe('brush-' + (i + 1));
    expect(tools['held'].texture.key).toBe(brush.texture.key);
    expect(brushArt(56, upgrades)).toBe('piping-bag');
    expect(cast.has(brushArt(60, upgrades))).toBe(true);
    expect(Math.abs(brush.x - basket.x)).toBeLessThan(basket.w / 2);
    expect(kitchen['light'].visible).toBe(true);
    expect(oven.y - oven.displayHeight).toBeGreaterThanOrEqual(cell.y - cell.h / 2 - 0.01);
    expect(Math.abs(oven.x - cell.x) + oven.displayWidth / 2).toBeLessThan(cell.w / 2);
  }
  bus.emit('peeled', { whole: true });
  kitchen.update({ ...now, cake }, apple.flower.flight * 500);
  expect(kitchen['rose'].rotation).toBeCloseTo(Math.PI);
  expect(kitchen['rose'].y).toBeLessThan(place.bowl.y);
  for (let flowers = 7; flowers >= 0; flowers--) {
    kitchen.update({ ...now, cake: { ...cake, progress: 0, flowers } }, 1000);
    expect(kitchen['flowers'].filter(image => image.visible)).toHaveLength(flowers);
    expect(kitchen['light'].visible || kitchen['rose'].visible).toBe(false);
  }
  const waiter = new WaiterView(scene, bus, kitchen['drawings']);
  waiter.layout(place);
  const plain: Parcel = { id: 1, item: 'pie', paws: 3, table: 0 };
  const whole = { ...plain, id: 2, whole: true } as const;
  drawImage.mockClear();
  kitchen.update({ ...now, rail: [whole, plain] }, 16);
  expect(kitchen['flyers'][0]!.image.texture.key).toBe('flower-pie');
  waiter.update({ ...now, waiter: { ...now.waiter, carrying: [plain, whole] } }, 16);
  expect(waiter['cups'].map(image => image.texture.key)).toEqual(['pie', 'flower-pie']);
  expect(drawImage).toHaveBeenCalledTimes(2);
  kitchen.update({ ...now, day: 50, cake: { ...cake, item: 'cake' } }, 16);
  expect(kitchen['oven'].visible || kitchen['brush'].visible).toBe(false);
});

it('circles once, retries after three cuts, and leaves the target’s drawing to the guide', () => {
  const robot = service();
  const { now, bus } = robot;
  for (let i = 0; i < 150 && now.target < 0; i++) robot.wait(0.1);
  const { scene } = studio(now);
  const hand = new HandHint(scene), bowl = new BowlView(scene, bus);
  hand.layout(layout(852, 393));
  bowl.layout(layout(852, 393));
  const waiting = { ...now, bowl: peeling(now.bowl, 0, 0, false) };
  const delay = TUNING.hint.firstDelay * 1000 + 16;
  hand.update(waiting, delay);
  expect(hand['lesson']).toBe('mix-apple');
  hand.update(waiting, apple.hint.seconds * 1000);
  hand.update(waiting, delay);
  expect(hand['lesson']).toBeNull();
  hand.update({ ...now, bowl: peeling(now.bowl, 1, 3, false) }, 16);
  hand.update(now, 16);
  hand.update(waiting, delay);
  expect(hand['lesson']).toBe('mix-apple');
  hand.update(now, 16);
  hand.update(waiting, delay);
  expect(hand['lesson']).toBeNull();
  const guest = now.guests.find(g => g.table === now.target)!;
  for (const draw of ['stripes', 'dots', 'ring'] as const) {
    scene.snapshot = { ...now, guests: [{ ...guest, order: [{ item: 'chestnut', draw, sent: false, served: false }] }],
      bowl: { ...now.bowl, water: 1, mix: { what: 'chestnut', progress: 0, held: false } } };
    expect(drawingWish(scene.snapshot)).toBe(draw);
    expect(drawingWish({ ...scene.snapshot, target: -1 })).toBeUndefined();
    hand.update(scene.snapshot, delay);
    expect(hand['lesson']).toBeNull();
    bowl.update(scene.snapshot.bowl, 16);
    expect(bowl['guide'].alpha).toBe(apple.guide.alpha);
    bowl.update({ ...scene.snapshot.bowl, mix: { what: 'chestnut', progress: 1 / 3, held: true } }, 16);
    expect(bowl['guide'].alpha).toBe(0);
  }
});

it('follows the turn speed, goes quiet at rest and suppresses all new cues on mute or pause', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  const { now, bus } = service();
  const mute = new MuteSwitch();
  const speaker = new SoundPresenter(bus, mute);
  const tone = vi.fn(), paper = vi.fn();
  const param = () => ({ setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(),
    linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = (start = vi.fn()) => ({ start, stop: vi.fn(), gain: param(), frequency: param(), Q: {}, connect: (to: unknown) => to });
  const context = { state: 'running', currentTime: 1, close: async () => {}, createGain: node, createBiquadFilter: node,
    createOscillator: () => node(tone), createBufferSource: () => node(paper) };
  const master = node(), swish = node(), pour = node();
  Object.assign(speaker, { voices: { context, master, swish, swishTop: node(), swishTone: node(), pour, pourTone: node(), milk: node(),
    place: node(), placeTone: node(), music: { listen: vi.fn(), update: vi.fn() } } });
  speaker.follow(now, 16);
  const volume = (turn: number) => {
    speaker.update(peeling(now.bowl, turn), 50);
    return swish.gain.setTargetAtTime.mock.calls.at(-1)![0] as number;
  };
  const cues = () => {
    bus.emit('mix', { what: 'apple', progress: 0.5 });
    bus.emit('peeled', { whole: false });
    bus.emit('peeled', { whole: true });
    bus.emit('wish', { table: 0, count: 1 });
    bus.emit('cake', { slices: 2 });
  };
  const slow = volume(-0.01);
  expect(slow).toBeGreaterThan(0);
  expect(volume(-0.08)).toBeGreaterThan(slow);
  expect(volume(-0.08)).toBe(0);
  cues();
  expect(tone).toHaveBeenCalledTimes(5);
  expect(paper).toHaveBeenCalledTimes(1);
  tone.mockClear();
  paper.mockClear();
  mute.muted = true;
  cues();
  expect(volume(0.2)).toBe(0);
  mute.muted = false;
  bus.emit('paused', { on: true });
  cues();
  expect(volume(0.4)).toBe(0);
  expect(tone).not.toHaveBeenCalled();
  expect(paper).not.toHaveBeenCalled();
  // The kettle is quiet behind every page, and goes on afterwards.
  const kettle = (day: DaySnapshot) => {
    speaker.follow(day, 16);
    speaker.update({ ...day.bowl, peel: null }, 50);
    return pour.gain.setTargetAtTime.mock.calls.at(-1)![0] as number;
  };
  bus.emit('paused', { on: false });
  bus.emit('pourStart', undefined);
  const open = { ...now, paused: false, home: false, recipe: null };
  expect(kettle(open)).toBeGreaterThan(0);
  for (const page of [{ paused: true }, { home: true }, { recipe: { item: 'pie', fresh: false, more: false } }]) {
    expect(kettle({ ...open, ...page } as DaySnapshot)).toBe(0);
  }
  expect(kettle(open)).toBeGreaterThan(0);
  speaker.destroy();
});
