/** Where the story sits on a wide screen: the picture fills all of it, and the words lie on its quiet side. Pure maths, so a test can check any screen. */

import type { Box, Layout } from '../config/layout';
import { SCENES } from '../config/scenes';
import { TUNING } from '../config/tuning';
import type { Shot } from '../shared/types';

/** Every painting: its size, and how much of its width holds the cats. The rest is quiet scenery, where the words go. */
export const SHEET = { w: 2324, h: 1300, part: 1024 };

/** Where the quiet scenery is. */
export type Side = 'left' | 'right';
/** Most scenes open to the right. These open to the left, some because a truck or a house drives out of them on the right. */
const LEFTWARD: ReadonlySet<Shot> = new Set<Shot>([
  // Uji names the side with the cats. LEFTWARD names the opposite side, for the words.
  'rows', 'bush', 'hilltop', 'clothagain', 'wetagain', 'porch10',
  'goodbye', 'rain', 'warm', 'crossedout', 'wave', 'fog', 'sunrise', 'teahouse', 'under', 'sparkler', 'reunion', 'snow', 'storm', 'river', 'beach', 'boat', 'cross', 'towel', 'aboard', 'shopping', 'mend', 'plank', 'coin', 'gold', 'maples', 'goldcup', 'shade', 'drizzle', 'sheet', 'farewell', 'contest', 'swap', 'harbour', 'lemonface', 'workshop', 'mrrp', 'late', 'stand', 'inn', 'slippers', 'basket', 'guestbook', 'woodgame', 'carried', 'nightstop', 'wetslippers',
  'shed', 'peel', 'paste', 'colours', 'covered', 'walk', 'streamers', 'draw',
]);
export const sideOf = (shot: Shot): Side => (LEFTWARD.has(shot) ? 'left' : 'right');

export interface StoryPlace {
  /** 1 on a phone, more on a tablet. Words, box and cat grow with it. */
  readonly unit: number;
  /** The whole screen, by its centre. */
  readonly picture: Box;
  /** The chat box on the quiet side, by its centre. */
  readonly box: Box;
  /** The cat who looks over the box: its left edge, the upper edge of the box, the most it may be wide, and how much of it is seen. */
  readonly cat: Box;
  /** By its centre. */
  readonly skip: Box;
}

/** Air between the box and the cats of the painting, or the edge of the screen. */
const MARGIN = 8;
/** The chat box, as a share of the screen, and the least and most it is wide. On a tablet it is lifted by a share of the free height. */
const BOX = { share: 0.38, least: 250, most: 360, h: 134, below: 16, lift: 0.35 };
/** The height of a phone, and how much bigger everything gets on a tablet at most. */
const PHONE = 400;
const BIGGEST = 1.4;
/** The speaking cat, from its ears to its waist. Its picture has some air at the sides, so it starts a little left of the box, and its right paw, at a share of its width, stays clear of the longest name. */
const CAT = { h: 212, biggest: 1.5, left: 6, top: 2, name: 134, paw: 0.74 };
/** How much of a talking cat is over the box. The rest is behind it. */
export const HALF = 0.72;
const SKIP = { w: 72, h: 44, gap: 4 };

export function storyPlace({ width, height, stage, mute, pause, ui }: Layout, side: Side): StoryPlace {
  const unit = Math.min(BIGGEST, Math.max(1, stage.h / PHONE));
  const picture: Box = { x: width / 2, y: height / 2, w: width, h: height };
  // The cats of the painting at their biggest, on both sides, so that the box keeps its size when the scene changes sides.
  const cats = SHEET.part * coverScale(picture, SHEET.w, SHEET.h) * (TUNING.story.zoom + TUNING.story.breath);
  const [right, left] = [stage.x + stage.w - cats, width - cats - stage.x];
  const room = side === 'right' ? right : left;
  // On an almost square screen the box lies over a part of the cats, so that it can still be read.
  const boxWidth = Math.max(Math.min(BOX.least * unit, stage.w - 2 * MARGIN), Math.min(Math.min(right, left) - 2 * MARGIN, width * BOX.share, BOX.most * unit));
  const reach = MARGIN + boxWidth / 2;
  const boxHeight = BOX.h * unit;
  const catHeight = CAT.h * Math.min(CAT.biggest, Math.max(1, stage.h / PHONE));
  const free = Math.max(0, stage.y + stage.h - BOX.below - boxHeight - catHeight - (mute.y + mute.h / 2));
  const box: Box = {
    x: side === 'right' ? Math.min(cats + room / 2, stage.x + stage.w - reach) : Math.max(stage.x + room / 2, stage.x + reach),
    y: stage.y + stage.h - BOX.below - free * BOX.lift - boxHeight / 2,
    w: boxWidth,
    h: boxHeight,
  };
  const skip: Box = { x: pause.x - pause.w / 2 - SKIP.gap - (SKIP.w * ui) / 2, y: mute.y, w: SKIP.w * ui, h: SKIP.h * ui };
  const edge = box.y - boxHeight / 2;
  const catLeft = Math.max(stage.x, box.x - boxWidth / 2 - CAT.left);
  const catTall = Math.min(catHeight, edge - stage.y - CAT.top);
  // Only a cat as high up as the skip button has to keep away from it.
  const catRight = Math.min(catLeft + (boxWidth - CAT.name * unit) / CAT.paw, edge - catTall < skip.y + skip.h / 2 && side === 'right' ? skip.x - skip.w / 2 : Infinity);
  return { unit, picture, box, cat: { x: catLeft, y: edge, w: catRight - catLeft, h: catTall }, skip };
}

