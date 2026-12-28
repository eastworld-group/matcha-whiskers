import type { DrinkId, Feat, GuestId, PartId, StationId, StopId, ToolId } from '../shared/types';
import type { ArtName } from './art';

export interface Visitor {
  readonly guest: GuestId;
  readonly drink: DrinkId;
  /** At most one, next to the drink. */
  readonly sweet?: 'dango' | 'cake';
  /** Seconds after the guest before. Left out: the usual gap. */
  readonly after?: number;
}

/** What happens on each day. A new day or stop is new data here, not new code. */
export interface DayPlan {
  readonly day: number;
  readonly stop: StopId;
  readonly title: string;
  readonly tables: number;
  /** The part that must be on the truck before this day can open. */
  readonly needs?: PartId;
  readonly stations: readonly StationId[];
  readonly guests: readonly Visitor[];
  /** The third seal. */
  readonly goal: { readonly feat: Feat; readonly count: number };
  /** Lanterns and their party. */
  readonly lanterns: boolean;
  /** How many times the kitten comes by. */
  readonly kitten: number;
  readonly goodnight: string;
}

const BASIC: readonly StationId[] = ['sifter', 'kettle'];
const MILK: readonly StationId[] = ['sifter', 'kettle', 'milk'];
const ICE: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice'];
/** Soba sifts by himself now, so his place at the counter goes to the soda. */
const SODA: readonly StationId[] = ['soda', 'kettle', 'milk', 'ice'];
/** Sumi pours by herself, so the kettle's place goes to the strawberries. */
const BERRY: readonly StationId[] = ['berry', 'soda', 'milk', 'ice'];

