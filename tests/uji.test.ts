import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAPTERS, COMING, DAYS, EXTRAS, NIGHT, RAIN, specialOn } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { ENDINGS } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { kindOf, type Progress } from '../src/logic/DayRun';
import { Session } from '../src/logic/Session';
import { EventBus } from '../src/shared/events';
import type { GameEvents, GuestId } from '../src/shared/types';
import { beforeUji } from './beforeUji';
import { GOOD, Player, zigzag } from './helpers';
import { MENU, Robot } from './robot';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const parts = (day: number) => Object.fromEntries(DAYS.slice(0, day).filter(d => d.needs).map(d => [d.needs!, 1]));
const start = (day: number): Progress => ({
  day, evening: false, coins: 1200, learned: MENU, upgrades: parts(day),
  best: Object.fromEntries(DAYS.slice(0, day - 1).map(d => [d.day, 2])),
});
const back = (r: Robot) => new Robot(copy(r.run.progress), 0.9);

it('keeps every earlier signature and the actual order of arrivals', () => {
  expect(beforeUji).toHaveLength(63);
  for (const [index, signature] of beforeUji.entries()) {
    const fresh = new Robot(start(index + 1));
    fresh.run.skipStory();
    // Feed the original slip to the current game before the first arrival.
    const saved = fresh.run.progress;
    const r = new Robot({ ...saved, now: { ...saved.now!, plan: signature } });
    expect(r.run.resumed, signature).toBe(true);
    expect(r.run.progress.now!.plan).toBe(signature);
    const arrivals: GuestId[] = [];
    r.bus.on('guestArrived', ({ guest }) => arrivals.push(guest));
    r.playDay();
    const orders = signature.split(':')[2]!.split(',');
    expect(arrivals.length).toBe(orders.length);
    expect(arrivals.every((guest, i) => orders[i]!.startsWith(guest)), signature).toBe(true);
  }
});

it('opens the seven days of Chapter 10 and serves the local food only in Uji', () => {
  expect(COMING).toHaveLength(0);
  expect(CHAPTERS[10]?.stops).toEqual(['uji', 'hilltop', 'teahouse']);
  expect(DAYS.slice(63,70).map(p => p.stop)).toEqual(['uji', 'uji', 'uji', 'hilltop', 'teahouse', 'teahouse', 'teahouse']);
  expect(DAYS.slice(63,70).map(p => [p.goal.feat, p.goal.count])).toEqual([
    ['spring', 4], ['pair', 4], ['spring', 8], ['heart', 10], ['heart', 10], ['pair', 5], ['silky', 3],
  ]);
  expect(NIGHT.has(66) && RAIN.has(68)).toBe(true);
  expect(DAYS[65]!.guests.filter(g => g.drink === 'spring').length).toBeGreaterThanOrEqual(10);
  for (const plan of DAYS.slice(63,70)) {
    expect(plan.stations.length).toBeLessThanOrEqual(8);
    expect(plan.guests.some(g => g.sweet === 'teadumpling')).toBe(plan.stop === 'uji');
    if (plan.stop === 'uji') expect(specialOn(plan)).toEqual({ item: 'teadumpling', made: 'ready' });
  }
});

it('plays the whole road calmly, buying the cheapest steps first', () => {
  const r = new Robot(undefined, 0.9, 0.5, DAYS, zigzag(0.5, 4));
  const { run, now } = r;
  let quiet = false;
  const results: number[][] = [];
  for (const { day } of DAYS) {
    r.usePairs = day > 56;
    r.playDay();
    expect(now).toMatchObject({ day, screen: 'dayEnd', served: now.totalGuests });
    if (day >= 64) {
      expect(now.stars, String(day)).toBeGreaterThanOrEqual(2);
      results.push([day, now.earned, now.stars]);
    }
    const before = now.coins;
    if (now.nextPart) expect(run.buy(now.nextPart)).toBe(true);
    for (;;) {
      const next = EXTRAS.filter(e => run.canBuy(e.id)).sort((a, b) => run.costOf(a.id)! - run.costOf(b.id)!)[0];
      if (!next) break;
      expect(run.buy(next.id)).toBe(true);
    }
    for (const { id } of [...GARDEN, ...HOUSE]) if (run.canPlant(id)) run.plant(id);
    expect(quiet && now.coins === before, String(day)).toBe(false);
    quiet = now.coins === before;
    if (day < DAYS.length) expect(run.openNext()).toBe(true);
  }
  expect(now).toMatchObject({ painted: true, nextDay: false, day: DAYS.length });
  console.log('Calm road [day, earned, stars]', results);
});

