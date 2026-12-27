/**
 * The contract between gameplay and everything that shows or plays it.
 * Gameplay writes this state. Art, effects and sound only read it.
 * Only the lead changes this file.
 */

export type Phase = 'sift' | 'pour' | 'whisk' | 'served';

/** 0 flat, 1 big bubbles, 2 fine foam, 3 silky foam. */
export type FoamStage = 0 | 1 | 2 | 3;

export type StrokeQuality = 'idle' | 'slow' | 'good' | 'wild';

export type Paws = 1 | 2 | 3;

/** Bowl space: (0,0) is the centre of the tea, -1 and 1 are the rim. */
export interface BowlPoint {
  readonly x: number;
  readonly y: number;
}

export interface GameSnapshot {
  readonly phase: Phase;
  /** Matcha sifted, 0 to 1. */
  readonly powder: number;
  /** Water level, 0 to 1. The fill line is TUNING.pour.fillLine. */
  readonly water: number;
  /** Foam built, 0 to 1. Never goes down during a bowl. */
  readonly foam: number;
  readonly foamStage: FoamStage;
  /** Follows the finger while whisking. */
  readonly whisk: BowlPoint;
  readonly whisking: boolean;
  /** Smoothed stroke speed in bowl widths per second. */
  readonly strokeSpeed: number;
  readonly strokeQuality: StrokeQuality;
  /** How even the recent strokes are, 0 to 1. */
  readonly steadiness: number;
}

export interface GameEvents {
  /** First touch of the session. Audio may start from here. */
  firstTouch: undefined;
  sift: { readonly powder: number };
  pourStart: undefined;
  pourEnd: { readonly water: number; readonly nearLine: boolean };
  /** One change of direction in the zigzag. */
  stroke: { readonly at: BowlPoint; readonly speed: number; readonly quality: StrokeQuality };
  splash: { readonly at: BowlPoint; readonly strength: number };
  foamStage: { readonly stage: FoamStage };
  served: { readonly paws: Paws; readonly foamStage: FoamStage };
  replay: undefined;
}

/** Anything drawn or heard. The scene calls update once per frame. */
export interface Presenter {
  update(snapshot: GameSnapshot, dtMs: number): void;
  destroy(): void;
}
