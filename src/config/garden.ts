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
  { id: 'stones', picture: 'garden-stones', name: 'Stepping stones', x: 0.5, y: 0.93, w: 0.36, seats: [[0.66, 0.985]] },
  { id: 'cushion', picture: 'garden-cushion', name: 'Sunny cushion', x: 0.13, y: 0.97, w: 0.2, seats: [[0.13, 0.95]] },
  { id: 'tea', picture: 'garden-tea', name: 'Tea bushes', x: 0.15, y: 0.5, w: 0.25, seats: [[0.31, 0.52]] },
  { id: 'chime', picture: 'garden-chime', name: 'Wind chime', x: 0.44, y: 0.5, w: 0.11, seats: [[0.53, 0.53]] },
  { id: 'lantern', picture: 'garden-lantern', name: 'Stone lantern', x: 0.92, y: 0.6, w: 0.12, seats: [[0.8, 0.61]] },
  { id: 'fountain', picture: 'garden-fountain', name: 'Bamboo fountain', x: 0.92, y: 0.8, w: 0.15, seats: [[0.79, 0.83]] },
  { id: 'bench', picture: 'garden-bench', name: 'Parasol bench', x: 0.67, y: 0.7, w: 0.23, seats: [[0.67, 0.67]] },
  { id: 'swing', picture: 'garden-swing', name: 'Garden swing', x: 0.13, y: 0.78, w: 0.23, seats: [[0.09, 0.8], [0.2, 0.8]] },
  { id: 'pond', picture: 'garden-pond', name: 'Koi pond', x: 0.45, y: 0.79, w: 0.32, seats: [[0.31, 0.84]] },
  { id: 'maple', picture: 'garden-maple', name: 'Red maple', x: 0.34, y: 0.68, w: 0.27, seats: [[0.46, 0.69]] },
  { id: 'bath', picture: 'garden-bath', name: 'Warm foot bath', x: 0.88, y: 0.985, w: 0.2, seats: [[0.88, 0.94]] },
  { id: 'lights', picture: 'garden-lights', name: 'Garden lights', x: 0.5, y: 0.52, w: 0.9, seats: [[0.66, 0.53]] },
];
