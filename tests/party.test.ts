import { describe, expect, it } from 'vitest';
import { DAY_SOUND, PARTY_LOOK, coinCount, lanternCount, lanternTarget, stagger } from '../src/config/partyTuning';
import { arc } from '../src/view/PartyView';

const { lamps, spark, coin, happy } = PARTY_LOOK;

describe('reward paths', () => {
  it('starts and ends at the anchors even for a long flight from the grill', () => {
    expect(arc(600, 30, -spark.lift, 0)).toBe(600);
    expect(arc(600, 30, -spark.lift, 1)).toBe(30);
    expect(arc(40, 244, spark.bend, 0.5)).toBe(142 + spark.bend);
  });

  it('lifts coins above the straight route and fans to either side', () => {
    expect(arc(300, 34, -coin.lift, 0.5)).toBe(167 - coin.lift);
    expect(arc(100, 100, -coin.spread, 0.25)).toBeLessThan(100);
    expect(arc(100, 100, coin.spread, 0.75)).toBeGreaterThan(100);
  });
});

describe('lantern destinations in event order', () => {
  it('reserves separate shades before any of the stars lands', () => {
    const targets = [0, 1, 2].map(i => lanternTarget(2 + i, false));
    expect(targets).toEqual([2, 3, 4]);
    expect(stagger(2, spark.gap)).toBeLessThan(spark.seconds);
    expect(DAY_SOUND.scale).toHaveLength(lamps.count);
  });

  it('ends one shade sooner with the big light on the truck', () => {
    const count = lanternCount(1);
    expect([lanternCount(0), count]).toEqual([lamps.count, lamps.count - 1]);
    expect(lanternTarget(count - 1, false, count)).toBe(count - 1);
    expect(lanternTarget(count, false, count)).toBe(count - 1);
    expect(lanternTarget(count, true, count)).toBe(count - 2);
  });

  it('keeps the fifth destination while the party banks the next four', () => {
    const flying = [lanternTarget(4, false)];
    let cursor = 0;
    for (let i = 0; i < 6; i++) {
      const target = lanternTarget(cursor, true);
      flying.push(target);
      cursor = target + 1;
    }
    expect(flying).toEqual([4, 0, 1, 2, 3, 3, 3]);
    expect(lanternTarget(cursor, false)).toBe(4);
  });

  it('staggers launches by 90 ms and takes 450 ms per flight', () => {
    expect(stagger(0, spark.gap)).toBe(0);
    expect(stagger(1, spark.gap)).toBeCloseTo(0.09);
    expect(stagger(2, spark.gap) + spark.seconds).toBeCloseTo(0.63);
    expect(stagger(2, happy.gap)).toBeCloseTo(0.24);
    expect(stagger(4, lamps.gap)).toBeCloseTo(0.26);
  });
});

describe('purse', () => {
  it.each([[0, 0], [1, 4], [15, 4], [16, 6], [23, 6], [24, 8], [44, 8]])(
    'represents %i coins with %i pictures', (amount, count) => {
      expect(coinCount(amount)).toBe(count);
    },
  );
  it('fits simultaneous clears and lands the last clink before the amount fades', () => {
    const count = coinCount(1000);
    expect(count * 3).toBeLessThanOrEqual(coin.pool);
    expect(count).toBeLessThanOrEqual(DAY_SOUND.coins.notes.length);
    expect(stagger(count - 1, coin.gap) + coin.seconds).toBeLessThan(coin.life);
  });
});
