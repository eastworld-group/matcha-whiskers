import type { DrawWish, DrinkId, Feat, GuestId, ItemId, PartId, SpecialId, StationId, StopId, SweetId, ToolId } from '../shared/types';
import { DRINKS, isTaste } from '../logic/board';
import type { ArtName } from './art';

interface Special { readonly item: SpecialId; readonly made: 'ready' | 'peel'; /** The day when the story brings it. Left out: the first day of the stop. */ readonly from?: number }
/** Each stop borrows the cake stand for the food it is known for. Before that and after it, there is matcha cake. */
export const SPECIALS: Readonly<Partial<Record<StopId, Special>>> = {
  nara: { item: 'ricecake', made: 'ready', from: 24 },
  osaka: { item: 'takoyaki', made: 'ready' },
  miyajima: { item: 'maplecake', made: 'ready' },
  nagano: { item: 'pie', made: 'ready', from: 51 },
  aomori: { item: 'pie', made: 'peel' },
  uji: { item: 'teadumpling', made: 'ready' },
  sendai: { item: 'zunda', made: 'ready' },
};
export const specialOn = ({ stop, day }: Pick<DayPlan, 'stop' | 'day'>): Special | undefined => {
  const special = SPECIALS[stop];
  return special && day >= (special.from ?? 0) ? special : undefined;
};

// The new pictures share the existing stand and slice frames.
export const STAND_ART = {
  cake: { piece: 'cake-slice', stand: ['cake-0', 'cake-1', 'cake-2', 'cake-3'] },
  pie: { piece: 'pie', stand: ['pie-0', 'pie-1', 'pie-2', 'pie-3'] },
  ricecake: { piece: 'ricecake', stand: ['ricecake-0', 'ricecake-1', 'ricecake-2', 'ricecake-3'] },
  takoyaki: { piece: 'takoyaki', stand: ['takoyaki-0', 'takoyaki-1', 'takoyaki-2', 'takoyaki-3'] },
  maplecake: { piece: 'maplecake', stand: ['maplecake-0', 'maplecake-1', 'maplecake-2', 'maplecake-3'] },
  teadumpling: { piece: 'teadumpling', stand: ['teadumpling-0', 'teadumpling-1', 'teadumpling-2', 'teadumpling-3'] },
  zunda: { piece: 'zunda', stand: ['zunda-0', 'zunda-1', 'zunda-2', 'zunda-3'] },
} as const;
export const isOnStand = (item: ItemId): item is keyof typeof STAND_ART => item in STAND_ART;
/** The day when the truck gets an oven of its own. */
export const OVEN_FROM = 57;
const ovens: readonly ArtName[] = ['oven-1', 'oven-2', 'oven-3', 'oven-4'];

export interface Visitor {
  readonly guest: GuestId;
  /** Keep the original visitor when resuming a service saved before the new neighbours arrived. */
  readonly prior?: GuestId;
  readonly drink: DrinkId;
  readonly draw?: DrawWish;
  /** At most one, next to the drink. */
  readonly sweet?: SweetId;
  /** Another bowl in the place of a sweet. */
  readonly second?: DrinkId;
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
  /** The third star. */
  readonly goal: { readonly feat: Feat; readonly count: number };
  /** Lanterns and their party. */
  readonly lanterns: boolean;
  readonly board?: boolean;
  readonly finale?: boolean;
  readonly rushes?: 1 | 2 | 3;
  readonly secondRound?: boolean;
  /** How many times the kitten comes by. */
  readonly kitten: number;
  readonly goodnight: string;
}

const BASIC: readonly StationId[] = ['sifter', 'kettle'];
const MILK: readonly StationId[] = ['sifter', 'kettle', 'milk'];
const ICE: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice'];
/** Soba sifts by himself, and later Sumi pours by herself. Then their tools leave the counter, see `stationsFor`. */
const SODA: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda'];
const HOKKAIDO: readonly StationId[] = [...SODA, 'cheese'];
const BERRY: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry'];
/** Never more than six kinds of taste on the counter, so every button stays big enough for a thumb. */
const ROAST: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry', 'roast'];
const HONEY: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry', 'roast', 'honey'];
const UBE: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry', 'roast', 'ube'];
const SUGAR: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry', 'ube', 'sugar'];
const RAINY: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'berry', 'roast', 'sugar'];
const SESAME: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'roast', 'sugar', 'sesame'];
const HARBOUR: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'roast', 'honey', 'sesame'];
const LEMON: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'soda', 'sesame', 'honey', 'lemon'];
const SNOWY: readonly StationId[] = ['sifter', 'kettle', 'milk', 'ice', 'roast', 'honey', 'sesame', 'lemon'];
const CHESTNUT: readonly StationId[] = ['sifter', 'kettle', 'milk', 'roast', 'honey', 'sesame', 'lemon', 'chestnut'];

const APPLES: readonly StationId[] = [...SODA, 'honey', 'lemon', 'apple'];
const PAPER: readonly StationId[] = [...ICE, 'honey', 'lemon', 'apple', 'chestnut'];
const SENDAI: readonly StationId[] = [...ICE, 'berry', 'ube', 'chestnut'];

