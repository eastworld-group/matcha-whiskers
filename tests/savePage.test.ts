import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAYS, EXTRAS } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { TUNING } from '../src/config/tuning';
import { type Box, computeLayout, PAGE, pagePlace } from '../src/config/layout';
import { askCode, askRestore, openFile, readFile, saveFile, showCode } from '../src/game/codePage';
import { DayScene } from '../src/game/DayScene';
import { fromCode, toCode } from '../src/game/saveCode';
import { CHAPTER_DAYS, copyDue } from '../src/view/homeLayout';
import { BACK } from '../src/view/pageLayout';
import { buttonsFor, ROWS } from '../src/view/pauseLayout';
import { SAVE_LINK } from '../src/view/PauseView';
import { BUTTONS, CARDS, FOOT, HEADING, PLACE, RESTORE, STATUS } from '../src/view/saveLayout';
import { SaveView } from '../src/view/SaveView';
import { ACTIONS, ANSWERS } from '../src/view/settingsLayout';
import { zigzag } from './helpers';
import { Robot } from './robot';

vi.mock('phaser', () => ({ Scene: class {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const key = 'matcha-whiskers-progress-2';
const phone = { day: 3, stop: 'tokyo', coins: 40, record: { 1: 2, 2: 3 } } as const;
const game = { day: 27, coins: 900, best: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, 3])) };
const code = toCode(game);
function storage() {
  const db = new Map<string, string>();
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, value: string) => db.set(k, value),
    removeItem: (k: string) => db.delete(k),
  });
  return db;
}
async function reload() {
  vi.resetModules();
  return import('../src/game/save');
}

