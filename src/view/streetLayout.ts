import { DAYS } from '../config/content';
import { GUESTS } from '../config/guests';
import { lineSpot } from '../config/floor';
import { goalPlace, guestHeight, guestPlace, slipPlace, tableTouch, type Box, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';

const { bamboo, parade, slip, call } = TUNING.street9;
export const LIGHT_FROM = DAYS.find(plan => plan.needs === 'bigLight')!.day;
export const FESTIVAL = GUESTS.yama.from;

/** The table nearest the gate sets the limit, including its whole tap box. */
function roadside(layout: Layout, tables: number) {
  const first = tableTouch(layout, 0, tables);
  const left = layout.view.x + parade.margin;
  const right = first.x - first.w / 2 - parade.margin;
  const top = layout.purse.y + layout.purse.h / 2 + parade.margin;
  return { left, right, top };
}

export function branchPlace(layout: Layout, tables: number): Box {
  const { left, right, top } = roadside(layout, tables);
  const { view } = layout;
  const foot = view.y + view.h * bamboo.foot;
  const h = Math.min(view.h * bamboo.height, foot - top, (right - left) * bamboo.width * 520 / 300);
  const w = h * 300 / 520;
  return { x: left + w / 2, y: foot - h / 2, w, h };
}

/** Leave a pocket for the gate preview between the procession and the
 * first order, even with a sweet and a habit stamp on each slip. */
export function gateNote(layout: Layout, tables: number): Box {
  const { view, purse } = layout;
  const first = festivalSlip(layout, 0, tables, 2);
  const h = Math.min(slip.previewMax, guestHeight(layout, tables) * slip.preview);
  const w = h * 1.62;
  const last = first.x - first.w / 2 - w / 2 - parade.margin * 2;
  const x = Math.min(last, view.x + view.w * lineSpot(0).u + w);
  const y = purse.y + purse.h / 2 + parade.margin + h * slip.clearance;
  return { x, y, w, h };
}

/** The two carts move together. Reserve their full travel between the poles. */
export function streetPlaces(layout: Layout, tables: number, branch: boolean) {
  const { left, right, top } = roadside(layout, tables);
  const { view } = layout;
  const from = left + (branch ? branchPlace(layout, tables).w + parade.margin : 0);
  const gate = gateNote(layout, tables);
  const to = Math.min(right, gate.x - gate.w / 2 - parade.margin);
  const span = to - from;
  const foot = Math.max(view.y + view.h * parade.foot, top + view.h * parade.lamp);
  const h = Math.min(view.h * parade.lamp, span / 3);
  const w = h * 180 / 420;
  const cart = Math.min(view.h * parade.cart, (span - 2 * w) / (2 + 2 * parade.travel));
  const middle = (from + to) / 2;
  return {
    left: { x: from + w / 2, y: foot - h / 2, w, h },
    right: { x: to - w / 2, y: foot - h / 2, w, h },
    fish: { x: middle - cart / 2, y: foot - cart / 2, w: cart, h: cart },
    drum: { x: middle + cart / 2, y: foot - cart / 2, w: cart, h: cart },
    travel: cart * parade.travel,
  };
}

export function callPlace(layout: Layout, tables: number): Box {
  const { left, right } = roadside(layout, tables);
  const w = Math.min(right - left, call.width * Math.max(1, layout.view.h / call.terrace));
  const h = w * call.height / call.width;
  return { x: left + w / 2, y: layout.kitchenY - parade.margin - h / 2, w, h };
}

/** Leave room for the green outline and the habit seal. At the edges of a
 * short screen the note goes inward alongside the buttons, above the ears. */
export function yamaSlip(layout: Layout, table: number, tables: number, items: number): Box {
  const seat = guestPlace(layout, table, tables);
  const usual = slipPlace(layout, table, tables, items);
  if (layout.pairs) return usual;
  const top = layout.view.y + slip.edge;
  const bottom = seat.y - seat.height * GUESTS.yama.size! - slip.edge;
  const { help, view } = layout;
  const goal = goalPlace(layout);
  const under = help.y + help.h / 2 + slip.edge;
  const short = bottom - under < 2 * slip.clearance * slip.compact;
  // On a tablet keep the note directly over the outer seat, below the buttons.
  const high = !short && seat.x + usual.w / 2 + slip.edge >= help.x - help.w / 2 ? under : top;
  // At a middle seat the note keeps its usual size in the curtain. Only beside the buttons it has to shrink.
  const whole = Math.min(usual.h, (bottom - top) / (2 * slip.clearance));
  const reach = usual.w * whole / usual.h / 2 + whole * (slip.clearance - 0.5) + slip.edge;
  // The neighbours' notes hang at the same height, so a narrow terrace has no room either.
  let step = Infinity;
  for (let i = 0; i < tables; i++) if (i !== table) step = Math.min(step, Math.abs(guestPlace(layout, i, tables).x - seat.x));
  const beside = slipPlace(layout, table, tables, 2).w / 2 + usual.h * (slip.clearance - 0.5) + slip.edge;
  const free = step >= reach + beside && seat.x - reach >= goal.x + goal.w / 2 && seat.x + reach <= help.x - help.w / 2;
  const h = short ? (free ? whole : slip.compact) : Math.min(usual.h, (bottom - high) / (2 * slip.clearance));
  const w = usual.w * h / usual.h;
  const half = w / 2 + h * (slip.clearance - 0.5) + slip.edge;
  const y = short ? top + h * slip.clearance : bottom - h * slip.clearance;
  const above = y - h * slip.clearance;
  const left = above < goal.y + goal.h / 2 ? goal.x + goal.w / 2 : view.x;
  const right = above < help.y + help.h / 2 ? help.x - help.w / 2 : view.x + view.w;
  return { x: Math.max(left + half, Math.min(right - half, seat.x)), y, w, h };
}

/** The habit sign looks out over the corner of a slip, in units of a slip of 100. At the first seat it moves
 * down or inward, whichever is less, so it never slides under the day's goal. The slip itself stays where it is. */
export function sealPlace(layout: Layout, box: Box, items: number): { x: number; y: number } {
  const goal = goalPlace(layout);
  const unit = box.h / 100;
  const { one, two, radius } = slip.seal;
  const x = items > 1 ? -two : -one, y = -slip.seal.y;
  const right = (goal.x + goal.w / 2 - box.x) / unit - x;
  const below = y - (goal.y + goal.h / 2 - box.y) / unit;
  if (Math.hypot(Math.max(0, -right), Math.max(0, below)) >= radius) return { x, y };
  const inward = right + Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, below) ** 2));
  const down = Math.sqrt(Math.max(0, radius ** 2 - Math.max(0, -right) ** 2)) - below;
  return down <= inward ? { x, y: y + down } : { x: x + inward, y };
}

