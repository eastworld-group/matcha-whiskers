/** Where everything sits, in CSS pixels. Pure maths, so any screen size can be checked in a test. */

import type { Spot } from '../shared/types';
import { contestSpot, hanaSpot, tableSpot } from './floor';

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
  /** Pair neighbouring place settings on a single low table. */
  readonly pairs?: number;
  readonly width: number;
  readonly height: number;
  /** Canvas pixels per CSS pixel. */
  readonly density: number;
  readonly safe: Insets;
  /** How much bigger the signs and round buttons are than on a phone: 1 on every phone, more on a tablet. */
  readonly ui: number;
  /** The part of the screen without notches and home bars, wider than high. Everything to see or touch is in it. Floor and counter go on around it. */
  readonly stage: Box;
  /** Surface of a full bowl of tea: bowl space (0,0) is its centre, 1 its rim. */
  readonly bowl: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number };
  /** The terrace over the counter, from the top of the screen. Spots on the terrace are shares of it. */
  readonly view: Box;
  /** Where the terrace ends and the counter starts. */
  readonly kitchenY: number;
  /** Touches that start here work the bowl. */
  readonly touchArea: Box;
  /** The counter left and right of the bowl, by their top left corners: tools here, food and the paw button there. */
  readonly left: Box;
  readonly right: Box;
  /** By centre. */
  readonly mute: Box;
  readonly purse: Box;
  /** Stops the day and the story. Beside the mute button on both. */
  readonly pause: Box;
  /** The button that opens the recipes. */
  readonly help: Box;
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
/** Beyond this many heights the screen only shows more floor and counter at its sides. */
const WIDEST_STAGE = 2.5;
/** From this size on, a screen is a tablet, held further away. Signs and buttons grow with it, up to a limit. */
const TABLET = { w: 852, h: 500, most: 1.4 };
const MARGIN = 8;
const BAR = 44;
/** Share of the height that the terrace gets. */
const TERRACE = 0.55;
/** The bowl's body below its middle, and the space above for the rim, in half widths of the tea. */
const BOWL_BELOW = 1.08;
const BOWL_ABOVE = 0.84;
/** Air between the counter's buttons. */
const GAP = 7;

/** `width` is the long side: whoever holds the phone upright sees the game turned, see `src/game/page.ts`. */
export function computeLayout(width: number, height: number, safe: Insets, pixelRatio: number, pairs = 0): Layout {
  const density = Math.min(pixelRatio, MAX_DENSITY, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)));
  const innerWidth = width - safe.left - safe.right;
  const innerHeight = height - safe.top - safe.bottom;
  const stageWidth = Math.min(innerWidth, innerHeight * WIDEST_STAGE);
  const stage: Box = { x: safe.left + (innerWidth - stageWidth) / 2, y: safe.top, w: stageWidth, h: innerHeight };
  const ui = Math.min(TABLET.most, Math.max(1, Math.min(stage.w / TABLET.w, stage.h / TABLET.h)));
  const [margin, bar] = [MARGIN * ui, BAR * ui];
  const barY = safe.top + margin - 2 + bar / 2;
  // On a squarer screen the counter would be higher than its things are wide, so the terrace gets more.
  const counter = Math.min(innerHeight * (1 - TERRACE), stage.w * 0.36);
  const kitchenY = safe.top + innerHeight - counter;
  const rx = Math.min(stage.w * 0.122, (counter - 6) / (BOWL_BELOW + BOWL_ABOVE));
  const side = stage.w / 2 - rx * BOWL_BODY;
  const bowlY = kitchenY + 4 + rx * BOWL_ABOVE + Math.max(0, counter - 6 - rx * (BOWL_BELOW + BOWL_ABOVE)) / 2;
  const sides = { y: kitchenY + GAP, w: side - 2 * GAP, h: counter - 2 * GAP };
  return {
    width,
    height,
    pairs, density,
    safe,
    ui,
    stage,
    bowl: { x: stage.x + stage.w / 2, y: bowlY, rx, ry: rx * BOWL_TILT },
    view: { x: stage.x, y: safe.top, w: stage.w, h: kitchenY - safe.top },
    kitchenY,
    touchArea: { x: stage.x + side, y: kitchenY, w: 2 * rx * BOWL_BODY, h: height - kitchenY },
    left: { x: stage.x + GAP, ...sides },
    right: { x: stage.x + stage.w - side + GAP, ...sides },
    mute: { x: stage.x + stage.w - margin - bar / 2, y: barY, w: bar, h: bar },
    pause: { x: stage.x + stage.w - margin - bar * 1.5 - 4, y: barY, w: bar, h: bar },
    help: { x: stage.x + stage.w - margin - bar * 2.5 - 8, y: barY, w: bar, h: bar },
    purse: { x: stage.x + margin + 44 * ui, y: barY, w: 88 * ui, h: 36 * ui },
  };
}