describe('a game that never gets lost', () => {
  const safe = key + '-safe';
  const parts = (last: number) => Object.fromEntries(DAYS.filter(({ day, needs }) => day <= last && needs).map(({ needs }) => [needs!, 1]));
  const best = (last: number) => Object.fromEntries(DAYS.filter(({ day }) => day <= last).map(({ day }) => [day, 2]));
  const evening = (day: number) => ({ day, evening: true, coins: 300, best: best(day), upgrades: parts(day), told: day, road: 56, tale: 2 });

  it('comes back after an older copy of the game has written over it', async () => {
    const db = storage();
    const save = await reload();
    save.saveProgress(evening(47) as never);
    // What the version with 42 days leaves behind: day 1, and only the stars it knows.
    db.set(key, JSON.stringify({ day: 1, evening: false, coins: 300, best: best(42), upgrades: parts(42), told: 42, road: 42, tale: 2, saves: 9 }));
    const back = (await reload()).loadProgress()!;
    expect(back).toMatchObject({ day: 47, evening: true, best: best(47), upgrades: parts(47) });
    expect(new Robot(back).now).toMatchObject({ day: 47, screen: 'dayEnd' });
  });

  it('comes back when the save itself is gone or damaged', async () => {
    const db = storage();
    (await reload()).saveProgress(evening(12) as never);
    for (const broken of [undefined, '{"day":', '{"day":null}']) {
      if (broken === undefined) db.delete(key); else db.set(key, broken);
      expect((await reload()).loadProgress()).toMatchObject({ day: 12, coins: 300 });
    }
  });

  it('leaves a game alone that is only visiting an older day', async () => {
    storage();
    const save = await reload();
    save.saveProgress(evening(12) as never);
    save.saveProgress({ ...evening(12), day: 3, evening: false, coins: 20 } as never);
    expect((await reload()).loadProgress()).toMatchObject({ day: 3, coins: 20, best: best(12) });
  });

  it('does not bring the old game back after starting over or loading another one', async () => {
    const db = storage();
    const save = await reload();
    save.saveProgress(evening(12) as never);
    expect(save.replaceGame()).toBe(true);
    expect((await reload()).loadProgress()).toMatchObject({ day: 1, coins: 0 });
    db.set(safe, JSON.stringify(evening(12)));
    expect((await reload()).replaceGame(evening(4))).toBe(true);
    expect((await reload()).loadProgress()).toMatchObject({ day: 4 });
  });

  it.each([
    ['a piece of the tea house', { garden: ['stones'] }],
    ['a better tool', { upgrades: { ...parts(44), whisk: 1 } }],
    ['hearts', { friends: { kasa: 1 } }],
    ['a collected task', { rewards: [] }],
  ])('notices when an older copy has dropped %s', async (_, less) => {
    const db = storage();
    const full = { ...evening(44), garden: ['stones', 'porch', 'noren'], upgrades: { ...parts(44), whisk: 3 }, friends: { kasa: 3, yone: 1 }, rewards: ['first'], made: {} };
    (await reload()).saveProgress(full as never);
    db.set(key, JSON.stringify({ ...full, ...less, road: 49, saves: 9 }));
    expect((await reload()).loadProgress()).toMatchObject({ garden: full.garden, upgrades: full.upgrades, friends: full.friends, rewards: full.rewards });
    // What was there instead can still be brought back.
    expect(JSON.parse(db.get(key + '-before')!)).toMatchObject(less);
  });

  it('stays out of the way of a normal game: a whole trip with replays, closing the page all the time', async () => {
    const db = storage();
    let save = await reload();
    let robot = new Robot();
    const close = async () => {
      expect(save.saveProgress(robot.run.progress)).toBe('saved');
      const { day, screen, coins, upgrades } = robot.now;
      save = await reload();
      robot = new Robot(save.loadProgress());
      expect(robot.now).toMatchObject({ day, screen, coins, upgrades });
      expect(db.has(key + '-before'), `day ${day}, ${screen}`).toBe(false);
    };
    for (const { day } of DAYS) {
      expect(robot.now.day).toBe(day);
      robot.playDay(() => robot.now.served >= 2);
      await close();
      robot.playDay();
      await close();
      if (robot.now.nextPart) robot.run.buy(robot.now.nextPart);
      for (const { id } of EXTRAS) robot.run.buy(id);
      for (const { id } of [...GARDEN, ...HOUSE]) robot.run.plant(id);
      await close();
      if (day % 9 === 0) {
        // A look back at an older day, left in the middle.
        expect(robot.run.visit(day - 5)).toBe(true);
        robot.playDay(() => robot.now.served >= 1);
        await close();
        robot.playDay();
        await close();
        expect(robot.run.visit(day)).toBe(true);
        robot.playDay();
      }
      if (day < DAYS.length) expect(robot.run.openNext()).toBe(true);
    }
  });

  it('gives no stars for days that nobody played', async () => {
    const db = storage();
    (await reload()).saveProgress(evening(30) as never);
    db.set(key, JSON.stringify({ day: 1, evening: false, coins: 300, best: best(28), upgrades: { tyres: 1 }, told: 28, road: 28, tale: 2, saves: 9 }));
    expect((await reload()).loadProgress()!.best).toEqual(best(30));
  });

  it('keeps the numbers and levels of a sparse Nagano backup, even on a return visit', async () => {
    const db = storage();
    const sparse = { ...evening(56), day: 4, upgrades: { cushions: 3, whisk: 6 }, friends: { kasa: 17 }, garden: ['porch'], rewards: ['guests-10'] };
    db.set(key, JSON.stringify(sparse));
    const tab = await reload();
    const progress = tab.loadProgress()!;
    expect(progress).toMatchObject(sparse);
    tab.saveProgress(progress);
    expect((await reload()).loadProgress()).toMatchObject({ ...sparse, road: 78, tale: 6 });
  });

  it.each([[13, 3], [14, 3], [13, 2], [14, 2], [13, 1], [14, 1]])('continues day %i from tale %i with every old slip and tray', async (day, tale) => {
    const db = storage();
    const oldDrinks = day === 13
      ? 'latte usucha latte usucha latte usucha float latte usucha usucha latte'
      : 'usucha latte usucha iced latte latte latte float usucha latte usucha';
    const drinks = oldDrinks.split(' ');
    const road = DAYS.map(plan => plan.day !== day ? plan : {
      ...plan, stations: plan.stations.filter(s => s !== 'cheese'),
      guests: plan.guests.map((guest, i) => ({ ...guest, drink: drinks[i] as typeof guest.drink })),
    });
    const upgrades = { ...parts(day), tables: tale === 2 ? 1 : 0 };
    const r = new Robot({ ...evening(day), evening: false, upgrades, best: best(day - 1) }, 0.9, 0.35, road);
    r.playDay(() => r.now.earned > 0 && r.now.bowl.phase === 'whisk' && r.now.bowl.foamStage === 3);
    r.run.release(r.ms);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    const old = r.run.progress;
    const saved = JSON.stringify({ ...old, road: 63, tale, reserved: true }, (key, value) => key === 'cheese' ? undefined : value);
    db.set(key, saved);
    const save = await reload();
    const back = new Robot(save.loadProgress());
    expect(back.run.resumed).toBe(true);
    expect(back.now.recipe).toBeNull();
    expect(back.now.coins).toBe(r.now.coins);
    expect(back.now.record).toEqual(r.now.record);
    expect(back.now.stars).toBe(r.now.stars);
    expect(back.now.guests).toEqual(r.now.guests);
    expect(back.now.trays).toEqual(r.now.trays);
    expect(back.now.stations).toEqual(expect.arrayContaining(['cheese', 'ice', 'soda', 'milk']));
    expect(back.run.progress.now!.plan).toBe(old.now!.plan);
    expect(save.saveProgress(back.run.progress)).toBe('saved');
    const again = new Robot(save.loadProgress());
    expect(again.run.resumed).toBe(true);
    again.playDay();
    expect(again.now.served).toBe(again.now.totalGuests);
    expect(again.run.progress.made?.snowcheese).toBeUndefined();
  });

  async function resumeCakePlan(robot: Robot) {
    const db = storage();
    const saved = robot.run.progress;
    const { day } = saved;
    const food = robot.now.cake!.item;
    // Gen used to have dango on day 52, and the last Osaka order had no sweet.
    let plan = saved.now!.plan.replaceAll(food, 'cake');
    if (day === 52) plan = plan.replace('genusuchacake', 'genusuchadango');
    if (day === 26) plan = plan.replace('takousuchacake', 'takousucha');
    const old = { ...saved.now, plan, practice: ['cake'] };
    db.set(key, JSON.stringify({ ...saved, now: old, road: 63, tale: 2, reserved: true },
      (key, value) => key === 'item' && value === food ? 'cake' : value));
    const back = new Robot((await reload()).loadProgress());
    expect(back.run.resumed).toBe(true);
    return back;
  }

  it.each([
    [24, 'ricecake'], [26, 'takoyaki'], [45, 'maplecake'], [52, 'pie'], [56, 'pie'],
  ] as const)('continues day %i with cake orders now asking for %s', async (day, food) => {
    const original = DAYS.map(d => ({ ...d, guests: d.guests.map(v => ({ ...v, guest: v.prior ?? v.guest })) }));
    const robot = new Robot({ ...evening(day), evening: false, best: best(day - 1) }, 0.55, 0.35, original);
    const { now, run } = robot;
    robot.playDay(() => now.bowl.foamStage >= TUNING.serve.done);
    expect(run.tapTray(0, robot.ms)).toBe(true);
    robot.playDay(() => now.served >= 2 && now.cake!.slices < now.cake!.most &&
      now.bowl.phase === 'whisk' && now.bowl.foam > 0 &&
      now.guests.some(g => g.stage === 'waiting' && g.order.some(p => p.item === food && !p.sent)));
    expect(now.screen).toBe('service');
    expect(now.trays[0]).toBeTruthy();
    expect(now.earned).toBeGreaterThan(0);
    const saved = run.progress;
    const back = await resumeCakePlan(robot);
    expect(back.now).toMatchObject({
      day, served: now.served, earned: now.earned, coins: saved.coins + now.earned,
      trays: now.trays, bowl: { foam: now.bowl.foam }, cake: { item: food, slices: now.cake!.slices },
      guests: now.guests, practice: [food], upgrades: saved.upgrades,
    });
    expect(back.run.progress.best).toEqual(saved.best);
    back.playDay();
    expect(back.now).toMatchObject({ screen: 'dayEnd', served: DAYS[day - 1]!.guests.length });
  });

  it('delivers the piece already on the rail as a rice cake', async () => {
    const robot = new Robot({ ...evening(24), evening: false, best: best(23) });
    robot.playDay(() => robot.now.rail.some(p => p.item === 'ricecake'));
    expect(robot.now.rail).toContainEqual(expect.objectContaining({ item: 'ricecake' }));
    const back = await resumeCakePlan(robot);
    expect(back.now.rail).toEqual(robot.now.rail);
    back.playDay();
    expect(back.now.screen).toBe('dayEnd');
  });

  it.each(['guest', 'drink'])('restarts a cake plan if a %s also changed', (which) => {
    const robot = new Robot({ ...evening(24), evening: false, best: best(23) });
    robot.playDay(() => robot.now.served === 2);
    const saved = robot.run.progress;
    const plan = saved.now!.plan.replaceAll('ricecake', 'cake')
      .replace('shikahojichacake', which === 'guest' ? 'kasahojichacake' : 'shikalattecake');
    const back = new Robot({ ...saved, now: { ...saved.now!, plan } });
    expect(back.run.resumed).toBe(false);
    expect(back.now).toMatchObject({ day: 24, served: 0, earned: 0, coins: saved.coins });
  });

  it('reserves the same coins on evening 58 and a replay of day 26', () => {
    // An unreserved save with an empty purse exposes the exact amount set aside.
    const kept = { ...evening(58), coins: 0, reserved: false, upgrades: { ...parts(58), cakeTaste: 2 } };
    const north = new Robot(kept);
    const replay = new Robot({ ...kept, day: 26, evening: false });
    expect(north.run.purse).toBeGreaterThan(0);
    expect(replay.run.purse).toBe(north.run.purse);
  });

  it('leaves a game from a newer version where it waits', async () => {
    const db = storage();
    const future = JSON.stringify({ ...evening(56), road: 63, tale: 7 });
    db.set(`${key}-before`, future);
    const save = await reload();
    expect(save.previousGame()).toBeUndefined();
    expect(save.replaceGame(JSON.parse(future))).toBe(false);
    expect([...db]).toEqual([[`${key}-before`, future]]);
  });

  it.each([key, safe])('leaves tale 7 alone on the same road in %s', async (slot) => {
    const db = storage();
    const future = JSON.stringify({ ...evening(56), road: 63, tale: 7 });
    db.set(slot, future);
    const save = await reload();
    expect(save.loadProgress()).toBeUndefined();
    expect(save.outdated).toBe(true);
    save.saveProgress(new Robot().run.progress);
    expect(save.replaceGame()).toBe(false);
    expect([...db]).toEqual([[slot, future]]);
  });

  it.each([50, 56])('keeps a matching day %i bowl ahead of the safe copy and opens the next day', async (dayNumber) => {
    const db = storage();
    const old = { ...evening(dayNumber), garden: ['sign', 'tea'], friends: { yone: 8 }, rewards: ['guests-10'], gold: [30], best: { ...best(dayNumber), 30: 3 } };
    db.set(key, JSON.stringify(old));
    const next = new Robot((await reload()).loadProgress());
    expect(next.run.openNext()).toBe(true);
    expect(next.now.day).toBe(dayNumber + 1);
    const day = new Robot({ ...old, evening: false, garden: ['sign', 'tea'] });
    day.playDay(() => day.now.served >= 2 && !!day.now.bowl.mix?.progress);
    const saved = JSON.parse(JSON.stringify(day.run.progress));
    expect(saved.now.bowl).toBeTruthy();
    for (const name of ['peel', 'starts']) delete saved.now.bowl[name];
    for (const name of ['bigLight', 'branch', 'oven', 'brush', 'street']) delete saved.upgrades[name];
    // Only the unchanged cake plan can come from 0.8.5, before stands recorded their item.
    if (dayNumber === 50) {
      delete saved.now.cake.item;
      delete saved.now.cake.flowers;
    }
    delete saved.now.lastDrink;
    db.set(safe, JSON.stringify(old));
    db.set(key, JSON.stringify({ ...saved, road: 56, tale: 2, reserved: true }));
    const save = await reload();
    const back = new Robot(save.loadProgress());
    expect(back.run.resumed).toBe(true);
    expect(back.now).toMatchObject({ day: dayNumber, served: day.now.served, wishes: null, upgrades: { street: 0, branch: 0 }, bowl: { peel: null } });
    expect(back.run.progress).toMatchObject(saved);
    expect(db.has(key + '-before')).toBe(false);
    back.playDay();
    expect(back.run.openNext()).toBe(true);
    expect(back.now.day).toBe(dayNumber + 1);
    save.saveProgress(back.run.progress);
    expect(JSON.parse(db.get(key)!)).toMatchObject({ road: 78, day: dayNumber + 1 });
  });

  it('is never touched by an older copy of the game from now on', async () => {
    const db = storage();
    const newer = JSON.stringify({ ...evening(60), road: 63 });
    vi.doMock('../src/config/content', async (original) => ({
      ...await original<typeof import('../src/config/content')>(), DAYS: DAYS.slice(0, 56),
    }));
    try {
      db.set(key, newer);
      const save = await reload();
      expect(save.loadProgress()).toBeUndefined();
      expect(save.outdated).toBe(true);
      save.saveProgress(evening(1) as never);
      expect(save.replaceGame()).toBe(false);
      expect(save.replaceGame(evening(4))).toBe(false);
      expect(db.get(key)).toBe(newer);
      expect([safe, key + '-before'].some((one) => db.has(one))).toBe(false);
    } finally {
      vi.doUnmock('../src/config/content');
    }
  });

  it('keeps a newer second copy, even when an old version has spoiled the save', async () => {
    const db = storage();
    const newer = JSON.stringify({ ...evening(63), day: 79, road: 85 });
    db.set(safe, newer);
    db.set(key, JSON.stringify({ ...evening(4), day: 5, road: 42 }));
    const save = await reload();
    expect(save.loadProgress()).toBeUndefined();
    save.saveProgress(evening(5) as never);
    expect([save.outdated, db.get(safe)]).toEqual([true, newer]);
  });
});

