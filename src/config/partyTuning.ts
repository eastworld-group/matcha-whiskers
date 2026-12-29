import { TUNING } from './tuning';

export const PARTY_LOOK = {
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
  flow: { gain: 0.058, decay: 0.28, ratio: 1.5 },
  golden: { notes: [880, 1175], gap: 0.22, gain: 0.09, decay: 0.61 },
  ice: { notes: [1318, 1046], gap: 0.045, gain: 0.042, decay: 0.24 },
  caught: { notes: [659, 880], gap: 0.085, gain: 0.054, decay: 0.25 },
  attack: 0.008,
  // Plucked strings and alternating hand percussion.
  phrase: { notes: [392, 523, 659, 587, 784], gap: 0.138, gain: 0.068, decay: 0.56,
    partial: 2.01, brightness: 0.26, damp: 0.32 },
  beatLag: 0.035, beat: 0.38, drum: [175, 91, 0.046, 0.008, 0.15], rim: [460, 335, 0.027, 0.005, 0.08],
  // Soft ceiling after the compressor and optional pulses in ms.
  ceiling: 0.9, samples: 4097,
  pulse: { pet: 14, sent: 8, spark: 11, party: 16, golden: 10, mix: 9 },
} as const;

/** Reserve from the last snapshot in event order. The party event resets the cursor. */
export function lanternTarget(cursor: number, partying: boolean): number {
  return Math.min(cursor, PARTY_LOOK.lamps.count - (partying ? 2 : 1));
}

export function coinCount(amount: number): number {
  const { medium, large, counts } = PARTY_LOOK.coin;
  return amount <= 0 ? 0 : counts[amount >= large ? 2 : amount >= medium ? 1 : 0];
}

export function stagger(index: number, gap: number): number {
  return index * gap;
}