it.each([0, 1, 2])('keeps all three parties separate with %i extra tables', tables => {
  const r = new Robot({ ...start(69), upgrades: { ...parts(69), tables, street: 3, sumiSkill: 3 } }, 0.9);
  const events: boolean[] = [];
  r.bus.on('rush', ({ on }) => events.push(on));
  r.bus.on('guestArrived', ({ id }) => {
    const guest = r.now.guests.find(g => g.id === id)!;
    expect(guest.friend).toBe(!!r.now.rush);
  });
  r.usePairs = true;
  r.playDay();
  expect(events).toEqual([true, false, true, false, true, false]);
  expect(r.now.goal.have).toBeGreaterThanOrEqual(5);
});

it.each([65, 66, 70])('makes Mugi’s wish possible on day %i', day => {
  const plan = DAYS[day - 1]!;
  const i = plan.guests.findIndex(g => g.guest === 'mugi');
  expect(i).toBeGreaterThan(0);
  expect(plan.guests[i]!.drink).toBe(plan.guests[i - 1]!.drink);
  const r = new Robot(start(day), 0.9);
  r.playDay();
  expect(r.now.friends.mugi).toBeGreaterThan(0);
});

it('compares what was actually sent, including a drink before a reload', () => {
  for (const first of ['usucha', 'spring'] as const) {
    const plan = { ...DAYS[64]!, guests: [{ guest: 'kasa', drink: first }, { guest: 'mugi', drink: 'usucha' }] } as const;
    const r = new Robot(start(65), 0.9, 0.35, [plan]);
    r.playDay(() => r.run.progress.now?.lastDrink === first);
    const next = new Robot(copy(r.run.progress), 0.9, 0.35, [plan]);
    expect(next.run.resumed).toBe(true);
    next.playDay();
    expect(next.now.friends.mugi).toBe(Number(first === 'usucha'));
  }
});

describe('two leaves and a bud', () => {
  it('requires the right foot and direction, accepts fast and slow strokes, and picks once per touch', () => {
    const bus = new EventBus<GameEvents>();
    const s = new Session(bus);
    s.bringBack(new Player().toWhisk().whisk(GOOD, 3).session.kept!);
    const heard: (number | string)[] = [];
    bus.on('mix', e => heard.push(e.progress));
    bus.on('spring', () => heard.push('spring'));
    s.startMix('spring', 0);
    const [a, b, c] = TUNING.mix.spring.shoots;
    s.press(b.foot, 0);
    s.move(b.tip, 0);
    s.release(0);
    s.press(a.foot, 0);
    s.move({ x: 0, y: 0.95 }, 0);
    s.release(0);
    expect(s.snapshot.mix?.progress).toBe(0);
    s.press({ ...a.foot, x: a.foot.x + 0.16 }, 0);
    s.move(a.tip, 0);
    s.move(b.tip, 0);
    s.release(0);
    expect(s.snapshot.mix?.progress).toBe(1 / 3);
    s.bringBack(copy(s.kept!));
    s.press(b.foot, 10);
    s.move(b.tip, 8000);
    s.release(8000);
    expect(s.snapshot.mix?.progress).toBe(2 / 3);
    s.press(c.foot, 8100);
    s.move(c.tip, 8101);
    expect(heard).toEqual([0, 1 / 3, 2 / 3, 1, 'spring']);
    expect(s.snapshot.mix).toBeNull();
    s.bringBack(copy(s.kept!));
    expect(kindOf(s.snapshot)).toBe('spring');
  });

  it('keeps a partly picked branch away from Sumi and finishes it by tapping', () => {
    const r = new Robot({ ...start(64), upgrades: { ...parts(64), sumiSkill: 3 } });
    r.playDay(() => r.now.bowl.mix?.what === 'spring');
    r.run.pressStation('spring', r.ms);
    const next = back(r).wait(10);
    expect(next.now.bowl.mix).toEqual({ what: 'spring', progress: 1 / 3, held: false });
    next.run.pressStation('spring', next.ms);
    expect(next.now.bowl.mix?.progress).toBe(2 / 3);
    next.run.pressStation('spring', next.ms);
    expect(next.now.bowl).toMatchObject({ spring: true, helped: false, mix: null });
  });
});

