import { describe, expect, it } from 'vitest';
import { TUNING } from '../src/config/tuning';
import { circle, GOOD, Player, type Path, SLOW, WILD, zigzag } from './helpers';

const { pour, foam, splash, serve } = TUNING;

function foamAfter(path: Path, seconds: number, hz = 60): number {
  return new Player().toWhisk().whisk(path, seconds, hz).now.foam;
}

describe('sifting and pouring', () => {
  it('moves on to pouring after the last tap', () => {
    const player = new Player();
    for (let i = 1; i <= TUNING.sift.taps; i++) {
      expect(player.now.phase).toBe('sift');
      player.tap();
      expect(player.now.powder).toBeCloseTo(i / TUNING.sift.taps);
    }
    expect(player.now.phase).toBe('pour');
    expect(player.now.water).toBe(0);
  });

  it('gives the happy cue only near the line', () => {
    expect(new Player().sift().pour(pour.fillLine).events('pourEnd')[0]!.payload).toMatchObject({ nearLine: true });
    expect(new Player().sift().pour(pour.minimum + 0.05).events('pourEnd')[0]!.payload).toMatchObject({ nearLine: false });
  });

  it('lets the player hold again below the minimum', () => {
    const player = new Player().sift().pour(pour.minimum / 2);
    expect(player.now.phase).toBe('pour');
    player.pour(pour.minimum);
    expect(player.now.phase).toBe('whisk');
    expect(player.now.water).toBeCloseTo(pour.minimum * 1.5, 1);
  });

  it('caps at full and lets the same finger whisk on', () => {
    const player = new Player().sift();
    player.session.press({ x: 0, y: 0 }, player.ms);
    player.wait(pour.secondsToFull + 1);
    expect(player.now).toMatchObject({ water: 1, phase: 'whisk', whisking: false });
    expect(player.events('pourEnd')).toHaveLength(1);
    player.session.move({ x: 0.5, y: 0 }, player.ms);
    expect(player.now.whisking).toBe(true);
    expect(player.now.strokeSpeed).toBe(0);
  });

  it('does not pour while the page was hidden', () => {
    const player = new Player().sift();
    player.session.press({ x: 0, y: 0 }, player.ms);
    player.session.step(player.ms + 60_000);
    expect(player.now.water).toBeLessThan(0.1);
  });
});

describe('whisking', () => {
  it('rewards good strokes most, and slow or wild ones a little', () => {
    const good = foamAfter(GOOD, 5);
    const slow = foamAfter(SLOW, 5);
    const wild = foamAfter(WILD, 5, 120);
    expect(good).toBeGreaterThan(wild * 1.5);
    expect(good).toBeGreaterThan(slow * 1.5);
    expect(slow).toBeGreaterThan(0.05);
    expect(wild).toBeGreaterThan(0.05);
  });

  it('builds some foam from circles', () => {
    expect(foamAfter(circle(0.5, 2), 5)).toBeGreaterThan(0.2);
  });

  it.each([GOOD, SLOW, WILD, zigzag(0.6, 5, 1)])('gives nearly the same foam at 30, 60 and 120 Hz (%#)', (path) => {
    const reference = foamAfter(path, 6, 120);
    for (const hz of [30, 60]) expect(Math.abs(foamAfter(path, 6, hz) / reference - 1)).toBeLessThan(0.08);
  });

  it('gives the same foam when positions arrive in bursts', () => {
    const player = new Player().toWhisk();
    const start = player.ms;
    player.session.press(GOOD(0), start);
    for (let frame = 1; frame <= 6 * 30; frame++) {
      const frameStart = start + ((frame - 1) * 1000) / 30;
      for (let i = 1; i <= 4; i++) {
        const at = frameStart + (i * 1000) / 120;
        player.session.move(GOOD((at - start) / 1000), at);
      }
      player.session.step(start + (frame * 1000) / 30);
    }
    expect(Math.abs(player.now.foam / foamAfter(GOOD, 6, 120) - 1)).toBeLessThan(0.03);
  });

  it('reaches silky foam in 3 to 6 seconds of steady quick strokes', () => {
    const player = new Player().toWhisk();
    const start = player.ms;
    player.whisk(GOOD, 25);
    const silky = player.events('foamStage')[2]!;
    expect((silky.ms - start) / 1000).toBeGreaterThan(3);
    expect((silky.ms - start) / 1000).toBeLessThan(6);
  });

  it('never loses foam, and announces each stage once and in order', () => {
    const player = new Player().toWhisk();
    let previous = 0;
    const check = () => {
      expect(player.now.foam).toBeGreaterThanOrEqual(previous);
      previous = player.now.foam;
    };
    player.whisk(GOOD, 8, 60, check).whisk(WILD, 4, 60, check).wait(3).whisk(SLOW, 4, 60, check).whisk(GOOD, 20, 60, check);
    expect(player.events('foamStage').map((e) => e.payload)).toEqual([{ stage: 1 }, { stage: 2 }, { stage: 3 }]);
  });

  it('goes idle when the finger is held still, and stops building foam', () => {
    const player = new Player().toWhisk();
    player.session.press(GOOD(0), player.ms);
    for (let i = 1; i <= 120; i++) {
      player.ms += 1000 / 60;
      player.session.move(GOOD(i / 60), player.ms);
    }
    player.wait(1);
    const settled = player.now.foam;
    expect(player.now).toMatchObject({ strokeQuality: 'idle', whisking: true });
    player.wait(2);
    expect(player.now.foam).toBe(settled);
  });

  it('splashes only when wild, with a rest between splashes', () => {
    expect(new Player().toWhisk().whisk(GOOD, 4).events('splash')).toHaveLength(0);
    const splashes = new Player().toWhisk().whisk(WILD, 4, 120).events('splash');
    expect(splashes.length).toBeGreaterThan(2);
    for (let i = 1; i < splashes.length; i++) {
      expect(splashes[i]!.ms - splashes[i - 1]!.ms).toBeGreaterThanOrEqual(splash.cooldown * 1000 - 1);
    }
  });

  it('keeps the whisk at the rim when the finger leaves the bowl', () => {
    const player = new Player().toWhisk();
    player.session.press({ x: 0.2, y: -0.3 }, player.ms);
    expect(player.now.whisk).toEqual({ x: 0.2, y: -0.3 });
    player.session.move({ x: 6, y: 8 }, player.ms + 16);
    expect(player.now.whisk.x).toBeCloseTo(0.6);
    expect(player.now.whisk.y).toBeCloseTo(0.8);
  });

  it('does not count the jump after lifting as movement', () => {
    const player = new Player().toWhisk();
    for (let i = 0; i < 40; i++) {
      const at = { x: i % 2 ? 0.9 : -0.9, y: 0 };
      player.session.press(at, player.ms);
      player.wait(0.05);
      player.session.release(player.ms);
    }
    expect(player.now).toMatchObject({ foam: 0, strokeSpeed: 0 });
    expect(player.events('stroke')).toHaveLength(0);
  });

  it('copes with late and repeated times', () => {
    const player = new Player().toWhisk();
    player.session.press({ x: 0, y: 0 }, player.ms);
    player.session.move({ x: 0.2, y: 0 }, player.ms - 50);
    player.session.move({ x: 0.3, y: 0 }, player.ms);
    expect(Number.isFinite(player.now.strokeSpeed)).toBe(true);
    expect(player.now.foam).toBe(0);
  });
});