export const DAYS: readonly DayPlan[] = [
  {
    day: 1, stop: 'hills', title: 'The old truck', tables: 2, stations: BASIC, lanterns: false, kitten: 0,
    guests: [
      { guest: 'kasa', drink: 'usucha' },
      { guest: 'mochi', drink: 'usucha', after: 11 },
      { guest: 'postie', drink: 'usucha', after: 4 },
      { guest: 'yuzu', drink: 'usucha', after: 8 },
      { guest: 'ohagi', drink: 'usucha', after: 5 },
    ],
    goal: { feat: 'silky', count: 1 },
    goodnight: 'She stands on flat tyres. New ones would be a start.',
  },
  {
    day: 2, stop: 'hills', title: 'The twins', tables: 2, needs: 'tyres', stations: BASIC, lanterns: true, kitten: 0,
    guests: [
      { guest: 'ohagi', drink: 'usucha' },
      { guest: 'kuri', drink: 'usucha', after: 7 },
      { guest: 'goma', drink: 'usucha', after: 1 },
      { guest: 'kasa', drink: 'usucha', after: 9 },
      { guest: 'mochi', drink: 'usucha', after: 4 },
      { guest: 'postie', drink: 'usucha', after: 7 },
      { guest: 'yuzu', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'flow', count: 3 },
    goodnight: 'Something smells sweet. There is an old chimney in the shed.',
  },
  {
    day: 3, stop: 'hills', title: 'Something sweet', tables: 2, needs: 'grill', stations: BASIC, lanterns: true, kitten: 0,
    guests: [
      { guest: 'anko', drink: 'usucha', sweet: 'dango' },
      { guest: 'postie', drink: 'usucha', after: 9 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 5 },
      { guest: 'kabocha', drink: 'usucha', after: 8 },
      { guest: 'ohagi', drink: 'usucha', after: 3 },
      { guest: 'mochi', drink: 'usucha', sweet: 'dango', after: 7 },
      { guest: 'kasa', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'golden', count: 2 },
    goodnight: 'Soba watched the sieve all day. He would like to help.',
  },
  {
    day: 4, stop: 'hills', title: 'Milk pictures', tables: 2, needs: 'soba', stations: MILK, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kabocha', drink: 'latte' },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 9 },
      { guest: 'mochi', drink: 'latte', after: 5 },
      { guest: 'kuri', drink: 'latte', after: 8 },
      { guest: 'goma', drink: 'latte', sweet: 'dango', after: 1 },
      { guest: 'postie', drink: 'usucha', after: 9 },
      { guest: 'ohagi', drink: 'latte', after: 3 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 6 },
    ],
    goal: { feat: 'art', count: 3 },
    goodnight: 'Ohagi remembers a cake. The recipe must be somewhere.',
  },
  {
    day: 5, stop: 'hills', title: 'Cake day', tables: 2, needs: 'cake', stations: MILK, lanterns: true, kitten: 0,
    guests: [
      { guest: 'ohagi', drink: 'usucha', sweet: 'cake' },
      { guest: 'mochi', drink: 'latte', after: 8 },
      { guest: 'kuri', drink: 'usucha', sweet: 'cake', after: 5 },
      { guest: 'goma', drink: 'usucha', sweet: 'cake', after: 1 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 9 },
      { guest: 'postie', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'latte', after: 7 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'cake', after: 2 },
    ],
    goal: { feat: 'cake', count: 4 },
    goodnight: 'Warm days are coming. An ice box would be nice.',
  },
  {
    day: 6, stop: 'hills', title: 'Lantern evening', tables: 2, needs: 'icebox', stations: ICE, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuzu', drink: 'iced' },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 8 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'kabocha', drink: 'usucha', sweet: 'dango', after: 8 },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 8 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'goma', drink: 'iced', sweet: 'cake', after: 7 },
      { guest: 'kuri', drink: 'iced', sweet: 'dango', after: 1 },
    ],
    goal: { feat: 'ice', count: 3 },
    goodnight: 'The key fits. Now the truck needs one more thing for Tokyo.',
  },
  {
    day: 7, stop: 'tokyo', title: 'Hello, Tokyo', tables: 2, needs: 'soda', stations: SODA, lanterns: true, kitten: 0,
    guests: [
      { guest: 'ohagi', drink: 'float', sweet: 'cake' },
      { guest: 'yuzu', drink: 'usucha', after: 8 },
      { guest: 'kuri', drink: 'float', after: 6 },
      { guest: 'goma', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 9 },
      { guest: 'postie', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 7 },
      { guest: 'mochi', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'fizz', count: 4 },
    goodnight: 'Sumi sat in the dark and watched the kettle. She is very exact.',
  },
  {
    day: 8, stop: 'tokyo', title: 'Three tables', tables: 3, needs: 'sumi', stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kasa', drink: 'usucha' },
      { guest: 'mochi', drink: 'iced', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'cake', after: 11 },
      { guest: 'postie', drink: 'float', after: 6 },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 1 },
      { guest: 'ohagi', drink: 'iced', after: 8 },
      { guest: 'goma', drink: 'float', sweet: 'cake', after: 6 },
      { guest: 'kuri', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'kasa', drink: 'latte', after: 5 },
    ],
    goal: { feat: 'flow', count: 6 },
    goodnight: 'So much walking. A yoke would carry two at once.',
  },
  {
    day: 9, stop: 'tokyo', title: 'Two at once', tables: 3, needs: 'yoke', stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kuri', drink: 'float', sweet: 'dango' },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'kasa', drink: 'usucha', sweet: 'cake', after: 7 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 9 },
      { guest: 'yuzu', drink: 'usucha', after: 1 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 8 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'iced', after: 6 },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'ohagi', drink: 'usucha', after: 5 },
    ],
    goal: { feat: 'pair', count: 2 },
    goodnight: 'An old cat at the corner keeps looking at the roof.',
  },
  {
    day: 10, stop: 'tokyo', title: 'The old whisk', tables: 3, stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuzu', drink: 'usucha', sweet: 'cake' },
      { guest: 'kasa', drink: 'iced', after: 3 },
      { guest: 'mochi', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'kuri', drink: 'float', sweet: 'dango', after: 10 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'usucha', after: 8 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 2 },
      { guest: 'kabocha', drink: 'float', after: 6 },
      { guest: 'yuzu', drink: 'latte', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 5 },
    ],
    goal: { feat: 'silky', count: 4 },
    goodnight: 'Chasen dreams of a longer truck with two windows.',
  },
  {
    day: 11, stop: 'tokyo', title: 'Two bowls', tables: 3, needs: 'longTruck', stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'anko', drink: 'float', sweet: 'dango' },
      { guest: 'kabocha', drink: 'usucha', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'iced', after: 9 },
      { guest: 'yuzu', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'kasa', drink: 'latte', after: 6 },
      { guest: 'goma', drink: 'usucha', sweet: 'cake', after: 5 },
      { guest: 'kuri', drink: 'usucha', sweet: 'dango', after: 1 },
      { guest: 'ohagi', drink: 'iced', sweet: 'cake', after: 7 },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'float', sweet: 'dango', after: 4 },
    ],
    goal: { feat: 'pair', count: 3 },
    goodnight: 'Tomorrow, the last train brings somebody special.',
  },
  {
    day: 12, stop: 'tokyo', title: 'The last train', tables: 3, stations: SODA, lanterns: true, kitten: 2,
    guests: [
      { guest: 'postie', drink: 'iced' },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'yuzu', drink: 'iced', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'usucha', sweet: 'dango', after: 11 },
      { guest: 'ohagi', drink: 'float', after: 1 },
      { guest: 'kasa', drink: 'iced', sweet: 'cake', after: 6 },
      { guest: 'kuri', drink: 'float', sweet: 'dango', after: 7 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 1 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 4 },
    ],
    goal: { feat: 'golden', count: 4 },
    goodnight: 'Two warm bowls, and a long road ahead.',
  },
  {
    day: 13, stop: 'hokkaido', title: 'First snow', tables: 3, needs: 'stove', stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuki', drink: 'latte' },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'postie', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'usucha', after: 10 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 1 },
      { guest: 'yuki', drink: 'usucha', sweet: 'cake', after: 6 },
      { guest: 'ohagi', drink: 'float', after: 6 },
      { guest: 'kabocha', drink: 'latte', sweet: 'dango', after: 2 },
      { guest: 'goma', drink: 'usucha', after: 5 },
      { guest: 'kuri', drink: 'usucha', sweet: 'cake', after: 1 },
      { guest: 'yuzu', drink: 'latte', after: 6 },
    ],
    goal: { feat: 'art', count: 5 },
    goodnight: 'Snow on the roof, snow on the whisk, snow on Chasen.',
  },
  {
    day: 14, stop: 'hokkaido', title: 'The warm window', tables: 3, stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'postie', drink: 'usucha', sweet: 'cake' },
      { guest: 'yuki', drink: 'latte', sweet: 'dango', after: 2 },
      { guest: 'kabocha', drink: 'usucha', after: 3 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 9 },
      { guest: 'kasa', drink: 'latte', after: 1 },
      { guest: 'goma', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'kuri', drink: 'latte', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'float', after: 9 },
      { guest: 'yuki', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 2 },
    ],
    goal: { feat: 'silky', count: 6 },
    goodnight: 'On the map, the road south runs through an old tea stain. It smells of strawberries.',
  },
  {
    day: 15, stop: 'fuji', title: 'The shy mountain', tables: 3, needs: 'berry', stations: BERRY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'kumo', drink: 'strawberry', sweet: 'dango' },
      { guest: 'yuzu', drink: 'strawberry', after: 3 },
      { guest: 'postie', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'latte', sweet: 'dango', after: 9 },
      { guest: 'mochi', drink: 'usucha', after: 1 },
      { guest: 'kumo', drink: 'latte', sweet: 'cake', after: 6 },
      { guest: 'ohagi', drink: 'strawberry', sweet: 'dango', after: 5 },
      { guest: 'kuri', drink: 'strawberry', after: 3 },
      { guest: 'goma', drink: 'strawberry', sweet: 'cake', after: 1 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 7 },
      { guest: 'kabocha', drink: 'float', after: 2 },
    ],
    goal: { feat: 'berry', count: 5 },
    goodnight: 'Still only fog. The kettle hums, and nobody minds.',
  },
  {
    day: 16, stop: 'fuji', title: 'Behind the clouds', tables: 3, stations: BERRY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'mochi', drink: 'latte', sweet: 'cake' },
      { guest: 'kumo', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'kabocha', drink: 'usucha', sweet: 'cake', after: 9 },
      { guest: 'yuzu', drink: 'iced', after: 1 },
      { guest: 'postie', drink: 'latte', sweet: 'dango', after: 6 },
      { guest: 'goma', drink: 'strawberry', after: 4 },
      { guest: 'kuri', drink: 'strawberry', sweet: 'cake', after: 1 },
      { guest: 'kumo', drink: 'latte', after: 7 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 4 },
    ],
    goal: { feat: 'art', count: 5 },
    goodnight: 'She is there, even when nobody can see her.',
  },
  {
    day: 17, stop: 'kyoto', title: 'Red leaves', tables: 3, needs: 'teaJar', stations: BERRY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango' },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'yuzu', drink: 'iced', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 9 },
      { guest: 'sakura', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'strawberry', after: 7 },
      { guest: 'kuri', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'goma', drink: 'usucha', after: 1 },
      { guest: 'kabocha', drink: 'latte', sweet: 'dango', after: 6 },
      { guest: 'ohagi', drink: 'usucha', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'cake', count: 5 },
    goodnight: 'Somewhere in the bamboo, somebody is carving.',
  },
  {
    day: 18, stop: 'kyoto', title: 'The smallest whisk', tables: 3, stations: BERRY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'kabocha', drink: 'usucha', sweet: 'cake' },
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'ohagi', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'kuri', drink: 'strawberry', after: 9 },
      { guest: 'goma', drink: 'strawberry', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 5 },
      { guest: 'yuzu', drink: 'float', after: 3 },
      { guest: 'postie', drink: 'usucha', sweet: 'dango', after: 6 },
      { guest: 'sakura', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 5 },
    ],
    goal: { feat: 'flow', count: 9 },
    goodnight: 'One cross is left in Japan. Dark clouds hang over the road.',
  },
  {
    day: 19, stop: 'osaka', title: 'Festival lights', tables: 3, needs: 'drum', stations: BERRY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'tako', drink: 'float', sweet: 'dango' },
      { guest: 'kuri', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'usucha', sweet: 'cake', after: 9 },
      { guest: 'tako', drink: 'strawberry', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'yuzu', drink: 'latte', sweet: 'dango', after: 6 },
      { guest: 'postie', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'strawberry', sweet: 'cake', after: 5 },
      { guest: 'ohagi', drink: 'iced', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'tako', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'golden', count: 5 },
    goodnight: 'Tako says: bring a blanket tomorrow. And look up.',
  },
  {
    day: 20, stop: 'osaka', title: 'Flowers in the sky', tables: 3, stations: BERRY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'sakura', drink: 'float', sweet: 'dango' },
      { guest: 'kumo', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 2 },
      { guest: 'kasa', drink: 'latte', after: 9 },
      { guest: 'yuki', drink: 'strawberry', sweet: 'cake', after: 2 },
      { guest: 'kuri', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'goma', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 6 },
      { guest: 'yuzu', drink: 'iced', after: 2 },
      { guest: 'ohagi', drink: 'strawberry', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'anko', drink: 'latte', sweet: 'cake', after: 3 },
    ],
    // Every silky bowl sends a big one up.
    goal: { feat: 'silky', count: 7 },
    goodnight: 'Tomorrow there is a stage. And one free place on it.',
  },
  {
    day: 21, stop: 'osaka', title: 'Four paws, one bowl', tables: 3, stations: BERRY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yuki', drink: 'latte', sweet: 'cake' },
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'iced', after: 9 },
      { guest: 'kasa', drink: 'strawberry', sweet: 'dango', after: 1 },
      { guest: 'kuri', drink: 'float', sweet: 'cake', after: 4 },
      { guest: 'goma', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 6 },
      { guest: 'anko', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'kabocha', drink: 'float', after: 2 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 2 },
    ],
    goal: { feat: 'pair', count: 3 },
    goodnight: 'The ferry to Okinawa leaves at sunrise.',
  },
];

