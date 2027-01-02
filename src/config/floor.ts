import type { Spot } from '../shared/types';

/** Where things stand on the terrace, as shares of the view over the counter. Shared by the rules and the pictures. */

/** Guests come in here. The front of the line stands a little closer to the tables. */
export const GATE: Spot = { u: -0.12, v: 0.78 };
/** Chasen walks right along the counter: it hides his feet, and the guests stay in view behind him. */
const LANE = 1.09;
const AISLE = 1.04;

/** The view is much wider than it is deep, so a step towards the counter is a short one. */
const DEPTH = 0.35;

const TABLES: Readonly<Record<number, readonly Spot[]>> = {
  // Only for Grandma's first bowl.
  1: [{ u: 0.5, v: 0.84 }],
  2: [{ u: 0.42, v: 0.83 }, { u: 0.74, v: 0.83 }],
  3: [{ u: 0.36, v: 0.81 }, { u: 0.605, v: 0.86 }, { u: 0.85, v: 0.81 }],
  4: [{ u: 0.32, v: 0.81 }, { u: 0.515, v: 0.87 }, { u: 0.71, v: 0.81 }, { u: 0.905, v: 0.87 }],
  5: [{ u: 0.29, v: 0.81 }, { u: 0.45, v: 0.87 }, { u: 0.61, v: 0.81 }, { u: 0.77, v: 0.87 }, { u: 0.93, v: 0.81 }],
  6: [{ u: 0.25, v: 0.85 }, { u: 0.386, v: 0.85 }, { u: 0.522, v: 0.85 }, { u: 0.658, v: 0.85 }, { u: 0.794, v: 0.85 }, { u: 0.93, v: 0.85 }],
};
/** Each place setting is a separate delivery address, including shared tables. */
export const MOST_TABLES = 6;
export function capacity(tables: number, shared: boolean): number {
  // One extra chair only. All other tables stay available for solo guests.
  return shared && tables > 1 ? Math.min(MOST_TABLES, tables + 1) : tables;
}

/** Version 1.5 could have an active bill at every second chair. */
export function savedCapacity(tables: number, seats: number): boolean {
  return seats === tables || seats === capacity(tables, true) ||
    (tables > 1 && seats === Math.min(MOST_TABLES, tables * 2));
}

/** Grandma's cushion: at the back, between the line and the first table, where it is in nobody's way. With more tables she moves back a little. */
export function hanaSpot(tables: number): Spot {
  return tables >= 5 ? { u: 0.195, v: 0.66 } : tables === 4 ? { u: 0.21, v: 0.68 } : { u: 0.225, v: 0.7 };
}

/** Gen's mat on the days of the contest: far at the back, in a gap between two tables. */
export function contestSpot(tables: number): Spot {
  return { u: tables >= 5 ? 0.695 : tables === 4 ? 0.81 : 0.73, v: 0.64 };
}

/** Where Pon waits with his bag: far at the back as well, in the gap where nobody else sits. With three tables Chasen rests in the first gap, and on the days of the contest Gen has the other one. */
export function ponSpot(tables: number, contest = false): Spot {
  if (tables === 3 && !contest) return { u: (tableSpot(1, 3).u + tableSpot(2, 3).u) / 2, v: 0.63 };
  const [first, next] = [tableSpot(0, tables).u, tableSpot(1, tables).u];
  return { u: (first + next) / 2 + 0.01, v: 0.63 };
}

// The far end of the terrace, or the last gap. Gen takes that gap at four tables.
const GAME: readonly Spot[] = [
  { u: 0.91, v: 0.65 }, { u: 0.946, v: 0.65 }, { u: 0.8075, v: 0.66 }, { u: 0.85, v: 0.66 },
];
const BESIDE_GEN = { u: 0.6125, v: 0.6 };
export function gameSpot(tables: number, contest = false): Spot {
  return tables === 4 && contest ? BESIDE_GEN : GAME[tables - 2] ?? GAME[0]!;
}

export function tableSpot(table: number, tables: number): Spot {
  return (TABLES[tables] ?? TABLES[2]!)[table] ?? TABLES[2]![0]!;
}

/** Where a guest stands in line. 0 is the front, closest to the tables. */
export function lineSpot(place: number): Spot {
  return { u: 0.165 - place * 0.06, v: 0.86 - place * 0.035 };
}

/** The free floor to the left of a table, halfway to the next one. */
function gapBefore(table: number, tables: number): number {
  const { u } = tableSpot(table, tables);
  const step = tables > 1 ? tableSpot(1, tables).u - tableSpot(0, tables).u : 0.26;
  return u - Math.min(0.13, step / 2);
}

/** Where Chasen stands to serve a table: beside it, so nobody is hidden. */
export function serveSpot(table: number, tables: number): Spot {
  return { u: gapBefore(table, tables), v: AISLE };
}

/** Where Chasen waits: between two tables, close to the middle. */
export function homeSpot(tables: number, shared = false): Spot {
  // The first two places share one table. Its middle is no longer an aisle.
  if (shared && tables === 3) return { u: 0.665, v: LANE };
  // At six seats the middle two share a table. Wait in the next aisle.
  return { u: tables === 6 ? 0.47 : gapBefore(Math.max(1, Math.floor(tables / 2)), tables), v: LANE };
}

/** Where the hired kitten sits: between the next two tables. */
export function kittySpot(tables: number, pairs = 0): Spot {
  if (pairs) return { u: tables === 6 ? 0.73 : tables === 5 ? 0.835 : tables === 4 ? 0.795 : 0.95, v: 0.99 };
  const next = Math.floor(tables / 2) + 1;
  return { u: next < tables ? gapBefore(next, tables) : tableSpot(tables - 1, tables).u + 0.13, v: 0.985 };
}

/** The way between two places, in widths of the view. */
export function distance(a: Spot, b: Spot): number {
  return Math.hypot(a.u - b.u, (a.v - b.v) * DEPTH);
}