const UJI: readonly StationId[] = [...ICE, 'honey', 'chestnut', 'spring'];
const PORCH: readonly StationId[] = [...MILK, 'honey', 'lemon', 'chestnut', 'spring', 'roast'];
const GATE: readonly StationId[] = [...ICE, 'berry', 'honey', 'chestnut', 'spring'];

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
      { guest: 'momo', prior: 'kasa', drink: 'usucha', sweet: 'cake', after: 7 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 9 },
      { guest: 'yuzu', drink: 'usucha', after: 1 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 8 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'iced', after: 6 },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'ohagi', drink: 'usucha', after: 5 },
    ],
    goal: { feat: 'pair', count: 2 },
    goodnight: 'Fish-shaped waffles are all over Tokyo. An iron would fit beside the grill.',
  },
  {
    day: 10, stop: 'tokyo', title: 'The old whisk', tables: 3, needs: 'iron', stations: SODA, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuzu', drink: 'usucha', sweet: 'taiyaki' },
      { guest: 'kasa', drink: 'iced', after: 3 },
      { guest: 'mochi', drink: 'float', sweet: 'taiyaki', after: 3 },
      { guest: 'kuri', drink: 'float', sweet: 'taiyaki', after: 10 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'usucha', after: 8 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 2 },
      { guest: 'kabocha', drink: 'float', after: 6 },
      { guest: 'yuzu', drink: 'latte', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'usucha', sweet: 'taiyaki', after: 5 },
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
      { guest: 'tora', prior: 'mochi', drink: 'iced', after: 9 },
      { guest: 'yuzu', drink: 'float', sweet: 'taiyaki', after: 1 },
      { guest: 'kasa', drink: 'latte', after: 6 },
      { guest: 'goma', drink: 'usucha', sweet: 'cake', after: 5 },
      { guest: 'kuri', drink: 'usucha', sweet: 'taiyaki', after: 1 },
      { guest: 'ohagi', drink: 'iced', sweet: 'cake', after: 7 },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'float', sweet: 'taiyaki', after: 4 },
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
      { guest: 'sora', prior: 'kabocha', drink: 'usucha', sweet: 'dango', after: 11 },
      { guest: 'ohagi', drink: 'float', after: 1 },
      { guest: 'kasa', drink: 'iced', sweet: 'cake', after: 6 },
      { guest: 'kuri', drink: 'float', sweet: 'taiyaki', after: 7 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 1 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'taiyaki', after: 4 },
    ],
    goal: { feat: 'golden', count: 4 },
    goodnight: 'Two warm bowls, and a long road ahead.',
  },
  {
    day: 13, stop: 'hokkaido', title: 'First snow', tables: 3, needs: 'stove', stations: HOKKAIDO, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuki', drink: 'snowcheese' },
      { guest: 'kasa', drink: 'snowcheese', sweet: 'taiyaki', after: 3 },
      { guest: 'postie', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 10 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 1 },
      { guest: 'yuki', drink: 'latte', sweet: 'cake', after: 6 },
      { guest: 'ohagi', drink: 'float', after: 6 },
      { guest: 'kabocha', drink: 'latte', sweet: 'taiyaki', after: 2 },
      { guest: 'goma', drink: 'snowcheese', after: 5 },
      { guest: 'kuri', drink: 'usucha', sweet: 'cake', after: 1 },
      { guest: 'yuzu', drink: 'latte', after: 6 },
    ],
    goal: { feat: 'art', count: 5 },
    goodnight: 'Snow on the roof, snow on the whisk, snow on Chasen.',
  },
  {
    day: 14, stop: 'hokkaido', title: 'The warm window', tables: 3, stations: HOKKAIDO, lanterns: true, kitten: 1,
    guests: [
      { guest: 'postie', drink: 'snowcheese', sweet: 'cake' },
      { guest: 'yuki', drink: 'latte', sweet: 'taiyaki', after: 2 },
      { guest: 'kabocha', drink: 'snowcheese', after: 3 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 9 },
      { guest: 'kasa', drink: 'latte', after: 1 },
      { guest: 'goma', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'kuri', drink: 'latte', sweet: 'taiyaki', after: 1 },
      { guest: 'mochi', drink: 'float', after: 9 },
      { guest: 'yuki', drink: 'snowcheese', sweet: 'cake', after: 2 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'taiyaki', after: 2 },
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
      { guest: 'kasa', drink: 'latte', sweet: 'taiyaki', after: 9 },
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
      { guest: 'postie', drink: 'latte', sweet: 'taiyaki', after: 6 },
      { guest: 'goma', drink: 'strawberry', after: 4 },
      { guest: 'kuri', drink: 'strawberry', sweet: 'cake', after: 1 },
      { guest: 'kumo', drink: 'latte', after: 7 },
      { guest: 'kasa', drink: 'usucha', sweet: 'taiyaki', after: 3 },
      { guest: 'ohagi', drink: 'latte', sweet: 'cake', after: 4 },
    ],
    goal: { feat: 'art', count: 5 },
    goodnight: 'She is there, even when nobody can see her.',
  },
  {
    day: 17, stop: 'kyoto', title: 'Red leaves, soft rain', tables: 3, needs: 'teaJar', stations: ROAST, lanterns: true, kitten: 1,
    guests: [
      { guest: 'sakura', drink: 'hojicha', sweet: 'dango' },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'ume', prior: 'yuzu', drink: 'iced', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 9 },
      { guest: 'sakura', drink: 'hojicha', sweet: 'cake', after: 4 },
      { guest: 'tsuyu', drink: 'hojicha', after: 2 },
      { guest: 'anko', drink: 'hojicha', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'strawberry', after: 7 },
      { guest: 'kuri', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'goma', drink: 'hojicha', after: 1 },
      { guest: 'kabocha', drink: 'hojicha', sweet: 'taiyaki', after: 6 },
      { guest: 'ohagi', drink: 'usucha', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'cake', count: 5 },
    goodnight: 'Bees hum in the bamboo, and somebody is carving. Honey would be lovely.',
  },
  {
    day: 18, stop: 'kyoto', title: 'The smallest whisk', tables: 3, needs: 'honey', stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'kabocha', drink: 'honey', sweet: 'cake' },
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'ohagi', drink: 'hojicha', sweet: 'cake', after: 2 },
      { guest: 'kuri', drink: 'honey', after: 9 },
      { guest: 'goma', drink: 'honey', sweet: 'taiyaki', after: 1 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 5 },
      { guest: 'yuzu', drink: 'float', after: 3 },
      { guest: 'postie', drink: 'honey', sweet: 'taiyaki', after: 6 },
      { guest: 'sakura', drink: 'honey', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'hojicha', sweet: 'dango', after: 3 },
      { guest: 'nori', prior: 'anko', drink: 'iced', sweet: 'dango', after: 5 },
    ],
    goal: { feat: 'flow', count: 9 },
    goodnight: 'Something rattles in the red bag. Hana says it is nothing.',
  },
  {
    day: 19, stop: 'kyoto', title: 'A small round tin', tables: 3, stations: HONEY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'sakura', drink: 'usucha', sweet: 'dango' },
      { guest: 'anko', drink: 'honey', sweet: 'dango', after: 2 },
      { guest: 'kasa', drink: 'hojicha', sweet: 'cake', after: 3 },
      { guest: 'yuzu', drink: 'strawberry', sweet: 'taiyaki', after: 9 },
      { guest: 'kumo', drink: 'hojicha', after: 2 },
      { guest: 'kuri', drink: 'iced', sweet: 'cake', after: 4 },
      { guest: 'goma', drink: 'honey', after: 1 },
      { guest: 'sakura', drink: 'honey', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'latte', sweet: 'dango', after: 2 },
      { guest: 'mochi', drink: 'hojicha', sweet: 'taiyaki', after: 4 },
      { guest: 'ohagi', drink: 'usucha', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'silky', count: 6 },
    goodnight: 'In the workshop of Master Take, a second lamp is on tonight.',
  },
  {
    day: 20, stop: 'kyoto', title: 'First lacquer, then gold', tables: 3, stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'kabocha', drink: 'hojicha', sweet: 'dango' },
      { guest: 'suzu', prior: 'yuki', drink: 'honey', after: 2 },
      { guest: 'sakura', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'honey', sweet: 'taiyaki', after: 9 },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'honey', sweet: 'cake', after: 4 },
      { guest: 'ohagi', drink: 'hojicha', sweet: 'dango', after: 4 },
      { guest: 'kasa', drink: 'strawberry', after: 2 },
      { guest: 'yuzu', drink: 'honey', sweet: 'cake', after: 5 },
      { guest: 'kabocha', drink: 'latte', sweet: 'taiyaki', after: 2 },
      { guest: 'sakura', drink: 'hojicha', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'honey', count: 4 },
    goodnight: 'Lacquer dries best in warm, damp air. Kiku has put the kettle beside it.',
  },
  {
    day: 21, stop: 'kyoto', title: 'Nobody hurries lacquer', tables: 3, stations: HONEY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'mochi', drink: 'hojicha', sweet: 'cake' },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'rin', prior: 'kumo', drink: 'honey', sweet: 'taiyaki', after: 4 },
      { guest: 'sakura', drink: 'hojicha', sweet: 'cake', after: 8 },
      { guest: 'yuki', drink: 'latte', after: 4 },
      { guest: 'kuri', drink: 'honey', sweet: 'dango', after: 4 },
      { guest: 'goma', drink: 'hojicha', after: 1 },
      { guest: 'anko', drink: 'iced', sweet: 'cake', after: 6 },
      { guest: 'kabocha', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'yuzu', drink: 'hojicha', sweet: 'taiyaki', after: 4 },
    ],
    goal: { feat: 'pour', count: 5 },
    goodnight: 'Tomorrow they hang lanterns into the maples.',
  },
  {
    day: 22, stop: 'kyoto', title: 'Lanterns in the maples', tables: 3, stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'sakura', drink: 'honey', sweet: 'dango' },
      { guest: 'yuzu', drink: 'hojicha', sweet: 'cake', after: 2 },
      { guest: 'postie', drink: 'iced', after: 2 },
      { guest: 'ohagi', drink: 'honey', sweet: 'taiyaki', after: 9 },
      { guest: 'kabocha', drink: 'hojicha', sweet: 'dango', after: 1 },
      { guest: 'anko', drink: 'strawberry', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'sakura', drink: 'usucha', sweet: 'taiyaki', after: 2 },
      { guest: 'kuri', drink: 'hojicha', sweet: 'cake', after: 4 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'kasa', drink: 'honey', sweet: 'dango', after: 4 },
      { guest: 'yuki', drink: 'hojicha', after: 2 },
    ],
    goal: { feat: 'heart', count: 7 },
    goodnight: 'The old road to Osaka goes through a town full of deer.',
  },
  {
    day: 23, stop: 'nara', title: 'Eleven crackers', tables: 3, needs: 'kiku', stations: HONEY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'shika', drink: 'usucha', sweet: 'dango' },
      { guest: 'kasa', drink: 'hojicha', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'dango', after: 2 },
      { guest: 'shika', drink: 'iced', sweet: 'taiyaki', after: 9 },
      { guest: 'yuzu', drink: 'float', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'honey', sweet: 'taiyaki', after: 4 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'strawberry', sweet: 'dango', after: 4 },
      { guest: 'shika', drink: 'honey', sweet: 'cake', after: 2 },
      { guest: 'mikan', prior: 'sakura', drink: 'hojicha', sweet: 'dango', after: 3 },
      { guest: 'ohagi', drink: 'latte', sweet: 'taiyaki', after: 3 },
    ],
    goal: { feat: 'golden', count: 4 },
    goodnight: 'A deer sleeps against the back wheel. Nobody dares to wake it.',
  },
  {
    day: 24, stop: 'nara', title: 'The hole in the pillar', tables: 3, stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'kuri', drink: 'strawberry', sweet: 'dango' },
      { guest: 'goma', drink: 'honey', sweet: 'taiyaki', after: 1 },
      { guest: 'shika', drink: 'hojicha', sweet: 'ricecake', after: 3 },
      { guest: 'yuki', drink: 'usucha', after: 9 },
      { guest: 'ohagi', drink: 'honey', sweet: 'ricecake', after: 2 },
      { guest: 'shika', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'kasa', drink: 'latte', sweet: 'taiyaki', after: 4 },
      { guest: 'kumo', drink: 'hojicha', sweet: 'dango', after: 2 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 4 },
      { guest: 'kai', prior: 'postie', drink: 'honey', after: 2 },
      { guest: 'sakura', drink: 'usucha', sweet: 'ricecake', after: 4 },
      { guest: 'yuzu', drink: 'hojicha', sweet: 'taiyaki', after: 2 },
    ],
    goal: { feat: 'pair', count: 3 },
    goodnight: 'Kiku holds the cup to the lamp. One more night, she says.',
  },
  {
    day: 25, stop: 'nara', title: 'Seven gold lines', tables: 3, stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'shika', drink: 'honey', sweet: 'dango' },
      { guest: 'kabocha', drink: 'usucha', sweet: 'ricecake', after: 2 },
      { guest: 'mochi', drink: 'hojicha', sweet: 'taiyaki', after: 3 },
      { guest: 'sakura', drink: 'iced', sweet: 'dango', after: 9 },
      { guest: 'shika', drink: 'latte', sweet: 'ricecake', after: 2 },
      { guest: 'kuri', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'usucha', after: 1 },
      { guest: 'yuzu', drink: 'strawberry', sweet: 'ricecake', after: 5 },
      { guest: 'kasa', drink: 'honey', sweet: 'taiyaki', after: 3 },
      { guest: 'ohagi', drink: 'hojicha', sweet: 'ricecake', after: 3 },
      { guest: 'shika', drink: 'usucha', sweet: 'taiyaki', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'dango', after: 2 },
    ],
    goal: { feat: 'silky', count: 7 },
    goodnight: 'One cross is left on the map. Dark clouds hang over the road.',
  },
  {
    day: 26, stop: 'osaka', title: 'Festival lights', tables: 3, needs: 'drum', stations: HONEY, lanterns: true, kitten: 2,
    guests: [
      { guest: 'tako', drink: 'float', sweet: 'dango' },
      { guest: 'kuri', drink: 'float', sweet: 'taiyaki', after: 2 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'honey', sweet: 'takoyaki', after: 9 },
      { guest: 'tako', drink: 'strawberry', sweet: 'takoyaki', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'yuzu', drink: 'latte', sweet: 'dango', after: 6 },
      { guest: 'postie', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'mochi', drink: 'hojicha', sweet: 'takoyaki', after: 5 },
      { guest: 'ohagi', drink: 'iced', sweet: 'takoyaki', after: 2 },
      { guest: 'kasa', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'tako', drink: 'usucha', sweet: 'takoyaki', after: 2 },
    ],
    goal: { feat: 'golden', count: 5 },
    goodnight: 'A ferry from Okinawa is in. It smells of sweet purple yam.',
  },
  {
    day: 27, stop: 'osaka', title: 'Flowers in the sky', tables: 3, needs: 'ube', stations: UBE, lanterns: true, kitten: 2,
    guests: [
      { guest: 'sakura', drink: 'ube', sweet: 'dango' },
      { guest: 'kumo', drink: 'usucha', sweet: 'takoyaki', after: 2 },
      { guest: 'aoi', prior: 'tako', drink: 'iced', sweet: 'dango', after: 2 },
      { guest: 'momo', prior: 'kasa', drink: 'hojicha', after: 9 },
      { guest: 'yuki', drink: 'strawberry', sweet: 'takoyaki', after: 2 },
      { guest: 'kuri', drink: 'ube', sweet: 'dango', after: 4 },
      { guest: 'goma', drink: 'float', sweet: 'taiyaki', after: 1 },
      { guest: 'mochi', drink: 'usucha', sweet: 'takoyaki', after: 6 },
      { guest: 'yuzu', drink: 'iced', after: 2 },
      { guest: 'ohagi', drink: 'ube', sweet: 'takoyaki', after: 5 },
      { guest: 'postie', drink: 'ube', sweet: 'taiyaki', after: 2 },
      { guest: 'anko', drink: 'latte', sweet: 'takoyaki', after: 3 },
    ],
    // Every silky bowl sends a big one up.
    goal: { feat: 'silky', count: 7 },
    goodnight: 'Tomorrow there is a stage. And one free place on it.',
  },
  {
    day: 28, stop: 'osaka', title: 'Four paws, one bowl', tables: 3, stations: UBE, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yuki', drink: 'latte', sweet: 'takoyaki' },
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'postie', drink: 'ube', after: 9 },
      { guest: 'kasa', drink: 'strawberry', sweet: 'taiyaki', after: 1 },
      { guest: 'kuri', drink: 'ube', sweet: 'takoyaki', after: 4 },
      { guest: 'goma', drink: 'float', sweet: 'taiyaki', after: 1 },
      { guest: 'ohagi', drink: 'hojicha', sweet: 'takoyaki', after: 6 },
      { guest: 'anko', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'mochi', drink: 'latte', sweet: 'takoyaki', after: 5 },
      { guest: 'kabocha', drink: 'float', after: 2 },
      { guest: 'yuzu', drink: 'ube', sweet: 'takoyaki', after: 3 },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 2 },
    ],
    goal: { feat: 'pair', count: 3 },
    goodnight: 'The ferry to Okinawa leaves at sunrise.',
  },
  {
    day: 29, stop: 'okinawa', title: 'So much blue', tables: 3, stations: UBE, lanterns: true, kitten: 1,
    guests: [
      { guest: 'umi', drink: 'ube', sweet: 'dango' },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'mochi', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 9 },
      { guest: 'kasa', drink: 'latte', after: 1 },
      { guest: 'umi', drink: 'iced', sweet: 'cake', after: 6 },
      { guest: 'yuzu', drink: 'strawberry', after: 4 },
      { guest: 'kuri', drink: 'ube', sweet: 'taiyaki', after: 2 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'iced', sweet: 'dango', after: 6 },
      { guest: 'ohagi', drink: 'ube', sweet: 'cake', after: 3 },
      { guest: 'sakura', drink: 'hojicha', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'pour', count: 5 },
    goodnight: 'Umi has brown sugar in her kitchen. The whole beach smells of it.',
  },
  {
    day: 30, stop: 'okinawa', title: 'Too sweet, too hot', tables: 3, needs: 'sugar', stations: SUGAR, lanterns: true, kitten: 2,
    guests: [
      { guest: 'goya', drink: 'sugar', sweet: 'dango' },
      { guest: 'umi', drink: 'ube', after: 3 },
      { guest: 'kabocha', drink: 'sugar', sweet: 'cake', after: 3 },
      { guest: 'yuki', drink: 'iced', after: 9 },
      { guest: 'goya', drink: 'sugar', after: 3 },
      { guest: 'postie', drink: 'float', sweet: 'taiyaki', after: 4 },
      { guest: 'kasa', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'umi', drink: 'sugar', sweet: 'dango', after: 5 },
      { guest: 'anko', drink: 'sugar', sweet: 'dango', after: 2 },
      { guest: 'mochi', drink: 'latte', after: 5 },
      { guest: 'goya', drink: 'sugar', sweet: 'cake', after: 3 },
      { guest: 'kumo', drink: 'strawberry', sweet: 'taiyaki', after: 2 },
    ],
    goal: { feat: 'sugar', count: 5 },
    goodnight: 'Goya drank three bowls. He did not like any of them.',
  },
  {
    day: 31, stop: 'okinawa', title: 'Now, now, now', tables: 3, stations: SUGAR, lanterns: true, kitten: 1,
    guests: [
      { guest: 'nami', drink: 'iced', sweet: 'taiyaki' },
      { guest: 'kuri', drink: 'sugar', after: 3 },
      { guest: 'goma', drink: 'sugar', sweet: 'cake', after: 1 },
      { guest: 'fumi', prior: 'umi', drink: 'usucha', after: 9 },
      { guest: 'nami', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'goya', drink: 'sugar', sweet: 'cake', after: 3 },
      { guest: 'sakura', drink: 'strawberry', sweet: 'dango', after: 5 },
      { guest: 'tako', drink: 'ube', sweet: 'dango', after: 2 },
      { guest: 'ohagi', drink: 'sugar', sweet: 'cake', after: 5 },
      { guest: 'yuzu', drink: 'iced', after: 2 },
      { guest: 'nami', drink: 'sugar', sweet: 'taiyaki', after: 4 },
      { guest: 'kasa', drink: 'latte', after: 2 },
    ],
    goal: { feat: 'flow', count: 9 },
    goodnight: 'Red clouds in the west. The wind is making plans.',
  },
  {
    day: 32, stop: 'okinawa', title: 'The rain radio', tables: 3, stations: SUGAR, lanterns: true, kitten: 2,
    guests: [
      { guest: 'tsuyu', drink: 'usucha' },
      { guest: 'goya', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'umi', drink: 'sugar', sweet: 'cake', after: 2 },
      { guest: 'postie', drink: 'ube', sweet: 'taiyaki', after: 3 },
      { guest: 'yuki', drink: 'latte', sweet: 'cake', after: 9 },
      { guest: 'hoshi', prior: 'nami', drink: 'iced', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'tora', prior: 'mochi', drink: 'sugar', sweet: 'cake', after: 4 },
      { guest: 'anko', drink: 'strawberry', sweet: 'dango', after: 2 },
      { guest: 'goya', drink: 'latte', after: 5 },
      { guest: 'kuri', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'ube', after: 1 },
      { guest: 'umi', drink: 'iced', sweet: 'dango', after: 5 },
    ],
    goal: { feat: 'pair', count: 3 },
    goodnight: 'The rain stops at four in the morning. One wheel is still on the coast road.',
  },
  {
    day: 33, stop: 'okinawa', title: 'The old blue sail', tables: 3, needs: 'sail', stations: SUGAR, lanterns: true, kitten: 1,
    guests: [
      { guest: 'nami', drink: 'sugar', sweet: 'taiyaki' },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 2 },
      { guest: 'umi', drink: 'ube', sweet: 'cake', after: 3 },
      { guest: 'goya', drink: 'sugar', sweet: 'dango', after: 9 },
      { guest: 'sakura', drink: 'latte', sweet: 'cake', after: 2 },
      { guest: 'kumo', drink: 'sugar', after: 4 },
      { guest: 'ohagi', drink: 'ube', sweet: 'cake', after: 4 },
      { guest: 'nami', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'kasa', drink: 'iced', sweet: 'taiyaki', after: 5 },
      { guest: 'yuzu', drink: 'sugar', after: 2 },
      { guest: 'goya', drink: 'usucha', sweet: 'cake', after: 4 },
      { guest: 'postie', drink: 'strawberry', sweet: 'taiyaki', after: 2 },
    ],
    goal: { feat: 'golden', count: 5 },
    goodnight: 'Late at night, somebody is still sanding a boat. Goya says it was the wind.',
  },
  {
    day: 34, stop: 'okinawa', title: 'Slow blue paint', tables: 3, stations: SUGAR, lanterns: true, kitten: 2,
    guests: [
      { guest: 'umi', drink: 'sugar', sweet: 'dango' },
      { guest: 'goya', drink: 'ube', sweet: 'cake', after: 2 },
      { guest: 'nami', drink: 'strawberry', sweet: 'taiyaki', after: 2 },
      { guest: 'kabocha', drink: 'iced', sweet: 'dango', after: 9 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 1 },
      { guest: 'yuki', drink: 'sugar', after: 4 },
      { guest: 'kuri', drink: 'float', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'sugar', after: 1 },
      { guest: 'goya', drink: 'sugar', sweet: 'dango', after: 5 },
      { guest: 'anko', drink: 'iced', sweet: 'cake', after: 2 },
      { guest: 'umi', drink: 'usucha', sweet: 'cake', after: 4 },
      { guest: 'tako', drink: 'ube', sweet: 'dango', after: 2 },
      { guest: 'nami', drink: 'iced', after: 3 },
    ],
    goal: { feat: 'silky', count: 8 },
    goodnight: 'No wind, no clouds. Even Goya cannot find anything to complain about.',
  },
  {
    day: 35, stop: 'okinawa', title: 'Next year is today', tables: 3, stations: SUGAR, lanterns: true, kitten: 2,
    guests: [
      { guest: 'goya', drink: 'sugar', sweet: 'dango' },
      { guest: 'nami', drink: 'sugar', sweet: 'taiyaki', after: 2 },
      { guest: 'umi', drink: 'iced', sweet: 'cake', after: 2 },
      { guest: 'sakura', drink: 'ube', sweet: 'dango', after: 9 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 1 },
      { guest: 'kumo', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'yuki', drink: 'sugar', sweet: 'taiyaki', after: 3 },
      { guest: 'kinako', prior: 'ohagi', drink: 'iced', sweet: 'cake', after: 4 },
      { guest: 'postie', drink: 'ube', after: 2 },
      { guest: 'ume', prior: 'yuzu', drink: 'strawberry', sweet: 'taiyaki', after: 4 },
      { guest: 'goya', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'kasa', drink: 'sugar', sweet: 'dango', after: 4 },
      { guest: 'nami', drink: 'float', after: 2 },
      { guest: 'umi', drink: 'sugar', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'heart', count: 9 },
    goodnight: 'On the road north, steam rises from the hills of Kyushu.',
  },
  {
    day: 36, stop: 'yame', title: 'Hills under straw', tables: 3, stations: RAINY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'fuku', drink: 'usucha', second: 'hojicha' },
      { guest: 'tsuyu', drink: 'usucha', after: 3 },
      { guest: 'ohagi', drink: 'sugar', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'latte', sweet: 'cake', after: 9 },
      { guest: 'sora', prior: 'kabocha', drink: 'hojicha', sweet: 'dango', after: 2 },
      { guest: 'kuri', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'sugar', after: 2 },
      { guest: 'fuku', drink: 'sugar', second: 'usucha', after: 6 },
      { guest: 'postie', drink: 'float', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'hojicha', sweet: 'dango', after: 4 },
      { guest: 'yuzu', drink: 'strawberry', after: 3 },
      { guest: 'tsuyu', drink: 'hojicha', sweet: 'cake', after: 4 },
      { guest: 'mochi', drink: 'latte', sweet: 'taiyaki', after: 3 },
    ],
    goal: { feat: 'heart', count: 7 },
    goodnight: 'Rain on straw. It sounds like somebody turning pages.',
  },
  {
    day: 37, stop: 'yame', title: 'Same leaves, same water', tables: 3, stations: RAINY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'gen', drink: 'usucha' },
      { guest: 'fuku', drink: 'usucha', second: 'usucha', after: 3 },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 3 },
      { guest: 'yuki', drink: 'sugar', sweet: 'cake', after: 9 },
      { guest: 'kumo', drink: 'latte', after: 2 },
      { guest: 'nami', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'gen', drink: 'sugar', after: 5 },
      { guest: 'sakura', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'strawberry', sweet: 'dango', after: 4 },
      { guest: 'fuku', drink: 'hojicha', second: 'sugar', after: 5 },
      { guest: 'ohagi', drink: 'sugar', sweet: 'cake', after: 3 },
      { guest: 'tama', prior: 'goya', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'umi', drink: 'iced', after: 3 },
      { guest: 'gen', drink: 'latte', after: 4 },
    ],
    goal: { feat: 'pour', count: 7 },
    goodnight: 'The old sheet lies in the red bag now, right next to the tin.',
  },
  {
    day: 38, stop: 'yame', title: 'Black sesame', tables: 3, needs: 'mill', stations: SESAME, lanterns: true, kitten: 1,
    guests: [
      { guest: 'fuku', drink: 'sesame', second: 'usucha' },
      { guest: 'tsuyu', drink: 'sesame', after: 4 },
      { guest: 'gen', drink: 'usucha', after: 3 },
      { guest: 'kuri', drink: 'sesame', sweet: 'dango', after: 8 },
      { guest: 'goma', drink: 'latte', sweet: 'cake', after: 2 },
      { guest: 'ame', prior: 'kabocha', drink: 'sesame', sweet: 'taiyaki', after: 3 },
      { guest: 'yuzu', drink: 'iced', after: 4 },
      { guest: 'gen', drink: 'sesame', after: 3 },
      { guest: 'fuku', drink: 'sugar', second: 'sesame', after: 6 },
      { guest: 'kasa', drink: 'hojicha', sweet: 'dango', after: 3 },
      { guest: 'shika', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'float', after: 4 },
      { guest: 'tsuyu', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'sesame', after: 3 },
    ],
    goal: { feat: 'sesame', count: 5 },
    goodnight: 'Far across the field, one lamp is still burning.',
  },
  {
    day: 39, stop: 'yame', title: 'The first round', tables: 3, stations: SESAME, lanterns: true, kitten: 2,
    guests: [
      { guest: 'fuku', drink: 'usucha', second: 'sesame' },
      { guest: 'sakura', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'tako', drink: 'sesame', after: 8 },
      { guest: 'umi', drink: 'sugar', sweet: 'taiyaki', after: 2 },
      { guest: 'ohagi', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'suzu', prior: 'yuki', drink: 'latte', after: 3 },
      { guest: 'kumo', drink: 'hojicha', sweet: 'dango', after: 5 },
      { guest: 'fuku', drink: 'sesame', second: 'latte', after: 4 },
      { guest: 'goya', drink: 'usucha', after: 5 },
      { guest: 'shika', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'anko', drink: 'float', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'usucha', after: 3 },
      { guest: 'yuzu', drink: 'sugar', sweet: 'taiyaki', after: 3 },
    ],
    goal: { feat: 'paws', count: 28 },
    goodnight: 'Gen folds his towel. Then he looks over once more.',
  },
  {
    day: 40, stop: 'yame', title: 'Rain, all day', tables: 3, stations: SESAME, lanterns: true, kitten: 1,
    guests: [
      { guest: 'tsuyu', drink: 'usucha' },
      { guest: 'gen', drink: 'usucha', after: 3 },
      { guest: 'fuku', drink: 'hojicha', second: 'hojicha', after: 3 },
      { guest: 'postie', drink: 'sesame', sweet: 'dango', after: 8 },
      { guest: 'goma', drink: 'sugar', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'latte', after: 3 },
      { guest: 'gen', drink: 'hojicha', after: 4 },
      { guest: 'kuri', drink: 'sesame', sweet: 'taiyaki', after: 3 },
      { guest: 'tsuyu', drink: 'sesame', after: 5 },
      { guest: 'ohagi', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'fuku', drink: 'usucha', second: 'sugar', after: 4 },
      { guest: 'mochi', drink: 'hojicha', sweet: 'cake', after: 4 },
      { guest: 'gen', drink: 'sesame', after: 3 },
      { guest: 'shika', drink: 'usucha', after: 3 },
    ],
    goal: { feat: 'silky', count: 8 },
    goodnight: 'Tomorrow is the final. The rain has nothing to say about it.',
  },
  {
    day: 41, stop: 'yame', title: 'A bowl for somebody', tables: 3, stations: SESAME, lanterns: true, kitten: 2,
    guests: [
      { guest: 'fuku', drink: 'sesame', second: 'usucha' },
      { guest: 'fumi', prior: 'umi', drink: 'sugar', sweet: 'dango', after: 3 },
      { guest: 'goya', drink: 'usucha', after: 2 },
      { guest: 'nami', drink: 'sesame', sweet: 'taiyaki', after: 8 },
      { guest: 'sakura', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'float', after: 3 },
      { guest: 'yuki', drink: 'hojicha', sweet: 'dango', after: 3 },
      { guest: 'kumo', drink: 'sesame', after: 5 },
      { guest: 'kasa', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'fuku', drink: 'usucha', second: 'hojicha', after: 5 },
      { guest: 'yuzu', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'anko', drink: 'sesame', after: 3 },
      { guest: 'ohagi', drink: 'sugar', sweet: 'cake', after: 3 },
      { guest: 'shika', drink: 'latte', sweet: 'dango', after: 4 },
      { guest: 'kabocha', drink: 'usucha', after: 3 },
    ],
    goal: { feat: 'paws', count: 30 },
    goodnight: 'Two empty bowls stand side by side, upside down, to dry.',
  },
  {
    day: 42, stop: 'yame', title: 'Out of the shade', tables: 3, stations: SESAME, lanterns: true, kitten: 2,
    guests: [
      { guest: 'gen', drink: 'usucha' },
      { guest: 'fuku', drink: 'usucha', second: 'sesame', after: 3 },
      { guest: 'sakura', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'iced', sweet: 'dango', after: 8 },
      { guest: 'kuri', drink: 'sugar', after: 2 },
      { guest: 'goma', drink: 'sesame', sweet: 'taiyaki', after: 3 },
      { guest: 'gen', drink: 'sesame', after: 5 },
      { guest: 'kai', prior: 'postie', drink: 'float', sweet: 'cake', after: 3 },
      { guest: 'yuki', drink: 'latte', after: 3 },
      { guest: 'fuku', drink: 'hojicha', second: 'usucha', after: 5 },
      { guest: 'tako', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'kumo', drink: 'usucha', after: 3 },
      { guest: 'umi', drink: 'sugar', sweet: 'cake', after: 4 },
      { guest: 'ohagi', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'gen', drink: 'sugar', after: 3 },
    ],
    goal: { feat: 'heart', count: 10 },
    goodnight: 'Somewhere in the north, it is already snowing a little.',
  },
  {
    day: 43, stop: 'hiroshima', title: 'The ferry goes at four', tables: 3, stations: HARBOUR, lanterns: true, kitten: 1,
    guests: [
      { guest: 'minato', drink: 'usucha' },
      { guest: 'nami', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'kasa', drink: 'hojicha', after: 3 },
      { guest: 'umi', drink: 'honey', sweet: 'cake', after: 8 },
      { guest: 'postie', drink: 'float', after: 3 },
      { guest: 'sakura', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'kuri', drink: 'sesame', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'honey', after: 2 },
      { guest: 'minato', drink: 'sesame', after: 5 },
      { guest: 'goya', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'fuku', drink: 'usucha', second: 'honey', after: 4 },
      { guest: 'ohagi', drink: 'iced', sweet: 'cake', after: 3 },
      { guest: 'yuki', drink: 'honey', sweet: 'taiyaki', after: 3 },
    ],
    goal: { feat: 'heart', count: 8 },
    goodnight: 'Across the water, one small light goes on. Then it goes off again.',
  },
  {
    day: 44, stop: 'hiroshima', title: 'Sour faces', tables: 3, needs: 'lemons', stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'minato', drink: 'lemon' },
      { guest: 'yuzu', drink: 'lemon', after: 4 },
      { guest: 'kumo', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'nori', prior: 'anko', drink: 'lemon', sweet: 'dango', after: 8 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'shika', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'tako', drink: 'lemon', sweet: 'taiyaki', after: 3 },
      { guest: 'minato', drink: 'honey', after: 4 },
      { guest: 'ohagi', drink: 'lemon', sweet: 'cake', after: 3 },
      { guest: 'postie', drink: 'float', after: 3 },
      { guest: 'fuku', drink: 'lemon', second: 'usucha', after: 5 },
      { guest: 'maru', prior: 'mochi', drink: 'latte', after: 3 },
      { guest: 'kabocha', drink: 'lemon', sweet: 'dango', after: 3 },
      { guest: 'goya', drink: 'usucha', after: 4 },
    ],
    goal: { feat: 'lemon', count: 5 },
    goodnight: 'Hana makes the face once more, in the little mirror. Just to look at it.',
  },
  {
    day: 45, stop: 'miyajima', title: 'The gate in the sea', tables: 3, stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kaede', drink: 'usucha', sweet: 'maplecake' },
      { guest: 'shika', drink: 'lemon', sweet: 'dango', after: 3 },
      { guest: 'minato', drink: 'lemon', after: 4 },
      { guest: 'umi', drink: 'iced', sweet: 'maplecake', after: 8 },
      { guest: 'mikan', prior: 'sakura', drink: 'usucha', sweet: 'maplecake', after: 3 },
      { guest: 'kuri', drink: 'lemon', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'honey', sweet: 'dango', after: 2 },
      { guest: 'kaede', drink: 'honey', sweet: 'maplecake', after: 5 },
      { guest: 'kumo', drink: 'sesame', after: 3 },
      { guest: 'yuki', drink: 'lemon', sweet: 'maplecake', after: 3 },
      { guest: 'minato', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'kasa', drink: 'latte', after: 3 },
      { guest: 'nami', drink: 'float', sweet: 'taiyaki', after: 3 },
      { guest: 'kaede', drink: 'lemon', after: 5 },
    ],
    goal: { feat: 'heart', count: 9 },
    goodnight: 'The pier is very clean today. It is clean every day.',
  },
  {
    day: 46, stop: 'miyajima', title: 'Somebody’s wishes', tables: 3, stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'shika', drink: 'usucha' },
      { guest: 'kaede', drink: 'sesame', after: 3 },
      { guest: 'goya', drink: 'usucha', sweet: 'maplecake', after: 3 },
      { guest: 'ohagi', drink: 'honey', sweet: 'dango', after: 8 },
      { guest: 'minato', drink: 'lemon', after: 3 },
      { guest: 'anko', drink: 'float', sweet: 'taiyaki', after: 3 },
      { guest: 'yuzu', drink: 'lemon', after: 3 },
      { guest: 'kabocha', drink: 'latte', sweet: 'maplecake', after: 4 },
      { guest: 'kaede', drink: 'lemon', sweet: 'maplecake', after: 4 },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'usucha', sweet: 'maplecake', after: 3 },
      { guest: 'fuku', drink: 'honey', second: 'lemon', after: 4 },
      { guest: 'postie', drink: 'lemon', after: 3 },
      { guest: 'minato', drink: 'sesame', sweet: 'dango', after: 4 },
    ],
    goal: { feat: 'silky', count: 9 },
    goodnight: 'Eleven small sounds of wood, whenever the wind comes in.',
  },
  {
    day: 47, stop: 'miyajima', title: 'Mrrp', tables: 3, stations: LEMON, lanterns: true, kitten: 2,
    guests: [
      { guest: 'minato', drink: 'honeylemon' },
      { guest: 'kaede', drink: 'honeylemon', after: 3 },
      { guest: 'nami', drink: 'iced', sweet: 'dango', after: 4 },
      { guest: 'umi', drink: 'honeylemon', sweet: 'maplecake', after: 8 },
      { guest: 'momo', prior: 'kasa', drink: 'usucha', sweet: 'maplecake', after: 3 },
      { guest: 'kuri', drink: 'lemon', sweet: 'taiyaki', after: 3 },
      { guest: 'goma', drink: 'honey', after: 2 },
      { guest: 'shika', drink: 'latte', after: 4 },
      { guest: 'minato', drink: 'lemon', sweet: 'dango', after: 4 },
      { guest: 'kaede', drink: 'honeylemon', after: 3 },
      { guest: 'yuki', drink: 'honey', sweet: 'maplecake', after: 4 },
      { guest: 'ohagi', drink: 'lemon', sweet: 'dango', after: 3 },
      { guest: 'rin', prior: 'kumo', drink: 'usucha', after: 3 },
      { guest: 'kiri', prior: 'sakura', drink: 'honeylemon', sweet: 'maplecake', after: 3 },
    ],
    goal: { feat: 'lemon', count: 6 },
    goodnight: 'Where the water was, there are only footprints now. They all stop halfway.',
  },
  {
    day: 48, stop: 'miyajima', title: 'Five minutes past four', tables: 3, needs: 'pon', stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'tsuyu', drink: 'usucha', sweet: 'maplecake' },
      { guest: 'kaede', drink: 'honeylemon', after: 3 },
      { guest: 'tama', prior: 'goya', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'kabocha', drink: 'honey', sweet: 'maplecake', after: 8 },
      { guest: 'postie', drink: 'lemon', after: 3 },
      { guest: 'mochi', drink: 'latte', sweet: 'taiyaki', after: 3 },
      { guest: 'kaede', drink: 'usucha', sweet: 'maplecake', after: 4 },
      { guest: 'tsuyu', drink: 'lemon', after: 4 },
      { guest: 'yuzu', drink: 'honeylemon', sweet: 'maplecake', after: 3 },
      { guest: 'anko', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'kumo', drink: 'honey', after: 3 },
      { guest: 'kaede', drink: 'lemon', after: 5 },
      { guest: 'shika', drink: 'honeylemon', after: 3 },
      { guest: 'fuku', drink: 'usucha', second: 'honeylemon', after: 4 },
    ],
    goal: { feat: 'silky', count: 10 },
    goodnight: 'Two lanterns, side by side, all the way up the beach.',
  },
  {
    day: 49, stop: 'miyajima', title: 'One lemon, two paws', tables: 3, stations: LEMON, lanterns: true, kitten: 2,
    guests: [
      { guest: 'minato', drink: 'honeylemon' },
      { guest: 'kaede', drink: 'honeylemon', after: 2 },
      { guest: 'shika', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'nami', drink: 'iced', sweet: 'taiyaki', after: 8 },
      { guest: 'umi', drink: 'lemon', sweet: 'maplecake', after: 3 },
      { guest: 'tako', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'sakura', drink: 'honeylemon', after: 3 },
      { guest: 'kuri', drink: 'lemon', after: 3 },
      { guest: 'goma', drink: 'honey', sweet: 'taiyaki', after: 2 },
      { guest: 'minato', drink: 'usucha', sweet: 'maplecake', after: 5 },
      { guest: 'kaede', drink: 'usucha', sweet: 'maplecake', after: 2 },
      { guest: 'ohagi', drink: 'honeylemon', sweet: 'maplecake', after: 4 },
      { guest: 'goya', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'yuki', drink: 'honey', after: 3 },
      { guest: 'postie', drink: 'honeylemon', after: 3 },
    ],
    goal: { feat: 'heart', count: 11 },
    goodnight: 'It smells of snow, very far away.',
  },
  {
    day: 50, stop: 'nagano', title: 'The last house', tables: 3, stations: SNOWY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yone', drink: 'usucha' },
      { guest: 'gen', drink: 'usucha', after: 4 },
      { guest: 'yuki', drink: 'honeylemon', sweet: 'cake', after: 4 },
      { guest: 'kumo', drink: 'latte', after: 8 },
      { guest: 'yone', drink: 'hojicha', sweet: 'dango', after: 4 },
      { guest: 'shio', prior: 'kasa', drink: 'usucha', after: 3 },
      { guest: 'postie', drink: 'sesame', after: 3 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 4 },
      { guest: 'yone', drink: 'honey', after: 5 },
      { guest: 'goya', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'kinako', prior: 'ohagi', drink: 'honeylemon', sweet: 'taiyaki', after: 3 },
      { guest: 'anko', drink: 'hojicha', sweet: 'dango', after: 3 },
      { guest: 'gen', drink: 'usucha', after: 4 },
      { guest: 'yuki', drink: 'honey', after: 3 },
    ],
    goal: { feat: 'heart', count: 8 },
    goodnight: 'One small light goes down the hill, and up again. It must be Yone, taking her walk.',
  },
  {
    day: 51, stop: 'nagano', title: 'Ten pairs of slippers', tables: 3, stations: SNOWY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'haru', drink: 'latte', sweet: 'pie' },
      { guest: 'natsu', drink: 'usucha', sweet: 'pie', after: 2 },
      { guest: 'yone', drink: 'usucha', after: 5 },
      { guest: 'gen', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'kabocha', drink: 'honey', sweet: 'pie', after: 8 },
      { guest: 'haru', drink: 'hojicha', sweet: 'dango', after: 5 },
      { guest: 'natsu', drink: 'honeylemon', after: 2 },
      { guest: 'aoi', prior: 'tako', drink: 'iced', sweet: 'taiyaki', after: 4 },
      { guest: 'kuri', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'honey', after: 2 },
      { guest: 'yone', drink: 'honeylemon', after: 5 },
      { guest: 'sakura', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'fuku', drink: 'usucha', second: 'honey', after: 4 },
      { guest: 'botan', prior: 'yuki', drink: 'hojicha', after: 3 },
    ],
    goal: { feat: 'silky', count: 9 },
    goodnight: 'Two pairs of slippers are wet. Gen looks at them for a long time.',
  },
  {
    day: 52, stop: 'nagano', title: 'Chestnuts', tables: 3, needs: 'chestnuts', stations: CHESTNUT, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yone', drink: 'chestnut' },
      { guest: 'haru', drink: 'chestnut', after: 5 },
      { guest: 'natsu', drink: 'usucha', after: 2 },
      { guest: 'gen', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'anko', drink: 'chestnut', sweet: 'pie', after: 8 },
      { guest: 'kumo', drink: 'latte', after: 4 },
      { guest: 'ohagi', drink: 'chestnut', sweet: 'taiyaki', after: 3 },
      { guest: 'umi', drink: 'honeylemon', after: 4 },
      { guest: 'haru', drink: 'latte', sweet: 'pie', after: 5 },
      { guest: 'natsu', drink: 'chestnut', after: 2 },
      { guest: 'yone', drink: 'hojicha', sweet: 'pie', after: 5 },
      { guest: 'goya', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'chestnut', after: 3 },
      { guest: 'mochi', drink: 'honey', sweet: 'taiyaki', after: 4 },
    ],
    goal: { feat: 'chestnut', count: 5 },
    goodnight: 'The basket is empty. In the wood, somebody small has found the last chestnut.',
  },
  {
    day: 53, stop: 'nagano', title: 'Ears like ice', tables: 3, stations: CHESTNUT, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yuki', drink: 'chestnut' },
      { guest: 'yone', drink: 'usucha', after: 4 },
      { guest: 'natsu', drink: 'honeylemon', sweet: 'pie', after: 5 },
      { guest: 'haru', drink: 'chestnut', after: 2 },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 8 },
      { guest: 'postie', drink: 'hojicha', after: 4 },
      { guest: 'hoshi', prior: 'nami', drink: 'chestnut', sweet: 'pie', after: 3 },
      { guest: 'gen', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'yone', drink: 'chestnut', after: 5 },
      { guest: 'ame', prior: 'kabocha', drink: 'honey', sweet: 'taiyaki', after: 3 },
      { guest: 'haru', drink: 'chestnut', after: 5 },
      { guest: 'natsu', drink: 'latte', sweet: 'dango', after: 2 },
      { guest: 'sakura', drink: 'usucha', after: 4 },
      { guest: 'minato', drink: 'honeylemon', sweet: 'pie', after: 3 },
    ],
    goal: { feat: 'heart', count: 9 },
    goodnight: 'Little round holes in the snow, all along the foot bath. Somebody had cold paws.',
  },
  {
    day: 54, stop: 'nagano', title: 'It is boring', tables: 3, stations: CHESTNUT, lanterns: true, kitten: 1,
    guests: [
      { guest: 'haru', drink: 'chestnut' },
      { guest: 'natsu', drink: 'usucha', sweet: 'pie', after: 2 },
      { guest: 'yone', drink: 'hojicha', after: 5 },
      { guest: 'gen', drink: 'usucha', sweet: 'pie', after: 5 },
      { guest: 'yuki', drink: 'chestnut', sweet: 'pie', after: 8 },
      { guest: 'kumo', drink: 'honeylemon', after: 4 },
      { guest: 'haru', drink: 'latte', sweet: 'dango', after: 5 },
      { guest: 'natsu', drink: 'chestnut', after: 2 },
      { guest: 'kuri', drink: 'sesame', sweet: 'taiyaki', after: 4 },
      { guest: 'goma', drink: 'chestnut', after: 2 },
      { guest: 'yone', drink: 'usucha', sweet: 'pie', after: 5 },
      { guest: 'ohagi', drink: 'honey', sweet: 'pie', after: 4 },
      { guest: 'fuku', drink: 'chestnut', second: 'usucha', after: 4 },
    ],
    goal: { feat: 'silky', count: 10 },
    goodnight: 'The snow has never seen Gen run before.',
  },
  {
    day: 55, stop: 'nagano', title: 'Who lights my lantern?', tables: 3, needs: 'lamps', stations: CHESTNUT, lanterns: true, kitten: 1,
    guests: [
      { guest: 'yone', drink: 'usucha' },
      { guest: 'gen', drink: 'chestnut', sweet: 'pie', after: 4 },
      { guest: 'haru', drink: 'honeylemon', after: 5 },
      { guest: 'natsu', drink: 'usucha', after: 2 },
      { guest: 'kaede', drink: 'usucha', sweet: 'dango', after: 8 },
      { guest: 'minato', drink: 'honeylemon', after: 3 },
      { guest: 'yuki', drink: 'chestnut', sweet: 'pie', after: 4 },
      { guest: 'shika', drink: 'latte', after: 4 },
      { guest: 'haru', drink: 'honey', sweet: 'taiyaki', after: 5 },
      { guest: 'natsu', drink: 'hojicha', after: 2 },
      { guest: 'yone', drink: 'chestnut', after: 5 },
      { guest: 'tako', drink: 'sesame', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'chestnut', after: 3 },
      { guest: 'goya', drink: 'chestnut', sweet: 'pie', after: 4 },
      { guest: 'kasa', drink: 'chestnut', sweet: 'pie', after: 3 },
    ],
    goal: { feat: 'chestnut', count: 6 },
    goodnight: 'So many cups to wash! Haru and Natsu ask if they may help tomorrow.',
  },
  {
    day: 56, stop: 'nagano', title: 'Wet slippers', tables: 3, needs: 'couple', stations: CHESTNUT, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yone', drink: 'chestnut' },
      { guest: 'postie', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'gen', drink: 'chestnut', sweet: 'dango', after: 3 },
      { guest: 'nami', drink: 'chestnut', after: 4 },
      { guest: 'kuri', drink: 'honeylemon', sweet: 'pie', after: 8 },
      { guest: 'goma', drink: 'chestnut', after: 2 },
      { guest: 'anko', drink: 'hojicha', sweet: 'taiyaki', after: 3 },
      { guest: 'yone', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'umi', drink: 'chestnut', sweet: 'pie', after: 3 },
      { guest: 'fuku', drink: 'usucha', second: 'chestnut', after: 4 },
      { guest: 'kumo', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'gen', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'ohagi', drink: 'chestnut', after: 3 },
      { guest: 'yuki', drink: 'honeylemon', sweet: 'taiyaki', after: 4 },
      { guest: 'shika', drink: 'usucha', after: 3 },
      { guest: 'mochi', drink: 'chestnut', sweet: 'pie', after: 3 },
    ],
    goal: { feat: 'heart', count: 12 },
    goodnight: 'It smells of candle wax. Up in the north, something very big gets ready.',
  },
  {
    day: 57, stop: 'aomori', title: 'Apples', tables: 3, stations: APPLES, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yama', drink: 'usucha', sweet: 'pie' },
      { guest: 'ringo', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'kasa', drink: 'latte', sweet: 'dango', after: 4 },
      { guest: 'yama', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'anko', drink: 'lemon', sweet: 'taiyaki', after: 3 },
      { guest: 'ringo', drink: 'float', sweet: 'dango', after: 4 },
      { guest: 'gen', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'maru', prior: 'mochi', drink: 'iced', sweet: 'pie', after: 3 },
      { guest: 'yama', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'koi', prior: 'yuzu', drink: 'honeylemon', after: 3 },
      { guest: 'ringo', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'kaede', drink: 'lemon', sweet: 'pie', after: 4 },
      { guest: 'sora', prior: 'kabocha', drink: 'latte', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'special', count: 4 },
    goodnight: 'Yama leaves a little room beside his lantern.',
  },
  {
    day: 58, stop: 'aomori', title: 'In one go', tables: 3, stations: APPLES, lanterns: true, kitten: 1,
    guests: [
      { guest: 'ringo', drink: 'latte', sweet: 'pie' },
      { guest: 'kaede', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'yama', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'yuki', drink: 'honey', sweet: 'pie', after: 4 },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'ringo', drink: 'iced', sweet: 'pie', after: 3 },
      { guest: 'nami', drink: 'float', after: 4 },
      { guest: 'yama', drink: 'usucha', sweet: 'pie', after: 3 },
      { guest: 'goya', drink: 'lemon', sweet: 'taiyaki', after: 3 },
      { guest: 'umi', drink: 'lemon', sweet: 'pie', after: 4 },
      { guest: 'kasa', drink: 'honeylemon', after: 3 },
      { guest: 'ringo', drink: 'latte', sweet: 'taiyaki', after: 3 },
      { guest: 'yama', drink: 'usucha', sweet: 'pie', after: 4 },
      { guest: 'kaede', drink: 'honey', after: 3 },
      { guest: 'sakura', drink: 'iced', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'peel', count: 2 },
    goodnight: 'Grandma saves a long curl of peel for the kitten.',
  },
  {
    day: 59, stop: 'aomori', title: 'Paper day', tables: 3, secondRound: true, stations: APPLES, lanterns: true, kitten: 2,
    guests: [
      { guest: 'yama', drink: 'usucha', sweet: 'pie' },
      { guest: 'ringo', drink: 'iced', sweet: 'pie', after: 3 },
      { guest: 'mochi', drink: 'honey', after: 3 },
      { guest: 'yuki', drink: 'lemon', sweet: 'pie', after: 4 },
      { guest: 'yama', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'ringo', drink: 'float', sweet: 'taiyaki', after: 3 },
      { guest: 'kasa', drink: 'latte', after: 4 },
      { guest: 'postie', drink: 'usucha', sweet: 'pie', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'dango', after: 4 },
      { guest: 'yuzu', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'yama', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'ringo', drink: 'usucha', sweet: 'dango', after: 4 },
      { guest: 'kasa', drink: 'iced', sweet: 'pie', after: 3 },
    ],
    goal: { feat: 'heart', count: 9 },
    goodnight: 'A little paste still holds two paws together.',
  },
  {
    day: 60, stop: 'aomori', title: 'Something honest', tables: 3, stations: PAPER, lanterns: true, kitten: 1,
    guests: [
      { guest: 'ohagi', drink: 'chestnut', draw: 'dots' },
      { guest: 'yama', drink: 'usucha', sweet: 'pie', after: 3 },
      { guest: 'ringo', drink: 'chestnut', draw: 'stripes', sweet: 'pie', after: 3 },
      { guest: 'kiri', prior: 'sakura', drink: 'chestnut', draw: 'ring', after: 4 },
      { guest: 'kasa', drink: 'lemon', sweet: 'pie', after: 3 },
      { guest: 'gen', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'yama', drink: 'honey', sweet: 'pie', after: 4 },
      { guest: 'ringo', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'tora', prior: 'mochi', drink: 'honey', sweet: 'pie', after: 4 },
      { guest: 'nami', drink: 'chestnut', draw: 'dots', sweet: 'taiyaki', after: 3 },
      { guest: 'yuzu', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'yama', drink: 'latte', sweet: 'pie', after: 4 },
      { guest: 'ringo', drink: 'latte', sweet: 'pie', after: 3 },
      { guest: 'postie', drink: 'honeylemon', after: 3 },
    ],
    goal: { feat: 'drawing', count: 4 },
    goodnight: 'Chasen counts the wheels again. Four.',
  },
  {
    day: 61, stop: 'aomori', title: 'It walks!', tables: 3, needs: 'bigLight', rushes: 2, stations: PAPER, lanterns: true, kitten: 2,
    guests: [
      { guest: 'ringo', drink: 'latte', sweet: 'pie' },
      { guest: 'yama', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'kasa', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'yuzu', drink: 'iced', sweet: 'pie', after: 3 },
      { guest: 'tako', drink: 'latte', after: 3 },
      { guest: 'ringo', drink: 'usucha', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'lemon', sweet: 'pie', after: 3 },
      { guest: 'yama', drink: 'usucha', sweet: 'pie', after: 3 },
      { guest: 'goya', drink: 'chestnut', draw: 'ring', sweet: 'pie', after: 3 },
      { guest: 'sakura', drink: 'iced', after: 3 },
      { guest: 'nami', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'ringo', drink: 'honey', sweet: 'taiyaki', after: 3 },
      { guest: 'yama', drink: 'honey', sweet: 'pie', after: 3 },
      { guest: 'gen', drink: 'honeylemon', after: 3 },
      { guest: 'kasa', drink: 'usucha', after: 3 },
    ],
    goal: { feat: 'flow', count: 8 },
    goodnight: 'All the way home, the street is calling her name.',
  },
  {
    day: 62, stop: 'sendai', title: 'Paper streets', tables: 3, needs: 'branch', stations: SENDAI, lanterns: true, kitten: 1,
    guests: [
      { guest: 'sasa', drink: 'usucha', sweet: 'zunda' },
      { guest: 'shio', prior: 'kasa', drink: 'ube', sweet: 'dango', after: 3 },
      { guest: 'postie', drink: 'iced', after: 3 },
      { guest: 'yuki', drink: 'chestnut', draw: 'ring', sweet: 'zunda', after: 4 },
      { guest: 'sasa', drink: 'strawberry', after: 3 },
      { guest: 'ringo', drink: 'latte', sweet: 'zunda', after: 3 },
      { guest: 'nami', drink: 'chestnut', draw: 'stripes', after: 4 },
      { guest: 'mochi', drink: 'iced', after: 3 },
      { guest: 'yama', drink: 'latte', after: 3 },
      { guest: 'ume', prior: 'yuzu', drink: 'strawberry', sweet: 'zunda', after: 4 },
      { guest: 'sasa', drink: 'ube', after: 3 },
      { guest: 'anko', drink: 'strawberry', sweet: 'taiyaki', after: 3 },
      { guest: 'gen', drink: 'chestnut', draw: 'dots', after: 4 },
      { guest: 'kabocha', drink: 'latte', after: 3 },
      { guest: 'sasa', drink: 'usucha', sweet: 'zunda', after: 3 },
      { guest: 'tako', drink: 'iced', sweet: 'dango', after: 4 },
    ],
    goal: { feat: 'heart', count: 10 },
    goodnight: 'One strip stays blank. It has all it wished for.',
  },
  {
    day: 63, stop: 'sendai', title: 'Two stars', tables: 3, stations: SENDAI, lanterns: true, kitten: 2,
    guests: [
      { guest: 'sasa', drink: 'chestnut', draw: 'ring' },
      { guest: 'kasa', drink: 'usucha', sweet: 'zunda', after: 3 },
      { guest: 'botan', prior: 'yuki', drink: 'iced', sweet: 'zunda', after: 3 },
      { guest: 'yuzu', drink: 'ube', after: 3 },
      { guest: 'sasa', drink: 'latte', after: 3 },
      { guest: 'ringo', drink: 'strawberry', sweet: 'dango', after: 3 },
      { guest: 'yama', drink: 'usucha', sweet: 'zunda', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'kuri', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'goma', drink: 'iced', sweet: 'zunda', after: 2 },
      { guest: 'sasa', drink: 'ube', after: 3 },
      { guest: 'gen', drink: 'latte', after: 3 },
      { guest: 'postie', drink: 'strawberry', sweet: 'taiyaki', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'sasa', drink: 'usucha', sweet: 'zunda', after: 3 },
      { guest: 'mochi', drink: 'usucha', sweet: 'zunda', after: 3 },
    ],
    goal: { feat: 'pair', count: 4 },
    goodnight: 'Three faces shine on the road to Uji.',
  },
  {
    day: 64, stop: 'uji', title: 'Two leaves and a bud', tables: 3, stations: UJI, lanterns: true, kitten: 1,
    guests: [
      { guest: 'chiyo', drink: 'spring', sweet: 'teadumpling' },
      { guest: 'kasa', drink: 'spring', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'teadumpling', after: 3 },
      { guest: 'yuzu', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'postie', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'yuki', drink: 'iced', sweet: 'teadumpling', after: 3 },
      { guest: 'gen', drink: 'spring', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'kabocha', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'yone', drink: 'honey', sweet: 'teadumpling', after: 3 },
      { guest: 'ohagi', drink: 'spring', after: 3 },
    ],
    goal: { feat: 'spring', count: 4 },
    goodnight: 'One more night to count.',
  },
  {
    day: 65, stop: 'uji', title: 'The third basket', tables: 3, stations: UJI, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kasa', drink: 'usucha' },
      { guest: 'mugi', drink: 'usucha', after: 3 },
      { guest: 'chiyo', drink: 'usucha', sweet: 'teadumpling', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'postie', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'gen', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'koi', prior: 'yuzu', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'nami', drink: 'honey', after: 3 },
      { guest: 'nori', prior: 'anko', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'tako', drink: 'latte', sweet: 'taiyaki', after: 3 },
      { guest: 'yuki', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'kabocha', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'teadumpling', after: 3 },
    ],
    goal: { feat: 'pair', count: 4 },
    goodnight: 'A little red sign among the leaves.',
  },
  {
    day: 66, stop: 'uji', title: 'The eighty-eighth night', tables: 3, stations: UJI, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kasa', drink: 'spring' },
      { guest: 'mugi', drink: 'spring', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'yuzu', drink: 'spring', after: 3 },
      { guest: 'gen', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'kai', prior: 'postie', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'ame', prior: 'kabocha', drink: 'spring', after: 3 },
      { guest: 'anko', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'yone', drink: 'honey', after: 3 },
      { guest: 'ohagi', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'yuki', drink: 'spring', sweet: 'teadumpling', after: 3 },
      { guest: 'chiyo', drink: 'spring', after: 3 },
    ],
    goal: { feat: 'spring', count: 8 },
    goodnight: 'Two leaves, one bud, enough for two.',
  },
  {
    day: 67, stop: 'hilltop', title: 'Over the hill', tables: 3, stations: UJI, lanterns: true, kitten: 1,
    guests: [
      { guest: 'postie', drink: 'latte' },
      { guest: 'kasa', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'kuri', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'honey', after: 3 },
      { guest: 'yuzu', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'anko', drink: 'iced', sweet: 'cake', after: 3 },
      { guest: 'ohagi', drink: 'iced', after: 3 },
      { guest: 'kabocha', drink: 'spring', after: 3 },
      { guest: 'kasa', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'kuri', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'goma', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'postie', drink: 'latte', sweet: 'taiyaki', after: 3 },
      { guest: 'mochi', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'anko', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'ohagi', drink: 'spring', after: 3 },
    ],
    goal: { feat: 'heart', count: 10 },
    goodnight: 'The road home smells of rain.',
  },
  {
    day: 68, stop: 'teahouse', board: true, title: 'The porch', tables: 3, needs: 'board', stations: PORCH, lanterns: true, kitten: 1,
    guests: [
      { guest: 'tsuyu', drink: 'spring' },
      { guest: 'kasa', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'kabocha', drink: 'spring', after: 3 },
      { guest: 'fumi', prior: 'umi', drink: 'honeylemon', sweet: 'dango', after: 3 },
      { guest: 'goya', drink: 'honey', after: 3 },
      { guest: 'gen', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'anko', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'minato', drink: 'lemon', after: 3 },
      { guest: 'yone', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'ohagi', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'postie', drink: 'spring', sweet: 'taiyaki', after: 3 },
      { guest: 'yuki', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'lemon', after: 3 },
      { guest: 'kasa', drink: 'hojicha', after: 3 },
    ],
    goal: { feat: 'heart', count: 10 },
    goodnight: 'Two wet paws under one shawl.',
  },
  {
    day: 69, stop: 'teahouse', board: true, title: 'Everybody', tables: 3, rushes: 3, stations: GATE, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kumo', drink: 'latte' },
      { guest: 'yuki', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'usucha', after: 3 },
      { guest: 'mikan', prior: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'postie', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'tako', drink: 'strawberry', after: 3 },
      { guest: 'umi', drink: 'latte', after: 3 },
      { guest: 'goya', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'fuku', drink: 'spring', second: 'latte', after: 3 },
      { guest: 'gen', drink: 'honey', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'minato', drink: 'honey', sweet: 'taiyaki', after: 3 },
      { guest: 'yone', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'yama', drink: 'latte', after: 3 },
      { guest: 'ringo', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'sasa', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'pair', count: 5 },
    goodnight: 'There is sawdust on every tail.',
  },
  {
    day: 70, stop: 'teahouse', board: true, finale: true, title: 'Every day at four', tables: 3, stations: PORCH, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kasa', drink: 'spring' },
      { guest: 'mugi', drink: 'spring', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'kuri', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'shika', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'spring', after: 3 },
      { guest: 'umi', drink: 'lemon', after: 3 },
      { guest: 'goya', drink: 'honeylemon', sweet: 'taiyaki', after: 3 },
      { guest: 'fuku', drink: 'spring', second: 'usucha', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'yone', drink: 'hojicha', sweet: 'cake', after: 3 },
      { guest: 'sasa', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'postie', drink: 'spring', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'silky', count: 3 },
    goodnight: 'Come again tomorrow, dear. At four.',
  },
  {
    day: 71, stop: 'quay', title: 'Return address', tables: 3, stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'minato', drink: 'lemon' },
      { guest: 'kasa', drink: 'usucha', after: 3 },
      { guest: 'yuki', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'umi', drink: 'honeylemon', sweet: 'dango', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'tama', prior: 'goya', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'fuku', drink: 'lemon', second: 'latte', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'kaede', drink: 'lemon', sweet: 'cake', after: 3 },
      { guest: 'rin', prior: 'kumo', drink: 'float', after: 3 },
      { guest: 'kabocha', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'tako', drink: 'lemon', after: 3 },
      { guest: 'koi', prior: 'yuzu', drink: 'honey', after: 3 },
      { guest: 'shika', drink: 'honeylemon', sweet: 'dango', after: 3 },
    ],
    goal: { feat: 'lemon', count: 5 },
    goodnight: 'Somebody has forgotten to write the name.',
  },
  {
    day: 72, stop: 'quay', title: 'Salt on the flap', tables: 3, stations: SNOWY, lanterns: true, kitten: 1,
    guests: [
      { guest: 'tsuyu', drink: 'hojicha' },
      { guest: 'suzu', prior: 'yuki', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'lemon', after: 3 },
      { guest: 'minato', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'kaede', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'kuri', drink: 'honeylemon', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'honeylemon', sweet: 'dango', after: 3 },
      { guest: 'umi', drink: 'iced', after: 3 },
      { guest: 'nami', drink: 'hojicha', after: 3 },
      { guest: 'yuzu', drink: 'lemon', after: 3 },
      { guest: 'fuku', drink: 'sesame', second: 'latte', after: 3 },
      { guest: 'kinako', prior: 'ohagi', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'goya', drink: 'honey', after: 3 },
      { guest: 'tako', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'yone', drink: 'hojicha', after: 3 },
    ],
    goal: { feat: 'heart', count: 8 },
    goodnight: 'A letter dries between two tea towels.',
  },
  {
    day: 73, stop: 'quay', title: 'The second ferry', tables: 3, stations: LEMON, lanterns: true, kitten: 1,
    guests: [
      { guest: 'minato', drink: 'lemon' },
      { guest: 'shio', prior: 'kasa', drink: 'lemon', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'yuki', drink: 'latte', after: 3 },
      { guest: 'aoi', prior: 'tako', drink: 'latte', after: 3 },
      { guest: 'shika', drink: 'float', after: 3 },
      { guest: 'goya', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'umi', drink: 'sesame', sweet: 'taiyaki', after: 3 },
      { guest: 'fuku', drink: 'honey', second: 'lemon', after: 3 },
      { guest: 'yuzu', drink: 'iced', after: 3 },
      { guest: 'mochi', drink: 'iced', after: 3 },
      { guest: 'anko', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'kaede', drink: 'lemon', after: 3 },
      { guest: 'sakura', drink: 'lemon', sweet: 'cake', after: 3 },
      { guest: 'kabocha', drink: 'float', after: 3 },
      { guest: 'kumo', drink: 'float', after: 3 },
    ],
    goal: { feat: 'pair', count: 4 },
    goodnight: 'Nobody has missed the boat.',
  },
  {
    day: 74, stop: 'quay', title: 'A round mark', tables: 3, stations: CHESTNUT, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kaede', drink: 'chestnut', draw: 'dots' },
      { guest: 'gen', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'kasa', drink: 'usucha', sweet: 'cake', after: 3 },
      { guest: 'minato', drink: 'lemon', after: 3 },
      { guest: 'fuku', drink: 'honey', second: 'latte', after: 3 },
      { guest: 'yuzu', drink: 'sesame', sweet: 'cake', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'anko', drink: 'latte', sweet: 'dango', after: 3 },
      { guest: 'umi', drink: 'honeylemon', sweet: 'cake', after: 3 },
      { guest: 'goya', drink: 'hojicha', after: 3 },
      { guest: 'yuki', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'kumo', drink: 'lemon', after: 3 },
      { guest: 'tako', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'kabocha', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'yone', drink: 'chestnut', draw: 'stripes', after: 3 },
    ],
    goal: { feat: 'drawing', count: 4 },
    goodnight: 'There is a paw print on the envelope.',
  },
  {
    day: 75, stop: 'yard', board: true, title: 'The spare stool', tables: 3, stations: GATE, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kumo', drink: 'latte' },
      { guest: 'kasa', drink: 'spring', after: 3 },
      { guest: 'mugi', drink: 'spring', after: 3 },
      { guest: 'kuri', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'sakura', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'hoshi', prior: 'nami', drink: 'iced', sweet: 'cake', after: 3 },
      { guest: 'umi', drink: 'strawberry', sweet: 'cake', after: 3 },
      { guest: 'goya', drink: 'latte', after: 3 },
      { guest: 'shika', drink: 'iced', sweet: 'taiyaki', after: 3 },
      { guest: 'yama', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'tako', drink: 'strawberry', after: 3 },
      { guest: 'maru', prior: 'mochi', drink: 'latte', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'heart', count: 8 },
    goodnight: 'One stool is still in the sun.',
  },
  {
    day: 76, stop: 'yard', board: true, title: 'Three knocks', tables: 3, stations: PORCH, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kasa', drink: 'spring' },
      { guest: 'mugi', drink: 'spring', after: 3 },
      { guest: 'gen', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'yuki', drink: 'hojicha', sweet: 'cake', after: 3 },
      { guest: 'yuzu', drink: 'hojicha', after: 3 },
      { guest: 'shika', drink: 'latte', after: 3 },
      { guest: 'tako', drink: 'latte', after: 3 },
      { guest: 'yama', drink: 'honey', sweet: 'cake', after: 3 },
      { guest: 'umi', drink: 'lemon', after: 3 },
      { guest: 'goya', drink: 'lemon', after: 3 },
      { guest: 'fuku', drink: 'honey', second: 'usucha', after: 3 },
      { guest: 'yone', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'dango', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'anko', drink: 'latte', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'pair', count: 4 },
    goodnight: 'Somebody is learning the route.',
  },
  {
    day: 77, stop: 'yard', board: true, title: 'A light for each', tables: 3, rushes: 3, stations: GATE, lanterns: true, kitten: 1,
    guests: [
      { guest: 'kumo', drink: 'latte' },
      { guest: 'botan', prior: 'yuki', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'kasa', drink: 'usucha', after: 3 },
      { guest: 'kiri', prior: 'sakura', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'tako', drink: 'strawberry', after: 3 },
      { guest: 'umi', drink: 'latte', after: 3 },
      { guest: 'goya', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'nami', drink: 'iced', after: 3 },
      { guest: 'fuku', drink: 'spring', second: 'latte', after: 3 },
      { guest: 'gen', drink: 'honey', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'minato', drink: 'honey', sweet: 'taiyaki', after: 3 },
      { guest: 'yone', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'yama', drink: 'latte', after: 3 },
      { guest: 'ringo', drink: 'iced', sweet: 'dango', after: 3 },
      { guest: 'sasa', drink: 'chestnut', draw: 'stripes', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'heart', count: 10 },
    goodnight: 'A little light reaches the gate.',
  },
  {
    day: 78, stop: 'yard', board: true, title: 'Off duty', tables: 3, stations: PORCH, lanterns: true, kitten: 1,
    guests: [
      { guest: 'postie', drink: 'usucha' },
      { guest: 'kasa', drink: 'spring', after: 3 },
      { guest: 'mugi', drink: 'spring', after: 3 },
      { guest: 'kuri', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'goma', drink: 'honey', sweet: 'dango', after: 3 },
      { guest: 'fuku', drink: 'lemon', second: 'latte', after: 3 },
      { guest: 'kaede', drink: 'chestnut', draw: 'ring', after: 3 },
      { guest: 'gen', drink: 'chestnut', draw: 'dots', after: 3 },
      { guest: 'shika', drink: 'latte', sweet: 'cake', after: 3 },
      { guest: 'minato', drink: 'lemon', after: 3 },
      { guest: 'umi', drink: 'honeylemon', sweet: 'taiyaki', after: 3 },
      { guest: 'goya', drink: 'hojicha', sweet: 'cake', after: 3 },
      { guest: 'yama', drink: 'honey', after: 3 },
      { guest: 'chiyo', drink: 'spring', sweet: 'cake', after: 3 },
      { guest: 'mochi', drink: 'latte', after: 3 },
      { guest: 'yone', drink: 'spring', sweet: 'cake', after: 3 },
    ],
    goal: { feat: 'heart', count: 9 },
    goodnight: 'There will be room again tomorrow.',
  },
];

