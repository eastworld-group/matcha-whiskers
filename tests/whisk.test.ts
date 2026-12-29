import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAYS, EXTRAS, PARTS } from '../src/config/content';
import { TUNING } from '../src/config/tuning';
import { loadProgress, portableGame, saveProgress } from '../src/game/save';
import { fromCode, toCode } from '../src/game/saveCode';
import type { Progress } from '../src/logic/DayRun';
import { StrokeTracker } from '../src/logic/StrokeTracker';
import { foamRate, qualityOf, splashLimit } from '../src/logic/foam';
import { zigzag } from './helpers';
import { MENU, Robot } from './robot';

const { power } = TUNING.upgrades.whisk;
const shop = EXTRAS.find(extra => extra.id === 'whisk')!;
const evening = (whisk: number): Progress => ({
  day: 1, evening: true, best: { 1: 3 }, upgrades: { whisk }, coins: 5000, learned: MENU,
});

function bought(level = 1) {
  const robot = new Robot(evening(level - 1), 0.9);
  expect(robot.run.buy('whisk')).toBe(true);
  robot.run.playAgain();
  return robot;
}

// One guest, no helpers, no lanterns. Read after the move, as the turn event on
// the frame which fills the ring can arrive just after the stage event.
function measure(level: number, speed: number) {
  const plain = { ...DAYS[0]!, guests: [DAYS[0]!.guests[0]!] };
  const robot = new Robot({ ...evening(level), evening: false }, 0.9, 0.35, [plain], zigzag(0.5, speed));
  const { bowl } = robot.now;
  let start = 0;
  let turns = 0;
  const rings: { seconds: number; turns: number }[] = [];
  robot.bus.on('stroke', () => turns++);
  robot.playDay(() => {
    if (bowl.whisking && !start) start = robot.ms;
    if (bowl.foamStage === TUNING.serve.done + rings.length) {
      rings.push({ seconds: (robot.ms - start) / 1000, turns });
    }
    return rings.length === 2;
  });
  expect(rings).toHaveLength(2);
  return rings;
}

