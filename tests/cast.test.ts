import type * as Phaser from 'phaser';
import { expect, it, vi } from 'vitest';
import { ART, UJI_ART, isTalking, type ArtName } from '../src/config/art';
import { castFor, isGarden, NAMES } from '../src/config/cast';
import { CHAPTERS, CONTEST, DAYS, EXTRAS, FEATS, menuOf, PARTS, RAIN, isOnStand, recipeFor, RIGS, STAND_ART } from '../src/config/content';
import { GUESTS, REGULARS } from '../src/config/guests';
import { TASKS } from '../src/config/tasks';
import { DayRun } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { StationId } from '../src/shared/types';
import { CREW } from '../src/view/eveningLayout';
import { Crisp, fit, picture, PictureQueue, served, swap } from '../src/view/pictures';
import { picturesFor, scenesFor } from '../src/view/StoryView';

const props: Record<StationId, ArtName[]> = {
  cheese: ['cheese-crock', 'cheese-spatula', 'snowcheese'],
  milk: ['milk', 'latte'], ice: ['ice', 'ice-cube', 'iced'], soda: ['soda', 'float'],
  honey: ['honey-pot', 'honey-dipper', 'honey'], berry: ['berry', 'berry-one', 'masher', 'strawberry'],
  roast: ['hojicha-jar', 'hojicha-open', 'hojicha-sifter', 'hojicha-sifter-1', 'hojicha-sifter-2', 'hojicha-sifter-3', 'hojicha'], sugar: ['sugar-jar', 'sugar-spoon', 'sugar'],
  ube: ['ube-yam', 'ube-jug', 'ube'], sesame: ['sesame-jar', 'pestle', 'sesame'],
  lemon: ['lemon-crate', 'lemon-half', 'squeezer', 'lemon'], chestnut: ['chestnut-basket', 'piping-bag', 'chestnut'],
  spring: ['spring', 'spring-twig', 'spring-shoot', 'spring-branch', 'spring-leaf'],
  apple: ['apple-crate', 'apple', 'apple-whole', 'apple-bare', 'apple-flower', 'apple-peel'],
  sifter: ['sifter'], kettle: ['kettle'],
};

it('covers every guest and helper pose, station, menu, upgrade and shop step across the road', () => {
  const union = new Set<ArtName>();
  for (const plan of DAYS) {
    const names = castFor(plan);
    const need = (name: ArtName) => expect(names.has(name), `Day ${plan.day}: ${name}`).toBe(true);
    const poses = (cat: string) => {
      for (const name of NAMES) if (name.startsWith(cat + '-') && !name.includes('-chat-')) need(name);
    };
    for (const { guest } of plan.guests) {
      expect(GUESTS[guest]).toBeDefined();
      poses(guest);
    }
    need(CHAPTERS.find(({ stops }) => stops.includes(plan.stop))!.sign);
    need(FEATS[plan.goal.feat].icon);
    if (RAIN.has(plan.day)) { need('umbrella'); need('puddle'); }
    if (CONTEST.has(plan.day)) poses('gen');
    if (plan.kitten) poses('kitten');
    for (const station of plan.stations) for (const name of props[station]) need(name);
    if (plan.stations.includes('honey') && plan.stations.includes('lemon')) need('honeylemon');
    for (const { icon, from } of TASKS) if (from <= plan.day + 1) need(icon);
    const levels = new DayRun(new EventBus(), DAYS).snapshot.upgrades;
    for (const item of menuOf(plan)) {
      const recipe = recipeFor(item, plan.stop);
      need(recipe.picture);
      for (const { icon } of recipe.steps) need(icon);
      for (const n of [0, 1, 2]) need(served(item, { ...levels, dangoTaste: n, taiyakiTaste: n, cakeTaste: n }));
      if (isOnStand(item)) for (const slices of STAND_ART[item].stand) need(slices);
    }
    const parts = new Set(DAYS.slice(0, plan.day).map(({ needs }) => needs));
    for (const { id, icon } of PARTS) if (parts.has(id)) need(icon);
    for (const { part, picture } of RIGS) if (!part || parts.has(part)) need(picture);
    for (const { part, picture } of CREW) if (parts.has(part)) poses(picture.split('-')[0]!);
    if (parts.has('pon')) need('lemon-water');
    if (parts.has('lamps')) need('snow-lantern');
    for (const { id, icon, steps, from, with: part } of EXTRAS) {
      if (from > plan.day || (part && !parts.has(part))) continue;
      need(icon);
      if (id === 'kitty') poses('helper');
      for (const step of steps ?? []) need(step.icon);
    }
    for (const name of [...names, ...scenesFor(plan.day)]) union.add(name);
  }
  // The scene library includes alternate expressions even when no current line uses that mood.
  for (const name of NAMES) if (isGarden(name) || isTalking(name)) union.add(name);
  expect([...union].sort()).toEqual(Object.keys(ART).sort());
});