export interface Part {
  readonly id: PartId;
  readonly icon: ArtName;
  readonly name: string;
  readonly effect: string;
}

/** The truck's path, in order. Each one comes to the shop on the evening before the first day that needs it: the story comes first. */
export const PARTS: readonly Part[] = [
  { id: 'tyres', icon: 'tyres', name: 'Tyres and awning', effect: 'A second tray unfolds' },
  { id: 'grill', icon: 'chimney', name: 'Chimney grill', effect: 'Toast sweet dango' },
  { id: 'soba', icon: 'soba-wait', name: 'Hire Soba', effect: 'He sifts for you' },
  { id: 'cake', icon: 'cake-3', name: 'Cake stand', effect: 'Matcha cake by the slice' },
  { id: 'icebox', icon: 'icebox', name: 'Ice box', effect: 'Iced matcha' },
  { id: 'soda', icon: 'soda', name: 'Soda tap', effect: 'Drive to Tokyo!' },
  { id: 'sumi', icon: 'sumi-wait', name: 'Hire Sumi', effect: 'She pours. A third table!' },
  { id: 'yoke', icon: 'yoke', name: 'Wooden yoke', effect: 'Chasen carries two' },
  { id: 'iron', icon: 'iron', name: 'Taiyaki iron', effect: 'Bake little fish waffles' },
  { id: 'longTruck', icon: 'rig-4', name: 'The long truck', effect: 'Hot sweets get their own window' },
  { id: 'stove', icon: 'stove', name: 'Little stove', effect: 'Guests stay warm longer' },
  { id: 'berry', icon: 'berry', name: 'Strawberry box', effect: 'Strawberry matcha' },
  { id: 'teaJar', icon: 'tea-jar', name: 'Kyoto tea jar', effect: 'Hojicha. Drinks pay 2 more' },
  { id: 'honey', icon: 'honey-pot', name: 'Honey pot', effect: 'Honey matcha' },
  { id: 'kiku', icon: 'kiku-wait', name: 'Take Kiku along', effect: 'She keeps sweets fresh for longer' },
  { id: 'drum', icon: 'drum', name: 'Festival drum', effect: 'Parties last longer' },
  { id: 'ube', icon: 'ube-yam', name: 'Purple yams', effect: 'Ube matcha' },
  { id: 'sugar', icon: 'sugar-jar', name: 'Brown sugar', effect: 'Brown sugar matcha' },
  { id: 'sail', icon: 'sail', name: 'The old blue sail', effect: 'Shade: every guest pays 3 more' },
  { id: 'mill', icon: 'mill', name: 'Little stone mill', effect: 'Black sesame matcha' },
  { id: 'lemons', icon: 'lemon-crate', name: 'A crate of lemons', effect: 'Lemon matcha' },
  { id: 'pon', icon: 'pon-wait', name: 'Take Pon along', effect: 'He brings water to whoever waits' },
  { id: 'chestnuts', icon: 'chestnut-basket', name: 'Basket of chestnuts', effect: 'Chestnut matcha' },
  { id: 'lamps', icon: 'snow-lamps', name: 'Lights for the path', effect: 'Every guest pays 4 more' },
  { id: 'couple', icon: 'haru-happy', name: 'Let Haru and Natsu help', effect: 'Two who wait play their game' },
  { id: 'bigLight', icon: 'big-light', name: 'Room for the big light', effect: 'A party starts one guest sooner' },
  { id: 'branch', icon: 'branch', name: 'A branch of bamboo', effect: 'Every wish hangs a strip. Each brings 1 more coin' },
  { id: 'board', icon: 'menu-board', name: 'Menu board', effect: 'Choose six tastes on the porch' },
];

