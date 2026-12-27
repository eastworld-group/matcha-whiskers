/** Where everything sits, in CSS pixels. Pure maths, so any screen size can be checked in a test. */

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Layout {
  readonly width: number;
  readonly height: number;
  /** Canvas pixels per CSS pixel. */
  readonly density: number;
  /** Portrait area that holds the game. Wider screens only add wall and counter around it. */
  readonly stage: Box;
  /** Surface of a full bowl of tea: bowl space (0,0) is its centre, 1 its rim. */
  readonly bowl: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number };
  /** Back edge of the counter. Chasen sits behind it. */
  readonly counterY: number;
  readonly cat: { readonly x: number; readonly y: number; readonly scale: number };
  /** Touches that start here work the bowl. */
  readonly touchArea: Box;
  /** Buttons, by centre. */
  readonly serve: Box;
  readonly replay: Box;
  readonly mute: Box;
}

/** Drawing units: the bowl is drawn 100 units from centre to rim. */
export const BOWL_UNITS = 100;
/** How round the tea looks from where the player sits. */
export const BOWL_TILT = 0.66;

const MAX_DENSITY = 2;
const MAX_CANVAS_PIXELS = 6_000_000;
const WIDEST_STAGE = 0.64;
const MARGIN = 14;
const CAT_WIDTH = 135;
const CAT_HEIGHT = 182;

export function computeLayout(width: number, height: number, safe: Insets, pixelRatio: number): Layout {
  const density = Math.min(pixelRatio, MAX_DENSITY, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
  const innerWidth = width - safe.left - safe.right;
  const innerHeight = height - safe.top - safe.bottom;
  const stageWidth = Math.min(innerWidth, innerHeight * WIDEST_STAGE);
  const stage: Box = {
    x: safe.left + (innerWidth - stageWidth) / 2,
    y: safe.top,
    w: stageWidth,
    h: innerHeight,
  };
  const centre = stage.x + stage.w / 2;

  const serveHeight = 52;
  const serveY = height - safe.bottom - MARGIN - serveHeight / 2;
  const rx = Math.min(stage.w * 0.41, stage.h * 0.25);
  const ry = rx * BOWL_TILT;
  const lowest = serveY - serveHeight / 2 - 8 - rx;
  const bowlY = Math.min(lowest, safe.top + stage.h * 0.66);
  const counterY = bowlY - ry - rx * 0.34;
  const roomForCat = counterY - safe.top - MARGIN;

  const touchTop = bowlY - ry * 2.3;
  return {
    width,
    height,
    density,
    stage,
    bowl: { x: centre, y: bowlY, rx, ry },
    counterY,
    cat: { x: centre, y: counterY, scale: Math.min((stage.w * 0.62) / CAT_WIDTH, roomForCat / CAT_HEIGHT) },
    touchArea: { x: 0, y: touchTop, w: width, h: height - touchTop },
    serve: { x: centre, y: serveY, w: 148, h: serveHeight },
    replay: { x: centre, y: serveY - 4, w: 60, h: 60 },
    mute: { x: stage.x + stage.w - MARGIN - 24, y: safe.top + MARGIN + 24, w: 48, h: 48 },
  };
}

/** Size of the tea surface at a water level, as a share of a full bowl. */
export function teaSize(water: number): number {
  return 0.62 + 0.38 * Math.pow(water, 0.8);
}

/** How far the tea surface sits below that of a full bowl, in drawing units. */
export function teaDepth(water: number): number {
  return 20 * (1 - water);
}

/** Is this point inside a box given by its top left corner? */
export function inBox(box: Box, x: number, y: number): boolean {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

/** Is this point on a button given by its centre? */
export function onButton(button: Box, x: number, y: number): boolean {
  return Math.abs(x - button.x) <= button.w / 2 && Math.abs(y - button.y) <= button.h / 2;
}
