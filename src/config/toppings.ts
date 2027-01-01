import type { MixId } from '../shared/types';

/** Toppings that accept a drag from their station or a free swipe on the bowl. */
export function canSwipe(what: MixId): boolean {
  return what === 'sugar' || what === 'sesame' || what === 'lemon' || what === 'berry'
    || what === 'soda' || what === 'chestnut' || what === 'spring';
}
