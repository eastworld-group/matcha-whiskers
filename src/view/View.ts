import type { Layout } from '../config/layout';
import type { Presenter } from '../shared/types';

/** A presenter that is drawn, so it also needs to know where things sit. */
export interface View extends Presenter {
  /** Called once at the start and again whenever the screen changes size. */
  layout(layout: Layout): void;
}

/** Drawing order, back to front. */
export const DEPTH = {
  room: 0,
  chasen: 10,
  counter: 20,
  chasenPaws: 25,
  bowl: 30,
  tools: 40,
  effects: 50,
  ui: 60,
  hint: 70,
} as const;
