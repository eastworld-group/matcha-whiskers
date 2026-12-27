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
  /** Shown one at a time before the shutter opens. May be empty. */
  readonly story: readonly string[];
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

export const DAYS: readonly DayPlan[] = [
  {
    day: 1, stop: 'hills', title: 'The old truck', tables: 2, stations: BASIC, lanterns: false, kitten: 0,
    story: [
      'Behind the tea house, under a cloth, sleeps Grandmother’s matcha truck.',
      'Her old cat Chasen still guards it. He pushes the shutter up with his nose.',
    ],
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
    day: 2, stop: 'hills', title: 'The twins', tables: 2, needs: 'tyres', stations: BASIC, lanterns: true, kitten: 0, story: [],
    guests: [
      { guest: 'ohagi', drink: 'usucha' },
      { guest: 'kuri', drink: 'usucha', after: 7 },
      { guest: 'goma', drink: 'usucha', after: 1 },
      { guest: 'kasa', drink: 'usucha', after: 9 },
      { guest: 'mochi', drink: 'usucha', after: 4 },
      { guest: 'postie', drink: 'usucha', after: 7 },
      { guest: 'yuzu', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'flow', count: 2 },
    goodnight: 'Something smells sweet. There is an old chimney in the shed.',
  },
  {
    day: 3, stop: 'hills', title: 'Something sweet', tables: 2, needs: 'grill', stations: BASIC, lanterns: true, kitten: 0, story: [],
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
    day: 4, stop: 'hills', title: 'Milk pictures', tables: 2, needs: 'soba', stations: MILK, lanterns: true, kitten: 1, story: [],
    guests: [
      { guest: 'kabocha', drink: 'latte' },
      { guest: 'kasa', drink: 'usucha', sweet: 'dango', after: 9 },
      { guest: 'mochi', drink: 'latte', after: 5 },
      { guest: 'kuri', drink: 'usucha', after: 8 },
      { guest: 'goma', drink: 'latte', sweet: 'dango', after: 1 },
      { guest: 'postie', drink: 'usucha', after: 9 },
      { guest: 'ohagi', drink: 'latte', after: 3 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 6 },
    ],
    goal: { feat: 'art', count: 3 },
    goodnight: 'Ohagi found Grandmother’s recipe. It is for matcha cake.',
  },
  {
    day: 5, stop: 'hills', title: 'Cake day', tables: 2, needs: 'cake', stations: MILK, lanterns: true, kitten: 0, story: [],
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
    day: 6, stop: 'hills', title: 'Lantern evening', tables: 2, needs: 'icebox', stations: ICE, lanterns: true, kitten: 1, story: [],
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
    goodnight: 'In the lantern light lies Grandmother’s key. And a map to Tokyo.',
  },
  {
    day: 7, stop: 'tokyo', title: 'Hello, Tokyo', tables: 2, needs: 'soda', stations: SODA, lanterns: true, kitten: 0,
    story: ['The truck rolls all night. In the morning, a train hums over the bridge.'],
    guests: [
      { guest: 'ohagi', drink: 'float', sweet: 'cake' },
      { guest: 'yuzu', drink: 'usucha', after: 8 },
      { guest: 'kuri', drink: 'float', after: 6 },
      { guest: 'goma', drink: 'usucha', sweet: 'dango', after: 1 },
      { guest: 'anko', drink: 'float', after: 9 },
      { guest: 'postie', drink: 'usucha', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 7 },
      { guest: 'mochi', drink: 'usucha', after: 2 },
    ],
    goal: { feat: 'fizz', count: 3 },
    goodnight: 'Sumi sat in the dark and watched the kettle. She is very exact.',
  },
  {
    day: 8, stop: 'tokyo', title: 'Three tables', tables: 3, needs: 'sumi', stations: SODA, lanterns: true, kitten: 1, story: [],
    guests: [
      { guest: 'kasa', drink: 'usucha' },
      { guest: 'mochi', drink: 'iced', after: 2 },
      { guest: 'kabocha', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'cake', after: 11 },
      { guest: 'postie', drink: 'float', after: 6 },
      { guest: 'anko', drink: 'usucha', sweet: 'dango', after: 1 },
      { guest: 'ohagi', drink: 'iced', after: 8 },
      { guest: 'goma', drink: 'float', sweet: 'cake', after: 6 },
      { guest: 'kuri', drink: 'usucha', sweet: 'dango', after: 1 },
      { guest: 'kasa', drink: 'latte', after: 5 },
    ],
    goal: { feat: 'flow', count: 4 },
    goodnight: 'So much walking. A yoke would carry two at once.',
  },
  {
    day: 9, stop: 'tokyo', title: 'Two at once', tables: 3, needs: 'yoke', stations: SODA, lanterns: true, kitten: 1, story: [],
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
    goodnight: 'Chasen dreams of a longer truck with two windows.',
  },
  {
    day: 10, stop: 'tokyo', title: 'The last train', tables: 3, stations: SODA, lanterns: true, kitten: 2, story: [],
    guests: [
      { guest: 'postie', drink: 'iced' },
      { guest: 'anko', drink: 'float', sweet: 'dango', after: 2 },
      { guest: 'yuzu', drink: 'iced', sweet: 'cake', after: 2 },
      { guest: 'kabocha', drink: 'usucha', sweet: 'dango', after: 11 },
      { guest: 'ohagi', drink: 'float', after: 1 },
      { guest: 'kasa', drink: 'iced', sweet: 'cake', after: 6 },
      { guest: 'kuri', drink: 'usucha', sweet: 'dango', after: 7 },
      { guest: 'goma', drink: 'float', after: 1 },
      { guest: 'mochi', drink: 'latte', sweet: 'cake', after: 5 },
      { guest: 'postie', drink: 'float', after: 1 },
      { guest: 'anko', drink: 'iced', after: 1 },
      { guest: 'yuzu', drink: 'usucha', sweet: 'dango', after: 4 },
    ],
    goal: { feat: 'golden', count: 3 },
    goodnight: 'Tokyo waves goodbye. Seoul comes soon.',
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
  { id: 'soda', icon: 'soda', name: 'Key and soda tap', effect: 'Drive to Tokyo!' },
  { id: 'sumi', icon: 'sumi-wait', name: 'Hire Sumi', effect: 'She pours. A third table!' },
  { id: 'yoke', icon: 'yoke', name: 'Wooden yoke', effect: 'Chasen carries two' },
  { id: 'longTruck', icon: 'rig-4', name: 'The long truck', effect: 'Dango gets its own window' },
];

export interface Extra {
  readonly id: ToolId;
  readonly icon: ArtName;
  readonly name: string;
  readonly effect: string;
}

export const EXTRAS: readonly Extra[] = [
  { id: 'whisk', icon: 'whisk', name: 'Finer whisk', effect: 'Foam builds faster' },
  { id: 'bowls', icon: 'usucha', name: 'Lovely bowls', effect: 'Every drink pays more' },
  { id: 'shoes', icon: 'chasen-stand', name: 'Quick paws', effect: 'Chasen walks faster' },
  { id: 'cushions', icon: 'cushion', name: 'Soft cushions', effect: 'Tea stays warm longer' },
];

/** The truck's picture for the parts it has: the last one that is fitted counts. */
export const RIGS: readonly { readonly part: PartId | null; readonly picture: ArtName }[] = [
  { part: null, picture: 'rig-1' },
  { part: 'tyres', picture: 'rig-2' },
  { part: 'grill', picture: 'rig-3' },
  { part: 'longTruck', picture: 'rig-4' },
];
/** The way ahead, in order, and the day each stop opens. Stops without a day are still being built. */
export const ROAD: readonly { readonly name: string; readonly day?: number }[] = [
  { name: 'Home', day: 1 }, { name: 'Tokyo', day: 7 }, { name: 'Seoul' }, { name: 'Bangkok' }, { name: 'Paris' }, { name: 'New York' },
];

/** What the day's challenge asks for, and its picture. */
export const FEATS: Readonly<Record<Feat, { readonly icon: ArtName; readonly text: string }>> = {
  silky: { icon: 'whisk', text: 'Whisk silky foam' },
  flow: { icon: 'usucha', text: 'Finish orders quickly in a row' },
  golden: { icon: 'dango-golden', text: 'Send dango while it is fresh' },
  art: { icon: 'latte', text: 'Pour milk by hand' },
  ice: { icon: 'iced', text: 'Add ice by hand' },
  fizz: { icon: 'float', text: 'Add soda by hand' },
  cake: { icon: 'cake-slice', text: 'Serve slices of cake' },
  pair: { icon: 'yoke', text: 'Let Chasen carry two' },
  kitten: { icon: 'kitten-sneak', text: 'Catch the kitten' },
};
