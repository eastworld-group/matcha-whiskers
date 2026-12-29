import type { Box } from '../config/layout';
import type { TaskSnapshot } from '../shared/types';

export const LEAF = 6;
export const CARD = { w: 330, h: 82 };
export const TITLE = { x: -326, y: -140 };
export const PURSE = { x: -248, y: TITLE.y, w: 60 };
export const ALL: Box = { x: -85, y: TITLE.y, w: 156, h: 56 };
export const DOTS = { x: 85, y: TITLE.y, gap: 10 };
export const ARROWS = ([-1, 1] as const).map((by) => ({
  by, name: `leaf-${by}`, x: DOTS.x + by * 63, y: DOTS.y, w: 56, h: 56,
}));

/** From the middle of a card. */
export const ICON: Box = { x: -131, y: 0, w: 50, h: 54 };
export const WORDS = { x: -97, y: -13, w: 164, size: 14, lines: 2 };
export const BAR: Box = { x: WORDS.x + WORDS.w / 2, y: 20, w: WORDS.w, h: 21 };
export const REWARD = { x: 115, y: -22 };
export const COLLECT: Box = { x: REWARD.x, y: 13, w: 84, h: 56 };

export function cardPlace(slot: number): Box {
  return { x: slot % 2 ? 170 : -170, y: -68 + Math.floor(slot / 2) * 92, ...CARD };
}

export function collectPlace(slot: number): Box {
  const { x, y } = cardPlace(slot);
  return { ...COLLECT, x: x + COLLECT.x, y: y + COLLECT.y };
}

/** Ties keep their place along the road. Keep just the names, so a new count changes no places. */
export function orderOf(tasks: readonly TaskSnapshot[]): string[] {
  const progress = (one: TaskSnapshot) => one.got ? -1 : one.have / one.count;
  return [...tasks].sort((a, b) => progress(b) - progress(a)).map((one) => one.id);
}
