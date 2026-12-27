import { describe, expect, it, vi } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';

describe('EventBus', () => {
  it('delivers payloads and stops after unsubscribe', () => {
    const bus = new EventBus<GameEvents>();
    const handler = vi.fn();
    const off = bus.on('foamStage', handler);
    bus.emit('foamStage', { stage: 2 });
    off();
    bus.emit('foamStage', { stage: 3 });
    expect(handler.mock.calls).toEqual([[{ stage: 2 }]]);
  });

  it('is safe when a handler removes itself', () => {
    const bus = new EventBus<GameEvents>();
    const later = vi.fn();
    const off = bus.on('replay', () => off());
    bus.on('replay', later);
    bus.emit('replay', undefined);
    expect(later).toHaveBeenCalledOnce();
  });
});

describe('tuning', () => {
  it('keeps speeds and foam stages in order', () => {
    const { stroke, foam, pour } = TUNING;
    expect(stroke.idleBelow).toBeLessThan(stroke.goodFrom);
    expect(stroke.goodFrom).toBeLessThan(stroke.splashAbove);
    expect([...foam.stages].sort((a, b) => a - b)).toEqual([...foam.stages]);
    expect(foam.rateGood).toBeGreaterThan(foam.rateSlow);
    expect(foam.rateGood).toBeGreaterThan(foam.rateWild);
    expect(pour.minimum).toBeLessThan(pour.fillLine - pour.nearRange);
  });
});
