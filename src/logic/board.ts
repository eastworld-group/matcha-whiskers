import type { DayPlan, Visitor } from '../config/content';
import { TUNING } from '../config/tuning';
import type { DrinkId, StationId } from '../shared/types';

export type TasteStation = Exclude<StationId, 'sifter' | 'kettle' | 'apple' | 'cheese'>;
export const DRINKS: Readonly<Record<TasteStation, DrinkId>> = {
  milk: 'latte', ice: 'iced', soda: 'float', berry: 'strawberry', roast: 'hojicha',
  honey: 'honey', ube: 'ube', sugar: 'sugar', sesame: 'sesame', lemon: 'lemon', chestnut: 'chestnut', spring: 'spring',
};
export const CHOICES = Object.keys(DRINKS) as readonly TasteStation[];
export const isTaste = (station: StationId): station is TasteStation => CHOICES.includes(station as TasteStation);
export interface BoardChoice {
  readonly day: number;
  readonly chosen: readonly TasteStation[];
  readonly open: boolean;
  readonly bonus?: 'foam' | 'hearts';
}

export function validBoard(board: BoardChoice | undefined, day: number): board is BoardChoice {
  return board?.day === day && typeof board.open === 'boolean' && Array.isArray(board.chosen) &&
    board.chosen.length <= TUNING.menuBoard.most && (!board.open || board.chosen.length === TUNING.menuBoard.most) &&
    board.chosen.every(isTaste) && new Set(board.chosen).size === board.chosen.length;
}

/** Keep favourites where possible. Replace a missing taste consistently for the whole
 * party, including seconds. Use the newly hung tastes first, in board order. */
export function resolveBoard(plan: DayPlan, chosen: readonly StationId[]): DayPlan {
  const tastes = chosen.filter(isTaste);
  if (tastes.length !== TUNING.menuBoard.most || new Set(tastes).size !== chosen.length) throw new Error('Choose six different tastes');
  const offered = tastes.filter(taste => taste !== 'roast' || tastes.includes('milk'));
  const drinks = offered.map(station => DRINKS[station]);
  const available = new Set<DrinkId>(['usucha', ...drinks]);
  if (chosen.includes('honey') && chosen.includes('lemon')) available.add('honeylemon');
  const fresh = offered.filter(station => !plan.stations.includes(station)).map(station => DRINKS[station]);
  const replacements = new Map<DrinkId, DrinkId>();
  function serve(drink: DrinkId): DrinkId {
    if (available.has(drink)) return drink;
    if (!replacements.has(drink)) replacements.set(drink, fresh.shift() ?? drinks[replacements.size % drinks.length]!);
    return replacements.get(drink)!;
  }
  const guests: Visitor[] = [];
  for (const { drink, second, sweet, draw, ...visit } of plan.guests) {
    const first = visit.guest === 'mugi' && guests.length ? guests.at(-1)!.drink : serve(drink);
    const next = second && serve(second);
    guests.push({
      ...visit, drink: first,
      ...(draw && first === 'chestnut' && { draw }),
      ...(next && { second: next === first ? drinks.find(d => d !== first)! : next }),
      ...(sweet && { sweet: sweet === 'dango' || sweet === 'taiyaki' ? sweet : 'cake' }),
    });
  }
  // Wishes, pairs and silky foam depend on guests, never on a particular taste.
  return { ...plan, stations: ['sifter', 'kettle', ...tastes], guests };
}
