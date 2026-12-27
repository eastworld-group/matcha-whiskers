import { TUNING } from '../config/tuning';
import type { GuestSnapshot } from '../shared/types';

/** Coins that were paid but are still flying to the purse. */
export function coinsInTheAir(guests: readonly GuestSnapshot[]): number {
  const { effects, day } = TUNING;
  let flying = 0;
  for (const { stage, progress, paws, coins } of guests) {
    if (stage !== 'enjoying') continue;
    const landed = effects.coinAt(paws, effects.coinCount(coins) - 1) + effects.coinSeconds;
    if (progress * day.enjoySeconds < Math.min(landed, day.enjoySeconds)) flying += coins;
  }
  return flying;
}
