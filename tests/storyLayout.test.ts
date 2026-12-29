import { describe, expect, it } from 'vitest';
import { type Box, computeLayout } from '../src/config/layout';
import { SCENES } from '../src/config/scenes';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import type { Shot } from '../src/shared/types';
import { CANVAS, coverScale, FOCUS, focusOf, layersScale, layersTop, LOOKS, paintingMiddle, paintingTop, storyPlace } from '../src/view/storyLayout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  ['iPhone SE', 568, 320, NONE], ['small phone', 667, 375, NONE], ['browser bar', 740, 330, { ...NONE, left: 47, right: 47, bottom: 21 }],
  ['phone', 852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }], ['tablet', 1180, 820, NONE], ['desktop', 1440, 800, NONE],
] as const;
/** The size of every story painting. */
const PAINTING = { w: 1024, h: 1300 };
const { story } = TUNING;
/** The half of the outline that lies on the picture. */
const INK = 1.5;
const ZOOMS = [story.zoom - story.breath, story.zoom, story.zoom + story.breath];
const lines = [...Object.values(STORY), ...Object.values(ENDINGS)].flat();
const shots = [...new Set(lines.map(({ shot }) => shot))];

const edges = ({ x, y, w, h }: Box) => ({ left: x - w / 2, right: x + w / 2, top: y - h / 2, bottom: y + h / 2 });
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 >= a.w + b.w - 0.01 || Math.abs(a.y - b.y) * 2 >= a.h + b.h - 0.01;
/** Lines of a sentence in the round font, whose letters are never wider than 0.53 of their size on average. */
const linesAt = (text: string, size: number, width: number) => {
  let count = 1;
  let used = 0;
  for (const word of text.split(' ')) {
    const wide = (word.length + 1) * size * 0.53;
    if (used > 0 && used + wide > width) [count, used] = [count + 1, 0];
    used += wide;
  }
  return count;
};

describe.each(SCREENS)('the story on %s', (_, width, height, safe) => {
  const layout = computeLayout(width, height, safe, 3);
  const { stage, mute } = layout;
  const { unit, picture, box, alone, cat, skip } = storyPlace(layout);
  const page = edges({ x: stage.x + stage.w / 2, y: stage.y + stage.h / 2, w: stage.w, h: stage.h });
  const frame = edges(picture);

  it('shows the picture as a whole frame on the left', () => {
    expect(frame.left).toBeGreaterThanOrEqual(page.left);
    expect(frame.top).toBeGreaterThanOrEqual(safe.top);
    expect(frame.bottom).toBeLessThanOrEqual(height);
    expect(picture.h).toBeGreaterThan(height * 0.94);
    expect(picture.w).toBeGreaterThan(width * 0.4);
  });

  it('keeps box, answer, cat and skip button on the right page, apart from picture and mute button', () => {
    const answer: Box = { x: box.x, y: box.y + box.h / 2 - 12 * unit, w: box.w - 28 * unit, h: 44 * unit };
    const sitting: Box = { x: cat.x + cat.w / 2, y: cat.y - cat.h / 2, w: cat.w, h: cat.h };
    for (const one of [box, { ...box, y: alone }, answer, skip, sitting]) {
      const { left, right, top, bottom } = edges(one);
      expect(left).toBeGreaterThanOrEqual(frame.right);
      expect(right).toBeLessThanOrEqual(page.right + 0.01);
      expect(top).toBeGreaterThanOrEqual(page.top - 0.01);
      expect(bottom).toBeLessThanOrEqual(page.bottom + 0.01);
      expect(apart(one, mute)).toBe(true);
      if (one !== skip) expect(apart(one, skip)).toBe(true);
    }
    expect(skip.w).toBeGreaterThanOrEqual(44);
    expect(skip.h).toBeGreaterThanOrEqual(40);
    expect(cat.h).toBeGreaterThan(140);
  });

  it('has room for the longest sentence, in type that is big enough to read', () => {
    const fits = (text: string, size: number, answer: boolean) => linesAt(text, size, box.w - 36 * unit) * (size * 1.2 + 5) <= box.h - (20 + (answer ? 30 : 18)) * unit;
    for (const { text, answer, title } of lines) if (title === undefined) expect(fits(text, width >= 852 ? 15 : story.smallType, !!answer), text).toBe(true);
  });

  it.each(shots)('covers the whole frame in the shot %s, however it drifts', (shot) => {
    for (const zoom of ZOOMS) {
      const scale = coverScale(picture, PAINTING.w, PAINTING.h) * zoom;
      const [wide, tall] = [PAINTING.w * scale, PAINTING.h * scale];
      const top = paintingTop(picture, tall, focusOf(shot));
      expect(top).toBeLessThanOrEqual(frame.top + 0.01);
      expect(top + tall).toBeGreaterThanOrEqual(frame.bottom - 0.01);
      for (const sway of [-story.drift, 0, story.drift]) {
        const middle = paintingMiddle(picture, wide, sway);
        expect(middle - wide / 2).toBeLessThanOrEqual(frame.left + 0.01);
        expect(middle + wide / 2).toBeGreaterThanOrEqual(frame.right - 0.01);
      }
    }
  });

  it('never cuts a cat in a painting, from the ears to the feet', () => {
    for (const [shot, scene] of Object.entries(SCENES)) {
      for (const zoom of ZOOMS) {
        const tall = PAINTING.h * coverScale(picture, PAINTING.w, PAINTING.h) * zoom;
        const top = paintingTop(picture, tall, focusOf(shot as Shot));
        for (const one of scene.cats) {
          expect(top + one.top * tall, `${shot}: ears`).toBeGreaterThanOrEqual(frame.top + INK);
          expect(top + one.foot * tall, `${shot}: feet`).toBeLessThanOrEqual(frame.bottom - INK);
        }
      }
    }
  });

  it('shows the whole truck with its whisk, Chasen at the shutter from paw to paw, and then the window', () => {
    const seen = (look: (typeof LOOKS)[keyof typeof LOOKS], from: number, to: number) => {
      const scale = layersScale(picture, look);
      const top = layersTop(picture, look);
      expect(scale * CANVAS.w).toBeGreaterThanOrEqual(picture.w);
      expect(top).toBeLessThanOrEqual(frame.top);
      expect(top + CANVAS.h * scale).toBeGreaterThanOrEqual(frame.bottom);
      expect(top + from * scale).toBeGreaterThanOrEqual(frame.top);
      expect(top + to * scale).toBeLessThanOrEqual(frame.bottom);
    };
    // Heights on the canvas, measured on the painted layers.
    seen(LOOKS.around, 321, 1240);
    seen(LOOKS.home, 680, 1240);
    seen(LOOKS.push, 850, 1385);
    seen(LOOKS.open, 330, 1165);
  });
});

it('has a focus between top and bottom for every shot', () => {
  for (const focus of [...Object.values(FOCUS), ...shots.map(focusOf)]) {
    expect(focus).toBeGreaterThanOrEqual(0);
    expect(focus).toBeLessThanOrEqual(1);
  }
});
