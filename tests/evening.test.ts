import { describe, expect, it } from 'vitest';
import { CHAPTERS, DAYS, EXTRAS, FEATS, PARTS, PLACES, SHELVES } from '../src/config/content';
import { type Box, computeLayout, PAGE, PAGE_CORNER, pagePlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { ToolId, UpgradeId } from '../src/shared/types';
import {
  AGAIN, beadPlace, CARD, CARD_DOTS, CARD_EFFECT, CARD_ICON, CARD_NAME, CARD_NEW, CARD_PRICE, cardPlace, CHAPTER, daysOf, DRIVE, effectOf, FLIP_FACE, flipPlace,
  GOODNIGHT, goalWords, isNew, type Line, moreToCome, onShelf, PAGE_FACE, PAGES, pagesFor, PART, PART_EFFECT, PART_ICON, PART_NAME, PART_PRICE, PURSE, reachedDay, ROAD, STAR_WORDS,
  STAR_Y, SILKY, SMALLEST, TAB_FACE, tabPlace, TABS, TITLE, type Touchable, touchAreas, TRUCK, within,
} from '../src/view/eveningLayout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  ['compact', 640, 360, NONE], ['wide', 844, 390, NONE], ['small tablet', 1024, 600, NONE], ['large tablet', 1366, 1024, NONE],
  ['iPhone SE', 568, 320, NONE], ['small phone', 667, 375, NONE], ['browser bar', 740, 330, { ...NONE, left: 59, right: 59, bottom: 21 }], ['phone', 852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }],
  ['wide phone', 852, 393, NONE], ['iPad mini', 1133, 744, NONE], ['tablet', 1180, 820, NONE], ['desktop', 1440, 800, NONE],
] as const;

const LAST = DAYS[DAYS.length - 1]!.day;
const ALL = Object.fromEntries(Object.entries(TUNING.upgrades).map(([id, { costs }]) => [id, costs.length])) as Record<UpgradeId, number>;
const IDS = EXTRAS.map(({ id }) => id);

const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;
const inside = (inner: Box, outer: Box) =>
  Math.abs(inner.x - outer.x) + inner.w / 2 <= outer.w / 2 + 0.01 && Math.abs(inner.y - outer.y) + inner.h / 2 <= outer.h / 2 + 0.01;
const CORNER: Box = { x: PAGE.w / 2 - PAGE_CORNER.w / 2, y: -PAGE.h / 2 + PAGE_CORNER.h / 2, ...PAGE_CORNER };
const WHOLE: Box = { x: 0, y: 0, ...PAGE };

/** Everything that can be touched at once: all days open, both arrows there. */
const FULL: Touchable = { tab: 'truck', part: 'drum', cards: [], page: 0, days: [], canVisit: () => true, back: true, on: true, garden: true, drive: true };
const fullest: (readonly [string, Touchable])[] = [
  ...CHAPTERS.map(({ name }, i) => [name, { ...FULL, days: daysOf(i, DAYS) }] as const),
  ['the longest road', { ...FULL, days: Array.from({ length: ROAD.most }, (_, i) => i + 1) }],
  ...SHELVES.map(({ id, name }) => [name, { ...FULL, tab: id, cards: onShelf(id, LAST, ALL).map((extra) => extra.id) }] as const),
  ...[0, 1, 2].map((page) => [`ten cards, page ${page + 1}`, { ...FULL, tab: 'kitchen' as const, cards: IDS.slice(0, 10), page }] as const),
];

