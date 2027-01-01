import { describe, expect, it } from 'vitest';
import { ANSWER, BEATS, THEME, TUNES, VARIATIONS, type TuneId } from '../src/config/music';
import { DAYS } from '../src/config/content';
import { hzOf, lengthOf, midiOf, notesOf, partAt, readLine, tuneFor } from '../src/logic/Score';

const tunes = Object.entries(TUNES) as [TuneId, (typeof TUNES)[TuneId]][];

describe('music', () => {
  it('knows its notes', () => {
    expect(midiOf('A4')).toBe(69);
    expect(midiOf('C5')).toBe(72);
    expect(hzOf(69)).toBe(440);
    expect(readLine('C5 - . E5 | - - G4 .', 4)).toEqual([{ at: 0, midi: 72, length: 2 }, { at: 3, midi: 76, length: 3 }, { at: 6, midi: 67, length: 1 }]);
    expect(() => readLine('C5 - -', 4)).toThrow();
    expect(() => readLine('H5 - - -', 4)).toThrow();
  });

  it('has a tune for every place, for stories and for the evening', () => {
    const shown = { tasting: null, stop: 'kyoto', day: 18 } as const;
    expect(tuneFor({ ...shown, screen: 'story' })).toBe('story');
    expect(tuneFor({ ...shown, screen: 'dayEnd' })).toBe('evening');
    expect(tuneFor({ ...shown, screen: 'service' })).toBe('kyoto');
    expect(tuneFor({ ...shown, screen: 'service', tasting: 'make' })).toBe('story');
    for (const { stop } of DAYS) expect(TUNES[stop]).toBeDefined();
  });

  it.each(tunes)('%s can be read to the end, in a comfortable range', (id, tune) => {
    expect(tune.pattern).toHaveLength(tune.steps);
    for (const [i, part] of tune.parts.entries()) {
      const notes = notesOf(tune, part);
      const end = lengthOf(tune, part);
      expect(end).toBe(8 * tune.steps);
      expect(partAt(id, i + tune.parts.length)).toBe(part);
      for (const note of notes) {
        expect(note.at + note.length).toBeLessThanOrEqual(end + 2);
        if (note.midi === null) continue;
        expect(note.midi).toBeGreaterThanOrEqual(33);
        expect(note.midi).toBeLessThanOrEqual(81);
      }
      expect(notes.map(({ at }) => at)).toEqual(notes.map(({ at }) => at).sort((a, b) => a - b));
    }
    // The ear gets a rest once in every round, and Grandpa's song or its answer comes by.
    expect(tune.parts.some(({ lead }) => !lead)).toBe(true);
    expect(tune.parts.some(({ phrase }) => phrase !== 'own')).toBe(true);
  });

  it('keeps the drums in step', () => {
    for (const steps of [8, 6] as const) {
      expect(THEME[steps].chords).toHaveLength(8);
      expect(ANSWER[steps].chords).toHaveLength(8);
      for (const set of Object.values(BEATS[steps])) for (const marks of Object.values(set as Record<string, string>)) expect([0, steps]).toContain(marks.length);
    }
  });
});

it('brings each regional variation in on its own day and keeps rain and stories separate', () => {
  for (const [stop,[first,theme]] of Object.entries(VARIATIONS)) {
    const plan = DAYS[first - 1]!;
    expect(plan.stop).toBe(stop);
    const now = {screen:'service', stop:plan.stop, day:first, tasting:null} as const;
    expect(tuneFor(now)).toBe(theme);
    expect(tuneFor({...now,day:first-1})).not.toBe(theme);
    expect(tuneFor({...now,screen:'story'})).toBe('story');
    expect(tuneFor({...now,screen:'dayEnd'})).toBe('evening');
    expect(TUNES[theme].own?.line).not.toBe(TUNES[plan.stop].own?.line);
  }
  expect(tuneFor({stop:'yame',day:40,tasting:null,screen:'service'})).toBe('rain');
});