/** Station buttons, by centre: up to three in a row, the others below. The helping cats stand between them and the bowl. */
export function stationPlace({ left, ui }: Layout, index: number, count: number): Box {
  const rows = count > 3 ? 2 : 1;
  const columns = Math.ceil(count / rows);
  const room = left.w - staffWidth(left);
  const size = Math.min(84 * ui, (room - (columns - 1) * GAP) / columns, (left.h - (rows - 1) * GAP) / rows);
  const row = Math.floor(index / columns);
  const inRow = Math.min(columns, count - row * columns);
  return {
    x: left.x + room / 2 + ((index % columns) - (inRow - 1) / 2) * (size + GAP),
    y: left.y + left.h / 2 + (row - (rows - 1) / 2) * (size + GAP),
    w: size,
    h: size,
  };
}

/** The column of the helping cats, beside the bowl. */
function staffWidth(left: Box): number {
  return Math.min(left.w * 0.27, left.h * 0.52);
}

/** Between the two helpers, clear of both station rows and the bowl. */
export function cancelPlace({ left }: Layout): { x: number; y: number } {
  return { x: left.x + left.w - staffWidth(left)/2, y: left.y + left.h/2 };
}

/** A spot on the terrace, in pixels. */
export function spotPlace({ view }: Layout, { u, v }: Spot): { x: number; y: number } {
  return { x: view.x + u * view.w, y: view.y + v * view.h };
}

// Aisle for the queue and crew, then one touch lane per order.
const GATE_WIDTH = 0.21;
const SEATING = 0.78;
const TABLE_LINE = 0.935;
const SINGLE_LINE = 0.86;
const DIAMETER = 1.22;
const TOGETHER = 0.91;
const CARD = 0.69;

function orderTop({ help, view }: Layout): number {
  return help.y + help.h / 2 + Math.max(5, view.w * 0.01);
}

export function guestHeight(layout: Layout, tables: number): number {
  const { view } = layout;
  if (tables >= 3) {
    // One lane per guest. Reserve the top buttons, a two-item order, ears
    // and the back edge of the round tabletop before scaling the cast.
    const room = view.y + view.h * SINGLE_LINE - orderTop(layout) - Math.max(6, view.w * 0.01);
    const normal = Math.min(room / (CARD + 1.12 + DIAMETER * 0.48 * 0.72), view.w * 0.096);
    if (!layout.pairs || tables !== 3) return normal;
    // Two original tables are larger. Leave the paws above their back edges.
    const back = view.y + view.h * TABLE_LINE - guestHeight(layout, 2) * DIAMETER * 0.48 * 0.82;
    const slip = Math.max(30, normal * CARD);
    return Math.min(normal, (back - orderTop(layout) - 1.1 * slip - 1) / 1.12);
  }
  // One table is only there for Grandma's first bowl: everything comes closer.
  return Math.min((view.w / Math.max(3, tables)) * 0.56, view.h * 0.335) * (tables === 1 ? 1.3 : 1);
}

