import type { DrinkId, GuestId, StationId, UpgradeId } from '../shared/types';

/** What happens on each day. A new day or stop is new data here, not new code. */
export interface DayPlan {
  readonly day: number;
  readonly title: string;
  readonly seats: number;
  readonly stations: readonly StationId[];
  /** Shown one at a time before the doors open. */
  readonly story: readonly string[];
  readonly guests: readonly { readonly guest: GuestId; readonly drink: DrinkId }[];
  /** Coins for the first, second and third paw. The first is within reach of everybody. */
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
    { guest: 'mochi', drink: 'usucha' },
    { guest: 'kuri', drink: 'usucha' },
    { guest: 'goma', drink: 'usucha' },
    { guest: 'postie', drink: 'usucha' },
  ],
  goals: [50, 100, 140],
  goodnight: 'Postie says the whole hill will know by morning.',
};

export const UPGRADES: Readonly<Record<UpgradeId, { readonly name: string; readonly effect: string }>> = {
  whisk: { name: 'Finer whisk', effect: 'Foam builds faster' },
  kettle: { name: 'Bigger spout', effect: 'Water pours faster' },
  cushions: { name: 'Soft cushions', effect: 'Guests wait longer' },
};

export const UPGRADE_ORDER: readonly UpgradeId[] = ['whisk', 'kettle', 'cushions'];
