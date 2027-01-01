import { RAIN } from '../config/content';
import { ANSWER, BEATS, CHORDS, type Part, type Phrase, type Sound, THEME, VARIATIONS, type Tune, TUNES, type TuneId } from '../config/music';
import type { DaySnapshot } from '../shared/types';

/** One note. Times count in steps from the start of its part. */
export interface Note {
  readonly at: number;
  readonly sound: Sound;
  /** Null for drums, which have one pitch only. */
  readonly midi: number | null;
  readonly length: number;
  readonly role: 'lead' | 'under' | 'picks' | 'pad' | 'bass' | 'beat' | 'feast';
}

const LETTERS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const hzOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export function midiOf(name: string): number {
  const tone = LETTERS[name[0]!];
  const octave = Number(name.slice(1));
  if (tone === undefined || !Number.isInteger(octave)) throw new Error(`"${name}" is no note`);
  return 12 * (octave + 1) + tone;
}

/** Reads a line of music. `steps` is the length of every bar. */
export function readLine(line: string, steps: number): { readonly at: number; readonly midi: number; readonly length: number }[] {
  const notes: { at: number; midi: number; length: number }[] = [];
  let open: { at: number; midi: number; length: number } | null = null;
  line.split('|').forEach((bar, i) => {
    const marks = bar.trim().split(/\s+/);
    if (marks.length !== steps) throw new Error(`bar ${i + 1} has ${marks.length} steps, not ${steps}`);
    marks.forEach((mark, step) => {
      if (mark === '-') {
        if (open) open.length += 1;
        return;
      }
      open = mark === '.' ? null : { at: i * steps + step, midi: midiOf(mark), length: 1 };
      if (open) notes.push(open);
    });
  });
  return notes;
}

export function phraseOf(tune: Tune, { phrase }: Part): Phrase {
  if (phrase === 'own' && tune.own) return tune.own;
  return (phrase === 'answer' ? ANSWER : THEME)[tune.steps];
}

/** Steps in one part. */
export const lengthOf = (tune: Tune, part: Part): number => phraseOf(tune, part).chords.length * tune.steps;

/** Tones of a chord upwards without an end: 0 is the root, 3 the root again one octave higher. */
function tone(chord: readonly number[], index: number): number {
  return chord[index % chord.length]! + 12 * Math.floor(index / chord.length);
}

/** Every note of one part, in the order they sound. */
export function notesOf(tune: Tune, part: Part): Note[] {
  const notes: Note[] = [];
  const { chords, line } = phraseOf(tune, part);
  const { steps, picks, pattern } = tune;
  if (part.lead) {
    for (const { at, midi, length } of readLine(line, steps)) {
      notes.push({ at, sound: part.lead, midi, length, role: 'lead' });
      if (part.under) notes.push({ at, sound: part.under, midi: midi - 12, length, role: 'under' });
    }
  }
  const { beat, feast } = BEATS[steps];
  chords.forEach((id, bar) => {
    const start = bar * steps;
    const chord = CHORDS[id];
    for (let i = 0; i < 3; i++) notes.push({ at: start, sound: 'pad', midi: tone(chord, i) + 12, length: steps, role: 'pad' });
    if (part.bass) notes.push({ at: start, sound: 'bass', midi: chord[0] - (chord[0] > 47 ? 12 : 0), length: steps - 2, role: 'bass' });
    for (let step = 0; step < steps; step++) {
      const at = start + step;
      if (pattern[step] !== '.') notes.push({ at, sound: picks, midi: tone(chord, Number(pattern[step])) + 12, length: 2, role: 'picks' });
      if (part.beat) for (const sound of ['shaker', 'rim'] as const) if (beat[sound][step] === 'x') notes.push({ at, sound, midi: null, length: 1, role: 'beat' });
      for (const sound of ['taiko', 'rim', 'shaker'] as const) if (feast[sound][step] === 'x') notes.push({ at, sound, midi: null, length: 1, role: 'feast' });
    }
  });
  return notes.sort((a, b) => a.at - b.at);
}

/** What plays now. The first bowl still belongs to the story. */
export function tuneFor({ screen, tasting, stop, day }: Pick<DaySnapshot, 'screen' | 'tasting' | 'stop' | 'day'>): TuneId {
  if (screen === 'story' || tasting) return 'story';
  if (screen === 'dayEnd') return 'evening';
  if (RAIN.has(day)) return 'rain';
  const variation = VARIATIONS[stop as keyof typeof VARIATIONS];
  return variation && day >= variation[0] ? variation[1] : stop;
}

export const partAt = (id: TuneId, index: number): Part => TUNES[id].parts[index % TUNES[id].parts.length]!;