/** Whoever is closer to the counter looks a little bigger. 1 at the tables. */
export function nearness(v: number): number {
  return 1 + (v - 0.83) * 0.6;
}

/** Height of a cat on its feet. Heads are as big as on the guests who sit, so nobody grows or shrinks by standing up. */
export function walkerHeight(layout: Layout, v: number, tables: number, chasen = false): number {
  return guestHeight(layout, tables) * (chasen ? (tables === 1 ? 1.25 : 1.17) : 1.35) * nearness(v);
}

/** Paired addresses come first. Extra furniture keeps its own single seats. */
export function sharesTable(layout: Layout, seat: number, count: number): boolean {
  return seat >= 0 && seat < (layout.pairs ?? 0) * 2 && (seat ^ 1) < count;
}

export function seatSpot(layout: Layout, seat: number, count: number): Spot {
  if (count < 3) return tableSpot(seat, count);
  if (!layout.pairs) return { u: tableSpot(seat, count).u, v: SINGLE_LINE };
  const step = SEATING / count;
  const gap = Math.min(step * 0.9, guestHeight(layout, count) * 1.06 / layout.view.w);
  const inset = sharesTable(layout, seat, count) ? (seat % 2 ? -1 : 1) * (step - gap) / 2 : 0;
  return { u: GATE_WIDTH + step * (seat + 0.5) + inset, v: count === 3 ? TABLE_LINE : SINGLE_LINE };
}

/** A place setting, by the middle of its feet. Cups are closer together than cushions. */
export function tablePlace(layout: Layout, table: number, tables: number): { x: number; y: number; w: number; h: number } {
  // The tabletop belongs to the furniture, not the number of occupied seats.
  const w = guestHeight(layout, tables - (layout.pairs ?? 0)) * DIAMETER;
  if (sharesTable(layout, table, tables)) {
    const seat = spotPlace(layout, seatSpot(layout, table, tables));
    const other = spotPlace(layout, seatSpot(layout, table ^ 1, tables));
    const x = (seat.x + other.x) / 2 + (table % 2 ? 1 : -1) * w * 0.23;
    return { x, y: seat.y, w: w * 0.46, h: w * 0.48 };
  }
  return { ...spotPlace(layout, seatSpot(layout, table, tables)), w, h: w * 0.48 };
}

/** A single cup is centred. Two items leave room for one another and their steam. */
export function cupOffset(index: number, items: number): number {
  return items > 1 ? (index === 0 ? -0.16 : 0.24) : 0;
}

/** The guest behind the table: bottom middle of the picture, resting on the table's far edge. */
export function guestPlace(layout: Layout, table: number, tables: number): Standing {
  const { x, y, h } = tablePlace(layout, table, tables);
  const height = guestHeight(layout, tables);
  if (layout.pairs) {
    const seat = spotPlace(layout, seatSpot(layout, table, tables));
    const pair = sharesTable(layout, table, tables);
    return { x: seat.x, y: y - h * (tables === 3 ? 0.82 : 0.72), height: height * (pair ? TOGETHER : 1) };
  }
  return { x, y: y - h * 0.72, height };
}

// From the front edge back up the path beside the gate. Heights diminish with distance.
const PATH = [
  [0.955, 0.991, 1], [0.805, 0.985, 1], [0.555, 0.992, 1], [0.325, 0.984, 1],
  [0.185, 0.985, 1], [0.127, 0.932, 0.82], [0.108, 0.845, 0.66],
] as const;
export const PATH_LIGHTS = PATH.length;

export function pathLight({ view }: Layout, index: number): Standing {
  const [u, v, size] = PATH[index]!;
  return { x: view.x + view.w * u, y: view.y + view.h * v, height: Math.min(view.h * 0.102, view.w * 0.036) * size };
}

