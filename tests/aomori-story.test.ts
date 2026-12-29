import { describe, expect, it } from 'vitest';
import { ANSWER, CHORDS, THEME, TUNES } from '../src/config/music';
import { SURROUNDINGS } from '../src/config/partyTuning';
import { SCENES, speaksThere } from '../src/config/scenes';
import { CAST, ENDINGS, STORY } from '../src/config/story';
import { focusOf, sideOf } from '../src/view/storyLayout';

const days = [57, 58, 59, 60, 61, 62, 63];
const lines = days.flatMap((day) => [...STORY[day]!, ...ENDINGS[day]!]);
const paintings = new Set(lines.map(({ shot }) => shot).filter((shot) => shot !== 'title'));
const pictures = import.meta.glob('../assets/game/*.png');
const picture = (name: string) => expect(pictures[`../assets/game/${name}.png`], name).toBeDefined();

describe('A light of your own', () => {
  it('opens each morning and evening, with an answer at the truck and on the road home', () => {
    expect(STORY[57]![0]).toEqual({ shot: 'title', title: 'Chapter 9', text: 'A light of your own' });
    expect(days.map((day) => [STORY[day]!.length, ENDINGS[day]!.length])).toEqual([
      [10, 10], [6, 8], [6, 6], [7, 11], [5, 15], [10, 8], [4, 17],
    ]);
    expect(ENDINGS[60]!.at(-1)).toMatchObject({ shot: 'torn', answer: 'It can carry!' });
    expect(ENDINGS[63]!.at(-1)).toMatchObject({ shot: 'map', answer: 'Let us go home!' });
    for (const { text } of lines) expect(text.length, text).toBeLessThanOrEqual(112);
  });

  it('gives the call and the answer to Chasen their own taps', () => {
    expect(ENDINGS[61]!.find(({ shot }) => shot === 'calling')).toEqual({ shot: 'calling', text: '“HANA! HANA! LOOK!”' });
    expect(ENDINGS[61]![7]).toMatchObject({ who: 'grandma', text: 'It is my name.' });
    expect(ENDINGS[63]!.slice(6, 8).map(({ text }) => text)).toEqual(['Mrrp.', '…Yes. You are right. The whole way.']);
  });

  it('keeps the words on the empty side of each painting', () => {
    const left = ['shed', 'peel', 'paste', 'colours', 'covered', 'walk', 'streamers', 'draw'];
    const right = ['map', 'bones', 'shoulders', 'eleven', 'torn', 'calling', 'wishes', 'lit'];
    expect(paintings).toEqual(new Set([...left, ...right]));
    for (const shot of paintings) {
      picture(`story-${shot}`);
      expect(sideOf(shot), shot).toBe(left.includes(shot) ? 'left' : 'right');
      expect(SCENES[shot]?.cats.length, shot).toBeGreaterThan(0);
    }
  });

  it('keeps the lantern covered all morning on day 61 and reveals it at night', () => {
    expect(STORY[61]!.map(({ shot }) => shot)).toEqual(Array(5).fill('covered'));
    expect(ENDINGS[61]![0]!.shot).toBe('walk');
    expect(focusOf('covered')).toBe(0.6);
    expect(SCENES.covered!.cats).toEqual([
      { who: 'yama', x: 0.789, foot: 0.845, top: 0.481, w: 0.306 },
      { who: 'ringo', x: 0.102, foot: 0.770, top: 0.602, w: 0.136, dances: true },
      { who: 'grandma', x: 0.309, foot: 0.842, top: 0.632, w: 0.168 },
      { who: 'chasen', x: 0.498, foot: 0.850, top: 0.655, w: 0.157 },
    ]);
  });

  it('places Grandpa in the memory and both passengers on Yama’s shoulders on the big night', () => {
    expect(SCENES.shoulders!.cats).toContainEqual({ x: 0.287, foot: 0.567, top: 0.157, w: 0.330 });
    expect(SCENES.calling!.cats).toEqual(expect.arrayContaining([
      { who: 'yama', x: 0.498, foot: 0.922, top: 0.256, w: 0.542 },
      { who: 'chasen', x: 0.150, foot: 0.511, top: 0.246, w: 0.215 },
      { who: 'grandma', x: 0.834, foot: 0.508, top: 0.192, w: 0.257 },
    ]));
    expect(SCENES.eleven!.cats).toHaveLength(11);
  });

  it('has a name, expression and blink for each speaker, even when the painting is still loading', () => {
    for (const { who, mood } of lines) {
      if (!who) continue;
      expect(CAST[who], who).toBeTruthy();
      const face = who === 'grandma' ? who : `${who}-chat`;
      for (const pose of [mood, 'idle', 'idle-blink']) picture(`${face}-${pose}`);
    }
    expect(speaksThere('calling', 'yama')).toBe(true);
    expect(speaksThere('calling', 'grandma')).toBe(false);
    expect(speaksThere('streamers', 'tsuyu')).toBe(false);
    expect(speaksThere('draw', 'chasen')).toBe(true);
  });
});

describe.each(['aomori', 'sendai'] as const)('the music of %s', (stop) => {
  const { steps, pattern, parts, own } = TUNES[stop];

  it('plays eight complete bars in C major for each part', () => {
    expect(pattern).toHaveLength(steps);
    expect(pattern).toMatch(/^[0-3.]+$/);
    expect(own).toBeDefined();
    for (const phrase of new Set(parts.map((part) => part.phrase))) {
      const { chords, line } = phrase === 'own' ? own! : phrase === 'theme' ? THEME[steps] : ANSWER[steps];
      expect(chords).toHaveLength(8);
      for (const chord of chords) expect(CHORDS[chord]).toBeDefined();
      const bars = line.split('|');
      expect(bars).toHaveLength(8);
      for (const bar of bars) {
        const marks = bar.trim().split(/\s+/);
        expect(marks, bar).toHaveLength(steps);
        for (const mark of marks) expect(mark).toMatch(/^([A-G]4|[AC-G]5|[.-])$/);
      }
    }
  });

  it('has its own melody, Grandpa’s song, a rest for the lead and sounds from the street', () => {
    expect(own!.line).not.toBe(THEME[steps].line);
    expect(parts.some(({ phrase, lead }) => phrase === 'own' && lead)).toBe(true);
    expect(parts.some(({ phrase, lead }) => phrase === 'theme' && lead)).toBe(true);
    expect(parts.some(({ lead }) => !lead)).toBe(true);
    expect(SURROUNDINGS[stop].calls.length).toBeGreaterThan(0);
  });
});
