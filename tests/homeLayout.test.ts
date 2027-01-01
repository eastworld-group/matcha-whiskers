import { describe, expect, it } from 'vitest';
import { CHAPTERS, COMING, DAYS, RIGS } from '../src/config/content';
import { type Box, computeLayout, pagePlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { DaySnapshot } from '../src/shared/types';
import { ROAD, within } from '../src/view/eveningLayout';
import {
  STAY, TRAVEL, travelQuestion, actionFor, BADGE, CARD, CHAPTER_DAYS, CHAPTER_NO, CHASEN, COINS, continueAt, crossing, DAY_TITLE, dayPlace, GO, HANA, homeButtons, homePlace, MAP, MENU,
  NAME, OPEN, PLACES_ON_MAP, ready, rigOf, SCORE, SIGN, SIGNS, STARS, starsOf, SUBTITLE, TILE, VERSION_AT, WARNING, warningFor,
} from '../src/view/homeLayout';
import { CARDS, HINT } from '../src/view/PairsView';
import { BACK } from '../src/view/pageLayout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  [640, 360, NONE], [844, 390, NONE], [1024, 600, NONE], [1366, 1024, NONE],
  [568, 320, NONE], [667, 375, NONE], [852, 393, NONE], [1180, 820, NONE], [1180, 545, NONE],
  [852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }],
] as const;
const apart = (a: Box, b: Box, gap = 0) =>
  Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + gap - 0.001 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + gap - 0.001;
const inside = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) + a.w / 2 <= b.w / 2 + 0.001 && Math.abs(a.y - b.y) + a.h / 2 <= b.h / 2 + 0.001;
const screenBox = ({ x, y, scale }: ReturnType<typeof pagePlace>, b: Box): Box =>
  ({ x: x + b.x * scale, y: y + b.y * scale, w: b.w * scale, h: b.h * scale });

describe.each(SCREENS)('at %i × %i', (width, height, safe) => {
  const layout = computeLayout(width, height, safe, 2);
  const { stage, mute } = layout;
  const whole = { ...stage, x: stage.x + stage.w / 2, y: stage.y + stage.h / 2 };

  function check(buttons: Box[], gap: number, large: number) {
    for (const [i, at] of buttons.entries()) {
      expect(inside(at, whole), `button ${i}`).toBe(true);
      expect(apart(at, mute, gap), `button ${i} and mute`).toBe(true);
      expect(Math.min(at.w, at.h), `button ${i}`).toBeGreaterThanOrEqual((i < large ? 44 : 40) - 0.001);
      for (let j = 0; j < i; j++) expect(apart(at, buttons[j]!, gap), `buttons ${i} and ${j}`).toBe(true);
      expect(buttons.filter((b) => within(b, at.x, at.y))).toEqual([at]);
    }
  }

  it('leaves room for Pairs, the film and every card on the smallest phones', () => {
    for (const film of [false, true]) {
      const buttons = [...homeButtons(false, true, film, true).values(), HANA, CHASEN];
      check(buttons.map(b => screenBox(homePlace(layout), b)), 6, buttons.length);
    }
    const page = pagePlace(layout);
    const boxes = [...CARDS, HINT, { ...BACK, h: Math.max(BACK.h, 44 / page.scale) }];
    check(boxes.map(b => screenBox(page, b)), 4, boxes.length);
  });

  it('keeps room around every home button, the cats and mute', () => {
    const real = (b: Box) => screenBox(homePlace(layout), b);
    for (const fresh of [false, true]) for (const garden of [false, true]) {
      const buttons = [...homeButtons(fresh, garden).values(), CHASEN, HANA].map(real);
      check(buttons, 6, buttons.length);
      const still = (fresh ? [SIGN, VERSION_AT] : [SIGN, VERSION_AT, COINS, STARS]).map(real);
      for (const [i, one] of still.entries()) {
        expect(inside(one, whole)).toBe(true);
        for (const other of [...buttons, mute, ...still.slice(i + 1)]) expect(apart(one, other)).toBe(true);
      }
    }
  });

  it('fits every sign and up to nine days beside Back and the way to the day', () => {
    const place = pagePlace(layout);
    const real = (b: Box) => screenBox(place, b);
    // Page uses onButton, so the Back button can be taller than its drawing.
    const back = { ...BACK, h: Math.max(BACK.h, 44 / place.scale) };
    for (const count of new Set([...CHAPTER_DAYS.map((days) => days.length), ROAD.most])) {
      const days = Array.from({ length: count }, (_, i) => dayPlace(i, count));
      const buttons = [back, OPEN, ...SIGNS, ...days].map(real);
      check(buttons, 0, 2);
      for (const sign of SIGNS) expect(inside(sign, MAP)).toBe(true);
      for (const day of [...days, OPEN]) expect(inside(day, CARD)).toBe(true);
      for (const box of [MAP, CARD]) expect(apart(real(box), mute) && inside(real(box), whole)).toBe(true);
    }
  });
});