/** On the shortest screens keep a second line clear for ordinary notes.
 * Leave room for a neighbouring two-part order even on a five-table day. */
export function festivalSlip(layout: Layout, table: number, tables: number, items: number): Box {
  const usual = slipPlace(layout, table, tables, items);
  if (tables >= 3) return usual;
  // The seat beside the buttons decides for all: there his note shrinks, and slides over its neighbour.
  const high = yamaSlip(layout, tables - 1, tables, items);
  if (tables === 1 || high.h > slip.compact) return usual;
  const end = slipPlace(layout, tables - 1, tables, 2);
  const start = slipPlace(layout, 0, tables, 2);
  const y = Math.max(usual.y, high.y + high.h * slip.clearance + usual.h / 2 + slip.edge);
  const x = start.x + table * (end.x - start.x) / (tables - 1);
  return { x, y, w: usual.w, h: usual.h };
}

// The twelve string knots on the full 300 × 520 frame.
export const TWIGS = [
  [0.17333, 0.15577], [0.34000, 0.18846], [0.67667, 0.12692], [0.84333, 0.09615],
  [0.13667, 0.38077], [0.32000, 0.40769], [0.66000, 0.35192], [0.83000, 0.32308],
  [0.15333, 0.57692], [0.35000, 0.61154], [0.64000, 0.58077], [0.84333, 0.53654],
] as const;

export function stripPlace(branch: Box, i: number) {
  const [u, v] = TWIGS[i]!;
  return {
    x: branch.x + (u - 0.5) * branch.w, y: branch.y + (v - 0.5) * branch.h,
    w: branch.w * bamboo.strip * 36 / 300, h: branch.h * bamboo.strip * 90 / 520,
  };
}
