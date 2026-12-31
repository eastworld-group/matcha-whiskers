import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { linesOf } from '../src/config/story';

it('keeps the Uji script, speakers, scenes and answers verbatim through the last bowl', () => {
  const script = readFileSync('docs/uji.md','utf8').split('## The words')[1].split('## The finale')[0];
  const scenes = script.split(/^### /m).slice(1);
  expect(scenes).toHaveLength(14);
  for (const scene of scenes) {
    const [heading, ...rows] = scene.split('\n');
    const day = parseInt(heading);
    const lines = linesOf({ day, ending: heading.includes('evening'), joins: false });
    const actual = lines.map(({ shot, text, title, who, mood, answer }) => {
      expect(text.length).toBeLessThanOrEqual(112);
      const speaker = title ?? (who ? who + (mood === 'idle' ? '' : ' ' + mood) : '');
      return `- ${shot} | ${speaker} | ${text}${answer ? ' > '+answer : ''}`;
    });
    const words = rows.filter(row => row.startsWith('- ') && row.includes(' | '));
    // The long shed direction spans two taps, with the same wording.
    expect(actual.join('\n').replace('all together.\n- shed10 |  | Then', 'all together. Then').replaceAll(' |  | ', ' | | '),heading).toEqual(words.join('\n'));
  }
});