describe('whisking on a real phone', () => {
  /** Readings and frames each keep their own beat, and frames may see readings late. */
  function play(path: Path, hz: number, fps: number, lagMs: number, seconds = 6): Player {
    const player = new Player().toWhisk();
    const start = player.ms;
    player.session.press(path(0), start);
    let next = 1;
    for (let frame = 1; frame <= seconds * fps; frame++) {
      const seen = (frame * 1000) / fps;
      for (; (next * 1000) / hz <= seen + 1e-6; next++) {
        player.ms = start + (next * 1000) / hz;
        player.session.move(path(next / hz), player.ms);
      }
      player.session.step(start + seen + lagMs);
    }
    return player;
  }
  /** Even strokes at one constant speed, in bowl widths per second. */
  const even = (speed: number): Path => (s) => ({ x: 0.8 * (2 * Math.abs(((s * speed) / 0.8) % 2 - 1) - 1), y: 0 });

  it.each([3, 6.2, 8])('frame timing never changes strokes at speed %s', (speed) => {
    const reference = play(even(speed), 60, 60, 0);
    for (const [fps, lag] of [[60, 8], [60, 16], [120, 4], [30, 0]] as const) {
      const other = play(even(speed), 60, fps, lag);
      expect(other.now.foam).toBeCloseTo(reference.now.foam, 6);
      expect(other.events('splash')).toHaveLength(reference.events('splash').length);
      expect(other.events('stroke')).toHaveLength(reference.events('stroke').length);
    }
  });

  it('forgets the rhythm when the player only makes one-way swipes', () => {
    const player = new Player().toWhisk().whisk(GOOD, 3);
    expect(player.now.steadiness).toBeGreaterThan(0.9);
    for (let i = 0; i < 20; i++) player.whisk((s) => ({ x: -0.75 + s * 15, y: 0 }), 0.1).wait(0.1);
    expect(player.now.steadiness).toBeLessThan(0.65);
  });

  it('builds no foam after the finger lifts', () => {
    const player = new Player().toWhisk().whisk(GOOD, 2);
    const lifted = player.now.foam;
    expect(player.wait(1).now.foam).toBe(lifted);
    expect(player.now.strokeQuality).toBe('idle');
  });

  it('builds no foam from a repeated position', () => {
    const player = new Player().toWhisk().whisk(GOOD, 2);
    const at = { ...player.now.whisk };
    player.session.press(at, player.ms);
    const before = player.now.foam;
    player.session.move(at, player.ms + 100);
    expect(player.now.foam).toBe(before);
  });

  it('lets the player go on pouring after an interruption', () => {
    const player = new Player().sift();
    player.session.press({ x: 0, y: 0 }, player.ms);
    player.wait(pour.secondsToFull * (pour.minimum + 0.05));
    player.session.cancel(player.ms);
    expect(player.now.phase).toBe('pour');
    expect(player.events('pourEnd').at(-1)!.payload).toMatchObject({ nearLine: false });
    const kept = player.now.water;
    player.wait(1);
    expect(player.now.water).toBe(kept);
    player.pour(0.1);
    expect(player.now.phase).toBe('whisk');
  });
});

