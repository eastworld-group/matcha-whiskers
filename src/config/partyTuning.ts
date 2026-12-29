import type { StopId } from '../shared/types';
import { TUNING } from './tuning';

export const PARTY_LOOK = {
  // A book page unfolds from the heart, rests above the guest, then drifts away.
  portrait: { ...TUNING.ui.portrait, half: 21, inset: 4, spine: 5, radius: 6, gate: 0.09, above: 1.18, beside: 0.73,
    width: 0.66, margin: 1.16, crown: 0.4 },
  // The evening's three paper stars, above the tables and below the lanterns.
  evening: { y: 0.34, gap: 1.3, width: 0.19 },
  // Hanging paper shades and the travelling wave, in seconds.
  lamps: { count: TUNING.party.lanterns, pale: 0.36, sway: 0.065, speed: 2.1, phase: 0.82,
    glow: 0.58, dim: 0.38, bounce: 0.25, bounceTime: 0.32, gap: 0.065, settle: 0.35, wash: 0.095, warmth: 0xffc367 },
  // Terrace confetti, lengths relative to the window.
  drift: { count: 28, lightEvery: 4, speed: 0.105, variation: 0.085, wind: 0.16,
    flutter: 0.038, turn: 1.7, alpha: 0.62, edge: 0.13, small: 0.65, range: 0.5 },
  // Star flights and trailing beads.
  spark: { pool: 12, seconds: 0.45, gap: 0.09, lift: 43, bend: 38, tail: 3, lag: 0.026,
    size: 13, radius: 0.63, sign: 0.48, shrink: 0.28 },
  // Coin fan, purse ripple and amount.
  coin: { pool: 48, medium: 16, large: 24, counts: [4, 6, 8], seconds: 0.62, gap: 0.06,
    lift: 92, spread: 16, height: 25, ring: 0.26, ringGrow: 1.9, rise: 52, life: 1.35, font: 27 },
  // Paper seals and hearts above a guest or kitten.
  happy: { seals: 9, spacing: 21, gap: 0.12, drop: 0.1, overshoot: 0.6, life: 0.85, tilt: 0.12,
    above: 12, hearts: 14, guest: 2, kitten: 6, spread: 65, rise: 48, float: 1.1, delay: 0.07,
    cherish: 5, pet: 2, love: 15, loveSeconds: 1.7 },
  // Floating labels and translucency over order slips.
  badge: { pool: 6, font: 16, border: 3, side: 0.36, rise: 27, life: 0.93, pop: 0.2,
    tableTop: 0.76, fade: 0.28, slipAlpha: 0.33, margin: 26 },
  // Painted details in local drawing units.
  art: { edge: 1.3, halo: 32, dot: 3, petal: 6, seal: 9, print: 0.57, ribbon: 22, band: 11,
    thread: 1.4, ring: 9, heart: 7, points: 5, layers: [1, 0.78, 0.54], glowAlpha: 0.24 },
} as const;

type Tone = readonly [from: number, to: number, gain: number, attack: number, decay: number];
/** A call from the surroundings: when each tone comes, in seconds, and the tone. */
type Call = readonly (readonly [wait: number, tone: Tone])[];

