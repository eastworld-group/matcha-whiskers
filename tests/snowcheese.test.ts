import { describe, expect, it } from 'vitest';
import { castFor } from '../src/config/cast';
import { DAYS, type DayPlan, RECIPES, stationsFor } from '../src/config/content';
import { speaksThere } from '../src/config/scenes';
import { STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { portableGame } from '../src/game/save';
import { fromCode, toCode } from '../src/game/saveCode';
import { canBecome, finished, kindOf, nextTaste, type Progress, spoiled, STRENGTH } from '../src/logic/DayRun';
import { steaming } from '../src/view/AirView';
import { HandHint } from '../src/view/HandHint';
import { neededStation } from '../src/view/StationsView';
import { sideOf } from '../src/view/storyLayout';
import { scenesFor } from '../src/view/StoryView';
import { GOOD, Player, zigzag } from './helpers';
import { MENU, Robot } from './robot';

const parts = Object.fromEntries(DAYS.slice(0, 16).filter(p => p.needs).map(p => [p.needs!, 1]));
const start: Progress = { day: 13, told: 13, best: {}, coins: 0, evening: false, upgrades: parts, learned: MENU };
const one: DayPlan = { ...DAYS[12]!, guests: [{ guest: 'kasa', drink: 'snowcheese' }], kitten: 0 };
const ready = () => new Player().toWhisk().whisk(GOOD, 5);
const tap = (r: Robot) => r.run.pressStation('cheese', r.ms);
const hint = (r: Robot) => {
  const hand: HandHint = Object.assign(Object.create(HandHint.prototype), { learned: new Set() });
  return hand['lessonFor'](r.now);
};

describe('Yuki’s crock', () => {
  it('stays in Hokkaido, with milk, ice and soda, even on a replay', () => {
    for (const plan of DAYS) {
      const here = plan.day === 13 || plan.day === 14;
      const station = stationsFor(plan, { soba: 1, sumi: 1 });
      expect(station.length).toBeLessThanOrEqual(6);
      expect(station.includes('cheese')).toBe(here);
      const art = castFor(plan, {}, {}, 63);
      for (const name of ['cheese-crock', 'cheese-spatula', 'snowcheese'] as const) expect(art.has(name)).toBe(here);
      const count = plan.guests.filter(g => g.drink === 'snowcheese' || g.second === 'snowcheese').length;
      if (here) {
        expect(station).toEqual(['milk', 'ice', 'soda', 'cheese']);
        expect(count).toBeGreaterThanOrEqual(3);
        expect(count).toBeLessThanOrEqual(plan.day === 13 ? 3 : 4);
      } else expect(count).toBe(0);
      expect(scenesFor(plan.day).has('story-snowcheese')).toBe(plan.day === 13);
    }
    expect(scenesFor(13, true).has('story-snowcheese')).toBe(false);
    expect(DAYS[12]!.guests[0]).toEqual({ guest: 'yuki', drink: 'snowcheese' });
    expect(DAYS[12]!.guests.filter(g => g.drink === 'latte').length).toBeGreaterThan(5);
    expect(DAYS[12]!.goal).toEqual({ feat: 'art', count: 5 });
    expect(DAYS[13]!.goal).toEqual({ feat: 'silky', count: 6 });
  });

  it('opens the new page once for a returning player, then keeps it in the recipe book', () => {
    const r = new Robot({ ...start, day: 16, best: { 13: 2, 14: 3, 16: 2 }, evening: true, learned: MENU.filter(i => i !== 'snowcheese') });
    expect(r.run.visit(13)).toBe(true);
    r.run.skipStory();
    expect(r.now.recipe).toMatchObject({ item: 'snowcheese', fresh: true });
    expect(RECIPES.snowcheese).toEqual({ name: 'Snow cheese matcha', picture: 'snowcheese', steps: [
      { icon: 'usucha', text: 'Whisk a matcha' }, { icon: 'cheese-crock', text: 'Tap the cheese crock' },
      { icon: 'cheese-spatula', text: 'Spread it like snow' }, { icon: 'paw-button', text: 'Tap the paw' },
    ] });
    r.run.closeRecipe();
    const back = new Robot(r.run.progress).wait(5);
    expect(back.now.recipe).toBeNull();
    expect(back.run.openRecipes(back.ms)).toBe(true);
    expect(back.now.recipe).toMatchObject({ item: 'snowcheese', fresh: false });
  });

  it('speaks from the painting, restarts changed mornings and continues current ones', () => {
    expect(sideOf('snowcheese')).toBe('right');
    expect(speaksThere('snowcheese', 'yuki')).toBe(true);
    expect(speaksThere('snowcheese', 'grandma')).toBe(true);
    expect(speaksThere('lodge', 'yuki')).toBe(true);
    expect(STORY[13]!.slice(-4).map(l => l.shot)).toEqual(Array(4).fill('snowcheese'));
    expect(STORY[14]!.map(l => l.text).join(' ')).toMatch(/So you are Hana.*practising.*owe somebody some snow.*note/);
    for (const [day, added] of [[13, 4], [14, 2]]) {
      const lines = STORY[day]!.length;
      const saved = { ...start, day, told: day - 1, unread: true, line: 1, lines };
      expect(new Robot({ ...saved, lines: lines - added }).now.storyLine).toBe(0);
      expect(new Robot(saved).now.storyLine).toBe(1);
    }
  });
});

describe('spreading a roof of snow', () => {
  it.each([20, 60, 120])('needs motion and takes a few seconds at %i Hz, keeping the silky foam', hz => {
    const p = ready();
    const { session, now } = p;
    expect(now.foamStage).toBe(3);
    const foam = now.foam;
    session.startMix('cheese', p.ms);
    const sweep = zigzag(0.76, 1.25);
    session.press(sweep(0), p.ms);
    p.wait(5);
    expect(now.mix?.progress).toBe(0);
    const start = p.ms;
    for (let i = 1; i <= 4 * hz && now.mix; i++) {
      p.ms = start + 1000 * i / hz;
      session.move(sweep(i / hz), p.ms);
    }
    expect(p.ms - start).toBeGreaterThanOrEqual(2500);
    expect(now).toMatchObject({ foam, foamStage: 3, cheese: true, mix: null });
    expect(finished(now)).toBe(true);
    expect(kindOf(now)).toBe('snowcheese');
    expect(STRENGTH).toContain('snowcheese');
    expect(canBecome('latte', now)).toBe(false);
    expect(canBecome('float', now)).toBe(true);
    expect(steaming({ order: [{ item: 'snowcheese', served: true, sent: true }], holds: false }, 0)).toBe(true);
  });

  it.each(['milk', 'ice'] as const)('lets %s undo a wrong start', station => {
    const p = ready();
    p.session.startMix('cheese', p.ms);
    p.session.startMix('cheese', p.ms);
    if (station === 'milk') p.session.takeMilk(p.ms);
    else p.session.dropIce(p.ms);
    expect(p.now).toMatchObject({ mix: null, cheese: false });
  });

  it('refuses brown tea and does not let a stronger order turn back into green matcha', () => {
    const p = ready();
    const bowl = p.session.kept!;
    p.session.bringBack({ ...bowl, roast: true });
    expect(p.session.startMix('cheese', p.ms)).toBe(false);
    expect(p.session.add('cheese', p.ms)).toBe(false);
    expect(nextTaste('snowcheese', p.now)).toBeNull();
    p.session.bringBack(bowl);
    p.session.add('cheese', p.ms);
    const iced = new Robot(start, 0.55, 0.35, [{ ...one, guests: [{ guest: 'kasa', drink: 'iced' }] }]).wait(6);
    expect(spoiled({ bowl: p.now, guests: iced.now.guests })).toBe(true);
  });

  it('saves the first touch and partial cap, protects it from helpers, then serves with taps', () => {
    const r = new Robot(start, 0.9, 0.35, [one]);
    tap(r);
    expect(r.now.bowl.mix).toBeNull();
    r.playDay(() => r.now.bowl.foamStage === 3);
    r.run.release(r.ms);
    expect(neededStation(r.now)).toBe('cheese');
    expect(hint(r)).toBe('cheese');
    tap(r);
    expect(hint(r)).toBe('mix-cheese');
    const origin = { x: -0.65, y: -0.1 };
    r.run.press(origin, r.ms);
    r.wait(0.2);
    r.run.move({ x: -0.28, y: 0 }, r.ms);
    const progress = r.now.bowl.mix!.progress;
    expect(progress).toBeGreaterThan(0);
    const code = toCode(portableGame(r.run.progress));
    const kept = fromCode(code) as Progress;
    expect(kept).toMatchObject({ road: 63, tale: 4 });
    const back = new Robot({ ...kept, upgrades: { ...parts, sumiSkill: 3 } }, 0.9, 0.35, [one]).wait(10);
    expect(back.run.resumed).toBe(true);
    expect(back.now.bowl.mix).toEqual({ what: 'cheese', held: false, progress, origin });
    expect(back.run.send(back.ms)).toBe(false);
    for (let i = 0; i < TUNING.mix.buttonTaps; i++) tap(back);
    expect(back.now.bowl).toMatchObject({ cheese: true, helped: false });
    expect(back.run.send(back.ms)).toBe(true);
    back.playDay();
    expect(back.run.progress).toMatchObject({ made: { snowcheese: 1 }, feats: { cheese: 1, silky: 1 } });
  });

  it('lets trained Sumi finish untouched tea and charges one more coin than a latte', () => {
    const r = new Robot({ ...start, upgrades: { ...parts, sumiSkill: 3 } }, 0.55, 0.35, [one]);
    r.playDay(() => r.now.bowl.foamStage === TUNING.serve.done);
    r.run.release(r.ms);
    r.wait(4);
    expect(r.now.bowl).toMatchObject({ helped: true, cheese: true });
    const earnings = (drink: 'snowcheese' | 'latte') => {
      const order = { ...one, guests: [{ guest: 'kasa' as const, drink }] };
      const player = new Robot(start, 0.55, 0.35, [order]);
      player.playDay();
      return player.now.earned;
    };
    expect(earnings('snowcheese')).toBe(earnings('latte') + 1);
  });

  it('keeps a tray across a code and sends a pair only after spreading the second cap', () => {
    const pair: DayPlan = { ...one, goal: { feat: 'pair', count: 1 }, guests: [...one.guests, { guest: 'yuzu', drink: 'snowcheese', after: 1 }] };
    const r = new Robot(start, 0.9, 0.35, [pair]);
    r.playDay(() => r.now.bowl.cheese);
    expect(r.run.tapTray(0, r.ms)).toBe(true);
    const back = new Robot(fromCode(toCode(r.run.progress)) as Progress, 0.9, 0.35, [pair]);
    expect(back.now.trays[0]?.item).toBe('snowcheese');
    back.playDay(() => !!back.now.bowl.mix?.progress);
    expect(back.run.sendPair(back.ms)).toBe(false);
    back.playDay(() => back.now.bowl.cheese);
    expect(back.run.sendPair(back.ms)).toBe(true);
    expect(back.now.rail.map(p => p.item)).toEqual(['snowcheese', 'snowcheese']);
  });
});
