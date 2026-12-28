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
  { id: 'stones', picture: 'garden-stones', name: 'Stepping stones', x: 0.46, y: 0.865, w: 0.2, seats: [[0.5, 0.975]] },
  { id: 'cushion', picture: 'garden-cushion', name: 'Sunny cushion', x: 0.905, y: 0.982, w: 0.15, seats: [[0.905, 0.962]] },
  { id: 'tea', picture: 'garden-tea', name: 'Tea bushes', x: 0.49, y: 0.735, w: 0.21, seats: [[0.36, 0.752]] },
  { id: 'chime', picture: 'garden-chime', name: 'Wind chime', x: 0.95, y: 0.545, w: 0.095, seats: [[0.86, 0.575]] },
  { id: 'lantern', picture: 'garden-lantern', name: 'Stone lantern', x: 0.945, y: 0.75, w: 0.1, seats: [[0.86, 0.772]] },
  { id: 'fountain', picture: 'garden-fountain', name: 'Bamboo fountain', x: 0.74, y: 0.745, w: 0.14, seats: [[0.645, 0.768]] },
  { id: 'bench', picture: 'garden-bench', name: 'Parasol bench', x: 0.16, y: 0.74, w: 0.28, seats: [[0.155, 0.712]] },
  { id: 'swing', picture: 'garden-swing', name: 'Garden swing', x: 0.4, y: 0.555, w: 0.29, seats: [[0.35, 0.532], [0.452, 0.532]] },
  { id: 'pond', picture: 'garden-pond', name: 'Koi pond', x: 0.155, y: 0.945, w: 0.28, seats: [[0.33, 0.915]] },
  { id: 'maple', picture: 'garden-maple', name: 'Red maple', x: 0.115, y: 0.54, w: 0.23, seats: [[0.215, 0.575]] },
  { id: 'bath', picture: 'garden-bath', name: 'Warm foot bath', x: 0.645, y: 0.95, w: 0.16, seats: [[0.765, 0.96]] },
  { id: 'lights', picture: 'garden-lights', name: 'Garden lights', x: 0.67, y: 0.535, w: 0.27, seats: [[0.67, 0.565]] },
];
