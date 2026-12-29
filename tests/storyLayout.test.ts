import { describe, expect, it } from 'vitest';
import { type Box, computeLayout } from '../src/config/layout';
import { SCENES } from '../src/config/scenes';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import type { Shot } from '../src/shared/types';
import { CANVAS, coverScale, FOCUS, focusOf, layersMiddle, layersScale, layersTop, LOOKS, paintingHeight, paintingLeft, paintingTop, SHEET, sideOf, storyPlace } from '../src/view/storyLayout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  ['iPhone SE', 568, 320, NONE], ['small phone', 667, 375, NONE], ['browser bar', 740, 330, { ...NONE, left: 47, right: 47, bottom: 21 }],
  ['phone', 852, 393, { ...NONE, left: 59, right: 59, bottom: 21 }], ['tablet', 1180, 820, NONE], ['desktop', 1440, 800, NONE],
] as const;
const { story } = TUNING;
/** The half of the outline that lies on the picture. */
const INK = 1.5;
const ZOOMS = [story.zoom - story.arrive - story.breath, story.zoom, story.zoom + story.breath];
const SWAYS = [0, story.drift, 2 * story.drift];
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
  const places = { left: storyPlace(layout, 'left'), right: storyPlace(layout, 'right') };
  const { unit, picture, box } = places.right;
  const page = edges({ x: stage.x + stage.w / 2, y: stage.y + stage.h / 2, w: stage.w, h: stage.h });
  const frame = edges(picture);
  /** Where a painting lies on the screen. */
  const lies = (shot: Shot, zoom: number, sway: number) => {
    const scale = coverScale(picture, SHEET.w, SHEET.h) * zoom;
    const [wide, tall] = [SHEET.w * scale, paintingHeight(shot, picture, SHEET.h * scale)];
    const left = paintingLeft(picture, wide, sideOf(shot), sway);
    const cats = sideOf(shot) === 'right' ? left : left + wide - SHEET.part * scale;
    return { scale, wide, tall, left, cats, top: paintingTop(picture, tall, focusOf(shot)) };
  };

  it('fills the whole screen with the picture', () => {
    expect(frame).toEqual({ left: 0, right: width, top: 0, bottom: height });
  });

  it.each(['left', 'right'] as const)('keeps box, answer, cat and skip button on the quiet side when that is %s', (side) => {
    const { box, cat, skip } = places[side];
    const answer: Box = { x: box.x, y: box.y + box.h / 2 - 12 * unit, w: box.w - 28 * unit, h: 44 * unit };
    const sitting: Box = { x: cat.x + cat.w / 2, y: cat.y - cat.h / 2, w: cat.w, h: cat.h };
    // The cats of the painting, at their biggest.
    const cats = SHEET.part * coverScale(picture, SHEET.w, SHEET.h) * (story.zoom + story.breath);
    for (const one of [box, answer, skip, sitting]) {
      const { left, right, top, bottom } = edges(one);
      if (one !== skip) {
        if (side === 'right') expect(left).toBeGreaterThanOrEqual(cats - 0.01);
        else expect(right).toBeLessThanOrEqual(width - cats + 0.01);
        expect(apart(one, skip)).toBe(true);
      }
      expect(left).toBeGreaterThanOrEqual(page.left - 0.01);
      expect(right).toBeLessThanOrEqual(page.right + 0.01);
      expect(top).toBeGreaterThanOrEqual(page.top - 0.01);
      expect(bottom).toBeLessThanOrEqual(page.bottom + 0.01);
      expect(apart(one, mute)).toBe(true);
    }
    expect(skip.w).toBeGreaterThanOrEqual(44);
    expect(skip.h).toBeGreaterThanOrEqual(40);
    expect(cat.h).toBeGreaterThan(140);
    expect(box.w).toBe(places.left.box.w);
  });

  it('has room for the longest sentence, in type that is big enough to read', () => {
    const fits = (text: string, size: number, answer: boolean) => linesAt(text, size, box.w - 36 * unit) * (size * 1.2 + 5) <= box.h - (20 + (answer ? 30 : 18)) * unit;
    for (const { text, answer, title } of lines) if (title === undefined) expect(fits(text, width >= 852 ? 15 : story.smallType, !!answer), text).toBe(true);
  });

  it.each(shots)('covers the whole screen in the shot %s, however it drifts', (shot) => {
    for (const zoom of ZOOMS) {
      for (const sway of SWAYS) {
        const { wide, tall, left, top } = lies(shot, zoom, sway);
        expect(left).toBeLessThanOrEqual(0.01);
        expect(left + wide).toBeGreaterThanOrEqual(width - 0.01);
        expect(top).toBeLessThanOrEqual(0.01);
        expect(top + tall).toBeGreaterThanOrEqual(height - 0.01);
      }
    }
  });

  it('never cuts a cat in a painting, from the ears to the feet', () => {
    for (const [shot, scene] of Object.entries(SCENES)) {
      for (const zoom of ZOOMS) {
        const { tall, top } = lies(shot as Shot, zoom, 0);
        for (const one of scene.cats) {
          expect(top + one.top * tall, `${shot}: ears`).toBeGreaterThanOrEqual(INK);
          expect(top + one.foot * tall, `${shot}: feet`).toBeLessThanOrEqual(height - INK);
        }
      }
    }
  });

  it('shows the whole truck with its whisk, Chasen at the shutter from paw to paw, and then the window', () => {
    const seen = (look: (typeof LOOKS)[keyof typeof LOOKS], from: number, to: number) => {
      const scale = layersScale(picture, look);
      const top = layersTop(picture, look);
      const left = layersMiddle(picture, look) - (CANVAS.w / 2) * scale;
      expect(left).toBeLessThanOrEqual(0.01);
      expect(left + scale * CANVAS.wide).toBeGreaterThanOrEqual(picture.w);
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

it('keeps box and cat readable on an almost square screen', () => {
  for (const [width, height] of [[851, 820], [700, 700]] as const) {
    const layout = computeLayout(width, height, NONE, 3);
    for (const side of ['left', 'right'] as const) {
      const { box, cat } = storyPlace(layout, side);
      expect(box.w).toBeGreaterThanOrEqual(250);
      expect(edges(box).left).toBeGreaterThanOrEqual(0);
      expect(edges(box).right).toBeLessThanOrEqual(width);
      expect(cat.w).toBeGreaterThan(120);
    }
  }
});

it('has a focus between top and bottom for every shot', () => {
  for (const focus of [...Object.values(FOCUS), ...shots.map(focusOf)]) {
    expect(focus).toBeGreaterThanOrEqual(0);
    expect(focus).toBeLessThanOrEqual(1);
  }
});
