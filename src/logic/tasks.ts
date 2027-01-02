import { GARDEN, HOUSE } from '../config/garden';
import type { Task } from '../config/tasks';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, Feat, ItemId } from '../shared/types';

/** Everything that was ever counted. */
export interface Tally {
  readonly made: Readonly<Partial<Record<ItemId, number>>>;
  readonly feats: Readonly<Partial<Record<Feat, number>>>;
  readonly guests: number;
}

type Known = Pick<DaySnapshot, 'friends' | 'garden' | 'plant' | 'record'> & { readonly golden: number; readonly stamps?: readonly number[] };

const sum = (numbers: readonly (number | undefined)[]): number => numbers.reduce<number>((all, one) => all + (one ?? 0), 0);

/** How far a task has come. `daysOf` tells which days a chapter has. Never more than it asks for. */
export function haveOf({ of, count }: Pick<Task, 'of' | 'count'>, { made, feats, guests }: Tally, known: Known, daysOf: (chapter: number) => readonly number[]): number {
  const have = () => {
    if ('stamps' in of) return of.stamps.filter(day => known.stamps?.includes(day)).length;
    if ('made' in of) return made[of.made] ?? 0;
    if ('feat' in of) return feats[of.feat] ?? 0;
    if ('chapter' in of) return sum(daysOf(of.chapter).map((day) => known.record[day]));
    switch (of.all) {
      case 'guests': return guests;
      case 'friends': return Object.values(known.friends).filter((hearts) => hearts >= TUNING.habits.friend).length;
      case 'gold': return known.golden;
      case 'garden': return GARDEN.filter(({ id }) => known.garden[id]).length;
      case 'house': return HOUSE.filter(({ id }) => known.garden[id]).length;
      case 'plant': return known.plant;
      case 'stars': return sum(Object.values(known.record));
    }
  };
  return Math.min(count, have());
}