const CALLS = {
  sparrow: [[0, [3100, 3700, 0.012, 0.01, 0.05]], [0.12, [3500, 3000, 0.012, 0.01, 0.05]], [0.3, [3200, 3900, 0.01, 0.01, 0.06]]],
  /** The bush warbler, the bird of spring in Japan: one long note, then three quick ones. */
  warbler: [[0, [1480, 1490, 0.014, 0.35, 0.55]], [0.95, [2300, 2750, 0.014, 0.012, 0.07]], [1.07, [3100, 2500, 0.014, 0.012, 0.08]], [1.2, [2500, 1900, 0.012, 0.015, 0.16]]],
  /** A bamboo pipe that fills with water, tips and knocks on its stone. */
  bamboo: [[0, [430, 300, 0.05, 0.003, 0.07]], [0.02, [860, 700, 0.018, 0.003, 0.04]]],
  /** A glass bell in the wind. */
  glass: [[0, [2637, 2637, 0.012, 0.003, 0.7]], [0.28, [3136, 3136, 0.009, 0.003, 0.7]], [0.4, [2637, 2637, 0.007, 0.003, 0.8]]],
  bicycle: [[0, [2093, 2093, 0.008, 0.003, 0.28]], [0.13, [2093, 2093, 0.008, 0.003, 0.4]]],
  cricket: [[0, [4100, 4100, 0.005, 0.012, 0.03]], [0.07, [4100, 4100, 0.006, 0.012, 0.03]], [0.14, [4100, 4100, 0.006, 0.012, 0.03]], [0.21, [4100, 4100, 0.004, 0.012, 0.05]]],
  /** Two close pitches make the distant cicadas pulse as their song rises and falls. */
  cicadas: [
    [0, [3450, 3590, 0.003, 0.21, 0.46]], [0, [3474, 3614, 0.002, 0.21, 0.46]],
    [0.58, [3590, 3380, 0.003, 0.14, 0.68]], [0.58, [3614, 3404, 0.002, 0.14, 0.68]],
  ],
  /** Far out over the water. */
  gull: [[0, [1250, 900, 0.007, 0.04, 0.22]], [0.38, [1300, 880, 0.006, 0.04, 0.24]], [0.8, [1180, 860, 0.004, 0.04, 0.26]]],
  drum: [[0, [130, 72, 0.035, 0.01, 0.2]], [0.33, [130, 72, 0.02, 0.01, 0.18]], [0.5, [130, 72, 0.03, 0.01, 0.2]]],
  drip: [[0, [980, 620, 0.02, 0.002, 0.07]], [0.19, [1180, 760, 0.012, 0.002, 0.06]]],
  /** The short heel and toe of a wooden sandal, then a drop rising in pitch. */
  geta: [[0, [405, 290, 0.019, 0.003, 0.065]], [0.095, [540, 390, 0.011, 0.004, 0.052]]],
  spring: [[0, [560, 1050, 0.017, 0.004, 0.105]]],
  buried: [[0, [340, 440, 0.004, 0.012, 0.12]]],
} as const satisfies Readonly<Record<string, Call>>;

interface Surroundings {
  /** Moving air or a far crowd: loudness, pitch in Hz, how much it swells and how slowly, in seconds. */
  readonly air: readonly [gain: number, hz: number, swell: number, seconds: number];
  readonly calls: readonly Call[];
  /** Seconds between two calls: at least, and up to this much more. */
  readonly every: readonly [least: number, more: number];
}

