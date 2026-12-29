import { describe, expect, it } from 'vitest';
import { PARTS } from '../src/config/content';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import type { Progress } from '../src/logic/DayRun';
import { StoryAct } from '../src/logic/StoryAct';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';
import { MENU, Robot } from './robot';

const centre = { x: 0, y: 0 };
const outside = { x: 2, y: 0 };
const { act } = TUNING;

describe.each(['wash', 'warm', 'whisk'] as const)('%s by hand', what => {
  it('follows a gentle paw, never takes anything back and waits at the second cup', () => {
    const job = new StoryAct(what, new EventBus());
    const state = job.snapshot;
    job.press(outside, 0);
    expect(state.held).toBe(false);
    let seconds = 0;
    const position = (t: number) => what === 'wash'
      ? { x: 0.6 * Math.cos(t * 4), y: 0.6 * Math.sin(t * 4) }
      : what === 'warm' ? centre : { x: 0.6 * Math.sin(t * 6), y: 0 };
    for (let piece = 0; piece < (what === 'whisk' ? 1 : 2); piece++) {
      expect(state).toMatchObject({ piece, held: false, done: false, progress: piece / 2 });
      job.press(position(seconds), seconds * 1000);
      while (state.held && seconds < 15) {
        seconds += 1 / 60;
        const before = state.progress;
        job.move(position(seconds), seconds * 1000);
        job.step(1 / 60);
        expect(state.progress).toBeGreaterThanOrEqual(before);
      }
      if (!state.done) {
        job.move(centre, seconds * 1000);
        job.step(0.1);
        expect(state.progress).toBe(0.5);
      }
    }
    expect(seconds).toBeGreaterThanOrEqual(8);
    expect(seconds).toBeLessThanOrEqual(what === 'whisk' ? 12 : 14);
    expect(state).toMatchObject({ progress: 1, done: true, held: false });
  });

  it('also takes taps, ignores a cancelled finger and finishes once', () => {
    const bus = new EventBus<GameEvents>();
    const events: GameEvents['act'][] = [];
    bus.on('act', event => events.push(event));
    const job = new StoryAct(what, bus);
    job.press(centre, 0);
    job.cancel();
    job.release(100);
    job.tap(outside);
    expect(job.snapshot.progress).toBe(0);
    for (let i = 0; i <= act.taps; i++) job.tap(centre);
    expect(job.snapshot.done).toBe(true);
    expect(events.filter(e => e.progress === 1)).toHaveLength(1);
    expect(job.step(1)).toBe(false);
    expect(job.step(0.21)).toBe(true);
  });
});

const cues = [
  [11, false, 6, 7, 'letter', 'wash'],
  [12, true, 5, 7, 'bowls', 'whisk'],
  [14, true, 2, 3, 'lodge', 'warm'],
  [16, true, 0, 6, 'fog', 'whisk'],
] as const;

function saved(day: number, evening: boolean, line: number, lines: number): Progress {
  return {
    day, evening, unread: true, line, lines, coins: 824, learned: MENU, best: { 9: 2, ...(evening && { [day]: 3 }) },
    upgrades: Object.fromEntries(PARTS.map(({ id }) => [id, 1])), made: { usucha: 37 }, guests: 32,
    tonight: { earned: 124, seals: 3, have: 5, foam: 4, hearts: 7, foamOf: 3, heartsOf: 6 },
  };
}

function tap(r: Robot): void {
  r.run.press(centre, r.ms);
  r.wait(0.08);
  r.run.release(r.ms);
}

