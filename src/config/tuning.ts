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
    /** Each later guest is this much less patient, but never below the floor. */
    patienceDrop: 0.06,
    patienceFloor: 0.6,
  },
  coins: {
    /** Paid for any drink. A day of these must buy one first upgrade. */
    base: 10,
    /** Extra for 1, 2 and 3 paws. */
    foamTip: [0, 5, 12],
    /** Extra for a guest who hardly waited. Shrinks to 0 with warmth. */
    warmTip: 6,
  },
  flow: {
    /** Seconds after serving in which the next guest keeps the flow going. */
    seconds: 11,
    /** Extra coins for silky foam to the second guest in a row, the third, and so on. */
    tips: [0, 2, 4, 6, 8],
    /** Share of that tip for 1, 2 and 3 paws, so hurrying never beats whisking. */
    pawShare: [0, 0.5, 1],
    /** Coin sounds climb by this many semitones with each guest in a row. */
    semitones: 2,
  },
  /** Cost of each level, and how strong the effect is at level 0, 1, 2 and 3. */
  upgrades: {
    whisk: { costs: [50, 100, 160], power: [1, 1.3, 1.6, 2] },
    kettle: { costs: [50, 100, 160], power: [1, 1.5, 2, 2.6] },
    /** Extra coins for every drink. */
    bowls: { costs: [60, 120, 200], power: [0, 3, 6, 10] },
    cushions: { costs: [50, 100, 160], power: [1, 1.4, 1.8, 2.4] },
    soba: { costs: [90], power: [0, 1] },
    sumi: { costs: [140], power: [0, 1] },
    chasen: { costs: [200], power: [0, 1] },
    truck: { costs: [150, 250, 400], power: [0, 0, 0, 0] },
  },
  /** How cats who help keep pace. Quick enough to be useful, slow enough to watch. */
  staff: {
    /** Seconds before Soba starts on a clean bowl, and between two of his shakes. */
    siftDelay: 0.45,
    siftGap: 0.28,
    pourDelay: 0.35,
    /** Seconds a drink stands on the tray before Chasen takes it to a guest. */
    carryDelay: 0.9,
    happySeconds: 0.9,
    hop: 0.09,
    hopSeconds: 0.3,
    breathSeconds: 3,
    breath: 0.014,
  },
  /** Screens, panels and buttons. Speeds are shares per second, sways in radians. */
  ui: {
    /** Each cushion level lifts Chasen by this share of his height. */
    cushionLift: 0.09,
    cushionWidth: 0.7,
    storyFade: 2.2,
    lineSpeed: 2.9,
    panelIn: 2.2,
    panelOut: 5,
    panelRise: 40,
    sealGap: 0.9,
    sealSpeed: 3.2,
    wiggleSpeed: 2.5,
    wiggleTurns: 5,
    wiggleSway: 0.14,
    refuseShift: 6,
    hopSpeed: 2,
    cardHop: 0.05,
    pressDepth: 0.06,
    pressLag: 0.04,
    glowLag: 0.1,
    glowPulse: 4,
    slipIn: 3.5,
    slipOut: 6,
    badgeSpeed: 4,
    badgeHop: 0.25,
    markSpeed: 3,
    countLag: 0.12,
    /** The little arrow in the story. */
    nextLag: 0.1,
    nextBob: 4,
    nextRise: 2,
    /** How the sifter shakes, and how the tools come and go. */
    siftSpeed: 3,
    siftTurns: 5,
    siftSway: 9,
    toolFade: 0.07,
    whiskFade: 0.1,
    kettlePour: -0.3,
    kettleRest: 0.12,
    kettleLag: 0.07,
  },
  /** How guests move. Seconds and shares of the guest's height. */
  guests: {
    breathSeconds: 3.2,
    breathSize: 0.012,
    breathStagger: 0.73,
    sleepBreathSeconds: 5.2,
    bubbleSeconds: 2.6,
    bubbleX: 0.36,
    bubbleY: 0.5,
    bubbleRise: 0.43,
    bubbleDrift: 0.09,
    bubbleSize: 0.1,
    tiltGap: 5.4,
    tiltSeconds: 1.35,
    tilt: 0.048,
    /** Blend between a smooth rise and a full pop. */
    arrivalPop: 0.84,
    /** Bounces while enjoying a drink. */
    happyHop: 0.05,
    happyHopSeconds: 0.42,
    hops: 2,
    drinkHeight: 0.32,
    drinkY: 0.23,
    drinkSeconds: 0.32,
    drinkFade: 0.22,
    catClearance: 0.58,
    heartSize: 0.16,
    heartX: 0.34,
    heartY: 0.72,
    heartRise: 0.45,
    heartDrift: 0.14,
    heartSeconds: 0.56,
    heartGap: 0.12,
    sealSize: 0.23,
    sealX: 0.62,
    sealY: 0.52,
    sealStep: 0.24,
    sealAngle: 0.16,
    sealSeconds: 0.14,
    sealDrop: 0.55,
    sealSquash: 0.12,
    coinSize: 0.18,
    coinY: 0.25,
    coinArc: 0.51,
    coinShrink: 0.38,
    /** Wiggle when tapped too early, in radians. */
    wiggle: 0.06,
    wiggleSeconds: 0.48,
    wiggleCycles: 2,
  },
  bowl: {
    /** Travel in tea radii. Lift uses serve.clearSeconds, settle starts on replay. */
    lift: 1.32,
    arc: 0.13,
    liftScale: 0.38,
    fadeFrom: 0.5,
    settleSeconds: 0.34,
    settleFrom: 0.32,
    settleScale: 0.84,
    powderScale: 0.45,
    powderGone: 0.5,
    rippleCount: 12,
    rippleTipReach: 0.92,
    rippleReach: [0.45, 1.25],
    rippleSpread: 1.8,
    rippleStart: 0.3,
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
    tintStep: 0.002,
    bubblePop: 0.06,
    bubbleSpread: 0.96,
    bubbleSizes: [0.65, 1.35],
    bigBubbles: {
      count: 46,
      share: [[0.06, 0], [0.15, 0.6], [0.3, 1]],
      size: [[0, 9], [0.2, 13], [0.5, 6], [0.65, 4]],
      alpha: [[0.36, 1], [0.56, 0]],
    },
    smallBubbles: {
      count: 170,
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
    /** Tail placement as shares of body height, swings in radians. */
    tailX: -0.24,
    tailY: -0.12,
    tailHeight: 0.42,
    tailSeconds: 4.6,
    tailSway: 0.1,
    tailSwing: 0.18,
    follow: 0.09,
    /** Shortest and longest gap between blinks, and blink length, in seconds. */
    blinkGap: [1.8, 4.6],
    blinkLength: 0.15,
    surprisedSeconds: 0.12,
    /** Seconds of happy face after silky foam, serving or a good pour. */
    happySilky: 2.6,
    happyServe: 1.4,
    happySmall: 0.8,
    /** Share of body height and seconds for one happy hop. */
    hopHeight: 0.07,
    hopSeconds: 0.36,
    breathSeconds: 3.4,
    breathSize: 0.014,
    sleepAfter: 12,
    sleepTempo: 0.58,
  },
  effects: {
    /** Chance that a stroke shows a word, and shortest gap between words in seconds. */
    wordChance: 0.22,
    wordGap: 0.9,
    wordSeconds: 0.75,
    /** Stroke speed at which "swish" becomes "fwip". */
    fwipAbove: 3.6,
    wordX: 95,
    wordLimit: 74,
    wordRise: 46,
    wordSpeed: -26,
    wordTilt: 0.4,
    popShare: 0.25,
    fadeShare: 0.4,
    puffsPerSift: 6,
    puff: { xSpread: 56, y: -40, ySpread: 26, life: [0.55, 0.85], drift: 0.7, speed: [-12, 34], from: 0.35, to: [0.9, 1.3] },
    /** Drops in the biggest splash. */
    splashDrops: 9,
    drop: { life: [0.5, 0.7], drift: 70, spread: 170, speed: [-240, -110], gravity: 620, size: [0.7, 1.3], shrink: 0.7 },
    plipChance: 0.5,
    pourSparkles: 4,
    silkySparkles: 10,
    sparkle: { rx: 92, ry: 60, jitter: 0.4, life: 0.7, gap: 0.05, speed: -24, size: [0.8, 1.3] },
    servedHearts: 3,
    /** Shared cues in seconds since guestServed. Indices start at zero. */
    pawStart: 0.98,
    pawGap: 0.22,
    coinDelay: 0.18,
    coinGap: 0.085,
    coinSeconds: 0.48,
    maxCoins: 4,
    coinsPerPicture: 6,
    pawAt(index: number): number {
      return this.pawStart + index * this.pawGap;
    },
    coinAt(paws: number, index: number): number {
      return this.pawAt(paws - 1) + this.coinDelay + index * this.coinGap;
    },
    coinCount(coins: number): number {
      return Math.min(this.maxCoins, Math.ceil(coins / this.coinsPerPicture));
    },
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
    /** Pitches in Hz, envelope times in seconds. */
    door: { notes: [1046.5, 783.99], gap: 0.115, volume: 0.056, attack: 0.009, decay: 0.48 },
    upgrade: { notes: [392, 523.25, 659.25], gap: 0.085, volume: 0.082, attack: 0.018, decay: 0.62 },
    paw: { from: 230, to: 92, volume: 0.16, attack: 0.005, decay: 0.105 },
    coin: { notes: [1318.5, 1568, 1760, 2093], volume: 0.05, attack: 0.004, decay: 0.14 },
    wood: { from: 510, to: 350, volume: 0.095, attack: 0.004, decay: 0.075 },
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