/** What can be heard around the truck, always softer than the tea. */
export const SURROUNDINGS: Readonly<Record<StopId | 'evening' | 'rain' | 'snow', Surroundings>> = {
  hills: { air: [0.012, 520, 0.6, 7], calls: [CALLS.sparrow, CALLS.sparrow, CALLS.warbler], every: [5, 8] },
  uji: { air: [0.012, 520, 0.6, 7], calls: [CALLS.sparrow, CALLS.sparrow, CALLS.warbler], every: [5, 8] }, // Chapter 10: provisional
  hilltop: { air: [0.012, 520, 0.6, 7], calls: [CALLS.sparrow, CALLS.sparrow, CALLS.warbler], every: [5, 8] }, // Chapter 10: provisional
  teahouse: { air: [0.012, 520, 0.6, 7], calls: [CALLS.sparrow, CALLS.sparrow, CALLS.warbler], every: [5, 8] }, // Chapter 10: provisional
  tokyo: { air: [0.018, 230, 0.3, 9], calls: [CALLS.bicycle, CALLS.sparrow], every: [9, 12] },
  hokkaido: { air: [0.03, 430, 0.75, 6], calls: [CALLS.glass], every: [12, 14] },
  fuji: { air: [0.018, 480, 0.6, 9], calls: [CALLS.warbler, CALLS.glass], every: [8, 10] },
  nara: { air: [0.012, 800, 0.4, 7], calls: [CALLS.bamboo, CALLS.warbler], every: [6, 8] },
  kyoto: { air: [0.012, 700, 0.4, 8], calls: [CALLS.bamboo, CALLS.bamboo, CALLS.warbler], every: [7, 8] },
  osaka: { air: [0.024, 330, 0.35, 5], calls: [CALLS.drum, CALLS.cricket], every: [6, 7] },
  /** Waves that come and go. */
  okinawa: { air: [0.034, 360, 0.85, 7], calls: [CALLS.gull, CALLS.glass], every: [9, 11] },
  /** Wide wet hills, a bird somewhere, bamboo. */
  yame: { air: [0.018, 620, 0.5, 9], calls: [CALLS.warbler, CALLS.bamboo, CALLS.drip], every: [6, 8] },
  /** Ropes, gulls, and small waves against the wall. */
  hiroshima: { air: [0.028, 340, 0.6, 6], calls: [CALLS.gull, CALLS.gull, CALLS.bicycle], every: [7, 9] },
  /** Shallow water and wooden paddles in the wind. */
  miyajima: { air: [0.024, 420, 0.8, 8], calls: [CALLS.bamboo, CALLS.gull, CALLS.warbler], every: [7, 9] },
  /** Dry wind at the inn. In deep snow even the spring is muffled. */
  nagano: { air: [0.016, 570, 0.65, 11], calls: [CALLS.geta, CALLS.spring, CALLS.geta, CALLS.spring, CALLS.glass], every: [9, 10] },
  /** The drum carries across the orchards. */
  aomori: { air: [0.012, 670, 0.5, 8], calls: [CALLS.cicadas, CALLS.cicadas, CALLS.drum], every: [6, 7] },
  /** Short gusts through the paper, with a glass bell high above it. */
  sendai: { air: [0.017, 1350, 0.8, 4], calls: [CALLS.glass], every: [10, 9] },
  snow: { air: [0.003, 210, 0.45, 14], calls: [CALLS.buried], every: [20, 17] },
  /** Steady and soft, with a drop from the awning now and then. */
  rain: { air: [0.05, 1500, 0.18, 6], calls: [CALLS.drip, CALLS.drip, CALLS.glass], every: [2, 4] },
  evening: { air: [0.006, 420, 0.5, 9], calls: [CALLS.cricket, CALLS.cricket, CALLS.cricket, CALLS.glass], every: [2, 4] },
};