export interface Part {
  readonly id: PartId;
  readonly icon: ArtName;
  readonly name: string;
  readonly effect: string;
}

/** The truck's path, in order. */
export const PARTS: readonly Part[] = [
  { id: 'tyres', icon: 'tyres', name: 'Tyres and awning', effect: 'A second tray unfolds' },
  { id: 'grill', icon: 'chimney', name: 'Chimney grill', effect: 'Toast sweet dango' },
  { id: 'soba', icon: 'soba-wait', name: 'Hire Soba', effect: 'He sifts for you' },
  { id: 'cake', icon: 'cake-3', name: 'Cake stand', effect: 'Matcha cake by the slice' },
  { id: 'icebox', icon: 'icebox', name: 'Ice box', effect: 'Iced matcha' },
  { id: 'soda', icon: 'soda', name: 'Soda tap', effect: 'Drive to Tokyo!' },
  { id: 'sumi', icon: 'sumi-wait', name: 'Hire Sumi', effect: 'She pours. A third table!' },
  { id: 'yoke', icon: 'yoke', name: 'Wooden yoke', effect: 'Chasen carries two' },
  { id: 'longTruck', icon: 'rig-4', name: 'The long truck', effect: 'Dango gets its own window' },
  { id: 'stove', icon: 'stove', name: 'Little stove', effect: 'Guests stay warm longer' },
  { id: 'berry', icon: 'berry', name: 'Strawberry box', effect: 'Strawberry matcha' },
  { id: 'teaJar', icon: 'tea-jar', name: 'Kyoto tea jar', effect: 'Every drink pays 2 more' },
  { id: 'drum', icon: 'drum', name: 'Festival drum', effect: 'Parties last longer' },
];

