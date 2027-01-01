import { expect, it } from 'vitest';
import { castFor } from '../src/config/cast';
import { DAYS } from '../src/config/content';
import { REGULARS } from '../src/config/guests';
import { TUNING } from '../src/config/tuning';
import { PAIRS, TeaPairs } from '../src/logic/TeaPairs';
import { bookLines } from '../src/view/BookView';
import { FACES } from '../src/view/PairsView';
import { homeButtons } from '../src/view/homeLayout';

const choices = [1, 2, 3, 4, 5, 6, 7, 7];
const { miss, match, peek } = TUNING.pairs;

it('deals six different pairs from the pictures available on each of the 70 days', () => {
  let seed = 625;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const board = new TeaPairs<string>();
  for (const day of DAYS) {
    const cast = castFor(day);
    board.deal(FACES.filter(name => cast.has(name)), random);
    expect(board.cards).toHaveLength(PAIRS * 2);
    expect(new Set(board.cards).size).toBe(PAIRS);
    for (const face of new Set(board.cards)) expect(board.cards.filter(v => v === face)).toHaveLength(2);
  }
});

it('ignores extra fingers, preserves a choice through a peek and turns a miss back over', () => {
  const board = new TeaPairs<number>();
  expect(() => board.deal([1, 2, 3, 4, 5, 5])).toThrow();
  board.deal(choices);
  for (const i of [-1, 12, NaN, 0.5]) expect(board.turn(i)).toBeNull();
  expect(board.turn(0)).toBe('first');
  expect(board.turn(0)).toBeNull();
  expect(board.peek()).toBe(true);
  expect(board.peek()).toBe(false);
  expect(board.turn(1)).toBeNull();
  expect(board.cards.every((_, i) => board.up(i))).toBe(true);
  board.step(peek);
  expect(board.first).toBe(0);
  expect(board.turns).toBe(0);
  const other = board.cards.findIndex(face => face !== board.cards[0]);
  expect(board.turn(other)).toBe('miss');
  board.step(miss / 2);
  expect(board.up(0) && board.up(other)).toBe(true);
  expect(board.peek()).toBe(false);
  expect(board.turn(3)).toBeNull();
  board.step(miss / 2);
  expect(board.turns).toBe(1);
  expect(board.cards.some((_, i) => board.up(i))).toBe(false);
});

it('wins once, leaves the matching cards visible, and deals a clean rematch', () => {
  const board = new TeaPairs<number>();
  board.deal(choices);
  for (const face of new Set(board.cards)) {
    const first = board.cards.indexOf(face);
    expect(board.turn(first)).toBe('first');
    expect(board.turn(board.cards.lastIndexOf(face))).toBe(board.turns === PAIRS ? 'win' : 'match');
    expect(board.busy).toBe(true);
    board.step(match);
    expect(board.up(first)).toBe(true);
    expect(board.turn(first)).toBeNull();
  }
  expect(board.complete).toBe(true);
  expect(board.peek()).toBe(false);
  board.deal(choices);
  expect(board.turns).toBe(0);
  expect(board.found.size).toBe(0);
  expect(board.complete).toBe(false);
  expect(board.canTurn(0)).toBe(true);
});

it('keeps the first visit simple and leaves a place for the film after the ending', () => {
  expect(homeButtons(true, false, false, true).has('home-pairs')).toBe(false);
  expect(homeButtons(false, false, false, true).has('home-pairs')).toBe(true);
  const home = homeButtons(false, true, true, true);
  expect(home.get('watch')!.x).toBe(home.get('home-pairs')!.x);
});

it('gives every guest a description and things to say', () => {
  for (const guest of REGULARS) {
    const [about, ...lines] = bookLines(guest);
    expect(about).toBeTruthy();
    expect(lines.length).toBeGreaterThanOrEqual(4);
    for (const line of lines) expect(line).toMatch(/^“.+”$/);
  }
});
