import type { Spot } from '../shared/types';

/** Where things stand on the terrace, as shares of the view over the counter. Shared by the rules and the pictures. */

/** Guests come in here. The front of the line stands a little closer to the tables. */
export const GATE: Spot = { u: -0.12, v: 0.78 };
/** Chasen's place, right up at the counter: it hides his feet. */
export const SILL: Spot = { u: 0.56, v: 1.09 };

/** The view is much wider than it is deep, so a step towards the counter is a short one. */
const DEPTH = 0.35;

const TABLES: Readonly<Record<number, readonly Spot[]>> = {
  2: [{ u: 0.42, v: 0.83 }, { u: 0.74, v: 0.83 }],
  3: [{ u: 0.36, v: 0.81 }, { u: 0.605, v: 0.86 }, { u: 0.85, v: 0.81 }],
  4: [{ u: 0.32, v: 0.81 }, { u: 0.515, v: 0.87 }, { u: 0.71, v: 0.81 }, { u: 0.905, v: 0.87 }],
  5: [{ u: 0.29, v: 0.81 }, { u: 0.45, v: 0.87 }, { u: 0.61, v: 0.81 }, { u: 0.77, v: 0.87 }, { u: 0.93, v: 0.81 }],
};
export const MOST_TABLES = 5;

export function tableSpot(table: number, tables: number): Spot {
  return (TABLES[tables] ?? TABLES[2]!)[table] ?? TABLES[2]![0]!;
}

/** Where a guest stands in line. 0 is the front, closest to the tables. */
export function lineSpot(place: number): Spot {
  return { u: 0.165 - place * 0.06, v: 0.86 - place * 0.035 };
}

/** Where Chasen stands to serve a table: in front of it, a little to the side, so the guest stays in view. */
export function serveSpot(table: number, tables: number): Spot {
  const { u, v } = tableSpot(table, tables);
  return { u: u - 0.075, v: v + 0.11 };
}

/** The way between two places, in widths of the view. */
export function distance(a: Spot, b: Spot): number {
  return Math.hypot(a.u - b.u, (a.v - b.v) * DEPTH);
}
