/**
 * Every number that changes how the game feels lives here.
 * Speeds are in bowl widths per second, so they match on any screen size.
 */
export const TUNING = {
  /** Keep the longer road on disk. Only decode a short stretch into graphics memory. */
  prefetch: { days: 2 },
  steady: { delay: 0.52, slop: 0.14, reach: 0.48, strokes: 5.2 },
  teaLine: { seconds: 0.62, bounce: 0.55, glow: 0.28 },
  pairs: {
    miss: 1.15, peek: 2.6, match: 0.52, flip: 0.21, cheer: 0.85, win: 2.4,
    hop: 7, tilt: 0.095, blink: 0.15, blinkEvery: 3.3, breathe: 2.7, rise: 1.4,
    bookHop: 5, bookSeconds: 0.58, chord: [1, 2], winChord: [0, 1, 2, 3], gap: 0.1, ring: 0.29,
  },
  /** The bowls inside the story. Turns per bowl, travel in radii, times in seconds except tapMs. */
  act: {
    seconds: 9, rest: 1.2, turns: 3, travel: 21, taps: 24, beats: 24,
    reach: 1.14, inner: 0.14, reserve: 0.36, slop: 0.24, tapMs: 340,
    rise: 0.36, lift: 14, hint: 2.8, circle: 1.45, stroke: 1.05, pulse: 1.6,
    steam: 1.9, bubble: 1.4, shine: 0.85, lean: 0.22,
    sound: { speed: 1.8, water: 460, gain: 0.044, length: 0.12, gap: 0.12, decay: 0.55 },
  },
  story9: {
    call: { type: 21, rest: 0.5 },
    // Positions on the full 2324 × 1300 sheets. In the reverse shot the light falls on the crowd.
    lamps: {
      bones: { x: 883, y: 177, radius: 249 },
      walk: { x: 1730, y: 405, radius: 575 },
      calling: { x: 551, y: 581, radius: 840 },
      lit: { x: 172, y: 703, radius: 336 },
    },
    candle: { seconds: 5.8, light: 0.14, breath: 0.055 },
    drop: { x: 434, y: 1106, ground: 1196, wait: 0.65, seconds: 0.88, radius: 10 },
    cloth: { x: 0.63, y: 0.43, width: 0.095, height: 0.085, lift: 10, seconds: 5.4 },
    stars: { left: 1606, right: 1683, y: 280, height: 130, travel: 15, seconds: 9 },
  },
  /** Aomori counter. Distances over the bowl in drawing units, times in seconds. */
  applePeel: {
    size: 140, y: -7, roll: 0.17, contact: 36, knife: 54, bladeAngle: 0.72,
    ring: { radius: 74, count: 32, dot: 2.1, alpha: 0.62, until: 0.25 },
    board: { x: 86, y: 57, edge: 6, leave: 0.16 },
    ribbon: { width: 11, reach: 104, bottom: 92, curl: 17, sway: 0.26, lag: 0.13, samples: 36,
      straight: 0.6, loop: 0.85, bend: 0.8, pool: 4, fall: 0.55, stay: 0.26, fade: 0.44, boardX: 58, boardY: 34, squash: 0.23, shrink: 0.64 },
    flower: { flight: 0.95, lift: 0.92, width: 0.68, land: 0.36, fade: 0.18, garnish: 0.55 },
    oven: { size: 0.76, overlap: 0.17, offset: -0.1, stand: 0.56, glow: 0.46,
      seconds: 2.7, light: 0.61, pulse: 0.21 },
    brush: { width: 0.65, x: 0.21, y: -0.04, tilt: -0.35, hold: -0.56 },
    guide: { alpha: 0.43, fade: 1 / 3, radius: 0.54, width: 9, space: 0.37 },
    hint: { seconds: 2.6, breaks: 3 },
    sound: {
      speed: 1.45, gain: 0.046, low: 760, high: 1550, lag: 0.035,
      drop: [370, 245, 0.035, 0.018, 0.12],
      whole: { notes: [523, 659], gap: 0.15, gain: 0.032, decay: 0.4 },
      paper: [820, 1740, 0.032, 0.055, 0.19, 0.75],
      wish: [784, 784, 0.025, 0.026, 0.46], delay: 0.09,
      baked: [659, 659, 0.038, 0.022, 0.42],
    },
  },
  /** Take's little whisk. Sideways movement keeps the cloth between the two rows. */
  keepsake: { from: 19, phone: 27, tablet: 44, wiggle: 0.08 },
  board: {
    /** A little lift for Collect, then a check and the coins in the purse. */
    hopSeconds: 2.6,
    hopHeight: 2.5,
    popSeconds: 0.32,
    countSeconds: 0.55,
    pale: 0.56,
    veil: 0.82,
    slideLag: 0.055,
    musicLag: 0.025,
  },
  time: {
    /** Longest step, in seconds, that foam or water may grow in one go. Guards against hidden tabs. */
    longestStep: 0.1,
  },
  sift: {
    /** Taps needed to fill the bowl with powder, by level of the sieve. */
    taps: [3, 2, 1],
  },
  pour: {
    /** Seconds of holding to go from empty to full. */
    secondsToFull: 2.2,
    fillLine: 0.7,
    /** Distance from the line that still counts as near. */
    nearRange: 0.15,
    /** By level of the kettle: distance from the line that is just right, and how much of its speed the water keeps near the line. It never stops by itself. */
    band: [0.045, 0.062, 0.082, 0.105],
    slow: [1, 0.78, 0.62, 0.5],
    slowFrom: 0.2,
    /** Releasing below this just lets the player keep pouring. */
    minimum: 0.5,
  },
  stroke: {
    /** Below this the whisk counts as still. */
    idleBelow: 0.25,
    /** Strokes speed: at or above this, strokes are quick enough to build foam best. */
    goodFrom: 1.6,
    /** Splash limit: strokes above this speed are wild. */
    splashAbove: 6.5,
    splashPerLevel: 0.1,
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
    wobblePerLevel: 0.015,
    /** Unevenness on top of that which counts as not steady at all. */
    wobbleRange: 0.5,
    /** Steadiness before there is a rhythm to judge. */
    neutralSteadiness: 0.5,
  },
  foam: {
    /** Foam rate: foam per second for steady, quick strokes. */
    rateGood: 0.21,
    rateSlow: 0.08,
    rateWild: 0.11,
    /** Speed above the splash limit over which the rate eases down to rateWild. */
    wildEase: 1.5,
    /** Share of the rate kept when strokes are very uneven. */
    unevenShare: 0.6,
    /** Foam needed to enter stages 1, 2 and 3. */
    stages: [0.15, 0.5, 0.88],
  },
  milk: {
    /** Seconds of pouring until the jug is empty. */
    secondsToEmpty: 2.4,
    /** Distance between two dabs of milk, in bowl space. Small enough to look like one line. */
    dabEvery: 0.05,
  },
  /** Seconds between two saves while a day runs. */
  save: { every: 1.5, remindAfter: 7, /** The word about an older copy stays. */ outdatedSeconds: 600,
    /** A word about a game that was just loaded, or one that waits in Safari. */ noteSeconds: 9,
    /** Taps on the last question count from here on. */ answerAfterMs: 350 },
  menuBoard: { most: 6, foam: 3, hearts: 4, cancelSize: 44 },
  /** The hand move for each thing that goes into the tea. Generous on purpose: nearly any movement helps. */
  mix: {
    /** One stroke, measured in bowl radii. Each whisk level shortens the trip. */
    swipe: { distance: [0.84, 0.80, 0.76, 0.72, 0.68, 0.64, 0.60], dropRadius: 1.08, hintSpan: 0.58 },
    /** In bowl radii. Take the shoots from left to right, from foot towards tip. */
    spring: {
      reach: 0.34, travel: 0.55, fallSeconds: 0.32, bend: 0.08,
      shoots: [
        { foot: { x: -0.48, y: 0.29 }, tip: { x: -0.46, y: -0.37 } },
        { foot: { x: 0, y: 0.09 }, tip: { x: 0.02, y: -0.57 } },
        { foot: { x: 0.48, y: 0.22 }, tip: { x: 0.50, y: -0.44 } },
      ],
    },
    cheese: {
      /** Travel in bowl radii, capped per second so a quick flick only spreads a little. */
      way: 5.4, speed: 2, gap: 0.25,
      tool: { height: 100, x: 0.42, y: 0.89, lean: 0.32, up: 2, goes: { x: 1, y: 1 } },
      hint: { seconds: 1.6, across: 68, high: 20 },
    },
    /** Circles until the honey has melted. Closer to the middle than `inner` no circle can be told. */
    honey: { turns: 2, inner: 0.12 },
    /** A brief reversal leaves the hanging ribbon intact. */
    apple: { turns: 2.75, inner: 0.1, wobble: 0.18 },
    /** Stroke spans in bowl radii and winding in turns. */
    drawing: {
      strokes: 3, short: 0.42, long: 0.6, straight: 0.72,
      // Ignore tiny slips. Allow gaps between arcs and some variation in radius.
      slip: 0.14, arcs: 3, around: 0.7, wobble: 0.27,
      helperRadius: 0.72, helpFrom: 2,
    },
    /** Way of the finger, in half bowls: the soda bottle is shaken up and down. */
    soda: { way: 7 },
    /** How much a movement across the wanted way still counts. */
    across: 0.5,
    /** Squeezes until the strawberries are mash. */
    berry: { taps: 3 },
    /** Seconds of holding until the purple layer is in. */
    ube: { seconds: 1.1 },
    /** Stripes of syrup, each drawn in one go. This far, in half bowls, is a stripe. */
    sugar: { stripes: 3, way: 0.8 },
    /** Where the sesame seeds lie, in half bowls, and how close the finger has to pass to crack one. */
    sesame: {
      seeds: [{ x: -0.62, y: -0.1 }, { x: -0.3, y: 0.42 }, { x: -0.26, y: -0.5 }, { x: 0.04, y: 0.02 }, { x: 0.2, y: 0.6 }, { x: 0.3, y: -0.48 }, { x: 0.6, y: 0.24 }, { x: 0.66, y: -0.2 }],
      reach: 0.2,
    },
    /** Turns of the lemon, back and forth, and how far one goes, in half bowls. */
    lemon: { turns: 6, sweep: 0.45 },
    /** Way in half bowls until the bag is empty, dabs along it, and the turns and reach of a helper's spiral. */
    chestnut: { way: 6, dabs: 120, turns: 2, reach: 0.78, kept: 60 },
    /** Tapping the button again and again does it, too. */
    buttonTaps: 4,
    /** Steps that can be heard. */
    steps: 4,
  },
  /** Once a day a group of friends comes in together. Nobody hurries, and all of them pay a little more. */
  rush: {
    /** More of them than tables, and the most and fewest that count as a group. */
    more: 1,
    most: 6,
    least: 3,
    /** Where in the day, 0 to 1. */
    at: 0.4,
    street: { extraFrom: 1, paidFrom: 2, roundFrom: 3, coins: 5 },
    /** Seconds between two of them. */
    gap: 1.3,
    /** How much slower their tea cools. */
    cooling: 0.35,
    /** Coins for each when everybody had tea. */
    coins: 4,
  },
  /** Seconds that Grandma spends on the first bowl. */
  tasting: { sipSeconds: 3.6 },
  /** Strawberry halves that fit into a bowl. */
  berries: { most: 3 },
  ice: {
    /** Cubes that fit in the bowl. */
    most: 3,
  },
  splash: {
    /** Shortest gap between splashes, in seconds. */
    cooldown: 0.35,
    /** Smallest splash, 0 to 1. */
    minimumStrength: 0.35,
  },
  /** Water the little tea plant needs until it has leaves, is a bush, and blooms. */
  plant: {
    /** Waterings until it is one size bigger. */
    grows: [2, 6, 12],
    /** Seconds in which a second tap pours out a drink that is still good for somebody. */
    sure: 3,
    /** The way of the bowl to the plant, in seconds, how high it goes and how far it tips. */
    pourSeconds: 0.75,
    arc: 0.5,
    tip: 1.5,
    hop: 0.16,
    hopSpeed: 1.8,
  },
  /** The small speech bubbles on the terrace. One at a time, so nobody has to read in a hurry. Seconds and shares. */
  talk: {
    shows: 2.8,
    gap: 3.5,
    /** Words are as painted up to a screen this high, in pixels, and grow with a bigger one, up to `most`. */
    phone: 430,
    most: 1.7,
    grow: 6,
    /** Somebody who has this much warmth left says something once. */
    waitsAt: 0.5,
    /** After a bowl without a heart: how long until a word comes. */
    after: 0.5,
  },
  serve: {
    /** Seconds after serving before a tap replays, so a stray tap does not skip the thank-you. */
    replayDelay: 0.9,
    /** Seconds the served bowl takes to leave before a clean one is ready. */
    clearSeconds: 0.35,
    /** Foam stage at which a drink is done. Before that it stays in the bowl. Whisking on makes it silky. */
    done: 2,
  },
  day: {
    /** Seconds before the first guest, and between two guests when the plan does not say. */
    firstGuest: 0.8,
    arrivalGap: 8,
    /** Guests come this much later than the plan says. Higher is calmer. */
    calm: 1.6,
    /** An empty terrace never waits longer than this for the next guest. */
    emptyGap: 1.2,
    /** When everybody already has their tea, the next guest comes after this. */
    quietGap: 2.4,
    /** Guests who fit in the line. More wait out of sight. */
    line: 3,
    /** Seconds until the first cat in line walks to a free table by itself. */
    seatDelay: 0.25,
    /** Seconds a guest pads across the whole width of the terrace. */
    walkSeconds: 3.4,
    eatSeconds: 4.4,
    leaveSeconds: 2.2,
    /** Seconds after the last guest before the day is counted. */
    endPause: 0.9,
    /** Seconds until no steam is left above an order. */
    warmSeconds: 60,
  },
  coins: {
    /** For any order, and for dango or cake on top. */
    order: 12,
    sweet: 4,
    flower: 3,
    /** Extra for 1, 2 and 3 paws. */
    foamTip: [0, 2, 4],
    /** Extra for water far from the line, near it, and just right. */
    pourTip: [0, 1, 3],
    /** Extra for a warm drink: more than half the steam, some steam, none. */
    warmTip: [2, 1, 0],
    /** For milk, ice, soda or strawberries added by hand. */
    handmade: 3,
    /** One extra coin for Hokkaido cream cheese. */
    snowcheese: 1,
    kitten: 3,
    /** On top for taiyaki. Cake and dango pay `sweet`. */
    taiyaki: 7,
    /** Orders finished during the party pay this many times as much. */
    party: 2,
  },
  /** What the guests are like. Hearts are earned by meeting a habit. */
  habits: {
    /** Extra coins for a heart, and hearts until a guest is a friend. */
    tip: 3,
    friend: 3,
    /** How fast tea cools for guests like these. 1 is normal. */
    cooling: { room: 0.25, first: 1, byHand: 0.5, two: 0.6, exact: 0.7, hurry: 1.3, patient: 0.5, chilly: 1.4, impatient: 1.4, giving: 0.7, rain: 0.4, late: 0.4 },
    /** How long these stay with their tea. */
    eating: { hurry: 0.75, nap: 1.25, impatient: 0.7, giving: 1.15, rain: 1.4 },
    /** The steam at which a sleepy guest nods off, 1 to 0. */
    napBelow: 0.75,
    /** Seconds between the twins taking their seats on their first visit. */
    twinGap: 1,
    /** Seconds between the two cups that still count as together. */
    twinSeconds: 16,
    /** The same for the two bowls of one guest. */
    twoSeconds: 24,
    atOnceSeconds: 5,
    strips: 12,
    /** Seconds Yone likes to wait from showing her order, and the longest two bowls wait for one another. */
    lateSeconds: 14,
    holdSeconds: 45,
    /** While somebody hums, foam grows this much faster. */
    hum: 1.3,
    /** While somebody tells stories, everybody else's tea cools this much slower. */
    chat: 0.5,
    /** Steam that the first stroke of a visit brings back. */
    petWarms: 0.3,
    /** Seconds a dreamy guest needs to choose. */
    thinkSeconds: 5,
  },
  stars: {
    /** Share of the drinks that must be good for the second star. The road starts easy. */
    foam: { hills: 0.4, tokyo: 0.5, hokkaido: 0.55, fuji: 0.55, kyoto: 0.6, nara: 0.6, osaka: 0.6, okinawa: 0.65, yame: 0.65, hiroshima: 0.65, miyajima: 0.68, nagano: 0.68, aomori: 0.68, sendai: 0.68, uji: 0.65, hilltop: 0.6, teahouse: 0.6, quay: 0.65, yard: 0.6 },
    /** Share of the hearts of a day that turn three stars gold. */
    hearts: 0.85,
  },
  garden: {
    /** The garden opens on the evening of this day. */
    from: 7,
    /** From this evening on, the old tea house can be mended too. */
    house: 39,
    costs: {
      stones: 60, cushion: 80, tea: 110, chime: 140, lantern: 180, fountain: 230, bench: 280, swing: 340, pond: 420, maple: 500, bath: 600, lights: 750,
      /** From the first boards to the sign over the door. */
      porch: 900, noren: 1300, eaves: 1800, counter: 2600, hearth: 3600, cherry: 5200, sign: 7500,
    },
    /** How the garden moves. Seconds, radians, and shares of the painting's height. */
    breathSeconds: 3.2,
    breath: 0.014,
    sway: 0.018,
    swaySpeed: 1.1,
    pulse: 3,
    popSpeed: 2.6,
    /** A stroked friend bounces this much, in shares of its height, and a heart floats up. */
    bounce: 0.09,
    bounces: 2.5,
    joySeconds: 1,
    /** Shadows on the grass: width and height in shares of what throws them. */
    shadow: { wide: 1.04, flat: 0.17 },
    heartRise: 34,
    flies: 14,
    flySpeed: 0.7,
    /** The tea house, in page units, seconds and radians. */
    curtain: { seconds: 6, turn: 0.045 },
    smoke: { seconds: 5.6, turn: 0.23, stretch: 0.12 },
    lamps: { seconds: 5, glow: 0.55, radius: 14 },
    petals: { count: 6, seconds: 7, fall: 78, drift: 9, flutter: 1.5, alpha: 0.9 },
  },
  /** Milk that must be on the tea to count as a picture. */
  art: { least: 0.3 },
  /** The cat that milk makes on the tea, in shares of the milk a latte needs. */
  milkCat: {
    /** Seconds it takes at least, and its size at the first drop. */
    seconds: 0.6,
    from: 0.42,
    /** From when on it is as big as it gets, when each part comes, and how long that takes. */
    whole: 0.8,
    ears: 0.08,
    eyes: 0.3,
    mouth: 0.5,
    cheeks: 0.7,
    each: 0.2,
    /** Once it is whole: seconds between two happy moments, and what happens in them. */
    every: 3.6,
    wiggle: 0.7,
    blinkAt: 0.8,
    blink: 0.13,
  },
  flow: {
    /** Seconds after finishing an order in which the next one keeps the flow going. */
    seconds: 25,
  },
  grill: {
    seconds: 4,
    /** Seconds after turning golden in which sending it earns a spark. */
    freshSeconds: 9,
    /** By level of the grill or the iron: how many places, how fast, and how much longer it stays fresh. */
    slots: [1, 1, 2, 2, 3, 3],
    speed: [1, 1.25, 1.25, 1.5, 1.5, 1.5],
    keeps: [1, 1, 1, 1, 1, 1.6],
  },
  cake: {
    /** By level of the stand: slices of one cake, and seconds until the next cake is ready. */
    slices: [3, 4, 5, 6],
    bakeSeconds: [5, 5, 3, 1.2],
    pies: { batch: 2, bakeSeconds: [2.4, 2, 1.5, 1] },
    extraFromOven: 2,
  },
  waiter: {
    /** Seconds to cross the whole terrace. */
    crossSeconds: 3.4,
    /** Seconds to take something, and to put it down. */
    takeSeconds: 0.12,
    giveSeconds: 0.22,
    /** Seconds he waits for a second cup when he can carry two. */
    pairSeconds: 0.9,
    /** Seconds the second window of the long truck needs to hand out dango. */
    windowSeconds: 0.5,
  },
  party: { lanterns: 5, seconds: 14, foam: 1.6, walk: 1.6 },
  kitten: { sneakSeconds: 5.5, caughtSeconds: 0.9, runSeconds: 1.1, gapSeconds: 9 },
  /** Cost of each level, and how strong the effect is at level 0, 1, 2 and 3. */
  upgrades: {
    tyres: { costs: [40], power: [0, 1] },
    grill: { costs: [75], power: [0, 1] },
    soba: { costs: [100], power: [0, 1] },
    cake: { costs: [130], power: [0, 1] },
    icebox: { costs: [155], power: [0, 1] },
    soda: { costs: [190], power: [0, 1] },
    sumi: { costs: [170], power: [0, 1] },
    yoke: { costs: [220], power: [0, 1] },
    longTruck: { costs: [300], power: [0, 1] },
    /** Guests stay warm this much longer. */
    stove: { costs: [320], power: [1, 1.3] },
    berry: { costs: [370], power: [0, 1] },
    /** Extra coins for every drink. */
    teaJar: { costs: [450], power: [0, 2] },
    /** A party lasts this much longer. */
    drum: { costs: [600], power: [1, 1.4] },
    iron: { costs: [230], power: [0, 1] },
    honey: { costs: [480], power: [0, 1] },
    ube: { costs: [560], power: [0, 1] },
    sugar: { costs: [540], power: [0, 1] },
    /** Extra coins from every guest who sits in its shade. */
    sail: { costs: [760], power: [0, 3] },
    /** The ladder of whisks. Each one is a little better, never a different game. */
    whisk: { costs: [30, 110, 280, 550, 880, 1700], power: [1, 1.25, 1.5, 1.8, 2.1, 2.45, 2.85] },
    /** What the levels do is in `pour` and `sift`. */
    kettle: { costs: [45, 210, 640], power: [0, 1, 2, 3] },
    sieve: { costs: [60, 260], power: [0, 1, 2] },
    trays: { costs: [260], power: [0, 1] },
    /** See `grill` and `cake` for what these levels do. */
    grillUp: { costs: [60, 130, 240, 420, 640], power: [0, 1, 2, 3, 4, 5] },
    ironUp: { costs: [140, 230, 340, 520, 760], power: [0, 1, 2, 3, 4, 5] },
    cakeUp: { costs: [110, 280, 600], power: [0, 1, 2, 3] },
    /** Extra coins for every drink. */
    bowls: { costs: [30, 110, 280, 560, 950, 1700], power: [0, 1, 2, 3, 5, 7, 9] },
    /** Extra coins for each of these sweets. */
    dangoTaste: { costs: [120, 420], power: [0, 3, 7] },
    cakeTaste: { costs: [150, 480], power: [0, 3, 8] },
    taiyakiTaste: { costs: [260, 620], power: [0, 4, 9] },
    cushions: { costs: [40, 220, 620], power: [1, 1.2, 1.4, 1.7] },
    /** Tables on top of those the day has. */
    tables: { costs: [340, 880], power: [0, 1, 2] },
    /** Extra coins from every guest. */
    lights: { costs: [70, 250, 640], power: [0, 1, 3, 5] },
    /** Extra coins for every heart. */
    flowers: { costs: [80, 230, 520], power: [0, 3, 6, 10] },
    /** How much longer the next order may take to be in a row. */
    chime: { costs: [120, 320, 680], power: [1, 1.4, 1.8, 2.4] },
    shoes: { costs: [30, 110, 280, 560, 950], power: [1, 1.1, 1.2, 1.32, 1.45, 1.6] },
    /** Foam a second that Soba makes while nobody whisks. How he sifts, and what Sumi does, is in `staff`. */
    sobaSkill: { costs: [140, 420, 820], power: [0, 0, 0.05, 0.1] },
    sumiSkill: { costs: [150, 420, 940], power: [0, 1, 2, 3] },
    kiku: { costs: [260], power: [0, 1] },
    mill: { costs: [720], power: [0, 1] },
    lemons: { costs: [760], power: [0, 1] },
    pon: { costs: [680], power: [0, 1] },
    /** The basket opens the piping bag. The lamps bring a few more coins from everyone. */
    chestnuts: { costs: [820], power: [0, 1] },
    lamps: { costs: [900], power: [0, 4] },
    bigLight: { costs: [790], power: [0, 1] },
    board: { costs: [750], power: [0, 1] },
    basket: { costs: [750, 1200, 1700], power: [0, 2, 4, 6] },
    doorbell: { costs: [800, 1300, 1850], power: [1, 1.05, 1.1, 1.15] },
    post: { costs: [650, 950, 1200, 1400], power: [0, 2, 4, 6, 8] },
    glow: { costs: [700, 1000, 1250, 1500], power: [0, 2, 4, 6, 8] },
    ladder: { costs: [900, 1450, 2050], power: [0, 1, 2, 3] },
    branch: { costs: [780], power: [0, 1] },
    oven: { costs: [540, 1000, 1750], power: [0, 3, 3, 8] },
    brush: { costs: [600, 1250, 2100], power: [0, 3, 3, 8] },
    street: { costs: [650, 1150, 1900], power: [0, 1, 2, 3] },
    /** Haru and Natsu bring the game. At the last step it earns extra coins once a visit. */
    couple: { costs: [720], power: [0, 1] },
    gameSkill: { costs: [760, 1400, 2300], power: [0, 0, 0, 5] },
    /** Seconds to warm the paws before the tea begins to cool. */
    footbath: { costs: [420, 900, 1600], power: [0, 4, 7, 11] },
    ponSkill: { costs: [700, 1300, 2200], power: [0, 1, 2, 3] },
    kikuSkill: { costs: [260, 560, 980], power: [0, 1, 2, 3] },
    /** Seconds the kitten needs for one table. */
    kitty: { costs: [150, 360, 700], power: [0, 3.4, 2.1, 1.1] },
  },
  /** How cats who help keep pace. Quick enough to be useful, slow enough to watch. */
  staff: {
    /** They start out slow, and learn. By level: seconds between two shakes of Soba. */
    siftEvery: [1, 0.65, 0.55, 0.45],
    /** By level of Kiku, none first: how much longer sweets stay fresh, and how much sooner they are ready. */
    keeps: [1, 1.5, 1.5, 1.5, 2],
    turns: [1, 1, 1.2, 1.2, 1.3],
    /** From this level on she puts on what somebody waits for, after this many seconds. */
    bakesFrom: 3,
    bakeDelay: 2.4,
    /** Seconds before Soba whisks on when the player rests. */
    whiskDelay: 1,
    /** Seconds before Sumi takes the kettle, time enough to take it first. */
    pourDelay: 0.8,
    /** The same when somebody looks closely at the water and she has not learned it yet. */
    pourWaits: 3.5,
    /** By level: how fast Sumi pours, and how far from the line she stops. */
    pourSpeed: [0.45, 0.8, 0.8, 0.9],
    pourShort: [0.1, 0.1, 0, 0],
    /** The level from which she adds milk, ice or fruit. */
    addsFrom: 3,
    /** Seconds before Sumi adds milk, ice or fruit to a drink that is done, and how fast she pours the milk. */
    addDelay: 1.2,
    /** With faster bowls, trained Sumi can follow a resting hand a little sooner. */
    addSoonerPerWhisk: 0.08,
    /** The same for milk while the foam could still get better. */
    latteDelay: 2.6,
    /** Sumi waits this long for the player to start a pie. */
    peelDelay: 2.6,
    milkSeconds: 0.8,
    /** Seconds the coins lie on the table before the kitten sets off. */
    kittyWait: 0.5,
    /** Pon, by level: seconds between two glasses, seconds on the way, how much warmer the wait gets, and for whom he sets off: whoever has less left than this. */
    water: { every: [18, 14, 14, 9], walk: [3.4, 2.6, 2.6, 2.2], warms: [0.25, 0.25, 0.4, 0.4], below: [0.94, 0.95, 0.96, 0.97] },
    /** Seconds between rounds and in one round, by level. Both guests must have less steam than this. */
    game: { every: [26, 26, 17, 17], rounds: [9, 13, 13, 13], below: 0.9 },
    swingSeconds: 3.4,
    tilt: 0.07,
    look: 0.6,
    nod: 0.7,
    happySeconds: 0.9,
    hop: 0.09,
    hopSeconds: 0.3,
    breathSeconds: 3,
    breath: 0.014,
  },
  /** Screens, panels and buttons. Speeds are shares per second, sways in radians. */
  /** The animated story. Speeds are per second. */
  story: {
    /** On the 2324 × 1300 sheet. Snow stays between the curtains, steam above the tea. */
    lodge: {
      stove: { x: 102, y: 408, radius: 188 },
      flakes: [404, 472, 606, 680, 442, 575], top: 111, fall: 143, drift: 11, seconds: 4.8,
      steam: [432, 493], tea: 795, rise: 119, curl: 13, scale: 2.4, alpha: 0.68,
    },
    fade: 2.2,
    /** How fast one scene melts into the next, and how fast a chat box opens. */
    cutSpeed: 2.2,
    chatSpeed: 4,
    /** Letters a second. */
    letters: 42,
    /** Room for the outline at either edge of a story painting, in pixels. */
    outline: 3,
    /** A painting drifts and breathes a little. */
    zoom: 1.04,
    breath: 0.01,
    drift: 5,
    /** The camera starts this much further away and comes closer. */
    arrive: 0.03,
    arriveSeconds: 6,
    driftSpeed: 0.35,
    crest: 92,
    /** Size of the words, and the smallest they may get on a tiny screen. */
    type: 18,
    smallType: 13,
    talkSpeed: 17,
    talkNod: 0.12,
    talkKnock: 0.7,
    tilt: 0.025,
    sadNod: 0.3,
    sadEar: 0.22,
    bellyBreath: 0.02,
    riseStiffness: 190,
    riseDamping: 15,
    /** The truck jumps when the cloth lets go and when the sleepers wake up. */
    hopStiffness: 170,
    hopDamping: 9,
    gustHop: 1,
    wakeHop: 1.3,
    clothSpeed: 1.7,
    clothPuff: 0.012,
    gustSeconds: 1.7,
    /** Seconds a sentence waits for a painting or a speaker still loading. */
    loadPatience: 5,
    /** After the cloth is gone, before the words come. */
    gustPause: 0.5,
    gustAir: 3.2,
    /** Out of the screen on the right, on the canvas of the painted truck. */
    flySeconds: 2.6,
    flyFar: 2300,
    sleepSpeed: 1.9,
    sleepBreath: 0.006,
    /** The snore bubble, on the canvas of the painted truck. */
    bubble: { x: 40, y: 800, size: 1.6 },
    rigWidth: 780,
    shutterWait: 0.5,
    shutterSeconds: 2.2,
    cheerSpeed: 5,
    rainSpeed: 1.3,
    petalSeconds: 8,
    steamSeconds: 3.4,
    nextLag: 0.1,
    nextBob: 4,
    nextRise: 2,
    replyPulse: 0.025,
  },
  /** Separate painted layers. Offsets are in the 520/560 px source drawings. */
  acting: {
    landing: { turn: 0.55, seconds: 0.44, give: 0.085 },
    profile: {
      pace: 2.4, wag: 0.2, nod: 0.17, tip: 0.11, glance: 2.2, reach: 3,
      atLips: 0.82, closeEyes: 0.62, rim: 0.32, bottom: 0.79, grip: 0.34, hold: 0.38,
      bowl: 0.34, glass: 0.14, maxHeight: 1.12,
    },
    release: 0.26, liftTime: 0.19, shakes: 6, fans: 4, encore: 5, offset: 0.37,
    shake: 33, pour: 0.72, fan: 0.55, paw: 27, pouring: 0.55,
    resolution: 0.6, gazeLag: 0.16, glance: 6, dip: 8,
    stitch: 6, cross: 0.115, wave: 15, waveAngle: 0.28,
    lift: 0.048, greeting: 0.14, tail: 0.29, tailHappy: 0.48, wag: 3.1,
    bow: 0.11, reach: 0.035, rise: 0.038, roll: 0.052, delay: 0.12,
  },
  home: {
    /** How clearly the version number shows. */
    version: 0.75,
    inSeconds: 0.18, outSeconds: 0.3, skySeconds: 0.35, veil: 0.22,
    idleSeconds: 3.8, idle: 0.005, pulseSeconds: 3.2, pulse: 0.013,
    petSeconds: 1.7, knock: 0.65, breathSeconds: 3.6, breath: 0.022,
    turnSeconds: 14, together: 3, smile: 1.8, knitting: 5, phase: 0.37,
    glance: 0.65, glanceLag: 0.35, tilt: 0.05, stitch: 6, nod: 0.12,
    steamSeconds: 2.3, rise: 19, drift: 2.5, steamAlpha: 0.85,
    hopSeconds: 2.8, hop: 3, later: 0.48,
  },
  ui: {
    panelIn: 2.2,
    panelOut: 5,
    panelRise: 40,
    /** How fast the truck drives off the page. */
    driveOff: 9000,
    /** A third heart turns like a page. Times in seconds. */
    portrait: { heart: 0.48, fold: 0.2, hold: 1.32, fly: 1.05, across: 0.62, rise: 0.18, tilt: 0.11, shrink: 0.7 },
    starGap: 0.9,
    starSpeed: 3.2,
    /** The purse grows this much with every coin that falls in. */
    purseHop: 0.1,
    /** What is in hand bobs a little until somebody takes it, and leans with its speed. */
    heldIdle: 5,
    heldIdleSpeed: 4,
    heldLean: 0.35,
    heldLeanPerSpeed: 0.05,
    /** Squeeze across the bag, lean against the stroke and ease back to the rim. */
    piping: { squeeze: 0.13, lean: 0.24, lag: 0.09, aside: 88, rest: 0.21 },
    /** Half a lemon on the press: how far it turns with the finger, how it rocks untouched, how fast it follows, and how deep it is pushed. */
    lemonTurn: 2.6,
    lemonIdle: 0.18,
    lemonLag: 0.05,
    lemonPush: 3,
    /** How high the masher is held, and how fast it comes up again after a squeeze. */
    mashLift: 30,
    mashSpeed: 4,
    wiggleSpeed: 2.5,
    wiggleTurns: 5,
    wiggleSway: 0.14,
    refuseShift: 6,
    /** The unfinished ring swells once while the tool shakes. */
    mixPulse: 0.045,
    /** One reflection across silky foam, in tea drawing units. */
    crescent: { seconds: 0.85, travel: 58, alpha: 0.85 },
    /** A price the player cannot pay yet. Still easy to read. */
    notYetAlpha: 0.7,
    /** Seconds after buying in which a second fast tap buys nothing more. */
    buyPause: 0.6,
    hopSpeed: 2,
    cardHop: 0.05,
    pressDepth: 0.06,
    pressLag: 0.04,
    glowLag: 0.1,
    glowPulse: 4,
    goldPulse: 2.4,
    countLag: 0.12,
    /** How the sifter shakes, and how the tools come and go. */
    siftSpeed: 3,
    siftTurns: 5,
    siftSway: 9,
    toolFade: 0.07,
    whiskFade: 0.1,
    kettlePour: -0.3,
    kettleRest: 0.12,
    kettleLag: 0.07,
    jugPour: -0.75,
    jugRest: -0.1,
  },
  /** Cats close their eyes for a moment every few seconds. */
  blink: { every: 3.7, closed: 0.14 },
  /** What the air does: the curtain, petals and steam. Sways in radians, times in seconds. */
  /** A rainy day. Nobody hurries, and something hot is worth a few coins more. */
  rain: {
    cooling: 0.65,
    hot: 2,
    drops: 46,
    fallSeconds: 0.95,
    /** How far a drop is blown to the side on its way, as a share of the view. */
    slant: 0.07,
    alpha: 0.75,
    rings: 9,
    ringSeconds: 1.3,
    /** Height of an umbrella next to a guest who sits. */
    umbrella: 1.9,
  },
  /** Grandma on her cushion. */
  /** Pon with his glass: he arrives a little early, stands beside the guest, and goes back at `speed` views a second. The glass is a share of his height, and on the table one of the table's. */
  pon: {
    canvas: 560, early: 1.25, beside: { u: 0.062, v: -0.05, last: 0.85 }, blink: 0.8, breath: 0.012, breathing: 2.4, pop: 4, speed: 0.11, near: 0.004, steps: 3.4, hop: 0.03, joy: 7, happySeconds: 1.3,
    glass: { x: 0.2, y: 0.2, tall: 0.3 }, table: { x: -0.3, y: 0.62, tall: 0.62 },
  },
  /** Haru and Natsu: fraction of a round to walk each way, then seconds to fetch the board. */
  gameView: {
    trip: 0.16, fetch: 1.25, pop: 0.32, grow: 0.16, carried: 0.7, lift: 0.24, size: 0.66, apart: 0.245, steps: 3.1, hop: 0.043,
    /** Leave room for the last guest, and stand no farther right than `edge`. Walking paw centre measured from the bottom middle. */
    maxHeight: 0.085, crowded: 0.06, before: 0.06, edge: 0.93, maxApart: 0.43, phase: 0.43, pawX: 0.15, pawY: 0.36, tableY: 0.32, ease: 0.1,
    /** Board size beside a guest, largest gap it can bridge, and the two players' turns. */
    width: 0.55, height: 0.38, gap: 0.26, turn: 1.05, hopSeconds: 0.42, bounce: 0.055, lean: 0.065,
  },
  /** Gen at the contest: how he bends over his bowl, and how long he looks up. */
  contest: { /** Paw prints Gen stays behind at most. */ behind: 4, stirSeconds: 0.55, bend: 0.12, stir: 0.05, look: 0.09, lookSeconds: 0.9 },
  hana: {
    turnSeconds: 36,
    gladSeconds: 2.4,
    /** Needles: strokes a second in radians, and how much she nods with them. */
    stitch: 5.5,
    stitchNod: 0.18,
    /** Seconds between two things she says, at least, and most guests waiting when she does. */
    quiet: 24,
    /** Seconds for which something is worth a word. */
    recent: 5,
    waiting: 2,
  },
  air: {
    curtain: 0.035,
    curtainSeconds: 3.4,
    curtainStretch: 0.03,
    /** The tide follows the guests served, this many seconds behind. */
    tideSeconds: 9,
    /** A gust when a guest walks in or leaves, and seconds until it calms down. */
    gust: 0.07,
    gustSeconds: 1.4,
    petals: 7,
    petalSeconds: 9,
    petalSway: 0.05,
    steamSeconds: 1.7,
    /** Snow outside the inn. A single glint between showers. Times in seconds. */
    snow: {
      light: 21, heavy: 65, seconds: 10, pace: 0.08, drift: 0.055, sway: 0.018, small: 0.32, step: 0.1,
      glitter: 8, shine: 0.32, settle: 6, gather: 8, cap: 0.32,
    },
    /** Warm pools of light on the path and the curling mist above the bath. */
    lamps: { pulse: 1.65, strength: 0.69, breath: 0.17, spread: 2.5 },
    bath: { seconds: 2.3, sway: 0.06, above: 0.62, rise: 0.52, width: 0.23 },
  },
  /** How the terrace moves. Seconds, and shares of a cat's height. */
  /** How story paintings come alive. Sizes are shares of a cat's height. */
  living: {
    /** The grid over the cats. The scenery beside them stands still. */
    columns: 26,
    rows: 34,
    /** The edge around the cats stays still: 1 divided by the share of their columns, or of the height, over which the movement starts. */
    edge: 12,
    wakeSpeed: 1.2,
    /** What is left of the movement for players who asked their phone for less. */
    calm: 0.3,
    breath: 0.011,
    breathSpeed: 2,
    sway: 0.008,
    swaySpeed: 0.9,
    /** The cat who speaks. */
    talk: 0.026,
    talkTilt: 0.014,
    talkSpeed: 11,
    voiceLag: 0.12,
    /** At the festival. Seconds for one step. */
    beat: 0.52,
    dance: 0.05,
    hop: 0.035,
    swing: 0.07,
    swingSeconds: 3.6,
  },
  /** Summer fireworks. Seconds, and sizes on a screen of usual width. */
  fireworks: {
    /** The most in the sky at one time. */
    most: 6,
    climb: 1,
    open: 0.7,
    hang: 0.9,
    fall: 1.7,
    /** How far a flower sinks while it falls asleep. */
    drop: 16,
    turn: 0.03,
    /** Behind the tables: seconds between two, the size after a silky bowl, and how much softer they sound from there. */
    every: 6.5,
    silky: 1.5,
    away: 0.4,
    viewHeight: 440,
    /** In the story: seconds between two, and their size. */
    showEvery: 1.15,
    showSize: 1.15,
  },
  /** How soft every cat is. Heads and ears swing on springs behind the body. */
  soft: {
    stiffness: 150,
    damping: 13,
    /** Head tilt per cat height moved in a second. Faster than `jump` counts as appearing somewhere else. */
    drag: 0.05,
    jump: 12,
    /** One ear twitch every few seconds. */
    twitch: 0.35,
    twitchEvery: 4.7,
    twitchSeconds: 0.3,
    /** Where heads start, as a share of the picture height. */
    neck: { chasen: 0.46, standing: 0.46, seated: 0.36, talking: 0.43 },
  },
  /** How waiting looks. All times in seconds, distances in guest heights. */
  moods: {
    calm: 5,
    /** Shares of warm tea. On a truck without cushions a guest looks around after 12 seconds and is sad after 40, with all of them after a minute and a half. */
    looking: 0.8,
    impatient: 0.6,
    early: 0.7,
    sad: 0.34,
    rhythm: { phase: 0.618034, spread: 0.24, twins: 0.35 },
    search: { seconds: 5.6, turn: 0.96, lean: 0.047, glance: 0.17 },
    tap: {
      every: 2.45, gap: 0.26, seconds: 0.17, quick: 1.48, gentle: 0.43,
      size: 0.18, side: 0.18, above: 0.105, up: 0.065,
      lean: 0.04, tilt: 0.06, give: 0.046, turn: 0.027, sway: 0.043, swaySeconds: 1.85,
    },
    droop: { breath: 4.3, lower: 0.048, nod: 0.92, sway: 0.014, every: 6.8, seconds: 1.8, lift: 1.4 },
    sigh: { every: 8.6, sadEvery: 11.2, seconds: 1.25, mouth: 0.085, drift: 0.55, rise: 0.21, size: 0.16, alpha: 0.85 },
    humEvery: 3,
    brighten: { seconds: 0.85, hop: 0.075, ear: 0.32, side: 0.39, above: 0.73, rise: 0.16, size: 0.2 },
    eggs: { latte: 1 / 20, joy: 1 / 25 },
    fold: 0.99,
    delight: {
      seconds: 2, glance: 0.85, float: 0.27, melt: 0.34, star: 1.68, minStar: 0.155, fade: 0.13, stare: 1, tilt: 0.09,
      cupSide: 0.29, cupLower: 0.16, cupSize: 0.7,
    },
  },
  street9: {
    yama: { strides: 4, leaving: 3, lift: 0.3, queuePace: 0.55, rock: 0.48, hops: 0.18, gaze: 0.8 },
    slip: { edge: 2, clearance: 0.58, compact: 30, preview: 0.5, previewMax: 36, badge: 56, minBadge: 18, sign: 1.24, compactSign: 1.45, flower: 0.5, petalY: 0.72,
      // Where the habit sign sits on a slip of 100, and how far it reaches.
      seal: { one: 43, two: 75, y: 44, radius: 26 } },
    garland: { ease: 0.42, gap: 6, smallest: 0.4 },
    parade: { margin: 4, foot: 0.48, lamp: 0.19, cart: 0.14, travel: 0.13, seconds: 13,
      pale: 0.66, lit: 0.88, halo: 0.72, warmth: 0.52, ease: 0.7 },
    call: { seconds: 2.1, fade: 0.28, width: 108, height: 25, terrace: 300 },
    bamboo: { pot: 0.115, foot: 0.71, height: 0.45, width: 0.355, seconds: 1.1, lift: 0.15, near: 1.75, strip: 1.3,
      sway: 0.072, period: 4.8, phase: 0.74 },
    summer: { seeds: 4, seconds: 12, drift: 0.46, wave: 0.038, opacity: 0.82, from: 0.22, fall: 0.42, fade: 0.18, tilt: 0.4 },
    paper: { positions: [0.18, 0.39, 0.65, 0.81], length: 0.2, period: 6.5, sway: 0.12,
      stars: [0.08, 0.52, 0.56], above: 0.24, offset: 0.045, twinkle: 0.16, opacity: 0.8, scale: 0.68 },
  },
  terrace: {
    /** Seconds before a greeting, between neighbours and until a guest repeats it. */
    greeting: { settle: 0.58, gap: 0.24, rest: 8.5, lean: 0.075, tilt: 0.19, dip: 1.25,
      hop: 0.065, lower: 0.052, closed: 0.55, driftOff: 0.4, wake: 0.72 },
    /** A shared glance before the first sip. Waiting partners look back often. */
    couple: { turn: 0.62, every: 3.7, gaze: 2.55, lean: 0.06, tilt: 0.085 },
    late: { rock: 0.32, hops: 0.12, gaze: 0.28 }, pair: { rock: 0.85, hops: 0.7, gaze: 0.85 },
    breathSeconds: 2.6,
    breath: 0.022,
    /** Seated guests rock gently, in radians, and bounce for a moment every few seconds. */
    rock: 0.022,
    rockSeconds: 4.1,
    bounce: 0.035,
    bounceEvery: 5.3,
    bounceSeconds: 0.5,
    /** Heads turn after Chasen, and droop when the tea takes long. */
    look: 0.9,
    lookLag: 0.25,
    /** "Not mine": seconds of shaking the head, how often and how far. */
    noSeconds: 0.9,
    noTurns: 2.5,
    no: 1.7,
    /** How far the slip swings along. */
    noSlip: 0.13,
    droop: 0.5,
    headRock: 0.055,
    stepLean: 0.05,
    stepNod: 0.35,
    /** A bow before leaving: share of the way out, and how deep. Then a skip, higher than a hop, for a guest who got the wish. */
    bow: 0.24,
    bowDeep: 0.07,
    /** Whoever is polite bows on sitting down and once more for every stroke. Seconds. */
    bowSeconds: 1.1,
    skip: 2,
    /** After sitting down: how much the cushion rocks, and seconds of looking around. */
    settle: 0.45,
    aroundSeconds: 1.6,
    /** Ears flick for a moment every few seconds. */
    flickEvery: 6.1,
    flickSeconds: 0.45,
    flick: 0.5,
    /** Bites a second in radians, how much the head nods with them, and how much smaller a sweet is after each third. */
    chewSpeed: 8,
    chew: 0.55,
    bite: 0.17,
    /** Impatient paws on the table: seconds between two, and how hard. */
    drumEvery: 0.9,
    drum: 0.5,
    sipNod: 0.8,
    /** Lower the bowl and take in the drawing within the first sip. */
    drawing: { land: 0.24, drop: 0.32, look: 0.6, nod: 1.35, lower: 0.055, size: 1.18, forward: 0.16 },
    startle: 1.6,
    /** A stroked cat closes its eyes and leans into the hand. */
    petSeconds: 1.1,
    petLean: 0.16,
    /** Signs of what a guest is doing drift up from its head: sleep, a tune, a story. */
    moodSeconds: 2.6,
    moodRise: 0.55,
    moodSway: 0.1,
    moodSize: 0.24,
    napNod: 0.25,
    /** Heads sink a little once less than this much steam is left. */
    coolBelow: 0.25,
    /** Hops per walk, and how high. */
    hops: 7,
    hop: 0.09,
    lean: 0.05,
    /** Share of the walk spent jumping onto the cushion. */
    jump: 0.18,
    jumpHeight: 0.2,
    lineLag: 0.55,
    /** Guests who wait long tilt their heads. */
    tilt: 0.05,
    tiltSeconds: 2.4,
    happyHops: 6,
    happyHop: 0.08,
    /** The moment the tea is there: guest and cup grow for a moment, with a sunburst behind. */
    joy: 0.24,
    joyCup: 0.35,
    joySeconds: 1.5,
    burstTurn: 0.5,
    /** Size of the cup on the table, next to the table's width and height. */
    cupWide: 0.42,
    cupTall: 0.95,
/** From this height on the cup is in both paws. */
    sipFrom: 0.35,
        sipSeconds: 0.68,
    slipSpeed: 6,
    /** The slip the paw button is aimed at. */
    aimPulse: 3.2,
    aimSize: 0.035,
    partSpeed: 5,
    /** Guests hop with joy while their order is on its way. */
    eager: 0.05,
    eagerSpeed: 9,
    /** A table gives a little when something is put on it. */
    bump: 0.09,
    bumpSpeed: 4,
    cushionPulse: 3.4,
    dirtyHop: 0.06,
    dirtySeconds: 1.1,
    wiggle: 0.1,
    wiggleSpeed: 2.4,
    wiggleTurns: 4,
  },
  /** How Chasen looks while he works. */
  chasen: {
    /** Set the tray beside him, then bow once as the last guest stands. */
    farewell: {
      lower: 0.55, turn: 0.48, seconds: 1.42, lean: 0.105, tilt: 0.13, dip: 1.35,
      lowerBody: 0.09, closeEyes: 0.25,
      /** Share of the trip to the gate drawn by TerraceView before the guest disappears. */
      walkToGate: 0.62,
      /** Maximum height and clearance above the counter, in terrace heights. */
      height: 0.5, footGap: 0.035, trayGap: 0.02,
      /** Slide sideways for this share of the lowering time, by this many cat heights. */
      slide: 0.45, beside: 1,
    },
    /** One of the four drawn steps. */
    stepSeconds: 0.105,
    bob: 0.045,
    lean: 0.07,
    leanLag: 0.07,
    breathSeconds: 2.8,
    breath: 0.02,
    /** While he rests he rocks a little and looks around at the tables. */
    rock: 0.025,
    rockSeconds: 3.6,
    lookSeconds: 3.1,
    /** Cups on his tray trail a little behind. */
    cupLag: 0.06,
    /** Seconds to turn from one side to the other, through the drawn frames in between. */
    turnSeconds: 0.26,
    /** When it is quiet he washes, yawns or looks about: how often, and how long. */
    actEvery: 5.5,
    actSeconds: 2,
    actBeat: 7,
    giveSeconds: 0.32,
    look: 0.55,
    headTilt: 0.07,
    nodSeconds: 0.3,
    nod: 0.05,
    /** His tail: slow while he rests, quick on the way. Radians and seconds. */
    tail: 0.13,
    tailSeconds: 1.9,
    tailBusy: 0.2,
    tailBusySeconds: 0.55,
    dance: 0.06,
    danceSpeed: 6,
    /** Little puffs of dust under his feet. */
    dustSeconds: 0.4,
    /** How he comes to a stop, how far his ears swing with a step, and how flat he walks with a full tray. */
    stopSeconds: 0.5,
    stop: 0.07,
    ear: 0.22,
    careful: 0.6,
    /** Two little hops when a guest gives a heart. */
    joySeconds: 0.9,
    joy: 0.07,
  },
  /** Trays, grill, paw button and kitten. */
  kitchen: {
    /** How big a drink is when it leaves the bowl, next to its size on the sill. */
    launchSize: 2.1,
    flyLag: 0.075,
    popSpeed: 5,
    readyPulse: 4,
    readySize: 0.04,
    /** Skewer hops when it turns golden. */
    goldenHop: 0.3,
    sizzle: 0.9,
    sizzleSpeed: 40,
    helperLag: 0.12,
    steamSeconds: 1.5,
    kittenRise: 5,
    kittenRun: 0.5,
  },
  /** Seconds the day's name stays up when the shutter opens. */
  banner: { seconds: 3, speed: 3, friends: 2.6 },
  bowl: {
    /** Cream width in bowl units, then the fall and one small bounce of the garnish. */
    cheese: {
      reach: 0.91, seconds: 0.86, rise: 25, drift: 9, turn: 0.55,
      crystals: [
        { x: -23, y: -21, scale: 1.26 }, { x: 44, y: -12, scale: 1.05 },
        { x: -61, y: 4, scale: 0.83 }, { x: 10, y: 29, scale: 0.78 },
      ],
    },
    chestnut: { width: 10, drop: 76, fall: 0.28, bounce: 6, settle: 0.19 },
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
    /** Seconds in which a taste spreads, and in which a squeezed strawberry gives way. */
    blendLag: 0.12,
    mashLag: 0.07,
    /** Dabs of milk that can lie on the tea, and their size. */
    dabs: 60,
    dabSize: 1,
    /** Seconds in which milk runs into the cat. */
    dabMelts: 0.3,
    rippleCount: 12,
    rippleTipReach: 0.92,
    rippleReach: [0.45, 1.25],
    rippleSpread: 1.8,
    rippleStart: 0.3,
    /** Bowl widths of whisk travel between ripples. */
    rippleEvery: 0.16,
    closerPerLevel: 0.01,
    /** Seconds a ripple lasts. */
    rippleLife: 0.75,
    /** Faintest ripple, so slow strokes still show. */
    rippleFaintest: 0.3,
    /** How much of the whisk's movement nearby foam follows, 0 to 1. */
    drag: 0.4,
    /** How far around the whisk foam is dragged, in half bowl widths. */
    dragReach: 0.45,
    reachPerLevel: 0.04,
    finerPerLevel: 0.04,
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
    /** Lean while nobody whisks. */
    restLean: 1.02,
    /** Seconds for the lean to follow. Only the lean lags, never the position. */
    leanLag: 0.06,
    quickerPerLevel: 0.005,
    /** Seconds to hold the purchased pair on its card. */
    purchaseSeconds: 0.8,
    /** Keep the pale tick clear of the live tip and the seam, in fractions of a lap. */
    tickGap: 0.025,
    tickWidth: 5,
    tickLength: 10,
    /** The first turn borrows bubbles or a pair of ripples from the ordinary wake. */
    flourish: {
      seconds: 0.72, open: 0.52, fade: 0.35, reach: 0.42,
      twins: [0.78, 1.24],
      fan: { count: 5, spread: 2.6, width: 38, height: 28, size: 1 },
      curl: { count: 30, turns: 1.35, width: 38, height: 26, inner: 0.14 },
      arcs: { steps: 14, width: 34, height: 20, slope: 0.4 },
      glints: { count: 3, gap: 25, rise: 11, travel: 14, long: 1.16, short: 0.28 },
      bead: 0.63, wakeAlpha: 0.4,
    },
  },
  aroma: { seconds: 0.86, blink: 0.22, lift: 0.042, nod: 0.67, ear: 0.18, tilt: 0.12, sniff: 0.38, every: 6.8 },
  effects: {
    garnish: { count: 7, radius: 52, lift: 40, life: 0.56, delay: 0.028, speed: 105, gravity: 395, drift: 53, shrink: 0.44, scale: 0.92 },
    foam: { count: 8, radius: 66, lift: 34, life: 0.68, delay: 0.042, rise: 56 },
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
    pawGap: 0.22,
  },
  hint: {
    /** Seconds of doing nothing before the hand appears, first time and later. */
    firstDelay: 1.1,
    /** Between lifting the whisk and reaching for the paw. */
    trayDelay: 0.25,
    /** Before a helper does it herself. */
    holdDelay: 0.5,
    laterDelay: 4.5,
    fadeSeconds: 0.15,
    /** Seconds for one tap, one hold and one zigzag of the hand. */
    tapLoop: 1.1,
    holdLoop: 2.2,
    zigzagLoop: 0.9,
    /** One slow wave across the foam and back. */
    piping: { seconds: 4.6, across: 52, high: 17, waves: 1.5 },
  },
  sound: {
    /** Murmurs per line, from and to in Hz, optional share of the usual volume and decay time. */
    voices: {
      grandma: [3, 470, 390], chasen: [2, 520, 830], tetsu: [3, 270, 220], take: [3, 330, 270], sumi: [2, 560, 500], yuki: [2, 350, 310], kumo: [2, 310, 250], tako: [3, 480, 620],
      yama: [2, 210, 170], ringo: [3, 675, 825], sasa: [2, 525, 720], chiyo: [3, 540, 745], mugi: [2, 480, 640],
      yone: [2, 710, 635, 0.58], haru: [3, 290, 246, 1, 1.35], natsu: [2, 585, 715, 1, 0.62], kisha: [3, 210, 158],
      cat: [2, 520, 460],
    },
    /** How high each guest hums, in Hz. */
    guests: {
      kasa: 340, mochi: 560, kuri: 500, goma: 540, postie: 400, yuzu: 620, anko: 460, kabocha: 380, ohagi: 330, yuki: 350, kumo: 300, sakura: 590, tako: 430, umi: 480, goya: 260, nami: 680, tsuyu: 320, shika: 600, gen: 240, fuku: 360, minato: 230, kaede: 310, yone: 660, haru: 270, natsu: 575, yama: 220, ringo: 690, sasa: 535, chiyo: 550, mugi: 495,
      momo: 523, tora: 294, sora: 587, ume: 440, nori: 392, suzu: 659, rin: 554, mikan: 622, kai: 349, aoi: 466,
      fumi: 370, hoshi: 415, tama: 698, kinako: 311, ame: 494, maru: 277, kiri: 330, shio: 392, botan: 466, koi: 740,
    },
    voice: { volume: 0.06, attack: 0.02, decay: 0.09, gap: 0.12, drop: 0.94 },
    /** Overall loudness, 0 to 1. */
    volume: 0.55,
    /** A sound clock that stands still this long, in seconds, is started anew by the next touch. */
    stuckAfter: 0.7,
    /** Steady swish, the push on each stroke, and the pouring trickle. */
    swish: 0.2,
    stroke: 0.36,
    pour: 0.16,
    /** Brightness of the swish in Hz: slow, fast. */
    swishTone: [650, 2000],
    tonePerLevel: 0.06,
    cutoffPerLevel: 0.045,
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
  /** The tunes themselves are in `src/config/music.ts`. */
  music: {
    /** Loudness next to all other sounds, and the share left while the player whisks or pours. */
    volume: 0.75,
    under: 0.62,
    lag: 0.35,
    drumLag: 0.06,
    /** How far ahead notes are planned, the silence between two tunes and how slowly the old one leaves, in seconds. */
    ahead: 0.4,
    pause: 0.9,
    leave: 0.35,
    /** Small differences from note to note: loudness as a share, time in seconds. */
    uneven: 0.22,
    loose: 0.012,
    echo: { seconds: 0.29, again: 0.28, wet: 0.22, tone: 1700 },
    levels: { koto: 0.36, kalimba: 0.34, box: 0.19, keys: 0.3, flute: 0.2, pad: 0.06, bass: 0.2, taiko: 0.26, rim: 0.06, shaker: 0.05 },
    roles: { lead: 1, under: 0.45, picks: 0.5, pad: 1, bass: 1, beat: 0.8, feast: 1 },
    pad: { attack: 0.7, release: 0.5 },
    flute: { attack: 0.07, release: 0.09 },
  },
  vibration: {
    /** Pulse lengths in milliseconds. */
    stroke: 5,
    splash: 12,
    happy: 18,
    /** Shortest gap between stroke pulses, in seconds. */
    gap: 0.09,
  },
  /** The film at the end of the road: how many shots, and in which one (from 0) Chasen leaves his paw print. */
  film: { shots: 10, paw: 5 },
} as const;