/** The shop has one page for the truck, and one for each kind of improvement. */
export type ShelfId = 'kitchen' | 'food' | 'room' | 'crew';

export interface Extra {
  readonly id: ToolId;
  readonly shelf: ShelfId;
  readonly icon: ArtName;
  readonly name: string;
  /** Every step has a picture and a name of its own, from the one the player starts with. */
  readonly steps?: readonly { readonly icon: ArtName; readonly name: string }[];
  /** What each level brings, in order. */
  readonly effects: readonly string[];
  /** On the shelf from the evening of this day on. */
  readonly from: number;
  /** The evenings on which its later steps come, when they do not all come at once. */
  readonly later?: readonly number[];
  /** Useless before this part is on the truck. */
  readonly with?: PartId;
}

/** The evening from which on the next step can be bought, for somebody who has `level` of them. */
export const opensOn = ({ from, later }: Extra, level: number): number => (level > 0 ? later?.[level - 1] : undefined) ?? from;

/** The ladder of one tool. Its pictures are numbered from 1. */
const steps = (art: 'whisk' | 'kettle' | 'sifter' | 'bowl' | 'seat' | 'street' | 'brush' | 'basket' | 'doorbell' | 'ladder', names: readonly string[]): Extra['steps'] =>
  names.map((name, i) => ({ icon: `${art}-${i + 1}` as ArtName, name }));

