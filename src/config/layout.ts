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
  readonly safe: Insets;
  /** Portrait area that holds the game. Wider screens only add wall and counter around it. */
  readonly stage: Box;
  /** Surface of a full bowl of tea: bowl space (0,0) is its centre, 1 its rim. */
  readonly bowl: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number };
  /** Back edge of the counter. Guests sit behind it. */
  readonly counterY: number;
  /** Chasen sits on the counter. `y` is his seat, `height` his full height. */
  readonly cat: Standing;
  /** Touches that start here work the bowl. */
  readonly touchArea: Box;
  /** Top of the buttons' strip. */
  readonly stripY: number;
  /** By centre. */
  readonly mute: Box;
  readonly purse: Box;
}

/** Something that stands on a spot: its bottom middle, and how tall it is. */
export interface Standing {
  readonly x: number;
  readonly y: number;
  readonly height: number;
}

/** Drawing units: the bowl is drawn 100 units from centre to rim. */
export const BOWL_UNITS = 100;
/** How round the tea looks from where the player sits. */
export const BOWL_TILT = 0.66;

const MAX_DENSITY = 2;
const MAX_CANVAS_PIXELS = 6_000_000;
const WIDEST_STAGE = 0.64;
const MARGIN = 12;
const BAR = 48;
const STATION_GAP = 14;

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

  const stripY = height - safe.bottom - stationSize(stage) - 2 * STATION_GAP;
  const rx = Math.min(stage.w * 0.37, stage.h * 0.19);
  const ry = rx * BOWL_TILT;
  const bowlY = stripY - rx * 1.12;
  const bowlTop = bowlY - ry;
  const counterY = bowlTop - stage.h * 0.115;
  const barY = safe.top + MARGIN + BAR / 2;
  const catHeight = Math.min(stage.h * 0.17, stage.w * 0.34);

  const touchTop = counterY + 4;
  return {
    width,
    height,
    density,
    safe,
    stage,
    bowl: { x: centre, y: bowlY, rx, ry },
    counterY,
    cat: { x: stage.x + stage.w - catHeight * 0.52, y: counterY + catHeight * 0.8, height: catHeight },
    touchArea: { x: 0, y: touchTop, w: width, h: stripY - touchTop },
    stripY,
    mute: { x: stage.x + stage.w - MARGIN - BAR / 2, y: barY, w: BAR, h: BAR },
    purse: { x: stage.x + MARGIN + 50, y: barY, w: 100, h: 40 },
  };
}

/** Width of a round station button. */
export function stationSize(stage: Box): number {
  return Math.max(56, Math.min(84, stage.w * 0.21, stage.h * 0.11));
}

/** Station buttons, by centre, spread evenly in thumb reach. */
export function stationPlace({ stage, stripY }: Layout, index: number, count: number): Box {
  const size = stationSize(stage);
  const step = Math.min(stage.w / count, size * 1.7);
  return { x: stage.x + stage.w / 2 + (index - (count - 1) / 2) * step, y: stripY + STATION_GAP + size / 2, w: size, h: size };
}

/** The little tray at the left end of the counter, by centre. */
export function trayPlace({ stage, counterY }: Layout): Box {
  const w = Math.max(60, Math.min(stage.w * 0.25, stage.h * 0.15));
  const h = Math.max(52, stage.h * 0.1);
  return { x: stage.x + w / 2 + 6, y: counterY + Math.max(stage.h * 0.07, h / 2), w, h };
}

/** The flow badge, below the sound button, by centre. */
export function flowPlace({ mute }: Layout): Box {
  return { x: mute.x, y: mute.y + mute.h + 8, w: 46, h: 46 };
}

/** The day's goal bar on the wooden beam under the top row, by centre. */
export function goalPlace({ stage, purse }: Layout): Box {
  return { x: stage.x + stage.w / 2, y: purse.y + purse.h / 2 + 6, w: stage.w * 0.62, h: 11 };
}

/** A hired cat beside the stations: 0 on the left, 1 on the right. Height 0 when there is no room. */
export function staffPlace(layout: Layout, side: 0 | 1, stations: number): Standing {
  const { stage, stripY, height } = layout;
  const first = stationPlace(layout, 0, stations);
  const room = first.x - first.w / 2 - stage.x - 6;
  const tall = Math.min(room / 0.97, height - layout.safe.bottom - stripY - 6);
  const x = stage.x + 3 + room / 2;
  return {
    x: side === 0 ? x : 2 * stage.x + stage.w - x,
    y: height - layout.safe.bottom,
    height: tall < 40 ? 0 : tall,
  };
}

/** Where a guest sits. The bottom of the guest is on the counter's back edge. */
export function seatPlace({ stage, counterY }: Layout, seat: number, seats: number): Standing {
  const share = (seat + 1) / (seats + 1);
  const spread = seats === 2 ? 1.3 : 1.12;
  const x = stage.x + stage.w * (0.5 + (share - 0.5) * spread);
  const room = counterY - stage.y - BAR - MARGIN;
  return { x, y: counterY, height: Math.min(room * 0.6, stage.w * (seats > 2 ? 0.36 : 0.4)) };
}

/** The paper order slip above a guest, by centre. It may touch the guest's ears. */
export function slipPlace(layout: Layout, seat: number, seats: number): Box {
  const place = seatPlace(layout, seat, seats);
  const top = layout.stage.y + BAR + MARGIN + 10;
  const bottom = place.y - place.height * 0.94;
  const h = Math.max(62, Math.min(112, bottom - top));
  return { x: place.x, y: bottom - h / 2, w: Math.min(h * 0.86, layout.stage.w / Math.max(seats, 3) - 8), h };
}

/** Touch area of a guest and their slip, by centre. */
export function guestTouch(layout: Layout, seat: number, seats: number): Box {
  const place = seatPlace(layout, seat, seats);
  const slip = slipPlace(layout, seat, seats);
  // Never under the top row, however low the screen.
  const top = Math.max(slip.y - slip.h / 2, layout.mute.y + layout.mute.h / 2);
  return { x: place.x, y: (top + place.y) / 2, w: Math.max(place.height, slip.w), h: place.y - top };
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