it('first loads the northern tools, props and wishes where they are used', () => {
  for (const plan of DAYS) {
    const names = castFor(plan);
    const from = (day: number, ...pictures: ArtName[]) => {
      for (const name of pictures) expect(names.has(name), `day ${plan.day}, ${name}`).toBe(plan.day >= day);
    };
    for (const name of ['hojicha-jar', 'hojicha-open', 'hojicha-sifter'] as const) {
      expect(names.has(name)).toBe(plan.stations.includes('roast'));
    }
    for (const name of ['apple-whole', 'apple-bare', 'apple-flower'] as const) {
      expect(names.has(name)).toBe(plan.stations.includes('apple'));
    }
    expect(scenesFor(plan.day).has('story-covered')).toBe(plan.day === 61);
    from(58, 'street-1', 'street-4', 'street-lamp', 'street-fish', 'street-drum');
    from(60, 'icon-dots', 'icon-stripes', 'icon-ring', 'brush-1', 'brush-4');
    from(61, 'big-light-on');
    from(62, 'wish-1', 'wish-2', 'wish-3', 'wish-4', 'wish-5');
  }
  const replay = castFor(DAYS[0]!, { branch: 1, bigLight: 1, street: 3 });
  for (const name of ['wish-1', 'big-light-on', 'street-drum'] as const) expect(replay).toContain(name);
});

it('takes late hires and friends back to day one, without charging new players for them', () => {
  const fresh = castFor(DAYS[0]!);
  const replay = castFor(DAYS[0]!, { couple: 1, kiku: 1, pon: 1, gameSkill: 3, footbath: 3, lamps: 1 }, { gen: 0 });
  for (const name of ['gen-happy', 'pon-step', 'lemon-water', 'kiku-wait', 'haru-step', 'natsu-wait', 'wood-game-4', 'foot-bath-3', 'path-lamp'] as const) {
    expect(fresh.has(name), name).toBe(false);
    expect(replay.has(name), name).toBe(true);
  }
  expect(scenesFor(9, false, true)).toContain('story-tokyo');
  for (const guest of REGULARS) expect(castFor(DAYS[0]!, {}, { [guest]: 1 })).toContain(`${guest}-happy`);
});

