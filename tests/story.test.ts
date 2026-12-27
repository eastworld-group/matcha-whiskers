import { describe, expect, it } from 'vitest';
import { ART } from '../src/config/art';
import { DAYS, PARTS } from '../src/config/content';
import { CAST, ENDINGS, STORY } from '../src/config/story';
import { DayRun, type Progress } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { GameEvents } from '../src/shared/types';
import { Robot } from './robot';

const all = [...Object.values(STORY), ...Object.values(ENDINGS)].flat();
const upTo = (count: number) => Object.fromEntries(PARTS.slice(0, count).map(({ id }) => [id, 1]));
const kept = (day: number, more: Partial<Progress> = {}): Progress => ({ day, evening: false, coins: 0, best: {}, upgrades: upTo(PARTS.length), ...more });

describe('the story', () => {
  it('belongs to days that exist, and fits its chat box', () => {
    for (const day of [...Object.keys(STORY), ...Object.keys(ENDINGS)]) expect(DAYS.some((plan) => plan.day === Number(day)), day).toBe(true);
    for (const { text } of all) expect(text.length, text).toBeLessThanOrEqual(112);
  });

  it('has a face and a name for everyone who speaks', () => {
    for (const { who } of all) {
      if (!who) continue;
      expect(CAST[who]).toBeTruthy();
      expect(`${who}-idle` in ART || `${who}-wait` in ART, who).toBe(true);
    }
  });

  it('goes line by line, and the last tap opens the shutter', () => {
    const run = new DayRun(new EventBus<GameEvents>(), DAYS);
    expect(run.snapshot.screen).toBe('story');
    for (let i = 0; i < STORY[1]!.length - 1; i++) run.tellMore();
    expect(run.snapshot).toMatchObject({ screen: 'story', storyLine: STORY[1]!.length - 1 });
    run.tellMore();
    expect(run.snapshot.screen).toBe('service');
  });

  it('ends a chapter once, before the evening, and never twice', () => {
    const robot = new Robot(kept(6));
    const endings: number[] = [];
    robot.bus.on('storyLine', ({ line }) => robot.now.ending && endings.push(line));
    robot.run.skipStory();
    while (robot.now.screen === 'service') robot.playDay();
    expect(endings).toEqual([0]);
    expect(robot.now.screen).toBe('dayEnd');
    robot.run.playAgain();
    robot.playDay();
    expect(endings).toEqual([0]);
    expect(robot.run.openNext()).toBe(true);
    expect(robot.now).toMatchObject({ screen: 'story', day: 7, ending: false, storyLine: 0 });
  });

  it('keeps the evening when the game closes during an ending', () => {
    const bus = new EventBus<GameEvents>();
    let saved: Progress | null = null;
    const robot = new Robot(kept(6));
    robot.bus.on('storyLine', () => (saved = robot.now.ending ? structuredClone(robot.run.progress) : saved));
    robot.playDay();
    expect(saved).toMatchObject({ evening: true, day: 6 });
    const back = new DayRun(bus, DAYS, saved!);
    expect(back.snapshot).toMatchObject({ screen: 'dayEnd', coins: saved!.coins });
  });
});
