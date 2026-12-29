import { describe, expect, it } from 'vitest';
import { DAYS, type DayPlan } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { finished, forPlant, kindOf, type Progress, queueWants, wantedNow } from '../src/logic/DayRun';
import { type KeptBowl, Session } from '../src/logic/Session';
import type { DaySnapshot, GameSnapshot } from '../src/shared/types';
import { EventBus } from '../src/shared/events';
import { HandHint } from '../src/view/HandHint';
import { neededStation } from '../src/view/StationsView';
import { MENU, Robot } from './robot';

const plan: DayPlan = {
  ...DAYS[16]!, needs: undefined, kitten: 0, stations: ['sifter', 'kettle', 'milk', 'ice', 'roast', 'honey'],
  guests: [{ guest: 'kasa', drink: 'latte' }], goal: { feat: 'roast', count: 1 },
};
const start: Progress = { day: 17, told: 17, coins: 10, best: {}, evening: false, upgrades: {}, learned: MENU };
const open = () => new Robot(start, 0.55, 0.35, [plan]).wait(10);
const hint = (day: DaySnapshot) => {
  const hand: HandHint = Object.assign(Object.create(HandHint.prototype), { learned: new Set() });
  return hand['lessonFor'](day);
};
/** The real day with another bowl in it, or other guests. */
const having = (r: Robot, bowl: Partial<GameSnapshot>, more: Partial<DaySnapshot> = {}): DaySnapshot =>
  ({ ...r.now, ...more, bowl: { ...r.now.bowl, ...bowl } });
const BROWN = { phase: 'milk', roast: true, powder: 1, water: 1, foam: 1, foamStage: 3, milk: 1 } as const;

describe('what the review of 0.9.2 found', () => {
  it('leaves a finished drink of an old save what it was', () => {
    const kept = { ...BROWN, ice: 0, fizz: false, berries: 0, honey: false, ube: false, sugar: false, sesame: false, lemon: false, helped: false, pour: 0, taps: 0, dabs: [] } as unknown as KeptBowl;
    const back = (bowl: Partial<KeptBowl>) => {
      const session = new Session(new EventBus());
      session.bringBack({ ...kept, ...bowl });
      return kindOf(session.snapshot);
    };
    expect(back({ berries: 3 })).toBe('strawberry');
    expect(back({ fizz: true })).toBe('float');
    expect(back({ ube: true })).toBe('ube');
    expect(back({ sesame: true })).toBe('sesame');
    expect(back({ honey: true })).toBe('hojicha');
    expect(back({})).toBe('hojicha');
  });

  it('keeps a bowl for the first one in line, and shows a tray', () => {
    const r = open();
    const [guest] = r.now.guests;
    const next = { ...guest!, id: 99, table: -1, place: 0, stage: 'line' as const, thinking: false, order: [{ item: 'hojicha' as const, sent: false, served: false }] };
    const day = having(r, BROWN, { guests: [guest!, next] });
    expect(finished(day.bowl)).toBe(true);
    expect(queueWants(day)).toBe(true);
    expect(forPlant(day)).toBe(false);
    expect(hint(day)).toBe('tray');
    expect(forPlant(having(r, BROWN))).toBe(true);
    expect(hint(having(r, BROWN))).toBe('out');
  });

  it('lets the paw shine only for the guest the player pointed at', () => {
    const r = open();
    const [guest] = r.now.guests;
    const other = { ...guest!, id: 99, table: 1, order: [{ item: 'hojicha' as const, sent: false, served: false }] };
    const day = having(r, BROWN, { guests: [guest!, other], target: guest!.table });
    expect(wantedNow({ ...day, picked: false })).toBe(true);
    expect(wantedNow({ ...day, picked: true })).toBe(false);
    expect(hint({ ...day, picked: true })).not.toBe('paw');
    expect(wantedNow({ ...day, picked: true, target: 1 })).toBe(true);
  });

  it('points at the jar while brown powder nobody asked for can still go back', () => {
    const r = open();
    for (const phase of ['pour', 'whisk'] as const) {
      const day = having(r, { phase, roast: true, powder: 1, water: phase === 'whisk' ? 1 : 0, foam: 0, foamStage: 0, milk: 0 });
      expect(neededStation(day)).toBe('roast');
      expect(hint(day)).toBe('roast');
    }
  });

  it('lets the jug glow only until it is in the paw', () => {
    const r = open();
    const guests = [{ ...r.now.guests[0]!, order: [{ item: 'hojicha' as const, sent: false, served: false }] }];
    const foam = { ...BROWN, foamStage: TUNING.serve.done, milk: 0 };
    expect(neededStation(having(r, { ...foam, phase: 'whisk' }, { guests }))).toBe('milk');
    expect(neededStation(having(r, { ...foam, phase: 'milk' }, { guests }))).toBeNull();
    expect(hint(having(r, { ...foam, phase: 'milk' }, { guests }))).toBe('pour');
  });

  it('opens the recipe that is in the bowl', () => {
    const r = new Robot(start, 0.55, 0.35, [{ ...plan, guests: [{ guest: 'fuku', drink: 'usucha', second: 'hojicha' }] }]).wait(10);
    r.run.pressStation('roast', r.ms);
    r.run.release(r.ms);
    expect(r.now.bowl.roast).toBe(true);
    expect(r.run.openRecipes(r.ms)).toBe(true);
    expect(r.now.recipe?.item).toBe('hojicha');
  });

  it('never pays a task twice', () => {
    const { run, now } = new Robot({ ...start, guests: 200, made: { usucha: 200 }, feats: { silky: 100 } }, 0.55, 0.35, [plan]);
    run.goHome();
    const list = structuredClone(now.tasks);
    expect(run.collectTask('all')).toBe(true);
    const { coins } = now;
    // Away from home nobody counts again, so the list still shows them as open.
    (now as { tasks: DaySnapshot['tasks'] }).tasks = list;
    expect(run.collectTask('all')).toBe(false);
    expect(now.coins).toBe(coins);
  });
});
