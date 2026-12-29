import type { GardenId, GuestId, HouseId } from '../shared/types';
import type { ArtName } from './art';

export interface Piece {
  readonly id: Exclude<GardenId, HouseId>;
  readonly picture: ArtName;
  readonly name: string;
  /** Where it stands in the painting of the garden: bottom middle, and its width. Shares of the painting. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  /** The painting of its friend, made to fit exactly on this piece. */
  readonly friend: ArtName;
  /** Who is in that painting. Others may like the piece, too. */
  readonly sits: readonly GuestId[];
  /** It throws a shadow on the grass. Flat things do not. */
  readonly shadow: boolean;
  /** The friend stands on the grass itself, so it has a shadow of its own. */
  readonly grounded: boolean;
}

/** Everything the tea garden can get, from the cheapest to the dearest. Costs are in `TUNING.garden`. */
export const GARDEN: readonly Piece[] = [
  { id: 'stones', picture: 'garden-stones', name: 'Stepping stones', x: 0.485, y: 0.885, w: 0.2, friend: 'rest-stones', sits: ['postie'], shadow: false, grounded: false },
  { id: 'cushion', picture: 'garden-cushion', name: 'Sunny cushion', x: 0.895, y: 0.955, w: 0.17, friend: 'rest-cushion', sits: ['mochi'], shadow: true, grounded: false },
  { id: 'tea', picture: 'garden-tea', name: 'Tea bushes', x: 0.455, y: 0.735, w: 0.23, friend: 'rest-tea', sits: ['kasa'], shadow: true, grounded: false },
  { id: 'chime', picture: 'garden-chime', name: 'Wind chime', x: 0.94, y: 0.565, w: 0.105, friend: 'rest-chime', sits: ['ohagi'], shadow: true, grounded: true },
  { id: 'lantern', picture: 'garden-lantern', name: 'Stone lantern', x: 0.935, y: 0.77, w: 0.115, friend: 'rest-lantern', sits: ['kabocha'], shadow: true, grounded: true },
  { id: 'fountain', picture: 'garden-fountain', name: 'Bamboo fountain', x: 0.725, y: 0.765, w: 0.165, friend: 'rest-fountain', sits: ['yuzu'], shadow: true, grounded: true },
  { id: 'bench', picture: 'garden-bench', name: 'Parasol bench', x: 0.165, y: 0.755, w: 0.28, friend: 'rest-bench', sits: ['anko'], shadow: true, grounded: false },
  { id: 'swing', picture: 'garden-swing', name: 'Garden swing', x: 0.405, y: 0.56, w: 0.29, friend: 'rest-swing', sits: ['kuri', 'goma'], shadow: true, grounded: false },
  { id: 'pond', picture: 'garden-pond', name: 'Koi pond', x: 0.16, y: 0.955, w: 0.29, friend: 'rest-pond', sits: ['kumo'], shadow: false, grounded: false },
  { id: 'maple', picture: 'garden-maple', name: 'Red maple', x: 0.125, y: 0.545, w: 0.25, friend: 'rest-maple', sits: ['sakura'], shadow: true, grounded: true },
  { id: 'bath', picture: 'garden-bath', name: 'Warm foot bath', x: 0.675, y: 0.965, w: 0.19, friend: 'rest-bath', sits: ['yuki'], shadow: true, grounded: false },
  { id: 'lights', picture: 'garden-lights', name: 'Garden lights', x: 0.68, y: 0.55, w: 0.26, friend: 'rest-lights', sits: ['tako'], shadow: false, grounded: true },
];

/** One piece of the old tea house, in the same painting. */
export interface HousePiece {
  readonly id: HouseId;
  readonly picture: ArtName;
  readonly name: string;
  /** A few words for the card, instead of who likes it. */
  readonly about: string;
  /** It can be bought from the evening of this day on. */
  readonly from: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
}

/** What the tea house gets once the garden has everything else to offer. From the evening of `TUNING.garden.house` on, from the cheapest to the dearest. */
export const HOUSE: readonly HousePiece[] = [
  { id: 'porch', from: 39, picture: 'house-porch', name: 'Sunny porch', about: 'Two low tables, and room for old friends', x: 0.551, y: 0.346957, w: 0.484 },
  { id: 'noren', from: 40, picture: 'house-curtain', name: 'Blue door curtain', about: 'It says: we are open. Almost.', x: 0.552, y: 0.254783, w: 0.174 },
  { id: 'eaves', from: 42, picture: 'house-lamps', name: 'Lanterns at the door', about: 'So that nobody walks past in the dark', x: 0.551, y: 0.275652, w: 0.272 },
  { id: 'counter', from: 44, picture: 'house-counter', name: 'Tea counter', about: 'Grandpa always wanted one this long', x: 0.552, y: 0.32087, w: 0.138 },
  { id: 'hearth', from: 46, picture: 'house-stove', name: 'The old hearth', about: 'There is smoke over the roof again', x: 0.381, y: 0.136522, w: 0.066 },
  { id: 'cherry', from: 49, picture: 'house-tree', name: 'Cherry tree', about: 'They planted one the year they met', x: 0.8735, y: 0.391304, w: 0.239 },
  { id: 'sign', from: 50, picture: 'house-sign', name: 'The golden whisk', about: 'One can see it all the way from the road', x: 0.5495, y: 0.096522, w: 0.141 },
];
