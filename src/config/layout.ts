/** Where everything sits, in CSS pixels. Pure maths, so any screen size can be checked in a test. */

import type { Spot } from '../shared/types';
import { lineSpot, tableSpot } from './floor';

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
  /** The view through the truck's window, from the open hatch down to the sill. Spots on the terrace are shares of it. */
  readonly view: Box;
  /** Front edge of the sill. The kitchen counter starts here. */
  readonly kitchenY: number;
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
/** Half the width of the whole bowl, compared with the tea in it. */
const BOWL_BODY = 1.16;

const MAX_DENSITY = 2;
const MAX_CANVAS_PIXELS = 6_000_000;
const WIDEST_STAGE = 0.64;
const MARGIN = 10;
const BAR = 48;
const STATION_GAP = 11;

export function computeLayout(width: number, height: number, safe: Insets, pixelRatio: number): Layout {
  const density = Math.min(pixelRatio, MAX_DENSITY, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
  const innerWidth = width - safe.left - safe.right;
  const innerHeight = height - safe.top - safe.bottom;
  const stageWidth = Math.min(innerWidth, innerHeight * WIDEST_STAGE);
  const stage: Box = { x: safe.left + (innerWidth - stageWidth) / 2, y: safe.top, w: stageWidth, h: innerHeight };
  const barY = safe.top + MARGIN + BAR / 2;
  const top = barY + BAR / 2 - 4;
  const sillY = safe.top + innerHeight * 0.53;
  const kitchenY = sillY + Math.max(46, innerHeight * 0.088);
  const stripY = height - safe.bottom - stationSize(stage) - 2 * STATION_GAP;
  const rx = Math.min(stage.w * 0.235, (stripY - kitchenY) * 0.48);
  const side = stage.w / 2 - rx * BOWL_BODY;
  return {
    width,
    height,
    density,
    safe,
    stage,
    bowl: { x: stage.x + stage.w / 2, y: stripY - rx * 1.12, rx, ry: rx * BOWL_TILT },
    view: { x: stage.x, y: top, w: stage.w, h: sillY - top },
    kitchenY,
    touchArea: { x: stage.x + side, y: kitchenY, w: 2 * rx * BOWL_BODY, h: stripY - kitchenY },
    stripY,
    mute: { x: stage.x + stage.w - MARGIN - BAR / 2, y: barY, w: BAR, h: BAR },
    purse: { x: stage.x + MARGIN + 44, y: barY, w: 88, h: 38 },
  };
}

/** Width of a round station button. */
export function stationSize(stage: Box): number {
  return Math.max(52, Math.min(80, stage.w * 0.2, stage.h * 0.1));
}

/** Station buttons, by centre, spread evenly in thumb reach. */
export function stationPlace({ stage, stripY }: Layout, index: number, count: number): Box {
  const size = stationSize(stage);
  const step = Math.min(stage.w / count, size * 1.6);
  return { x: stage.x + stage.w / 2 + (index - (count - 1) / 2) * step, y: stripY + STATION_GAP + size / 2, w: size, h: size };
}

/** A spot on the terrace, in pixels. */
export function spotPlace({ view }: Layout, { u, v }: Spot): { x: number; y: number } {
  return { x: view.x + u * view.w, y: view.y + v * view.h };
}

/** Height of a guest sitting at a table. */
export function guestHeight({ view }: Layout, tables: number): number {
  return Math.min(view.w * (tables > 2 ? 0.215 : 0.25), view.h * 0.235);
}

/** Whoever is closer to the window looks a little bigger. 1 at the tables. */
export function nearness(v: number): number {
  return 1 + (v - 0.7) * 0.75;
}

/** Height of a cat on its feet. Heads are as big as on the guests who sit, so nobody grows or shrinks by standing up. */
export function walkerHeight(layout: Layout, v: number, tables: number, chasen = false): number {
  return guestHeight(layout, tables) * (chasen ? 1.5 : 1.35) * nearness(v);
}

/** A low table, by the middle of its feet. */
export function tablePlace(layout: Layout, table: number, tables: number): { x: number; y: number; w: number; h: number } {
  const w = guestHeight(layout, tables) * 1.22;
  return { ...spotPlace(layout, tableSpot(table, tables)), w, h: w * 0.48 };
}

/** The guest behind the table: bottom middle of the picture, resting on the table's far edge. */
export function guestPlace(layout: Layout, table: number, tables: number): Standing {
  const { x, y, h } = tablePlace(layout, table, tables);
  return { x, y: y - h * 0.72, height: guestHeight(layout, tables) };
}

/** The order slip above a guest, by centre. */
export function slipPlace(layout: Layout, table: number, tables: number, items: number): Box {
  const { x, y, height } = guestPlace(layout, table, tables);
  const h = Math.max(38, height * 0.62);
  const w = h * (items > 1 ? 1.62 : 0.98);
  const { stage } = layout;
  const half = w / 2 + 3;
  return { x: Math.min(stage.x + stage.w - half, x), y: y - height * 0.97 - h / 2, w, h };
}

/** Touch area of a table with its guest and slip, by centre. Tables never share a pixel. */
export function tableTouch(layout: Layout, table: number, tables: number): Box {
  const { x, y } = tablePlace(layout, table, tables);
  const slip = slipPlace(layout, table, tables, 1);
  const top = slip.y - slip.h / 2;
  const bottom = y + layout.view.h * 0.05;
  return { x, y: (top + bottom) / 2, w: layout.view.w * (tables > 2 ? 0.25 : 0.34), h: bottom - top };
}

/** The guests in line, touched to show the free table. */
export function lineTouch(layout: Layout): Box {
  const { view } = layout;
  const { y } = spotPlace(layout, lineSpot(0));
  const h = walkerHeight(layout, lineSpot(0).v, 2) * 1.1;
  return { x: view.x + view.w * 0.1, y: y - h / 2 + 8, w: view.w * 0.2, h };
}

/** A tray on the sill, by centre. */
export function trayPlace({ stage, view, kitchenY }: Layout, index: number, count: number): Box {
  const sill = view.y + view.h;
  const w = Math.min(stage.w * 0.28, 116);
  const h = Math.max(44, (kitchenY - sill) * 0.86);
  return { x: stage.x + stage.w * (0.56 + (index - (count - 1) / 2) * 0.31), y: kitchenY - h / 2 - 2, w, h };
}

/** The cake stand at the left end of the sill: bottom middle. */
export function cakePlace({ stage, view, kitchenY }: Layout): Standing & { readonly w: number } {
  const sill = view.y + view.h;
  return { x: stage.x + stage.w * 0.13, y: kitchenY - 9, w: Math.min(stage.w * 0.225, 100), height: (kitchenY - sill) * 1.12 };
}

/** Finished things in line for Chasen, on the back edge of the sill: bottom middle. 0 is the next one he takes. */
export function railPlace({ stage, view }: Layout, index: number): Standing {
  return { x: stage.x + stage.w * (0.5 - index * 0.085), y: view.y + view.h + 6, height: Math.min(34, view.h * 0.09) };
}

/** Left of the bowl, by centre. A hired cat finds room below it. */
export function grillPlace({ stage, bowl, kitchenY, stripY }: Layout): Box {
  const room = bowl.x - bowl.rx * BOWL_BODY - stage.x;
  const band = stripY - kitchenY;
  const size = Math.max(48, Math.min(room - 6, band * 0.5, 92));
  return { x: stage.x + room / 2, y: kitchenY + Math.max(4, (band - size) * 0.3) + size / 2, w: size, h: size };
}

/** A hired cat peeks over the button strip: 0 below the grill, 1 below the paw button. */
export function staffPlace(layout: Layout, side: 0 | 1): Standing {
  const above = side === 0 ? grillPlace(layout) : pawPlace(layout);
  return { x: above.x, y: layout.stripY, height: Math.min(66, layout.stripY - above.y - above.h / 2 - 2) };
}

/** The paw button that sends the drink, right of the bowl, by centre. */
export function pawPlace(layout: Layout): Box {
  const grill = grillPlace(layout);
  return { ...grill, x: 2 * layout.stage.x + layout.stage.w - grill.x };
}

/** The kitten peeks out from behind the grill: bottom middle of the picture. */
export function kittenPlace(layout: Layout): Standing {
  const grill = grillPlace(layout);
  return { x: grill.x, y: grill.y - grill.h * 0.28, height: Math.max(48, grill.h * 0.74) };
}

/** Lanterns along the top, by the middle of their upper edge. */
export function lanternPlace({ stage, purse, mute }: Layout, index: number, count: number): Standing {
  const from = purse.x + purse.w / 2 + 6;
  const to = mute.x - mute.w / 2 - 6;
  const step = (to - from) / count;
  return { x: from + step * (index + 0.5), y: stage.y + 6, height: Math.min(44, step * 1.35) };
}

/** The day's little challenge, under the purse, by centre. */
export function goalPlace({ purse }: Layout): Box {
  return { x: purse.x, y: purse.y + purse.h / 2 + 22, w: purse.w, h: 32 };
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

/** No button is smaller than this under a finger, however small it is drawn. */
const FINGER = 44;

/** Is this point on a button given by its centre? `scale` is the size of one unit on the screen. */
export function onButton(button: Box, x: number, y: number, scale = 1): boolean {
  const least = FINGER / scale;
  return Math.abs(x - button.x) <= Math.max(button.w, least) / 2 && Math.abs(y - button.y) <= Math.max(button.h, least) / 2;
}