describe('road money for saves from before the shop changed', () => {
  const parts = Object.fromEntries(DAYS.filter(({ day, needs }) => day <= 24 && needs).map(({ needs }) => [needs!, 1]));
  const old = { ...new Robot({ day: 24, evening: true, best: { 24: 2 }, coins: 6, upgrades: parts }).run.progress, road: 56, tale: 2 };
  const tools = Object.fromEntries(EXTRAS.filter(({ from }) => from <= old.day).map(({ id }) => [id, TUNING.upgrades[id].costs.length]));
  // With just the parts, days 25 and 26 guarantee 307 each towards the drum and yams.
  const day25 = TUNING.upgrades.drum.costs[0] + TUNING.upgrades.ube.costs[0] - 307;
  const day24 = day25 - 307;

  it('gives nothing to an old game before its first evening', () => {
    const untouched = { ...new Robot().run.progress, reserved: false };
    expect(new Robot(untouched).now.coins).toBe(new Robot().now.coins);
  });

  it.each([
    ['normal', {}, day24, 4, 0.35, 0.9],
    // The two sweet upgrades reduce the reserve needed for the drum and yams.
    ['slow', { lights: 1, dangoTaste: 2, cakeTaste: 2 }, 385, 2, 0.85, 0.55],
    ['slow with everything bought', tools, old.coins, 2, 0.85, 0.55],
  ] as const)('takes six coins on evening 24 to the end without replay (%s)', async (_, extras, purse, strokes, pause, foam) => {
    const db = storage();
    db.set(key, JSON.stringify({ ...old, upgrades: { ...old.upgrades, ...extras }, garden: GARDEN.map(({ id }) => id) }));
    const tab = await reload();
    const robot = new Robot(tab.loadProgress(), foam, pause, DAYS, zigzag(0.5, strokes));
    const { run, now } = robot;
    expect(run.purse).toBe(purse);
    for (const { day, needs } of DAYS.slice(old.day)) {
      expect(run.openNext(), 'day ' + day).toBe(true);
      if (needs) expect(now.upgrades[needs]).toBe(1);
      if (day === 25) {
        // The reserve is higher once the day starts. Reloading must not add the difference.
        expect(tab.saveProgress(run.progress)).toBe('saved');
        expect(new Robot((await reload()).loadProgress()).run.purse).toBe(run.purse);
      }
      robot.playDay();
      for (const { id } of EXTRAS) while (run.canBuy(id)) run.buy(id);
    }
    expect(now.screen).toBe('dayEnd');
  });

  it('fills only the purse of an old running day and leaves its earnings alone', async () => {
    const db = storage();
    const robot = new Robot(old);
    robot.run.openNext();
    robot.playDay(() => robot.now.served === 2);
    db.set(key, JSON.stringify({ ...robot.run.progress, road: 56, tale: 2 }));
    const tab = await reload();
    const back = new Robot(tab.loadProgress());
    expect(back.run.resumed).toBe(true);
    expect(back.run.purse).toBe(day25);
    expect(back.now).toMatchObject({ earned: robot.now.earned, coins: day25 + robot.now.earned, served: 2 });
    expect(tab.saveProgress(back.run.progress)).toBe('saved');
    expect(new Robot((await reload()).loadProgress()).now.coins).toBe(back.now.coins);
  });

  it.each(['code', 'file'])('keeps the age of a %s through import and restore', async (via) => {
    const db = storage();
    const tab = await reload();
    db.set(key, JSON.stringify(old));
    for (const game of [tab.portableGame(old), old]) {
      const text = toCode(game);
      const copy = via === 'code' ? fromCode(text) : await readFile(new File([text], 'matcha.txt'));
      expect(copy).not.toBeNull();
      expect((await reload()).replaceGame(copy!)).toBe(true);
      const loaded = await reload();
      expect(new Robot(loaded.loadProgress()).run.purse).toBe(game === old ? day24 : old.coins);
      expect(loaded.replaceGame(loaded.previousGame())).toBe(true);
      expect(new Robot((await reload()).loadProgress()).run.purse).toBe(day24);
    }
  });
});