describe('the way to the day', () => {
  it('offers Load beside Settings before the story and centres the last pair until the garden opens', () => {
    expect([...homeButtons(true, true).keys()]).toEqual(['home-go', 'home-save', 'home-settings']);
    for (const fresh of [true, false]) {
      const buttons = homeButtons(fresh, false);
      expect(buttons.size).toBe(fresh ? 3 : 6);
      expect(buttons.get('home-save')!.x + buttons.get('home-settings')!.x).toBe(2 * GO.x);
    }
    expect(homeButtons(false, false).has('home-garden')).toBe(false);
    expect([...homeButtons(false, true).keys()]).toEqual(['home-go', ...MENU.map(({ id }) => id)]);
  });

  it('uses the last fitted part, and only lights the dot for coins still to collect', () => {
    const upgrades = {} as Record<keyof DaySnapshot['upgrades'], number>;
    for (const { part, picture } of RIGS) {
      if (part) upgrades[part] = 1;
      expect(rigOf(upgrades)).toBe(picture);
    }
    const task = { id: 'tea', have: 2, count: 2, got: false };
    expect(ready([{ ...task, got: true }, { ...task, have: 1 }])).toBe(false);
    expect(ready([task])).toBe(true);
    expect(ready([{ ...task, have: 3 }])).toBe(true);
  });

  it('counts every day once and leaves the coming places empty', () => {
    expect(SIGNS.length).toBe(CHAPTERS.length + COMING.length);
    expect(CHAPTER_DAYS.flat()).toEqual(DAYS.map(({ day }) => day));
    expect(CHAPTER_DAYS.every((days) => days.length <= ROAD.most)).toBe(true);
    expect(CHAPTER_DAYS.slice(CHAPTERS.length).flat()).toEqual([]);
    expect(starsOf({ 1: 2, 7: 3, 8: 1, 999: 2 })).toBe(`6 / ${DAYS.length * 3}`);
    expect(starsOf({ 1: 2, 7: 3, 8: 1 }, CHAPTER_DAYS[1])).toBe('4 / 18');
  });

  it('keeps the dotted road on the painting and clear of unrelated signs', () => {
    for (let i = 1; i < SIGNS.length; i++) {
      const { a, b, x, y } = crossing(i);
      for (let step = 0; step <= 100; step++) {
        const t = step / 100;
        const curve = (from: number, via: number, to: number) => (1 - t) ** 2 * from + 2 * (1 - t) * t * via + t ** 2 * to;
        const dot = { x: curve(a.x, x, b.x), y: curve(a.y, y, b.y), w: 6, h: 6 };
        expect(inside(dot, MAP)).toBe(true);
        for (const sign of SIGNS) if (sign !== a && sign !== b) {
          expect(Math.hypot(dot.x - sign.x, dot.y - sign.y), `crossing ${i}`).toBeGreaterThan(27);
        }
      }
    }
  });

  it('puts an open replay first and warns only when leaving another day in progress', () => {
    expect(continueAt('tokyo', 9, 'service')).toBe('Tokyo · Day 9');
    expect(continueAt('tokyo', 9, 'story')).toBe('Tokyo · Day 9, the story');
    expect(continueAt('miyajima', 47, 'dayEnd')).toBe('The island · Evening of day 47');
    expect(actionFor(9, 9, { 9: 3 })).toBe('Go on');
    expect(actionFor(9, null, { 9: 3 })).toBe('Play again');
    expect(actionFor(10, null, { 9: 3 })).toBe('Drive on');
    expect(warningFor(8, 12)).toBe('Day 12 starts over later. Your coins stay.');
    expect(warningFor(8, 8)).toBe('');
    expect(warningFor(8, null)).toBe('');
  });
});