function whisk(r: Robot) {
  const { run, now } = r;
  for (let i = 0; i < TUNING.sift.taps[0] && now.bowl.phase === 'sift'; i++) {
    run.pressStation('sifter', r.ms);
    run.release(r.ms);
  }
  run.pressStation('kettle', r.ms);
  for (let i = 0; i < 300 && now.bowl.water < TUNING.pour.fillLine; i++) r.wait(1 / 60);
  run.release(r.ms);
  run.press(GOOD(0), r.ms);
  for (let i = 1; i < 600 && now.bowl.foamStage < TUNING.serve.done; i++) {
    r.wait(1 / 60);
    run.move(GOOD(i / 60), r.ms);
  }
  run.release(r.ms);
  expect(run.send(r.ms)).toBe(true);
}

it('keeps the finished evening through both halves of the bowl, every shot, and replay', () => {
  let r = new Robot(start(70), 0.9);
  expect(r.run.watchFilm()).toBe(false);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) {
      // A quick replay goes straight to its evening. Opened from the road, the day tells its ending again.
      r.run.playAgain();
      expect(r.now.board?.chosen).toEqual([]);
      r.playService();
      expect(r.now).toMatchObject({ screen: 'dayEnd', film: null });
      r.run.goHome(r.ms);
      expect(r.run.openDay(70)).toBe(true);
    }
    r.playService();
    const { coins, tonight, best, gold, made, friends, feats } = r.run.progress;
    const evening = { coins, tonight, best, gold, made, friends, feats, evening: true };
    expect(tonight!.earned).toBeGreaterThan(0);
    expect(tonight!.hearts).toBeGreaterThan(0);
    expect(tonight!.foam).toBeGreaterThan(0);
    expect(tonight!.seals).toBeGreaterThanOrEqual(2);
    const lines = ENDINGS[70]!;
    const at = lines.findIndex(line => line.bowl);
    expect(at).toBe(2);
    for (let line = 0; line < lines.length; line++) {
      r = back(r);
      expect(r.run.progress).toMatchObject(evening);
      expect(r.now).toMatchObject({ screen: 'story', ending: true, storyLine: line });
      r.run.tellMore();
      if (line !== at) continue;
      expect(r.now.tasting).toBe('make');
      r.run.pressStation('sifter', r.ms);
      for (const stage of ['make', 'sip']) {
        expect(r.now.tasting).toBe(stage);
        expect(r.run.progress).toMatchObject(evening);
        r = back(r);
        expect(r.now).toMatchObject({ screen: 'story', ending: true, storyLine: at });
        r.run.tellMore();
        whisk(r);
        for (let i = 0; i < 300 && r.now.tasting !== 'sip'; i++) r.wait(1 / 60);
      }
      r.wait(TUNING.tasting.sipSeconds + 1);
      expect(r.now).toMatchObject({ screen: 'story', ending: true, storyLine: at + 1 });
    }
    let prints = 0;
    for (let shot = 0; shot < 10; shot++) {
      r = back(r);
      expect(r.now).toMatchObject({ screen: 'film', film: { shot, again: false }, painted: attempt > 0 });
      expect(r.run.progress).toMatchObject(evening);
      r.bus.on('pawPrint', () => prints++);
      if (shot === TUNING.film.paw && !attempt) {
        expect(r.run.pressPaw()).toBe(true);
        r = back(r);
        expect(r.now.film?.pressed).toBe(true);
        r.bus.on('pawPrint', () => prints++);
      }
      if (!attempt || shot !== TUNING.film.paw) expect(r.run.pressPaw()).toBe(false);
      expect(r.run.nextShot()).toBe(true);
    }
    expect(prints).toBe(1);
    expect(r.now).toMatchObject({ screen: 'dayEnd', film: null, painted: true, coins });
    expect(back(r).run.progress).toMatchObject({ ...evening, painted: true });
  }
});

