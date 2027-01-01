import { describe, expect, it } from 'vitest';
import { castFor } from '../src/config/cast';
import { DAYS, menuOf, PARTS, type DayPlan } from '../src/config/content';
import { CHOICES, resolveBoard, type TasteStation } from '../src/logic/board';
import type { Progress } from '../src/logic/DayRun';
import type { DrinkId, StationId } from '../src/shared/types';
import { MENU, Robot } from './robot';

const parts = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
const start = (day: number): Progress => ({ day, evening: false, coins: 0, best: {}, upgrades: parts, learned: MENU });
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const noMilk = ['spring', 'honey', 'lemon', 'ube', 'roast', 'sugar'] as const;

function* selections(left: number, from = 0): Generator<TasteStation[]> {
  if (!left) return yield [];
  for (let i = from; i <= CHOICES.length - left; i++) {
    for (const rest of selections(left - 1, i + 1)) yield [CHOICES[i]!, ...rest];
  }
}

const needs: Record<DrinkId, StationId[]> = {
  usucha: [], latte: ['milk'], iced: ['ice'], float: ['soda'], honey: ['honey'], hojicha: ['roast', 'milk'], snowcheese: ['cheese'],
  strawberry: ['berry'], ube: ['ube'], sugar: ['sugar'], sesame: ['sesame'], lemon: ['lemon'],
  honeylemon: ['honey', 'lemon'], chestnut: ['chestnut'], spring: ['spring'],
};

