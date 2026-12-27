import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { qualityOf } from '../src/logic/foam';
import { StrokeTracker } from '../src/logic/StrokeTracker';
import { circle, GOOD, type Path, SLOW, WILD, zigzag } from './helpers';

/** Runs a path and reports average speed and turns, skipping the first half second. */
function run(path: Path, hz = 60, seconds = 4) {
  const tracker = new StrokeTracker();
  tracker.begin(path(0));
  let turns = 0;
  let total = 0;
  let samples = 0;
  for (let i = 1; i <= seconds * hz; i++) {
    const turned = tracker.move(path(i / hz), 1 / hz);
    if (i / hz <= 0.5) continue;
    if (turned) turns++;
    total += tracker.speed;
    samples++;
  }
  return { tracker, speed: total / samples, turns, turnsPerSecond: turns / (seconds - 0.5) };
}

describe('StrokeTracker', () => {
  it('tells slow, good and wild strokes apart', () => {
    expect(qualityOf(run(SLOW).speed)).toBe('slow');
    expect(qualityOf(run(GOOD).speed)).toBe('good');
    expect(qualityOf(run(WILD, 120).speed)).toBe('wild');
  });

  it('reads speed in bowl widths per second', () => {
    expect(run(GOOD, 120).speed).toBeCloseTo(0.5 * 6, 1);
  });

  it('reads the same motion alike at 30, 60 and 120 Hz', () => {
    const reference = run(GOOD, 120);
    for (const hz of [30, 60]) {
      const other = run(GOOD, hz);
      expect(Math.abs(other.speed / reference.speed - 1)).toBeLessThan(0.06);
      expect(Math.abs(other.turns - reference.turns)).toBeLessThanOrEqual(1);
    }
  });

  it.each([0, 30, 45, 90, 135])('counts every turn of a zigzag at %i degrees', (degrees) => {
    const { turnsPerSecond } = run(zigzag(0.4, 5, (degrees * Math.PI) / 180));
    expect(turnsPerSecond).toBeCloseTo(5, 0);
  });

  it('counts turns in a zigzag that also travels across the bowl', () => {
    const path: Path = (s) => ({ x: 0.5 * Math.cos(Math.PI * 5 * s), y: -0.8 + 0.4 * s });
    expect(run(path).turnsPerSecond).toBeCloseTo(5, 0);
  });

  it('reads circles as good strokes with turns', () => {
    const { speed, turnsPerSecond } = run(circle(0.5, 2));
    expect(qualityOf(speed)).toBe('good');
    expect(turnsPerSecond).toBeGreaterThan(2);
  });

  it('decays to idle when the finger is held still', () => {
    const { tracker } = run(GOOD);
    for (let i = 0; i < 60; i++) tracker.wait(1 / 60);
    expect(qualityOf(tracker.speed)).toBe('idle');
  });

  it('ignores the jump between lifting and touching again', () => {
    const tracker = new StrokeTracker();
    tracker.begin({ x: -0.9, y: 0 });
    tracker.end();
    tracker.wait(0.05);
    tracker.begin({ x: 0.9, y: 0 });
    tracker.move({ x: 0.9, y: 0 }, 1 / 60);
    expect(tracker.speed).toBe(0);
  });

  it('survives zero and very long time steps', () => {
    const tracker = new StrokeTracker();
    tracker.begin({ x: 0, y: 0 });
    tracker.move({ x: 0.1, y: 0 }, 0);
    expect(tracker.speed).toBeCloseTo(0.05 / TUNING.stroke.smoothing, 5);
    tracker.move({ x: 0.9, y: 0 }, 60);
    expect(tracker.speed).toBeLessThan(TUNING.stroke.idleBelow);
  });

  it('ignores trembling', () => {
    expect(run(zigzag(0.02, 8)).turns).toBe(0);
  });

  it('finds even strokes steadier than uneven ones', () => {
    const uneven: Path = (s) => ({ x: 0.5 * Math.cos(Math.PI * (5 * s + 0.9 * Math.sin(5 * s))), y: 0 });
    const even = run(GOOD).tracker.steadiness;
    expect(even).toBeGreaterThan(0.9);
    expect(run(uneven).tracker.steadiness).toBeLessThan(even);
  });
});
