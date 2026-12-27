import type { Layout } from '../config/layout';
import type { DaySnapshot, GameSnapshot, Presenter } from '../shared/types';

/** A presenter that is drawn, so it also needs to know where things sit. */
export interface View<Snapshot = GameSnapshot> extends Presenter<Snapshot> {
  /** Called once at the start and again whenever the screen changes size. */
  layout(layout: Layout): void;
}

/** A view of the whole day, not only the bowl. */
export type DayView = View<DaySnapshot>;

/** Drawing order, back to front. */
export const DEPTH = {
  room: 0,
  guests: 10,
  counter: 20,
  drinks: 22,
  chasen: 26,
  chasenPaws: 27,
  bowl: 30,
  tools: 40,
  effects: 50,
  ui: 60,
  hint: 70,
  story: 80,
  dayEnd: 90,
  mute: 100,
} as const;