describe('the copy kept on this phone', () => {
  it('waits for day seven, then only lights up for newly finished chapters', () => {
    expect(copyDue({})).toBe(false);
    expect(copyDue({ 6: 2 })).toBe(false);
    expect(copyDue({ 7: 1 })).toBe(true);
    expect(copyDue({ 7: 1 }, 6)).toBe(false);
    for (const days of CHAPTER_DAYS.slice(1)) {
      const end = days.at(-1);
      if (!end) continue;
      expect(copyDue({ [end - 1]: 3 }, end - 2)).toBe(false);
      expect(copyDue({ [end]: 1 }, end - 1)).toBe(true);
      expect(copyDue({ [end]: 3 }, end)).toBe(false);
    }
  });

  it('keeps the copy day apart from progress, including during replays', async () => {
    const db = storage();
    const tab = await reload();
    const progress = { ...new Robot().run.progress, day: 3, best: { 12: 2 }, coins: 99 };
    const original = structuredClone(progress);
    tab.saveProgress(progress);
    const before = db.get(key);
    const text = toCode(tab.portableGame(progress));
    tab.rememberCopy(progress.day, progress.best);
    expect(progress).toEqual(original);
    expect(db.get(key)).toBe(before);
    expect(fromCode(text)).toEqual({ ...progress, road: 78, tale: 6, reserved: true });
    const again = await reload();
    expect(again.lastCopy()).toEqual({ day: 3, through: 12 });
    expect(copyDue(progress.best, again.lastCopy()?.through)).toBe(false);
    again.rememberCopy(4, progress.best);
    expect(again.replaceGame(game)).toBe(true);
    expect((await reload()).lastCopy()).toBeUndefined();
    (await reload()).rememberCopy(game.day, game.best);
  });

  it('can swap back twice after a replacement or starting over, including the running day', async () => {
    storage();
    const tab = await reload();
    const robot = new Robot();
    robot.playDay(() => robot.now.served === 1);
    const running = robot.run.progress;
    expect(running.now).toBeDefined();
    tab.saveProgress(running);
    expect(tab.previousGame()).toBeUndefined();
    expect(tab.replaceGame(game)).toBe(true);
    const loaded = await reload();
    expect(loaded.previousGame()).toMatchObject(running);
    expect(loaded.replaceGame(loaded.previousGame())).toBe(true);
    const back = await reload();
    expect(back.loadProgress()).toMatchObject(running);
    expect(back.previousGame()).toMatchObject(game);
    expect(back.replaceGame(back.previousGame())).toBe(true);
    const undone = await reload();
    expect(undone.keptGame()).toMatchObject(game);
    expect(undone.replaceGame()).toBe(true);
    const reset = await reload();
    expect(reset.loadProgress()?.day).toBe(1);
    expect(reset.previousGame()).toMatchObject(game);
    expect(reset.replaceGame(reset.previousGame())).toBe(true);
    expect((await reload()).keptGame()).toMatchObject(game);
  });

  it('moves the days of a game from an early version once, and never again', async () => {
    const db = storage();
    // Kyoto's storm was day 20 before Nara was on the road. It is day 27 now.
    const early = { day: 20, coins: 5, best: { 19: 3 }, upgrades: { cake: 1, stove: 1, berry: 1, iron: 1, honey: 1, ube: 1, sieve: 0 }, gold: [], garden: [], told: 20, road: 28, tale: 2 };
    db.set(key, JSON.stringify(early));
    expect((await reload()).replaceGame(game)).toBe(true);
    const tab = await reload();
    expect(tab.previousGame()).toMatchObject({ day: 27, best: { 26: 3 }, told: 27, upgrades: { kiku: 1 } });
    expect(tab.replaceGame(tab.previousGame())).toBe(true);
    expect((await reload()).loadProgress()).toMatchObject({ day: 27, coins: 5, best: { 26: 3 }, told: 27 });
  });

  it('does not offer a game from before that only breaks when its days move', async () => {
    const db = storage();
    db.set(key, JSON.stringify(game));
    db.set(key + '-before', JSON.stringify({ day: 19, coins: 100, best: {}, upgrades: { cake: 1, stove: 1, berry: 1, iron: 1, ube: 0, sieve: 0 }, told: 19, road: 28, tale: 2, now: { earned: '45' } }));
    expect((await reload()).previousGame()).toBeUndefined();
  });

  it('keeps both games if the second write of a swap runs out of space', async () => {
    const db = storage();
    db.set(key, JSON.stringify(game));
    db.set(key + '-before', JSON.stringify(phone));
    const tab = await reload();
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === key) throw new Error('full');
      db.set(k, v);
    });
    expect(tab.replaceGame(tab.previousGame())).toBe(false);
    expect(tab.keptGame()).toEqual(game);
    expect(tab.previousGame()).toMatchObject(phone);
  });

  it('can still copy when storage is blocked', async () => {
    const refuse = () => { throw Error('blocked'); };
    vi.stubGlobal('location', { search: '' });
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    vi.stubGlobal('navigator', { get storage() { return refuse(); } });
    const tab = await reload();
    expect(tab.lastCopy()).toBeUndefined();
    expect(tab.previousGame()).toBeUndefined();
    tab.rememberCopy(game.day, game.best);
    expect(tab.lastCopy()?.day).toBe(game.day);
    expect(tab.replaceGame(game)).toBe(false);
  });
});

