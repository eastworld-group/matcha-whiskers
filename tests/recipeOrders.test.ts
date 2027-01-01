import { expect, it } from 'vitest';
import { ordersFor } from '../src/view/RecipeView';

it('counts unsent items on visible slips without revealing future orders', () => {
  const drink = { item: 'usucha', sent: false, served: false } as const;
  const order = [drink, { ...drink, item: 'dango' as const }];
  const guest = { stage: 'waiting', thinking: false, order } as const;
  const guests = [
    guest, { ...guest, order: [drink, { ...drink, sent: true }] }, { ...guest, thinking: true },
    { ...guest, stage: 'walking' }, { ...guest, stage: 'line' }, { ...guest, stage: 'leaving' },
  ] as const;
  expect(ordersFor('usucha', guests)).toBe(2);
  expect(ordersFor('dango', guests)).toBe(1);
  expect(ordersFor('latte', guests)).toBe(0);
});
