/**
 * Every number that changes how the game feels lives here.
 * Speeds are in bowl widths per second, so they match on any screen size.
 */
export const TUNING = {
  time: {
    /** Longest step, in seconds, that foam or water may grow in one go. Guards against hidden tabs. */
    longestStep: 0.1,
  },
  sift: {
    /** Taps needed to fill the bowl with powder. */
    taps: 3,
  },
  pour: {
    /** Seconds of holding to go from empty to full. */
    secondsToFull: 2,
    fillLine: 0.7,
    /** Distance from the line that still counts as near. */
    nearRange: 0.1,
    /** Releasing below this just lets the player keep pouring. */
    minimum: 0.35,
  },
  stroke: {
    /** Below this the whisk counts as still. */
    idleBelow: 0.25,
    /** Strokes speed: at or above this, strokes are quick enough to build foam best. */
    goodFrom: 1.6,
    /** Splash limit: strokes above this speed are wild. */
    splashAbove: 6.5,
    /** Seconds for the speed reading to catch up with the finger. */
    smoothing: 0.12,
    /** Quiet time after a finger reading that is normal between readings, in seconds. */
    readingGap: 0.03,
    /** Travel needed before a change of direction counts, in bowl widths. */
    minimumTravel: 0.07,
    /** Seconds without a turn before the rhythm is forgotten (at no cost). */
    rhythmPause: 1.4,
    /** How much each new stroke changes the rhythm reading, 0 to 1. */
    rhythmMemory: 0.3,
    /** Unevenness that still counts as perfectly steady. Hands are not machines. */
    humanWobble: 0.12,
    /** Unevenness on top of that which counts as not steady at all. */
    wobbleRange: 0.5,
    /** Steadiness before there is a rhythm to judge. */
    neutralSteadiness: 0.5,
  },
  foam: {
    /** Foam rate: foam per second for steady, quick strokes. */
    rateGood: 0.17,
    rateSlow: 0.057,
    rateWild: 0.077,
    /** Speed above the splash limit over which the rate eases down to rateWild. */
    wildEase: 1.5,
    /** Share of the rate kept when strokes are very uneven. */
    unevenShare: 0.6,
    /** Foam needed to enter stages 1, 2 and 3. */
    stages: [0.15, 0.5, 0.88],
  },
  splash: {
    /** Shortest gap between splashes, in seconds. */
    cooldown: 0.35,
    /** Smallest splash, 0 to 1. */
    minimumStrength: 0.35,
  },
  serve: {
    /** Seconds after serving before a tap replays, so a stray tap does not skip the thank-you. */
    replayDelay: 0.9,
    /** Seconds the served bowl takes to leave before a clean one is ready. */
    clearSeconds: 0.7,
  },
  day: {
    /** Seconds before the first guest, and between one guest leaving a seat and the next arriving. */
    firstGuest: 0.6,
    guestGap: 0.5,
    arriveSeconds: 0.6,
    enjoySeconds: 2.4,
    leaveSeconds: 0.5,
    /** Seconds after the last guest before the day is counted. */
    endPause: 0.6,
    /** Seconds a guest waits happily, then seconds until the tea cup is cold. */
    patienceGrace: 6,
    patienceSeconds: 40,
  },
  coins: {
    /** Paid for any drink. Three of these must buy one first upgrade. */
    base: 10,
    /** Extra for 1, 2 and 3 paws. */
    foamTip: [0, 4, 8],
    /** Extra for a guest who hardly waited. Shrinks to 0 with warmth. */
    warmTip: 6,
  },
  /** Cost of each level, and how strong the effect is at level 0, 1, 2 and 3. */
  upgrades: {
    whisk: { costs: [30, 60, 100], power: [1, 1.3, 1.6, 2] },
    kettle: { costs: [30, 60, 100], power: [1, 1.5, 2, 2.6] },
    cushions: { costs: [30, 60, 100], power: [1, 1.4, 1.8, 2.4] },
  },
  /** How guests move. Seconds and shares of the guest's height. */
  guests: {
    breathSeconds: 3.2,
    breathSize: 0.012,
    /** Bounces while enjoying a drink. */
    happyHop: 0.05,
    happyHopSeconds: 0.42,
    /** Wiggle when tapped too early, in radians. */
    wiggle: 0.06,
  },
  bowl: {
    /** Bowl widths of whisk travel between ripples. */
    rippleEvery: 0.16,
    /** Seconds a ripple lasts. */
    rippleLife: 0.75,
    /** Faintest ripple, so slow strokes still show. */
    rippleFaintest: 0.3,
    /** How much of the whisk's movement nearby foam follows, 0 to 1. */
    drag: 0.4,
    /** How far around the whisk foam is dragged, in half bowl widths. */
    dragReach: 0.45,
    /** Seconds for dragged foam to drift back. */
    settle: 0.55,
    /** Squash of the bowl on happy moments (share of its size), and its length in seconds. */
    bounce: 0.025,
    bounceSeconds: 0.32,
  },
  /**
   * How the tea looks as foam builds. Each list is [foam, value], with smooth steps in between.
   * share: how many bubbles are out. size: average radius (the bowl is 100 from centre to rim).
   */
  foamLook: {
    bigBubbles: {
      share: [[0.01, 0], [0.12, 0.6], [0.3, 1]],
      size: [[0, 9], [0.2, 15], [0.5, 9], [0.75, 4]],
      alpha: [[0.45, 1], [0.75, 0]],
    },
    smallBubbles: {
      share: [[0.2, 0], [0.5, 0.7], [0.75, 1]],
      size: [[0.2, 6.5], [0.5, 5], [0.88, 2.4], [1, 1.8]],
      alpha: [[0.78, 1], [0.92, 0.4], [1, 0.25]],
    },
    /** Strength of the fine froth, the smooth cream and its shine. */
    froth: [[0.28, 0], [0.6, 0.85], [0.8, 0.9], [1, 0.3]],
    cream: [[0.6, 0], [0.88, 0.85], [1, 1]],
    sheen: [[0.82, 0], [0.92, 1]],
  },
  whisk: {
    /** Resting lean of the handle, in radians. */
    lean: 0.32,
    /** Extra lean per unit of sideways speed, and its limit. */
    leanPerSpeed: 0.055,
    leanLimit: 0.38,
    /** Seconds for the lean to follow. Only the lean lags, never the position. */
    leanLag: 0.06,
  },
  chasen: {
    /** Paw and tail swing at full stroke speed (drawing units and radians). */
    pawSwing: 17,
    tailSwing: 0.26,
    /** Seconds for paw and tail to follow a stroke. */
    follow: 0.05,
    /** Shortest and longest gap between blinks, and blink length, in seconds. */
    blinkGap: [1.8, 4.6],
    blinkLength: 0.15,
    /** Seconds of happy face after silky foam, a splash or a good pour. */
    happySilky: 2.6,
    happySmall: 0.8,
    /** Height and length of one happy hop. */
    hopHeight: 11,
    hopSeconds: 0.36,
    breathSeconds: 3.4,
  },
  effects: {
    /** Chance that a stroke shows a word, and shortest gap between words in seconds. */
    wordChance: 0.22,
    wordGap: 0.9,
    wordSeconds: 0.75,
    /** Stroke speed at which "swish" becomes "fwip". */
    fwipAbove: 3.6,
    puffsPerSift: 6,
    /** Drops in the biggest splash. */
    splashDrops: 9,
    silkySparkles: 10,
    servedHearts: 6,
    /** Seconds between paw prints when serving. */
    pawGap: 0.22,
  },
  hint: {
    /** Seconds of doing nothing before the hand appears, first time and later. */
    firstDelay: 1.1,
    laterDelay: 4.5,
    fadeSeconds: 0.15,
    /** Seconds for one tap, one hold and one zigzag of the hand. */
    tapLoop: 1.1,
    holdLoop: 2.2,
    zigzagLoop: 0.9,
  },
  sound: {
    /** Overall loudness, 0 to 1. */
    volume: 0.55,
    /** Steady swish, the push on each stroke, and the pouring trickle. */
    swish: 0.2,
    stroke: 0.36,
    pour: 0.16,
    /** Brightness of the swish in Hz: slow, fast. */
    swishTone: [650, 2000],
    /** Top of the swish in Hz: thin tea, silky foam. */
    swishTop: [4800, 1900],
    /** Share of swish loudness left at silky foam. */
    creamyShare: 0.6,
    /** Trickle pitch in Hz: empty, full. */
    pourTone: [460, 1200],
    /** Little gurgles per second while pouring. */
    gurglesPerSecond: 14,
    /** Pops per second while whisking big bubbles. */
    popsPerSecond: 5,
    popVolume: 0.03,
    chimeVolume: 0.1,
  },
  vibration: {
    /** Pulse lengths in milliseconds. */
    stroke: 5,
    splash: 12,
    happy: 18,
    /** Shortest gap between stroke pulses, in seconds. */
    gap: 0.09,
  },
} as const;
