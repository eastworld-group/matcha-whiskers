/**
 * Every number that changes how the game feels lives here.
 * Speeds are in bowl widths per second, so they match on any screen size.
 */
export const TUNING = {
  sift: {
    /** Taps needed to fill the bowl with powder. */
    taps: 3,
  },
  pour: {
    /** Seconds of holding to go from empty to full. */
    secondsToFull: 2.6,
    fillLine: 0.7,
    /** Distance from the line that still counts as near. */
    nearRange: 0.1,
    /** Releasing below this just lets the player keep pouring. */
    minimum: 0.35,
  },
  stroke: {
    /** Below this the whisk counts as still. */
    idleBelow: 0.25,
    /** Strokes at or above this speed are quick enough to build foam best. */
    goodFrom: 1.6,
    /** Splash limit: strokes above this speed are wild. */
    splashAbove: 7,
    /** Seconds for the speed reading to catch up with the finger. */
    smoothing: 0.12,
    /** Travel needed before a change of direction counts, in bowl widths. */
    minimumTravel: 0.1,
  },
  foam: {
    /** Foam per second for steady, quick strokes. */
    rateGood: 0.075,
    rateSlow: 0.022,
    rateWild: 0.03,
    /** Share of the rate kept when strokes are very uneven. */
    unevenShare: 0.6,
    /** Foam needed to enter stages 1, 2 and 3. */
    stages: [0.15, 0.5, 0.88],
  },
  splash: {
    /** Shortest gap between splashes, in seconds. */
    cooldown: 0.22,
  },
} as const;