export const EXTRAS: readonly Extra[] = [
  {
    id: 'whisk', shelf: 'kitchen', icon: 'whisk-1', name: 'Whisk', from: 1,
    steps: steps('whisk', ['Basic whisk', 'Bamboo whisk', 'Fine whisk', 'Smoked whisk', 'Master’s whisk', 'Golden whisk', 'Shade whisk']),
    effects: [
      'Foams 25% faster\nTwin ripples', 'Foams 20% faster\nFive tiny bubbles', 'Foams 20% faster\nA springy curl',
      'Foams 17% faster\nTwo arcs meet', 'Foams 17% faster\nThree glints', 'Foams 16% faster\nA foam leaf',
    ],
  },
  {
    id: 'kettle', shelf: 'kitchen', icon: 'kettle-1', name: 'Kettle', from: 2,
    steps: steps('kettle', ['Old tin kettle', 'Copper kettle', 'Iron kettle', 'Master’s kettle']),
    effects: ['Easier to pour just right', 'Slows down near the line', 'The calmest water there is'],
  },
  {
    id: 'sieve', shelf: 'kitchen', icon: 'sifter-1', name: 'Sieve', from: 3,
    steps: steps('sifter', ['Old sieve', 'Steel sieve', 'Silk sieve']),
    effects: ['Two shakes, not three', 'One shake is enough'],
  },
  { id: 'grillUp', shelf: 'kitchen', icon: 'grill', name: 'Dango grill', from: 3, with: 'grill', effects: ['Toasts a little faster', 'Two skewers at once', 'Toasts faster again', 'Three skewers at once', 'Dango stay golden longer'] },
  { id: 'cakeUp', shelf: 'food', icon: 'cake-3', name: 'Cake stand', from: 5, with: 'cake', effects: ['Four slices', 'Five, and bakes faster', 'Six, and bakes in no time'] },
  { id: 'trays', shelf: 'kitchen', icon: 'up-trays', name: 'Third tray', from: 7, with: 'tyres', effects: ['Keep three drinks ready'] },
  { id: 'ironUp', shelf: 'kitchen', icon: 'iron', name: 'Taiyaki iron', from: 10, with: 'iron', effects: ['Bakes a little faster', 'Two fish at once', 'Bakes faster again', 'Three fish at once', 'Fish stay golden longer'] },
  {
    id: 'bowls', shelf: 'food', icon: 'bowl-1', name: 'Tea bowls', from: 1,
    steps: steps('bowl', ['Clay bowl', 'Cream bowl', 'Wave bowl', 'Leaf bowl', 'Gold seam bowl', 'Moon bowl', 'Shade bowl']),
    effects: ['Every drink pays 1 more', 'Every drink pays 2 more', 'Every drink pays 3 more', 'Every drink pays 5 more', 'Every drink pays 7 more', 'Every drink pays 9 more'],
  },
  { id: 'dangoTaste', shelf: 'food', icon: 'dango-golden', name: 'Dango recipe', from: 3, with: 'grill', effects: ['Sweet soy glaze: pays 3 more', 'Three colours: pays 7 more'] },
  { id: 'cakeTaste', shelf: 'food', icon: 'cake-slice', name: 'Cake recipe', from: 5, with: 'cake', effects: ['With strawberries: pays 3 more', 'Three layers: pays 8 more'] },
  { id: 'taiyakiTaste', shelf: 'food', icon: 'taiyaki-golden', name: 'Taiyaki recipe', from: 10, with: 'iron', effects: ['Custard inside: pays 4 more', 'Cream and berries: pays 9 more'] },
  {
    id: 'cushions', shelf: 'room', icon: 'seat-1', name: 'Cushions', from: 1,
    steps: steps('seat', ['Straw mats', 'Cotton cushions', 'Plump cushions', 'Royal cushions']),
    effects: ['Guests wait a little longer', 'Guests wait even longer', 'Nobody wants to get up'],
  },
  { id: 'lights', shelf: 'room', icon: 'up-lights', name: 'Paper lanterns', from: 2, effects: ['Every guest pays 1 more', 'Every guest pays 3 more', 'Every guest pays 5 more'] },
  { id: 'flowers', shelf: 'room', icon: 'up-flowers', name: 'Flower pots', from: 4, effects: ['Hearts bring 3 more coins', 'Hearts bring 6 more coins', 'Hearts bring 10 more coins'] },
  { id: 'chime', shelf: 'room', icon: 'up-chime', name: 'Wind chime', from: 6, effects: ['More time for the next in a row', 'Even more time', 'All the time in the world'] },
  { id: 'tables', shelf: 'room', icon: 'up-tables', name: 'One more table', from: 8, effects: ['One table more every day', 'Two tables more every day'] },
  {
    id: 'footbath', shelf: 'room', icon: 'foot-bath-1', name: 'Foot bath', from: 50, later: [52, 54],
    steps: [{ icon: 'up-tables', name: 'Cold paws' }, { icon: 'foot-bath-1', name: 'Wooden tub' }, { icon: 'foot-bath-2', name: 'Warm stones' }, { icon: 'foot-bath-3', name: 'Little spa' }],
    effects: ['Warm paws first: tea stays hot', 'Paws stay in a little longer', 'Nobody thinks of the time'],
  },
  { id: 'shoes', shelf: 'crew', icon: 'chasen-stand', name: 'Quick paws', from: 1, effects: ['Chasen walks 10% faster', 'Chasen walks 20% faster', 'Chasen walks 30% faster', 'Chasen walks 45% faster', 'Faster than his own tail'] },
  { id: 'ponSkill', shelf: 'crew', icon: 'pon-happy', name: 'Teach Pon', from: 48, later: [49, 50], with: 'pon', effects: ['He sets off sooner', 'He never spills a drop', 'He sees who is thirsty'] },
  {
    id: 'gameSkill', shelf: 'crew', icon: 'wood-game-1', name: 'Haru’s game', from: 55, later: [56, 56], with: 'couple',
    steps: [{ icon: 'wood-game-1', name: 'A boring game' }, { icon: 'wood-game-2', name: 'A bit less boring' }, { icon: 'wood-game-3', name: 'Almost exciting' }, { icon: 'wood-game-4', name: 'Not boring at all' }],
    effects: ['One round takes longer', 'The next round comes sooner', 'Whoever plays pays 5 more'],
  },
  { id: 'kitty', shelf: 'crew', icon: 'helper-sit', name: 'Kitten helper', from: 4, effects: ['Collects the coins', 'Collects faster', 'Is there at once'] },
  { id: 'sobaSkill', shelf: 'crew', icon: 'soba-happy', name: 'Teach Soba', from: 5, with: 'soba', effects: ['He sifts faster', 'He whisks when you rest', 'He whisks faster'] },
  { id: 'kikuSkill', shelf: 'crew', icon: 'kiku-happy', name: 'Teach Kiku', from: 24, with: 'kiku', effects: ['Sweets are ready sooner', 'She puts one on by herself', 'Fresh for twice as long'] },
  { id: 'sumiSkill', shelf: 'crew', icon: 'sumi-happy', name: 'Teach Sumi', from: 9, with: 'sumi', effects: ['She pours faster', 'She pours just right', 'She adds milk, ice and fruit'] },
  {
    id: 'oven', shelf: 'food', icon: ovens[0]!, name: 'Oven', from: OVEN_FROM, later: [59, 61],
    steps: ['Small oven', 'Stone oven', 'Big oven', "Grandma's oven"].map((name, i) => ({ name, icon: ovens[i]! })),
    effects: ['The food of the place pays 3 more', 'One more on the stand', 'The food of the place pays 8 more'],
  },
  {
    id: 'street', shelf: 'room', icon: 'street-1', name: 'Street', from: 58, later: [60, 62],
    steps: steps('street', ['Quiet street', 'Paper lamps', 'Little floats', 'Whole festival']),
    effects: ['Friends bring one more', 'A group pays 5 more', 'One more tea for the group'],
  },
  {
    id: 'brush', shelf: 'kitchen', icon: 'brush-1', name: 'Cream brush', from: 60, later: [62, 63],
    steps: steps('brush', ['Cream bag', 'Small brush', 'Soft brush', 'Yama’s old brush']),
    effects: ['Drawings pay 3 more', 'Sumi draws what is asked for', 'Drawings pay 8 more'],
  },
  {
    id: 'basket', shelf: 'food', icon: 'basket-1', name: 'Picking basket', from: 64, later: [65, 66],
    steps: steps('basket', ['Old basket', 'Willow basket', 'Green basket', 'Chiyo’s basket']),
    effects: ['Spring matcha pays 2 more', 'Spring matcha pays 4 more', 'Spring matcha pays 6 more'],
  },
  {
    id: 'doorbell', shelf: 'room', icon: 'doorbell-1', name: 'Door bell', from: 67, later: [68, 69],
    steps: steps('doorbell', ['Rusty bell', 'Brass bell', 'Ribbon bell', 'Kumo’s big bell']),
    effects: ['Porch tea stays warm 5% longer', 'Porch tea stays warm 10% longer', 'Porch tea stays warm 15% longer'],
  },
  {
    id: 'ladder', shelf: 'room', icon: 'ladder-1', name: 'Board ladder', from: 68, later: [69, 70],
    steps: steps('ladder', ['Old ladder', 'Pine ladder', 'Folding ladder', 'Painted ladder']),
    effects: ['Board drinks pay 1 more', 'Board drinks pay 2 more', 'Board drinks pay 3 more'],
  },
  {
    id: 'post', shelf: 'crew', icon: 'entry-sheet', name: 'Mail round', from: 71, later: [72, 73, 74],
    steps: [
      { icon: 'entry-sheet', name: 'Blank paper' }, { icon: 'icon-map', name: 'Route map' },
      { icon: 'message-bag', name: 'Mail bag' }, { icon: 'ribbon-last', name: 'Red ribbon' },
      { icon: 'postie-happy', name: 'Postie’s round' },
    ],
    effects: ['Hearts pay 2 more', 'Hearts pay 4 more', 'Hearts pay 6 more', 'Hearts pay 8 more'],
  },
  {
    id: 'glow', shelf: 'room', icon: 'blank-lantern', name: 'Garden lights', from: 75, later: [76, 77, 78],
    steps: [
      { icon: 'blank-lantern', name: 'Paper shade' }, { icon: 'street-lamp', name: 'Gate lamp' },
      { icon: 'up-lights', name: 'Light string' }, { icon: 'street-fish', name: 'Flying fish' },
      { icon: 'street-4', name: 'Lantern night' },
    ],
    effects: ['Warm cups pay 2 more', 'Warm cups pay 4 more', 'Warm cups pay 6 more', 'Warm cups pay 8 more'],
  },
];