describe('a half-bowl stroke at 60 Hz', () => {
  it('saves more than the hand speed spread on the first three steps and keeps real turns through Shade', () => {
    const normal = power.map((_, level) => measure(level, 4));
    for (const [level, rings] of normal.entries()) {
      expect(rings[0]!.turns).toBeGreaterThan(0);
      expect(rings[1]!.turns).toBeGreaterThanOrEqual(4);
      if (!level) continue;
      const previous = normal[level - 1]!;
      const slow = measure(level - 1, 3.4);
      const quick = measure(level - 1, 4.6);
      for (const [i, ring] of rings.entries()) {
        const saved = previous[i]!.seconds - ring.seconds;
        const spread = Math.abs(slow[i]!.seconds - quick[i]!.seconds);
        expect(saved).toBeGreaterThan(level <= 3 ? 1.25 * spread : 0);
        expect(ring.turns).toBeLessThanOrEqual(previous[i]!.turns);
      }
    }
    console.table(normal.map(([green, gold], level) => ({
      whisk: shop.steps![level]!.name, green: green!.seconds.toFixed(2), greenTurns: green!.turns,
      gold: gold!.seconds.toFixed(2), goldTurns: gold!.turns,
    })));
  });

  it('quotes the gain over the whisk on the left, on two short lines', () => {
    for (const [i, effect] of shop.effects.entries()) {
      const percent = Math.round(100 * (power[i + 1]! / power[i]! - 1));
      const lines = effect.split('\n');
      expect(lines).toHaveLength(2);
      expect(lines[0]).toBe(`Foams ${percent}% faster`);
      expect(lines[1]!.length).toBeGreaterThan(0);
    }
  });

  it('forgives more wobble at each step without changing turn detection', () => {
    const scores = power.map((_, level) => {
      const tracker = new StrokeTracker();
      tracker.level = level;
      const left = { x: -0.5, y: 0 };
      const right = { x: 0.5, y: 0 };
      tracker.begin(left);
      tracker.move(right, 0.2);
      expect(tracker.move(left, 0.2)).toBe(true);
      expect(tracker.move(right, 0.4)).toBe(true);
      expect(tracker.move(left, 0.2)).toBe(true);
      return tracker.steadiness;
    });
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1]!);
  });

  it('moves the wild boundary, including the rate penalty, with each step', () => {
    for (let level = 1; level < power.length; level++) {
      const speed = splashLimit(level);
      expect(qualityOf(speed, level)).toBe('good');
      expect(qualityOf(speed, level - 1)).toBe('wild');
      expect(foamRate(speed, 1, level)).toBeGreaterThan(foamRate(speed, 1, level - 1));
    }
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('the first bowl in service', () => {
  it('saves the purchase before the evening event, skips Grandma and resumes the exact two marks', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('location', { search: '' });
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, data: string) => storage.set(key, data),
    });
    loadProgress();
    const buyer = new Robot(evening(0));
    buyer.bus.on('upgraded', () => expect(saveProgress(buyer.run.progress)).toBe('saved'));
    expect(buyer.run.buy('whisk')).toBe(true);
    const robot = new Robot(loadProgress(), 0.9);
    expect(robot.now.bowl.oldFoam).toBeNull();
    expect(robot.run.visit(1)).toBe(true);
    while (robot.now.screen === 'story') robot.run.tellMore();
    expect(robot.now.tasting).toBe('make');
    expect(robot.now.bowl.oldFoam).toBeNull();
    robot.playDay(); // Finish the tasting and skip the rest of its scene.
    robot.playDay(() => robot.now.bowl.foam > 0.3);
    const { foam, oldFoam } = robot.now.bowl;
    expect(oldFoam).toBeGreaterThan(0);
    expect(oldFoam).toBeCloseTo(foam / power[1], 9);
    expect(saveProgress(robot.run.progress)).toBe('saved');
    const back = new Robot(loadProgress(), 0.9);
    expect(back.run.resumed).toBe(true);
    expect(back.now.bowl).toMatchObject({ foam, oldFoam, whiskLevel: 1 });
    back.playDay(() => back.now.bowl.foamStage === 3);
    expect(back.now.bowl.oldFoam).toBeCloseTo(back.now.bowl.foam / power[1], 9);
    expect(back.run.send(back.ms)).toBe(true);
    expect(back.now.bowl.oldFoam).toBeNull();
    expect(back.run.progress.oldFoam).toBeUndefined();
    back.wait(1);
    expect(back.now.bowl).toMatchObject({ phase: 'sift', oldFoam: null, whiskLevel: 1 });
  });

  it('keeps both marks still under a resting finger, then consumes the comparison on a real pour-out', () => {
    const robot = bought(6);
    const { bowl } = robot.now;
    robot.playDay(() => bowl.foam > 0.25);
    const { oldFoam, foam } = bowl;
    robot.wait(1);
    robot.run.move(bowl.whisk, robot.ms);
    expect(bowl).toMatchObject({ oldFoam, foam });
    robot.run.release(robot.ms);
    expect(robot.run.pourOut(robot.ms)).toBe(false);
    expect(bowl.oldFoam).toBe(oldFoam);
    expect(robot.run.pourOut(robot.ms)).toBe(true);
    expect(bowl.oldFoam).toBeNull();
    expect(new Robot(robot.run.progress).now.bowl.oldFoam).toBeNull();
  });

  it('ends when parked and stays gone after reloading', () => {
    const robot = bought(2);
    robot.playDay(() => robot.now.bowl.foamStage === 2);
    expect(robot.now.bowl.oldFoam).toBeGreaterThan(0);
    expect(robot.run.tapTray(0, robot.ms)).toBe(true);
    expect(robot.now.bowl.oldFoam).toBeNull();
    const back = new Robot(robot.run.progress);
    expect(back.now.trays[0]?.item).toBe('usucha');
    expect(back.now.bowl.oldFoam).toBeNull();
  });

  it('tracks the actual previous tool on uneven, splashy strokes with both party and hum, without extra rewards', () => {
    const robot = bought(4);
    robot.playDay(() => robot.now.bowl.phase === 'whisk' && robot.now.target >= 0);
    const saved = robot.run.progress;
    const now = saved.now!;
    const kept = { ...saved, now: { ...now, numbers: { ...now.numbers, partyTime: TUNING.party.seconds } } };
    const quiet = structuredClone(saved);
    now.guests[0]!.habit = 'hum';
    const current = new Robot(kept);
    const plain = new Robot(quiet);
    const previous = new Robot({ ...kept, upgrades: { whisk: 3 }, oldFoam: undefined });
    const control = new Robot({ ...kept, oldFoam: undefined });
    const stages: number[] = [];
    current.bus.on('foamStage', ({ stage }) => stages.push(stage));
    const path = zigzag(0.85, 8);
    for (const r of [current, previous, control, plain]) r.run.press(path(0), r.ms);
    for (let frame = 1; frame <= 100; frame++) {
      const seconds = frame / 60;
      const point = path(seconds + 0.035 * Math.sin(seconds * 18));
      for (const r of [current, previous, control, plain]) {
        r.wait(1 / 60);
        r.run.move(point, r.ms);
      }
      const { oldFoam, foam } = current.now.bowl;
      expect(oldFoam).toBeCloseTo(previous.now.bowl.foam, 10);
      expect(oldFoam).toBeLessThanOrEqual(foam);
      expect(foam).toBe(control.now.bowl.foam);
      if (frame === 10) expect(foam).toBeCloseTo(plain.now.bowl.foam * TUNING.party.foam * TUNING.habits.hum, 9);
    }
    expect(stages).toEqual([1, 2, 3]);
    for (const r of [current, control]) {
      expect(r.run.send(r.ms)).toBe(true);
      r.wait(15);
    }
    expect(current.now.earned).toBeGreaterThan(0);
    expect(current.run.progress).toEqual(control.run.progress);
  });

  it('does not infer a purchase from the level in an older save or code', () => {
    const old = evening(5);
    for (const saved of [old, fromCode(toCode(portableGame(old))) as Progress]) {
      const robot = new Robot(saved);
      robot.run.playAgain();
      robot.playDay(() => robot.now.bowl.foam > 0);
      expect(robot.now.bowl).toMatchObject({ whiskLevel: 5, oldFoam: null });
    }
  });
});

it('keeps the day 9 goal attainable by pairing the bowls deliberately with the Fine whisk', () => {
  const upgrades = Object.fromEntries(PARTS.filter(part => DAYS.slice(0, 9).some(day => day.needs === part.id)).map(part => [part.id, 1]));
  const robot = new Robot({
    day: 9, evening: false, coins: 0, best: {}, learned: MENU,
    upgrades: { ...upgrades, whisk: 2, shoes: 2, sobaSkill: 1, grillUp: 2, kitty: 1 },
  }, 0.9, 0.35, DAYS, zigzag(0.5, 4));
  robot.usePairs = true;
  robot.playDay();
  expect(robot.pairs).toBeGreaterThanOrEqual(robot.now.goal.count);
  expect(robot.now.stars).toBe(3);
});