/** As on the evening page, allow a little over half an em per letter. Spaces and thin letters take less. */
function fits(words: string, w: number, size: number) {
  const width = [...words].reduce((sum, c) => sum + (/[ il.,·’]/.test(c) ? 0.31 : /[MWmw]/.test(c) ? 0.9 : 0.59), 0);
  expect(size).toBeGreaterThanOrEqual(12);
  expect(width * size, words).toBeLessThanOrEqual(w);
}

describe('the words', () => {
  it('leaves room for the longest place and menu words', () => {
    fits('Matcha Whiskers', SIGN.w - 68, 32);
    for (const { name } of MENU) fits(name, TILE.w - 10, 12);
    for (const text of ['Start', 'Continue']) fits(text, GO.w - 55, 31);
    fits('9999999', COINS.w - 38, 14);
    fits(starsOf(Object.fromEntries(DAYS.map(({ day }) => [day, 3]))), STARS.w - 36, 14);
    for (const { day, stop } of DAYS) for (const screen of ['service', 'story', 'dayEnd'] as const) {
      fits(continueAt(stop, day, screen), SUBTITLE.w, 12);
    }
  });

  it('fits each chapter on two lines, and the day and warning on one each', () => {
    for (const { name } of PLACES_ON_MAP) {
      const lines = name.split(' · ');
      expect(lines.length).toBeLessThanOrEqual(2);
      if (lines.length === 2) fits(lines[0]!, CHAPTER_NO.w, CHAPTER_NO.size);
      fits(lines.at(-1)!, NAME.w, 15);
    }
    for (const { day, title, needs } of DAYS) {
      fits(title, DAY_TITLE.w, DAY_TITLE.size);
      fits(warningFor(0, day), WARNING.w, WARNING.size);
      if (needs) for (const open of [null, 49]) fits(warningFor(day, open, { part: needs, coins: TUNING.upgrades[needs].costs[0]! }), WARNING.w, WARNING.size);
      fits(String(day), 40, 19);
    }
    for (const words of ['Coming soon', 'Further down the road']) fits(words, CARD.w - 20, 17);
    for (const words of ['Go on', 'Play again', 'Drive on']) fits(words, OPEN.w - 24, 21);
    fits('27 / 27', SCORE.w - 30, 17);
  });

  it('keeps the badge, words and day buttons apart even with nine days and the warning', () => {
    const words = [CHAPTER_NO, NAME, DAY_TITLE, WARNING].map((line) => ({ ...line, h: line.size * 1.2 }));
    const boxes = [BADGE, ...words, ...Array.from({ length: ROAD.most }, (_, i) => dayPlace(i, ROAD.most)), OPEN];
    for (const [i, one] of boxes.entries()) {
      expect(inside(one, CARD)).toBe(true);
      for (const other of boxes.slice(i + 1)) expect(apart(one, other)).toBe(true);
    }
  });
});


it('asks before abandoning a day or spending coins, never just to continue or replay from the evening', () => {
  expect(travelQuestion(4, 4, null)).toBeNull();
  expect(travelQuestion(4, null, null)).toBeNull();
  expect(travelQuestion(4, 5, null)?.detail).toContain('Day 5');
  expect(travelQuestion(4, null, { coins: 25 })?.cost).toContain('25 coins');
  expect(travelQuestion(4, 2, { coins: 25 })).toMatchObject({ title: 'Leave day 2?', cost: expect.stringContaining('25 coins') });
  expect(TRAVEL.y + TRAVEL.h / 2).toBeLessThan(OPEN.y - OPEN.h / 2);
  expect(STAY.x + STAY.w / 2).toBeLessThan(TRAVEL.x - TRAVEL.w / 2);
});