export const SHELVES: readonly { readonly id: ShelfId; readonly name: string }[] = [
  { id: 'kitchen', name: 'Kitchen' }, { id: 'food', name: 'Food' }, { id: 'room', name: 'Room' }, { id: 'crew', name: 'Crew' },
];

/** The slips on unfinished Hokkaido visits from before Yuki lent us her crock. */
const BEFORE_CHEESE: Partial<Record<number, readonly DrinkId[]>> = {
  13: ['latte', 'usucha', 'latte', 'usucha', 'latte', 'usucha', 'float', 'latte', 'usucha', 'usucha', 'latte'],
  14: ['usucha', 'latte', 'usucha', 'iced', 'latte', 'latte', 'latte', 'float', 'usucha', 'latte', 'usucha'],
};
export function beforeCheese({ day, guests, stop }: DayPlan): readonly Visitor[] {
  const drinks = stop === 'hokkaido' && BEFORE_CHEESE[day];
  return drinks && guests.length === drinks.length ? guests.map((guest, i) => ({ ...guest, drink: drinks[i]! })) : guests;
}

/** The tools that are left on the counter: whoever was hired brings their own. */
export function stationsFor({ stations }: DayPlan, upgrades: Readonly<Record<string, number>>): readonly StationId[] {
  return stations.filter((one) => !(one === 'sifter' && upgrades.soba) && !(one === 'kettle' && upgrades.sumi));
}