const apart = (a: Box, b: Box) => 2 * Math.abs(a.x - b.x) >= a.w + b.w || 2 * Math.abs(a.y - b.y) >= a.h + b.h;
it.each([[568, 320], [852, 393], [1180, 820]])('fits the save cards and pause link at %i × %i', (w, h) => {
  const layout = computeLayout(w, h, { top: 0, right: 0, left: 0, bottom: 0 }, 2);
  const { x, y, scale } = pagePlace(layout);
  for (const line of [PLACE, STATUS, HEADING, FOOT, ...BUTTONS]) expect(line.size * scale).toBeGreaterThanOrEqual(13);
  const back = { ...BACK, h: Math.max(BACK.h, 44 / scale) };
  const pause = [SAVE_LINK, ...ROWS, ...buttonsFor({ screen: 'service', tasting: null })];
  for (const group of [[back, ...BUTTONS], pause]) for (const [i, a] of group.entries()) {
    expect(Math.min(a.w, a.h) * scale).toBeGreaterThanOrEqual(44);
    expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(PAGE.w / 2);
    expect(Math.abs(a.y) + a.h / 2).toBeLessThanOrEqual(PAGE.h / 2);
    expect(apart(layout.mute, { x: x + a.x * scale, y: y + a.y * scale, w: a.w * scale, h: a.h * scale })).toBe(true);
    for (const b of group.slice(i + 1)) expect(apart(a, b)).toBe(true);
  }
  expect(apart(CARDS[0], CARDS[1])).toBe(true);
  for (const button of BUTTONS) {
    const card = CARDS.find((c) => c.x === button.x)!;
    expect(button.w).toBeLessThanOrEqual(card.w);
    expect(Math.abs(button.y - card.y) + button.h / 2).toBeLessThanOrEqual(card.h / 2);
    expect(button.y - button.h / 2).toBeGreaterThan(HEADING.y + HEADING.size * 0.6);
  }
  expect(ACTIONS.map(({ word }) => word)).toEqual(['Save & load', 'Start over']);
  expect(ANSWERS.some(({ name }) => name === 'set-code')).toBe(true);
  expect(apart(ACTIONS[1], ANSWERS[2])).toBe(true);

  // Exercise the real Page coordinate conversion and the conditional restore target.
  const buttons = BUTTONS.map((place) => ({
    place, body: { visible: true, setVisible(on: boolean) { this.visible = on; } },
  }));
  const last = { setText: vi.fn() };
  const view: SaveView = Object.assign(Object.create(SaveView.prototype), {
    centreX: x, centreY: y, scale, shown: 1, buttons, last,
    hint: { setVisible: vi.fn() }, status: { setText: vi.fn() }, place: { setText: vi.fn() },
  });
  const tap = (at: Box) => view.buttonAt(x + at.x * scale, y + at.y * scale);
  const day = new Robot().now;
  view.showGame(day, undefined, false, false);
  expect(last.setText).toHaveBeenLastCalledWith('No copy yet');
  expect(tap(RESTORE)).toBeNull();
  view.showGame(day, 25, true, false);
  expect(last.setText).toHaveBeenLastCalledWith('Last copy: day 25');
  for (const button of BUTTONS) expect(tap(button)).toBe(button.name);
  expect(tap(BACK)).toBe('page-close');
});