/** The bath is tucked below the queue, outside the path from the gate to any cushion. */
export function bathPlace({ view }: Layout): Standing {
  return { x: view.x + view.w * 0.0525, y: view.y + view.h * 0.992, height: Math.min(view.h * 0.21, view.w * 0.1) };
}

/** Grandma on her cushion, by the middle of its lower edge. She sits a little further away than the guests. */
export function hanaPlace(layout: Layout, tables: number): Standing {
  if (tables >= 3) return { ...spotPlace(layout, { u: 0.056, v: 0.56 }), height: guestHeight(layout, tables) };
  return { ...spotPlace(layout, hanaSpot(tables)), height: guestHeight(layout, tables) * (tables >= 5 ? 1.02 : 1.12) };
}

/** Gen on his mat, by the middle of its lower edge. Smaller, because he sits far at the back. */
export function contestPlace(layout: Layout, tables: number): Standing {
  if (tables >= 3) return { ...spotPlace(layout, { u: 0.16, v: 0.56 }), height: guestHeight(layout, tables) };
  return { ...spotPlace(layout, contestSpot(tables)), height: guestHeight(layout, tables) * 0.8 };
}

/** An order may hang this far over a sitting guest, as a share of its height, before it hides the eyes. And how far from the middle of the face the eyes reach. */
const BROW = 0.24;
const CHEEK = 0.2;

/** The order slip above a guest, by centre. `tall` leaves room for something high on the head, as far as the screen has it. */
export function slipPlace(layout: Layout, table: number, tables: number, items: number, tall = 0): Box {
  if (tables < 3) return singleSlip(layout, table, tables, items, tall);
  const height = guestHeight(layout, tables);
  const { view } = layout;
  const h = Math.min(Math.max(30, height * CARD), view.w * SEATING / tables * 0.45);
  const w = h * (items > 1 ? 1.62 : 0.98);
  const seat = guestPlace(layout, table, tables);
  const centre = view.x + view.w * (GATE_WIDTH + (table + 0.5) * SEATING / tables);
  const inner = view.w * SEATING / tables / 2 - h * 0.96;
  const x = layout.pairs ? Math.max(centre - inner, Math.min(centre + inner, seat.x))
    : Math.min(seat.x, view.x + view.w - w / 2 - h * 0.12);
  return { x, y: orderTop(layout) + h / 2, w, h };
}

function singleSlip(layout: Layout, table: number, tables: number, items: number, tall: number): Box {
  const { x, y, height } = guestPlace(layout, table, tables);
  const h = Math.max(36, height * (tables === 1 ? 0.5 : 0.6));
  const w = h * (items > 1 ? 1.62 : 0.98);
  const { stage } = layout;
  const half = w / 2 + 3;
  const at = Math.min(stage.x + stage.w - half, x);
  const { help } = layout;
  const goal = goalPlace(layout);
  const above = Math.min(y - height * 0.95 - h / 2, Math.max(layout.view.y + h / 2 + 4, y - height * (0.95 + tall) - h / 2));
  // The first and last tables are under the coins and the round buttons.
  const [from, to] = [goal.x + goal.w / 2 + half, help.x - help.w / 2 - half];
  const side = at > to ? -1 : at < from ? 1 : 0;
  const under = side < 0 ? help.y + help.h / 2 + h / 2 : side > 0 ? goal.y + goal.h / 2 + h / 2 : -Infinity;
  if (under + h / 2 <= y - height * (1 - BROW)) return { x: at, y: Math.max(under, above), w, h };
  // There an order would hang over the eyes. So it moves beside the face, or next to the buttons if that is closer.
  const beside = w / 2 + height * CHEEK;
  const next = side < 0 ? to : from;
  return Math.abs(next - at) <= beside ? { x: next, y: above, w, h } : { x: at + side * beside, y: under, w, h };
}