describe('the six pictures on the porch', () => {
  it.each([68, 69, 70, 75, 76, 77, 78])('can fill every order on all 924 boards on day %i', day => {
    const plan = DAYS[day - 1]!;
    const before = copy(plan);
    let tried = 0;
    for (const six of selections(6)) {
      const today = resolveBoard(plan, six);
      expect(today).toEqual(resolveBoard(plan, six));
      expect(today.stations).toEqual(['sifter', 'kettle', ...six]);
      const menu = menuOf(today);
      expect(menu.includes('hojicha')).toBe(six.includes('milk') && six.includes('roast'));
      expect(menu).not.toContain('snowcheese');
      expect(menu.includes('usucha')).toBe(true);
      expect(menu.includes('honeylemon')).toBe(six.includes('honey') && six.includes('lemon'));
      const r = new Robot({ ...start(day), told: day, upgrades: { ...parts, tables: 2, sumiSkill: 3, street: 3 },
        board: { day, chosen: six, open: true } });
      expect(r.now.stations).toEqual(six);
      expect(r.run.today).toEqual(today);
      const guests = r.run['visitors'];
      expect(guests).toHaveLength(plan.guests.length + 4);
      const allowed = (drink: DrinkId) => needs[drink].every(station => today.stations.includes(station));
      const impossible = guests.filter(({ drink, second, guest, sweet, draw }, i) =>
        !allowed(drink) || (second && (!allowed(second) || second === drink)) ||
        (draw && drink !== 'chestnut') || (sweet && !['cake', 'taiyaki', 'dango'].includes(sweet)) ||
        (guest === 'mugi' && guests[i - 1]?.drink !== drink) ||
        (guest === 'kuri' && guests[i + 1]?.guest !== 'goma'));
      expect(impossible, six.join()).toEqual([]);
      expect(today.goal).toEqual(plan.goal);
      const available = today.goal.feat === 'pair' ? Math.floor(guests.length / 2) : guests.length;
      expect(today.goal.count).toBeLessThanOrEqual(available);
      tried++;
    }
    expect(tried).toBe(924);
    expect(plan).toEqual(before);
  });

  it('holds the recipes until the board opens, even after skipping the story or reloading', () => {
    let r = new Robot({ ...start(68), learned: ['usucha'] });
    expect(r.now.screen).toBe('story');
    r.run.skipStory();
    expect(r.now).toMatchObject({ screen: 'board', board: { most: 6, chosen: [] }, recipe: null });
    expect(r.now.board!.choices).toHaveLength(12);
    expect(r.run.hangTaste('apple')).toBe(false);
    for (const taste of noMilk.slice(0, 3)) expect(r.run.hangTaste(taste)).toBe(true);
    expect(r.run.openBoard()).toBe(false);
    r = new Robot(copy(r.run.progress));
    expect(r.now.board?.chosen).toEqual(noMilk.slice(0, 3));
    for (const taste of noMilk.slice(3)) r.run.hangTaste(taste);
    expect(r.run.hangTaste('milk')).toBe(false);
    expect(r.run.hangTaste('sugar')).toBe(true);
    expect(r.run.openBoard()).toBe(false);
    r.run.hangTaste('sugar');
    r = new Robot(copy(r.run.progress));
    expect(r.now.board?.chosen).toEqual(noMilk);
    const goal = r.now.board!.goal;
    expect(r.run.openBoard()).toBe(true);
    expect(r.now).toMatchObject({ screen: 'service', board: null, stations: noMilk, goal });
    expect(r.now.recipe?.item).toBe('spring');
    expect(r.run.progress.now!.plan.endsWith(':' + noMilk.join())).toBe(true);
    const pictures = castFor(DAYS[67]!, parts, {}, 68, noMilk);
    expect(pictures.has('sugar-spoon')).toBe(true);
    expect(pictures.has('piping-bag')).toBe(false);
    expect(menuOf(r.run.today)).not.toContain('latte');
    r.playDay(() => r.now.served >= 3);
    const back = new Robot(copy(r.run.progress));
    expect(back.run.resumed).toBe(true);
    expect(back.now).toMatchObject({ served: 3, stations: noMilk, earned: r.now.earned, guests: r.now.guests });
    back.playDay();
    expect(back.run.openNext()).toBe(true);
    expect(back.now.day).toBe(69);
    back.run.skipStory();
    expect(back.now.board?.chosen).toEqual([]);
  });

  it('starts afresh on replay and on an invalid choice, including a choice for another day', () => {
    const r = new Robot(start(68));
    r.playDay();
    r.run.playAgain();
    expect(r.now.board?.chosen).toEqual([]);
    r.run.chasensChoice();
    const saved = copy(r.run.progress);
    for (const bad of [{ day: 69 }, { chosen: ['milk', 'milk'] }, { chosen: ['apple'] }, { chosen: ['honey'], open: true }, { chosen: [...noMilk, 'milk'] }]) {
      const corrupt = { ...saved, board: { ...saved.board!, ...bad } } as Progress;
      expect(new Robot(corrupt).now.board?.chosen).toEqual([]);
    }
    r.playDay();
    expect(r.run.visit(68)).toBe(true);
    while (r.now.screen === 'story') r.run.tellMore();
    expect(r.now.board?.chosen).toEqual([]);
    r.run.chasensChoice();
    r.run.openBoard();
    r.run.pause(r.ms);
    r.run.startAgain();
    expect(r.now.board?.chosen).toEqual([]);
  });

  it('lets Tetsu lend a board to an empty purse', () => {
    const r = new Robot({ ...start(67), best: { 67: 2 }, evening: true, upgrades: { ...parts, board: 0 } });
    expect(r.run.openNext()).toBe(true);
    r.run.skipStory();
    expect(r.now).toMatchObject({ screen: 'board', coins: 0, upgrades: { board: 1 } });
  });

  it('keeps local food out and lets the player cancel without ice or milk', () => {
    const trial: DayPlan = { ...DAYS[67]!, guests: [{ guest: 'kasa', drink: 'spring', sweet: 'pie' }] };
    expect(resolveBoard(trial, noMilk).guests[0]?.sweet).toBe('cake');
    const r = new Robot({ ...start(68), told: 68, board: { day: 68, chosen: noMilk, open: true } });
    r.playDay(() => r.now.bowl.foamStage >= 2);
    r.run.release(r.ms);
    expect(r.run.pressStation('roast', r.ms)).toBe(false);
    r.run.pressStation('spring', r.ms);
    expect(r.now.bowl.mix?.what).toBe('spring');
    expect(r.run.cancelMix()).toBe(true);
    expect(r.now.bowl.mix).toBeNull();
    expect(r.now.bowl.foamStage).toBeGreaterThanOrEqual(2);
  });
});