/** Only the browser controls used by the card. append moves an existing button to the end. */
class Control {
  children: Control[] = [];
  textContent = '';
  className = '';
  value = '';
  hidden = false;
  isConnected = true;
  files: File[] = [];
  onclick?: () => void | Promise<void>;
  oninput?: () => void;
  onchange?: () => Promise<void>;
  oncancel?: () => void;
  click = vi.fn();
  focus = vi.fn();
  select = vi.fn();
  setSelectionRange = vi.fn();
  setAttribute = vi.fn();
  classList = { add: vi.fn(), remove: vi.fn() };
  parent?: Control;
  remove() {
    this.isConnected = false;
    if (this.parent) this.parent.children = this.parent.children.filter((one) => one !== this);
  }
  append(...items: Control[]) {
    for (const item of items) item.parent = this;
    this.children = this.children.filter((one) => !items.includes(one)).concat(items);
  }
}

function browser() {
  const frame = new Control();
  const all = new Map<string, Control>();
  vi.stubGlobal('document', {
    getElementById: () => frame,
    createElement: (tag: string) => {
      const element = new Control();
      all.set(tag, element);
      return element;
    },
  });
  vi.stubGlobal('history', { pushState: vi.fn(), back: vi.fn() });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', {});
  return {
    all, frame,
    get field() { return all.get('textarea')!; },
    get actions() { return all.get('section')!.children.at(-1)!.children; },
    get message() { return all.get('section')!.children[1]!.children[1]!.textContent; },
    get input() { return all.get('input')!; },
  };
}

describe('swapping games', () => {
  const at = (day: number, coins = 10) => ({ day, coins, best: { 1: 3 }, evening: false, upgrades: { cake: 1, stove: 1, berry: 1, iron: 1, ube: 0, sieve: 0 }, told: day, road: 56, tale: 2 });
  const before = (db: Map<string, string>) => JSON.parse(db.get(key + '-before')!).day;

  it('keeps the player’s own game when copies are only loaded, one after the other', async () => {
    const db = storage();
    db.set(key, JSON.stringify(at(30)));
    expect((await reload()).replaceGame(at(3))).toBe(true);
    expect((await reload()).replaceGame(at(3))).toBe(true);
    expect((await reload()).replaceGame(at(5))).toBe(true);
    expect([JSON.parse(db.get(key)!).day, before(db)]).toEqual([5, 30]);
    // Back, and forth again.
    const save = await reload();
    expect(save.replaceGame(save.previousGame())).toBe(true);
    expect([JSON.parse(db.get(key)!).day, before(db)]).toEqual([30, 5]);
    // It is the player’s own again, so another copy or a new start keeps it.
    expect((await reload()).replaceGame(at(7))).toBe(true);
    expect((await reload()).replaceGame()).toBe(true);
    expect(before(db)).toBe(30);
  });

  it('does not take an older copy of the same day for the way back', async () => {
    const db = storage();
    db.set(key, JSON.stringify({ ...at(2), plant: 5 }));
    expect((await reload()).replaceGame(at(3))).toBe(true);
    expect((await reload()).replaceGame(at(2))).toBe(true);
    expect((await reload()).previousGame()).toMatchObject({ day: 2, plant: 5 });
  });

  it('keeps a loaded game that was played on', async () => {
    const db = storage();
    db.set(key, JSON.stringify(at(30)));
    expect((await reload()).replaceGame(at(3))).toBe(true);
    const save = await reload();
    save.saveProgress({ ...save.loadProgress()!, coins: 25 });
    expect((await reload()).replaceGame(at(8))).toBe(true);
    expect(before(db)).toBe(3);
  });

  it('can bring back a game that was itself saved by the second copy', async () => {
    const db = storage();
    db.set(key + '-safe', JSON.stringify(at(8)));
    const save = await reload();
    expect(save.loadProgress()).toMatchObject({ day: 8 });
    expect(save.replaceGame(at(2))).toBe(true);
    expect((await reload()).previousGame()).toMatchObject({ day: 8 });
  });

  it('only listens to changes of the save itself', async () => {
    const save = await reload();
    expect([key, null].every(save.isSave)).toBe(true);
    expect(['matcha-whiskers.muted', key + '-copy', key + '-safe', key + '-loaded'].some(save.isSave)).toBe(false);
  });
});

