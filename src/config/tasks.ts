import { TRAILS } from './trails';
import type { Feat, ItemId } from '../shared/types';
import type { ArtName } from './art';
import { CHAPTERS, DAYS } from './content';

/** What a task counts. Everything is counted from the first day on and never runs out. */
export type Counts =
  | { readonly stamps: readonly number[] }
  | { readonly made: ItemId }
  | { readonly feat: Feat }
  /** Stars of one chapter, by its number in `CHAPTERS`. */
  | { readonly chapter: number }
  | { readonly all: 'guests' | 'friends' | 'gold' | 'garden' | 'house' | 'plant' | 'stars' };

export interface Task {
  readonly id: string;
  readonly text: string;
  readonly icon: ArtName;
  /** How many. For a chapter it is the number of all its stars. */
  readonly count: number;
  readonly coins: number;
  /** The task is on the board from the evening before this day on. */
  readonly from: number;
  readonly of: Counts;
}

/**
 * Small wishes for the board at home. There is no hurry: nothing ends, nothing is lost, and a finished one waits to be collected.
 * Early ones pay a little more than an upgrade needs, later ones are a thank you.
 */
const BOARD: readonly Task[] = [
  { id: 'guests-10', text: 'Look after 10 guests', icon: 'tray', count: 10, coins: 25, from: 1, of: { all: 'guests' } },
  { id: 'silky-5', text: 'Whisk 5 silky bowls', icon: 'whisk', count: 5, coins: 25, from: 1, of: { feat: 'silky' } },
  { id: 'dango-15', text: 'Serve 15 dango', icon: 'dango-golden', count: 15, coins: 30, from: 3, of: { made: 'dango' } },
  { id: 'friends-3', text: 'Make 3 friends', icon: 'friends', count: 3, coins: 40, from: 4, of: { all: 'friends' } },
  { id: 'cake-10', text: 'Serve 10 slices of cake', icon: 'cake-slice', count: 10, coins: 30, from: 5, of: { made: 'cake' } },
  { id: 'pour-10', text: 'Pour the water just right 10 times', icon: 'kettle', count: 10, coins: 30, from: 5, of: { feat: 'pour' } },
  { id: 'kitten-3', text: 'Catch the kitten 3 times, or hire it', icon: 'kitten-caught', count: 3, coins: 30, from: 6, of: { feat: 'kitten' } },
  { id: 'latte-20', text: 'Serve 20 lattes', icon: 'latte', count: 20, coins: 40, from: 4, of: { made: 'latte' } },
  { id: 'gold-3', text: 'Have 3 golden days', icon: 'cup-gold', count: 3, coins: 50, from: 8, of: { all: 'gold' } },
  { id: 'iced-15', text: 'Serve 15 iced matcha', icon: 'iced', count: 15, coins: 40, from: 6, of: { made: 'iced' } },
  { id: 'float-15', text: 'Serve 15 matcha sodas', icon: 'float', count: 15, coins: 40, from: 7, of: { made: 'float' } },
  { id: 'garden-3', text: 'Put 3 things into the garden', icon: 'plant-3', count: 3, coins: 50, from: 8, of: { all: 'garden' } },
  { id: 'taiyaki-20', text: 'Serve 20 taiyaki', icon: 'taiyaki-golden', count: 20, coins: 45, from: 10, of: { made: 'taiyaki' } },
  { id: 'guests-150', text: 'Look after 150 guests', icon: 'tray', count: 150, coins: 60, from: 12, of: { all: 'guests' } },
  { id: 'snowcheese-5', text: 'Serve 5 snow cheese matcha', icon: 'yuki-happy', count: 5, coins: 40, from: 13, of: { made: 'snowcheese' } },
  { id: 'friends-10', text: 'Make 10 friends', icon: 'friends', count: 10, coins: 80, from: 14, of: { all: 'friends' } },
  { id: 'strawberry-15', text: 'Serve 15 strawberry matcha', icon: 'strawberry', count: 15, coins: 45, from: 15, of: { made: 'strawberry' } },
  { id: 'silky-100', text: 'Whisk 100 silky bowls', icon: 'gold-brush', count: 100, coins: 80, from: 16, of: { feat: 'silky' } },
  { id: 'hojicha-15', text: 'Serve 15 hojicha', icon: 'hojicha', count: 15, coins: 45, from: 17, of: { made: 'hojicha' } },
  { id: 'honey-15', text: 'Serve 15 honey matcha', icon: 'honey', count: 15, coins: 45, from: 18, of: { made: 'honey' } },
  { id: 'pour-100', text: 'Pour the water just right 100 times', icon: 'kettle', count: 100, coins: 80, from: 20, of: { feat: 'pour' } },
  { id: 'gold-15', text: 'Have 15 golden days', icon: 'cup-gold', count: 15, coins: 100, from: 22, of: { all: 'gold' } },
  { id: 'plant-30', text: 'Let the tea plant grow 30 times', icon: 'plant-2', count: 30, coins: 60, from: 12, of: { all: 'plant' } },
  { id: 'ube-15', text: 'Serve 15 ube matcha', icon: 'ube', count: 15, coins: 50, from: 27, of: { made: 'ube' } },
  { id: 'sugar-15', text: 'Serve 15 brown sugar matcha', icon: 'sugar', count: 15, coins: 50, from: 30, of: { made: 'sugar' } },
  { id: 'friends-18', text: 'Make 18 friends', icon: 'friends', count: 18, coins: 120, from: 32, of: { all: 'friends' } },
  { id: 'garden-12', text: 'Fill the whole garden', icon: 'plant-3', count: 12, coins: 120, from: 24, of: { all: 'garden' } },
  { id: 'sesame-15', text: 'Serve 15 sesame matcha', icon: 'sesame', count: 15, coins: 50, from: 38, of: { made: 'sesame' } },
  { id: 'lemon-10', text: 'Serve 10 lemon matcha', icon: 'lemon', count: 10, coins: 50, from: 44, of: { made: 'lemon' } },
  { id: 'chestnut-15', text: 'Serve 15 chestnut matcha', icon: 'chestnut', count: 15, coins: 60, from: 52, of: { made: 'chestnut' } },
  { id: 'house-3', text: 'Give the tea house 3 new things', icon: 'house-curtain', count: 3, coins: 150, from: 51, of: { all: 'house' } },
  { id: 'house-7', text: 'Finish the old tea house', icon: 'house-sign', count: 7, coins: 400, from: 53, of: { all: 'house' } },
  { id: 'spring-15', text: 'Pick 15 bowls of spring matcha', icon: 'spring', count: 15, coins: 80, from: 64, of: { made: 'spring' } },
  { id: 'dumplings-10', text: 'Serve 10 tea dumplings', icon: 'teadumpling', count: 10, coins: 60, from: 64, of: { made: 'teadumpling' } },
  { id: 'friends-30', text: 'Make 30 friends', icon: 'friends', count: 30, coins: 150, from: 68, of: { all: 'friends' } },
  { id: 'guests-500', text: 'Look after 500 guests', icon: 'tray', count: 500, coins: 120, from: 30, of: { all: 'guests' } },
];

/** Coins for all the stars of a chapter, by its number. */
const STAR_COINS = [40, 60, 60, 80, 90, 100, 100, 100];

/** One for every place on the road, so a new chapter brings its own. */
const PLACES: readonly Task[] = CHAPTERS.map(({ stops, short }, chapter) => {
  const days = DAYS.filter(({ stop }) => stops.includes(stop));
  return {
    id: `stars-${stops[0]}`, text: `All stars: ${short}`, icon: 'star', count: days.length * 3, coins: STAR_COINS[chapter] ?? 100, from: days[0]?.day ?? 1, of: { chapter },
  };
});

const RETURNS = TRAILS.map(({ id, days, icon }): Task => ({
  id: 'trail-' + id, text: 'Replay for 2 stars · ' + days.join(', '), icon, count: days.length, coins: 45,
  from: days[0] + 1, of: { stamps: days },
}));

export const TASKS: readonly Task[] = [...BOARD, ...PLACES, ...RETURNS].sort((a, b) => a.from - b.from);
