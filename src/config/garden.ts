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
  /** Where its friends sit, in the same shares. */
  readonly seats: readonly (readonly [number, number])[];
}

/** Everything the tea garden can get, from the cheapest to the dearest. Costs are in `TUNING.garden`. */
export const GARDEN: readonly Piece[] = [
  { id: 'stones', picture: 'garden-stones', name: 'Stepping stones', x: 0.42, y: 0.915, w: 0.21, seats: [[0.43, 0.985]] },
  { id: 'cushion', picture: 'garden-cushion', name: 'Sunny cushion', x: 0.9, y: 0.985, w: 0.17, seats: [[0.9, 0.965]] },
  { id: 'tea', picture: 'garden-tea', name: 'Tea bushes', x: 0.6, y: 0.715, w: 0.23, seats: [[0.47, 0.735]] },
  { id: 'chime', picture: 'garden-chime', name: 'Wind chime', x: 0.92, y: 0.525, w: 0.11, seats: [[0.82, 0.555]] },
  { id: 'lantern', picture: 'garden-lantern', name: 'Stone lantern', x: 0.93, y: 0.735, w: 0.115, seats: [[0.92, 0.8]] },
  { id: 'fountain', picture: 'garden-fountain', name: 'Bamboo fountain', x: 0.77, y: 0.73, w: 0.15, seats: [[0.745, 0.81]] },
  { id: 'bench', picture: 'garden-bench', name: 'Parasol bench', x: 0.17, y: 0.735, w: 0.29, seats: [[0.15, 0.725]] },
  { id: 'swing', picture: 'garden-swing', name: 'Garden swing', x: 0.4, y: 0.545, w: 0.21, seats: [[0.33, 0.6], [0.48, 0.6]] },
  { id: 'pond', picture: 'garden-pond', name: 'Koi pond', x: 0.17, y: 0.94, w: 0.29, seats: [[0.33, 0.9]] },
  { id: 'maple', picture: 'garden-maple', name: 'Red maple', x: 0.13, y: 0.53, w: 0.25, seats: [[0.2, 0.575]] },
  { id: 'bath', picture: 'garden-bath', name: 'Warm foot bath', x: 0.62, y: 0.95, w: 0.17, seats: [[0.745, 0.955]] },
  { id: 'lights', picture: 'garden-lights', name: 'Garden lights', x: 0.65, y: 0.525, w: 0.31, seats: [[0.65, 0.57]] },
];
