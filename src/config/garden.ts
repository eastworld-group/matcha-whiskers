import type { GardenId } from '../shared/types';
import type { ArtName } from './art';

export interface Piece {
  readonly id: GardenId;
  readonly picture: ArtName;
  readonly name: string;
  /** Where it stands in the painting of the garden: bottom middle, and its width. Shares of the painting. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  /** The painting of its friend, made to fit exactly on this piece. */
  readonly friend: ArtName;
  /** It throws a shadow on the grass. Flat things do not. */
  readonly shadow: boolean;
  /** The friend stands on the grass itself, so it has a shadow of its own. */
  readonly grounded: boolean;
}

/** Everything the tea garden can get, from the cheapest to the dearest. Costs are in `TUNING.garden`. */
export const GARDEN: readonly Piece[] = [
  { id: 'stones', picture: 'garden-stones', name: 'Stepping stones', x: 0.485, y: 0.885, w: 0.2, friend: 'rest-stones', shadow: false, grounded: false },
  { id: 'cushion', picture: 'garden-cushion', name: 'Sunny cushion', x: 0.895, y: 0.955, w: 0.17, friend: 'rest-cushion', shadow: true, grounded: false },
  { id: 'tea', picture: 'garden-tea', name: 'Tea bushes', x: 0.455, y: 0.735, w: 0.23, friend: 'rest-tea', shadow: true, grounded: false },
  { id: 'chime', picture: 'garden-chime', name: 'Wind chime', x: 0.94, y: 0.565, w: 0.105, friend: 'rest-chime', shadow: true, grounded: true },
  { id: 'lantern', picture: 'garden-lantern', name: 'Stone lantern', x: 0.935, y: 0.77, w: 0.115, friend: 'rest-lantern', shadow: true, grounded: true },
  { id: 'fountain', picture: 'garden-fountain', name: 'Bamboo fountain', x: 0.725, y: 0.765, w: 0.165, friend: 'rest-fountain', shadow: true, grounded: true },
  { id: 'bench', picture: 'garden-bench', name: 'Parasol bench', x: 0.165, y: 0.755, w: 0.28, friend: 'rest-bench', shadow: true, grounded: false },
  { id: 'swing', picture: 'garden-swing', name: 'Garden swing', x: 0.405, y: 0.56, w: 0.29, friend: 'rest-swing', shadow: true, grounded: false },
  { id: 'pond', picture: 'garden-pond', name: 'Koi pond', x: 0.16, y: 0.955, w: 0.29, friend: 'rest-pond', shadow: false, grounded: false },
  { id: 'maple', picture: 'garden-maple', name: 'Red maple', x: 0.125, y: 0.545, w: 0.25, friend: 'rest-maple', shadow: true, grounded: true },
  { id: 'bath', picture: 'garden-bath', name: 'Warm foot bath', x: 0.675, y: 0.965, w: 0.19, friend: 'rest-bath', shadow: true, grounded: false },
  { id: 'lights', picture: 'garden-lights', name: 'Garden lights', x: 0.68, y: 0.55, w: 0.26, friend: 'rest-lights', shadow: false, grounded: true },
];