/** Touch area of a table with its guest and slip, by centre. Tables never share a pixel. */
export function tableTouch(layout: Layout, table: number, tables: number): Box {
  const { x, y } = tablePlace(layout, table, tables);
  const { view } = layout;
  const slip = slipPlace(layout, table, tables, 1);
  const top = slip.y - slip.h / 2;
  const bottom = Math.min(view.y + view.h, y + view.h * 0.06);
  if (layout.pairs) {
    const w = view.w * SEATING / tables;
    return { x: view.x + view.w * GATE_WIDTH + (table + 0.5) * w, y: (top + bottom) / 2, w, h: bottom - top };
  }
  const step = tables > 1 ? Math.abs(tableSpot(1, tables).u - tableSpot(0, tables).u) : 0.3;
  return { x, y: (top + bottom) / 2, w: view.w * Math.min(step, 0.2), h: bottom - top };
}

/** Food and trays share the room in two rows. The paw button has a column of its own at the thumb. */
function pawWidth({ right }: Layout): number {
  return Math.max(54, Math.min(right.w * 0.3, right.h * 0.62));
}

/** On two-cup days leave a lane between the rows all day. The extra room
 * on large counters lets a tall glass bounce on its tray below the link. */
function pairBand({ right }: Layout): number {
  return Math.max(GAP, Math.min(right.h - 2 * 36, Math.max(40, 28 + Math.ceil(right.h / 10))));
}

function cell(layout: Layout, column: number, columns: number, row: 0 | 1, pairDay: boolean): Box {
  const { right } = layout;
  const room = right.w - pawWidth(layout) - GAP;
  const w = Math.min((room - (columns - 1) * GAP) / columns, right.h * 0.62);
  const between = pairDay ? pairBand(layout) : GAP;
  const h = (right.h - between) / 2;
  return { x: right.x + room / 2 + (column - (columns - 1) / 2) * (w + GAP), y: right.y + h / 2 + row * (h + between), w, h };
}

/** What stands in the upper row, from the bowl to the paw button: only what the truck has. */
export type FoodId = 'cake' | 'grill' | 'iron';
const FOODS: readonly FoodId[] = ['cake', 'grill', 'iron'];

export function foodsOf(has: Readonly<Record<FoodId, unknown>>): readonly FoodId[] {
  return FOODS.filter((food) => has[food]);
}

/** A cake stand, a grill or an iron, by centre. `foods` are those that are there today. */
export function foodPlace(layout: Layout, food: FoodId, foods: readonly FoodId[], pairDay = false): Box {
  return cell(layout, Math.max(0, foods.indexOf(food)), Math.max(1, foods.length), 0, pairDay);
}

/** A tray in the lower row, by centre. */
export function trayPlace(layout: Layout, index: number, count: number, pairDay = false): Box {
  return cell(layout, index, count, 1, pairDay);
}

/** The paw button that sends the drink, by centre. */
export function pawPlace(layout: Layout): Box {
  const { right } = layout;
  const size = pawWidth(layout);
  return { x: right.x + right.w - size / 2, y: right.y + right.h - size / 2, w: size, h: size };
}

/** The little tea plant stands above the paw button, at the edge of the counter and with air between them. */
export function plantPlace(layout: Layout): Box {
  const { right } = layout;
  const paw = pawPlace(layout);
  const size = Math.min(right.h - paw.h - GAP * 1.5, paw.w * 0.85);
  return { x: paw.x, y: right.y + size / 2, w: size, h: size };
}

/** Finished things in line for Chasen, on the edge of the counter: bottom middle. 0 is the next one he takes. */
export function railPlace({ stage, view, ui }: Layout, index: number): Standing {
  return { x: stage.x + stage.w * (0.615 + index * 0.045), y: view.y + view.h + 5, height: Math.min(48 * ui, view.h * 0.19) };
}

