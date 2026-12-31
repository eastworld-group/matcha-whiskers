import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAYS, lessonOf, recipeFor, type DayPlan } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { loadProgress, portableGame, saveProgress } from '../src/game/save';
import { fromCode, toCode } from '../src/game/saveCode';
import { canBecome, finished, kindOf, nextTaste, type Progress, spoiled, tapAgain, wantedNow } from '../src/logic/DayRun';
import type { GameEvents, StationId } from '../src/shared/types';
import { HandHint } from '../src/view/HandHint';
import { neededStation } from '../src/view/StationsView';
import { GOOD } from './helpers';
import { MENU, Robot } from './robot';

const plan: DayPlan = {
  ...DAYS[16]!, needs: undefined, kitten: 0, stations: ['sifter', 'kettle', 'milk', 'ice', 'roast', 'honey'],
  guests: [{ guest: 'kasa', drink: 'hojicha' }], goal: { feat: 'roast', count: 1 },
};
const start: Progress = { day: 17, told: 17, coins: 10, best: {}, evening: false, upgrades: {}, learned: MENU };
const open = (today = plan, kept = start) => new Robot(kept, 0.55, 0.35, [today]);
const tap = (r: Robot, station: StationId) => {
  r.run.pressStation(station, r.ms);
  r.run.release(r.ms);
};
function water(r: Robot) {
  for (let i = 0; i < TUNING.sift.taps[0]; i++) tap(r, 'sifter');
  expect(r.now.bowl.phase).toBe('pour');
  r.run.pressStation('kettle', r.ms);
  for (let i = 0; i < 180 && r.now.bowl.water < TUNING.pour.fillLine; i++) r.wait(1 / 60);
  r.run.release(r.ms);
  expect(r.now.bowl.phase).toBe('whisk');
}
function whisk(r: Robot) {
  water(r);
  r.run.press(GOOD(0), r.ms);
  for (let i = 1; i <= 180; i++) {
    r.wait(1 / 60);
    r.run.move(GOOD(i / 60), r.ms);
  }
  r.run.release(r.ms);
  expect(r.now.bowl.foamStage).toBeGreaterThanOrEqual(TUNING.serve.done);
}
function pourMilk(r: Robot, seconds = 1) {
  if (r.now.bowl.phase === 'whisk') tap(r, 'milk');
  r.run.press({ x: 0, y: 0 }, r.ms);
  r.wait(seconds);
  r.run.release(r.ms);
}
const hint = (r: Robot) => {
  const hand: HandHint = Object.assign(Object.create(HandHint.prototype), { learned: new Set() });
  return hand['lessonFor'](r.now);
};