describe('the phone card', () => {
  it('starts copying in the tap and records the copy only on success', async () => {
    const ui = browser();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const copied = vi.fn();
    showCode(code, copied);
    expect(writeText).toHaveBeenCalledWith(code);
    expect(copied).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(copied).toHaveBeenCalledOnce();
    expect(ui.message).toBe('Copied! Now paste it in your notes or send it to yourself.');
    ui.actions[0]!.onclick!();
    expect(history.back).toHaveBeenCalledOnce();
  });

  it('selects a blocked copy and offers manual paste when clipboard permission is refused', async () => {
    const ui = browser();
    const refuse = async () => { throw Error('blocked'); };
    vi.stubGlobal('navigator', { clipboard: { writeText: refuse, readText: refuse } });
    const copied = vi.fn();
    showCode(code, copied);
    await Promise.resolve();
    expect(ui.field.setSelectionRange).toHaveBeenCalledWith(0, code.length);
    expect(ui.message).toContain('choose Copy');
    expect(copied).not.toHaveBeenCalled();
    ui.actions[0]!.onclick!();
    const result = askCode(phone);
    const paste = ui.actions[2]!;
    expect(ui.actions.map((one) => one.textContent)).toEqual(['Back', 'Choose file', 'Paste']);
    expect(ui.field.value).toBe('');
    await paste.onclick!();
    expect(ui.field.focus).toHaveBeenCalled();
    expect(ui.message).toContain('Hold');
    ui.field.value = code.slice(0, -1);
    ui.field.oninput!();
    await paste.onclick!();
    expect(ui.field.hidden).toBe(false);
    // A whole code needs no further tap.
    ui.field.value = code;
    ui.field.oninput!();
    expect(ui.message).toContain('Your game now: Tokyo · Day 3 · 40 coins · 5 stars');
    expect(ui.message).toContain('This copy: Osaka · Day 27 · 900 coins · 57 stars');
    expect(ui.actions.map((one) => one.textContent)).toEqual(['No, go back', 'Yes, load it']);
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
  });

  it('distinguishes two copies of the same day even with the same purse and stars', async () => {
    const ui = browser();
    const here = { ...phone, screen: 'service' as const, served: 1 };
    const copy = { day: phone.day, coins: 18, best: phone.record, now: { served: 5, earned: 22, guests: [], tables: [] } };
    const result = askCode(here);
    ui.field.value = toCode(copy);
    ui.field.oninput!();
    const [current, incoming] = ui.message.split('\n');
    expect(current).toContain('Day 3 · 40 coins · 5 stars · In the middle of the day, 1 guest served');
    expect(incoming).toContain('Day 3 · 40 coins · 5 stars · In the middle of the day, 5 guests served');
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
    const restore = askRestore({ ...here, screen: 'dayEnd' }, { ...copy, now: { served: 0 } });
    expect(ui.message.split('\n')[0]).toContain('Evening');
    expect(ui.message.split('\n')[1]).toContain('In the middle of the day, 0 guests served');
    ui.actions[0]!.onclick!();
    await restore;
  });

  it('only returns the pasted game after Yes, and phone Back cancels a restore', async () => {
    const ui = browser();
    vi.stubGlobal('navigator', { clipboard: { readText: async () => code } });
    const result = askCode(phone);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await ui.actions[2]!.onclick!();
    const yes = ui.actions[1]!;
    expect(yes.textContent).toBe('Yes, load it');
    // The second half of a double tap on Paste.
    yes.onclick!();
    expect(ui.message).toContain('This copy');
    clock.mockReturnValue(1000 + TUNING.save.answerAfterMs);
    yes.onclick!();
    expect(await result).toEqual(game);
    // The page is about to load again, and going back could stop that.
    expect(history.back).not.toHaveBeenCalled();
    const restore = askRestore(phone, { ...game, now: { earned: 22 } });
    expect(ui.message).toContain('Before: Osaka');
    expect(ui.message).toContain('922 coins');
    window.dispatchEvent(new Event('popstate'));
    expect(await restore).toBeNull();
    expect(history.back).not.toHaveBeenCalled();
  });

  it('shares a text file from the tap, accepts it through the picker and asks the same question', async () => {
    const ui = browser();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { canShare: () => true, share });
    const saved = saveFile(code, 27);
    expect(share).toHaveBeenCalledOnce();
    const file: File = share.mock.calls[0]![0].files[0];
    expect(file.name).toBe('matcha-whiskers-day-27.txt');
    expect((await file.text()).trim().split('\n')).toEqual([expect.stringContaining('Matcha Whiskers'), code]);
    expect(await saved).toBe(true);
    const result = openFile(phone);
    expect(ui.input.click).toHaveBeenCalledOnce();
    // An iPhone forgets a loose one.
    expect(ui.frame.children.at(-1)!.children).toContain(ui.input);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    ui.input.files = [new File(['hello'], 'wrong.txt')];
    await ui.input.onchange!();
    expect(ui.message).toContain('couldn’t read this file');
    ui.input.files = [file];
    await ui.input.onchange!();
    clock.mockReturnValue(5000);
    expect(ui.message).toContain('This copy: Osaka · Day 27 · 900 coins · 57 stars');
    ui.actions[1]!.onclick!();
    expect(await result).toEqual(game);
  });

  it('downloads a Blob when sharing is unavailable and never reads a file over 200 KB', async () => {
    const ui = browser();
    const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    expect(await saveFile(code, 27)).toBe(true);
    expect(url.mock.calls[0]![0]).toBeInstanceOf(Blob);
    expect(ui.all.get('a')?.click).toHaveBeenCalledOnce();
    const big = new File([' '.repeat(200_001)], 'large.txt');
    const read = vi.spyOn(big, 'text');
    expect(await readFile(big)).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(await readFile(new File(['hello'], 'wrong.txt'))).toBeNull();
  });

  it('cancels a share without a download, and keeps the card open for whoever finds no file', async () => {
    const ui = browser();
    const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    vi.stubGlobal('navigator', { canShare: () => true, share });
    expect(await saveFile(code, 27)).toBe(false);
    expect(ui.all.has('a')).toBe(false);
    const result = openFile(phone);
    expect(ui.actions.map((one) => one.textContent)).toEqual(['Back', 'Choose file', 'Paste']);
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
    expect(ui.frame.children).toHaveLength(0);
  });

  it('has a real button when the phone does not open the picker by itself', async () => {
    const ui = browser();
    const result = openFile(phone);
    ui.actions[1]!.onclick!();
    expect(ui.input.click).toHaveBeenCalledTimes(2);
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
  });

  it.each([{ road: 999, tale: 2 }, { road: 63, tale: 7 }])('rejects a newer copy %o', async (version) => {
    const ui = browser();
    const result = askCode(phone);
    ui.field.value = toCode({ ...game, ...version });
    ui.field.oninput!();
    expect(ui.message).toContain('newer version');
    expect(ui.field.hidden).toBe(false);
    expect(ui.actions.map((one) => one.textContent)).toContain('Choose file');
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
  });

  it('tells players of the home screen app where the game from Safari is', async () => {
    const ui = browser();
    vi.stubGlobal('navigator', { standalone: true });
    const result = askCode(phone);
    expect(ui.message).toContain('Safari');
    ui.actions[0]!.onclick!();
    expect(await result).toBeNull();
  });

  it('waits for a fresh tap to share if the browser has lost activation', async () => {
    const ui = browser();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { userActivation: { isActive: false }, canShare: () => true, share });
    const result = saveFile(code, game.day);
    expect(share).not.toHaveBeenCalled();
    await ui.actions[1]!.onclick!();
    expect(share).toHaveBeenCalledOnce();
    expect(await result).toBe(true);
  });

  it('opens from home, settings and pause, and copying leaves the stored game byte for byte alone', async () => {
    const db = storage();
    const ui = browser();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const robot = new Robot();
    const savePage = { showGame: vi.fn(), tellCopy: vi.fn(), close: vi.fn(), visible: true };
    const home = { copied: vi.fn() };
    const scene: DayScene = Object.assign(Object.create(DayScene.prototype), {
      day: robot.run, speaker: { button: vi.fn() }, savePage, home,
    });
    const original = JSON.stringify({ ...robot.run.progress, saves: 11, by: 'here' });
    db.set(key, original);
    scene.buttonTapped('home-save', 1);
    scene.buttonTapped('page-close', 2);
    expect(savePage.close).toHaveBeenCalledOnce();
    scene.buttonTapped('set-save', 3);
    robot.run.pause(4);
    scene.buttonTapped('set-save', 5);
    expect(savePage.showGame).toHaveBeenCalledTimes(3);
    scene.buttonTapped('set-code', 6);
    await Promise.resolve();
    expect(ui.field.value).toBe(writeText.mock.calls[0]![0]);
    expect(savePage.tellCopy).toHaveBeenCalledWith(1);
    expect(home.copied).toHaveBeenCalledOnce();
    expect(db.get(key)).toBe(original);
  });
});

it.each([
  {painted:true}, {painted:true,paint:2}, {board:{day:70,open:false,chosen:['milk']}},
  {line:3}, {unread:true}, {film:{again:false,shot:5,pressed:false}}, {film:{again:false,shot:5,pressed:true}},
])('renews the restore slot for ending progress %j',async change=>{
  const db=storage(), save=await reload();
  db.set(key,JSON.stringify(game));
  const base={road:70,tale:4,day:70,coins:90,upgrades:{},best:{70:3},evening:true,
    ...('paint' in change && {painted:true,paint:0}),
    ...('film' in change && {film:{again:false,shot:change.film?.pressed?5:4,pressed:false}})};
  expect(save.replaceGame(base)).toBe(true);
  db.set(key,JSON.stringify({...base,...change}));
  expect(save.replaceGame({...base,day:69})).toBe(true);
  expect(JSON.parse(db.get(key+'-before')!)).toMatchObject(change);
});
