import type { DrinkId, GuestId, StationId, UpgradeId } from '../shared/types';
import type { ArtName } from './art';

export interface Visitor {
  readonly guest: GuestId;
  readonly drink: DrinkId;
  /** Seconds after the guest before, when a calmer moment is wanted. */
  readonly after?: number;
}

/** What happens on each day. A new day or stop is new data here, not new code. */
export interface DayPlan {
  readonly day: number;
  readonly title: string;
  readonly seats: number;
  readonly stations: readonly StationId[];
  /** Shown one at a time before the doors open. */
  readonly story: readonly string[];
  readonly guests: readonly Visitor[];
  /** Who comes back when the day is played again: one more each time. */
  readonly regulars: readonly Visitor[];
  /** Coins for the first, second and third paw. They grow with the number of guests. The first is within reach of everybody. */
  readonly goals: readonly [number, number, number];
  /** Shown with the coins at the end. */
  readonly goodnight: string;
}

export const DAY_1: DayPlan = {
  day: 1,
  title: 'The dusty door',
  seats: 2,
  stations: ['sifter', 'kettle'],
  story: [
    'Grandmother’s tea house has been closed for a long time.',
    'Her old cat, Chasen, is still waiting by the cold kettle.',
    'He looks at you. Then he pushes her bowl across the counter.',
  ],
  guests: [
    { guest: 'kasa', drink: 'usucha' },
    // Kasa is alone at first, so there is time to learn. Then the counter fills up.
    { guest: 'mochi', drink: 'usucha', after: 6 },
    { guest: 'kuri', drink: 'usucha' },
    { guest: 'goma', drink: 'usucha' },
    { guest: 'postie', drink: 'usucha' },
  ],
  regulars: [
    { guest: 'kasa', drink: 'usucha' },
    { guest: 'goma', drink: 'usucha' },
    { guest: 'mochi', drink: 'usucha' },
  ],
  goals: [50, 100, 140],
  goodnight: 'Postie says the whole hill will know by morning.',
};

export type ShopTab = 'tools' | 'cats' | 'truck';

export interface ShopItem {
  readonly id: UpgradeId;
  readonly tab: ShopTab;
  readonly icon: ArtName;
  /** One text for all levels, or one for each level. The last one stays. */
  readonly name: string | readonly string[];
  readonly effect: string | readonly string[];
}

export const SHOP_TABS: readonly { readonly tab: ShopTab; readonly name: string }[] = [
  { tab: 'tools', name: 'Tools' },
  { tab: 'cats', name: 'Cats' },
  { tab: 'truck', name: 'Truck' },
];

export const SHOP: readonly ShopItem[] = [
  { id: 'whisk', tab: 'tools', icon: 'whisk', name: 'Finer whisk', effect: 'Foam builds faster' },
  { id: 'kettle', tab: 'tools', icon: 'kettle', name: 'Bigger spout', effect: 'Water pours faster' },
  { id: 'bowls', tab: 'tools', icon: 'usucha', name: 'Lovely bowls', effect: 'Every drink pays more' },
  { id: 'cushions', tab: 'tools', icon: 'cushion', name: 'Soft cushions', effect: 'Guests wait longer' },
  { id: 'soba', tab: 'cats', icon: 'soba-wait', name: ['Hire Soba', 'Soba'], effect: 'Sifts the matcha for you' },
  { id: 'sumi', tab: 'cats', icon: 'sumi-wait', name: ['Hire Sumi', 'Sumi'], effect: 'Pours just enough water' },
  { id: 'chasen', tab: 'cats', icon: 'chasen-happy', name: 'Chasen helps', effect: 'Carries drinks from the tray' },
  {
    id: 'truck',
    tab: 'truck',
    icon: 'truck-3',
    name: ['New wheels', 'Engine and kettle', 'Paint and lanterns'],
    effect: ['She can roll again', 'She purrs, and so does the tea', 'Ready for the road'],
  },
];

/** The picture of the truck after 0, 1, 2 and 3 repairs. */
export const TRUCK_STAGES: readonly ArtName[] = ['truck-1', 'truck-2', 'truck-2', 'truck-3'];
export const TRUCK_LINES: readonly string[] = [
  'Under a cloth behind the shed:\nGrandmother’s matcha truck.',
  'She stands on her own wheels.',
  'The engine purrs like Chasen.',
  'All repaired! The road to Tokyo is being built.',
];
/** The way ahead, in order. The first is home. */
export const ROAD: readonly string[] = ['Home', 'Tokyo', 'Seoul', 'Bangkok', 'Paris', 'New York'];