export interface Extra {
  readonly id: ToolId;
  readonly icon: ArtName;
  readonly name: string;
  readonly effect: string;
}

export const EXTRAS: readonly Extra[] = [
  { id: 'whisk', icon: 'whisk', name: 'Finer whisk', effect: 'Foam builds faster' },
  { id: 'bowls', icon: 'usucha', name: 'Lovely bowls', effect: 'Drinks pay more' },
  { id: 'shoes', icon: 'chasen-stand', name: 'Quick paws', effect: 'Chasen walks faster' },
  { id: 'cushions', icon: 'cushion', name: 'Soft cushions', effect: 'Tea stays warm' },
];

/** The truck's picture for the parts it has: the last one that is fitted counts. */
export const RIGS: readonly { readonly part: PartId | null; readonly picture: ArtName }[] = [
  { part: null, picture: 'rig-1' },
  { part: 'tyres', picture: 'rig-2' },
  { part: 'grill', picture: 'rig-3' },
  { part: 'longTruck', picture: 'rig-4' },
  { part: 'stove', picture: 'rig-5' },
  { part: 'teaJar', picture: 'rig-6' },
  { part: 'drum', picture: 'rig-7' },
];
/** Days when the place hides in fog: all day, or until the story after that day has opened the sky. */
export const FOG: Readonly<Partial<Record<number, 'stays' | 'lifts'>>> = { 15: 'stays', 16: 'lifts' };
/** Nights with the big fireworks over the river. */
export const FIREWORKS: ReadonlySet<number> = new Set([20]);
/** How the places are called on the drive button. */
export const PLACES: Readonly<Record<StopId, string>> = { hills: 'Home', tokyo: 'Tokyo', hokkaido: 'Hokkaido', fuji: 'Mt Fuji', kyoto: 'Kyoto', osaka: 'Osaka' };
/** The road is shown one chapter at a time. */
export const CHAPTERS: readonly { readonly stops: readonly StopId[]; readonly name: string; readonly short: string; readonly next: string }[] = [
  { stops: ['hills'], name: 'The promise', short: 'Home', next: 'Tokyo' },
  { stops: ['tokyo'], name: 'Chapter 1 · Tokyo', short: 'Tokyo', next: 'North' },
  { stops: ['hokkaido', 'fuji'], name: 'Chapter 2 · Snow and clouds', short: 'North', next: 'Kyoto' },
  { stops: ['kyoto', 'osaka'], name: 'Chapter 2 · Leaves and lights', short: 'Kyoto', next: 'Okinawa' },
];

/** What the day's challenge asks for, and its picture. */
export const FEATS: Readonly<Record<Feat, { readonly icon: ArtName; readonly text: string }>> = {
  heart: { icon: 'lantern', text: 'Meet the wishes of guests' },
  silky: { icon: 'whisk', text: 'Whisk silky foam' },
  flow: { icon: 'usucha', text: 'Finish orders quickly in a row' },
  golden: { icon: 'dango-golden', text: 'Send dango while it is fresh' },
  art: { icon: 'latte', text: 'Pour milk by hand' },
  ice: { icon: 'iced', text: 'Add ice by hand' },
  fizz: { icon: 'float', text: 'Add soda by hand' },
  berry: { icon: 'strawberry', text: 'Add strawberries by hand' },
  cake: { icon: 'cake-slice', text: 'Serve slices of cake' },
  pair: { icon: 'yoke', text: 'Let Chasen carry two' },
  kitten: { icon: 'kitten-sneak', text: 'Catch the kitten' },
};