describe('the brown jar', () => {
  it.each(['sift', 'pour', 'whisk'] as const)('changes either way for free during %s, even with the kettle running', phase => {
    const r = open().wait(10);
    const { now, bus } = r;
    let lids = 0;
    bus.on('roast', () => lids++);
    for (const roast of [true, false]) {
      if (phase === 'sift') tap(r, 'sifter');
      if (phase === 'pour') {
        for (let i = 0; i < TUNING.sift.taps[0]; i++) tap(r, 'sifter');
        r.run.pressStation('kettle', r.ms);
        r.wait(0.25);
        expect(now.bowl.water).toBeGreaterThan(0);
      }
      if (phase === 'whisk') water(r);
      expect(now.bowl.phase).toBe(phase);
      if (!now.bowl.roast) {
        expect(canBecome('hojicha', now.bowl)).toBe(true);
        expect(nextTaste('hojicha', now.bowl)).toBe('hojicha');
        expect(neededStation(now)).toBe('roast');
        expect(hint(r)).toBe('roast');
      }
      tap(r, 'roast');
      r.wait(0.3);
      expect(now.bowl).toMatchObject({ roast, phase: 'sift', powder: 0, water: 0, foam: 0, mix: null });
      expect(now).toMatchObject({ plant: 0, coins: 10, confirmPour: 0 });
    }
    expect(lids).toBe(1);
  });

  it('keeps the new whisk comparison while changing powder before the first stroke', () => {
    const r = open(plan, { ...start, upgrades: { whisk: 1 }, oldFoam: 0 });
    tap(r, 'roast');
    expect(r.now.bowl.oldFoam).toBe(0);
    whisk(r);
    expect(r.now.bowl.oldFoam).toBeGreaterThan(0);
  });

  it.each([false, true])('protects a worked bowl even when spoiled (brown %s)', brown => {
    const r = open().wait(10);
    const poured: GameEvents['pouredOut'][] = [];
    const warnings: GameEvents['notYet'][] = [];
    r.bus.on('pouredOut', e => poured.push(e));
    r.bus.on('notYet', e => warnings.push(e));
    if (brown) tap(r, 'roast');
    whisk(r);
    if (!brown) tap(r, 'ice');
    const before = structuredClone(r.now.bowl);
    tap(r, 'roast');
    expect(tapAgain(r.now)).toBe(true);
    expect(warnings).toEqual([{ what: 'out', index: 1 }]);
    expect(r.now.bowl).toEqual(before);
    r.wait(TUNING.plant.sure + 0.1);
    tap(r, 'roast');
    expect(poured).toEqual([]);
    tap(r, 'roast');
    expect(poured).toEqual([{ tray: -1, item: brown ? 'hojicha' : 'iced' }]);
    expect(r.now).toMatchObject({ plant: 1, coins: 10, confirmPour: 0, bowl: { phase: 'sift', roast: !brown, powder: 0, water: 0 } });
  });

  it('keeps a whisked green bowl away from a hojicha slip and aims at a compatible guest', () => {
    const r = open().wait(10);
    whisk(r);
    expect(canBecome('hojicha', r.now.bowl)).toBe(false);
    expect(nextTaste('hojicha', r.now.bowl)).toBeNull();
    expect(spoiled(r.now)).toBe(true);
    expect(hint(r)).toBe('out');
    expect(r.run.send(r.ms)).toBe(false);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    expect(r.now.trays[0]?.item).toBe('usucha');
    const both = open({ ...plan, guests: [{ guest: 'postie', drink: 'hojicha' }, { guest: 'yuzu', drink: 'iced', after: 2 }] }).wait(12);
    const aimed = () => both.now.guests.find(g => g.table === both.now.target)?.guest;
    expect(aimed()).toBe('postie');
    whisk(both);
    expect(aimed()).toBe('yuzu');
    expect(spoiled(both.now)).toBe(false);
    expect(neededStation(both.now)).toBe('ice');
  });

  it('only takes milk, and keeps the paw and tray waiting until the milk cat is whole', () => {
    const r = open().wait(10);
    const { now, run } = r;
    tap(r, 'roast');
    expect(kindOf(now.bowl)).toBe('hojicha');
    expect(neededStation(now)).toBe('sifter');
    expect(hint(r)).toBe('sifter');
    whisk(r);
    const wiggles: GameEvents['notYet'][] = [];
    r.bus.on('notYet', e => wiggles.push(e));
    const before = structuredClone(now.bowl);
    for (const taste of ['honey', 'ice'] as const) {
      tap(r, taste);
      expect(wiggles.at(-1)).toEqual({ what: 'station', index: now.stations.indexOf(taste) });
      expect(now.bowl).toEqual(before);
    }
    expect(canBecome('float', now.bowl)).toBe(false);
    expect(canBecome('latte', now.bowl)).toBe(false);
    expect(nextTaste('hojicha', now.bowl)).toBe('latte');
    expect(hint(r)).toBe('milk');
    for (const seconds of [0, 0.2]) {
      if (seconds) pourMilk(r, seconds);
      expect(neededStation(now)).toBe(seconds ? null : 'milk');
      expect(wantedNow(now)).toBe(false);
      expect(finished(now.bowl)).toBe(false);
      expect(run.send(r.ms)).toBe(false);
      expect(run.tapTray(0, r.ms)).toBe(false);
      expect(now.trays[0]).toBeNull();
    }
    expect(hint(r)).toBe('pour');
    expect(finished({ ...now.bowl, milk: TUNING.art.least })).toBe(true);
    pourMilk(r);
    expect(nextTaste('hojicha', now.bowl)).toBeNull();
    expect(wantedNow(now)).toBe(true);
    expect(hint(r)).toBe('paw');
    expect(run.send(r.ms)).toBe(true);
    expect(now.goal.have).toBe(1);
    expect(run.progress.feats?.roast).toBe(1);
    tap(r, 'roast');
    expect(wiggles.at(-1)).toEqual({ what: 'station', index: now.stations.indexOf('roast') });
    expect(now.bowl.phase).toBe('served');
    r.wait(TUNING.serve.clearSeconds + 0.1);
    expect(now.bowl).toMatchObject({ phase: 'sift', roast: false });
  });

  it('lets the plant take a brown bowl and starts green', () => {
    const r = open().wait(10);
    tap(r, 'roast');
    whisk(r);
    expect(r.run.pourOut(r.ms)).toBe(false);
    expect(r.run.pourOut(r.ms)).toBe(true);
    expect(r.now.bowl).toMatchObject({ phase: 'sift', roast: false });
  });

  it('can peel apples beside brown tea without mixing them in', () => {
    const r = open({ ...plan, stop: 'aomori', stations: [...plan.stations, 'apple'],
      guests: [{ guest: 'kasa', drink: 'hojicha', sweet: 'pie' }] }, { ...start, upgrades: { cake: 1 } }).wait(10);
    tap(r, 'roast');
    whisk(r);
    const before = structuredClone(r.now.bowl);
    tap(r, 'apple');
    expect(r.now.bowl.mix?.what).toBe('apple');
    for (let i = 0; i < TUNING.mix.buttonTaps; i++) tap(r, 'apple');
    expect(r.now.bowl).toEqual(before);
    expect(r.now.cake).toMatchObject({ batch: 'plain' });
  });
});

