import { describe, expect, it } from 'vitest';
import { DAYS, type DayPlan, FIREWORKS, FOG, RAIN, type Visitor } from '../src/config/content';
import { MOST_TABLES } from '../src/config/floor';
import { GUESTS } from '../src/config/guests';
import { HANA_SAYS, hanaDoes, hanaOn } from '../src/config/hana';
import { computeLayout, guestPlace, hanaPlace } from '../src/config/layout';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { tuneFor } from '../src/logic/Score';
import { MENU, Robot } from './robot';

const DRY = 18;
const [WET] = RAIN as ReadonlySet<17>;
const plan = (day: number, ...guests: Visitor[]): DayPlan => ({
  day, stop: 'osaka', title: '', tables: 3, stations: ['sifter', 'kettle', 'milk', 'ice'], guests, goal: { feat: 'silky', count: 1 }, lanterns: true, kitten: 0, goodnight: '',
});
const open = (day: number, ...guests: Visitor[]): Robot => {
  const robot = new Robot({ day, evening: false, coins: 0, best: {}, upgrades: {}, learned: MENU }, 0.5, 0.3, [plan(day, ...guests)]);
  robot.run.skipStory();
  return robot;
};
/** How warm the first guest's patience still is after this long on a cushion. */
const warmthAfter = (day: number, seconds: number): number => {
  const robot = open(day, { guest: 'kasa', drink: 'usucha' });
  for (let i = 0; i < 1600 && robot.now.guests[0]?.stage !== 'waiting'; i++) robot.wait(0.05);
  robot.wait(seconds);
  return robot.now.guests[0]!.warmth;
};

describe('Grandma on the trip', () => {
  it('is at home first, rides along from day 7, and is out for four days in Tokyo', () => {
    expect(DAYS.map(({ day }) => hanaOn(day)).join(' ')).toBe(
      [...Array(6).fill('home'), 'here', 'here', ...Array(4).fill('out'), ...Array(DAYS.length - 12).fill('here')].join(' '),
    );
  });

  it('has a picture for every moment and short words', () => {
    for (const { day } of DAYS) for (let turn = 0; turn < 9; turn++) expect(['sit', 'knit', 'nap']).toContain(hanaDoes(day, turn));
    for (const words of Object.values(HANA_SAYS)) for (const word of words) expect(word.length).toBeLessThanOrEqual(30);
  });

  it('sits left of every guest, also with five tables', () => {
    for (const [w, h] of [[568, 320], [852, 393], [1180, 820]] as const) {
      const layout = computeLayout(w, h, { top: 0, right: 0, bottom: 0, left: 0 }, 1);
      for (let tables = 3; tables <= MOST_TABLES; tables++) {
        const hana = hanaPlace(layout, tables);
        for (let i = 0; i < tables; i++) expect(guestPlace(layout, i, tables).x).toBeGreaterThan(hana.x);
      }
    }
  });
});

describe('a rainy day', () => {
  it('has rain or fog or fireworks, never two at once', () => {
    for (const day of RAIN) expect(day in FOG || FIREWORKS.has(day)).toBe(false);
  });

  it('brings Tsuyu, who comes on no other day', () => {
    for (const { day, guests } of DAYS) expect(guests.some(({ guest }) => guest === 'tsuyu')).toBe(RAIN.has(day));
    expect(GUESTS.tsuyu.from).toBe(Math.min(...RAIN));
  });

  it('keeps guests patient for longer', () => {
    const dry = 1 - warmthAfter(DRY, 10);
    const wet = 1 - warmthAfter(WET!, 10);
    expect(wet / dry).toBeCloseTo(TUNING.rain.cooling, 1);
  });

  it('pays a little more for something hot, and nothing more for ice', () => {
    const tip = (day: number, drink: 'latte' | 'iced'): number => {
      const robot = open(day, { guest: 'kasa', drink });
      let coins = 0;
      robot.bus.on('guestDone', (done) => (coins = done.coins));
      robot.playDay(() => coins > 0);
      return coins;
    };
    expect(tip(WET!, 'latte') - tip(DRY, 'latte')).toBe(TUNING.rain.hot);
    expect(tip(WET!, 'iced') - tip(DRY, 'iced')).toBe(0);
  });

  it('has a tune of its own, but not in the evening', () => {
    expect(tuneFor({ day: WET!, stop: 'kyoto', screen: 'service', tasting: null })).toBe('rain');
    expect(tuneFor({ day: WET!, stop: 'kyoto', screen: 'dayEnd', tasting: null })).toBe('evening');
    expect(tuneFor({ day: DRY, stop: 'kyoto', screen: 'service', tasting: null })).toBe('kyoto');
  });
});

describe('the story of the trip', () => {
  const text = (lines: Readonly<Record<number, readonly { text?: string }[]>>, day: number): string => (lines[day] ?? []).map((line) => line.text ?? '').join(' ');

  it('keeps the love story in order, and tells it only once each', () => {
    const all = DAYS.map(({ day }) => `${text(STORY, day)} ${text(ENDINGS, day)}`).join('\n');
    const steps = ['All day long he talked about one girl', 'One bowl is yours, and one is mine', 'you have the coldest paws in Japan', 'a face like a lemon', 'dropped the cup', 'Then he was gone. A whole year', 'Make it for two', 'How does one warm the coldest paws in Japan?'];
    const at = steps.map((step) => all.indexOf(step));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBeGreaterThan(0);
    for (const step of steps) expect(all.split(step)).toHaveLength(2);
  });

  it('loses a wheel, is helped, and ends happily', () => {
    expect(text(ENDINGS, 32)).toContain('It is only too heavy for one');
    expect(text(STORY, 33)).toContain('yuimaru');
    const last = ENDINGS[35]!;
    expect(last.some((line) => 'mood' in line && line.mood === 'sad')).toBe(false);
  });
});