it('prioritises a day 56 jump and an old story over in-flight work, and retries just the lost picture', () => {
  const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
  const best = Object.fromEntries(DAYS.map(({ day }) => [day, 1]));
  const game = new DayRun(new EventBus(), DAYS, { day: 1, evening: true, best, upgrades, coins: 0 });
  game.goHome();
  const here = picturesFor(1, game.snapshot);
  const requests: ArtName[] = [];
  let running = false;
  let complete: (() => void) | undefined;
  const finish = (lost?: ArtName) => {
    expect(running).toBe(true);
    for (const name of requests.splice(0)) if (name !== lost) here.add(name);
    running = false;
    const done = complete;
    complete = undefined;
    done?.();
  };
  const scene = {
    textures: { exists: (name: ArtName) => here.has(name), remove: (name: ArtName) => here.delete(name) },
    load: {
      isLoading: () => running,
      once: (_event: string, done: () => void) => { complete = done; },
      image: (name: ArtName) => { expect(here.has(name) || requests.includes(name)).toBe(false); requests.push(name); },
      start: () => { running = true; },
    },
  } as unknown as Phaser.Scene;
  const queue = new PictureQueue(scene);
  let retry: (() => void) | undefined;
  const jump = (day: number) => {
    const needed = picturesFor(day, game.snapshot);
    queue.require(needed, () => {}, () => {
      expect([...needed].every((name) => here.has(name))).toBe(true);
      expect(game.openDay(day)).toBe(true);
      queue.after(day);
      queue.keep(scenesFor(day));
    }, (lost, again) => {
      expect(lost).toEqual(['story-wetslippers']);
      retry = again;
    });
  };
  vi.stubGlobal('requestIdleCallback', (idle: () => void) => idle());
  try {
    queue.after(1);
    queue.schedule();
    expect(requests).toHaveLength(1);
    expect(castFor(DAYS[1]!)).toContain(requests[0]);
    jump(56);
    finish();
    expect(game.snapshot.day).toBe(1);
    expect(requests).toContain('story-wetslippers');
    finish('story-wetslippers');
    expect(game.snapshot.day).toBe(1);
    retry!();
    expect(requests).toEqual(['story-wetslippers']);
    finish();
    expect(game.snapshot.day).toBe(56);
    expect(here.has('intro-truck')).toBe(false);
    game.goHome();
    for (let i = 0; i < DAYS.length && !running; i++) queue.schedule();
    expect(requests).toHaveLength(1);
    jump(7);
    finish();
    expect(game.snapshot.day).toBe(56);
    finish();
    expect(game.snapshot.day).toBe(7);
    expect(here.has('story-wetslippers')).toBe(false);
    expect(here.has('natsu-step')).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps late sprites transparent, measures portraits on arrival and ignores a superseded swap', () => {
  const events = new Map<string, (() => void)[]>();
  const here = new Set(['__DEFAULT']);
  const images: string[] = [];
  const drawImage = vi.fn();
  const arrive = (name: string) => {
    here.add(name);
    for (const cb of events.get('addtexture-' + name) ?? []) cb();
  };
  const scene = {
    textures: {
      exists: (key: string) => here.has(key),
      once: (key: string, cb: () => void) => events.set(key, [...(events.get(key) ?? []), cb]),
      get: (key: string) => {
        expect(here.has(key), key).toBe(true);
        return { getSourceImage: () => ({ width: 80, height: 100 }) };
      },
      createCanvas: (key: string) => {
        here.add(key);
        return { setSize() {}, refresh() {}, context: { drawImage, clearRect() {} } };
      },
    },
    add: { image: (_x: number, _y: number, name: string) => {
      images.push(name);
      return {
        scene, width: 32, height: 32, texture: { key: name }, scaleX: 1, originX: 0, originY: 0,
        setTexture(key: string) {
          expect(here.has(key), key).toBe(true);
          this.texture.key = key;
          this.width = 80;
          this.height = 100;
          return this;
        },
        setOrigin(x: number, y = x) { this.originX = x; this.originY = y; return this; },
        setScale(scale: number) { this.scaleX = scale; return this; },
      };
    } },
  } as unknown as Phaser.Scene;
  const card = picture(scene, 'soba-wait');
  swap(card, 'pon-wait').setOrigin(0.5).setScale(fit(card, 40, 45));
  const small = new Crisp(scene);
  const guest = small.image('pon-happy', Infinity, 50);
  small.paint(1);
  expect(images).toEqual(['__DEFAULT', '__DEFAULT']);
  expect(drawImage).not.toHaveBeenCalled();
  arrive('pon-wait');
  arrive('soba-wait');
  expect(card.texture.key).toBe('pon-wait');
  expect(card.scaleX).toBe(0.45);
  expect(card.originY).toBe(0.5);
  arrive('pon-happy');
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 40, 50);
  expect(guest.texture.key).toMatch(/^crisp/);
  expect(small.paint(1)).toBe(true);
  expect(small.paint(1)).toBe(false);
});

it.each([1,70])('loads one background file per idle turn in first-use order and leaves cast textures installed, reached %i', reached => {
  const here = castFor(DAYS[0]!);
  const order = new Set<ArtName>();
  for (const plan of DAYS.slice(1)) for (const name of castFor(plan)) {
    if (reached === 1 && (name in UJI_ART || name === 'place-uji')) continue;
    if (!here.has(name)) order.add(name);
  }
  const requests: ArtName[] = [];
  const scene = {
    textures: { exists: (name: ArtName) => here.has(name), remove: (name: ArtName) => here.delete(name) },
    load: {
      isLoading: () => false,
      image: (name: ArtName) => { requests.push(name); here.add(name); },
      start: () => {},
    },
  } as unknown as Phaser.Scene;
  const queue = new PictureQueue(scene);
  vi.stubGlobal('requestIdleCallback', (idle: () => void) => idle());
  try {
    queue.after(1, reached);
    for (let i = 0; i < NAMES.length + DAYS.length; i++) {
      const before = requests.length;
      queue.schedule();
      expect(requests.length - before).toBeLessThanOrEqual(1);
    }
    if (reached === 1) expect(requests.filter(name => name in UJI_ART || name === 'place-uji')).toEqual([]);
    expect(requests.slice(0, order.size)).toEqual([...order]);
    queue.keep(new Set());
    for (const name of order) expect(here.has(name), name).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('can leave the later cast and garden on disk until a visit', () => {
  const resident = castFor(DAYS[0]!);
  const scene = {
    textures: { exists: (name: ArtName) => resident.has(name) },
    load: { isLoading: () => false, image: (name: ArtName) => resident.add(name), start: () => {} },
  } as unknown as Phaser.Scene;
  const queue = new PictureQueue(scene);
  vi.stubGlobal('requestIdleCallback', (idle: () => void) => idle());
  try {
    queue.after(1, 1, 2);
    for (let i = 0; i < NAMES.length; ++i) queue.schedule();
    expect(resident).toEqual(new Set(DAYS.slice(0, 3).flatMap(plan => [...castFor(plan)])));
  } finally {
    vi.unstubAllGlobals();
  }
});