describe('help and delivery', () => {
  const staff = { soba: 1, sumi: 1, sobaSkill: 3, sumiSkill: 3 };

  it('waits for the player to choose the powder, then sifts, pours, whisks and adds milk without the hand feat', () => {
    const r = open(plan, { ...start, upgrades: staff }).wait(30);
    expect(r.now.bowl).toMatchObject({ phase: 'whisk', roast: false, foam: 0 });
    expect(hint(r)).toBe('roast');
    tap(r, 'roast');
    r.wait(30);
    expect(r.now.bowl).toMatchObject({ phase: 'milk', roast: true, helped: true });
    expect(finished(r.now.bowl)).toBe(true);
    expect(r.run.send(r.ms)).toBe(true);
    expect(r.now.goal.have).toBe(0);
    expect(r.run.progress.feats?.roast ?? 0).toBe(0);
  });

  it('keeps the second tap available while Sumi is halfway through the milk', () => {
    const r = open(plan, { ...start, upgrades: staff });
    tap(r, 'roast');
    for (let i = 0; i < 600 && !r.now.bowl.milk; i++) r.wait(0.05);
    expect(r.now.bowl.milk).toBeGreaterThan(0);
    expect(r.now.bowl.milk).toBeLessThan(TUNING.art.least);
    tap(r, 'roast');
    r.wait(0.2);
    expect(tapAgain(r.now)).toBe(true);
    tap(r, 'roast');
    expect(r.now).toMatchObject({ plant: 1, bowl: { phase: 'sift', roast: false } });
  });

  it('leaves the milk to the player for a by-hand order even when both helpers are trained', () => {
    const today: DayPlan = { ...plan, day: 45, guests: [{ guest: 'kaede', drink: 'hojicha' }] };
    const r = open(today, { ...start, day: 45, told: 45, upgrades: staff });
    tap(r, 'roast');
    r.wait(30);
    expect(r.now.bowl).toMatchObject({ phase: 'whisk', foamStage: TUNING.serve.done, milk: 0, helped: false });
    pourMilk(r);
    expect(r.run.send(r.ms)).toBe(true);
    expect(r.run.progress.feats?.roast).toBe(1);
  });

  it('leaves brown tea unwhisked for a green order', () => {
    const r = open({ ...plan, guests: [{ guest: 'kasa', drink: 'latte' }] }, { ...start, upgrades: staff });
    tap(r, 'roast');
    r.wait(30);
    expect(r.now.bowl).toMatchObject({ phase: 'whisk', roast: true, foam: 0, milk: 0 });
    tap(r, 'roast');
    r.wait(30);
    expect(kindOf(r.now.bowl)).toBe('latte');
  });

  it('allows an old parked hojicha in a pair but waits for milk in the second bowl', () => {
    const today: DayPlan = { ...plan, goal: { feat: 'pair', count: 1 }, guests: [...plan.guests, { guest: 'yuzu', drink: 'hojicha', after: 1 }] };
    const r = open(today, { ...start, upgrades: { yoke: 1 } }).wait(12);
    tap(r, 'roast');
    whisk(r);
    pourMilk(r);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    r.wait(1);
    expect(r.now.bowl.roast).toBe(false);
    const back = open(today, fromCode(toCode(r.run.progress)) as Progress);
    expect(back.now.trays[0]?.item).toBe('hojicha');
    tap(back, 'roast');
    whisk(back);
    expect(back.now.pair).toBeNull();
    expect(back.run.sendPair(back.ms)).toBe(false);
    pourMilk(back);
    expect(back.now.pair?.tray).toBe(0);
    expect(back.run.sendPair(back.ms)).toBe(true);
    expect(back.now.rail.map(p => p.item)).toEqual(['hojicha', 'hojicha']);
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('the old page and the new one', () => {
  it('shows the powder recipe once even after learning the old one, and keeps it under help', () => {
    const lesson = lessonOf('hojicha', plan.stop);
    expect(lesson).not.toBe('hojicha');
    const r = open(plan, { ...start, learned: ['hojicha'] });
    expect(r.now.recipe).toMatchObject({ item: 'hojicha', fresh: true });
    expect(recipeFor('hojicha', plan.stop).steps).toEqual([
      { icon: 'hojicha-jar', text: 'Tap the brown jar' }, { icon: 'hojicha-sifter', text: 'Whisk the brown powder' },
      { icon: 'milk', text: 'Pour the milk' }, { icon: 'paw-button', text: 'Tap the paw' },
    ]);
    r.run.closeRecipe();
    const back = open(plan, fromCode(toCode(r.run.progress)) as Progress);
    expect(back.run.progress.learned).toEqual(['hojicha', lesson]);
    expect(back.now.recipe).toBeNull();
    expect(back.run.openRecipes(back.ms)).toBe(true);
    expect(back.now.recipe).toMatchObject({ item: 'hojicha', fresh: false });
    expect(fromCode(toCode({ ...start, learned: [null] }))).toBeNull();
  });

  it('keeps the brown bowl and lesson in every working phase on the phone and in a code', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
    vi.stubGlobal('location', { search: '' });
    let r = open().wait(10);
    const restore = () => {
      const progress = r.run.progress;
      expect(saveProgress(progress)).toBe('saved');
      for (const saved of [loadProgress(), fromCode(toCode(portableGame(progress))) as Progress]) {
        expect(saved).toBeDefined();
        const back = open(plan, saved);
        expect(back.run.resumed).toBe(true);
        expect(back.now.recipe).toBeNull();
        expect(back.run.progress.now!.bowl).toEqual(progress.now!.bowl);
        expect(back.now.bowl.roast).toBe(true);
        r = back;
      }
    };
    tap(r, 'roast');
    tap(r, 'sifter');
    restore();
    for (let i = 1; i < TUNING.sift.taps[0]; i++) tap(r, 'sifter');
    expect(hint(r)).toBe('kettle');
    r.run.pressStation('kettle', r.ms);
    r.wait(0.3);
    restore();
    r.run.pressStation('kettle', r.ms);
    r.wait(TUNING.pour.secondsToFull);
    r.run.release(r.ms);
    expect(hint(r)).toBe('whisk');
    r.run.press(GOOD(0), r.ms);
    for (let i = 1; i <= 180; i++) {
      r.wait(1 / 60);
      r.run.move(GOOD(i / 60), r.ms);
    }
    r.run.release(r.ms);
    restore();
    pourMilk(r, 0.2);
    restore();
    expect(r.run.send(r.ms)).toBe(false);
    pourMilk(r);
    restore();
    expect(r.run.send(r.ms)).toBe(true);
  });

  it('keeps old roasted foam for milk and drops a half shake without losing the day', () => {
    const r = open().wait(10);
    whisk(r);
    const old = JSON.parse(JSON.stringify(r.run.progress));
    old.learned = ['hojicha'];
    old.now.bowl.mixing = { what: 'roast', progress: 0.5, stripe: 0, cracked: 0, twist: 0, twisted: 0 };
    const half = open(plan, fromCode(toCode(old)) as Progress);
    expect(half.run.resumed).toBe(true);
    expect(half.now.bowl).toMatchObject({ mix: null, roast: false, foam: r.now.bowl.foam });
    Object.assign(old.now.bowl, { mixing: undefined, roast: true, helped: true, ice: 1, honey: true });
    const back = open(plan, fromCode(toCode(old)) as Progress);
    expect(back.run.resumed).toBe(true);
    expect(back.now.recipe?.fresh).toBe(true);
    back.run.closeRecipe();
    expect(back.now.bowl).toMatchObject({ roast: true, milk: 0, ice: 0, honey: false, foam: r.now.bowl.foam });
    expect(back.run.send(back.ms)).toBe(false);
    pourMilk(back);
    expect(back.run.send(back.ms)).toBe(true);
    expect(back.now.goal.have).toBe(1);
  });
});