it('can skip the ending and film without a second award', () => {
  const r = new Robot(start(70));
  r.playService();
  const { coins, earned, stars } = r.now;
  r.run.skipStory();
  expect(r.now.screen).toBe('film');
  expect(r.run.skipFilm()).toBe(true);
  expect(r.run.skipFilm()).toBe(false);
  expect(back(r).now).toMatchObject({ coins, earned, stars, screen: 'dayEnd', painted: true });
});

it.each([false, true])('watches again over a live day 12, with home open %s', home => {
  const r = new Robot({ ...start(12), painted: true, best: { 70: 3 }, upgrades: parts(70) });
  r.playDay(() => r.now.served === 3);
  if (home) r.run.goHome(r.ms);
  const original = copy(r.run.progress);
  expect(r.run.watchFilm()).toBe(true);
  r.wait(30);
  r.run.nextShot();
  const next = back(r);
  expect(next.now).toMatchObject({ screen: 'film', film: { shot: 1, again: true } });
  for (const one of [r, next]) {
    one.run.skipFilm();
    expect(one.now).toMatchObject({ day: 12, home, screen: 'service', served: 3 });
    expect(copy(one.run.progress)).toEqual(original);
  }
  next.run.goOn();
  next.playDay();
  expect(next.now.screen).toBe('dayEnd');
});

afterEach(() => vi.unstubAllGlobals());

it.each([3,4])('migrates a finished Sendai trip from tale %i, then protects the new paint beside the stars', async tale => {
  const key = 'matcha-whiskers-progress-2';
  const db = new Map<string, string>();
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', { getItem: (k: string) => db.get(k) ?? null, setItem: (k: string, v: string) => db.set(k, v) });
  const save = await import('../src/game/save');
  const old = { ...start(63), learned: MENU.filter(item => item !== 'spring' && item !== 'teadumpling'),
    road: 63, tale, reserved: true, evening: true, best: { ...start(63).best, 63: 3 }, friends: { sasa: 9 }, garden: ['tea'], gold: [63] };
  db.set(key, JSON.stringify(old));
  const r = new Robot(save.loadProgress());
  expect(r.now).toMatchObject({ day: 63, screen: 'dayEnd', painted: false, board: null });
  expect(r.run.openNext()).toBe(true);
  expect(r.now).toMatchObject({ day: 64, coins: old.coins, best: 0, friends: old.friends, garden: { tea: true }, record: old.best });
  r.run.skipStory();
  expect(r.now.recipe?.item).toBe('spring');
  r.run.closeRecipe();
  expect(r.now.recipe?.item).toBe('teadumpling');
  const last = new Robot(start(70));
  last.playService();
  last.run.skipStory();
  last.run.nextShot();
  save.saveProgress(last.run.progress);
  expect(new Robot(save.loadProgress()).now.film?.shot).toBe(1);
  last.run.skipFilm();
  save.saveProgress(last.run.progress);
  expect(JSON.parse(db.get(key + '-safe')!)).toMatchObject({ road: 78, painted: true });
  const current = JSON.parse(db.get(key)!);
  db.set(key, JSON.stringify({ ...current, painted: false }));
  expect(save.loadProgress()?.painted).toBe(true);
  db.set(key, JSON.stringify({ ...current, best: {}, painted: false }));
  expect(save.loadProgress()).toMatchObject({ painted: true, best: current.best });
});

it('adds a small tip at every basket and ladder step and keeps porch tea warm longer', () => {
  const one = (day: number, level: number) => {
    const plan = { ...DAYS[day - 1]!, lanterns: false, guests: [{ guest: 'kasa', drink: 'spring' }] } as const;
    const r = new Robot({ ...start(day), upgrades: { ...parts(day), doorbell: level, basket: level, ladder: level } },
      0.9, 0.35, [plan]);
    r.playDay(() => r.now.guests.some(g => g.stage === 'waiting'));
    r.wait(5);
    const warmth = r.now.guests[0]!.warmth;
    r.playDay();
    return { warmth, earned: r.now.earned };
  };
  const hill = one(64, 0);
  const porch = one(68, 0);
  for (const level of [1, 2, 3]) {
    const a = one(64, level);
    const b = one(68, level);
    expect(a.earned - hill.earned).toBe(2 * level);
    expect(b.earned - porch.earned).toBe(3 * level);
    expect(a.warmth).toBe(hill.warmth);
    expect((1 - porch.warmth) / (1 - b.warmth)).toBeCloseTo(1 + level * 0.05, 2);
  }
});

