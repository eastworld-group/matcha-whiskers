import { describe, expect, it } from 'vitest';
import { computeLayout, seatPlace } from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import { guestRise, sealX } from '../src/view/GuestsView';

const { day, guests, effects } = TUNING;

describe('guest motion', () => {
  it('comes up from behind the counter, overshoots and ducks away', () => {
    expect(guestRise('arriving', 0)).toBe(0);
    expect(guestRise('arriving', 0.8)).toBeGreaterThan(1);
    expect(guestRise('arriving', 1)).toBe(guestRise('waiting', 0));
    expect(guestRise('leaving', 0)).toBe(1);
    expect(guestRise('leaving', 1)).toBe(0);
  });

  it('finishes the hops and hearts before the seals land', () => {
    const peak = guests.happyHopSeconds / 2 / day.enjoySeconds;
    expect(guestRise('enjoying', peak)).toBeCloseTo(1 + guests.happyHop);
    const firstStamp = effects.pawAt(0);
    expect(guestRise('enjoying', firstStamp / day.enjoySeconds)).toBe(1);
    expect(guests.heartSeconds + (effects.servedHearts - 1) * guests.heartGap).toBeLessThan(firstStamp);
  });

  it.each([1, 2, 3])('keeps seals on stage with %i seats', (seats) => {
    const room = computeLayout(320, 568, { top: 0, bottom: 0, left: 8, right: 8 }, 2);
    for (let i = 0; i < seats; i++) {
      const place = seatPlace(room, i, seats);
      const x = sealX(place, room.stage.x);
      const radius = place.height * guests.sealSize * (1 + guests.sealDrop) / 2;
      expect(x - radius).toBeGreaterThanOrEqual(room.stage.x);
      expect(x + radius).toBeLessThan(place.x);
    }
  });
});

describe('shared reward cues', () => {
  it.each([1, 2, 3])('lands %i paw stamps before sending coins, all within enjoying', (paws) => {
    for (let i = 1; i < paws; i++) {
      expect(effects.pawAt(i) - effects.pawAt(i - 1)).toBeGreaterThan(guests.sealSeconds);
    }
    expect(effects.coinAt(paws, 0)).toBeGreaterThan(effects.pawAt(paws - 1));
    const last = effects.coinAt(paws, effects.maxCoins - 1);
    expect(last + effects.coinSeconds).toBeLessThan(day.enjoySeconds);
  });

  it('uses no coins for zero and never exceeds the picture pool', () => {
    expect(effects.coinCount(0)).toBe(0);
    expect(effects.coinCount(1)).toBe(1);
    expect(effects.coinCount(TUNING.coins.base)).toBeGreaterThan(1);
    expect(effects.coinCount(1000)).toBe(effects.maxCoins);
  });
});