const FESTIVAL: Partial<Record<Shot, number>> = {
  shed: 0.55, bones: 0.4, peel: 0.34, shoulders: 0.71, paste: 0.55, eleven: 0.76, colours: 0.05,
  torn: 0.78, covered: 0.6, walk: 0.35, calling: 0.73, streamers: 0.75, wishes: 0.43, draw: 0.65, lit: 0.42,
};

/** Which part of a painting is seen: 0 shows its top, 1 its bottom. Chosen by looking at the crop of every one of them. */
export const FOCUS: Readonly<Partial<Record<Shot, number>>> = {
  hilltop: .55, rolling: .54, clothagain: .5, shed10: .58, wetagain: .55, gate10: .55, porch10: .57,
  photo: 0, rain: 0.18, spill: 0.5, goodbye: 0.4, tokyo: 0.2, stall: 0.3, letter: 0.3, reunion: 0.35, map: 0.3, snow: 0.25, snowcheese: 0.51, lodge: 0.35, carver: 0.2,
  festival: 0.36, together: 0.7, note: 0.27, ferry: 0.25, storm: 0.45, warm: 0.32, friends: 0.4, song: 0.4, newphoto: 0.14, fog: 0.5, sunrise: 0.4, teahouse: 0.4,
  dance: 0.46, under: 0.2, ceiling: 0.2, crossedout: 0.3, kitchendance: 0.55, wave: 0.5,
  aboard: 0.35, over: 0.5, along: 0.2, shopping: 0.5, shelter: 0.4, wheel: 0.55, mend: 0.5, plank: 0.55, button: 0.7,
  sea: 0.5, beach: 0.3, gate: 0.7, boat: 0.75, paw: 0.55, cross: 0.4, sail: 0.4, towel: 0.4,
  winter: 0.3, nighttrain: 0.5, coin: 0.7, tin: 0.6, gold: 0.4, maples: 0.6, nara: 0.5, pillar: 0.6, goldcup: 0.65,
  shade: 0.75, drizzle: 0.75, towelback: 0.45, sheet: 0.6, alone: 0.5, contest: 0.5, lend: 0.45, swap: 0.5, ribbon: 0.55, farewell: 0.5,
  harbour: 0.62, bag: 0.5, lemonface: 0.5, ferrygate: 0.45, workshop: 0.65, paddles: 0.5, mrrp: 0.55, pier: 0.45, late: 0.5, lantern: 0.5, stand: 0.7, kept: 0.5,
  inn: 0.6, footbath: 0.3, slippers: 0.8, stove: 0.75, basket: 0.85, guestbook: 0.5, coldpaws: 0.3, woodgame: 0.5, deepsnow: 0.95, carried: 0.5, forty: 0.5, nightstop: 0.6, wetslippers: 0.8, blank: 0.6,
  rows: 0.51, bush: 0.48, night88: 0.48, basket10: 0.47,
  ...FESTIVAL,
};
/** For all others: everything that matters is in the upper three quarters. */
const UPPER = 0.1;

export function focusOf(shot: Shot): number {
  return FOCUS[shot] ?? UPPER;
}

/** The crowd stands close to the edge. Leave its outermost ears inside the frame. */
const margins: Partial<Record<Shot, number>> = {};
for (const shot of Object.keys(FESTIVAL) as Shot[]) {
  const left = sideOf(shot) === 'right';
  margins[shot] = SHEET.part * Math.min(...SCENES[shot]!.cats.map(cat => (left ? cat.x : 1 - cat.x) - cat.w / 2));
}

