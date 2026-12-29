/** Where the story sits on a wide screen, like an open picture book. Pure maths, so a test can check any screen. */

import type { Box, Layout } from '../config/layout';
import type { Shot } from '../shared/types';

export interface StoryPlace {
  /** 1 on a phone, more on a tablet. Words, box and cat grow with it. */
  readonly unit: number;
  /** The framed picture on the left page, by its centre. */
  readonly picture: Box;
  /** The chat box under the speaking cat, by its centre. */
  readonly box: Box;
  /** Middle of the chat box when nobody sits on it. */
  readonly alone: number;
  /** The cat on the box: its left edge, its feet, and the most it may be wide and high. */
  readonly cat: Box;
  /** By its centre. */
  readonly skip: Box;
}

/** Paper around the picture. */
const MARGIN = 8;
/** Round corners of the picture. */
export const CORNER = 16;
/** Width of the picture compared with its height. So narrow that three quarters of a painting are always seen: no face or paw is cut. */
const SHAPE = 0.98;
/** On a squarer screen the picture stops here, as a share of the stage. */
const WIDEST = 0.6;
/** The chat box, as a share of the screen, and the least and most it is wide. On a tablet it is lifted by a share of the free height. */
const BOX = { share: 0.38, least: 250, most: 360, h: 134, below: 16, lift: 0.35 };
/** The height of a phone, and how much bigger everything gets on a tablet at most. */
const PHONE = 400;
const BIGGEST = 1.4;
/** The speaking cat. Its picture has some air at the sides, so it starts a little left of the box. */
const CAT = { h: 200, biggest: 1.75, left: 6, top: 4, sink: 3 };
const SKIP = { w: 72, h: 44, gap: 4 };

export function storyPlace({ width, height, safe, stage, mute }: Layout): StoryPlace {
  const unit = Math.min(BIGGEST, Math.max(1, stage.h / PHONE));
  // The picture may lie behind the home bar: there is only floor.
  const top = safe.top + MARGIN;
  const h = height - MARGIN - top;
  const w = Math.round(Math.min(h * SHAPE, stage.w * WIDEST));
  const left = Math.round(stage.x + MARGIN);
  const from = left + w;
  const room = stage.x + stage.w - from;
  const boxWidth = Math.min(room - 2 * MARGIN, Math.max(BOX.least, width * BOX.share), BOX.most * unit);
  const boxHeight = BOX.h * unit;
  const catHeight = CAT.h * Math.min(CAT.biggest, Math.max(1, stage.h / PHONE));
  const free = Math.max(0, stage.y + stage.h - BOX.below - boxHeight - catHeight - (mute.y + mute.h / 2));
  const box: Box = { x: from + room / 2, y: stage.y + stage.h - BOX.below - free * BOX.lift - boxHeight / 2, w: boxWidth, h: boxHeight };
  const skip: Box = { x: mute.x - mute.w / 2 - SKIP.gap - SKIP.w / 2, y: mute.y, w: SKIP.w, h: SKIP.h };
  const foot = box.y - boxHeight / 2 + CAT.sink;
  const catLeft = box.x - boxWidth / 2 - CAT.left;
  return {
    unit,
    picture: { x: left + w / 2, y: top + h / 2, w, h },
    box,
    alone: stage.y + stage.h / 2,
    cat: { x: catLeft, y: foot, w: skip.x - skip.w / 2 - catLeft, h: Math.min(catHeight, foot - stage.y - CAT.top) },
    skip,
  };
}

/** Which part of a painting is seen: 0 shows its top, 1 its bottom. Chosen by looking at the crop of every one of them. */
export const FOCUS: Readonly<Partial<Record<Shot, number>>> = {
  photo: 0, rain: 0.18, spill: 0.5, goodbye: 0.4, tokyo: 0.2, stall: 0.3, letter: 0.3, reunion: 0.35, map: 0.3, snow: 0.25, lodge: 0.35, carver: 0.2,
  festival: 0.36, together: 0.7, note: 0.27, ferry: 0.25, storm: 0.45, warm: 0.32, friends: 0.4, song: 0.4, newphoto: 0.14, fog: 0.5, sunrise: 0.4, teahouse: 0.4,
  dance: 0.46, under: 0.2,
};
/** For all others: everything that matters is in the upper three quarters. */
const UPPER = 0.1;

export function focusOf(shot: Shot): number {
  return FOCUS[shot] ?? UPPER;
}

/** The scale at which a picture just covers its frame. */
export function coverScale(frame: Box, width: number, height: number): number {
  return Math.max(frame.w / width, frame.h / height);
}

/** Upper edge of a painting that is drawn `tall`. It always covers the frame. */
export function paintingTop(frame: Box, tall: number, focus: number): number {
  return frame.y - frame.h / 2 - (tall - frame.h) * focus;
}

/** Middle of a painting that is drawn `wide` and drifts sideways, but never so far that its edge shows. */
export function paintingMiddle(frame: Box, wide: number, sway: number): number {
  const spare = Math.max(0, wide - frame.w) / 2;
  return frame.x + Math.min(spare, Math.max(-spare, sway));
}

/** The painted layers of the opening all share this canvas. */
export const CANVAS = { w: 1024, h: 1855, ground: 1215 };

/** How close the layers are seen, and which height of their canvas is in the middle of the picture. */
export interface Look {
  readonly close: number;
  readonly middle: number;
}
/** Around the big truck, at home with the small one, and inside at the shutter: first where Chasen pushes, then with the open window. */
export const LOOKS = {
  around: { close: 1.01, middle: 775 },
  home: { close: 1.2, middle: 832 },
  push: { close: 1.01, middle: 880 },
  open: { close: 1.01, middle: 838 },
} as const satisfies Readonly<Record<string, Look>>;

export function layersScale(frame: Box, { close }: Look): number {
  return coverScale(frame, CANVAS.w, CANVAS.h) * close;
}

/** Upper edge of the canvas on the screen. */
export function layersTop(frame: Box, look: Look): number {
  const scale = layersScale(frame, look);
  const rows = frame.h / scale;
  return frame.y - frame.h / 2 - Math.min(CANVAS.h - rows, Math.max(0, look.middle - rows / 2)) * scale;
}