describe('touch areas', () => {
  it.each(fullest)('%s: apart, on the page and away from the mute button', (_, now) => {
    const areas = touchAreas(now);
    for (const [i, [name, place]] of areas.entries()) {
      expect(inside(place, WHOLE), name).toBe(true);
      expect(apart(place, CORNER), name).toBe(true);
      for (const [other, there] of areas.slice(i + 1)) expect(apart(place, there), `${name} and ${other}`).toBe(true);
    }
    expect(new Set(areas.map(([name]) => name)).size).toBe(areas.length);
  });

  it.each(SCREENS)('%s: whole page on the screen, nothing under the mute button', (name, width, height, safe) => {
    const layout = computeLayout(width, height, safe, 3);
    const { x, y, scale } = pagePlace(layout);
    const { mute } = layout;
    for (const [tab, now] of fullest) {
      for (const [button, place] of touchAreas(now)) {
        const real: Box = { x: x + place.x * scale, y: y + place.y * scale, w: place.w * scale, h: place.h * scale };
        expect(real.x - real.w / 2).toBeGreaterThanOrEqual(safe.left);
        expect(real.x + real.w / 2).toBeLessThanOrEqual(width - safe.right);
        expect(real.y - real.h / 2).toBeGreaterThanOrEqual(safe.top);
        expect(real.y + real.h / 2).toBeLessThanOrEqual(height - safe.bottom);
        expect(apart(real, mute), `${tab}: ${button}`).toBe(true);
        if (name !== 'phone') continue;
        expect(real.w, `${tab}: ${button}`).toBeGreaterThanOrEqual(44);
        expect(real.h, `${tab}: ${button}`).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it('offers only what is there', () => {
    const names = (now: Partial<Touchable>) => touchAreas({ ...FULL, ...now }).map(([name]) => name);
    expect(names({ part: null, back: false, on: false, garden: false, drive: false })).toEqual(['house', 'again', 'page-book', ...TABS.map(({ id }) => `shelf-${id}`)]);
    expect(names({ days: [1, 2, 3], canVisit: (day) => day < 3 })).toEqual(expect.arrayContaining(['visit-1', 'visit-2']));
    expect(names({ days: [1, 2, 3], canVisit: (day) => day < 3 })).not.toContain('visit-3');
    const cards = IDS.slice(0, 7);
    expect(names({ tab: 'food', cards, page: 0 })).not.toContain('flip--1');
    expect(names({ tab: 'food', cards, page: 1 })).not.toContain('flip-1');
    // No part, no road and no card of another page behind the cards.
    expect(names({ tab: 'food', cards, page: 1, days: [1] }).filter((name) => /^(buy|visit)/.test(name))).toEqual(cards.slice(4).map((id) => `buy-${id}`));
    expect(within(AGAIN, AGAIN.x + AGAIN.w / 2, AGAIN.y)).toBe(true);
    expect(within(AGAIN, AGAIN.x + AGAIN.w / 2 + 1, AGAIN.y)).toBe(false);
  });
});

describe('shelves', () => {
  it('keeps an improvement back until its day, and until its part is on the truck', () => {
    const kitchen = (day: number, upgrades = {}) => onShelf('kitchen', day, upgrades).map(({ id }) => id);
    expect(kitchen(1)).toEqual(['whisk']);
    expect(kitchen(2)).toEqual(['whisk', 'kettle']);
    expect(kitchen(3)).not.toContain('grillUp');
    expect(kitchen(2, { grill: 1 })).not.toContain('grillUp');
    expect(kitchen(3, { grill: 1 })).toContain('grillUp');
    expect(onShelf('truck', LAST, ALL)).toEqual([]);
  });

  it('shows at most six cards per page on every shelf, on every day', () => {
    for (const { id } of SHELVES) for (let day = 1; day <= LAST; day++) {
      const count = onShelf(id, day, ALL).length;
      const { each, pages } = pagesFor(count);
      expect(each).toBeLessThanOrEqual(6);
      expect(pages * each, `${id}, day ${day}`).toBeGreaterThanOrEqual(count);
    }
  });

  it('marks what came this evening, until it is bought', () => {
    const kettle = EXTRAS.find(({ id }) => id === 'kettle')!;
    expect([1, 2, 3].map((day) => isNew(kettle, day, { kettle: 0 }))).toEqual([false, true, false]);
    expect(isNew(kettle, 2, { kettle: 1 })).toBe(false);
  });

  it('gets every improvement out on some evening, once each', () => {
    const seen = SHELVES.flatMap(({ id }) => onShelf(id, LAST, ALL).map((extra) => extra.id));
    expect([...seen].sort()).toEqual([...IDS].sort());
    for (const { id } of SHELVES) expect(moreToCome(id, LAST, ALL)).toBe(false);
    expect(moreToCome('kitchen', 1, {})).toBe(true);
  });

  it('says what the next level brings, and at the end what the player has', () => {
    for (const extra of EXTRAS) {
      const levels = TUNING.upgrades[extra.id].costs.length;
      expect(extra.effects.length, extra.id).toBe(levels);
      expect(effectOf(extra, 0)).toBe(extra.effects[0]);
      expect(effectOf(extra, levels - 1)).toBe(extra.effects[levels - 1]);
      expect(effectOf(extra, levels)).toBe(extra.effects[levels - 1]);
    }
  });

  it('turns pages when there are more than six, and loses no card', () => {
    expect([0, 1, 6].map((cards) => pagesFor(cards).pages)).toEqual([1, 1, 1]);
    for (let count = 1; count <= IDS.length; count++) {
      const cards: ToolId[] = IDS.slice(0, count);
      const found: string[] = [];
      for (let page = 0; page < pagesFor(count).pages; page++) {
        for (const [name] of touchAreas({ ...FULL, tab: 'room', cards, page })) if (name.startsWith('buy-')) found.push(name);
      }
      expect(found).toEqual(cards.map((id) => `buy-${id}`));
    }
  });

  it('takes nothing away when an old day is played again', () => {
    expect(reachedDay(2, DAYS, (day) => day <= 9)).toBe(9);
    expect(reachedDay(5, DAYS, (day) => day < 5)).toBe(5);
  });
});

describe('the road', () => {
  it('has a bead for every day of every chapter', () => {
    expect(CHAPTERS.flatMap((_, i) => daysOf(i, DAYS))).toEqual(DAYS.map(({ day }) => day));
    CHAPTERS.forEach((_, i) => expect(daysOf(i, DAYS).length).toBeLessThanOrEqual(ROAD.most));
    expect(daysOf(CHAPTERS.length, DAYS)).toEqual([]);
    expect(daysOf(-1, DAYS)).toEqual([]);
  });
});

describe('drawing', () => {
  const box = ({ x, y, w, size, lines }: Line, from: 'left' | 'middle' | 'top'): Box => {
    const h = lines * size * LINE;
    return { x: from === 'left' ? x + w / 2 : x, y: from === 'top' ? y + h / 2 : y, w, h };
  };
  const at = (place: Box, { x, y, w, h }: Box): Box => ({ x: place.x + x, y: place.y + y, w, h });

  it('leaves air between everything on the page', () => {
    const things: Record<string, Box> = {
      title: box(TITLE, 'middle'), goodnight: box(GOODNIGHT, 'top'),
      ...Object.fromEntries(STAR_WORDS.flatMap((words, i) => [[`star ${i}`, { x: words.x, y: STAR_Y, w: 40, h: 36 }], [`words ${i}`, box(words, 'top')]])),
      truck: { x: TRUCK.x, y: TRUCK.y - TRUCK.h / 2, w: TRUCK.cats * 2 + TRUCK.cat, h: TRUCK.h },
      purse: { x: PURSE.coin - 13 + 178, y: PURSE.y, w: 356, h: 28 },
      ...Object.fromEntries(TABS.map(({ id }, i) => [id, tabPlace(i)])),
      again: AGAIN, drive: DRIVE, book: PAGES[0]!.place, garden: PAGES[1]!.place,
    };
    const truckPage = { part: PART, chapter: box(CHAPTER, 'middle'), back: flipPlace(-1), on: flipPlace(1), first: beadPlace(0, ROAD.most), last: beadPlace(ROAD.most - 1, ROAD.most) };
    const cards = Object.fromEntries([0, 1, 2, 3, 4, 5].map((slot) => [`card ${slot}`, cardPlace(slot)]));
    for (const all of [{ ...things, ...truckPage }, { ...things, ...cards }]) {
      const list = Object.entries(all);
      for (const [i, [name, one]] of list.entries()) {
        expect(inside(one, WHOLE), name).toBe(true);
        expect(apart(one, CORNER), name).toBe(true);
        for (const [other, two] of list.slice(i + 1)) expect(apart(one, two), `${name} and ${other}`).toBe(true);
      }
    }
  });

  it('keeps everything of a card on the card, apart from each other', () => {
    const longest = Math.max(...EXTRAS.map(({ id }) => TUNING.upgrades[id].costs.length));
    const dots: Box = { x: CARD_DOTS.x, y: CARD_DOTS.y, w: (longest - 1) * CARD_DOTS.gap + 9, h: 9 };
    const card = [CARD_ICON, dots, box(CARD_NAME, 'left'), box(CARD_EFFECT, 'left'), CARD_PRICE];
    const part = [PART_ICON, box(PART_NAME, 'left'), box(PART_EFFECT, 'left'), PART_PRICE];
    for (const [place, things] of [[cardPlace(0), card], [PART, part]] as const) {
      const placed = things.map((one) => at(place, one));
      placed.forEach((one, i) => {
        expect(inside(one, place), `thing ${i}`).toBe(true);
        placed.slice(i + 1).forEach((other, j) => expect(apart(one, other), `${i} and ${i + 1 + j}`).toBe(true));
      });
    }
    // The tag looks over the edge of its card, but not onto its neighbours.
    for (const slot of [0, 1, 2, 3]) expect(apart(at(cardPlace(slot + 2), CARD_NEW), cardPlace(slot))).toBe(true);
    expect(apart(at(cardPlace(0), CARD_NEW), { ...tabPlace(0), h: TAB_FACE.h })).toBe(true);
    expect(CARD.w * 2 + CARD.gap).toBe(PART.w);
  });
});

/** A careful guess for the game's round font: width of a letter, and height of a line, in shares of its size. */
const LETTER = 0.56;
const LINE = 1.2;
const width = (text: string, size: number) => text.length * LETTER * size;

function linesOf(text: string, size: number, room: number): number {
  let lines = 1;
  let now = '';
  for (const word of text.split(' ')) {
    expect(width(word, size), word).toBeLessThanOrEqual(room);
    const longer = now ? `${now} ${word}` : word;
    if (width(longer, size) > room) lines++;
    now = width(longer, size) > room ? word : longer;
  }
  return lines;
}

describe('words', () => {
  /** A single line may shrink to fit, but never below the smallest size. */
  const fits = (text: string, { w, size, lines }: Line) =>
    lines === 1 ? expect(width(text, SMALLEST), text).toBeLessThanOrEqual(w + 0.01) : expect(linesOf(text, size, w), text).toBeLessThanOrEqual(lines);

  it('fit on the left', () => {
    for (const { day, title, goodnight, goal } of DAYS) {
      fits(`Day ${day} · ${title}`, TITLE);
      fits(goodnight, GOODNIGHT);
      fits(`${goalWords(goal)} ${goal.count}/${goal.count}`, STAR_WORDS[2]!);
    }
    for (const { text } of Object.values(FEATS)) fits(`${text} 12/12`, STAR_WORDS[2]!);
    fits('Everyone happy', STAR_WORDS[0]!);
    fits(`${SILKY} 12/12`, STAR_WORDS[1]!);
  });

  it('fit in the shop', () => {
    for (const { name, effects, id } of EXTRAS) {
      fits(name, CARD_NAME);
      for (const effect of effects) fits(effect, CARD_EFFECT);
      for (const cost of TUNING.upgrades[id].costs) expect(13 * 1.75 + width(String(cost), 13)).toBeLessThanOrEqual(CARD_PRICE.w);
    }
    fits('Comes on day 55', PART_EFFECT);
    expect(width('Day 56', 13)).toBeLessThan(CARD_PRICE.w);
    for (const { name, effect } of [...PARTS, { name: 'The truck is ready!', effect: 'The road goes on soon' }]) {
      fits(name, PART_NAME);
      fits(effect, PART_EFFECT);
    }
    expect(width('More to come on the road', 13)).toBeLessThanOrEqual(CARD.w);
    for (const { name } of TABS) expect(width(name, TAB_FACE.size)).toBeLessThanOrEqual(TAB_FACE.w - 8);
  });

  it('fit on the road and on the buttons', () => {
    for (const { name, short, next } of CHAPTERS) {
      fits(name, CHAPTER);
      for (const word of [`‹ ${short}`, `${next} ›`]) expect(width(word, FLIP_FACE.size), word).toBeLessThanOrEqual(FLIP_FACE.w - 8);
    }
    for (const place of Object.values(PLACES)) expect(width(`Drive to ${place}`, 18)).toBeLessThanOrEqual(DRIVE.w - 24);
    for (const { name, place } of PAGES) expect(PAGE_FACE.word + width(name, PAGE_FACE.size)).toBeLessThanOrEqual(place.w / 2);
  });

  it('are never tiny, and whole sentences are larger', () => {
    for (const { size } of [TITLE, ...STAR_WORDS, CARD_NAME, PART_NAME, CHAPTER, FLIP_FACE, TAB_FACE, PAGE_FACE]) expect(size).toBeGreaterThanOrEqual(SMALLEST);
    for (const { size } of [GOODNIGHT, CARD_EFFECT, PART_EFFECT]) expect(size).toBeGreaterThanOrEqual(13);
  });
});