export function paintingSway(shot: Shot, scale: number, sway: number): number {
  const margin = margins[shot];
  return margin === undefined ? sway : Math.min(sway, Math.max(0, margin * scale - TUNING.story.outline));
}

/** On a square tablet the far star would otherwise be outside the frame. */
export function paintingScaleX(shot: Shot, frame: Box, scale: number): number {
  const { stars } = TUNING.story9;
  return shot === 'lit' ? Math.min(scale, frame.w / (stars.right + stars.height)) : scale;
}

function catBounds(shot: Shot) {
  const cats = SCENES[shot]!.cats;
  return { top: Math.min(...cats.map(cat => cat.top)), foot: Math.max(...cats.map(cat => cat.foot)) };
}
const bounds: Partial<Record<Shot, { top: number; foot: number }>> = {
  hilltop: catBounds('hilltop'), rolling: { top: .22, foot: .89 }, clothagain: { top: .11, foot: .83 },
  shed10: catBounds('shed10'), wetagain: catBounds('wetagain'), gate10: catBounds('gate10'),
  porch10: { top: .26, foot: .91 },
  rows: catBounds('rows'), bush: catBounds('bush'), night88: catBounds('night88'), basket10: catBounds('basket10'),
  shoulders: catBounds('shoulders'), paste: catBounds('paste'), shed: catBounds('shed'),
  // Leave room above the lamp, the cloth and the ears of the big lantern too.
  bones: { top: 0.04, foot: 0.91 }, covered: { top: 0.048, foot: 0.9 },
  walk: { top: 0.035, foot: 0.94 }, draw: { top: 0.19, foot: 0.935 }, lit: { top: 0.16, foot: 0.925 },
};

// On a wide phone, even the smallest full-width crop can be taller than
// the space from the kitten's ears to Ringo's feet. Limit vertical zoom on
// these paintings, keeping the picture edge to edge and the outline inside.
export function paintingHeight(shot: Shot, frame: Box, tall: number): number {
  if (!bounds[shot]) return tall;
  const focus = focusOf(shot);
  const { top, foot } = bounds[shot];
  const ink = TUNING.story.outline / 2;
  return Math.min(tall, (frame.h * focus - ink) / (focus - top),
    (frame.h * (1 - focus) - ink) / (foot - focus));
}

/** The scale at which a picture just covers its frame. */
export function coverScale(frame: Box, width: number, height: number): number {
  return Math.max(frame.w / width, frame.h / height);
}

/** Upper edge of a painting that is drawn `tall`. It always covers the frame. */
export function paintingTop(frame: Box, tall: number, focus: number): number {
  return frame.y - frame.h / 2 - (tall - frame.h) * focus;
}

/** Left edge of a painting that is drawn `wide`. Its cats stay near their edge of the screen and drift by `sway`, but the edge of the painting never shows. */
export function paintingLeft(frame: Box, wide: number, side: Side, sway: number): number {
  const hidden = Math.min(Math.max(0, wide - frame.w), Math.max(0, sway));
  return side === 'right' ? frame.x - frame.w / 2 - hidden : frame.x + frame.w / 2 + hidden - wide;
}

/** The painted layers of the opening all share this canvas. The scenery goes on to `wide` on the right. */
export const CANVAS = { w: 1024, h: 1855, ground: 1215, wide: 2324 };

/** How close the layers are seen, which height of their canvas is in the middle of the picture, and how much of their left edge is out of it. */
export interface Look {
  readonly close: number;
  readonly middle: number;
  readonly hidden: number;
}
/** Around the big truck, at home with the small one, and inside at the shutter: first where Chasen pushes, then with the open window. */
export const LOOKS = {
  around: { close: 1.01, middle: 775, hidden: 0 },
  home: { close: 1.2, middle: 832, hidden: 100 },
  push: { close: 1.01, middle: 880, hidden: 0 },
  open: { close: 1.01, middle: 838, hidden: 0 },
} as const satisfies Readonly<Record<string, Look>>;

export function layersScale(frame: Box, { close }: Look): number {
  return coverScale(frame, SHEET.w, SHEET.h) * close;
}

/** Where the middle of the layers is on the screen. */
export function layersMiddle(frame: Box, look: Look): number {
  return frame.x - frame.w / 2 + (CANVAS.w / 2 - look.hidden) * layersScale(frame, look);
}

/** Upper edge of the canvas on the screen. */
export function layersTop(frame: Box, look: Look): number {
  const scale = layersScale(frame, look);
  const rows = frame.h / scale;
  return frame.y - frame.h / 2 - Math.min(CANVAS.h - rows, Math.max(0, look.middle - rows / 2)) * scale;
}
