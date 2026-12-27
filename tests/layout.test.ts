import { describe, expect, it } from 'vitest';
import { type Box, computeLayout, onButton } from '../src/config/layout';

const NONE = { top: 0, right: 0, bottom: 0, left: 0 };
const NOTCH = { top: 59, right: 0, bottom: 34, left: 0 };

const screens = [
  ['small phone', 320, 568, NONE, 2],
  ['older phone', 375, 667, NONE, 2],
  ['phone with notch', 390, 844, NOTCH, 3],
  ['large phone', 430, 932, NOTCH, 3],
  ['tablet', 768, 1024, NONE, 2],
  ['large tablet', 1024, 1366, NONE, 2],
  ['desktop', 1440, 900, NONE, 1],
  ['phone on its side', 667, 375, NONE, 2],
] as const;

const edges = (b: Box) => ({ left: b.x - b.w / 2, right: b.x + b.w / 2, top: b.y - b.h / 2, bottom: b.y + b.h / 2 });

describe.each(screens)('layout on a %s', (_name, width, height, safe, ratio) => {
  const place = computeLayout(width, height, safe, ratio);
  const { bowl, serve, replay, mute, stage, cat } = place;

  it('keeps everything inside the safe area', () => {
    for (const button of [serve, replay, mute]) {
      const { left, right, top, bottom } = edges(button);
      expect(left).toBeGreaterThanOrEqual(safe.left);
      expect(right).toBeLessThanOrEqual(width - safe.right);
      expect(top).toBeGreaterThanOrEqual(safe.top);
      expect(bottom).toBeLessThanOrEqual(height - safe.bottom);
    }
    expect(bowl.x - bowl.rx * 1.14).toBeGreaterThanOrEqual(0);
    expect(cat.scale).toBeGreaterThan(0.4);
  });

  it('has buttons big enough for a thumb', () => {
    for (const { w, h } of [serve, replay, mute]) expect(Math.min(w, h)).toBeGreaterThanOrEqual(44);
  });

  it('puts the bowl low, with Serve clear below it', () => {
    if (height > width) expect(bowl.y).toBeGreaterThan(height * 0.55);
    expect(edges(serve).top - (bowl.y + bowl.ry)).toBeGreaterThan(30);
    expect(onButton(serve, bowl.x, bowl.y + bowl.ry)).toBe(false);
  });

  it('keeps a portrait stage and a sensible canvas', () => {
    expect(stage.w).toBeLessThan(stage.h);
    expect(place.density).toBeLessThanOrEqual(2);
    expect(width * height * place.density ** 2).toBeLessThanOrEqual(6_000_001);
  });
});