export const DAY_SOUND = {
  // Short pitch sweeps as start Hz, end Hz, gain, attack and decay in seconds.
  seat: [185, 85, 0.12, 0.012, 0.14],
  order: [610, 455, 0.064, 0.003, 0.06],
  /** A purr is a few very low, soft beats. */
  purr: [92, 74, 0.13, 0.025, 0.085],
  purrGap: 0.085,
  purrs: 9,
  tap: [410, 235, 0.082, 0.005, 0.08],
  wood: [245, 138, 0.096, 0.004, 0.1],
  cup: [760, 745, 0.039, 0.004, 0.19],
  berry: [620, 390, 0.066, 0.004, 0.12],
  // Hand moves: a soft sound of the thing itself, with a note that climbs as it gets done.
  squash: [240, 120, 0.12, 0.006, 0.13],
  pump: [1200, 3000, 0.1, 0.03, 0.2, 0.8],
  shake: [2600, 1900, 0.075, 0.015, 0.13, 0.7],
  syrup: [300, 420, 0.05, 0.05, 0.2],
  /** A soft breath of air from the bag. Several dabs share a squeeze. */
  cream: [490, 725, 0.033, 0.065, 0.28, 1.2],
  squeezeGap: 0.48,
  chestnut: [395, 235, 0.068, 0.004, 0.094],
  holds: [850, 836, 0.026, 0.006, 0.26],
  /** Little wooden counters. The last one is heard alone at the end of a game. */
  play: [[0, [490, 315, 0.049, 0.003, 0.069]], [0.13, [608, 385, 0.041, 0.003, 0.062]], [0.31, [380, 268, 0.052, 0.004, 0.084]]] satisfies Call,
  mix: { gain: 0.05, decay: 0.3 },
  parked: [480, 330, 0.064, 0.008, 0.13],
  mew: [510, 890, 0.052, 0.042, 0.19],
  reply: [690, 450, 0.046, 0.038, 0.17],
  mewGap: 0.21,
  // Filtered air and liquid. Last value is resonance.
  send: [340, 1550, 0.19, 0.055, 0.14, 0.85],
  sizzle: [2150, 920, 0.115, 0.065, 1.15, 0.62],
  fizz: [950, 2750, 0.14, 0.05, 0.68, 0.75],
  /** A far firework: one soft, low boom, then a little crackle. */
  boom: [92, 44, 0.34, 0.012, 0.42],
  crackle: [1500, 3400, 0.07, 0.09, 0.8, 0.6],
  milk: { hz: 630, q: 1.35, gain: 0.125, lag: 0.045 },
  // Pitched rewards and kitchen signals.
  scale: [392, 440, 523.25, 659.25, 784],
  happy: { notes: [523, 659, 784], gain: 0.067, decay: 0.35 },
  coins: { notes: [784, 880, 1046, 1175, 1318, 1568, 1760, 2093], gain: 0.044, decay: 0.18 },
  spark: { gain: 0.074, decay: 0.48 },
  heart: { notes: [659, 880, 1046], gap: 0.13, gain: 0.05, decay: 0.7 },
  /** "Hm? Not mine." A soft question, not a buzzer. */
  wrong: { notes: [392, 330], gap: 0.15, gain: 0.05, decay: 0.3 },
  flow: { gain: 0.058, decay: 0.28, ratio: 1.5 },
  golden: { notes: [880, 1175], gap: 0.22, gain: 0.09, decay: 0.61 },
  ice: { notes: [1318, 1046], gap: 0.045, gain: 0.042, decay: 0.24 },
  caught: { notes: [659, 880], gap: 0.085, gain: 0.054, decay: 0.25 },
  attack: 0.008,
  // Small things of the day: a page turns, a button gives way, Chasen's soft paws, parcels on the tray.
  page: [900, 2600, 0.055, 0.05, 0.16, 0.5],
  button: [520, 380, 0.05, 0.004, 0.06],
  step: [150, 95, 0.03, 0.008, 0.06],
  stepGap: 0.27,
  lift: [300, 470, 0.045, 0.02, 0.09],
  /** Two little sips, then a happy hum in the guest's own voice. */
  sip: [700, 1900, 0.05, 0.05, 0.09, 1.6],
  sips: [0.55, 0.85],
  hum: { wait: 1.25, volume: 0.045, attack: 0.05, decay: 0.24, up: 1.18 },
  thanks: { volume: 0.05, attack: 0.03, decay: 0.12, up: 1.35 },
  /** The truck starts, putters away and says goodbye. */
  motor: [88, 58, 0.1, 0.008, 0.06],
  putters: 14, putterGap: 0.13, putterFaster: 0.94,
  horn: { notes: [523.25, 523.25], gap: 0.17, gain: 0.05, decay: 0.12 },
  /** The first notes of Grandpa's song when a day is done. */
  dayDone: { notes: [392, 523.25, 587.33, 659.25, 783.99], gap: 0.17, gain: 0.07, decay: 0.7 },
  // Plucked strings.
  phrase: { notes: [392, 523, 659, 587, 784], gap: 0.138, gain: 0.068, decay: 0.56,
    partial: 2.01, brightness: 0.26, damp: 0.32 },
  // Soft ceiling after the compressor and optional pulses in ms.
  ceiling: 0.9, samples: 4097,
  pulse: { pet: 14, sent: 8, spark: 11, party: 16, golden: 10, mix: 9 },
} as const;

/** With the big light on the truck a party needs one lantern less. */
export const lanternCount = (bigLight: number): number => PARTY_LOOK.lamps.count - TUNING.upgrades.bigLight.power[bigLight]!;

/** Reserve from the last snapshot in event order. The party event resets the cursor. */
export function lanternTarget(cursor: number, partying: boolean, count: number = PARTY_LOOK.lamps.count): number {
  return Math.min(cursor, count - (partying ? 2 : 1));
}

export function coinCount(amount: number): number {
  const { medium, large, counts } = PARTY_LOOK.coin;
  return amount <= 0 ? 0 : counts[amount >= large ? 2 : amount >= medium ? 1 : 0];
}

export function stagger(index: number, gap: number): number {
  return index * gap;
}
