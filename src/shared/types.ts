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
  /** The bowl is empty and clean again. */
  replay: undefined;

  /** The game moved to another screen. */
  screen: { readonly screen: Screen };
  storyLine: { readonly line: number };
  guestArrived: { readonly seat: number; readonly guest: GuestId };
  /** Sent right after `served`, with what this guest gave. */
  guestServed: {
    readonly seat: number;
    readonly guest: GuestId;
    readonly paws: Paws;
    readonly coins: number;
    /** Guests served in a row without a long pause, this one included. */
    readonly flow: number;
  };
  /** A finished drink was put on the tray for later. */
  setAside: { readonly paws: Paws };
  guestLeft: { readonly seat: number; readonly guest: GuestId };
  /** The player tried something that has to wait. Show a friendly wiggle, never a scolding. */
  notYet: { readonly what: 'station' | 'guest' | 'tray' | 'upgrade' };
  upgraded: { readonly upgrade: UpgradeId; readonly level: number };
}

export type Screen = 'story' | 'service' | 'dayEnd';
export type GuestId = 'kasa' | 'mochi' | 'kuri' | 'goma' | 'postie';
export type DrinkId = 'usucha';
export type StationId = 'sifter' | 'kettle';
export type ToolId = 'whisk' | 'kettle' | 'bowls' | 'cushions';
/** Cats who take over a chore. Whisking always stays with the player. */
export type StaffId = 'soba' | 'sumi' | 'chasen';
/** Everything coins can buy. The truck is repaired in steps. */
export type UpgradeId = ToolId | StaffId | 'truck';

/** arriving: popping up. waiting: wants a drink. enjoying: drinking and happy. leaving: ducking away. */
export type GuestStage = 'arriving' | 'waiting' | 'enjoying' | 'leaving';

export interface GuestSnapshot {
  /** 0 is the leftmost seat. */
  readonly seat: number;
  readonly guest: GuestId;
  readonly drink: DrinkId;
  readonly stage: GuestStage;
  /** How far through the stage, 0 to 1. Stays 0 while waiting. */
  readonly progress: number;
  /** Patience left, 1 to 0. At 0 the guest still waits, just with a smaller tip. */
  readonly warmth: number;
  /** What the guest gave. 0 until served. */
  readonly paws: 0 | Paws;
  readonly coins: number;
}

/** Everything about the day around the bowl. */
export interface DaySnapshot {
  readonly screen: Screen;
  readonly day: number;
  /** Line of the story on show, from 0. */
  readonly storyLine: number;
  readonly bowl: GameSnapshot;
  readonly seats: number;
  /** Guests in the room, at most one per seat. */
  readonly guests: readonly GuestSnapshot[];
  readonly served: number;
  readonly totalGuests: number;
  /** Coins the player owns. */
  readonly coins: number;
  /** Coins earned today. */
  readonly earned: number;
  /** Days finished so far. Word gets around, so more guests come. */
  readonly visits: number;
  /** Coins that earn the first, second and third paw of the day. */
  readonly goals: readonly [number, number, number];
  /** Paws of the day reached so far. */
  readonly dayPaws: 0 | Paws;
  /** Most coins earned on this day before today, 0 when there is no earlier try. */
  readonly best: number;
  /** The drink waiting on the tray, as the paws it will earn. 0 when the tray is empty. */
  readonly tray: 0 | Paws;
  /** Guests served in a row, 0 when there is no flow. */
  readonly flow: number;
  /** Time left to serve the next guest and keep the flow, 1 to 0. */
  readonly flowLeft: number;
  readonly upgrades: Readonly<Record<UpgradeId, number>>;
}

/** Anything drawn or heard. The scene calls update once per frame. */
export interface Presenter<Snapshot = GameSnapshot> {
  update(snapshot: Snapshot, dtMs: number): void;
  destroy(): void;
}