describe('serving', () => {
  it.each([
    [0, 0, 1],
    [1, foam.stages[0], 1],
    [2, foam.stages[1], 2],
    [3, foam.stages[2], 3],
  ])('serves at stage %i', (stage, needed, paws) => {
    const player = new Player().toWhisk();
    while (player.now.foam < needed) player.whisk(GOOD, 0.5);
    expect(player.session.serve(player.ms)).toBe(true);
    expect(player.events('served').map((e) => e.payload)).toEqual([{ paws, foamStage: stage }]);
    expect(player.now).toMatchObject({ phase: 'served', whisking: false });
    expect(player.session.serve(player.ms)).toBe(false);
  });

  it('cannot serve before whisking', () => {
    const player = new Player();
    expect(player.session.serve(player.ms)).toBe(false);
    player.sift();
    expect(player.session.serve(player.ms)).toBe(false);
  });

  it('lets the player keep whisking after silky foam', () => {
    const player = new Player().toWhisk().whisk(GOOD, 25);
    const strokes = player.events('stroke').length;
    player.whisk(GOOD, 5);
    expect(player.now).toMatchObject({ phase: 'whisk', foam: 1, foamStage: 3 });
    expect(player.events('stroke').length).toBeGreaterThan(strokes + 20);
    expect(player.events('foamStage')).toHaveLength(3);
  });

  it('replays from a clean bowl with one tap', () => {
    const player = new Player().toWhisk().whisk(GOOD, 6);
    player.session.serve(player.ms);
    player.tap();
    expect(player.now.phase).toBe('served');
    player.wait(serve.replayDelay);
    player.tap();
    expect(player.events('replay')).toHaveLength(1);
    expect(player.now).toEqual(new Player().now);
    const again = player.toWhisk().whisk(GOOD, 4).now.foam;
    expect(again).toBeCloseTo(foamAfter(GOOD, 4), 5);
  });
});

describe('milk and ice', () => {
  const ready = () => {
    const player = new Player().sift();
    player.session.press({ x: 0, y: 0 }, player.ms);
    player.wait(TUNING.pour.secondsToFull * TUNING.pour.fillLine);
    player.session.release(player.ms);
    expect(player.now.phase).toBe('whisk');
    return player;
  };
  const draw = (player: Player, seconds: number) => {
    const dabs: { x: number; y: number }[] = [];
    player.bus.on('milk', ({ at }) => dabs.push(at));
    player.session.press({ x: -0.5, y: 0 }, player.ms);
    const steps = Math.round(seconds * 60);
    for (let i = 1; i <= steps; i++) {
      player.wait(1 / 60);
      player.session.move({ x: -0.5 + i / steps, y: 0 }, player.ms);
    }
    player.session.release(player.ms);
    return dabs;
  };

  it('lets the player draw one unbroken line of milk', () => {
    const player = ready();
    expect(player.session.takeMilk(player.ms)).toBe(true);
    const dabs = draw(player, 1);
    expect(dabs.length).toBeGreaterThan(15);
    for (let i = 1; i < dabs.length; i++) {
      expect(Math.hypot(dabs[i]!.x - dabs[i - 1]!.x, dabs[i]!.y - dabs[i - 1]!.y)).toBeLessThan(TUNING.milk.dabEvery * 2);
    }
    expect(player.now.milk).toBeCloseTo(1 / TUNING.milk.secondsToEmpty, 1);
    expect(player.now.pouringMilk).toBe(false);
  });

  it('stops when the jug is empty, and the drink can be served', () => {
    const player = ready();
    player.session.takeMilk(player.ms);
    draw(player, TUNING.milk.secondsToEmpty + 1);
    expect(player.now.milk).toBe(1);
    expect(player.session.serve(player.ms)).toBe(true);
  });

  it('takes a few ice cubes, and starts the next bowl clean', () => {
    const player = ready();
    for (let i = 0; i < TUNING.ice.most; i++) expect(player.session.dropIce(player.ms)).toBe(true);
    expect(player.session.dropIce(player.ms)).toBe(false);
    player.session.restart();
    expect(player.now).toMatchObject({ ice: 0, milk: 0, phase: 'sift' });
    expect(player.session.dropIce(player.ms)).toBe(false);
    expect(player.session.takeMilk(player.ms)).toBe(false);
  });
});