describe.each(cues)('day %i', (day, evening, line, lines, shot, what) => {
  const before = saved(day, evening, line, lines);
  it('opens from the previous edition, holds the result and goes on without another tap', () => {
    const r = new Robot(before);
    const story = (evening ? ENDINGS : STORY)[day]!;
    expect(story[line]).toMatchObject({ shot, act: what });
    expect(r.now).toMatchObject({ screen: 'story', storyLine: line, act: null });
    const original = r.run.progress;
    const result = structuredClone(r.now);
    const events: GameEvents['act'][] = [];
    r.bus.on('act', event => events.push(event));
    r.run.tellMore();
    r.run.tellMore();
    expect(events).toEqual([{ what, piece: 0, progress: 0 }]);
    expect(r.now).toMatchObject({ screen: 'story', storyLine: line, tasting: null, act: { held: false, progress: 0 } });
    for (let i = 0; i < act.taps; i++) tap(r);
    expect(r.now.act?.done).toBe(true);
    expect(r.run.progress).toEqual(original);
    r.wait(1.1);
    expect(r.now.act?.done).toBe(true);
    r.wait(0.15);
    expect(r.now.act).toBeNull();
    expect(r.now.screen).toBe(line + 1 < lines ? 'story' : evening ? 'dayEnd' : 'service');
    if (line + 1 < lines) expect(r.now.storyLine).toBe(line + 1);
    if (day === 16) expect(story[r.now.storyLine]).toMatchObject({ shot: 'sunrise', text: 'And then, very softly, the clouds let go.' });
    if (evening) {
      expect(r.run.progress.tonight).toEqual(original.tonight);
      expect(r.now).toMatchObject({ earned: result.earned, stars: result.stars, goal: result.goal,
        hearts: result.hearts, foam: result.foam, guests: [], tasks: result.tasks, bowl: result.bowl });
    }
    expect(r.run.progress).toMatchObject({ coins: original.coins, best: original.best, learned: original.learned,
      made: original.made, feats: original.feats, guests: original.guests, rewards: original.rewards });
  });

  it('pauses, goes home, reloads the cue and lets Skip leave mid-gesture', () => {
    const r = new Robot(before);
    r.run.tellMore();
    tap(r);
    r.run.press(centre, r.ms);
    r.wait(0.7);
    r.run.pause(r.ms);
    const part = r.now.act!.progress;
    expect(part).toBeGreaterThan(0);
    r.run.press(centre, r.ms);
    r.wait(6);
    r.run.release(r.ms);
    r.run.tellMore();
    expect(r.now.act).toMatchObject({ progress: part, held: false });
    r.run.goHome(r.ms);
    r.wait(8);
    r.run.goOn();
    expect(r.now.act).toMatchObject({ progress: part, held: false });
    const back = new Robot(JSON.parse(JSON.stringify(r.run.progress)));
    expect(back.now).toMatchObject({ screen: 'story', storyLine: line, ending: evening, act: null });
    back.run.tellMore();
    expect(back.now.act?.progress).toBe(0);
    back.run.press(centre, back.ms);
    back.run.skipStory();
    back.run.release(back.ms);
    expect(back.now).toMatchObject({ act: null, screen: evening ? 'dayEnd' : 'service', coins: r.now.coins });
    expect(back.run.progress.tonight).toEqual(r.run.progress.tonight);
    const older = new Robot({ ...before, lines: lines - 1 });
    expect(older.now).toMatchObject({ screen: 'story', storyLine: 0, ending: evening });
  });
});

it('leaves an unfinished evening for later and replays its story from the road', () => {
  const r = new Robot(saved(14, true, 2, 3));
  r.run.tellMore();
  tap(r);
  r.run.goHome(r.ms);
  expect(r.run.openDay(9)).toBe(true);
  expect(r.now).toMatchObject({ day: 9, act: null, storyLine: 0 });
  expect(r.run.progress.untold).toContain(14);
  r.run.goHome();
  expect(r.run.openDay(14)).toBe(true);
  expect(r.run.progress.retell).toBe(true);
  expect(r.now).toMatchObject({ screen: 'story', ending: false, storyLine: 0, act: null });
});

it('keeps the retold morning and its extra lines when Hana has only just joined', () => {
  const r = new Robot({ ...saved(11, false, 8, 9), best: { 11: 3 }, retell: true, joins: true });
  r.run.tellMore();
  tap(r);
  expect(r.now.act?.what).toBe('wash');
  expect(new Robot(r.run.progress).now).toMatchObject({ screen: 'story', storyLine: 8, act: null, joins: true });
});
