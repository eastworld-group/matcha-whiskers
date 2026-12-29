import type { Layout } from '../config/layout';
import type { DaySnapshot, GameSnapshot, Presenter } from '../shared/types';

/** A presenter that is drawn, so it also needs to know where things sit. */
export interface View<Snapshot = GameSnapshot> extends Presenter<Snapshot> {
  /** Called once at the start and again whenever the screen changes size. */
  layout(layout: Layout): void;
}

/** A view of the whole day, not only the bowl. */
export type DayView = View<DaySnapshot>;

/** Drawing order, back to front. Things on the terrace use `floorDepth`, so whoever is closer hides whoever is behind. */
export const DEPTH = {
  scenery: 0,
  terrace: 10,
  /** Order slips hang in front of the hatch, so its struts never cover an order. */
  slips: 23,
  hatch: 22,
  sill: 24,
  trays: 25,
  kitchen: 28,
  bowl: 30,
  tools: 40,
  effects: 50,
  ui: 60,
  hint: 70,
  story: 80,
  dayEnd: 90,
  /** The home page lies over the evening, and its pages (92 and 93) over both. */
  home: 91.5,
  mute: 100,
} as const;

/** `v` is the place on the terrace, 0 far away to 1 at the sill. */
export function floorDepth(v: number, step = 0): number {
  return DEPTH.terrace + v * 10 + step * 0.01;
}