/** A hired cat stands between the tools and the bowl: 0 Soba behind, 1 Sumi in front. Bottom middle. */
export function staffPlace({ left }: Layout, side: 0 | 1): Standing {
  const w = staffWidth(left);
  // Reserve both whiskers even at full tilt, plus space for the centre cancel button.
  const height = Math.min(w * 0.8, left.h * 0.39);
  const y = left.y + left.h * (side === 0 ? 0.42 : 0.99);
  return { x: left.x + left.w - w / 2, y, height };
}

/** Kiku looks over the back edge of the counter, behind the little plant: bottom middle. */
export function menderPlace(layout: Layout): Standing {
  const { x, y, h } = plantPlace(layout);
  return { x, y: y + h * 0.1, height: Math.min(h * 1.18, staffPlace(layout, 0).height * 1.18) };
}

/** The kitten peeks out from behind the grill: bottom middle of the picture. */
export function kittenPlace(layout: Layout, foods: readonly FoodId[], pairDay = false): Standing {
  const grill = foodPlace(layout, 'grill', foods, pairDay);
  return { x: grill.x, y: grill.y - grill.h * 0.24, height: Math.max(42, Math.min(grill.h * 0.8, staffPlace(layout, 0).height * 1.1)) };
}

/** Lanterns along the top, by the middle of their upper edge. */
export function lanternPlace(layout: Layout, index: number, count: number): Standing {
  const from = goalPlace(layout).x + goalPlace(layout).w / 2 + 8;
  const to = layout.help.x - layout.help.w / 2 - 8;
  const { ui } = layout;
  const step = Math.min(58 * ui, (to - from) / count);
  return { x: (from + to) / 2 + step * (index - (count - 1) / 2), y: layout.stage.y + 2, height: Math.min(34 * ui, step * 1.1) };
}

/** The day's little challenge, beside the purse, by centre. */
export function goalPlace({ purse, ui }: Layout): Box {
  return { x: purse.x + purse.w + 5, y: purse.y, w: purse.w, h: 32 * ui };
}

/** Size of the tea surface at a water level, as a share of a full bowl. */
export function teaSize(water: number): number {
  return 0.62 + 0.38 * Math.pow(water, 0.8);
}

/** How far the tea surface sits below that of a full bowl, in drawing units. */
export function teaDepth(water: number): number {
  return 20 * (1 - water);
}

/** Pages that cover the game (evening, garden, guest book, recipes) are laid out once in these units, around their middle. */
export const PAGE = { w: 700, h: 340 };
/** On a phone the mute button lies over this part of a page's top right corner. Nothing else may be there. */
export const PAGE_CORNER = { w: 64, h: 56 };

/** Air around a page on a tablet, where it has room above and below, for every bit that `ui` is over 1. */
const PAGE_AIR = 120;

/** Where the middle of a page is, and how many pixels one of its units has. */
export function pagePlace({ stage, ui }: Layout): { readonly x: number; readonly y: number; readonly scale: number } {
  return { x: stage.x + stage.w / 2, y: stage.y + stage.h / 2, scale: Math.min((stage.w - 8 - (ui - 1) * PAGE_AIR) / PAGE.w, (stage.h - 8) / PAGE.h, 1.7) };
}

/** Is this point inside a box given by its top left corner? */
export function inBox(box: Box, x: number, y: number): boolean {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

/** No button is smaller than this under a finger, however small it is drawn. */
const FINGER = 44;

/** Keep both edges inclusive even for fractional positions on a scaled screen. */
export function inside({ x, y, w, h }: Box, px: number, py: number, least = 0): boolean {
  const rx = Math.max(w, least) / 2;
  const ry = Math.max(h, least) / 2;
  return px >= x - rx && px <= x + rx && py >= y - ry && py <= y + ry;
}

/** Is this point on a button given by its centre? `scale` is the size of one unit on the screen. */
export function onButton(button: Box, x: number, y: number, scale = 1): boolean {
  return inside(button, x, y, FINGER / scale);
}