it('sends the board and film events and keeps a half-filled board under the film', () => {
  const r = new Robot({ ...start(69), painted: true });
  const events: GameEvents['board'][] = [];
  const shots: number[] = [];
  r.bus.on('board', e => events.push(e));
  r.bus.on('film', e => shots.push(e.shot));
  r.run.skipStory();
  r.run.hangTaste('milk');
  r.run.hangTaste('milk');
  r.run.hangTaste('lemon');
  expect(events).toEqual([{ station: 'milk', on: true }, { station: 'milk', on: false }, { station: 'lemon', on: true }]);
  r.run.watchFilm();
  r.run.nextShot();
  expect(shots).toEqual([0, 1]);
  const next = back(r);
  expect(next.now.board).toBeNull();
  next.run.skipFilm();
  expect(next.now).toMatchObject({ screen: 'board', board: { chosen: ['lemon'] } });
});

it('returns even to a sip covered by a repeat viewing', () => {
  const r = new Robot({ ...start(70), painted: true }, 0.9);
  r.playService();
  for (let i = 0; i < 3; i++) r.run.tellMore();
  whisk(r);
  for (let i = 0; i < 300 && r.now.tasting !== 'sip'; i++) r.wait(1 / 60);
  expect(r.now.tasting).toBe('sip');
  const before = copy(r.run.progress);
  expect(r.run.watchFilm()).toBe(true);
  const next = back(r);
  next.run.skipFilm();
  expect(next.now).toMatchObject({ screen: 'service', ending: true, tasting: 'sip' });
  expect(copy(next.run.progress)).toEqual(before);
  next.wait(TUNING.tasting.sipSeconds + 1);
  expect(next.now).toMatchObject({ screen: 'story', ending: true, storyLine: 3 });
});

it('freezes even a cup on its way out and the helpers under a repeat viewing', () => {
  const r = new Robot({ ...start(68), painted: true, upgrades: { ...parts(70), gameSkill: 3, sumiSkill: 2 } });
  r.playDay(() => r.now.bowl.phase === 'served');
  expect(r.now.bowl.phase).toBe('served');
  const before = copy(r.now);
  r.run.watchFilm();
  const next = back(r);
  next.ms = r.ms;
  next.run.step(next.ms);
  next.run.skipFilm();
  expect(copy(next.now)).toEqual(before);
  for (const one of [r, next]) {
    if (one.now.film) one.run.skipFilm();
    one.wait(TUNING.serve.clearSeconds + 1);
  }
  expect(next.now.bowl.phase).not.toBe('served');
  expect(copy(next.now)).toEqual(copy(r.now));
});

it('leaves a playable story moment untouched behind a film replay', () => {
  const r = new Robot({ ...start(14), painted:true, evening:true, best:{14:3}, unread:true, line:2, lines:3 });
  r.run.tellMore();
  const before = copy(r.now.act);
  expect(before).toBeTruthy();
  expect(r.run.watchFilm()).toBe(true);
  expect(r.now.act).toBeNull();
  r.run.press({ x:0,y:0 },r.ms);
  r.run.release(r.ms);
  r.run.skipFilm();
  expect(r.now.act).toEqual(before);
});

it('skips from every saved shot to the same finished day without another award', () => {
  const r = new Robot(start(70));
  r.playService();
  r.run.skipStory();
  const { coins, earned, stars, record } = r.now;
  for (let shot=0;shot<TUNING.film.shots;shot++) {
    const again = back(r);
    expect(again.now.film?.shot).toBe(shot);
    expect(again.run.skipFilm()).toBe(true);
    expect(back(again).now).toMatchObject({ screen:'dayEnd', painted:true, coins, earned, stars, record });
    r.run.nextShot();
  }
});