/** Everything a guest of this day may order. */
export function menuOf({ guests, stations, board }: DayPlan): readonly ItemId[] {
  const items = new Set(guests.flatMap(({ drink, sweet, second }): ItemId[] => [drink, ...(sweet ? [sweet] : []), ...(second ? [second] : [])]));
  if (board) {
    items.add('usucha');
    for (const station of stations) if (isTaste(station) && (station !== 'roast' || stations.includes('milk'))) items.add(DRINKS[station]);
    if (stations.includes('honey') && stations.includes('lemon')) items.add('honeylemon');
  }
  return [...items];
}

export interface Recipe {
  readonly name: string;
  readonly picture: ArtName;
  readonly steps: readonly { readonly icon: ArtName; readonly text: string }[];
}

const TEA = { icon: 'usucha', text: 'Whisk a matcha' } as const;
const SEND = { icon: 'paw-button', text: 'Tap the paw' } as const;
export const PAIR_STEP = { icon: 'tray', text: 'Park one cup. Make another.\nTap the link for both.' } as const;

/** How everything is made, one picture for each step. */
export const RECIPES: Readonly<Record<ItemId, Recipe>> = {
  usucha: {
    name: 'Matcha', picture: 'usucha',
    steps: [{ icon: 'sifter', text: 'Tap to sift' }, { icon: 'kettle', text: 'Hold, let go at the line' }, { icon: 'whisk', text: 'Whisk until the ring is full' }, SEND],
  },
  latte: { name: 'Matcha latte', picture: 'latte', steps: [TEA, { icon: 'milk', text: 'Tap the milk' }, { icon: 'latte', text: 'Pour a milk cat' }, SEND] },
  iced: { name: 'Iced matcha', picture: 'iced', steps: [TEA, { icon: 'ice', text: 'Tap to drop in ice' }, SEND] },
  float: { name: 'Matcha soda', picture: 'float', steps: [TEA, { icon: 'soda', text: 'Tap the soda' }, { icon: 'float', text: 'Pump it up and down' }, SEND] },
  snowcheese: { name: 'Snow cheese matcha', picture: 'snowcheese', steps: [TEA, { icon: 'cheese-crock', text: 'Tap the cheese crock' }, { icon: 'cheese-spatula', text: 'Spread it like snow' }, SEND] },
  strawberry: { name: 'Strawberry matcha', picture: 'strawberry', steps: [TEA, { icon: 'berry', text: 'Tap the berries' }, { icon: 'berry-one', text: 'Tap the bowl to squash' }, SEND] },
  honey: { name: 'Honey matcha', picture: 'honey', steps: [TEA, { icon: 'honey-pot', text: 'Tap the honey' }, { icon: 'honey-dipper', text: 'Swirl it round and round' }, SEND] },
  hojicha: { name: 'Hojicha latte', picture: 'hojicha', steps: [{ icon: 'hojicha-jar', text: 'Tap the brown jar' }, { icon: 'hojicha-sifter', text: 'Whisk the brown powder' }, { icon: 'milk', text: 'Pour the milk' }, SEND] },
  ube: { name: 'Ube matcha', picture: 'ube', steps: [TEA, { icon: 'ube-yam', text: 'Tap the purple yam' }, { icon: 'ube', text: 'Hold to pour the cream' }, SEND] },
  sugar: { name: 'Brown sugar matcha', picture: 'sugar', steps: [TEA, { icon: 'sugar-jar', text: 'Tap the syrup' }, { icon: 'sugar-spoon', text: 'Draw three stripes' }, SEND] },
  sesame: { name: 'Black sesame matcha', picture: 'sesame', steps: [TEA, { icon: 'sesame-jar', text: 'Tap the sesame' }, { icon: 'pestle', text: 'Crack every seed' }, SEND] },
  lemon: { name: 'Lemon matcha', picture: 'lemon', steps: [TEA, { icon: 'lemon-crate', text: 'Tap the lemons' }, { icon: 'squeezer', text: 'Turn it back and forth' }, SEND] },
  chestnut: { name: 'Chestnut matcha', picture: 'chestnut', steps: [TEA, { icon: 'chestnut-basket', text: 'Tap the chestnuts' }, { icon: 'piping-bag', text: 'Draw what you like' }, SEND] },
  spring: { name: 'Spring matcha', picture: 'spring', steps: [TEA, { icon: 'spring-twig', text: 'Tap the branch' }, { icon: 'spring-shoot', text: 'Slide up each shoot' }, SEND] },
  teadumpling: {
    name: 'Tea dumplings', picture: STAND_ART.teadumpling.piece,
    steps: [{ icon: STAND_ART.teadumpling.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.teadumpling.piece, text: 'One stick goes out' }],
  },
  pie: {
    name: 'Little apple pies', picture: STAND_ART.pie.piece,
    steps: [{ icon: 'apple-crate', text: 'Tap the apples' }, { icon: 'apple-peel', text: 'Peel round in one go' },
      { icon: 'oven-1', text: 'Two little pies bake' }, { icon: STAND_ART.pie.stand[2], text: 'Tap the stand' }],
  },
  ricecake: {
    name: 'Fresh rice cakes', picture: STAND_ART.ricecake.piece,
    steps: [{ icon: STAND_ART.ricecake.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.ricecake.piece, text: 'One rice cake goes out' }],
  },
  takoyaki: {
    name: 'Takoyaki', picture: STAND_ART.takoyaki.piece,
    steps: [{ icon: STAND_ART.takoyaki.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.takoyaki.piece, text: 'One boat goes out' }],
  },
  maplecake: {
    name: 'Maple leaf cakes', picture: STAND_ART.maplecake.piece,
    steps: [{ icon: STAND_ART.maplecake.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.maplecake.piece, text: 'One leaf goes out' }],
  },
  zunda: {
    name: 'Zunda mochi', picture: STAND_ART.zunda.piece,
    steps: [{ icon: STAND_ART.zunda.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.zunda.piece, text: 'One mochi goes out' }],
  },
  honeylemon: { name: 'Honey lemon matcha', picture: 'honeylemon', steps: [TEA, { icon: 'honey-pot', text: 'First the honey' }, { icon: 'lemon-crate', text: 'Then the lemon' }, SEND] },
  dango: {
    name: 'Sweet dango', picture: 'dango-golden',
    steps: [{ icon: 'grill', text: 'Tap to toast' }, { icon: 'dango-raw', text: 'Wait until golden' }, { icon: 'dango-golden', text: 'Tap again to send' }],
  },
  cake: { name: 'Matcha cake', picture: 'cake-slice', steps: [{ icon: 'cake-3', text: 'Tap the cake stand' }, { icon: 'cake-slice', text: 'A slice goes out' }] },
  taiyaki: {
    name: 'Taiyaki', picture: 'taiyaki-golden',
    steps: [{ icon: 'iron', text: 'Tap to bake' }, { icon: 'taiyaki-raw', text: 'Wait until golden' }, { icon: 'taiyaki-golden', text: 'Tap again to send' }],
  },
};

