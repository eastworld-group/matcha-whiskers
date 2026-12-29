import type { Sound } from '../config/music';

/** One recorded note of an instrument. Every other pitch is the same note played faster or slower. */
export interface Sample {
  readonly buffer: AudioBuffer;
  readonly hz: number;
}

const TAU = Math.PI * 2;
/** Enough for soft sounds, and half the work of a full recording. */
const RATE = 24000;

type Wave = (time: number, i: number) => number;

/** The same soft hiss on every phone. */
function hiss(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return state / 2147483648;
  };
}

function record(context: BaseAudioContext, seconds: number, hz: number, loud: number, wave: Wave, rate = RATE): Sample {
  const length = Math.round(seconds * rate);
  const buffer = context.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  const fade = Math.round(0.03 * rate);
  let most = 0;
  for (let i = 0; i < length; i++) {
    samples[i] = wave(i / rate, i) * Math.min(1, (length - i) / fade);
    most = Math.max(most, Math.abs(samples[i]!));
  }
  const scale = most > 0 ? loud / most : 0;
  for (let i = 0; i < length; i++) samples[i]! *= scale;
  return { buffer, hz };
}

/** A string that is plucked and rings out: noise runs around a loop and gets rounder each time. */
function plucked(context: BaseAudioContext): Sample {
  const period = 61;
  const next = hiss(7);
  const loop = new Float32Array(period);
  let soft = 0;
  for (let i = 0; i < period; i++) loop[i] = soft += (next() - soft) * 0.45;
  // Centred around silence, or every string starts with a thump.
  const middle = loop.reduce((sum, value) => sum + value, 0) / period;
  for (let i = 0; i < period; i++) loop[i]! -= middle;
  let at = 0;
  return record(context, 1.9, RATE / (period - 0.5), 0.8, (time) => {
    const now = loop[at]!;
    const after = (at + 1) % period;
    loop[at] = (now + loop[after]!) * 0.4985;
    at = after;
    return now * Math.min(1, time / 0.003);
  });
}

/** Partials as [ratio, loudness, seconds to fade]. */
function struck(context: BaseAudioContext, seconds: number, hz: number, partials: readonly (readonly [number, number, number])[]): Sample {
  return record(context, seconds, hz, 0.8, (time) => {
    let sum = 0;
    for (const [ratio, loud, fade] of partials) sum += loud * Math.sin(TAU * hz * ratio * time) * Math.exp(-time / fade);
    return sum * Math.min(1, time / 0.004);
  });
}

function blown(context: BaseAudioContext): Sample {
  const next = hiss(23);
  let air = 0;
  let phase = 0;
  return record(context, 4.6, 523.25, 0.7, (time) => {
    const sway = Math.min(1, Math.max(0, (time - 0.35) / 0.6)) * 0.0045 * Math.sin(TAU * 4.8 * time);
    phase += (TAU * 523.25 * (1 + sway)) / RATE;
    air += (next() - air) * 0.35;
    return (Math.sin(phase) + 0.16 * Math.sin(phase * 2) + 0.07 * Math.sin(phase * 3) + air * (0.05 + 0.25 * Math.exp(-time / 0.05))) * (1 - 0.1 * Math.min(1, time));
  });
}

function bowed(context: BaseAudioContext): Sample {
  const hz = 261.63;
  return record(context, 6, hz, 0.7, (time) => {
    let sum = 0;
    for (let n = 1; n <= 3; n++) sum += (Math.sin(TAU * hz * n * 1.0022 * time) + Math.sin(TAU * hz * n * 0.9978 * time + n)) / (n * n * 1.4);
    return sum;
  }, 12000);
}

const drum = (context: BaseAudioContext, from: number, to: number, fall: number, fade: number, seconds: number): Sample => {
  let phase = 0;
  return record(context, seconds, 1, 0.8, (time) => {
    phase += (TAU * (to + (from - to) * Math.exp(-time / fall))) / RATE;
    return Math.sin(phase) * Math.exp(-time / fade) * Math.min(1, time / 0.004);
  });
};

function shaken(context: BaseAudioContext): Sample {
  const next = hiss(91);
  let low = 0;
  return record(context, 0.16, 1, 0.6, (time) => {
    const now = next();
    low += (now - low) * 0.5;
    return (now - low) * Math.min(1, time / 0.012) * Math.exp(-time / 0.035);
  });
}

/** How each one is made. They are recorded one per frame after the first touch, so nothing stutters. */
export const RECORD: Readonly<Record<Sound, (context: BaseAudioContext) => Sample>> = {
  koto: plucked,
  kalimba: (context) => struck(context, 1.5, 523.25, [[1, 1, 0.42], [2, 0.12, 0.2], [5.4, 0.1, 0.04]]),
  box: (context) => struck(context, 2, 783.99, [[1, 1, 0.6], [3, 0.16, 0.22], [6.2, 0.05, 0.07]]),
  keys: (context) => struck(context, 2.4, 392, [[1, 1, 0.85], [2, 0.3, 0.4], [3, 0.08, 0.25], [7, 0.03, 0.05]]),
  flute: blown,
  pad: bowed,
  bass: (context) => struck(context, 1.6, 130.81, [[1, 1, 0.5], [2, 0.35, 0.3], [3, 0.12, 0.15]]),
  taiko: (context) => drum(context, 150, 74, 0.03, 0.16, 0.6),
  rim: (context) => drum(context, 620, 430, 0.01, 0.03, 0.14),
  shaker: shaken,
};
