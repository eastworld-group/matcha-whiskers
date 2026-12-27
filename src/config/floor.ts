import type { Spot } from '../shared/types';

/** Where things stand on the terrace, as shares of the view through the truck's window. Shared by the rules and the pictures. */

/** Guests come in here. The front of the line stands a little closer to the tables. */
export const GATE: Spot = { u: -0.14, v: 0.66 };
/** Chasen's place, right up at the window: the sill hides his feet. */
export const SILL: Spot = { u: 0.6, v: 1.09 };

const TWO: readonly Spot[] = [{ u: 0.44, v: 0.7 }, { u: 0.8, v: 0.7 }];
const THREE: readonly Spot[] = [{ u: 0.36, v: 0.68 }, { u: 0.615, v: 0.74 }, { u: 0.87, v: 0.68 }];

export function tableSpot(table: number, tables: number): Spot {
  return (tables > 2 ? THREE : TWO)[table] ?? TWO[0]!;
}

/** Where a guest stands in line. 0 is the front, closest to the tables. */
export function lineSpot(place: number): Spot {
  return { u: 0.135 - place * 0.075, v: 0.74 - place * 0.055 };
}

/** Where Chasen stands to serve a table: in front of it, a little to the side, so the guest stays in view. */
export function serveSpot(table: number, tables: number): Spot {
  const { u, v } = tableSpot(table, tables);
  return { u: u - 0.13, v: v + 0.14 };
}

export function distance(a: Spot, b: Spot): number {
  return Math.hypot(a.u - b.u, a.v - b.v);
}