const readyPie: Recipe = {
  name: RECIPES.pie.name, picture: STAND_ART.pie.piece,
  steps: [{ icon: STAND_ART.pie.stand[3], text: 'Tap the stand' }, { icon: STAND_ART.pie.piece, text: 'One pie goes out' }],
};

/** A ready pie and a hand-peeled pie have different pages. Old 'hojicha' lessons taught the pan. */
export type Lesson = ItemId | 'readyPie' | 'jar';
export const lessonOf = (item: ItemId, stop: StopId): Lesson => {
  if (item === 'hojicha') return 'jar';
  return item === 'pie' && SPECIALS[stop]?.made === 'ready' ? 'readyPie' : item;
};
const swipeRecipes: Partial<Record<ItemId, Recipe>> = {};
for (const item of ['float', 'strawberry', 'sugar', 'sesame', 'lemon', 'chestnut', 'spring', 'honeylemon'] as const) {
  const recipe = RECIPES[item];
  swipeRecipes[item] = { ...recipe, steps: recipe.steps.map((step, i) => {
    if (item === 'honeylemon' && i === 1) return { ...step, text: 'Swirl the honey' };
    return i === 2 ? { ...step, text: item === 'honeylemon' ? 'Slide lemon to bowl' : 'Swipe across the bowl' } : step;
  }) };
}

export function recipeFor(item: ItemId, stop: StopId, easyToppings = false): Recipe {
  if (easyToppings && swipeRecipes[item]) return swipeRecipes[item];
  const lesson = lessonOf(item, stop);
  return lesson === 'readyPie' ? readyPie : RECIPES[item];
}

/** The truck's picture for the parts it has: the last one that is fitted counts. */
export const RIGS: readonly { readonly part: PartId | null; readonly picture: ArtName }[] = [
  { part: null, picture: 'rig-1' },
  { part: 'tyres', picture: 'rig-2' },
  { part: 'grill', picture: 'rig-3' },
  { part: 'longTruck', picture: 'rig-4' },
  { part: 'stove', picture: 'rig-5' },
  { part: 'teaJar', picture: 'rig-6' },
  { part: 'drum', picture: 'rig-7' },
  { part: 'sail', picture: 'rig-8' },
];
/** Days when the place hides in fog: all day, or until the story after that day has opened the sky. */
export const FOG: Readonly<Partial<Record<number, 'stays' | 'lifts'>>> = { 15: 'stays', 16: 'lifts' };
/** Soft rain all day. Guests stay longer, and something hot is worth a little more. */
export const RAIN: ReadonlySet<number> = new Set([17, 32, 36, 38, 40, 48, 68, 72]);
/** How it snows in the mountains. Other days there have a clear sky. In heavy snow something hot is worth more, as in the rain. */
export const SNOW: Readonly<Partial<Record<number, 'light' | 'heavy'>>> = { 50: 'light', 51: 'light', 53: 'light', 54: 'heavy' };
/** Evenings when the guests come after dark. */
export const NIGHT: ReadonlySet<number> = new Set([55, 61, 63, 66, 77, 78]);
/** Days of the tea contest in Yame: Gen collects paw prints, too. */
export const CONTEST: ReadonlySet<number> = new Set([39, 41]);
/** What the sea does around the gate: it goes away while the guests are served, or it is gone all day. Otherwise it is high. */
export const TIDE: Readonly<Partial<Record<number, 'falls' | 'low'>>> = { 47: 'falls', 49: 'low' };
/** Two who do not look at each other, until this day. */
export const QUARREL = { cats: ['minato', 'kaede'] as readonly GuestId[], until: 48 };
/** Nights with the big fireworks over the river. */
export const FIREWORKS: ReadonlySet<number> = new Set([27]);
/** How the places are called on the drive button. */
export const PLACES: Readonly<Record<StopId, string>> = { hills: 'Home', tokyo: 'Tokyo', hokkaido: 'Hokkaido', fuji: 'Mt Fuji', kyoto: 'Kyoto', nara: 'Nara', osaka: 'Osaka', okinawa: 'Okinawa', yame: 'Yame', hiroshima: 'the harbour', miyajima: 'the island', nagano: 'Nagano', aomori: 'Aomori', sendai: 'Sendai', uji: 'Uji', hilltop: 'The hill', teahouse: 'Tea house', quay: 'Mail pier', yard: 'Tea garden' };
/** The road is shown one chapter at a time, in the evening and on the map at home. A chapter without stops is still to come. */
export interface Chapter {
  readonly stops: readonly StopId[];
  readonly name: string;
  readonly short: string;
  readonly next: string;
  /** Its sign on the map, and where the middle of the sign is, in shares of the map. */
  readonly sign: ArtName;
  readonly x: number;
  readonly y: number;
}
export const CHAPTERS: readonly Chapter[] = [
  { stops: ['hills'], name: 'The promise', short: 'Home', next: 'Tokyo', sign: 'place-home', x: 0.58, y: 0.693 },
  { stops: ['tokyo'], name: 'Chapter 1 · Tokyo', short: 'Tokyo', next: 'North', sign: 'place-tokyo', x: 0.662, y: 0.634 },
  { stops: ['hokkaido', 'fuji'], name: 'Chapter 2 · Snow and clouds', short: 'North', next: 'Kyoto', sign: 'place-north', x: 0.788, y: 0.162 },
  { stops: ['kyoto'], name: 'Chapter 3 · Kyoto', short: 'Kyoto', next: 'Osaka', sign: 'place-kyoto', x: 0.425, y: 0.583 },
  { stops: ['nara', 'osaka'], name: 'Chapter 4 · The road to Osaka', short: 'Osaka', next: 'Okinawa', sign: 'place-osaka', x: 0.39, y: 0.701 },
  { stops: ['okinawa'], name: 'Chapter 5 · The wide blue sea', short: 'Okinawa', next: 'Kyushu', sign: 'place-okinawa', x: 0.074, y: 0.862 },
  { stops: ['yame'], name: 'Chapter 6 · Under the shade', short: 'Kyushu', next: 'Miyajima', sign: 'place-kyushu', x: 0.188, y: 0.762 },
  { stops: ['hiroshima', 'miyajima'], name: 'Chapter 7 · When the sea goes away', short: 'Miyajima', next: 'Nagano', sign: 'place-miyajima', x: 0.285, y: 0.687 },
  { stops: ['nagano'], name: 'Chapter 8 · The light that stays on', short: 'Nagano', next: 'Aomori', sign: 'place-nagano', x: 0.558, y: 0.549 },
  { stops: ['aomori', 'sendai'], name: 'Chapter 9 · A light of your own', short: 'Sendai', next: 'Uji', sign: 'place-sendai', x: 0.713, y: 0.489 },
  { stops: ['uji', 'hilltop', 'teahouse'], name: 'Chapter 10 · Every day at four', short: 'Uji', next: 'Pier', sign: 'place-uji', x: 0.474, y: 0.695 },
  { stops: ['quay'], name: 'Chapter 11 · Letter forty-two', short: 'Pier', next: 'Garden', sign: 'message-bag', x: 0.263, y: 0.423 },
  { stops: ['yard'], name: 'Chapter 12 · A seat at four', short: 'Garden', next: 'Home', sign: 'up-lights', x: 0.412, y: 0.317 },
];
/** Drawn on the map, but not on the road yet. */
export const COMING: readonly Omit<Chapter, 'stops' | 'next'>[] = [];

/** What the day's challenge asks for, and its picture. */
export const FEATS: Readonly<Record<Feat, { readonly icon: ArtName; readonly text: string }>> = {
  spring: { icon: 'spring', text: 'Serve spring matcha' },
  heart: { icon: 'lantern', text: 'Meet the wishes of guests' },
  silky: { icon: 'whisk', text: 'Whisk silky foam' },
  flow: { icon: 'usucha', text: 'Serve one after another' },
  golden: { icon: 'dango-golden', text: 'Send sweets while they are fresh' },
  art: { icon: 'latte', text: 'Pour a milk cat' },
  ice: { icon: 'iced', text: 'Add ice by hand' },
  fizz: { icon: 'float', text: 'Add soda by hand' },
  berry: { icon: 'strawberry', text: 'Add strawberries by hand' },
  honey: { icon: 'honey', text: 'Add honey by hand' },
  roast: { icon: 'hojicha', text: 'Pour milk for hojicha by hand' },
  ube: { icon: 'ube', text: 'Add purple yam by hand' },
  sugar: { icon: 'sugar', text: 'Add syrup by hand' },
  sesame: { icon: 'sesame', text: 'Grind sesame by hand' },
  lemon: { icon: 'lemon', text: 'Squeeze lemons by hand' },
  special: { icon: STAND_ART.pie.piece, text: 'Serve the food of the place' },
  peel: { icon: 'apple-peel', text: 'Peel an apple in one go' },
  drawing: { icon: 'piping-bag', text: 'Match the cream design' },
  cheese: { icon: 'snowcheese', text: 'Spread a roof of snow' },
  chestnut: { icon: 'chestnut', text: 'Add chestnut cream' },
  paws: { icon: 'ribbon-first', text: 'As many paw prints as Gen' },
  pour: { icon: 'kettle', text: 'Pour just to the line' },
  cake: { icon: 'cake-slice', text: 'Serve slices of cake' },
  pair: { icon: 'yoke', text: 'Let Chasen carry two' },
  kitten: { icon: 'kitten-sneak', text: 'Catch the kitten' },
};
